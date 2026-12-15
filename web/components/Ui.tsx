import { useEffect, useRef, type ReactNode } from 'react';
import {
  Boxes,
  Braces,
  CreditCard,
  Database,
  Globe,
  KeyRound,
  Mail,
  X,
  ChevronRight,
  CheckCircle2,
  CircleDashed,
  CircleDot,
  Eye,
} from 'lucide-react';
import {
  leads,
  reference,
  stages,
  severities,
  type Incident,
  type Lead,
  type Stage,
  type Severity,
} from '../../shared/model.ts';
import { ago, stamp } from '../metrics.ts';

export function Brand() {
  return (
    <div className="brand">
      <img src="/relay.svg" alt="" width="33" />
      Relay
    </div>
  );
}
export function Person({ name, small = false }: { name: Lead; small?: boolean }) {
  return (
    <span className="person">
      <span aria-hidden="true" className={'avatar a' + leads.indexOf(name)}>
        {name
          .split(' ')
          .map((s) => s[0])
          .join('')}
      </span>
      {!small && name}
    </span>
  );
}
export function ServiceIcon({ name }: { name: string }) {
  const icons: Record<string, typeof Boxes> = {
    'API Gateway': Braces,
    'Payment Service': CreditCard,
    'Auth Service': KeyRound,
    'Web App': Globe,
    Database,
    Notifications: Mail,
  };
  const Icon = Object.hasOwn(icons, name) ? icons[name] : Boxes;
  return (
    <span className={'service-icon s' + Object.keys(icons).indexOf(name)}>
      <Icon size={16} />
    </span>
  );
}
export function SeverityTag({ value }: { value: Severity }) {
  const rank = severities.indexOf(value);
  return (
    <span className={'severity sev' + rank}>
      <span className="bars">
        {[0, 1, 2, 3].map((n) => (
          <i className={n < 4 - rank ? 'lit' : ''} key={n} />
        ))}
      </span>
      {value}
    </span>
  );
}
export function StageTag({ value }: { value: Stage }) {
  const index = stages.indexOf(value);
  const Icon = [CircleDashed, CircleDot, Eye, CheckCircle2][index];
  return (
    <span className={'stage stage' + index}>
      <Icon size={14} />
      {value}
    </span>
  );
}
export function Dialog({
  title,
  onClose,
  children,
  drawer = false,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  drawer?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      className={drawer ? 'drawer' : ''}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="dialog-inner">
        <div className="panel-title">
          <h2>{title}</h2>
          <button aria-label="Close" className="icon" onClick={onClose}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
export function IncidentTable({
  rows,
  open,
  now,
}: {
  rows: Incident[];
  open: (i: Incident) => void;
  now: number;
}) {
  if (!rows.length) return <div className="empty">No incidents to show.</div>;
  return (
    <div className="incident-table">
      <div className="row head">
        <span>Incident</span>
        <span>Severity</span>
        <span>Status</span>
        <span>Lead</span>
        <span>Opened</span>
        <span />
      </div>
      {rows.map((i) => (
        <button className="row" key={i.id} onClick={() => open(i)}>
          <span className="issue">
            <strong>{i.title}</strong>
            <small>
              {reference(i)}
              <span className="mid">·</span>
              {i.service}
            </small>
          </span>
          <SeverityTag value={i.severity} />
          <StageTag value={i.stage} />
          <Person name={i.lead} />
          <span className="time" title={stamp(i.opened)}>
            {ago(i.opened, now)}
          </span>
          <ChevronRight className="go" size={15} />
        </button>
      ))}
    </div>
  );
}
