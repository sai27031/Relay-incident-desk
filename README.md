# Relay · Incident desk

[![Relay checks](https://github.com/sai27031/relay-incident-desk/actions/workflows/check.yml/badge.svg)](https://github.com/sai27031/relay-incident-desk/actions/workflows/check.yml)

When checkout breaks, the next engineer on call needs three answers. Which service is affected? Who owns the response? What has already been tried?

Relay keeps those answers in one incident timeline. Engineers can record a recovery, hand off open work, and share a service health page without publishing internal notes. The app runs locally with a seeded workspace and requires no account or API key.

![Relay dashboard showing three active incidents, an outage on Payment Service and the previous fourteen days of incident volume](docs/overview.png)

[Incident timeline](docs/timeline.png) · [Mobile view](docs/phone.png) · [Test runs](https://github.com/sai27031/relay-incident-desk/actions)

## Run locally

Clone the repository and choose one setup.

```sh
git clone https://github.com/sai27031/relay-incident-desk.git
cd relay-incident-desk
```

### Docker Compose

With Docker and the Compose plugin running, start both services.

```sh
docker compose up --build
```

Open [127.0.0.1:4310](http://127.0.0.1:4310). MongoDB is accessible only inside the Compose network. Run `docker compose down` to stop the containers. The named volume keeps the data across restarts.

### Node and MongoDB

Use Node.js 22.14 or newer (CI uses 24), npm, and a running MongoDB 8 instance. The default database is `mongodb://127.0.0.1:27017/relay`. To override it, copy `.env.example` to `.env` and edit `MONGODB_URI`. Keep connection strings out of Git.

```sh
npm ci
npm run dev
```

Open [127.0.0.1:4310](http://127.0.0.1:4310). Express hosts Vite in development. To run the optimized frontend, stop the dev server, then run `npm run build` followed by `npm start`. Both modes serve the UI and API on the same port. Set `PORT` to change it.

## Try a recovery in 90 seconds

1. Open **Payment processing failures**. Its critical severity puts Payment Service in **Outage**.
2. Open the same incident in another tab of the same browser. Start a note there and leave it unsent.
3. In the first tab, choose **Identified**, describe the suspected cause and post the update. Return to the other tab. If the update has not reached it yet, try posting the draft.
4. Review the changed timeline and select **Use latest details**. Your draft stays in the form. Choose **Resolved**, describe the recovery check and post.
5. Verify that Payment Service is **Operational**. Find the incident with **Ctrl K** or **⌘ K** and inspect the read-only timeline. The **Handoff** export now excludes it.

![A responder reviewing an identified API latency incident, its severity, incident lead and earlier updates](docs/timeline.png)

## Other workflows

- **Triage** · Filter by service, severity or status. Search by lead, title or incident ID. Reassign an incident and record the reason in the same update.
- **Service health** · Register a service and inspect its queue. Any open SEV-1 means an outage. Other open incidents indicate degradation. Resolving one incident cannot hide another active one.
- **Communication** · Export an internal text handoff or an individual timeline. Create a separate read-only status link, open it in a private window, then revoke it. A local link only works on the same machine.
- **Reporting** · Inspect 7, 14 or 30 UTC calendar days, including today. The chart compares openings with the preceding equal period. Resolution time averages the duration of incidents closed within the period, even if they opened earlier. Active counts always reflect the current state.

## How a write works

```mermaid
flowchart LR
    A[React UI] -->|JSON and session cookie| B[Express API]
    B --> C[Zod validation]
    C --> D[Incident rules]
    D -->|Conditional write| E[(MongoDB)]
    E -->|Updated workspace| A
    F[Read-only status link] --> G[Service health projection]
    G -->|Names and states only| F
    E --> G
```

| Layer                                      | Responsibility                                                                        |
| ------------------------------------------ | ------------------------------------------------------------------------------------- |
| [React 19 and Vite](web/main.tsx)          | Responsive pages, native dialogs, keyboard search, SVG trends and draft state         |
| [Shared TypeScript model](shared/model.ts) | Zod request schemas, status transitions and service health rules                      |
| [Node.js and Express 5](server/api.ts)     | Session cookies, routing, input limits, rate limits and JSON errors                   |
| [Domain actions](server/actions.ts)        | Enforce transitions, assign IDs, append updates and protect closed incidents          |
| [MongoDB driver](server/workspaces.ts)     | Conditional writes, a TTL index for expiry and a unique partial index for status keys |

**Why one document per workspace?** A small, bounded workspace fits in one MongoDB document. A write can change an incident, append its event and increment the workspace revision atomically on standalone MongoDB. The trade-off is that unrelated writes can compete for the same document.

**How conflicts work.** Each update carries the number of events the editor saw. The server compares it with the current timeline, then writes only if the workspace revision still matches. If another request wins, the server rereads and reapplies the rules up to four attempts. An unrelated creation can succeed on retry. A stale timeline returns HTTP 409. The UI preserves the unsent note while the responder reviews newer details on a still-open incident.

**Isolation.** A random, HTTP-only, same-site cookie identifies a browser workspace. MongoDB stores its SHA-256 digest. The server checks expiry on reads and writes independently of background TTL cleanup. A separate revocable key grants access only to service names and health. Visible workspace tabs poll every 15 seconds and unchanged revisions return a small null response.

## API

All routes start with `/api`. Writes require JSON and a valid workspace cookie. Successful writes return the current workspace. Errors return a JSON object with an `error` message.

| Method and route              | Behavior                                                                            |
| ----------------------------- | ----------------------------------------------------------------------------------- |
| GET `/health`                 | Application liveness                                                                |
| GET `/workspace`              | Open this browser's workspace or seed a new one. Optional `since` checks a revision |
| POST `/services`              | Add a case-insensitively unique service                                             |
| POST `/incidents`             | Validate a report and create its first investigating event                          |
| POST `/incidents/:id/updates` | Append a versioned change to an open incident                                       |
| PUT `/status`                 | Enable or revoke the workspace's status link                                        |
| GET `/status/:key`            | Return only service names and health, or 404 for an invalid link                    |

See the [API tests](tests/api.test.ts) for working request bodies and expected responses. Malformed JSON returns 400, missing sessions on writes return 401, conflicting writes return 409, oversized requests return 413, and invalid fields return 422.

## Verification

Run these commands from the checkout with Node dependencies installed and MongoDB running.

```sh
npm run check
npx playwright install chromium --only-shell
npm run test:e2e
```

- `npm run check` checks formatting, runs TypeScript, builds with Vite, and runs nine domain and API tests. The API suite creates a randomly named test database and drops that database when finished. Set `TEST_MONGODB_URI` to use a different test server.
- Five [Playwright tests](e2e/desk.spec.ts) run against the built app on port 4321. They cover phone and desktop layouts, persistence after reload, search, new services, status link revocation, and two-tab conflict recovery. Use `E2E_MONGODB_URI` to override the default local `relay_browser_test` database. Screenshots are written to `test-results/`.
- [GitHub Actions](.github/workflows/check.yml) repeats the checks with MongoDB 8 and Chromium. A separate job builds the Docker image and checks that the stack serves React and can seed a workspace.

## Scope and limits

Relay is a seven-day demo for a single browser profile. Tabs share a workspace. Separate browsers receive independent sample data. Clearing the cookie loses access. Leads are simulated, and service status comes from reports rather than external monitoring. Use fictional data only.

Each workspace holds up to 15 services and 200 incidents including seeded history. Each timeline holds 50 events, with the final slot reserved for resolution. A larger deployment would need authenticated team membership, separate indexed incident records, server-side pagination, TLS with `SECURE_COOKIE=true`, and a shared rate limiter. Handoffs contain internal notes and should stay private.

## AI development experience

OpenAI Codex assisted with implementation, debugging and test automation. The checks above are reproducible against a real MongoDB instance and a browser. The required [Code0 extension](https://marketplace.visualstudio.com/items?itemName=frigga.code0) was installed in a separate VS Code profile. Sign-in and project-specific work in Code0 are pending. No Code0-assisted activities are claimed yet.
