// React and Express use the same choices.
export const services = ['API Gateway', 'Payment Service', 'Auth Service', 'Web App', 'Database', 'Notifications'];
export const severities = ['SEV-1', 'SEV-2', 'SEV-3', 'SEV-4'];
export const statuses = ['Investigating', 'Identified', 'Monitoring', 'Resolved'];

export function currentStatus(incident) {
  return incident.history.at(-1).status;
}

export function serviceHealth(incidents, service) {
  const open = incidents.filter(i => i.service === service && currentStatus(i) !== 'Resolved');
  if (open.some(i => i.severity === 'SEV-1')) return 'Outage';
  return open.length ? 'Degraded' : 'Operational';
}
