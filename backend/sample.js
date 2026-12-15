import { services } from '../shared.js';

export default function sample(workspace) {
  const now = Date.now();
  const minute = 60000;
  const rows = [];
  const leads = ['Sai Sujan', 'Maya Chen', 'Arjun Rao'];
  function add(title, index, severity, lead, note, at, status, update) {
    const history = [{ status: 'Investigating', note, at }];
    if (update) history.push({ status, note: update, at: at + 30 * minute });
    rows.push({ workspace, title, service: services[index], severity, lead: leads[lead], history });
  }

  add('Payment processing failures', 1, 'SEV-1', 0, 'Card authorizations are timing out at checkout.', now - 12 * minute);
  add('Elevated API response times', 0, 'SEV-2', 1, 'Order requests are taking over two seconds.', now - 46 * minute,
    'Identified', 'Traced the delay to a slow pricing query.');
  add('Delayed order confirmations', 5, 'SEV-3', 2, 'Order emails are reaching customers late.', now - 137 * minute,
    'Monitoring', 'Added workers and confirmed the backlog is shrinking.');

  // A small history of resolved reports gives the chart real records to count.
  const times = [3, 1, 4, 2, 3, 3, 1, 2, 4, 3, 2, 5, 1, 2];
  const titles = ['Slow product search', 'Gateway retry spike', 'Sign-in delay',
    'Missing product images', 'Slow replica reads', 'Email queue delay'];
  const midnight = new Date().setUTCHours(0, 0, 0, 0);
  times.forEach((count, day) => {
    for (let n = 0; n < count; n++) {
      const index = (day + n) % services.length;
      const at = midnight - (day + 1) * 86400000 + (8 + n * 2) * 60 * minute;
      add(titles[index], index, 'SEV-3', index % 3, 'Response times crossed the alert threshold.',
        at, 'Resolved', 'Rolled back the change and checked response times.');
    }
  });
  return rows;
}
