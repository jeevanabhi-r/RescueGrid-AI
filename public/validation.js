(function () {
  const supplies = ["water", "food", "medicine"];
  const maxRecords = 500;
  const validNumber = (value) =>
    Number.isFinite(value) && value >= 0 && value <= 1_000_000;
  const validText = (value) =>
    typeof value === "string" &&
    value.length <= 100 &&
    /^[a-zA-Z0-9 _-]+$/.test(value) &&
    value.trim().length > 0 &&
    !["__proto__", "constructor", "prototype"].includes(value);
  const optionalFlag = (value) =>
    value === undefined || typeof value === "boolean";

  function validateState(state) {
    if (!state || typeof state !== "object" || Array.isArray(state))
      return false;
    const { stock, vehicles, requests, edges, next, delivered } = state;
    if (
      ![stock, vehicles, requests, edges].every(
        (list) => Array.isArray(list) && list.length <= maxRecords,
      )
    )
      return false;

    return (
      stock.every(
        (depot) =>
          depot &&
          validText(depot.id) &&
          supplies.every((item) => validNumber(depot[item])),
      ) &&
      vehicles.every(
        (vehicle) =>
          vehicle &&
          validText(vehicle.id) &&
          validText(vehicle.home) &&
          validNumber(vehicle.capacity) &&
          vehicle.capacity > 0 &&
          optionalFlag(vehicle.broken),
      ) &&
      requests.every(
        (request) =>
          request &&
          validText(request.id) &&
          validText(request.zone) &&
          supplies.includes(request.item) &&
          validNumber(request.qty) &&
          validNumber(request.priority) &&
          (request.status === undefined ||
            request.status === "Pending" ||
            (request.status === "Delivered" && request.qty === 0)),
      ) &&
      edges.every(
        (edge) =>
          edge &&
          validText(edge.a) &&
          validText(edge.b) &&
          validNumber(edge.km) &&
          edge.km > 0 &&
          optionalFlag(edge.blocked),
      ) &&
      [stock, vehicles, requests].every(
        (list) => new Set(list.map((record) => record.id)).size === list.length,
      ) &&
      (next === undefined ||
        (Number.isSafeInteger(next) && next > 0 && next < 1_000_000)) &&
      (delivered === undefined ||
        (Number.isFinite(delivered) && delivered >= 0))
    );
  }

  // Explicit field projection keeps extensions out of storage and provider prompts.
  function sanitizeMission(state) {
    if (!validateState(state)) return null;
    return {
      stock: state.stock.map(({ id, water, food, medicine }) => ({
        id,
        water,
        food,
        medicine,
      })),
      vehicles: state.vehicles.map(({ id, home, capacity, broken }) => ({
        id,
        home,
        capacity,
        broken,
      })),
      requests: state.requests.map(
        ({ id, zone, item, qty, priority, status }) => ({
          id,
          zone,
          item,
          qty,
          priority,
          status,
        }),
      ),
      edges: state.edges.map(({ a, b, km, blocked }) => ({
        a,
        b,
        km,
        blocked,
      })),
      next: state.next ?? 1,
      delivered: state.delivered ?? 0,
    };
  }

  const validation = { validateState, sanitizeMission, maxRecords };
  if (typeof module === "undefined") globalThis.MissionValidation = validation;
  else module.exports = validation;
})();
