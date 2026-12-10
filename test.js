const assert = require("node:assert/strict"),
  { route, plan } = require("./public/engine");
let edges = [
  { a: "A", b: "B", km: 1, blocked: true },
  { a: "A", b: "C", km: 2 },
  { a: "C", b: "B", km: 3 },
];
assert.equal(route(edges, "A", "B").km, 5);
assert.equal(route(edges, "A", "Z"), null);
let s = {
  edges,
  stock: [{ id: "A", water: 8 }],
  vehicles: [{ id: "1", home: "A", capacity: 5 }],
  requests: [{ id: "r", zone: "B", item: "water", qty: 10, priority: 3 }],
};
let p = plan(s);
assert.equal(p.orders[0].qty, 5);
assert.equal(p.unmet, 5);
assert.equal(s.stock[0].water, 8);
s.vehicles[0].broken = true;
assert.equal(plan(s).orders.length, 0);
console.log("6 assertions passed");

const scenario = () => ({
  edges: [{ a: "A", b: "B", km: 4 }],
  stock: [{ id: "A", water: 100, food: 50 }],
  vehicles: [{ id: "V1", home: "A", capacity: 60 }],
  requests: [{ id: "R1", zone: "B", item: "water", qty: 80, priority: 3 }],
});

let t = scenario();

assert.equal(plan(t).unmet, 20);
assert.equal(plan(t).orders[0].qty, 60);
assert.equal(plan(t).orders[0].km, 4);

t.edges[0].blocked = true;
assert.equal(plan(t).orders.length, 0);

t = scenario();
t.stock[0].water = 0;
assert.equal(plan(t).unmet, 80);

t = scenario();
t.requests[0].status = "Delivered";
assert.equal(plan(t).orders.length, 0);
assert.equal(plan(t).unmet, 0);

t = scenario();
t.vehicles = [];
assert.equal(plan(t).unmet, 80);

t = scenario();
t.requests = [];
assert.equal(plan(t).orders.length, 0);

t = scenario();
t.requests.push({
  id: "R2",
  zone: "B",
  item: "food",
  qty: 30,
  priority: 5,
});
assert.equal(plan(t).orders[0].request, "R2");
assert.equal(plan(t).orders.length, 1);

t = scenario();
const before = JSON.stringify(t);
plan(t);
assert.equal(JSON.stringify(t), before);

console.log("All 18 assertions passed");
