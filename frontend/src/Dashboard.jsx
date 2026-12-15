import React from 'react';
import { currentStatus, serviceHealth, services } from '../../shared.js';

export function Icon({ name }) {
  return <svg viewBox="0 0 24 24" className="icon" aria-hidden="true">
    <use href={'/icons.svg#' + name} />
  </svg>;
}

export function reference(row) {
  return 'INC-' + row._id.slice(-5).toUpperCase();
}

export function stamp(date) {
  return new Date(date).toLocaleString('en-US', {
    month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'
  });
}

export function IncidentList({ rows, open }) {
  return <>
    <div className="row labels"><span>Incident</span><span>Severity</span><span>Status</span><span>Lead</span><span>Opened</span></div>
    {rows.map(row => (
      <button key={row._id} className="row" onClick={() => open(row._id)}>
        <span><b>{row.title}</b><small>{reference(row)} · {row.service}</small></span>
        <span className={'badge ' + row.severity}>{row.severity}</span>
        <span className={'state ' + currentStatus(row)}>{currentStatus(row)}</span>
        <span className="lead"><i>{row.lead[0]}</i>{row.lead}</span>
        <time>{stamp(row.history[0].at)}</time>
      </button>
    ))}
    {!rows.length && <p className="empty">No incidents to show.</p>}
  </>;
}

export function ServiceList({ rows, filter }) {
  const icons = ['api', 'card', 'key', 'web', 'data', 'mail'];
  return services.map((service, index) => {
    const health = serviceHealth(rows, service);
    return <button className="service" key={service} onClick={() => filter(service)}>
      <i className={icons[index]}><Icon name={icons[index]} /></i>
      {service}<span className={'state ' + health}>{health}</span>
    </button>;
  });
}

function Volume({ rows }) {
  const today = new Date().setUTCHours(0, 0, 0, 0);
  const days = Array.from({ length: 14 }, (_, n) => today - (13 - n) * 86400000);
  const counts = days.map(day => rows.filter(row => {
    const start = Date.parse(row.history[0].at);
    return start >= day && start < day + 86400000;
  }).length);
  const max = Math.max(6, ...counts);

  return <section className="volume">
    <div className="between"><h2>Incident volume</h2><small>Last 14 days · UTC</small></div>
    <div className="bars">
      {days.map((day, n) => {
        const date = new Date(day).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
        return <div className="bar" key={day} title={date + ' · ' + counts[n] + ' incidents'}>
          <b>{counts[n]}</b>
          <div style={{ height: counts[n] / max * 82 + '%' }} />
          <small>{date}</small>
        </div>;
      })}
    </div>
  </section>;
}

export default function Dashboard({ rows, open, browse, go }) {
  const active = rows.filter(row => currentStatus(row) !== 'Resolved');
  const critical = active.filter(row => row.severity === 'SEV-1');
  const cards = [
    ['Active incidents', active.length, 'In progress', 'Activity'],
    ['Total incidents', rows.length, 'All reports', 'Services'],
    ['Resolved', rows.length - active.length, 'Closed reports', 'check'],
    ['Critical', critical.length, 'Open SEV-1', 'flame']
  ];

  return <>
    <div className="cards">
      {cards.map(([label, value, caption, icon]) => (
        <section key={label}>
          <i className={icon}><Icon name={icon} /></i>
          {label}<strong>{value}</strong><small>{caption}</small>
        </section>
      ))}
    </div>
    <div className="panels">
      <Volume rows={rows} />
      <section className="health">
        <div className="between"><h2>Service health</h2>
          <button className="link" onClick={() => go('Services')}>View all <Icon name="arrow" /></button>
        </div>
        <ServiceList rows={rows} filter={browse} />
      </section>
    </div>
    <section className="table">
      <div className="between"><h2>Active incidents <em>{active.length}</em></h2>
        <button className="link" onClick={() => browse()}>View all <Icon name="arrow" /></button>
      </div>
      <IncidentList rows={active} open={open} />
    </section>
  </>;
}
