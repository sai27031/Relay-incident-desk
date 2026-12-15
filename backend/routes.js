import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { currentStatus } from '../shared.js';
import Incident from './Incident.js';
import sample from './sample.js';

const router = Router();

// Each browser gets its own sample incidents. Tabs share the cookie.
router.use(async (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  req.workspace = req.headers.cookie?.match(/(?:^|; *)relay_js=([a-f0-9-]{36})(?:;|$)/)?.[1];
  if (!req.workspace) {
    if (req.method !== 'GET') return res.status(401).json({ error: 'Reload to start a session.' });
    req.workspace = randomUUID();
    await Incident.insertMany(sample(req.workspace));
    res.cookie('relay_js', req.workspace, { httpOnly: true, sameSite: 'strict' });
  }
  next();
});

router.get('/', async (req, res) => {
  const rows = await Incident.find({ workspace: req.workspace }).sort({ 'history.0.at': -1 });
  res.json(rows);
});

router.post('/', async (req, res) => {
  const { title, lead, severity, service, note } = req.body || {};
  if (![title, lead, severity, service, note].every(v => typeof v === 'string'))
    return res.status(400).json({ error: 'Complete all incident fields.' });

  const incident = await Incident.create({
    workspace: req.workspace, title, lead, severity, service,
    history: [{ status: 'Investigating', note }]
  });
  res.status(201).json({ id: incident.id });
});

router.patch('/:id', async (req, res) => {
  const { status, note, version } = req.body || {};
  if (typeof note !== 'string' || typeof status !== 'string')
    return res.status(400).json({ error: 'Enter a status and an update.' });

  const incident = await Incident.findOne({ _id: req.params.id, workspace: req.workspace });
  if (!incident) return res.status(404).json({ error: 'Incident not found.' });
  if (currentStatus(incident) === 'Resolved')
    return res.status(409).json({ error: 'This incident has already been resolved.' });
  if (version !== incident.__v)
    return res.status(409).json({ error: 'Another tab posted first. Review the timeline.' });

  incident.history.push({ status, note });
  await incident.save();
  res.json({ id: incident.id });
});

export default router;
