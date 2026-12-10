# RescueGrid AI

RescueGrid AI is an emergency supply-chain simulation. It automatically ranks requests, plans relief deliveries, and replans when the operator simulates a blocked road, vehicle breakdown, or inventory shortage. A human must approve the current proposal before the simulator records deliveries. The project does not dispatch vehicles, issue disaster alerts, or certify routes.

[Public demo](https://rescuegrid-ai-coral.vercel.app)

![RescueGrid dashboard](docs/screenshots/dashboard.png)

## Run locally

Use Node.js 24.x. The same major version is pinned for Vercel and CI. Install development tools with `npm ci`, then run `npm start` and open `http://localhost:3000`. The dashboard and deterministic planner work without provider credentials. For optional AI advice, copy `.env.example` to `.env` and supply your Gemini or Groq credentials. Vercel reads the same settings from its environment. Provider credentials stay on the server.

## How the simulation works

1. The planner prioritizes urgent requests and builds shortest paths from relevant depots over open roads. It reserves stock and one trip per available vehicle without changing mission inventory.
2. For each request, it prefers the vehicle that can deliver the most remaining units. It breaks ties by shorter distance and then smaller vehicle capacity, which can preserve larger vehicles for other requests. It reports whether a remaining shortage came from stock, access, or fleet constraints.
3. The dashboard replans on mission changes and reports how disruptions changed unmet demand. Approval records only current feasible deliveries, deducts inventory, and keeps any unfilled quantity pending.
4. Optional AI Risk and Logistics agents independently review the computed plan. The Coordinator receives both sets of advisory notes and suggests human review actions. Gemini is primary by default, with automatic Groq fallback and bounded provider attempts. AI output is advisory and cannot mutate or approve a mission.

Leaflet and OpenStreetMap show geographic context. Nominatim provides location search in India, and users can select a map location or use GPS. Open-Meteo supplies current weather and forecasts, with freshness information and a limited stale-data cache. Geographic coordinates and weather are separate from the simulated road network.

## Architecture

| Component                                         | Responsibility                                                             |
| ------------------------------------------------- | -------------------------------------------------------------------------- |
| `public/index.html`, `public/app.js`              | Dashboard, mission updates, and operator approval                          |
| `public/engine.js`                                | Shared deterministic planner, per-depot route cache and delivery recording |
| `public/validation.js`                            | Shared schema checks and explicit projection of mission fields             |
| `public/situational.js`, `public/intelligence.js` | Maps, weather, coverage, report export and AI advice                       |
| `public/cloud.js`, `firestore.rules`              | Firebase anonymous auth, private mission storage and owner-scoped access   |
| `server.js`, `api/index.js`                       | Local static server and Vercel API entry point                             |
| `http-api.js`, `analysis.js`                      | API controls and independently testable AI orchestration                   |

Vercel serves the same `public/` files as the local server. Both run the shared API handler. Firebase stores `users/{uid}/missions/current`, with local browser storage for offline operation and pending saves. For a separate Firebase project, configure the Firebase web app in `public/cloud.js`, enable anonymous sign-in, and apply `firestore.rules`. The Firebase web API identifier is public client configuration. Authorization depends on Auth and Firestore rules.

## Security and operational limits

- The public AI endpoint accepts JSON mission snapshots, enforces browser same-origin requests, bounds request size and upload time, and limits analysis to 10 requests per client address per minute and two concurrent analyses per instance.
- For private API-only use, set `AI_ACCESS_TOKEN` and send it in the `Authorization: Bearer <token>` header. Leave it unset for the public browser demo. It is independent of provider keys and Firebase authentication.
- Mission validation rejects inconsistent records and omits unknown fields and replaces arbitrary location, request, and vehicle labels with generated identifiers before provider calls. The UI treats provider responses and location names as text. Firestore rules validate the document envelope for owner writes, and the shared validator checks individual mission records when loading.
- Rate limits are scoped to a running instance. The allocation heuristic is priority-first and greedy, with one simulated trip per vehicle per planning cycle. Cloud storage uses last-write-wins across browsers or tabs. External services may be unavailable, and they should receive synthetic logistics data only.

## Verification

```bash
npm run check
npm run test:browser
```

The Node suite covers routing, rerouting, resource conflicts, partial delivery, mission validation, escaping, HTTP rejection, concurrency, optional authentication and Gemini/Groq fallback. The browser test uses installed Chrome by default (or `BROWSER_CHANNEL=msedge` / `CHROMIUM_PATH`) and exercises keyboard controls, simulated approval, cloud save and restore, location selection and a mobile axe audit. Tests mock external services and consume no live API credits.

Local verification on Node.js 24 passed 23 Node tests, ESLint, and syntax checks. The Chrome browser test passed with zero axe violations at a 390-pixel viewport. The Vercel entry point was tested locally through both API rewrites. A live Vercel deployment and the production Firestore rules were outside this verification run.
