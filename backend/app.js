import express from 'express';
import routes from './routes.js';

export const app = express();
app.use(express.json({ limit: '12kb' }));
app.use('/api/incidents', routes);
if (!process.env.VERCEL) app.use(express.static('frontend/dist'));

app.use((err, req, res, next) => {
  if (err.name === 'ValidationError')
    return res.status(422).json({ error: 'Check your choices. Title and notes need at least 5 characters.' });
  if (err.name === 'VersionError')
    return res.status(409).json({ error: 'Another tab posted first. Review the timeline.' });
  if (err.name === 'CastError' || err.status === 400)
    return res.status(400).json({ error: 'Invalid request or incident ID.' });
  if (err.status === 413) return res.status(413).json({ error: 'Request too large.' });
  console.error(err.message);
  res.status(500).json({ error: 'Could not access incidents. Try again shortly.' });
});
