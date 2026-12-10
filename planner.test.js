const assert = require("node:assert/strict");
const { test } = require("node:test");
const { plan, recordDeliveries } = require("./public/engine");
const { sanitizeMission } = require("./public/validation");

function mission() {
  return {
    stock: [
      { id: "A", water: 100, food: 0, medicine: 0 },
      { id: "B", water: 70, food: 0, medicine: 0 },
    ],
    vehicles: [
      { id: "small", home: "A", capacity: 20 },
      { id: "large", home: "A", capacity: 100 },
      { id: "alternate", home: "B", capacity: 60 },
    ],
    requests: [
      { id: "urgent", zone: "C", item: "water", qty: 70, priority: 3 },
      { id: "routine", zone: "D", item: "water", qty: 15, priority: 1 },
    ],
    edges: [
      { a: "A", b: "C", km: 2 },
      { a: "B", b: "C", km: 3 },
      { a: "A", b: "D", km: 2 },
    ],
  };
}

test("Fleet coordination uses fewer vehicles for urgent demand and reserves smaller vehicles", () => {
  const state = mission();
  assert.deepEqual(
    plan(state).orders.map(({ vehicle, qty }) => [vehicle, qty]),
    [
      ["large", 70],
      ["small", 15],
    ],
  );
});

test("Replanning switches depot or reports the actual blocking resource", () => {
  const state = mission();
  state.edges[0].blocked = true;
  let result = plan(state);
  assert.equal(result.orders[0].warehouse, "B");
  assert.equal(result.orders[0].qty, 60);
  assert.deepEqual(result.shortages, [
    {
      request: "urgent",
      units: 10,
      reason: "no available vehicle at a reachable stocked depot",
    },
  ]);
  state.edges[1].blocked = true;
  result = plan(state);
  assert.equal(
    result.shortages[0].reason,
    "no open route from a stocked depot",
  );
  state.stock.forEach((depot) => {
    depot.water = 0;
  });
  assert.equal(plan(state).shortages[0].reason, "supply exhausted");
});

test("Approval records only the current feasible deliveries and preserves partial demand", () => {
  const state = mission();
  const viewed = plan(state);
  assert.equal(viewed.unmet, 0);
  assert.equal(state.stock[0].water, 100);
  state.vehicles[1].broken = true;
  state.edges[0].blocked = true;
  const approved = recordDeliveries(state);
  assert.equal(approved.requests[0].qty, 10);
  assert.equal(approved.requests[1].status, "Delivered");
  assert.equal(approved.delivered, 75);
  assert.equal(approved.stock[1].water, 10);
  assert.equal(state.requests[0].qty, 70);
  assert.equal(state.delivered, undefined);
});

test("Shared input boundary strips extensions and rejects inconsistent records", () => {
  const state = mission();
  state.requests[0].notes = "arbitrary instructions";
  state.edges[0].metadata = { ignored: true };
  assert.equal("notes" in sanitizeMission(state).requests[0], false);
  assert.equal("metadata" in sanitizeMission(state).edges[0], false);
  state.edges[0].blocked = "false";
  assert.equal(sanitizeMission(state), null);
  delete state.edges[0].blocked;
  state.vehicles.push(state.vehicles[0]);
  assert.equal(sanitizeMission(state), null);
});
