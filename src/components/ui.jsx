import { useEffect, useId, useState, useSyncExternalStore } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { fileUrl, mediaUrl } from '../lib/api.js';
import { initials, onColor } from '../lib/format.js';
import { InlineGavel, PageLoader } from './Loader.jsx';

export { GavelLoader, GavelStrike, PageLoader } from './Loader.jsx';

/**
 * <Spinner />            → page/section loader: the 3D maroon gavel striking its block
 * <Spinner size={16} />  → any size ≤ 24 is inline (buttons, tight rows): small gavel tap
 */
export function Spinner({ size, label }) {
  if (size && size <= 24) return <InlineGavel size={size} />;
  return <PageLoader size={size ? Math.max(size, 96) : 132} label={label} />;
}

export function Button({ variant, size, block, loading, children, className = '', ...rest }) {
  const cls = ['btn', variant && `btn-${variant}`, size && `btn-${size}`, block && 'btn-block', className].filter(Boolean).join(' ');
  return (
    <button type="button" className={cls} disabled={loading || rest.disabled} {...rest}>
      {loading ? <Spinner size={16} /> : null}
      {children}
    </button>
  );
}

/** <Field label="Name" hint="…" error={err}>{(id) => <input id={id} className="input" />}</Field> or plain children */
export function Field({ label, hint, error, children, className = '' }) {
  const id = useId();
  return (
    <div className={`field ${className}`}>
      {label && <label className="field-label" htmlFor={id}>{label}</label>}
      {typeof children === 'function' ? children(id) : children}
      {error ? <span className="field-error">{error}</span> : hint ? <span className="field-hint">{hint}</span> : null}
    </div>
  );
}

export function Switch({ checked, onChange, label, disabled }) {
  return (
    <label className="switch" style={disabled ? { opacity: 0.5, cursor: 'not-allowed' } : undefined}>
      <input type="checkbox" checked={!!checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span className="track" />
      {label && <span>{label}</span>}
    </label>
  );
}

export function Alert({ kind = 'error', children }) {
  const Icon = kind === 'success' ? CheckCircle2 : kind === 'error' ? AlertCircle : Info;
  if (!children) return null;
  return <div className={`alert alert-${kind}`} role={kind === 'error' ? 'alert' : 'status'}><Icon /><div>{children}</div></div>;
}

export function EmptyState({ icon: Icon = Info, title, children, action }) {
  return (
    <div className="empty">
      <Icon />
      {title && <h3>{title}</h3>}
      {children && <p style={{ maxWidth: 420 }}>{children}</p>}
      {action && <div style={{ marginTop: 8 }}>{action}</div>}
    </div>
  );
}

export function Modal({ open, onClose, title, children, footer, wide }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === 'Escape' && onClose?.();
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <div className={`modal ${wide ? 'modal-wide' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-head">
          <h2>{title}</h2>
          <button className="btn btn-ghost icon-btn" onClick={onClose} aria-label="Close"><X /></button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  );
}

/** Confirm dialog as a hook: const [confirm, dialog] = useConfirm(); await confirm({ title, body, confirmText, danger }) */
export function useConfirm() {
  const [state, setState] = useState(null);
  const confirm = (opts) => new Promise((resolve) => setState({ ...opts, resolve }));
  const close = (v) => { state?.resolve(v); setState(null); };
  const dialog = (
    <Modal open={!!state} onClose={() => close(false)} title={state?.title || 'Are you sure?'}
      footer={<>
        <Button variant="ghost" onClick={() => close(false)}>Cancel</Button>
        <Button variant={state?.danger ? 'danger' : 'primary'} onClick={() => close(true)} autoFocus>{state?.confirmText || 'Confirm'}</Button>
      </>}>
      <div className="text-2" style={{ color: 'var(--text-2)' }}>{state?.body}</div>
    </Modal>
  );
  return [confirm, dialog];
}

/** Team mark: logo if uploaded, else short name on the team colour. */
const TEAM_LOGOS = import.meta.glob('../assets/teams/*.png', { eager: true, import: 'default' });
/** Built-in IPL logo: from logoUrl ("/teams/csk.png") or, failing that, the team's short code. */
export function builtInLogo(team) {
  const key = (team?.logoUrl?.match(/\/teams\/([\w-]+)\.png$/)?.[1] || team?.shortName || '').toLowerCase();
  return key ? TEAM_LOGOS[`../assets/teams/${key}.png`] || null : null;
}

export function TeamMark({ team, size = 40, className = '' }) {
  if (!team) return <span className={`avatar ${className}`} style={{ width: size, height: size }}>–</span>;
  const url = fileUrl(team.logoFileId) || builtInLogo(team);
  const bg = team.color || '#4a4441';
  return (
    <span className={`avatar ${className}`} style={{ width: size, height: size, background: url ? 'var(--surface-3)' : bg, color: onColor(bg), fontSize: Math.max(11, size * 0.34) }} title={team.name}>
      {url ? <img src={url} alt="" loading="lazy" /> : (team.shortName || initials(team.name)).slice(0, 4)}
    </span>
  );
}

export function PlayerPhoto({ src, name, size = 44, className = '' }) {
  const [brokenSrc, setBrokenSrc] = useState(null);
  const broken = !!src && brokenSrc === src;
  const setBroken = () => setBrokenSrc(src);
  return (
    <span className={`avatar avatar-round ${className}`} style={{ width: size, height: size, fontSize: Math.max(11, size * 0.34) }}>
      {src && !broken ? <img src={mediaUrl(src)} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setBroken(true)} onLoad={(e) => { if (e.currentTarget.naturalWidth < 8) setBroken(true); }} /> : initials(name)}
    </span>
  );
}

export function StatusBadge({ status }) {
  const map = {
    draft: ['badge-ash', 'Draft'], upcoming: ['badge-neutral', 'Upcoming'], live: ['badge-live', 'Live'],
    paused: ['badge-wait', 'Paused'], completed: ['badge-neutral', 'Completed'],
    pending: ['badge-wait', 'Pending'], approved: ['badge-green', 'Approved'], rejected: ['badge-red', 'Rejected'],
    sold: ['badge-sold', 'Sold'], unsold: ['badge-ash', 'Unsold'],
  };
  const [cls, label] = map[status] || ['', status];
  return <span className={`badge ${cls}`}><span className="dot" />{label}</span>;
}

/* ---------- Notices: notify.success('Saved') / notify.error(msg) / notify.info(msg) ---------- */
let notices = [];
const listeners = new Set();
const emit = () => listeners.forEach((l) => l());
function push(kind, text, ms = 3500) {
  const id = Math.random().toString(36).slice(2);
  notices = [...notices, { id, kind, text }].slice(-4);
  emit();
  setTimeout(() => { notices = notices.filter((n) => n.id !== id); emit(); }, ms);
}
export const notify = {
  success: (t) => push('success', t),
  error: (t) => push('error', typeof t === 'string' ? t : t?.message || 'Something went wrong', 5000),
  info: (t) => push('info', t),
};
export function NoticeHost() {
  const list = useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => notices);
  return (
    <div className="notice-host" aria-live="polite">
      {list.map((n) => {
        const Icon = n.kind === 'success' ? CheckCircle2 : n.kind === 'error' ? AlertCircle : Info;
        return <div key={n.id} className={`notice notice-${n.kind}`}><Icon /><span>{n.text}</span></div>;
      })}
    </div>
  );
}
