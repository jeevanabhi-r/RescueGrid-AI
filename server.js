const http = require("node:http");
const fs = require("node:fs/promises");
const path = require("node:path");
const { handleApi, securityHeaders } = require("./http-api");

const assets = new Set([
  "index.html",
  "app.js",
  "engine.js",
  "validation.js",
  "intelligence.js",
  "situational.js",
  "cloud.js",
]);
const server = http.createServer(async (req, res) => {
  const pathname = req.url.split("?")[0];
  const filename = pathname === "/" ? "index.html" : pathname.slice(1);
  if (req.method === "GET" && assets.has(filename)) {
    try {
      const body = await fs.readFile(path.join(__dirname, "public", filename));
      res.writeHead(200, {
        ...securityHeaders,
        "Content-Type": filename.endsWith(".js")
          ? "text/javascript; charset=utf-8"
          : "text/html; charset=utf-8",
      });
      return res.end(body);
    } catch {
      res.writeHead(500, securityHeaders);
      return res.end("Dashboard asset unavailable");
    }
  }
  return handleApi(req, res, pathname);
});

if (require.main === module) {
  try {
    process.loadEnvFile(".env");
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  server.listen(3000, "127.0.0.1", () =>
    console.log("RescueGrid: http://localhost:3000"),
  );
}

module.exports = server;
