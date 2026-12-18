import { app } from './app.js';
import mongoose from 'mongoose';
import { existsSync } from 'node:fs';

if (existsSync('.env')) process.loadEnvFile();
const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/relay_js';
const port = Number(process.env.PORT || 4310);
try {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
} catch {
  console.error('Cannot connect to MongoDB. Start MongoDB locally or check MONGODB_URI in .env.');
  process.exit(1);
}
app.listen(port, process.env.HOST || '127.0.0.1', () => console.log('Relay is running on port ' + port));
