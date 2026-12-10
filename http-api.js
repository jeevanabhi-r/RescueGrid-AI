const { createHash, timingSafeEqual } = require("node:crypto");
const { isIP } = require("node:net");
const { analyze, status } = require("./analysis");
const { sanitizeMission } = require("./public/validation");

const maxBodyBytes = 100_000;
const rateWindowMs = 60_000;
const clients = new Map();
let nextCleanup = 0;
let activeUploads = 0;
let activeAnalyses = 0;

const securityHeaders = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Content-Security-Policy":
    "base-uri 'none'; object-src 'none'; frame-ancestors 'none'",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(self)",
};

function json(res, code, data) {
  res.writeHead(code, {
    ...securityHeaders,
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  res.end(JSON.stringify(data));
}

function clientAddress(req) {
  const forwarded = process.env.VERCEL && req.headers["x-vercel-forwarded-for"];
  if (typeof forwarded === "string" && isIP(forwarded)) return forwarded;
  return req.socket?.remoteAddress || "unknown";
}

function allowRequest(client) {
  const now = Date.now();
  if (now >= nextCleanup) {
    for (const [address, entry] of clients) {
      if (entry.expires <= now) clients.delete(address);
    }
    nextCleanup = now + 5_000;
  }

  let entry = clients.get(client);
  if (!entry || entry.expires <= now) {
    if (!entry && clients.size >= 10_000) return false;
    entry = { count: 0, expires: now + rateWindowMs };
    clients.set(client, entry);
  }
  if (entry.count >= 10) return false;
  entry.count++;
  return true;
}

function hasValidToken(header, token) {
  const hash = (value) => createHash("sha256").update(value).digest();
  return timingSafeEqual(hash(header || ""), hash("Bearer " + token));
}

function permitsOrigin(req) {
  if (req.headers["sec-fetch-site"] === "cross-site") return false;
  if (!req.headers.origin) return true;
  try {
    const origin = new URL(req.headers.origin);
    const scheme =
      process.env.VERCEL || req.socket?.encrypted ? "https:" : "http:";
    return origin.protocol === scheme && origin.host === req.headers.host;
  } catch {
    return false;
  }
}

async function readMission(req) {
  // Reject slow or oversized uploads before reserving provider capacity.
  const chunks = [];
  let bytes = 0;
  let timer;
  const deadline = new Promise((resolve) => {
    timer = setTimeout(
      () => resolve({ code: 408, error: "Request body timed out" }),
      5_000,
    );
  });
  async function read() {
    for await (const chunk of req.iterator({ destroyOnReturn: false })) {
      bytes += Buffer.byteLength(chunk);
      if (bytes > maxBodyBytes)
        return { code: 413, error: "Request too large" };
      chunks.push(Buffer.from(chunk));
    }
    try {
      const mission = sanitizeMission(
        JSON.parse(Buffer.concat(chunks).toString("utf8")),
      );
      return mission
        ? { mission }
        : { code: 400, error: "Invalid mission data" };
    } catch {
      return { code: 400, error: "Invalid JSON" };
    }
  }

  try {
    return await Promise.race([read(), deadline]);
  } catch {
    return { code: 400, error: "Unable to read request" };
  } finally {
    clearTimeout(timer);
  }
}

async function handleApi(req, res, pathname) {
  if (req.method === "GET" && pathname === "/api/status")
    return json(res, 200, status());
  if (req.method !== "POST" || pathname !== "/api/analyze") {
    return json(res, 404, { error: "Not found" });
  }

  if (!permitsOrigin(req))
    return json(res, 403, { error: "Origin not allowed" });
  const token = process.env.AI_ACCESS_TOKEN;
  if (token && !hasValidToken(req.headers.authorization, token)) {
    res.setHeader("WWW-Authenticate", "Bearer");
    return json(res, 401, { error: "AI access token required" });
  }
  if (
    req.headers["content-type"]?.split(";")[0].trim().toLowerCase() !==
    "application/json"
  ) {
    return json(res, 415, { error: "Send application/json" });
  }
  if (Number(req.headers["content-length"]) > maxBodyBytes) {
    return json(res, 413, { error: "Request too large" });
  }
  if (activeUploads >= 8) {
    res.setHeader("Retry-After", "5");
    return json(res, 429, {
      error: "Too many simultaneous uploads. Try again later.",
    });
  }

  activeUploads++;
  let input;
  try {
    input = await readMission(req);
  } finally {
    activeUploads--;
  }
  if (res.destroyed) return;
  if (input.code) {
    if (!req.complete) res.setHeader("Connection", "close");
    return json(res, input.code, { error: input.error });
  }
  if (!allowRequest(clientAddress(req))) {
    res.setHeader("Retry-After", "60");
    return json(res, 429, {
      error: "Too many analysis requests. Try again later.",
    });
  }
  if (activeAnalyses >= 2) {
    res.setHeader("Retry-After", "5");
    return json(res, 429, {
      error: "Analysis capacity reached. Try again later.",
    });
  }

  activeAnalyses++;
  try {
    return json(res, 200, await analyze(input.mission));
  } catch {
    return json(res, 503, { error: "AI analysis temporarily unavailable" });
  } finally {
    activeAnalyses--;
  }
}

module.exports = { handleApi, securityHeaders };
