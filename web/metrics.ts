import { closed, latest, type Incident } from '../shared/model.ts';

export const day = 86400000;
export function elapsed(ms: number) {
  const minutes = Math.max(0, Math.floor(ms / 60000));
  if (!minutes) return '<1m';
  if (minutes < 60) return minutes + 'm';
  if (minutes < 1440)
    return Math.floor(minutes / 60) + 'h' + (minutes % 60 ? ' ' + (minutes % 60) + 'm' : '');
  return Math.floor(minutes / 1440) + 'd';
}
export function ago(at: number, now: number) {
  return now - at < 60000 ? 'Just now' : elapsed(now - at) + ' ago';
}
export const stamp = (at: number) =>
  new Date(at).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
export const dateLabel = (at: number) =>
  new Date(at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
export function measure(items: Incident[], now: number, days: number) {
  const end = (Math.floor(now / day) + 1) * day;
  const start = end - days * day;
  const counts = (from: number) =>
    Array.from(
      { length: days },
      (_, n) =>
        items.filter((i) => i.opened >= from + n * day && i.opened < from + (n + 1) * day).length,
    );
  const current = counts(start);
  const previous = counts(start - days * day);
  const resolved = items.filter((i) => closed(i) && latest(i).at >= start && latest(i).at < end);
  const average = resolved.length
    ? resolved.reduce((sum, i) => sum + latest(i).at - i.opened, 0) / resolved.length
    : null;
  const active = items.filter((i) => !closed(i));
  return { active, current, previous, resolved, average, start };
}
export function matches(i: Incident, q: string) {
  return [i.title, i.service, i.lead, i.severity, i.stage, 'INC-' + i.id]
    .join(' ')
    .toLowerCase()
    .includes(q.trim().toLowerCase());
}
