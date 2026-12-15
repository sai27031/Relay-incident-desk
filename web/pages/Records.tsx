import { useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, Search } from 'lucide-react';
import {
  closed,
  reference,
  serviceHealth,
  severities,
  stages,
  type Incident,
  type Workspace,
} from '../../shared/model.ts';
import { ago, stamp, matches } from '../metrics.ts';
import { IncidentTable, ServiceIcon, StageTag, Person } from '../components/Ui.tsx';

type Props = {
  data: Workspace;
  now: number;
  open: (i: Incident) => void;
  create: () => void;
  service: string;
};
export function Incidents({ data, now, open, create, service }: Props) {
  const [query, setQuery] = useState('');
  const [stage, setStage] = useState('');
  const [sev, setSev] = useState('');
  const [name, setName] = useState(service);
  const [page, setPage] = useState(0);
  const filtered = data.incidents.filter(
    (i) =>
      matches(i, query) &&
      (!name || i.service === name) &&
      (!sev || i.severity === sev) &&
      (!stage || (stage === 'Active' ? !closed(i) : i.stage === stage)),
  );
  const pages = Math.max(1, Math.ceil(filtered.length / 10));
  const index = Math.min(page, pages - 1);
  return (
    <>
      <div className="page-heading">
        <h1>Incidents</h1>
        <button className="primary" onClick={create}>
          <Plus />
          New incident
        </button>
      </div>
      <section className="card">
        <div className="filters" onChange={() => setPage(0)}>
          <div className="input-search">
            <Search size={16} />
            <input
              type="search"
              aria-label="Filter incidents"
              placeholder="Find an incident…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <select
            aria-label="Service filter"
            value={name}
            onChange={(e) => setName(e.target.value)}
          >
            <option value="">All services</option>
            {data.services.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <select aria-label="Severity filter" value={sev} onChange={(e) => setSev(e.target.value)}>
            <option value="">All severities</option>
            {severities.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <select
            aria-label="Status filter"
            value={stage}
            onChange={(e) => setStage(e.target.value)}
          >
            <option value="">All statuses</option>
            {['Active', ...stages].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </div>
        <IncidentTable rows={filtered.slice(index * 10, index * 10 + 10)} open={open} now={now} />
        <div className="footer">
          <span>{filtered.length} results</span>
          <div className="actions">
            <button
              className="icon"
              aria-label="Previous page"
              disabled={!index}
              onClick={() => setPage(index - 1)}
            >
              <ChevronLeft />
            </button>
            {index + 1} of {pages}
            <button
              className="icon"
              aria-label="Next page"
              disabled={index + 1 >= pages}
              onClick={() => setPage(index + 1)}
            >
              <ChevronRight />
            </button>
          </div>
        </div>
      </section>
    </>
  );
}

export function Services({
  data,
  create,
  filterService,
}: {
  data: Workspace;
  create: () => void;
  filterService: (s: string) => void;
}) {
  return (
    <>
      <div className="page-heading">
        <h1>Services</h1>
        <button className="primary" onClick={create}>
          <Plus />
          Add service
        </button>
      </div>
      <section className="card">
        <div className="panel-title">
          <h2>
            Service catalog <span className="count">{data.services.length}</span>
          </h2>
        </div>
        {serviceHealth(data).map((s) => {
          const items = data.incidents.filter((i) => i.service === s.name);
          return (
            <button className="catalog" key={s.name} onClick={() => filterService(s.name)}>
              <ServiceIcon name={s.name} />
              <span className="issue">
                <strong>{s.name}</strong>
                <small>
                  {items.filter((i) => !closed(i)).length} active · {items.length} total incidents
                </small>
              </span>
              <span className={'health-state ' + s.state}>{s.state}</span>
              <ChevronRight size={16} />
            </button>
          );
        })}
      </section>
      <p className="help">
        An active SEV-1 means an outage. Other active incidents indicate degradation. Health
        reflects reports in Relay, without external probes.
      </p>
    </>
  );
}

export function Activity({ data, now, open }: Pick<Props, 'data' | 'now' | 'open'>) {
  const [limit, setLimit] = useState(20);
  const entries = data.incidents
    .flatMap((i) => i.events.map((e, n) => ({ i, e, n })))
    .sort((a, b) => b.e.at - a.e.at);
  return (
    <>
      <div className="page-heading">
        <h1>Activity</h1>
      </div>
      <section className="card">
        {entries.slice(0, limit).map(({ i, e, n }) => (
          <button className="activity" key={i.id + '-' + n} onClick={() => open(i)}>
            <Person name={e.lead} small />
            <span className="issue">
              <strong>{i.title}</strong>
              <small>
                {reference(i)} · {e.lead} · {e.note}
              </small>
            </span>
            <StageTag value={e.stage} />
            <span className="time" title={stamp(e.at)}>
              {ago(e.at, now)}
            </span>
          </button>
        ))}
        {limit < entries.length && (
          <div className="footer">
            <button className="link" onClick={() => setLimit(limit + 20)}>
              Load more
            </button>
          </div>
        )}
      </section>
    </>
  );
}
