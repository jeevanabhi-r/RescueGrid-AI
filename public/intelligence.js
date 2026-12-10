const aiStatus = document.getElementById("aiStatus"),
  aiOutput = document.getElementById("aiOutput"),
  aiButton = document.getElementById("aiButton");
fetch("/api/status")
  .then((r) => r.json())
  .then(
    (x) =>
      (aiStatus.textContent =
        x.provider +
        " · " +
        (x.configured ? "AI service ready" : "AI service unavailable")),
  )
  .catch(() => (aiStatus.textContent = "Start local Node server to enable AI"));
aiButton.onclick = async () => {
  aiButton.disabled = true;
  aiOutput.textContent = "Running risk, logistics and coordinator agents…";
  try {
    const snapshot = JSON.stringify(Mission.snapshot().state);
    const r = await fetch("/api/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: snapshot,
    });
    const j = await r.json();
    if (!r.ok) throw Error(j.error);
    aiOutput.replaceChildren();
    if (snapshot !== JSON.stringify(Mission.snapshot().state)) {
      const warning = document.createElement("p");
      warning.textContent =
        "Scenario changed during analysis; rerun for current data.";
      aiOutput.append(warning);
    }
    for (const [name, answer] of [
      ["RISK INTELLIGENCE", j.risk],
      ["LOGISTICS INTELLIGENCE", j.logistics],
      ["MISSION COORDINATOR", j.coordinator],
    ]) {
      const card = document.createElement("section");
      card.className = "agent";
      const heading = document.createElement("h3");
      heading.textContent = name;
      const body = document.createElement("p");
      for (const [i, part] of String(answer || "No response")
        .split(/\*\*/)
        .entries()) {
        const el =
          i % 2
            ? document.createElement("strong")
            : document.createTextNode(part);
        if (i % 2) el.textContent = part;
        body.append(el);
      }
      card.append(heading, body);
      aiOutput.append(card);
    }
  } catch (e) {
    aiOutput.textContent =
      "AI unavailable: " +
      e.message +
      "\nLocal routing and allocation remain available.";
  } finally {
    aiButton.disabled = false;
  }
};
