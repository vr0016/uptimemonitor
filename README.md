# Endpoint Health Monitor (API Uptime Monitor – Lite)

A small developer tool built on the **MERN stack**. Register public URLs/APIs, click **Ping Now**, and the backend makes a real HTTP request, then records the status code and response time as a time-series in MongoDB. The dashboard shows Up / Slow / Down badges, a latency history chart and a 24-hour uptime percentage, and flags slow or failing endpoints.

## Problem it solves
Dev and cloud teams need a quick way to know whether the APIs they depend on are healthy and how fast they respond, without setting up a full observability stack.

## Features
- Add / delete monitored endpoints (name, URL, GET/HEAD, timeout, "slow" threshold)
- **Ping Now**: real HTTP check using `axios`; records `200`, `404`, `500`, timeout, DNS/network errors
- Status classification: **Up** (2xx/3xx and fast), **Slow** (2xx/3xx above threshold), **Down** (4xx/5xx, timeout, network error)
- Latency history bar chart (SVG, colour-coded, with slow-threshold line) and last-10 checks table
- 24h uptime % and average latency (MongoDB aggregation)
- Failing / slow endpoints highlighted on the dashboard header and cards
- Optional background auto-ping (`AUTO_PING_INTERVAL_SEC`)
- Validation (zod), centralised error handling, SSRF protection, 30-day TTL on history

## Tech stack
MongoDB + Mongoose · Express.js · React 18 (Vite) · Node.js · axios · zod · helmet · Jest + Supertest

## Architecture
```
client (React)  --/api-->  Express routes -> controllers -> services -> Mongoose models -> MongoDB
                                                  |
                                                  +-> pingService (axios) -> target URL
```
```
server/src
  config/db.js            Mongo connection
  models/Endpoint.js      monitored endpoint + latest-check snapshot
  models/Ping.js          one document per check (time series, indexed, TTL)
  services/pingService.js HTTP check + classify() + persistence
  services/scheduler.js   optional interval auto-ping
  controllers/            request handling, zod validation, aggregation
  routes/                 REST routes
  middleware/             error handler, ObjectId validation
  utils/urlSafety.js      SSRF guard
client/src
  api.js                  fetch wrapper with error normalisation
  components/             EndpointForm, EndpointCard, StatusBadge, LatencyChart
```

### API
| Method | Route | Description |
|---|---|---|
| GET | `/api/endpoints` | List endpoints with 24h stats |
| POST | `/api/endpoints` | Create endpoint |
| GET | `/api/endpoints/:id` | One endpoint |
| DELETE | `/api/endpoints/:id` | Delete endpoint + its pings |
| POST | `/api/endpoints/:id/ping` | Run a check now |
| GET | `/api/endpoints/:id/pings?limit=50` | History, newest first (max 200) |

## Setup
Prerequisites: Node 18+, MongoDB running locally or a MongoDB Atlas URI.

```bash
# backend
cd server
cp .env.example .env      # edit MONGODB_URI if needed
npm install
npm run dev               # http://localhost:5000

# frontend (new terminal)
cd client
npm install
npm run dev               # http://localhost:5173
```

### Tests
```bash
cd server && npm test
```
`unit.test.js` covers status classification and the SSRF IP check. `api.test.js` tests the API end-to-end against an in-memory MongoDB with axios mocked (first run downloads a MongoDB binary).

## Screenshots
_Add screenshots / GIF here (dashboard, history chart, validation error)._

## Known limitations
- No authentication; all endpoints are shared (single-tenant demo)
- Redirects are not followed (a 3xx counts as a response) to avoid redirect-based SSRF
- Private/localhost URLs are blocked unless `ALLOW_PRIVATE_URLS=true`
- Auto-ping uses an in-process timer (not a distributed job queue); the dashboard polls every 15s rather than using WebSockets
- Response time measures time to response headers, not full body download

## AI development experience (Code0)
> **Fill this in honestly with what you actually did.** Describe how you used Code0 overall, then list 3–5 specific tasks, each with: what you asked Code0, how it helped, what you independently verified (tests you ran, edge cases you checked by hand, things you changed), and the final outcome.

### 1. <Task, e.g. "Designing the Ping schema and index">
- **Prompt / use of Code0:**
- **How it helped:**
- **What I verified independently:**
- **Outcome:**

### 2. 
### 3. 
