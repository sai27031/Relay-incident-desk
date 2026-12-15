import express from 'express';
import mongoose from 'mongoose';
import { existsSync } from 'node:fs';
import routes from './routes.js';

if (existsSync('.env')) process.loadEnvFile();
export const app = express();
app.use(express.json({ limit: '12kb' }));
app.use('/api/incidents', routes);
app.use(express.static('frontend/dist'));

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

// Tests import the app and connect to their own database.
if (process.env.NODE_ENV !== 'test') {
  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/relay_js';
  const port = Number(process.env.PORT || 4310);
  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
  } catch {
    console.error('Cannot connect to MongoDB. Start MongoDB locally or check MONGODB_URI in .env.');
    process.exit(1);
  }
  app.listen(port, process.env.HOST || '127.0.0.1', () => console.log('Relay is running on port ' + port));
}
