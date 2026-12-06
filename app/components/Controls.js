'use client';

import { useState, useTransition } from 'react';
import { setStatus, setBudget, rename, archive } from '../manage-actions.js';

export function useAction() {
  const [pending, start] = useTransition();
  const [result, setResult] = useState(null);
  const go = (fn) =>
    start(async () => {
      setResult(null);
      setResult(await fn());
    });
  return { pending, result, go, clear: () => setResult(null) };
}

export function Result({ result }) {
  if (!result) return null;
  return (
    <div className={`result ${result.ok ? 'ok' : 'err'}`} role="status">
      {result.message}
    </div>
  );
}

const fmt = (n) => `₪${Number(n).toLocaleString('he-IL', { maximumFractionDigits: 2 })}`;

export function BudgetEditor({ id, value, disabled }) {
  const [editing, setEditing] = useState(false);
  const [amount, setAmount] = useState(String(value ?? ''));
  const a = useAction();

  if (!editing) {
    return (
      <span className="budget">
        <span className="num">{fmt(value)}</span>
        <span className="sub">ליום</span>
        {!disabled && (
          <button className="link" onClick={() => { setAmount(String(value)); setEditing(true); a.clear(); }}>
            שינוי
          </button>
        )}
        <Result result={a.result} />
      </span>
    );
  }
  return (
    <form
      className="budget-edit"
      onSubmit={(e) => {
        e.preventDefault();
        if (!window.confirm(`לשנות את התקציב היומי ל־${fmt(amount)}?`)) return;
        a.go(async () => {
          const r = await setBudget(id, amount);
          if (r.ok) setEditing(false);
          return r;
        });
      }}
    >
      <span className="prefix">₪</span>
      <input type="number" min="1" step="1" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} aria-label="תקציב יומי בשקלים" autoFocus />
      <button className="chip primary" disabled={a.pending}>{a.pending ? 'שומר…' : 'שמור'}</button>
      <button type="button" className="chip" onClick={() => setEditing(false)} disabled={a.pending}>ביטול</button>
      <Result result={a.result} />
    </form>
  );
}

export function EntityActions({ id, name, status, kindLabel, disabled }) {
  const a = useAction();
  const active = status === 'ACTIVE';
  return (
    <div className="ent-actions">
      <button
        className={`chip ${active ? '' : 'go'}`}
        disabled={disabled || a.pending}
        onClick={() => {
          const verb = active ? 'להשהות' : 'להפעיל';
          if (!window.confirm(`${verb} את ${kindLabel} "${name}"?`)) return;
          a.go(() => setStatus(id, active ? 'PAUSED' : 'ACTIVE'));
        }}
      >
        {a.pending ? '…' : active ? 'השהה' : 'הפעל'}
      </button>
      <button
        className="chip"
        disabled={disabled || a.pending}
        onClick={() => {
          const next = window.prompt(`שם חדש ל${kindLabel}:`, name);
          if (next && next.trim() && next.trim() !== name) a.go(() => rename(id, next));
        }}
      >
        שינוי שם
      </button>
      <button
        className="chip danger"
        disabled={disabled || a.pending}
        onClick={() => {
          if (!window.confirm(`להעביר את ${kindLabel} "${name}" לארכיון? הוא יפסיק לרוץ וייעלם מהרשימה.`)) return;
          a.go(() => archive(id));
        }}
      >
        ארכיון
      </button>
      <Result result={a.result} />
    </div>
  );
}
