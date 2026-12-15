import mongoose from 'mongoose';
import { services, severities, statuses } from '../shared.js';

const entry = new mongoose.Schema({
  status: { type: String, enum: statuses, required: true },
  note: { type: String, required: true, trim: true, minlength: 5, maxlength: 600 },
  at: { type: Date, default: Date.now }
}, { _id: false });

const schema = new mongoose.Schema({
  workspace: { type: String, required: true, index: true, select: false },
  title: { type: String, required: true, trim: true, minlength: 5, maxlength: 100 },
  service: { type: String, required: true, enum: services },
  severity: { type: String, required: true, enum: severities },
  lead: { type: String, required: true, trim: true, maxlength: 40 },
  history: [entry]
}, { optimisticConcurrency: true });

export default mongoose.model('Incident', schema);
