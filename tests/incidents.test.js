import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import { currentStatus, serviceHealth } from '../shared.js';

process.env.NODE_ENV = 'test';
const { app } = await import('../backend/server.js');
const report = { title: 'Missing receipts', lead: 'Anu', service: 'Web App',
  severity: 'SEV-2', note: 'Receipts are missing from the orders page.' };
let server, url, cookie;

before(async () => {
  const uri = process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017';
  await mongoose.connect(uri, { dbName: 'relay_test_' + randomUUID(), serverSelectionTimeoutMS: 5000 });
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  url = 'http://127.0.0.1:' + server.address().port + '/api/incidents';
  const response = await fetch(url);
  cookie = response.headers.get('set-cookie').split(';')[0];
});

after(async () => {
  server?.close();
  if (mongoose.connection.readyState === 1) await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

async function api(method, fields, id = '', session = cookie) {
  const response = await fetch(url + (id ? '/' + id : ''), {
    method, headers: { cookie: session, 'Content-Type': 'application/json' },
    body: JSON.stringify(fields)
  });
  return { status: response.status, data: await response.json() };
}
const update = { version: 0, status: 'Monitoring', note: 'Restored the receipts panel.' };

test('a new session has its own sample reports', async () => {
  const { data } = await api('GET');
  assert.equal(data.length, 39);
  assert.equal(data.filter(row => currentStatus(row) !== 'Resolved').length, 3);
  assert.equal(data[0].workspace, undefined);
  const other = await fetch(url);
  assert.ok(!(await other.json()).some(row => row._id === data[0]._id));
  const otherCookie = other.headers.get('set-cookie').split(';')[0];
  assert.equal((await api('PATCH', update, data[0]._id, otherCookie)).status, 404);
  assert.equal((await api('POST', report, '', '')).status, 401);
});

test('invalid input leaves the database unchanged', async () => {
  const count = (await api('GET')).data.length;
  for (const fields of [{ title: '     ' }, { severity: 'urgent' }, { service: 'unknown' }, { note: 'ok' }])
    assert.equal((await api('POST', { ...report, ...fields })).status, 422);
  assert.equal((await api('POST', { ...report, lead: [] })).status, 400);
  assert.equal((await api('PATCH', update, 'bad-id')).status, 400);
  assert.equal((await api('GET')).data.length, count);
});

test('opening, updating and resolving preserve the history in MongoDB', async () => {
  const { status, data: { id } } = await api('POST', report);
  assert.equal(status, 201);
  assert.equal((await api('PATCH', { ...update, status: 'unknown' }, id)).status, 422);
  assert.equal((await api('PATCH', update, id)).status, 200);
  assert.equal((await api('PATCH', update, id)).status, 409);
  const close = { version: 1, status: 'Resolved', note: 'Verified two new orders.' };
  assert.equal((await api('PATCH', close, id)).status, 200);
  assert.equal((await api('PATCH', { ...update, version: 2 }, id)).status, 409);
  const row = (await api('GET')).data.find(row => row._id === id);
  assert.deepEqual(row.history.map(entry => entry.note), [report.note, update.note, close.note]);
  assert.equal(currentStatus(row), 'Resolved');
});

test('only one simultaneous update wins', async () => {
  const { data: { id } } = await api('POST', report);
  const results = await Promise.all([api('PATCH', update, id), api('PATCH', update, id)]);
  assert.deepEqual(results.map(r => r.status).sort(), [200, 409]);
  assert.equal((await api('GET')).data.find(row => row._id === id).history.length, 2);
});

test('service health takes the highest open severity and ignores resolved incidents', () => {
  const normal = { ...report, history: [{ status: 'Investigating' }] };
  const urgent = { ...normal, severity: 'SEV-1', history: [{ status: 'Identified' }] };
  const rows = [normal, urgent];
  assert.equal(serviceHealth(rows, 'Database'), 'Operational');
  assert.equal(serviceHealth(rows, 'Web App'), 'Outage');
  urgent.history.push({ status: 'Resolved' });
  assert.equal(serviceHealth(rows, 'Web App'), 'Degraded');
  normal.history.push({ status: 'Resolved' });
  assert.equal(serviceHealth(rows, 'Web App'), 'Operational');
});
