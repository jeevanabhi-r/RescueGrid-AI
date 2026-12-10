const http = require("node:http"),
  fs = require("node:fs"),
  path = require("node:path");
const Engine = require("./engine");
try {
  process.loadEnvFile(".env");
} catch (e) {
  if (e.code !== "ENOENT") throw e;
}
const provider = process.env.AI_PROVIDER || "gemini";
async function askProvider(role, data, provider) {
  const gem = provider === "gemini",
    key = process.env[gem ? "GEMINI_API_KEY" : "GROQ_API_KEY"];
  if (!key) throw Error("API key missing");
  const model =
    process.env[gem ? "GEMINI_MODEL" : "GROQ_MODEL"] ||
    (gem ? "gemini-2.5-flash" : "openai/gpt-oss-20b");
  const url = gem
    ? "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions"
    : "https://api.groq.com/openai/v1/chat/completions";
  const r = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: "Bearer " + key,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      messages: [
        {
          role: "system",
          content:
            "You are " +
            role +
            ". Analyze synthetic emergency logistics data. Do not invent facts or change computed allocations. Give at most 120 words. Proposed deliveries are NOT completed. Distinguish planned quantities from recorded deliveries. Focus only on your assigned role. Never certify route safety.",
        },
        { role: "user", content: JSON.stringify(data) },
      ],
      max_completion_tokens: 900,
    }),
    signal: AbortSignal.timeout(25000),
  });
  if (!r.ok) throw Error("Provider HTTP " + r.status);
  const j = await r.json();
  const t = j.choices?.[0]?.message?.content;
  if (!t) throw Error("Empty AI response");
  return t;
}
async function ask(role, data) {
  const providers =
    provider === "groq" ? ["groq", "gemini"] : ["gemini", "groq"];

  for (const name of providers) {
    try {
      const answer = await askProvider(role, data, name);
      console.log("AI success:", name, role);
      return { answer, provider: name };
    } catch (error) {
      console.warn("AI unavailable:", name);
    }
  }

  throw Error("Both AI providers unavailable");
}
const { validateState } = require("./validation");

const files = {
  "/": "index.html",
  "/index.html": "index.html",
  "/app.js": "app.js",
  "/engine.js": "engine.js",
  "/intelligence.js": "intelligence.js",
  "/situational.js": "situational.js",
  "/cloud.js": "cloud.js",
};
const RATE_LIMIT = 10;
const RATE_WINDOW = 60_000;
const MAX_BODY_BYTES = 100_000;
const clients = new Map();

function allowRequest(client) {
  const now = Date.now();

  for (const [key, entry] of clients) {
    if (entry.expires <= now) clients.delete(key);
  }

  let entry = clients.get(client);

  if (!entry) {
    if (clients.size >= 10000) return false;

    entry = { count: 0, expires: now + RATE_WINDOW };
    clients.set(client, entry);
  }

  if (entry.count >= RATE_LIMIT) return false;

  entry.count++;
  return true;
}

let busy = false;
const server = http.createServer(async (req, res) => {
  const json = (status, obj) => {
    res.writeHead(status, { "Content-Type": "application/json" });
    res.end(JSON.stringify(obj));
  };
  if (req.method === "GET" && files[req.url]) {
    const f = files[req.url];
    res.writeHead(200, {
      "Content-Type": f.endsWith(".js")
        ? "text/javascript"
        : "text/html; charset=utf-8",
    });
    return res.end(fs.readFileSync(path.join(__dirname, f)));
  }
  if (req.method === "GET" && req.url === "/api/status")
    return json(200, {
      provider,
      configured:
        !!process.env[
          provider === "gemini" ? "GEMINI_API_KEY" : "GROQ_API_KEY"
        ],
    });
  if (req.method === "POST" && req.url === "/api/analyze") {
    if (busy) return json(429, { error: "Analysis already running" });
    busy = true;
    try {
      const chunks = [];
      let bytes = 0;

      for await (const chunk of req) {
        const buffer = Buffer.from(chunk);
        bytes += buffer.length;

        if (bytes > MAX_BODY_BYTES) {
          return json(413, { error: "Request too large" });
        }

        chunks.push(buffer);
      }

      const body = Buffer.concat(chunks).toString("utf8");
      let state;
      try {
        state = JSON.parse(body);
      } catch {
        return json(400, { error: "Invalid JSON" });
      }
      if (!validateState(state)) {
        return json(400, { error: "Invalid mission data" });
      }
      const forwarded = process.env.VERCEL
        ? req.headers["x-vercel-forwarded-for"]
        : null;

      const client =
        (typeof forwarded === "string" && forwarded.split(",")[0].trim()) ||
        req.socket.remoteAddress ||
        "unknown";

      if (!allowRequest(client)) {
        res.setHeader("Retry-After", "60");
        return json(429, {
          error: "Too many analysis requests. Try again later.",
        });
      }

      const plan = Engine.plan(state);
      const data = { state, plan };
      const [risk, logistics] = await Promise.all([
        ask(
          "Risk agent: identify shortages, uncertainty and hazards only",
          data,
        ),
        ask(
          "Logistics agent: review allocation, capacity and route tradeoffs only",
          data,
        ),
      ]);
      const coordinator = await ask(
        "Coordinator agent: prioritize next human actions and approval conditions only",
        { plan, risk, logistics },
      );
      return json(200, {
        provider: [
          ...new Set([risk.provider, logistics.provider, coordinator.provider]),
        ].join(" + "),
        risk: risk.answer,
        logistics: logistics.answer,
        coordinator: coordinator.answer,
      });
    } catch (e) {
      return json(503, { error: "AI analysis temporarily unavailable" });
    } finally {
      busy = false;
    }
  }
  return json(404, { error: "Not found" });
});
if (require.main === module)
  server.listen(3000, "127.0.0.1", () =>
    console.log("RescueGrid: http://localhost:3000"),
  );

module.exports = server;
