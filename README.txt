RescueGrid AI — offline prototype
Extract ZIP, open index.html in Chrome or Edge. No installation required. For a local server, optionally run python -m http.server 8000 and open localhost:8000.
Demo: inspect proposed deliveries; toggle road blockage and see route change; toggle vehicle breakdown and inspect unmet demand; add a critical request; approve simulated deliveries; refresh to check persistence. Reset restores seed data.
Tests: node test.js (Node.js required only for tests).
Limitations: deterministic planning modules, not LLM agents; no Gemini, live weather, GPS, backend, or real dispatch. Road graph and data are synthetic. Greedy allocation is not globally optimal. Approval simulates immediate completion. Browser local storage only. Do not use for real emergencies.
