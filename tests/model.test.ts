import assert from 'node:assert/strict';
import test from 'node:test';
import { serviceHealth, type Workspace } from '../shared/model.ts';
import { report, update } from '../server/actions.ts';
import { day, measure } from '../web/metrics.ts';

const incident = {
  title: 'Slow dashboard',
  service: 'App',
  severity: 'SEV-2',
  lead: 'Maya Chen',
  summary: 'Long delay before results appear.',
} as const;
const done = {
  version: 1,
  lead: incident.lead,
  severity: incident.severity,
  stage: 'Resolved',
  note: 'Checked latency after the rollback.',
} as const;
function blank(): Workspace {
  return { services: ['App'], incidents: [], shareKey: null, revision: 1 };
}
test('an outage takes precedence until its last critical incident closes', () => {
  const ws = blank();
  report(ws, incident);
  report(ws, { ...incident, severity: 'SEV-1' });
  assert.equal(serviceHealth(ws)[0].state, 'Outage');
  update(ws, 1002, done);
  assert.equal(serviceHealth(ws)[0].state, 'Degraded');
  update(ws, 1001, done);
  assert.equal(serviceHealth(ws)[0].state, 'Operational');
});
test('count openings and closures separately at the UTC reporting boundary', () => {
  const ws = blank();
  const now = Date.UTC(2026, 6, 6, 12);
  const start = Date.UTC(2026, 5, 30);
  report(ws, incident, start - 1);
  update(ws, 1001, done, start + 59999);
  report(ws, incident, start);
  report(ws, incident, now);
  const m = measure(ws.incidents, now, 7);
  assert.equal(m.start, start);
  assert.deepEqual(m.current, [1, 0, 0, 0, 0, 0, 1]);
  assert.equal(m.previous.at(-1), 1);
  assert.equal(m.average, 60000);
  assert.equal(m.active.length, 2);
  assert.equal(measure(ws.incidents, now + 7 * day, 7).average, null);
});
test('a failed fix can return to investigation without rewriting history', () => {
  const ws = blank();
  report(ws, incident);
  update(ws, 1001, { ...done, stage: 'Monitoring' });
  assert.throws(
    () => update(ws, 1001, { ...done, stage: 'Identified', version: 2 }),
    /Invalid status/,
  );
  update(ws, 1001, {
    ...done,
    stage: 'Investigating',
    version: 2,
    note: 'Symptoms returned during monitoring.',
  });
  assert.deepEqual(
    ws.incidents[0].events.map((e) => e.stage),
    ['Investigating', 'Monitoring', 'Investigating'],
  );
});
