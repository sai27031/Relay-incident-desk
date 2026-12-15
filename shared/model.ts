import { z } from 'zod';

export const stages = ['Investigating', 'Identified', 'Monitoring', 'Resolved'] as const;
export const severities = ['SEV-1', 'SEV-2', 'SEV-3', 'SEV-4'] as const;
export const impacts = ['Critical', 'Major', 'Minor', 'Low'];
export const leads = ['Sai Sujan', 'Maya Chen', 'Arjun Rao', 'Zoe Park', 'Noah Davis'] as const;
export const maxEvents = 50;
export const maxIncidents = 200;
export const maxServices = 15;
export type Stage = (typeof stages)[number];
export type Severity = (typeof severities)[number];
export type Lead = (typeof leads)[number];

const shortText = (min: number, max: number) =>
  z
    .string()
    .trim()
    .min(min)
    .max(max)
    .regex(/^[^\r\n]+$/, 'Use a single line');
export const serviceSchema = z.strictObject({ name: shortText(2, 36) });
export const createSchema = z.strictObject({
  title: shortText(5, 100),
  summary: z.string().trim().min(10).max(600),
  service: shortText(2, 36),
  severity: z.enum(severities),
  lead: z.enum(leads),
});
export const updateSchema = z.strictObject({
  version: z.number().int().min(1),
  stage: z.enum(stages),
  note: z.string().trim().min(5).max(600),
  lead: z.enum(leads),
  severity: z.enum(severities),
});
export const publishSchema = z.strictObject({ enabled: z.boolean() });
export type Report = z.infer<typeof createSchema>;
export type Update = z.infer<typeof updateSchema>;
export type Entry = Omit<Update, 'version'> & { at: number };
export interface Incident extends Report {
  id: number;
  opened: number;
  stage: Stage;
  events: Entry[];
}
export interface Workspace {
  services: string[];
  incidents: Incident[];
  shareKey: string | null;
  revision: number;
}
export const closed = (incident: Incident) => incident.stage === 'Resolved';
export const latest = (incident: Incident) => incident.events[incident.events.length - 1];
export const reference = (incident: Incident) => 'INC-' + incident.id;
export function nextStages(current: Stage): Stage[] {
  if (current === 'Resolved') return [];
  // A failed fix can send the responder back to investigation.
  return stages.filter(
    (stage) => stage === 'Investigating' || stages.indexOf(stage) >= stages.indexOf(current),
  );
}
export function serviceHealth(workspace: Workspace) {
  return workspace.services.map((name) => {
    const active = workspace.incidents.filter((i) => i.service === name && !closed(i));
    const state =
      active.length === 0
        ? 'Operational'
        : active.some((i) => i.severity === 'SEV-1')
          ? 'Outage'
          : 'Degraded';
    return { name, state } as const;
  });
}
export type Health = ReturnType<typeof serviceHealth>;
