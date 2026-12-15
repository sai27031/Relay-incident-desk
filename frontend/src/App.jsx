import React, { useEffect, useRef, useState } from 'react';
import Dashboard, { Icon, IncidentList, ServiceList, reference, stamp } from './Dashboard.jsx';
import IncidentForm, { Dialog } from './IncidentForm.jsx';
import { currentStatus, services, severities, statuses } from '../../shared.js';

async function request(path = '', options = {}) {
  const response = await fetch('/api/incidents' + path, options);
  const data = await response.json();
  if (!response.ok) throw new Error(data.error);
  return data;
}

function Incidents({ rows, open, search, service, setService }) {
  const [severity, setSeverity] = useState('');
  const [status, setStatus] = useState('');
  const matches = rows.filter(row => {
    const text = [row.title, row.lead, row.service, reference(row)].join(' ').toLowerCase();
    return text.includes(search.trim().toLowerCase()) &&
      (!service || row.service === service) &&
      (!severity || row.severity === severity) &&
      (!status || currentStatus(row) === status);
  });

  return <section className="table">
    <div className="filters">
      <select aria-label="Service filter" value={service} onChange={e => setService(e.target.value)}>
        <option value="">All services</option>
        {services.map(s => <option key={s}>{s}</option>)}
      </select>
      <select aria-label="Severity filter" onChange={e => setSeverity(e.target.value)}>
        <option value="">All severities</option>
        {severities.map(s => <option key={s}>{s}</option>)}
      </select>
      <select aria-label="Status filter" onChange={e => setStatus(e.target.value)}>
        <option value="">All statuses</option>
        {statuses.map(s => <option key={s}>{s}</option>)}
      </select>
      <small>{matches.length} {matches.length === 1 ? 'result' : 'results'}</small>
    </div>
    <IncidentList rows={matches} open={open} />
  </section>;
}

export default function App() {
  const [rows, setRows] = useState([]);
  const [page, setPage] = useState('Overview');
  const [panel, setPanel] = useState(null);
  const [menu, setMenu] = useState(false);
  const [search, setSearch] = useState('');
  const [service, setService] = useState('');
  const [error, setError] = useState('');
  const [ready, setReady] = useState(false);
  const input = useRef(null);
  const active = rows.filter(row => currentStatus(row) !== 'Resolved');
  const selected = rows.find(row => row._id === panel);

  async function load() {
    try {
      setRows(await request());
      setError('');
      setReady(true);
    } catch {
      setError('Cannot load incidents. Check your connection or MongoDB.');
    }
  }

  useEffect(() => {
    load();
    function shortcut(e) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        input.current.focus();
      }
      if (e.key === 'Escape') setMenu(false);
    }
    window.addEventListener('keydown', shortcut);
    return () => window.removeEventListener('keydown', shortcut);
  }, []);

  async function save(fields) {
    try {
      const result = await request(selected ? '/' + selected._id : '', {
        method: selected ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(fields)
      });
      await load();
      setPanel(result.id);
    } catch (err) {
      await load();
      throw err;
    }
  }

  function go(name) {
    setPage(name);
    setService('');
    setSearch('');
    setMenu(false);
    window.scrollTo(0, 0);
  }

  function browse(name = '') {
    go('Incidents');
    setService(name);
  }

  const recent = rows.flatMap(row => row.history.map(event => ({ row, event })))
    .sort((a, b) => b.event.at.localeCompare(a.event.at));
  const handoff = active.map(row => [reference(row), row.title, row.service, row.severity,
    currentStatus(row), row.lead, row.history.at(-1).note].join(' · ')).join('\n\n');

  return <>
    {menu && <button className="shade" aria-label="Close menu" onClick={() => setMenu(false)} />}
    <aside className={menu ? 'visible' : ''}>
      <div className="brand"><img src="/relay.svg" alt="" width="34" />Relay</div>
      <nav>
        <h3>Workspace</h3>
        {['Overview', 'Incidents', 'Services', 'Activity', 'Handoff'].map(name =>
          <button key={name} aria-current={name === page ? 'page' : undefined} onClick={() => go(name)}>
            <Icon name={name} />{name}{name === 'Incidents' && <em>{active.length}</em>}
          </button>)}
      </nav>
      <button className="guide" onClick={() => { setMenu(false); setPanel('guide'); }}><Icon name="help" />Quick guide</button>
      <div className="profile"><i>SS</i><span>Sai Sujan<small className="state Operational">On call</small></span></div>
    </aside>
    <main>
      <header>
        <button className="menu" aria-label="Open menu" onClick={() => setMenu(true)}><Icon name="menu" /></button>
        <span className="crumb">Engineering　/</span><b>{page}</b>
        <label className="search"><Icon name="search" />
          <input aria-label="Search incidents" type="search" ref={input} value={search} placeholder="Search incidents…"
            onChange={e => { setSearch(e.target.value); setPage('Incidents'); window.scrollTo(0, 0); }} />
          <kbd>⌘ K</kbd>
        </label>
        <button className={'state ' + (error ? 'Outage' : 'Operational')} onClick={load} title="Refresh incidents">
          {error ? 'Retry' : 'Refresh'}
        </button>
      </header>
      <div className="content">
        <div className="between heading"><h1>{page}</h1>
          <button className="primary" disabled={!ready} onClick={() => setPanel('new')}><Icon name="plus" />New incident</button>
        </div>
        {error && <p role="alert" className="warning">{error}</p>}
        {!ready && !error && <p>Opening workspace…</p>}
        {ready && page === 'Overview' && <Dashboard rows={rows} open={setPanel} browse={browse} go={go} />}
        {ready && page === 'Incidents' && <Incidents rows={rows} open={setPanel} {...{search, service, setService}} />}
        {ready && page === 'Services' && <section className="catalog"><ServiceList rows={rows} filter={browse} /></section>}
        {ready && page === 'Activity' && <section>{recent.map(({row, event}, n) =>
          <button key={n} className="activity" onClick={() => setPanel(row._id)}>
            <span className={'state ' + event.status}>{event.status}</span><b>{row.title}</b>
            <time>{stamp(event.at)}</time><span>{event.note}</span>
          </button>)}</section>}
        {ready && page === 'Handoff' && <section className="handoff">
          <div className="between"><h2>Shift handoff</h2>
            <a className="link" download="relay-handoff.txt" href={'data:text/plain;charset=utf-8,' + encodeURIComponent(handoff || 'No open incidents.')}>Export text</a>
          </div>
          <p>Internal notes for the next responder. Keep this file private.</p>
          <pre>{handoff || 'No open incidents.'}</pre>
        </section>}
      </div>
    </main>
    {(panel === 'new' || selected) && <IncidentForm key={panel} row={selected} save={save} close={() => setPanel(null)} />}
    {panel === 'guide' && <Dialog title="Quick guide" close={() => setPanel(null)}>
      <div className="detail">
        <h2>Try a recovery</h2><p>Open Payment processing failures. Choose Resolved, describe how you verified checkout, and post the update.</p>
        <h2>Check service health</h2><p>An active SEV-1 means an outage. Other active incidents mean degraded service. Resolve them all to restore normal operation.</p>
        <h2>Find a report</h2><p>Use Ctrl K or ⌘ K to search by title, incident ID, service or lead. Click Refresh to fetch changes from another tab.</p>
        <p>This demo uses a separate browser session. Use fictional data only.</p>
      </div>
    </Dialog>}
  </>;
}
