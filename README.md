# Relay · Incident desk

A payment outage starts near the end of a shift. Who is handling it? What have they tried? Is checkout working again? Relay keeps the answers in a timestamped timeline and prepares a handoff for the next responder.

[Watch the 34-second demo](docs/relay-demo.mp4) · [See the mobile view](docs/phone.png) · [Read a completed timeline](docs/timeline.png)

![Relay's overview showing three active incidents, a payment outage and a 14-day chart](docs/overview.png)

## What you can do

- Report an incident with a service, severity, lead and description of the impact.
- Search by title, ID, service or lead. Filter by service, severity and status.
- Record progress from **Investigating** through **Identified**, **Monitoring** and **Resolved**. Each update adds a note. Resolved reports stay available for review.
- Track active, total, resolved and critical reports. The chart counts reports opened each day in UTC.
- Check six services. An open SEV-1 incident means **Outage**. Other open incidents mean **Degraded**. A service with no open incidents is **Operational**.
- Export the latest note for each open incident as a text handoff.

## Run locally

Use [Node.js 24](https://nodejs.org/) with npm and a running [MongoDB Community 8](https://www.mongodb.com/docs/manual/administration/install-community/) server. The app uses plain JavaScript, React with JSX, HTML and CSS. Express serves the React build and API on one port.

If you already have the source ZIP, open the extracted project folder and skip the first two commands.

```sh
git clone https://github.com/sai27031/relay-incident-desk.git
cd relay-incident-desk
npm ci
npm start
```

Open **[http://127.0.0.1:4310](http://127.0.0.1:4310)**. The first visit creates 39 fictional incidents, including three open ones. No seed command or account is needed. Stop the server with Ctrl+C. Restart it after editing the code to rebuild the UI.

The default connection is `mongodb://127.0.0.1:27017/relay_js`. To change the database or port, copy `.env.example` to `.env` and set `MONGODB_URI` or `PORT`. For Atlas, include a database name in the connection string and allow your IP in Network Access. Keep credentials out of Git. The JavaScript edition uses a fresh database and leaves earlier demo data untouched.

## Try an incident

1. Open **Payment processing failures**. Notice that **Payment Service** shows **Outage**.
2. Choose **Identified**. Enter “The latest gateway release is timing out. Starting rollback.” Click **Post update**.
3. Choose **Resolved**. Add “Rolled back the release and verified two successful payments.” Post and close.
4. Check **Overview**. Payment Service is now operational and two incidents remain active. Open **Handoff** and choose **Export text**. The resolved payment report is absent.

## How the code fits together

| File | Responsibility |
| --- | --- |
| [frontend/index.html](frontend/index.html) and [main.jsx](frontend/src/main.jsx) | Give React a root element and render the app. |
| [App.jsx](frontend/src/App.jsx) | Store the current page and reports, call the API with Fetch, apply filters and prepare the handoff. |
| [Dashboard.jsx](frontend/src/Dashboard.jsx) | Render the counters, daily bars, incident rows and service list. |
| [IncidentForm.jsx](frontend/src/IncidentForm.jsx) | Create reports, post notes, show the timeline and preserve drafts after a conflict. |
| [style.css](frontend/src/style.css) | Lay out the dashboard and adapt it to phones. |
| [shared.js](shared.js) | Define allowed choices, read the latest status and calculate health. |
| [backend/server.js](backend/server.js) | Connect Node.js to MongoDB, start Express, serve the Vite build and handle errors. |
| [backend/routes.js](backend/routes.js) | Select the browser session and handle the three API requests. |
| [backend/Incident.js](backend/Incident.js) | Define and validate one Mongoose document per incident, including its history. |
| [backend/sample.js](backend/sample.js) | Create fictional reports for a new session. |

### A request from start to finish

React sends JSON to Express. The route checks the request, then Mongoose validates the document and saves it in MongoDB. After a successful write, React fetches the current list. The last history entry determines status, so each new note updates the dashboard and timeline together.

| Method | Path | Request and response |
| --- | --- | --- |
| GET | `/api/incidents` | Starts or resumes a browser session. Returns an array of reports. |
| POST | `/api/incidents` | Accepts `title`, `service`, `severity`, `lead` and `note`. Returns an ID with HTTP 201. |
| PATCH | `/api/incidents/:id` | Accepts `status`, `note` and `version` from the report’s `__v`. Returns its ID with HTTP 200. |

Titles are 5–100 characters and notes are 5–600. The API checks types and allowed values. Errors return a JSON `error` message. A missing report returns 404. A stale edit or a write to a resolved report returns 409.

**Two tabs can review the same incident.** If one posts first, the route compares the other tab’s version with the stored version. Mongoose also checks the version during the save in case both requests read the same document at once. The second tab keeps its draft and offers **Use latest details**. If the other tab already resolved the incident, the draft remains available to copy.

## Testing

Run `npm test` with MongoDB running locally. The five tests in [incidents.test.js](tests/incidents.test.js) use Node’s test runner and an isolated database with a random name. They remove that database at the end. To use a separate test server, set `TEST_MONGODB_URI` to a connection that permits temporary databases.

The suite covers session isolation, invalid input, stored history, simultaneous updates and health rules. [GitHub Actions](.github/workflows/check.yml) runs the build and tests on pushes and pull requests.

Browser checks also covered reporting from a phone, searching and filtering, exporting a handoff, retrying a failed load and resolving conflicts in two tabs. A narrow-screen check caught overlapping chart dates at 320 pixels. Showing fewer date labels fixed the overlap while preserving all 14 daily counts.

## Code0 development log

During development, OpenAI Codex operated [Frigga Code0](https://marketplace.visualstudio.com/items?itemName=frigga.code0) in an isolated VS Code profile. Its local **Files** view helped locate the relevant modules. **Inline Blame** connected the lines under review to the JavaScript rebuild in `0b9217a`. These were local source reviews. Code0 chat and cloud indexing were not used. The checks below ran independently of the extension.

| Review and screenshot | How the extension helped | Independent check and outcome |
| --- | --- | --- |
| [Service health](docs/code0/health.png) | Located the severity rule in `shared.js` and traced the order of the checks. | Tested two open incidents on one service. Resolving the critical one changed Outage to Degraded. Resolving the second restored Operational. |
| [Concurrent writes](docs/code0/api.png) | Located the version comparison in the PATCH route and followed the save into the Mongoose model. | Sent two requests with the same version. One returned 200, one returned 409 and the timeline grew by one entry. |
| [Draft recovery](docs/code0/draft.png) | Found the version and note state in `IncidentForm.jsx` and compared it with the server check. | Posted from two tabs, reviewed the newer timeline and reused the draft. After another tab resolved the report, the unsent note could still be copied. |
| [Daily counts](docs/code0/chart.png) | Located the UTC day boundaries in the dashboard’s chart component. | Compared all 14 bars with opening dates returned by the API in a browser set to Indian Standard Time. All counts matched. |

## Scope

This is a single-browser demo for fictional data. An HTTP-only session cookie selects the workspace. Tabs in the same browser profile share it. Click **Refresh** to see changes from another tab. Losing the cookie starts a new workspace, and older documents stay in MongoDB. There is no account login, shared team access or automatic monitoring. Production use would require authentication, access controls, retention limits and pagination.

The interface uses [Inter](frontend/public/Inter-LICENSE.txt) under the SIL Open Font License.
