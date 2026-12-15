import {
  closed,
  maxEvents,
  maxIncidents,
  maxServices,
  nextStages,
  type Report,
  type Update,
  type Workspace,
} from '../shared/model.ts';
import { Problem } from './workspaces.ts';

export function addService(data: Workspace, name: string) {
  if (data.services.some((s) => s.toLowerCase() === name.toLowerCase()))
    throw new Problem(409, 'A service with this name already exists.');
  if (data.services.length >= maxServices)
    throw new Problem(409, 'This demo supports up to 15 services.');
  data.services.push(name);
}
export function report(data: Workspace, input: Report, now = Date.now()) {
  if (!data.services.includes(input.service)) throw new Problem(422, 'Select an existing service.');
  if (data.incidents.length >= maxIncidents)
    throw new Problem(409, 'This demo workspace has reached its incident limit.');
  const { summary, lead, severity } = input;
  const id = (data.incidents[0]?.id ?? 1000) + 1;
  data.incidents.unshift({
    ...input,
    id,
    opened: now,
    stage: 'Investigating',
    events: [{ at: now, stage: 'Investigating', lead, severity, note: summary }],
  });
}
export function update(data: Workspace, id: number, input: Update, now = Date.now()) {
  const row = data.incidents.find((i) => i.id === id);
  if (!row) throw new Problem(404, 'Incident not found.');
  if (row.events.length !== input.version)
    throw new Problem(
      409,
      'Another responder updated this incident. Review the latest timeline before retrying.',
    );
  if (closed(row)) throw new Problem(409, 'Resolved incidents are read-only.');
  if (!nextStages(row.stage).includes(input.stage))
    throw new Problem(422, 'Invalid status change.');
  if (row.events.length >= maxEvents - 1 && input.stage !== 'Resolved')
    throw new Problem(409, 'This timeline has room only for the final resolution.');
  const { stage, lead, severity, note } = input;
  Object.assign(row, { stage, lead, severity });
  row.events.push({ stage, lead, severity, note, at: now });
}
