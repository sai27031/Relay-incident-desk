import mongoose from 'mongoose';
import { app } from '../backend/app.js';

// Reuse the connection across requests on the same Vercel instance.
let connection;

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!process.env.MONGODB_URI) {
    return res.status(503).json({ error: 'MONGODB_URI is not configured.' });
  }
  try {
    connection ??= mongoose.connect(process.env.MONGODB_URI, {
      maxPoolSize: 5, serverSelectionTimeoutMS: 5000
    });
    await connection;
  } catch {
    connection = undefined;
    return res.status(503).json({ error: 'Cannot connect to MongoDB.' });
  }
  return app(req, res);
}
