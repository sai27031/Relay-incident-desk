import { leads, severities, type Incident, type Workspace, type Stage } from '../shared/model.ts';

const services = [
  'API Gateway',
  'Payment Service',
  'Auth Service',
  'Web App',
  'Database',
  'Notifications',
];
const minute = 60000;
const day = 1440 * minute;
const history = [
  [
    'High latency on product requests',
    'Product queries slowed down after a cache refresh.',
    'Repopulated the cache and confirmed normal request times.',
  ],
  [
    'Settlement retries above threshold',
    'Card settlements entered the retry queue.',
    'Replayed failed requests using their original idempotency keys.',
  ],
  [
    'Delayed verification emails',
    'New customers reported delays in email verification.',
    'Resumed delivery through the standby mail provider.',
  ],
  [
    'Dashboard assets failed to load',
    'An incomplete deploy left missing static assets.',
    'Restored the previous asset manifest and checked the affected routes.',
  ],
  [
    'Slow replica reads',
    'Reports occasionally returned stale records.',
    'Moved reads to the primary until the replica caught up.',
  ],
  [
    'Push delivery delay',
    'Mobile alerts accumulated in the worker queue.',
    'Scaled up the delivery workers and confirmed the queue drained.',
  ],
];

export function sampleWorkspace(now: number): Workspace {
  const incidents: Incident[] = [];
  let id = 1000;
  function add(
    title: string,
    summary: string,
    service: number,
    level: number,
    leadIndex: number,
    opened: number,
    stage: Stage,
    note: string,
    duration: number,
  ) {
    const lead = leads[leadIndex];
    const severity = severities[level];
    const events: Incident['events'] = [
      { at: opened, stage: 'Investigating', lead, severity, note: summary },
    ];
    if (note) events.push({ at: opened + duration * minute, stage, lead, severity, note });
    incidents.push({
      id: ++id,
      title,
      summary,
      service: services[service],
      severity,
      lead,
      opened,
      stage,
      events,
    });
  }
  // A deterministic history relative to the first visit. Never use fixture counters in the UI.
  const midnight = Math.floor(now / day) * day;
  const counts = [
    0, 2, 3, 1, 4, 3, 2, 5, 3, 1, 3, 5, 2, 1, 3, 1, 3, 2, 2, 0, 4, 3, 2, 2, 4, 0, 3, 1, 2, 2,
  ];
  for (let d = 59; d > 0; d--) {
    const count = d < 30 ? counts[d] : (d * 7) % 5;
    for (let j = 0; j < count; j++) {
      const service = (d + 5 * j) % services.length;
      const [title, summary, note] = history[service];
      const start = midnight - day * d + (60 + j * 235 + ((d * 31) % 100)) * minute;
      add(
        title,
        summary,
        service,
        1 + ((d + j) % 3),
        (j + d) % leads.length,
        start,
        'Resolved',
        note,
        12 + ((d * 23 + j * 17) % 68),
      );
    }
  }
  add(
    'Delayed order confirmations',
    'Customers are receiving order confirmation emails several minutes late.',
    5,
    2,
    2,
    now - 137 * minute,
    'Monitoring',
    'Increased worker capacity. Watching delivery latency as the backlog clears.',
    105,
  );
  add(
    'Elevated API response times',
    'P95 latency on the orders endpoint rose from 180 ms to 1.8 s.',
    0,
    1,
    1,
    now - 46 * minute,
    'Identified',
    'Traced the increase to a slow upstream pricing query. Preparing a rollback.',
    26,
  );
  add(
    'Payment processing failures',
    'Card authorization requests are timing out at checkout. The payments team is checking gateway logs.',
    1,
    0,
    0,
    now - 12 * minute,
    'Investigating',
    '',
    0,
  );
  return { revision: 1, shareKey: null, services: [...services], incidents: incidents.reverse() };
}
