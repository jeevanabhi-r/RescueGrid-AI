(function (global) {
  function buildNetwork(edges) {
    const neighbors = new Map();
    for (const { a, b, blocked, km } of edges) {
      if (blocked) continue;
      if (!neighbors.has(a)) neighbors.set(a, []);
      if (!neighbors.has(b)) neighbors.set(b, []);
      neighbors.get(a).push({ node: b, km });
      neighbors.get(b).push({ node: a, km });
    }
    return neighbors;
  }

  // Cache a shortest-path tree per depot for all destinations in a plan.
  function shortestPaths(network, source) {
    const distances = new Map([[source, 0]]);
    const previous = new Map();
    const pending = new Set([source]);

    while (pending.size) {
      let current;
      for (const node of pending) {
        if (
          current === undefined ||
          distances.get(node) < distances.get(current)
        ) {
          current = node;
        }
      }
      pending.delete(current);

      for (const { node, km } of network.get(current) || []) {
        const distance = distances.get(current) + km;
        if (distance < (distances.get(node) ?? Infinity)) {
          distances.set(node, distance);
          previous.set(node, current);
          pending.add(node);
        }
      }
    }

    return (destination) => {
      if (!distances.has(destination)) return null;
      const path = [destination];
      while (path.at(-1) !== source) path.push(previous.get(path.at(-1)));
      return { path: path.reverse(), km: distances.get(destination) };
    };
  }

  function route(edges, source, destination) {
    return shortestPaths(buildNetwork(edges), source)(destination);
  }

  function createRouter(edges) {
    const network = buildNetwork(edges);
    const cache = new Map();
    return (source, destination) => {
      if (!cache.has(source)) cache.set(source, shortestPaths(network, source));
      return cache.get(source)(destination);
    };
  }

  // Select the vehicle that can cover the most remaining units, breaking ties
  // by distance and then smaller capacity to conserve larger vehicles.
  function chooseVehicle(
    fleet,
    stock,
    usedVehicles,
    request,
    remaining,
    findRoute,
  ) {
    let best;
    let hasStock = false;
    let hasRoute = false;
    for (const warehouse of stock.values()) {
      if (!(warehouse[request.item] > 0)) continue;
      hasStock = true;
      const availableRoute = findRoute(warehouse.id, request.zone);
      if (!availableRoute) continue;
      hasRoute = true;
      for (const vehicle of fleet.get(warehouse.id) || []) {
        if (usedVehicles.has(vehicle.id)) continue;
        const qty = Math.min(
          remaining,
          warehouse[request.item],
          vehicle.capacity,
        );
        if (
          !best ||
          qty > best.qty ||
          (qty === best.qty &&
            (availableRoute.km < best.route.km ||
              (availableRoute.km === best.route.km &&
                vehicle.capacity < best.vehicle.capacity)))
        ) {
          best = { warehouse, vehicle, route: availableRoute, qty };
        }
      }
    }
    const reason = !hasStock
      ? "supply exhausted"
      : !hasRoute
        ? "no open route from a stocked depot"
        : "no available vehicle at a reachable stocked depot";
    return { best, reason };
  }

  // Reserve supplies and vehicle capacity for a proposed delivery.
  function allocate(request, option, usedVehicles) {
    const { warehouse, vehicle, qty } = option;

    warehouse[request.item] -= qty;
    usedVehicles.add(vehicle.id);

    return {
      request: request.id,
      zone: request.zone,
      item: request.item,
      qty,
      warehouse: warehouse.id,
      vehicle: vehicle.id,
      ...option.route,
    };
  }

  // Generate a proposed mission without modifying the original state.
  function plan(state) {
    const stock = new Map(state.stock.map((depot) => [depot.id, { ...depot }]));
    const fleet = new Map();
    for (const vehicle of state.vehicles) {
      if (vehicle.broken) continue;
      if (!fleet.has(vehicle.home)) fleet.set(vehicle.home, []);
      fleet.get(vehicle.home).push(vehicle);
    }
    const usedVehicles = new Set();
    const findRoute = createRouter(state.edges);
    const orders = [];
    const logs = [];
    const shortages = [];

    const requests = [...state.requests]
      .filter((request) => request.status !== "Delivered")
      .sort((a, b) => b.priority - a.priority);

    logs.push(`Demand: ranked ${requests.length} pending requests`);

    for (const request of requests) {
      let remaining = request.qty;

      while (remaining > 0) {
        const { best, reason } = chooseVehicle(
          fleet,
          stock,
          usedVehicles,
          request,
          remaining,
          findRoute,
        );
        if (!best) {
          shortages.push({ request: request.id, units: remaining, reason });
          logs.push(
            `Validation: ${request.id} unmet ${remaining} units (${reason})`,
          );
          break;
        }
        const order = allocate(request, best, usedVehicles);
        remaining -= order.qty;
        orders.push(order);
      }
    }

    logs.push(
      `Supplier and fleet: reserved ${usedVehicles.size} vehicles in proposed plan`,
      "Routing: excluded blocked roads",
      `Coordinator: ${orders.length} proposed deliveries; approval required`,
    );

    const totalDemand = requests.reduce(
      (total, request) => total + request.qty,
      0,
    );

    const totalAllocated = orders.reduce(
      (total, order) => total + order.qty,
      0,
    );

    return {
      orders,
      shortages,
      logs,
      unmet: totalDemand - totalAllocated,
    };
  }

  function recordDeliveries(state) {
    const { orders } = plan(state);
    if (!orders.length) return state;

    const recorded = structuredClone(state);
    const stock = new Map(recorded.stock.map((depot) => [depot.id, depot]));
    const requests = new Map(
      recorded.requests.map((request) => [request.id, request]),
    );
    recorded.delivered ??= 0;
    for (const order of orders) {
      stock.get(order.warehouse)[order.item] -= order.qty;
      const request = requests.get(order.request);
      request.qty -= order.qty;
      if (request.qty === 0) request.status = "Delivered";
      recorded.delivered += order.qty;
    }
    return recorded;
  }

  const engine = { route, plan, recordDeliveries };
  if (typeof module === "undefined") global.Engine = engine;
  else module.exports = engine;
})(globalThis);
