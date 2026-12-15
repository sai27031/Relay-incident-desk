import { parseCookie, stringifySetCookie } from 'cookie';
import express, { type ErrorRequestHandler, type Request } from 'express';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { MongoError } from 'mongodb';
import { ZodError } from 'zod';
import {
  createSchema,
  updateSchema,
  publishSchema,
  serviceHealth,
  serviceSchema,
} from '../shared/model.ts';
import { addService, report, update } from './actions.ts';
import { lifetime, Problem, token, type WorkspaceStore } from './workspaces.ts';

const session = (req: Request) => parseCookie(req.headers.cookie || '').relay;
export function createApp(store: WorkspaceStore, dev = false) {
  const app = express();
  app.disable('x-powered-by');
  app.use(
    helmet({
      contentSecurityPolicy: dev ? false : { directives: { 'upgrade-insecure-requests': null } },
      strictTransportSecurity: process.env.SECURE_COOKIE === 'true' ? undefined : false,
    }),
  );
  const api = express.Router();
  app.use('/api', api);
  api.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  api.use(
    rateLimit({
      windowMs: 60000,
      limit: 180,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      message: { error: 'Too many requests. Please wait one minute.' },
    }),
  );
  api.use((req, _res, next) => {
    if (!['GET', 'HEAD'].includes(req.method) && !req.is('application/json'))
      throw new Problem(415, 'Send a JSON request.');
    next();
  });
  api.use(express.json({ limit: '12kb' }));
  api.get('/health', (_req, res) => {
    res.json({ ok: true });
  });
  api.get('/status/:key', async (req, res) => {
    const data = await store.published(req.params.key);
    if (!data) throw new Problem(404, 'This status link is unavailable or has expired.');
    res.json({ services: serviceHealth(data) });
  });
  api.get('/workspace', async (req, res) => {
    const current = await store.read(session(req));
    // A poll must never silently replace an expired workspace with demo data.
    const since = req.query.since;
    if (current) {
      res.json(since === String(current.revision) ? null : current);
      return;
    }
    if (since !== undefined)
      throw new Problem(401, 'Session expired. Reload to open a new workspace.');
    const { secret, data } = await store.create();
    res.setHeader(
      'Set-Cookie',
      stringifySetCookie('relay', secret, {
        maxAge: lifetime,
        httpOnly: true,
        secure: process.env.SECURE_COOKIE === 'true',
        sameSite: 'strict',
        path: '/',
      }),
    );
    res.json(data);
  });
  api.post('/services', async (req, res) => {
    const { name } = serviceSchema.parse(req.body);
    res.status(201).json(await store.change(session(req), (data) => addService(data, name)));
  });
  api.post('/incidents', async (req, res) => {
    const input = createSchema.parse(req.body);
    res.status(201).json(await store.change(session(req), (data) => report(data, input)));
  });
  api.post('/incidents/:id/updates', async (req, res) => {
    if (!/^[1-9]\d{0,7}$/.test(req.params.id)) throw new Problem(400, 'Invalid incident number.');
    const input = updateSchema.parse(req.body);
    res.json(
      await store.change(session(req), (data) => update(data, Number(req.params.id), input)),
    );
  });
  api.put('/status', async (req, res) => {
    const { enabled } = publishSchema.parse(req.body);
    res.json(
      await store.change(session(req), (data) => {
        data.shareKey = enabled ? (data.shareKey ?? token()) : null;
      }),
    );
  });
  api.use(() => {
    throw new Problem(404, 'Route not found.');
  });
  api.use(errors);
  return app;
}

const errors: ErrorRequestHandler = (error, _req, res, _next) => {
  if (error instanceof Problem) {
    res.status(error.status).json({ error: error.message });
    return;
  }
  if (error instanceof ZodError) {
    const issue = error.issues[0];
    res
      .status(422)
      .json({ error: [issue.path.join('.'), issue.message].filter(Boolean).join(' — ') });
    return;
  }
  if (error.type === 'entity.parse.failed') {
    res.status(400).json({ error: 'Malformed JSON.' });
    return;
  }
  if (error.type === 'entity.too.large') {
    res.status(413).json({ error: 'Request too large.' });
    return;
  }
  if (error instanceof MongoError) {
    res.status(503).json({ error: 'Storage unavailable. Try again shortly.' });
    return;
  }
  console.error('Unexpected API error', error.name);
  res.status(500).json({ error: 'Unexpected server error.' });
};
