const { handleApi } = require("../http-api");

module.exports = (req, res) => {
  const url = new URL(req.url, "http://localhost");
  const action = req.query?.action || url.searchParams.get("action");
  const pathname =
    action === "status" || action === "analyze"
      ? "/api/" + action
      : url.pathname;
  return handleApi(req, res, pathname);
};
