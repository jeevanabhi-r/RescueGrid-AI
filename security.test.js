const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const source = fs.readFileSync(require.resolve("./public/app.js"), "utf8");
const start = source.indexOf("function escapeHtml(");
const end = source.indexOf("function render()", start);

assert.ok(start >= 0 && end > start);

const context = vm.createContext({});
vm.runInContext(source.slice(start, end), context);

const escapeHtml = context.escapeHtml;
const table = context.table;

assert.equal(escapeHtml("<script>"), "&lt;script&gt;");
assert.equal(escapeHtml("A&B"), "A&amp;B");
assert.equal(escapeHtml('"'), "&quot;");
assert.equal(escapeHtml("'"), "&#39;");
assert.equal(escapeHtml(100), "100");
assert.equal(escapeHtml(null), "");

const payload = "<img src=x onerror=alert(1)>";
const html = table(["Request"], [[payload]]);

assert.ok(!html.includes("<img"));
assert.ok(html.includes("&lt;img"));

console.log("All 9 XSS regression assertions passed");
