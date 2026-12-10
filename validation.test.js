const assert = require("node:assert/strict");
const { validateState } = require("./public/validation");

function validMission() {
  return {
    stock: [{ id: "Depot 1", water: 100, food: 50, medicine: 20 }],
    vehicles: [{ id: "V1", home: "Depot 1", capacity: 50 }],
    requests: [
      {
        id: "R1",
        zone: "Village A",
        item: "water",
        qty: 40,
        priority: 3,
      },
    ],
    edges: [{ a: "Depot 1", b: "Village A", km: 5 }],
  };
}

assert.equal(validateState(validMission()), true);
assert.equal(validateState(null), false);
assert.equal(validateState({}), false);

let mission = validMission();
mission.requests[0].qty = -10;
assert.equal(validateState(mission), false);

mission = validMission();
mission.vehicles[0].capacity = 0;
assert.equal(validateState(mission), false);

mission = validMission();
mission.edges[0].km = -5;
assert.equal(validateState(mission), false);

mission = validMission();
mission.requests[0].item = "unknown";
assert.equal(validateState(mission), false);

mission = validMission();
mission.stock[0].water = Infinity;
assert.equal(validateState(mission), false);

mission = validMission();
mission.edges[0].a = "__proto__";
assert.equal(validateState(mission), false);

mission = validMission();
mission.requests = Array.from({ length: 501 }, () => mission.requests[0]);
assert.equal(validateState(mission), false);

console.log("All 10 security validation assertions passed");
