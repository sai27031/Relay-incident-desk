import { useEffect, useState } from 'react';
import { Copy, ExternalLink, Globe, Link2Off } from 'lucide-react';
import { serviceHealth, type Health, type Workspace } from '../../shared/model.ts';
import { messageOf, request, type Mutate } from '../api.ts';
import { Brand, ServiceIcon } from '../components/Ui.tsx';

function Board({ services }: { services: Health }) {
  const count = services.filter((s) => s.state !== 'Operational').length;
  return (
    <section className="card board">
      <div className="panel-title">
        <h2>
          {count === 0
            ? 'All systems operational'
            : count + (count === 1 ? ' service affected' : ' services affected')}
        </h2>
      </div>
      {services.map((s) => (
        <div className="catalog" key={s.name}>
          <ServiceIcon name={s.name} />
          <strong>{s.name}</strong>
          <span className={'health-state ' + s.state}>{s.state}</span>
        </div>
      ))}
    </section>
  );
}

export function Status({ data, mutate }: { data: Workspace; mutate: Mutate }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const url = location.origin + '/#/status/' + data.shareKey;
  async function toggle() {
    setError('');
    setPending(true);
    setCopied(false);
    try {
      await mutate(
        '/status',
        { enabled: !data.shareKey },
        data.shareKey ? 'Link revoked' : 'Status page enabled',
        'PUT',
      );
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setPending(false);
    }
  }
  return (
    <>
      <div className="page-heading">
        <h1>Status page</h1>
        <button
          className={data.shareKey ? 'secondary' : 'primary'}
          onClick={toggle}
          disabled={pending}
        >
          {data.shareKey ? (
            <>
              <Link2Off />
              Revoke link
            </>
          ) : (
            <>
              <Globe />
              Create link
            </>
          )}
        </button>
      </div>
      <div className="card sharing">
        <h3>{data.shareKey ? 'Sharing enabled' : 'Private preview'}</h3>
        <p>
          Anyone with a link can see service names and current health. Incident details stay
          private. The link expires with this workspace.
        </p>
        {data.shareKey && (
          <>
            <div className="actions">
              <input
                readOnly
                value={url}
                aria-label="Status page URL"
                onFocus={(e) => e.target.select()}
              />
              <button
                className="secondary"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(url);
                    setCopied(true);
                  } catch {
                    setError('Select the address and copy it manually.');
                  }
                }}
              >
                <Copy />
                {copied ? 'Copied' : 'Copy'}
              </button>
              <a
                className="icon"
                aria-label="Open public status page"
                href={url}
                target="_blank"
                rel="noreferrer"
              >
                <ExternalLink />
              </a>
            </div>
            {['127.0.0.1', 'localhost'].includes(location.hostname) && (
              <p>Local demo links work only on this device.</p>
            )}
          </>
        )}
        {error && <p role="alert">{error}</p>}
      </div>
      <Board services={serviceHealth(data)} />
    </>
  );
}
export function PublicStatus({ id }: { id: string }) {
  const [health, setHealth] = useState<Health>();
  const [error, setError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await request<{ services: Health }>(
          '/status/' + encodeURIComponent(id),
          'GET',
          undefined,
          controller.signal,
        );
        setHealth(response.services);
        setError('');
      } catch (e) {
        if (!controller.signal.aborted) setError(messageOf(e));
      }
    }
    load();
    const timer = setInterval(load, 15000);
    return () => {
      controller.abort();
      clearInterval(timer);
    };
  }, [id]);
  return (
    <div className="public">
      <Brand />
      <h1>Service status</h1>
      {error ? (
        <p role="alert">{error}</p>
      ) : health ? (
        <Board services={health} />
      ) : (
        <p>Loading status…</p>
      )}
      <p className="help">Updates every 15 seconds</p>
    </div>
  );
}
