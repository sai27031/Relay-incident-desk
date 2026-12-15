import { useState, useEffect, useCallback, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Activity,
  ArrowUpRight,
  Check,
  ChevronRight,
  CircleHelp,
  ClipboardList,
  Globe,
  LayoutDashboard,
  Layers3,
  Menu,
  PanelLeft,
  Search,
  TriangleAlert,
  X,
} from 'lucide-react';
import '@fontsource-variable/inter';
import './style.css';
import { closed, type Incident, type Workspace } from '../shared/model.ts';
import { Create, Detail, DownloadText, readout, SearchBox } from './components/Forms.tsx';
import { Brand, Dialog, Person } from './components/Ui.tsx';
import { Overview } from './pages/Overview.tsx';
import { Activity as Feed, Incidents, Services } from './pages/Records.tsx';
import { Status, PublicStatus } from './pages/Status.tsx';
import { messageOf, request, type Mutate } from './api.ts';

const navigation = [
  ['Overview', LayoutDashboard],
  ['Incidents', TriangleAlert],
  ['Services', Layers3],
  ['Activity', Activity],
  ['Status page', Globe],
  ['Handoff', ClipboardList],
] as const;
const slug = (label: string) => label.toLowerCase().replace(' ', '-');
type Modal = 'create' | 'service' | 'search' | 'guide' | number | null;

function Desk({ route }: { route: string }) {
  const page = navigation.find(([name]) => slug(name) === route)?.[0] ?? 'Overview';
  const [data, setData] = useState<Workspace>();
  const [failure, setFailure] = useState('');
  const [now, setNow] = useState(Date.now);
  const [modal, setModal] = useState<Modal>(null);
  const [menu, setMenu] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [filter, setFilter] = useState('');
  const [toast, setToast] = useState('');
  const revision = useRef(0);
  const apply = useCallback((next: Workspace) => {
    if (next.revision < revision.current) return;
    revision.current = next.revision;
    setData(next);
    setNow(Date.now());
    setFailure('');
  }, []);
  const load = useCallback(
    async (signal?: AbortSignal) => {
      try {
        const path = revision.current ? '/workspace?since=' + revision.current : '/workspace';
        const snapshot = await request<Workspace | null>(path, 'GET', undefined, signal);
        if (snapshot) apply(snapshot);
        else {
          setNow(Date.now());
          setFailure('');
        }
      } catch (error) {
        if (!signal?.aborted) setFailure(messageOf(error));
      }
    },
    [apply],
  );
  useEffect(() => {
    const controller = new AbortController();
    const poll = () => {
      if (!document.hidden) load(controller.signal);
    };
    poll();
    const timer = setInterval(poll, 15000);
    document.addEventListener('visibilitychange', poll);
    return () => {
      controller.abort();
      clearInterval(timer);
      document.removeEventListener('visibilitychange', poll);
    };
  }, [load]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(''), 2600);
    return () => clearTimeout(timer);
  }, [toast]);
  useEffect(() => {
    function keys(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (!modal) setModal('search');
      }
      if (e.key === 'Escape') setMenu(false);
    }
    window.addEventListener('keydown', keys);
    return () => window.removeEventListener('keydown', keys);
  }, [modal]);
  useEffect(() => {
    document.title = page + ' · Relay';
    window.scrollTo(0, 0);
    setModal(null);
    setMenu(false);
  }, [page]);
  const mutate: Mutate = async (path, body, success, method = 'POST') => {
    try {
      const result = await request(path, method, body);
      apply(result);
      setToast(success);
      return result;
    } catch (e) {
      await load();
      throw e;
    }
  };
  function go(label: string, service = '') {
    setFilter(service);
    setMenu(false);
    location.hash = '/' + slug(label);
  }
  const filterService = (service: string) => go('Incidents', service);
  const open = (i: Incident) => setModal(i.id);
  const create = () => setModal('create');
  const close = () => setModal(null);
  if (!data)
    return (
      <div className="loading">
        <Brand />
        {failure ? (
          <>
            <p role="alert">{failure}</p>
            <button className="primary" onClick={() => load()}>
              Retry
            </button>
          </>
        ) : (
          <p>Opening your workspace…</p>
        )}
      </div>
    );
  const active = data.incidents.filter((i) => !closed(i));
  const selected = data.incidents.find((i) => i.id === modal);
  const props = { data, open, now, create, filterService, go };
  const formProps = { data, open, close, mutate };
  return (
    <div className={'shell' + (collapsed ? ' collapsed' : '')}>
      {menu && <button className="shade" aria-label="Close menu" onClick={() => setMenu(false)} />}
      <aside className={menu ? 'visible' : ''}>
        <div className="logo-line">
          <Brand />
          <button
            aria-label="Close navigation"
            className="mobile icon"
            onClick={() => setMenu(false)}
          >
            <X />
          </button>
        </div>
        <nav>
          {navigation.map(([name, Icon], n) => (
            <div key={name}>
              {n === 0 && <h4>Workspace</h4>}
              {n === 4 && <h4>Communication</h4>}
              <button
                className={name === page ? 'active' : ''}
                aria-current={name === page ? 'page' : undefined}
                onClick={() => go(name)}
              >
                <Icon />
                {name}
                {n === 1 && <span className="nav-count">{active.length}</span>}
              </button>
            </div>
          ))}
        </nav>
        <div className="bottom">
          <button
            className="guide"
            onClick={() => {
              setMenu(false);
              setModal('guide');
            }}
          >
            <CircleHelp />
            Quick guide
            <ArrowUpRight />
          </button>
          <div className="profile">
            <Person name="Sai Sujan" small />
            <div>
              <b>Sai Sujan</b>
              <small>On call</small>
            </div>
          </div>
        </div>
      </aside>
      <div className="main">
        <header>
          <div className="actions">
            <button
              aria-label="Toggle sidebar"
              className="desktop icon"
              onClick={() => setCollapsed(!collapsed)}
            >
              <PanelLeft />
            </button>
            <button aria-label="Open menu" className="mobile icon" onClick={() => setMenu(true)}>
              <Menu />
            </button>
            <span className="crumb">
              Engineering <ChevronRight size={14} />
            </span>
            <b>{page}</b>
          </div>
          <div className="actions header-right">
            <button
              className="search"
              aria-label="Search incidents"
              onClick={() => setModal('search')}
            >
              <Search size={16} />
              <span>Search incidents…</span>
              <kbd>⌘ K</kbd>
            </button>
            <span
              className={'live' + (failure ? ' failed' : '')}
              title="Refreshes every 15 seconds"
            >
              {failure ? 'Offline' : 'Live'}
            </span>
          </div>
        </header>
        <main>
          {failure && (
            <div className="warning" role="alert">
              {failure} Showing the last saved view.{' '}
              <button className="link" onClick={() => load()}>
                Retry
              </button>
            </div>
          )}
          {page === 'Overview' && <Overview {...props} />}
          {page === 'Incidents' && <Incidents {...props} service={filter} key={filter} />}
          {page === 'Services' && <Services {...props} create={() => setModal('service')} />}
          {page === 'Activity' && <Feed {...props} />}
          {page === 'Status page' && <Status data={data} mutate={mutate} />}
          {page === 'Handoff' && (
            <>
              <div className="page-heading">
                <h1>Handoff</h1>
                <DownloadText
                  name="relay-handoff"
                  text={active.map(readout).join('\n\n---\n\n') || 'No open incidents.'}
                />
              </div>
              <p className="help">
                Brief the next shift on all {active.length} active incidents. The export includes
                internal notes and lead names.
              </p>
              {active.map((i) => (
                <section className="card handoff" key={i.id}>
                  <button className="link" onClick={() => open(i)}>
                    Open incident
                    <ArrowUpRight />
                  </button>
                  <pre>{readout(i)}</pre>
                </section>
              ))}
            </>
          )}
        </main>
      </div>
      {modal === 'search' && <SearchBox {...formProps} />}
      {(modal === 'service' || modal === 'create') && (
        <Create {...formProps} service={modal === 'service'} />
      )}
      {selected && (
        <Detail key={selected.id} incident={selected} now={now} mutate={mutate} close={close} />
      )}
      {modal === 'guide' && (
        <Dialog title="Quick guide" onClose={close}>
          <div className="guide-text">
            <h3>Try a recovery</h3>
            <p>
              Open Payment processing failures. Change the status to Resolved, describe your
              verification and post the update. Check Service health to see the effect.
            </p>
            <h3>Work as a team</h3>
            <p>
              Open the same incident in two tabs. If the other tab posts first, Relay asks you to
              review the updated timeline. Resolved incidents stay read-only.
            </p>
            <h3>Explore the data</h3>
            <p>
              Use ⌘ K or Ctrl K to search. Reporting periods use UTC days, including today. Active
              incidents and service health always show the current state.
            </p>
            <h3>Demo workspace</h3>
            <p>
              Your browser has a separate seven-day workspace with sample data and simulated
              responders. Anyone with a status link can see service names and health. Use fictional
              data only.
            </p>
          </div>
        </Dialog>
      )}
      {toast && (
        <div className="toast" role="status">
          <Check size={16} />
          {toast}
        </div>
      )}
    </div>
  );
}

function App() {
  const [hash, setHash] = useState(location.hash);
  useEffect(() => {
    const change = () => setHash(location.hash);
    window.addEventListener('hashchange', change);
    return () => window.removeEventListener('hashchange', change);
  }, []);
  const [, route, id] = hash.split('/');
  return route === 'status' && id ? <PublicStatus key={id} id={id} /> : <Desk route={route} />;
}
createRoot(document.getElementById('root')!).render(<App />);
