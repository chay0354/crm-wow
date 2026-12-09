'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { outputText } from '../../lib/team-text.js';

export const BUSINESS_KEY = 'noa.creative.business';
export const HANDOFF_KEY = 'noa.team.handoff';

// Saves this output as the starting point of another role, then opens that role.
export function useHandoff() {
  const router = useRouter();
  return (output, toId) => {
    try {
      window.localStorage.setItem(HANDOFF_KEY, JSON.stringify({ to: toId, from: output.role?.name || '', text: outputText(output), at: Date.now() }));
    } catch {}
    router.push(`/team/${toId}`);
  };
}

export default function RoleOutput({ output: raw, compact = false }) {
  const [copied, setCopied] = useState(false);
  const handoff = useHandoff();
  if (!raw) return null;
  // Saved results can be from an older version; fill any missing list so the screen never crashes.
  const arr = (v) => (Array.isArray(v) ? v : []);
  const output = {
    ...raw,
    summary: raw.summary || '',
    sections: arr(raw.sections).map((s) => ({ ...s, items: arr(s?.items) })),
    actions: arr(raw.actions),
    questions: arr(raw.questions),
    handoff: arr(raw.handoff),
    sources: arr(raw.sources),
    table: raw.table && arr(raw.table.columns).length ? { ...raw.table, rows: arr(raw.table.rows).map(arr) } : null,
  };
  const approvals = output.actions.filter((a) => a.needsApproval);
  const internal = output.actions.filter((a) => !a.needsApproval);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(outputText(output));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {}
  };

  return (
    <article className={`role-out${compact ? ' compact' : ''}`}>
      <p className="ro-summary">{output.summary}</p>

      {output.sections.map((s, i) => (
        <section key={i} className="ro-sec">
          <h3>{s.title}</h3>
          <ul className={s.title.includes('הודעות') ? 'ro-msgs' : ''}>
            {s.items.map((it, j) => <li key={j}>{it}</li>)}
          </ul>
        </section>
      ))}

      {output.table && (
        <section className="ro-sec">
          {output.table.title && <h3>{output.table.title}</h3>}
          <div className="table-box">
            <table className="ro-table">
              <thead><tr>{output.table.columns.map((c, i) => <th key={i}>{c}</th>)}</tr></thead>
              <tbody>{output.table.rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody>
            </table>
          </div>
        </section>
      )}

      {(approvals.length > 0 || internal.length > 0) && (
        <section className="ro-sec">
          <h3>הצעדים הבאים</h3>
          <ul className="ro-actions">
            {approvals.map((a, i) => <li key={`a${i}`} className="need"><span className="tag">דורש אישור שלך</span>{a.text}</li>)}
            {internal.map((a, i) => <li key={`i${i}`}><span className="tag ok">הסוכן מכין</span>{a.text}</li>)}
          </ul>
        </section>
      )}

      {output.questions.length > 0 && (
        <section className="ro-sec ro-q">
          <h3>כדי לדייק, חסר לי</h3>
          <ul>{output.questions.map((q, i) => <li key={i}>{q}</li>)}</ul>
        </section>
      )}

      {output.sources?.length > 0 && (
        <details className="ro-src">
          <summary>מקורות ({output.sources.length})</summary>
          <ul>{output.sources.map((s, i) => <li key={i}><a href={s.url} target="_blank" rel="noreferrer">{s.title || s.url}</a></li>)}</ul>
        </details>
      )}

      <div className="ro-foot">
        <button type="button" className="chip" onClick={copy}>{copied ? 'הועתק' : 'העתק הכל'}</button>
        {output.handoff.map((h) => (
          <button key={h.to} type="button" className="chip go" title={h.why} onClick={() => handoff(output, h.id)}>
            להעביר ל{h.name} ←
          </button>
        ))}
      </div>
    </article>
  );
}
