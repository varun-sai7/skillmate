import { createContext, useContext, useState, useCallback, useEffect } from 'react';

/* ---------- Toasts ---------- */
const ToastCtx = createContext(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const push = useCallback((message, type = 'success') => {
    const id = Math.random().toString(36).slice(2);
    setItems((i) => [...i, { id, message, type }]);
    setTimeout(() => setItems((i) => i.filter((t) => t.id !== id)), 3800);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className={`toast ${t.type}`}>
            <Icon name={t.type === 'error' ? 'alert' : 'check'} size={16} />
            {t.message}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

/* ---------- Modal + Confirm ---------- */
export function Modal({ open, title, onClose, children, wide }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal ${wide ? 'wide' : ''}`} role="dialog" aria-modal="true" aria-label={title || 'Details'}>
        <div className="modal-head">
          <h3>{title}</h3>
          <button className="icon-btn" onClick={onClose} aria-label="Close"><Icon name="x" size={18} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function ConfirmModal({ open, title, text, confirmLabel = 'Confirm', danger, busy, onConfirm, onCancel }) {
  return (
    <Modal open={open} title={title} onClose={onCancel}>
      <p className="muted" style={{ marginBottom: 20 }}>{text}</p>
      <div className="row end gap">
        <button className="btn ghost" onClick={onCancel} disabled={busy}>Cancel</button>
        <button className={`btn ${danger ? 'danger' : 'primary'}`} onClick={onConfirm} disabled={busy}>
          {busy ? 'Please wait…' : confirmLabel}
        </button>
      </div>
    </Modal>
  );
}

/* ---------- Small pieces ---------- */
const TONES = ['#b8135f', '#2f6f8f', '#6b4fa0', '#b46a1c', '#2e7d5b', '#8a3b52'];

export function Avatar({ name = '?', size = 40 }) {
  const initials = name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('') || '?';
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return (
    <span className="avatar" style={{ width: size, height: size, fontSize: size * 0.38, background: TONES[h % TONES.length] }} aria-hidden="true">
      {initials}
    </span>
  );
}

export function Logo({ size = 30 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <circle cx="12" cy="16" r="8" stroke="#c20a66" strokeWidth="2.8" />
      <circle cx="20" cy="16" r="8" stroke="#2a1822" strokeWidth="2.8" />
    </svg>
  );
}

export function Skeleton({ count = 3 }) {
  return Array.from({ length: count }, (_, i) => (
    <div className="card skeleton" key={i}>
      <div className="sk line w40" /><div className="sk line w70" /><div className="sk line w55" />
    </div>
  ));
}

export function Empty({ icon = 'search', title, text, action }) {
  return (
    <div className="empty">
      <div className="empty-icon"><Icon name={icon} size={26} /></div>
      <h3>{title}</h3>
      {text && <p className="muted">{text}</p>}
      {action}
    </div>
  );
}

export function timeAgo(d) {
  const s = Math.max(1, Math.floor((Date.now() - new Date(d).getTime()) / 1000));
  if (s < 60) return 'just now';
  const units = [['d', 86400], ['h', 3600], ['m', 60]];
  for (const [u, n] of units) if (s >= n) return `${Math.floor(s / n)}${u} ago`;
}

/* ---------- Campus line-art (decorative) ---------- */
function Block({ x, y, w, h, floors, cols }) {
  const fh = h / floors, cw = w / cols;
  const wins = [];
  for (let i = 0; i < floors; i++)
    for (let j = 0; j < cols; j++)
      wins.push(<rect key={`${i}-${j}`} x={x + j * cw + cw * 0.27} y={y + i * fh + fh * 0.28} width={cw * 0.46} height={fh * 0.42} rx="1.5" />);
  const ledges = Array.from({ length: floors - 1 }, (_, i) => (
    <line key={i} x1={x} x2={x + w} y1={y + (i + 1) * fh} y2={y + (i + 1) * fh} />
  ));
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} />
      <rect x={x + w * 0.35} y={y - 14} width={w * 0.3} height="14" />
      {ledges}{wins}
    </g>
  );
}
function Tree({ x, y = 240, r = 24 }) {
  return (
    <g>
      <path d={`M${x} ${y} V${y - r * 1.1}`} />
      <circle cx={x} cy={y - r * 1.8} r={r} />
      <circle cx={x - r * 0.85} cy={y - r * 1.25} r={r * 0.7} />
      <circle cx={x + r * 0.85} cy={y - r * 1.25} r={r * 0.7} />
    </g>
  );
}
function Palm({ x, y = 240, lean = 1 }) {
  const top = [x + 14 * lean, y - 110];
  return (
    <g>
      <path d={`M${x} ${y} Q${x + 4 * lean} ${y - 60} ${top[0]} ${top[1]}`} />
      {[-62, -30, 0, 30, 62].map((a) => {
        const rad = ((a - 90) * Math.PI) / 180;
        const ex = top[0] + Math.cos(rad) * 48, ey = top[1] + Math.sin(rad) * 30 + 14;
        return <path key={a} d={`M${top[0]} ${top[1]} Q${top[0] + Math.cos(rad) * 26} ${top[1] + Math.sin(rad) * 34 - 8} ${ex} ${ey}`} />;
      })}
    </g>
  );
}
function Temple({ x, y = 240 }) {
  const tiers = [[170, 30], [136, 30], [104, 28], [74, 26], [48, 24]];
  let cy = y;
  return (
    <g>
      {tiers.map(([w, h], i) => {
        cy -= h;
        return (
          <g key={i}>
            <path d={`M${x - w / 2} ${cy + h} L${x - w / 2 + 6} ${cy} H${x + w / 2 - 6} L${x + w / 2} ${cy + h}`} />
            {Array.from({ length: Math.floor(w / 26) }, (_, k) => (
              <line key={k} x1={x - w / 2 + 14 + k * 26} x2={x - w / 2 + 14 + k * 26} y1={cy + 6} y2={cy + h - 6} />
            ))}
          </g>
        );
      })}
      <path d={`M${x - 14} ${cy} Q${x} ${cy - 30} ${x + 14} ${cy}`} />
      <line x1={x} x2={x} y1={cy - 24} y2={cy - 44} />
      <circle cx={x} cy={cy - 48} r="4" />
    </g>
  );
}
function Hall({ x, y = 240 }) {
  return (
    <g>
      <rect x={x} y={y - 92} width="220" height="92" />
      <path d={`M${x + 50} ${y - 92} A60 60 0 0 1 ${x + 170} ${y - 92}`} />
      <line x1={x + 110} x2={x + 110} y1={y - 152} y2={y - 172} />
      <circle cx={x + 110} cy={y - 176} r="4" />
      {Array.from({ length: 7 }, (_, i) => <line key={i} x1={x + 20 + i * 30} x2={x + 20 + i * 30} y1={y - 80} y2={y} />)}
      <line x1={x - 10} x2={x + 230} y1={y - 92} y2={y - 92} />
      {Array.from({ length: 6 }, (_, i) => <rect key={i} x={x + 28 + i * 30} y={y - 72} width="16" height="26" rx="8" />)}
    </g>
  );
}

export function CampusArt({ className = '', variant = 'wide' }) {
  return (
    <svg className={`art ${className}`} viewBox="0 0 1440 260" preserveAspectRatio="xMidYMax slice" fill="none"
      stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M0 240 H1440" />
      <path d="M0 252 C 240 246 420 258 700 250 S 1180 246 1440 254" />
      <Palm x={54} /><Block x={104} y={64} w={180} h={176} floors={6} cols={6} />
      <Tree x={322} r={22} /><Hall x={356} />
      <Temple x={700} /><Palm x={820} lean={-1} />
      {variant === 'wide' && (
        <>
          <Block x={870} y={112} w={250} h={128} floors={4} cols={9} />
          <Tree x={1148} r={26} /><Block x={1184} y={46} w={130} h={194} floors={8} cols={4} />
          <Palm x={1352} /><Tree x={1410} r={20} />
        </>
      )}
    </svg>
  );
}

/* ---------- Icons ---------- */
const PATHS = {
  grid: 'M3 3h7v7H3zM14 3h7v7h-7zM14 14h7v7h-7zM3 14h7v7H3z',
  users: 'M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75',
  inbox: 'M22 12h-6l-2 3h-4l-2-3H2M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z',
  user: 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  plus: 'M12 5v14M5 12h14',
  logout: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9',
  search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.35-4.35',
  x: 'M18 6 6 18M6 6l12 12',
  check: 'M20 6 9 17l-5-5',
  alert: 'M12 9v4M12 17h.01M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z',
  github: 'M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.91 1S18.73.65 16 2.48a13.38 13.38 0 0 0-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 0 0 5 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 9 18.13V22',
  linkedin: 'M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-4 0v7h-4v-7a6 6 0 0 1 6-6zM2 9h4v12H2zM4 6a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
  eye: 'M1 12s4-8 11-8 11 8 11 8-4 8-11 8S1 12 1 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  trash: 'M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6',
  lock: 'M19 11H5a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7a2 2 0 0 0-2-2zM7 11V7a5 5 0 0 1 10 0v4',
  key: 'M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.78 7.78 5.5 5.5 0 0 1 7.78-7.78zm0 0L15.5 7.5m0 0 3 3L22 7l-3-3m-3.5 3.5L19 4',
  mail: 'M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM22 6l-10 7L2 6',
};

export function Icon({ name, size = 20 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}