(function (global) {
  // Find the shortest available route using Dijkstra's algorithm.
  function route(edges, source, destination) {
    const distances = new Map([[source, 0]]);
    const previous = new Map();
    const visited = new Set();

    while (true) {
      const current = [...distances.keys()]
        .filter((node) => !visited.has(node))
        .sort((a, b) => distances.get(a) - distances.get(b))[0];

      if (current === undefined) return null;

      if (current === destination) {
        const path = [destination];

        while (path[0] !== source) {
          path.unshift(previous.get(path[0]));
        }

        return { path, km: distances.get(destination) };
      }

      visited.add(current);

      for (const edge of edges) {
        if (edge.blocked) continue;

        const neighbor =
          edge.a === current ? edge.b : edge.b === current ? edge.a : null;

        if (!neighbor || visited.has(neighbor)) continue;

        const distance = distances.get(current) + edge.km;

        if (!distances.has(neighbor) || distance < distances.get(neighbor)) {
          distances.set(neighbor, distance);
          previous.set(neighbor, current);
        }
      }
    }
  }

  // Find available vehicles and warehouses that can fulfill a request.
  function findOptions(state, stock, usedVehicles, request, routeCache) {
    const options = [];

    for (const warehouse of stock) {
      for (const vehicle of state.vehicles) {
        if (
          vehicle.broken ||
          usedVehicles.has(vehicle.id) ||
          vehicle.home !== warehouse.id ||
          !(warehouse[request.item] > 0)
        ) {
          continue;
        }

        const cacheKey = JSON.stringify([warehouse.id, request.zone]);

        if (!routeCache.has(cacheKey)) {
          routeCache.set(
            cacheKey,
            route(state.edges, warehouse.id, request.zone),
          );
        }

        const availableRoute = routeCache.get(cacheKey);

        if (availableRoute) {
          options.push({
            warehouse,
            vehicle,
            route: availableRoute,
          });
        }
      }
    }

    return options.sort((a, b) => a.route.km - b.route.km);
  }

  // Reserve supplies and vehicle capacity for a proposed delivery.
  function allocate(request, remaining, option, usedVehicles) {
    const { warehouse, vehicle } = option;

    const quantity = Math.min(
      remaining,
      warehouse[request.item],
      vehicle.capacity,
    );

    warehouse[request.item] -= quantity;
    usedVehicles.add(vehicle.id);

    return {
      request: request.id,
      zone: request.zone,
      item: request.item,
      qty: quantity,
      warehouse: warehouse.id,
      vehicle: vehicle.id,
      ...option.route,
    };
  }

  // Generate a proposed mission without modifying the original state.
  function plan(state) {
    const stock = structuredClone(state.stock);
    const usedVehicles = new Set();
    const routeCache = new Map();
    const orders = [];
    const logs = [];

    const requests = [...state.requests]
      .filter((request) => request.status !== "Delivered")
      .sort((a, b) => b.priority - a.priority);

    logs.push(`Demand: ranked ${requests.length} pending requests`);

    for (const request of requests) {
      let remaining = request.qty;

      while (remaining > 0) {
        const options = findOptions(
          state,
          stock,
          usedVehicles,
          request,
          routeCache,
        );

        const bestOption = options[0];

        if (!bestOption) break;

        const order = allocate(request, remaining, bestOption, usedVehicles);

        remaining -= order.qty;
        orders.push(order);
      }

      if (remaining) {
        logs.push(`Validation: ${request.id} unmet ${remaining} units`);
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
      logs,
      unmet: totalDemand - totalAllocated,
    };
  }

  global.Engine = { route, plan };

  if (typeof module !== "undefined") {
    module.exports = global.Engine;
  }
})(globalThis);
