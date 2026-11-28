import React, { useEffect, useState } from 'react';
import { hm, durText } from '../time.js';

export function Modal({ title, onClose, children, wide }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    document.body.classList.add('no-scroll');
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.classList.remove('no-scroll');
    };
  }, [onClose]);
  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`sheet ${wide ? 'wide' : ''}`} role="dialog" aria-label={title}>
        <div className="sheet-head">
          <h2>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Закрыть">✕</button>
        </div>
        <div className="sheet-body">{children}</div>
      </div>
    </div>
  );
}

export function Field({ label, children, hint }) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      {children}
      {hint && <span className="field-hint">{hint}</span>}
    </label>
  );
}

export function TimeSelect({ value, onChange, from = 0, to = 24 * 60 - 15, options }) {
  const opts = options || Array.from({ length: (to - from) / 15 + 1 }, (_, i) => from + i * 15);
  return (
    <select value={value} onChange={(e) => onChange(+e.target.value)}>
      {opts.map((m) => <option key={m} value={m}>{hm(m)}</option>)}
    </select>
  );
}

export function DurationSelect({ value, onChange, max = 8 * 60 }) {
  const opts = [];
  for (let m = 15; m <= Math.max(15, max); m += 15) opts.push(m);
  return (
    <select value={value} onChange={(e) => onChange(+e.target.value)}>
      {opts.map((m) => <option key={m} value={m}>{durText(m)}</option>)}
    </select>
  );
}

export function ErrorText({ error }) {
  return error ? <div className="error">{error}</div> : null;
}

/** Runs an async action with busy/error state. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const run = async (fn) => {
    setBusy(true);
    setError('');
    try {
      return await fn();
    } catch (e) {
      setError(e.message);
      return undefined;
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, setError, run };
}

export function Choice({ title, text, options, onClose }) {
  return (
    <Modal title={title} onClose={onClose}>
      {text && <p className="muted">{text}</p>}
      <div className="stack">
        {options.map((o) => (
          <button key={o.label} className={`btn ${o.kind || ''}`} onClick={o.onClick}>{o.label}</button>
        ))}
        <button className="btn ghost" onClick={onClose}>Отмена</button>
      </div>
    </Modal>
  );
}

export function CopyButton({ text }) {
  const [done, setDone] = useState(false);
  return (
    <button
      className="mini-btn"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setDone(true);
          setTimeout(() => setDone(false), 1200);
        } catch { /* ignore */ }
      }}
    >
      {done ? '✓' : 'Копировать'}
    </button>
  );
}
