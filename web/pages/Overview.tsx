import {
  ArrowRight,
  CalendarDays,
  ChevronDown,
  CircleCheck,
  Clock3,
  Flame,
  Layers3,
  Plus,
} from 'lucide-react';
import { useState } from 'react';
import { serviceHealth, type Incident, type Workspace } from '../../shared/model.ts';
import { elapsed, measure } from '../metrics.ts';
import { IncidentTable, ServiceIcon } from '../components/Ui.tsx';
import Trend from '../components/Trend.tsx';

interface Props {
  data: Workspace;
  now: number;
  open: (i: Incident) => void;
  create: () => void;
  go: (page: string) => void;
  filterService: (service: string) => void;
}
export function Overview({ data, now, open, create, go, filterService }: Props) {
  const [days, setDays] = useState(14);
  const stats = measure(data.incidents, now, days);
  const total = stats.current.reduce((a, b) => a + b, 0);
  const before = stats.previous.reduce((a, b) => a + b, 0);
  const critical = stats.active.filter((i) => i.severity === 'SEV-1').length;
  const cards = [
    {
      label: 'Active incidents',
      number: stats.active.length,
      caption: critical ? critical + ' critical' : 'None critical',
      icon: Flame,
      tone: 'red',
    },
    {
      label: 'Total incidents',
      number: total,
      caption: (total - before > 0 ? '+' : '') + (total - before) + ' vs prior period',
      icon: Layers3,
      tone: 'purple',
    },
    {
      label: 'Resolved',
      number: stats.resolved.length,
      caption: 'Last ' + days + ' days',
      icon: CircleCheck,
      tone: 'green',
    },
    {
      label: 'Avg. resolution',
      number: stats.average === null ? '—' : elapsed(stats.average),
      caption: 'Time to resolve',
      icon: Clock3,
      tone: 'blue',
    },
  ];
  const health = serviceHealth(data);
  return (
    <>
      <div className="page-heading">
        <h1>Overview</h1>
        <div className="actions">
          <div className="period">
            <CalendarDays size={16} />
            Last {days} days
            <ChevronDown size={15} />
            <select
              aria-label="Date range"
              value={days}
              onChange={(e) => setDays(Number(e.target.value))}
            >
              {[7, 14, 30].map((n) => (
                <option key={n} value={n}>
                  Last {n} days
                </option>
              ))}
            </select>
          </div>
          <button className="primary" onClick={create}>
            <Plus />
            New incident
          </button>
        </div>
      </div>
      <div className="kpis">
        {cards.map(({ icon: Icon, label, number, caption, tone }) => (
          <div className={'card kpi ' + tone} key={label}>
            <div>
              <span className="label">{label}</span>
              <strong>{number}</strong>
              <small>{caption}</small>
            </div>
            <span className="metric-icon">
              <Icon size={20} />
            </span>
          </div>
        ))}
      </div>
      <div className="analysis">
        <Trend {...stats} />
        <section className="card health">
          <div className="panel-title">
            <h2>Service health</h2>
            <button className="link" onClick={() => go('Services')}>
              View all
              <ArrowRight />
            </button>
          </div>
          <div className="service-list">
            {health.slice(0, 6).map((s) => (
              <button key={s.name} onClick={() => filterService(s.name)}>
                <ServiceIcon name={s.name} />
                <b>{s.name}</b>
                <span className={'health-state ' + s.state}>{s.state}</span>
              </button>
            ))}
          </div>
        </section>
      </div>
      <section className="card">
        <div className="panel-title">
          <h2>
            Active incidents <span className="count">{stats.active.length}</span>
          </h2>
          <button className="link" onClick={() => go('Incidents')}>
            View all
            <ArrowRight />
          </button>
        </div>
        <IncidentTable rows={stats.active} open={open} now={now} />
      </section>
    </>
  );
}
