import { useState, type FormEvent } from 'react';
import { ArrowUpRight, Download, Search } from 'lucide-react';
import {
  closed,
  impacts,
  latest,
  leads,
  nextStages,
  reference,
  severities,
  type Incident,
  type Workspace,
} from '../../shared/model.ts';
import { messageOf, type Mutate } from '../api.ts';
import { elapsed, matches, stamp } from '../metrics.ts';
import { Dialog, StageTag, SeverityTag, Person } from './Ui.tsx';

type Base = { data: Workspace; close: () => void; mutate: Mutate };
type Open = (i: Incident) => void;
function Assignment({ incident }: { incident?: Incident }) {
  return (
    <>
      <label>
        Severity
        <select name="severity" defaultValue={incident?.severity ?? 'SEV-2'}>
          {severities.map((s, n) => (
            <option key={s} value={s}>
              {s} · {impacts[n]}
            </option>
          ))}
        </select>
      </label>
      <label>
        Incident lead
        <select name="lead" defaultValue={incident?.lead}>
          {leads.map((l) => (
            <option key={l}>{l}</option>
          ))}
        </select>
      </label>
    </>
  );
}
function useSubmission(save: (values: Record<string, FormDataEntryValue>) => Promise<void>) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending) return;
    setError('');
    setPending(true);
    try {
      await save(Object.fromEntries(new FormData(e.currentTarget)));
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setPending(false);
    }
  }
  return {
    submit,
    pending,
    warning: error ? (
      <p role="alert" className="warning">
        {error}
      </p>
    ) : null,
  };
}
export function Create({
  data,
  close,
  mutate,
  open,
  service = false,
}: { open: Open; service?: boolean } & Base) {
  const { submit, pending, warning } = useSubmission(async (values) => {
    const result = await mutate(
      service ? '/services' : '/incidents',
      values,
      service ? 'Service added' : 'Incident created',
    );
    if (service) close();
    else open(result.incidents[0]);
  });
  return (
    <Dialog title={service ? 'Add service' : 'New incident'} onClose={close}>
      <form onSubmit={submit}>
        {service ? (
          <label>
            Service name
            <input
              name="name"
              placeholder="e.g. Search API"
              required
              minLength={2}
              maxLength={36}
            />
          </label>
        ) : (
          <>
            <label>
              Incident title
              <input
                name="title"
                placeholder="e.g. Checkout requests timing out"
                required
                minLength={5}
                maxLength={100}
              />
            </label>
            <label>
              Affected service
              <select name="service" required defaultValue="">
                <option value="" disabled>
                  Select a service
                </option>
                {data.services.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            <div className="pair">
              <Assignment />
            </div>
            <label>
              Impact summary
              <textarea
                rows={4}
                name="summary"
                required
                minLength={10}
                maxLength={600}
                placeholder="Who is affected and what are they experiencing?"
              />
            </label>
          </>
        )}
        {warning}
        <div className="form-actions">
          <button type="button" className="secondary" onClick={close}>
            Cancel
          </button>
          <button className="primary" disabled={pending}>
            {pending ? 'Saving…' : service ? 'Add service' : 'Create incident'}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
export function readout(i: Incident) {
  return [
    reference(i) + ' · ' + i.title,
    i.service + ' / ' + i.severity + ' / ' + i.stage,
    'Lead: ' + i.lead,
    '',
    ...i.events.map((e) =>
      [new Date(e.at).toISOString(), e.stage, e.severity, e.lead, e.note].join(' · '),
    ),
  ].join('\n');
}
export function DownloadText({ name, text }: { name: string; text: string }) {
  return (
    <a
      className="secondary"
      download={name + '.txt'}
      href={'data:text/plain;charset=utf-8,' + encodeURIComponent(text)}
    >
      <Download />
      Export
    </a>
  );
}
export function Detail({
  incident: i,
  close,
  mutate,
  now,
}: { incident: Incident; now: number } & Omit<Base, 'data'>) {
  const [version, setVersion] = useState(i.events.length);
  const stale = i.events.length !== version;
  const [note, setNote] = useState('');
  const { submit, pending, warning } = useSubmission(async (values) => {
    const result = await mutate(
      '/incidents/' + i.id + '/updates',
      { ...values, version },
      values.stage === 'Resolved' ? 'Incident resolved' : 'Update posted',
    );
    setVersion(result.incidents.find((row) => row.id === i.id)!.events.length);
    setNote('');
  });
  return (
    <Dialog title={reference(i)} onClose={close} drawer>
      <div className="detail">
        <div className="split">
          <StageTag value={i.stage} />
          <DownloadText name={reference(i)} text={readout(i)} />
        </div>
        <h2>{i.title}</h2>
        <p className="muted">
          {i.service} · {elapsed((closed(i) ? latest(i).at : now) - i.opened)}{' '}
          {closed(i) ? 'to resolve' : 'open'}
        </p>
        <div className="actions">
          <SeverityTag value={i.severity} />
          <Person name={i.lead} />
        </div>
      </div>
      {!closed(i) && (
        <form onSubmit={submit}>
          <h3>Post an update</h3>
          {stale && (
            <div role="alert" className="warning">
              Another update arrived. Review the timeline before continuing. Your note is saved in
              this form.{' '}
              <button className="link" type="button" onClick={() => setVersion(i.events.length)}>
                Use latest details
              </button>
            </div>
          )}
          <div className="pair" key={version}>
            <Assignment incident={i} />
          </div>
          <label>
            Status
            <select name="stage" key={version} defaultValue={i.stage}>
              {nextStages(i.stage).map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <label>
            Update note
            <textarea
              name="note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              required
              minLength={5}
              maxLength={600}
              rows={3}
              placeholder="What changed? Include any recovery checks."
            />
          </label>
          {warning}
          <button className="primary" disabled={pending || stale}>
            {pending ? 'Posting…' : 'Post update'}
          </button>
        </form>
      )}
      <div className="timeline">
        <h3>Timeline</h3>
        {i.events.toReversed().map((event, n) => (
          <article key={i.events.length - n}>
            <div className="split">
              <StageTag value={event.stage} />
              <small>{stamp(event.at)}</small>
            </div>
            <p>{event.note}</p>
            <small>
              Lead · {event.lead} · {event.severity}
            </small>
          </article>
        ))}
      </div>
    </Dialog>
  );
}
export function SearchBox({ data, close, open }: Pick<Base, 'data' | 'close'> & { open: Open }) {
  const [q, setQ] = useState('');
  const hits = data.incidents.filter((i) => matches(i, q)).slice(0, 7);
  return (
    <Dialog title="Find an incident" onClose={close}>
      <div className="quick-search">
        <div className="input-search">
          <Search size={16} />
          <input
            aria-label="Search incidents"
            placeholder="Title, service, lead or ID…"
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && hits[0]) open(hits[0]);
            }}
            ref={(input) => {
              if (input && !q) requestAnimationFrame(() => input.focus());
            }}
          />
        </div>
        {hits.map((i) => (
          <button key={i.id} className="catalog" onClick={() => open(i)}>
            <span className="issue">
              <strong>{i.title}</strong>
              <small>
                {reference(i)} · {i.service}
              </small>
            </span>
            <ArrowUpRight size={16} />
          </button>
        ))}
        {!hits.length && <p className="empty">No matching incidents.</p>}
      </div>
    </Dialog>
  );
}
