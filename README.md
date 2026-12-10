<div align="center">

# RescueGrid AI
### Intelligent Emergency Response & Supply Chain Logistics

**Prioritize needs. Optimize resources. Respond intelligently.**

[![Live Demo](https://img.shields.io/badge/Live-Demo-16a34a)](https://rescuegrid-ai-coral.vercel.app)
[![Google Gemini](https://img.shields.io/badge/Google-Gemini-4285F4)](https://ai.google.dev/)
![Groq](https://img.shields.io/badge/Groq-Fallback-orange)
![Firebase](https://img.shields.io/badge/Firebase-Firestore-FFCA28)
![JavaScript](https://img.shields.io/badge/JavaScript-ES6-F7DF1E)
![Node.js](https://img.shields.io/badge/Node.js-Backend-339933)
![Vercel](https://img.shields.io/badge/Vercel-Deployed-black)

[Live application](https://rescuegrid-ai-coral.vercel.app) · [Source code](https://github.com/jeevanabhi-r/RescueGrid-AI)

</div>

## The problem

During emergencies, limited supplies, damaged roads, vehicle breakdowns and changing demand make resource allocation difficult. RescueGrid AI demonstrates how a decision-support platform can combine deterministic logistics planning with AI-assisted analysis to help human coordinators evaluate response options.

## The solution

RescueGrid AI is an interactive emergency logistics simulation that prioritizes requests, calculates feasible routes, allocates available resources and generates AI-assisted recommendations. Human approval remains necessary before recording simulated deliveries.

![RescueGrid dashboard](docs/screenshots/dashboard.png)

## Key features

| Feature | Capability |
|---|---|
| Emergency requests | Record resource requirements and priorities |
| Smart allocation | Respect inventory, vehicle capacity and road availability |
| Route optimization | Find shortest available paths in the simulated network |
| Dynamic disruptions | Simulate blocked roads, vehicle breakdowns and shortages |
| AI mission intelligence | Analyze risks, logistics and next human actions |
| Provider resilience | Google Gemini primary, Groq automatic fallback |
| Weather intelligence | Retrieve current weather and forecast indicators |
| Geographic awareness | Search Indian locations, select map coordinates or use device GPS |
| Cloud persistence | Firebase anonymous authentication and private mission storage |
| Human oversight | Review plans before recording simulated delivery |

## AI Mission Intelligence

Google Gemini is the primary AI provider. If a provider request fails, the backend automatically attempts Groq. If both providers fail, deterministic routing and resource allocation remain available.

| Agent | Responsibility |
|---|---|
| Risk Intelligence | Identify shortages, hazards and uncertainty |
| Logistics Intelligence | Review allocation, fleet capacity and route tradeoffs |
| Mission Coordinator | Recommend prioritized human actions and approval conditions |

![AI mission intelligence](docs/screenshots/ai-intelligence.png)

```mermaid
flowchart TD
    A[Mission snapshot] --> B[Risk and logistics analysis]
    B --> C[Mission coordinator]
    B -. AI requests .-> D[Google Gemini primary]
    C -. AI requests .-> D
    D -->|Request failure| E[Groq backup]
    E -->|Both providers unavailable| F[Deterministic planning remains available]
    C --> G[Human review]
```

## Operational network

The simulated network connects depots and villages through weighted roads. The routing engine uses a Dijkstra-style shortest-path algorithm and excludes blocked roads. Broken vehicles are excluded from allocation.

![Operational network](docs/screenshots/network.png)

The allocation engine processes higher-priority requests first, checks available inventory and vehicle capacity, reserves vehicles and reports unmet demand. It does not modify the original inventory during planning.

![Resource allocation](docs/screenshots/resource-allocation.png)

## Weather and geographic intelligence

The map uses Leaflet and OpenStreetMap. Location search uses Nominatim, while Open-Meteo supplies weather information. The application supports manual location selection, GPS, periodic weather refresh and cached weather when available. Weather information is advisory, not an official disaster alert. The geographic map and simulated logistics network are separate; map selection does not establish real-world dispatch routes.

![Weather and location map](docs/screenshots/weather-map.png)

## Challenge alignment

| Challenge requirement | Implemented capability |
|---|---|
| Emergency demand prioritization | Priority-based resource allocation |
| Supply chain coordination | Inventory and vehicle capacity management |
| Dynamic route planning | Dijkstra routing with blocked-road exclusion |
| Autonomous replanning | Automatic recalculation after simulated disruptions |
| Multi-agent coordination | Risk and logistics agents feed the mission coordinator |
| Resilient intelligence | Gemini primary with automatic Groq fallback |
| Situational awareness | Live weather and geographic context |
| Mission continuity | Firebase and local storage |
| Responsible decision-making | Human approval before simulated delivery |

The prototype automates planning and replanning, while real-world dispatch remains outside its scope.

## Code organization

| File | Responsibility |
|---|---|
| engine.js | Routing and resource allocation |
| validation.js | Server-side mission validation |
| server.js | HTTP API and AI orchestration |
| app.js | Dashboard and emergency simulation |
| intelligence.js | AI analysis interface |
| situational.js | Weather, maps and analytics |
| cloud.js | Firebase authentication and persistence |
| test.js | Logistics regression tests |
| validation.test.js | Input validation tests |

The routing engine separates route discovery, candidate selection, resource reservation and mission planning into reusable functions.

## System architecture

```mermaid
flowchart TD
    U[User dashboard] --> L[Deterministic logistics engine]
    U --> A[Node.js AI API]
    A --> G[Google Gemini]
    G -->|Failure| Q[Groq]
    U --> F[Firebase Authentication]
    F --> S[Cloud Firestore]
    U --> M[Leaflet and OpenStreetMap]
    U --> W[Open-Meteo]
    U --> P[Local Storage]
```

## Cloud storage and security

Firebase anonymous authentication associates a mission with a guest UID. Mission data is stored under `users/{userId}/missions/{missionId}`. Firestore rules should restrict access to the authenticated owner. Local storage supports local mission persistence when cloud connectivity is unavailable.

AI provider credentials belong in server-side environment variables, never in frontend code or committed files. AI analysis sends mission snapshots to the configured external AI provider; avoid entering sensitive personal or operational information. This prototype is not a production security-audited emergency system.

## Technology stack

| Layer | Technology |
|---|---|
| Frontend | HTML, CSS, JavaScript |
| Backend | Node.js |
| Primary AI | Google Gemini (`gemini-2.5-flash`) |
| Backup AI | Groq (`openai/gpt-oss-20b`) |
| Authentication and database | Firebase Auth, Cloud Firestore |
| Mapping | Leaflet, OpenStreetMap, Nominatim |
| Weather | Open-Meteo |
| Deployment | Vercel |

## Run locally

Use Node.js 22 or newer.

```bash
git clone https://github.com/jeevanabhi-r/RescueGrid-AI.git
cd RescueGrid-AI
```

Create a `.env` file in the project root using your own API keys:

```env
AI_PROVIDER=gemini
GEMINI_API_KEY=your_gemini_key
GEMINI_MODEL=gemini-2.5-flash
GROQ_API_KEY=your_groq_key
GROQ_MODEL=openai/gpt-oss-20b
```

```bash
node server.js
```

Open http://localhost:3000. For your own Firebase deployment, configure a Firebase web app, enable anonymous authentication and Firestore, and apply owner-only security rules.


### API validation and accessibility

- Server-side validation rejects malformed JSON and invalid mission data.
- Resource quantities, vehicle capacities and road distances are validated.
- Request sizes and collection lengths are bounded.
- Internal API error details are not exposed in client responses.
- Form controls include accessible names and keyboard focus indicators.
- Dynamic status messages support assistive technologies.
- Local Lighthouse audits reported 100 accessibility, 96 best practices and 91 SEO. Performance scores varied from 76 to 85, with audit timeout warnings.
- Full production security and WCAG compliance audits remain future work.

## Testing

```bash
node --check server.js
node test.js
node validation.test.js
```

A total of 28 automated assertions passed: 18 logistics assertions and 10 input validation assertions. Eighteen logistics assertions passed in local testing, covering alternate routing, unreachable destinations, capacity limits, unmet demand, inventory preservation and broken vehicle exclusion. Additional tests cover stock shortages, blocked routes, empty fleets, delivered requests, priority-based allocation and state immutability. Manual local tests also verified Gemini responses from all three agents and automatic Groq fallback using an intentionally invalid Gemini key. The Vercel deployment successfully generated AI analysis with Gemini configured; production fallback has not been separately verified.

## Demo workflow

1. Inspect the initial emergency requests and available resources.
2. Simulate a blocked road or vehicle breakdown.
3. Observe route and allocation recalculation.
4. Add a high-priority request to demonstrate unmet demand.
5. Run AI mission analysis and review the recommendations.
6. Approve a feasible plan to record simulated delivery.

## Limitations and future scope

- All deliveries and operational road conditions are simulated, not real dispatches.
- AI recommendations can be inaccurate and require human review.
- External services depend on connectivity, availability and quotas.
- Routes are not certified safe for emergency travel.
- Future work includes verified disaster feeds, real road-network routing, stronger API abuse protection, expanded automated tests and Google Cloud Run deployment.

## Developer

**Rageni Jeevan Abhi** — [GitHub](https://github.com/jeevanabhi-r)

Built as an emergency logistics decision-support prototype for PromptWars.

<div align="center">

**Technology should support better human decisions when every resource matters.**

</div>

## Security and Reliability Hardening

- HTML escaping for dynamic dashboard, table, log and SVG values.
- Strict backend mission input validation.
- Byte-based request body limit of 100,000 bytes.
- HTTP 413 responses for oversized requests.
- Per-client, per-instance rate limiting of 10 analysis requests per minute.
- HTTP 429 responses with Retry-After for rate limit violations.
- HTTP security headers configured for Vercel.
- Owner-only Firestore rules included for deployment reference.
- Per-plan route caching to avoid repeated shortest-path calculations.
- Automatic Gemini-to-Groq provider fallback.

### Automated Regression Tests

Run the following commands from the repository root:

```bash
node test.js
node validation.test.js
node security.test.js
node --test server.test.js
```

| Test category | Result |
|---|---|
| Logistics engine | 18 assertions passed |
| Input validation | 10 assertions passed |
| XSS regression | 9 assertions passed |
| Backend integration | 10 scenarios passed |

Backend integration tests use mocked AI provider responses
and do not consume live AI API credits.

### Known Limitations

- Rate limiting is instance-local, not globally distributed.
- The public AI endpoint does not require authentication.
- Logistics operations are simulated and require human approval.
- Weather information does not certify real-world route safety.
- Firestore rules must be configured in the Firebase console.

