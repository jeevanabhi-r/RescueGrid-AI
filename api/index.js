const server = require("../server");
module.exports = (req, res) => {
  const u = new URL(req.url, "http://localhost");
  const action = req.query?.action || u.searchParams.get("action");
  req.url = action ? "/api/" + action : u.pathname;
  server.emit("request", req, res);
};
