import React, { useEffect, useRef, useState } from 'react';
import { currentStatus, services, severities, statuses } from '../../shared.js';
import { Icon, reference, stamp } from './Dashboard.jsx';

export function Dialog({ title, close, children }) {
  const ref = useRef(null);
  useEffect(() => { ref.current.showModal(); }, []);
  return <dialog ref={ref} onCancel={close} aria-label={title}>
    <div className="between">
      <h2>{title}</h2>
      <button aria-label="Close" onClick={close}><Icon name="close" /></button>
    </div>
    {children}
  </dialog>;
}

export default function IncidentForm({ row, save, close }) {
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [version, setVersion] = useState(row?.__v);
  const [note, setNote] = useState('');
  const resolved = row && currentStatus(row) === 'Resolved';
  const stale = row && row.__v !== version;

  async function submit(event) {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    if (row) fields.version = version;
    setSaving(true);
    setError('');
    try {
      await save(fields);
      if (row) setVersion(version + 1);
      setNote('');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return <Dialog title={row ? reference(row) : 'New incident'} close={close}>
    {row && <div className="detail">
      <span className={'state ' + currentStatus(row)}>{currentStatus(row)}</span>
      <h2>{row.title}</h2>
      <p>{row.service} · {row.severity} · {row.lead}</p>
      {resolved && note && !saving && <label>Unsent note · copy before closing<textarea readOnly value={note}/></label>}
    </div>}

    {!resolved && <form onSubmit={submit}>
      {row ? <>
        {stale && <div className="warning" role="alert">
          Another update arrived. Review the timeline before posting.
          <button type="button" className="link" onClick={() => { setVersion(row.__v); setError(''); }}>Use latest details</button>
        </div>}
        <label>Status
          <select key={version} name="status" defaultValue={currentStatus(row)}>
            {statuses.map(s => <option key={s}>{s}</option>)}
          </select>
        </label>
      </> : <>
        <label>Incident title<input name="title" required minLength={5} maxLength={100} placeholder="Checkout requests timing out" /></label>
        <label>Affected service
          <select name="service" required defaultValue="">
            <option disabled value="">Select a service</option>
            {services.map(s => <option key={s}>{s}</option>)}
          </select>
        </label>
        <div className="pair">
          <label>Severity
            <select name="severity" defaultValue="SEV-2">
              {severities.map((s, n) => <option key={s} value={s}>{s} · {['Critical', 'Major', 'Minor', 'Low'][n]}</option>)}
            </select>
          </label>
          <label>Incident lead<input required name="lead" defaultValue="Sai Sujan" maxLength={40} /></label>
        </div>
      </>}
      <label>{row ? 'Update note' : 'Impact summary'}
        <textarea name="note" rows="4" value={note} onChange={e => setNote(e.target.value)}
          minLength={5} maxLength={600} required placeholder={row ? 'What changed? How did you verify it?' : 'Who is affected and what are they seeing?'} />
      </label>
      {error && !stale && <div className="warning" role="alert">{error}</div>}
      <button className="primary" disabled={saving || stale}>{saving ? 'Saving…' : row ? 'Post update' : 'Create incident'}</button>
    </form>}

    {row && <div className="timeline">
      <h2>Timeline</h2>
      {[...row.history].reverse().map((entry, n) => (
        <article key={n}>
          <div className="between"><span className={'state ' + entry.status}>{entry.status}</span><time>{stamp(entry.at)}</time></div>
          <p>{entry.note}</p>
        </article>
      ))}
    </div>}
  </Dialog>;
}
