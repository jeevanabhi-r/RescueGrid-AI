// Validate incoming emergency mission data.
function validateState(s) {
  if (!s || typeof s !== "object") return false;

  const arrays = ["stock", "vehicles", "requests", "edges"];

  if (!arrays.every((k) => Array.isArray(s[k]) && s[k].length <= 500))
    return false;

  const validNumber = (n) => Number.isFinite(n) && n >= 0 && n <= 1000000;

  const validText = (v) =>
    typeof v === "string" &&
    v.length > 0 &&
    v.length <= 100 &&
    /^[a-zA-Z0-9 _-]+$/.test(v) &&
    !["__proto__", "constructor", "prototype"].includes(v);

  const items = ["water", "food", "medicine"];

  return (
    s.stock.every(
      (w) => w && validText(w.id) && items.every((i) => validNumber(w[i])),
    ) &&
    s.vehicles.every(
      (v) =>
        v &&
        validText(v.id) &&
        validText(v.home) &&
        validNumber(v.capacity) &&
        v.capacity > 0,
    ) &&
    s.requests.every(
      (r) =>
        r &&
        validText(r.id) &&
        validText(r.zone) &&
        items.includes(r.item) &&
        validNumber(r.qty) &&
        validNumber(r.priority),
    ) &&
    s.edges.every(
      (e) =>
        e && validText(e.a) && validText(e.b) && validNumber(e.km) && e.km > 0,
    )
  );
}

module.exports = { validateState };
