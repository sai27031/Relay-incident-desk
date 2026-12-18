# Relay Incident Desk

Relay is a MERN application for tracking service incidents across shifts. When checkout fails, the next engineer needs to know who is investigating, what customers are seeing and which fixes have already been tried. Relay keeps those details in one timeline per incident. The dashboard shows which services need attention, and a downloadable handoff gives the next shift the latest note for every open issue.

[Screenshots](#screenshots) · [34-second demo](docs/relay-demo.mp4) · [Setup and Installation](#setup-and-installation) · [Testing](#testing)

## Features

### Incident management

- Report an incident with a title, affected service, severity, lead and impact summary.
- Search by title, incident ID, service or lead. Combine service, severity and status filters.
- Post timestamped notes as the investigation moves through Investigating, Identified, Monitoring and Resolved.
- Review another tab’s changes before resubmitting a draft. Closed reports retain their full timeline.

### Service monitoring and shift handoff

- Check active, total, resolved and critical incident counts.
- Compare daily report volume over the last 14 days in UTC.
- Select a service to see its incident history.
- Review recent activity across services and export open issues to a text file.

## Tech Stack

- **Database** — MongoDB with Mongoose
- **Backend** — Node.js and Express
- **Frontend** — HTML, CSS, JavaScript and React with JSX
- **Build tool** — Vite
- **HTTP client** — Browser Fetch API
- **Validation** — HTML form constraints, Express request checks and Mongoose schemas
- **Testing** — Node.js test runner, a temporary MongoDB database and GitHub Actions

## Architecture

```mermaid
flowchart LR
    A["React UI"] -->|"Fetch · JSON"| B["Express API"]
    B -->|"Mongoose"| C[("MongoDB")]
```

When a responder posts a note, React sends the status, note and last known version to Express. The server checks the incident and appends a history entry. After MongoDB saves it, React reloads the reports and recalculates the dashboard.

### `backend/`

- [server.js](backend/server.js) — Connects to MongoDB and starts the local server.
- [app.js](backend/app.js) — Shares Express routes and error handling between local and Vercel deployments.
- [routes.js](backend/routes.js) — Selects the browser workspace and handles requests to list, create and update incidents.
- [Incident.js](backend/Incident.js) — Defines the incident schema, validates fields and checks the document version during saves.
- [sample.js](backend/sample.js) — Creates fictional reports for a new session.

### `frontend/src/`

- [main.jsx](frontend/src/main.jsx) — Mounts React in [index.html](frontend/index.html) and loads the stylesheet.
- [App.jsx](frontend/src/App.jsx) — Handles navigation, requests, search, filters, activity and the handoff export.
- [Dashboard.jsx](frontend/src/Dashboard.jsx) — Renders the counters, volume chart, service list and incident rows.
- [IncidentForm.jsx](frontend/src/IncidentForm.jsx) — Displays the report form, status updates, draft warnings and timeline.
- [style.css](frontend/src/style.css) — Controls the desktop layout, mobile menu, forms and status indicators.

### Service health calculation

In [shared.js](shared.js), `currentStatus()` reads the last timeline entry. Then `serviceHealth()` checks open reports for one service. Any open SEV-1 means **Outage**. Other open reports mean **Degraded**. With no open reports, the service is **Operational**.

For example, if a service has both a SEV-1 and a SEV-3, resolving the SEV-1 changes the service to Degraded. Resolving the SEV-3 brings it back to Operational.

## API Reference

| Method | Path | Who can call it | Description |
| --- | --- | --- | --- |
| GET | `/api/incidents` | Any visitor | Starts or resumes a session and returns its incidents with `200`. |
| POST | `/api/incidents` | Active session | Creates an Investigating report and returns its ID with `201`. |
| PATCH | `/api/incidents/:id` | Same session, open report | Appends a timeline entry and returns the incident ID with `200`. |

**Create an incident** with a JSON body like the one below.

```json
{
  "title": "Missing order receipts",
  "service": "Web App",
  "severity": "SEV-1",
  "lead": "Anu Reddy",
  "note": "Customers cannot open order receipts."
}
```

**Post an update** using the full MongoDB `_id` in the URL and the latest `__v` as `version`.

```json
{
  "status": "Identified",
  "note": "Found a problem in the receipt template.",
  "version": 0
}
```

Titles must contain 5–100 characters and notes 5–600. The API returns a JSON error message for malformed requests (`400`), missing sessions on writes (`401`), missing reports (`404`), stale or closed reports (`409`), oversized requests (`413`) and invalid field values (`422`).

## Setup and Installation

### Prerequisites

- [Node.js 24](https://nodejs.org/) with npm
- A running [MongoDB Community 8](https://www.mongodb.com/docs/manual/administration/install-community/) server or a MongoDB Atlas connection
- Git to clone the repository

### Steps

```bash
git clone https://github.com/sai27031/relay-incident-desk.git
cd relay-incident-desk
npm ci
```

One install covers both the frontend and backend. Local MongoDB works with the defaults. To override them, copy [.env.example](.env.example) to `.env` in the project root.

| Variable | Meaning | Default |
| --- | --- | --- |
| `MONGODB_URI` | Application database | `mongodb://127.0.0.1:27017/relay_js` |
| `PORT` | Express port for the UI and API | `4310` |
| `HOST` | Address the server listens on | `127.0.0.1` |
| `TEST_MONGODB_URI` | Server for temporary test databases | `mongodb://127.0.0.1:27017` |

For Atlas, allow your IP in Network Access and include the database name in your connection string. Keep credentials in the private `.env` file.

## Running the App

From the project root, run

```bash
npm start
```

Vite builds the frontend and Express serves it at [http://127.0.0.1:4310](http://127.0.0.1:4310). Stop with Ctrl+C and restart after editing the source.

**Demo workspace** — The first visit creates 39 fictional reports, including three open incidents. No registration or seed command is needed. Try opening **Payment processing failures**, choosing **Resolved**, adding a verification note and clicking **Post update**. Payment Service returns to Operational and the handoff lists two remaining incidents.

### Deploying on Vercel

Keep the repository root as the project root. [vercel.json](vercel.json) runs `npm run build` and publishes `frontend/dist`. The functions in [api/](api/) handle the incident list, creation and updates using the same Express app as local development.

Set `MONGODB_URI` in the Vercel project’s Production environment before deploying. Use a hosted database such as MongoDB Atlas with a dedicated database user, a database name in the URI and network access for the deployment. Keep the URI server-side. Redeploy after changing environment variables. Verify that `/api/incidents` returns JSON and that a new report survives a refresh.

## Screenshots

### Overview dashboard

![Four incident counters, 14 days of report volume, service health and three active incidents](docs/overview.png)

### Create a new incident

![Completed form reporting missing order receipts for the Web App](docs/new.png)

### Incident list after creating a report

![Missing order receipts appears first in the list of 40 incidents](docs/list.png)

### Search and filters

![Searching by lead and filtering by severity and status returns one incident](docs/filters.png)

### No matching incidents

![The incident list shows an empty result when the filters exclude the report](docs/empty.png)

### Update an incident

![Status selector, update note field and original customer impact in the timeline](docs/update.png)

### Conflicting updates in two tabs

![A warning offers Use latest details and preserves the unsent note](docs/conflict.png)

### Service health

![Six services with health indicators including the Web App outage](docs/services.png)

### Shift handoff and text export

![Four open reports with the latest notes and the Export text link](docs/handoff.png)

### Resolved incident timeline

![Read-only timeline from the initial receipt problem to verification on two orders](docs/timeline.png)

### Activity across services

![Recent updates in reverse chronological order, starting with the receipt resolution](docs/activity.png)

### Quick guide

![Instructions for trying a recovery, checking service health and finding a report](docs/guide.png)

### Connection error and retry

![A failed initial request displays an error and a Retry button](docs/retry.png)

### Mobile dashboard and incident list

<img src="docs/phone.png" width="42%" alt="Mobile dashboard with stacked panels"> <img src="docs/mobile-list.png" width="42%" alt="Mobile incident list filtered to Web App">

## Testing

### Automated tests

With MongoDB running, execute the following command from the project root.

```bash
npm test
```

[incidents.test.js](tests/incidents.test.js) creates a temporary database and removes it after five tests.

1. Separate browser sessions cannot update each other’s reports.
2. Invalid input leaves the database unchanged.
3. Opening, updating and resolving a report preserves its history.
4. Two simultaneous updates with the same version produce one success and one conflict.
5. Service health follows the highest open severity and ignores resolved incidents.

[GitHub Actions](.github/workflows/check.yml) installs dependencies, builds the UI and runs these tests on pushes and pull requests.

### Browser checks

The browser walkthrough covered ten screen widths, search and filtering, creating a report, recovering a draft, exporting a handoff, resolving a report, reopening its history and retrying a failed load. At 320 pixels, adjacent chart dates originally overlapped. Reducing the number of visible date labels kept all 14 daily counts readable.

To reproduce the conflict, open the same report in two tabs. Post an update in the first tab, then submit a different note in the second. Check that the draft remains visible. Select **Use latest details**, review the status and post again.

## AI Development Experience with Code0

OpenAI Codex assisted with implementation and testing and operated [Frigga Code0](https://marketplace.visualstudio.com/items?itemName=frigga.code0) in VS Code. The local **Files** view helped locate the relevant modules. **Inline Blame** linked the reviewed lines to the JavaScript rebuild. The four reviews used local extension features only. The [Code0 development log](CODE0_LOG.md) includes the screenshots and independent checks.

- **Service health** — Checked that resolving one critical report leaves the service degraded while another issue remains open.
- **Concurrent updates** — Confirmed that two submissions added only one entry for the same version.
- **Draft recovery** — Verified that an unsent note survives a conflict and can be copied if the incident closes.
- **Chart dates** — Compared each daily bar with the opening dates returned by the API.

## Known Limitations

- A browser session cookie selects the workspace. There are no user accounts or shared team permissions.
- Use **Refresh** to fetch changes made in another tab.
- Health reflects reported incidents. Relay does not probe live services.
- Losing the session cookie starts a fresh workspace. Old documents remain in MongoDB.
- The service list is fixed and the browser loads the complete incident history. Larger deployments would need pagination and retention rules.

## Author

**Talanki Sai Sujan** — [@sai27031](https://github.com/sai27031)
