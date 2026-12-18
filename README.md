# Endpoint Health Monitor (API Uptime Monitor – Lite)

A small developer tool built using the **MERN stack**. Register public URLs/APIs, click **Ping Now**, and the backend makes a real HTTP request, then records the status code and response time as a time-series in MongoDB. The dashboard shows Up / Slow / Down badges, a latency history chart and a 24-hour uptime percentage, and flags slow or failing endpoints.

## Problem it solves

Development and cloud teams need a quick way to know whether the APIs they depend on are healthy and how fast they respond, without setting up a full observability stack.

## Features

- Add and delete monitored endpoints from the UI (name, URL, GET/HEAD, timeout and slow threshold).
- Endpoint details (name, timeout, slow threshold) can be updated through the `PUT` API. There is no edit form in the UI yet.
- **Ping Now:** Real HTTP check using Axios; records 200, 404, 500, timeout and DNS/network errors.
- Status classification:
  - **Up:** 2xx/3xx responses within the configured threshold.
  - **Slow:** 2xx/3xx responses exceeding the configured threshold.
  - **Down:** 4xx/5xx responses, timeouts and network errors.
- Latency history bar chart (SVG, colour-coded, with slow-threshold line) and last-10 checks table.
- 24-hour uptime percentage and average latency using MongoDB aggregation.
- Failing and slow endpoints highlighted on the dashboard.
- Optional background auto-ping (`AUTO_PING_INTERVAL_SEC`).
- Input validation using Zod, centralized error handling, SSRF protection and 30-day TTL on ping history.

## Tech Stack

- **Frontend:** React 18, Vite
- **Backend:** Node.js, Express.js
- **Database:** MongoDB, Mongoose
- **HTTP requests:** Axios
- **Validation:** Zod
- **Security:** Helmet, SSRF protection
- **Testing:** Jest, Supertest

## Architecture

```text
client (React)
     |
     | /api
     v
Express Routes
     |
     v
Controllers
     |
     v
Services
     |
     v
Mongoose Models
     |
     v
MongoDB

Ping Service
     |
     v
Axios HTTP Request
     |
     v
Target URL
```

### Project Structure

```text
server/src
  config/db.js            MongoDB connection
  models/Endpoint.js      Monitored endpoint and latest-check snapshot
  models/Ping.js          One document per check (time series, indexes, TTL)
  services/pingService.js HTTP check, classification and persistence
  services/scheduler.js   Optional interval-based auto-ping
  controllers/            Request handling, validation and aggregation
  routes/                 REST API routes
  middleware/             Error handler and ObjectId validation
  utils/urlSafety.js      SSRF protection

client/src
  api.js                  Fetch wrapper with error normalization
  components/             EndpointForm, EndpointCard, StatusBadge, LatencyChart
```

## API Endpoints

| Method | Route | Description |
|---|---|---|
| GET | `/api/endpoints` | List endpoints with 24-hour statistics |
| POST | `/api/endpoints` | Create an endpoint |
| GET | `/api/endpoints/:id` | Get one endpoint |
| PUT | `/api/endpoints/:id` | Update an endpoint's name, timeout and slow threshold (all three are required). The URL cannot be changed; a `url` field in the request is ignored. Delete and re-add the endpoint to change its URL |
| DELETE | `/api/endpoints/:id` | Delete endpoint and its ping history |
| POST | `/api/endpoints/:id/ping` | Run a ping immediately |
| GET | `/api/endpoints/:id/pings?limit=50` | Fetch ping history (maximum 200) |

Errors are returned as JSON (`{ "error": "...", "details": [...] }`) with status `400` (validation, bad id, blocked URL), `404` (unknown endpoint) or `500`.

## Setup and Installation

### Prerequisites

- Node.js 18 or later
- MongoDB running locally or a MongoDB Atlas connection URI
- npm

### 1. Clone the repository

```bash
git clone https://github.com/vr0016/uptimemonitor.git
cd uptimemonitor
```

### 2. Backend setup

```bash
cd server
cp .env.example .env
```

Set `MONGODB_URI` and other variables in `.env`, then:

```bash
npm install
npm run dev
```

Backend runs at `http://localhost:5000`.

### 3. Frontend setup

Open another terminal:

```bash
cd client
npm install
npm run dev
```

Frontend runs at `http://localhost:5173`.

To monitor a service on your own machine (for example `http://localhost:3000`), set `ALLOW_PRIVATE_URLS=true` in `server/.env`. This disables the SSRF protection, so use it for local testing only.

## Testing

```bash
cd server
npm test
```

- `unit.test.js` covers status classification and the SSRF IP check.
- `api.test.js` covers the create, ping, history, delete and error-handling workflows using an in-memory MongoDB instance and mocked Axios requests. The first run may download an in-memory MongoDB binary.

Automated tests for the `PUT` update route have **not** been written yet. That endpoint was tested manually only. Writing these tests is listed under Known Limitations.

## Screenshots

**Dashboard: one endpoint Up (`example.com`) and one Down (`httpbin.org/status/500`, returning HTTP 500), with the header summary, last status, latency, 24-hour uptime and check count**

![Dashboard showing an Up and a Down endpoint](docs/dashboard.png)

**Latency history: colour-coded bar chart with the dashed slow-threshold line, and the table of recent checks (state, status code, latency)**

![Latency history chart and checks table](docs/history.png)

## Known Limitations

- No authentication; all endpoints are shared (single-tenant demo).
- Redirects are not followed. A 3xx response is recorded without following the redirect to avoid redirect-based SSRF.
- Private and localhost URLs are blocked unless `ALLOW_PRIVATE_URLS=true`.
- The URL of an existing endpoint cannot be changed through the update API (delete and re-add it).
- `PUT` requires all three fields (name, timeout, slow threshold); partial updates are not supported.
- There is no edit form in the UI; endpoint updates are only available through the `PUT` API.
- Automated tests for the `PUT` route are not written yet.
- Auto-ping uses an in-process timer rather than a distributed job queue.
- The dashboard polls every 15 seconds rather than using WebSockets.
- Response time measures time to response headers, not full body download.

## AI Development Experience – Code0

Code0, a VS Code AI development extension, was used during the development and review of this application. It assisted with understanding the existing backend implementation, investigating technical decisions, adding an update API endpoint, reviewing it for security issues and planning edge-case tests.

Code0 did not work out of the box. It first failed to connect its MCP server through GitHub Copilot, so I switched its provider to OpenRouter. Partway through the session, the free OpenRouter tier reached its daily limit (50 requests per day), so Code0 could not finish the later tasks. Activities 1 and 2 were completed, activity 3 was implemented, and activities 4 and 5 are documented as proposals that were not completed, as described below.

Code0's suggestions were checked against the project files and treated as items to verify, not assumed to be correct.

### 1. Backend Ping Workflow Analysis

- **Prompt / Use of Code0:** Asked Code0 to explain how the backend handles a ping, starting from the Express route and tracing the complete execution flow up to the MongoDB database write.
- **How it helped:** Code0 explored the repository and traced the request through `endpointRoutes.js`, `endpointController.js`, `pingService.js` and the Mongoose models. It explained ObjectId validation, endpoint lookup, Axios HTTP requests, response-time calculation, status classification, SSRF protection and database persistence. It also explained how the scheduler reuses the same ping service for automatic checks.
- **What I verified independently:** Inspected the route, controller, ping service and database models to confirm the explanation matched the code. Checked the `Ping.create()` and `Endpoint.updateOne()` operations responsible for storing ping history and updating the latest endpoint status.
- **Outcome:** Gained a clearer understanding of the complete backend ping lifecycle and how API requests, service-layer logic and MongoDB persistence work together.

### 2. Understanding Axios HTTP Status Handling

- **Prompt / Use of Code0:** Asked Code0 why `validateStatus: () => true` is used in `pingService.js` and what would happen to HTTP 404 and 500 responses without it.
- **How it helped:** Code0 explained Axios's default behaviour of rejecting non-2xx HTTP responses and how this would affect the application's error-handling flow. It clarified how accepting all HTTP status codes allows the application to preserve actual response codes and classify them correctly.
- **What I verified independently:** Inspected the Axios configuration, try-catch handling and `classify()` function in `pingService.js` to understand how HTTP errors differ from network failures.
- **Outcome:** Understood why preserving actual HTTP status codes is important in an uptime monitoring application. A 404 response, a 500 response and a network timeout should be distinguishable rather than treated as identical failures.

### 3. Implementing an Endpoint Update API

- **Prompt / Use of Code0:** Asked Code0 to add a `PUT /api/endpoints/:id` route so users could edit an endpoint's name, timeout and slow-response threshold, following the existing create-handler pattern.
- **How it helped:** Code0 modified `endpointRoutes.js` to add the PUT route and worked on the controller implementation in `endpointController.js`. It introduced an update validation schema using Zod, retrieved the existing endpoint using `findOr404()`, updated the requested fields and saved the document using Mongoose. It also kept the existing response format by including endpoint statistics.
- **What I verified independently:** Reviewed the route registration, update schema, controller handler and Mongoose save operation, and checked how the implementation follows the existing endpoint creation and retrieval patterns.
- **Outcome:** Extended the API with endpoint update functionality while keeping the existing controller structure, validation approach and response format. The update route requires name, timeout and slow threshold together.

### 4. Security Review – SSRF Protection During Endpoint Updates

- **Prompt / Use of Code0:** Asked Code0 whether changing an endpoint URL through the new update API would still pass through the private-IP security check.
- **How it helped:** Code0 identified that the initial update schema did not accept a URL and that supporting URL changes would need additional validation. It proposed making the URL optional, validating its format and HTTP/HTTPS protocol, and calling `assertPublicUrl()` before saving a changed URL.
- **What I verified independently:** Reviewed the existing URL validation and SSRF protection in `urlSafety.js` and compared the proposed update flow with the existing endpoint creation flow.
- **Outcome:** Identified an important security consideration: any future support for URL changes must receive the same SSRF protection as URL creation. The follow-up edits were not applied because of Code0 approval restrictions in the session and, later, OpenRouter's daily free limit. The update API therefore does not accept URL changes, so no SSRF bypass exists in the current code.

### 5. Identifying Missing API Test Cases

- **Prompt / Use of Code0:** Asked Code0 to inspect the existing `api.test.js` tests, identify missing edge cases for the PUT endpoint and add the corresponding tests without modifying application code.
- **How it helped:** Code0 reviewed the existing tests and proposed additional scenarios covering successful updates, partial updates, missing names, invalid timeout values, invalid URLs, URL changes, unknown endpoint IDs and malformed ObjectIds.
- **What I verified independently:** Reviewed the proposed test cases against the update endpoint's requirements and the existing API validation behaviour. Code0's attempts to edit the test file and run the test suite hit approval and environment restrictions, and the OpenRouter daily limit then stopped further requests.
- **Outcome:** Identified the test scenarios needed to cover the update endpoint. These tests were not added or run, and no claim is made that they pass. Adding them is listed under Known Limitations.

### Overall Learning

Using Code0 helped me understand the existing application more deeply and explore how individual implementation decisions affect functionality, security and maintainability. It also helped identify areas where additional validation and testing were necessary.

I used its explanations and suggestions as a starting point, reviewed the relevant implementation files and treated generated changes and recommendations as items requiring independent verification.