# Code0 Development Log

During development, OpenAI Codex operated [Frigga Code0](https://marketplace.visualstudio.com/items?itemName=frigga.code0) in an isolated VS Code profile. Its local **Files** view helped locate the relevant modules. **Inline Blame** connected the lines under review to the JavaScript rebuild in `0b9217a`. These were local source reviews. Code0 chat and cloud indexing were not used. The checks below ran independently of the extension.

### Service health

Located the severity rule in `shared.js` and traced the order of the checks.

Tested two open incidents on one service. Resolving the critical one changed Outage to Degraded. Resolving the second restored Operational.

![Service health](docs/code0/health.png)

### Concurrent writes

Located the version comparison in the PATCH route and followed the save into the Mongoose model.

Sent two requests with the same version. One returned 200, one returned 409 and the timeline grew by one entry.

![Concurrent writes](docs/code0/api.png)

### Draft recovery

Found the version and note state in `IncidentForm.jsx` and compared it with the server check.

Posted from two tabs, reviewed the newer timeline and reused the draft. After another tab resolved the report, the unsent note could still be copied.

![Draft recovery](docs/code0/draft.png)

### Daily counts

Located the UTC day boundaries in the dashboard’s chart component.

Compared all 14 bars with opening dates returned by the API in a browser set to Indian Standard Time. All counts matched.

![Daily counts](docs/code0/chart.png)
