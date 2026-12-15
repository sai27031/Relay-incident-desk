import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { existsSync } from 'node:fs';
import { MongoClient } from 'mongodb';
import { createApp } from '../server/api.ts';
import { WorkspaceStore } from '../server/workspaces.ts';

if (existsSync('.env')) process.loadEnvFile();
const client = new MongoClient(process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017', {
  serverSelectionTimeoutMS: 3000,
});
const db = client.db('relay_test_' + randomUUID().replaceAll('-', ''));
const store = new WorkspaceStore(db);
const server = createApp(store).listen(0, '127.0.0.1');
let base: string;
let cookie = '';
const input = {
  title: 'Cache writes failing',
  summary: 'New sessions are lost on reload.',
  service: 'Web App',
  severity: 'SEV-2',
  lead: 'Sai Sujan',
};
const event = {
  version: 1,
  lead: input.lead,
  stage: 'Identified',
  severity: 'SEV-1',
  note: 'The cache partition is full.',
};
async function call(path: string, method = 'GET', body?: unknown, session = cookie) {
  const response = await fetch(base + path, {
    method,
    headers: { cookie: session, 'content-type': 'application/json' },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
  return { status: response.status, headers: response.headers, data: await response.json() };
}

before(async () => {
  if (!server.listening) await once(server, 'listening');
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  base = 'http://127.0.0.1:' + address.port + '/api';
  await store.prepare();
  const first = await call('/workspace');
  const header = first.headers.get('set-cookie')!;
  assert.match(header, /HttpOnly/);
  cookie = header.split(';')[0];
});
after(async () => {
  server.close();
  await db.dropDatabase().finally(() => client.close());
});

test('session isolation and MongoDB index configuration', async () => {
  const a = await call('/workspace');
  const b = await call('/workspace', 'GET', undefined, '');
  assert.ok(!a.data._id);
  assert.equal((await call('/workspace?since=' + a.data.revision)).data, null);
  assert.equal((await call('/workspace?since=0')).data.revision, a.data.revision);
  assert.notEqual(b.headers.get('set-cookie')?.split(';')[0], cookie);
  assert.equal(await db.collection('workspaces').countDocuments(), 2);
  const indexes = await db.collection('workspaces').indexes();
  assert.ok(indexes.some((i) => i.expireAfterSeconds === 0));
  assert.equal((await call('/incidents', 'POST', input, '')).status, 401);
});
test('rejects invalid input before writes', async () => {
  for (const bad of [
    { severity: 'bad' },
    { summary: '   ' },
    { service: 'Missing' },
    { stage: 'Resolved' },
    { title: 'x'.repeat(101) },
    { title: {} },
  ]) {
    assert.equal((await call('/incidents', 'POST', { ...input, ...bad })).status, 422);
  }
  assert.equal((await call('/incidents', 'POST', '{')).status, 400);
  assert.equal((await call('/incidents', 'POST', { extra: 'a'.repeat(13000) })).status, 413);
  assert.equal((await call('/incidents/bad/updates', 'POST', event)).status, 400);
  assert.equal((await call('/incidents/999/updates', 'POST', event)).status, 404);
  assert.equal((await call('/workspace')).data.revision, 1);
});
test('service uniqueness is case insensitive and trims whitespace', async () => {
  const first = await call('/services', 'POST', { name: ' Billing  ' });
  assert.equal(first.status, 201);
  assert.equal(first.data.services.at(-1), 'Billing');
  assert.equal((await call('/services', 'POST', { name: 'billing' })).status, 409);
});
test('concurrent creates both survive and conflicting edits cannot overwrite one another', async () => {
  const responses = await Promise.all([
    call('/incidents', 'POST', input),
    call('/incidents', 'POST', { ...input, service: 'Database' }),
  ]);
  assert.deepEqual(
    responses.map((r) => r.status),
    [201, 201],
  );
  const rows = (await call('/workspace')).data.incidents;
  assert.equal(rows[0].id, rows[1].id + 1);
  const path = '/incidents/' + rows[0].id + '/updates';
  const edits = await Promise.all([
    call(path, 'POST', event),
    call(path, 'POST', { ...event, note: 'Additional capacity needed.' }),
  ]);
  assert.deepEqual(edits.map((r) => r.status).sort(), [200, 409]);
  const saved = (await call('/workspace')).data.incidents[0];
  assert.equal(saved.events.length, 2);
  assert.equal(saved.stage, 'Identified');
  const resolved = await call(path, 'POST', {
    ...event,
    stage: 'Resolved',
    version: 2,
    note: 'Increased capacity and verified new sessions.',
  });
  assert.equal(resolved.status, 200);
  assert.equal((await call(path, 'POST', { ...event, version: 3 })).status, 409);
  assert.equal((await call('/workspace')).data.incidents[0].events.length, 3);
});
test('public link returns only service health and can be revoked', async () => {
  const enabled = await call('/status', 'PUT', { enabled: true });
  const path = '/status/' + enabled.data.shareKey;
  const publicView = await call(path, 'GET', undefined, '');
  assert.deepEqual(Object.keys(publicView.data), ['services']);
  assert.ok(
    publicView.data.services.every((s: object) => Object.keys(s).sort().join() === 'name,state'),
  );
  assert.ok(publicView.data.services.some((s: { state: string }) => s.state === 'Outage'));
  await call('/status', 'PUT', { enabled: false });
  assert.equal((await call(path)).status, 404);
});
test('expired sessions fail even before TTL cleanup', async () => {
  const { secret } = await store.create();
  await db.collection('workspaces').updateMany({}, { $set: { expiresAt: new Date(0) } });
  assert.equal(await store.read(secret), null);
  assert.equal((await call('/workspace?since=3')).status, 401);
});
