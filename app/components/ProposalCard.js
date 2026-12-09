'use client';

import { useEffect, useState } from 'react';
import { usePending } from './Controls.js';
import { approveProposal } from '../actions.js';

const KIND = {
  increase: { label: 'הגדלת תקציב', tone: 'up', glyph: '↑' },
  decrease: { label: 'הקטנת תקציב', tone: 'down', glyph: '↓' },
  pause: { label: 'השהיה', tone: 'stop', glyph: '❙❙' },
};

const keyOf = (p) => `noa-dismiss:${p.entityId}:${p.kind}:${p.proposedMinor ?? ''}`;

export default function ProposalCard({ proposal, allowWrites }) {
  const [pending, startTransition] = usePending();
  const [result, setResult] = useState(null);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    try {
      if (localStorage.getItem(keyOf(proposal))) setHidden(true);
    } catch {}
  }, [proposal]);

  if (hidden) return null;
  const kind = KIND[proposal.kind];

  function approve() {
    const verb = proposal.kind === 'pause' ? 'להשהות' : 'לשנות את התקציב';
    if (!window.confirm(`${verb} ב־Meta עכשיו?\n\n${proposal.title}`)) return;
    startTransition(async () => {
      try { setResult(await approveProposal(proposal)); } catch { setResult({ ok: false, message: 'החיבור נקטע. רענן את הדף ונסה שוב.' }); }
    });
  }

  function dismiss() {
    try {
      localStorage.setItem(keyOf(proposal), String(Date.now()));
    } catch {}
    setHidden(true);
  }

  return (
    <article className={`proposal ${kind.tone}`}>
      <span className="kind"><span className="glyph" aria-hidden="true">{kind.glyph}</span>{kind.label}</span>
      <h3>{proposal.title}</h3>
      <p>{proposal.reason}</p>
      <p className="impact">{proposal.impact}</p>
      {result ? (
        <div className={`result ${result.ok ? 'ok' : 'err'}`}>{result.message}</div>
      ) : (
        <div className="actions">
          <button className="btn primary" onClick={approve} disabled={pending || !allowWrites} title={allowWrites ? '' : 'מצב הצעות בלבד'}>
            {pending ? 'מבצע…' : allowWrites ? 'אשר ובצע' : 'אישור כבוי'}
          </button>
          <button className="btn ghost" onClick={dismiss} disabled={pending}>
            לא עכשיו
          </button>
        </div>
      )}
    </article>
  );
}
