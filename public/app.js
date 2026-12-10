globalThis.Mission = (() => {
  const seed = () => ({
    stock: [
      { id: "Depot 1", water: 300, food: 200, medicine: 80 },
      { id: "Depot 2", water: 200, food: 300, medicine: 100 },
    ],
    vehicles: [
      { id: "V1", home: "Depot 1", capacity: 120 },
      { id: "V2", home: "Depot 1", capacity: 100 },
      { id: "V3", home: "Depot 2", capacity: 150 },
      { id: "V4", home: "Depot 2", capacity: 100 },
    ],
    requests: [
      { id: "R1", zone: "Village A", item: "water", qty: 100, priority: 3 },
      { id: "R2", zone: "Village B", item: "medicine", qty: 60, priority: 3 },
      { id: "R3", zone: "Village C", item: "food", qty: 130, priority: 2 },
    ],
    edges: [
      { a: "Depot 1", b: "Village A", km: 4 },
      { a: "Depot 1", b: "Village B", km: 8 },
      { a: "Depot 2", b: "Village B", km: 5 },
      { a: "Depot 2", b: "Village C", km: 6 },
      { a: "Village A", b: "Village B", km: 3 },
      { a: "Village B", b: "Village C", km: 4 },
    ],
    next: 4,
    delivered: 0,
  });
  let s;
  try {
    s =
      MissionValidation.sanitizeMission(
        JSON.parse(localStorage.getItem("rescuegrid-v1")),
      ) || seed();
  } catch {
    s = seed();
  }
  let result;
  const updates = new EventTarget();
  const $ = (id) => document.getElementById(id);
  function escapeHtml(value) {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };

    return String(value ?? "").replace(
      /[&<>"']/g,
      (character) => entities[character],
    );
  }

  function table(head, rows) {
    return (
      "<table><thead><tr>" +
      head.map((x) => `<th scope="col">${escapeHtml(x)}</th>`).join("") +
      "</tr></thead><tbody>" +
      rows
        .map(
          (r) =>
            "<tr>" +
            r.map((x) => `<td>${escapeHtml(x)}</td>`).join("") +
            "</tr>",
        )
        .join("") +
      "</tbody></table>"
    );
  }
  function render() {
    result = Engine.plan(s);
    try {
      localStorage.setItem("rescuegrid-v1", JSON.stringify(s));
    } catch {
      // The plan remains usable when browser storage is disabled.
    }
    $("stats").innerHTML = [
      [
        "Pending requests",
        s.requests.filter((r) => r.status !== "Delivered").length,
      ],
      ["Planned units", result.orders.reduce((n, o) => n + o.qty, 0)],
      ["Unmet units", result.unmet],
      ["Delivered units", s.delivered],
    ]
      .map(
        ([a, b]) =>
          `<div class="panel stat"><small>${escapeHtml(a)}</small><div class="num">${escapeHtml(b)}</div></div>`,
      )
      .join("");
    $("logs").innerHTML = result.logs
      .map((x) => `<p>✓ ${escapeHtml(x)}</p>`)
      .join("");
    $("requests").innerHTML = table(
      ["ID", "Community", "Supply", "Units remaining", "Priority", "Status"],
      s.requests.map((r) => [
        r.id,
        r.zone,
        r.item,
        r.qty,
        r.priority,
        r.status || "Pending",
      ]),
    );
    $("stock").innerHTML = table(
      ["Depot", "Water", "Food", "Medicine"],
      s.stock.map((w) => [w.id, w.water, w.food, w.medicine]),
    );
    $("fleet").innerHTML = table(
      ["Vehicle", "Depot", "Capacity", "Status"],
      s.vehicles.map((v) => [
        v.id,
        v.home,
        v.capacity,
        v.broken ? "Unavailable" : "Ready",
      ]),
    );
    $("orders").innerHTML = table(
      ["Request", "Vehicle", "Supply", "Units", "Route", "Distance"],
      result.orders.map((o) => [
        o.request,
        o.vehicle,
        o.item,
        o.qty,
        o.path.join(" → "),
        o.km + " km",
      ]),
    );
    $("approve").disabled = !result.orders.length;
    renderNetwork();
    updates.dispatchEvent(new Event("change"));
  }

  function renderNetwork() {
    const pos = {
      "Depot 1": [65, 65],
      "Depot 2": [65, 240],
      "Village A": [330, 45],
      "Village B": [225, 150],
      "Village C": [330, 255],
    };

    const segment = (a, b) => JSON.stringify(a < b ? [a, b] : [b, a]);
    const activeRoads = new Set();
    for (const { path } of result.orders) {
      for (let i = 1; i < path.length; i++)
        activeRoads.add(segment(path[i - 1], path[i]));
    }

    const roads = s.edges
      .map((e) => {
        if (!Object.hasOwn(pos, e.a) || !Object.hasOwn(pos, e.b)) return "";
        const [x, y] = pos[e.a];
        const [u, v] = pos[e.b];
        const used = activeRoads.has(segment(e.a, e.b));
        const color = e.blocked ? "#ef6666" : used ? "#45d6a8" : "#60738d";

        const mx = (x + u) / 2;
        const my = (y + v) / 2;

        return `
    <line x1="${x}" y1="${y}"
          x2="${u}" y2="${v}"
          stroke="${color}"
          stroke-width="${used ? 4 : 3}"
          stroke-linecap="round"
          ${e.blocked ? 'stroke-dasharray="7 6"' : ""}/>

    <rect x="${mx - 23}" y="${my - 12}"
          width="46" height="21" rx="6"
          fill="#101820" stroke="${color}"
          stroke-width="0.7"/>

    <text x="${mx}" y="${my + 2}"
          text-anchor="middle"
          fill="${e.blocked ? "#fb7185" : "#ffffff"}"
          font-size="11" font-weight="600">
        ${escapeHtml(e.km)} km
    </text>`;
      })
      .join("");

    const nodes = Object.entries(pos)
      .map(([name, [x, y]]) => {
        const depot = name.startsWith("Depot");
        const color = depot ? "#fb923c" : "#34d399";

        const symbol = depot
          ? "M-10 -4 L0 -11 L10 -4 V10 H-10 Z M-5 10 V0 H5 V10"
          : "M-10 0 L0 -10 L10 0 M-7 -2 V10 H7 V-2 M-3 10 V3 H3 V10";

        return `
    <g transform="translate(${x},${y})">
        <circle r="25" fill="${color}" opacity=".10"/>
        <rect x="-18" y="-18"
              width="36" height="36" rx="9"
              fill="${color}"/>
        <path d="${symbol}" fill="none"
              stroke="#0d131a" stroke-width="2"
              stroke-linejoin="round"/>
        <rect x="-39" y="24"
              width="78" height="22" rx="6"
              fill="#151e27"/>
        <text y="39" text-anchor="middle"
              fill="#f8fafc" font-size="12"
              font-weight="600">${name}</text>
    </g>`;
      })
      .join("");

    $("map").innerHTML = `
<svg viewBox="0 0 400 320"
     role="img"
     aria-label="Simulated emergency supply network">
    ${roads}
    ${nodes}
</svg>`;
  }
  function eventSim(t) {
    const before = result.unmet;
    if (t === "road" && s.edges.length) {
      s.edges[0].blocked = !s.edges[0].blocked;
      $("notice").textContent = "Road condition changed; plan recalculated.";
    }
    if (t === "vehicle" && s.vehicles.length) {
      s.vehicles[0].broken = !s.vehicles[0].broken;
      $("notice").textContent =
        "Fleet availability changed; plan recalculated.";
    }
    if (t === "stock" && s.stock.length) {
      s.stock[0].water = Math.max(0, s.stock[0].water - 100);
      $("notice").textContent = "Water inventory reduced; plan recalculated.";
    }
    render();
    $("notice").textContent +=
      ` Unmet demand: ${before} → ${result.unmet} units.`;
  }
  function reset() {
    s = seed();
    $("notice").textContent = "Scenario reset.";
    render();
  }
  function approve() {
    if (
      !result.orders.length ||
      !confirm("Record proposed deliveries as completed in simulation?")
    )
      return;
    s = Engine.recordDeliveries(s);
    $("notice").textContent = "Simulated deliveries recorded.";
    render();
    if ($("approve").disabled) $("notice").focus();
  }
  $("form").onsubmit = (e) => {
    e.preventDefault();
    let qty = Number($("qty").value);
    if (!Number.isInteger(qty) || qty < 1 || qty > 10000) return;
    if (s.requests.length >= MissionValidation.maxRecords) {
      $("notice").textContent =
        "This simulation has reached its request limit.";
      return;
    }
    const ids = new Set(s.requests.map(({ id }) => id));
    if (s.next >= 999_499) s.next = 1;
    while (ids.has("R" + s.next)) s.next++;
    s.requests.push({
      id: "R" + s.next++,
      zone: $("zone").value,
      item: $("item").value,
      qty,
      priority: Number($("priority").value),
    });
    $("qty").value = "";
    render();
    $("notice").textContent = "Request added and plan recalculated.";
    $("qty").focus();
  };
  for (const button of document.querySelectorAll("[data-disruption]")) {
    button.addEventListener("click", () => eventSim(button.dataset.disruption));
  }
  $("reset").addEventListener("click", reset);
  $("approve").addEventListener("click", approve);
  render();

  return {
    snapshot: () => structuredClone({ state: s, plan: result }),
    subscribe(callback) {
      updates.addEventListener("change", callback);
    },
    restore(state) {
      const mission = MissionValidation.sanitizeMission(state);
      if (!mission) return false;
      s = mission;
      render();
      return true;
    },
  };
})();
