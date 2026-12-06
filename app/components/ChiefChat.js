'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import { chiefAction, executePending } from '../agent-actions.js';
import { Result, useAction } from './Controls.js';

const HISTORY_KEY = 'noa.chief.v1';
const BUSINESS_KEY = 'noa.creative.business';
const AGENT = { ads: 'סוכן הפרסום', creative: 'סוכן הקריאייטיב' };
const SUGGESTIONS = [
  'איך הקמפיינים עובדים השבוע?',
  'אפשר כבר לעלות לאוויר? מה חסר?',
  'תכתוב 3 מודעות לחלונות אלומיניום לדירות',
  'יש קמפיין שכדאי להשהות או להגדיל לו תקציב?',
];
const KIND = { pause: 'להשהות', activate: 'להפעיל', set_budget: 'לשנות תקציב', archive: 'להעביר לארכיון' };

export default function ChiefChat({ aiReady }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [error, setError] = useState(null);
  const [pending, start] = useTransition();
  const end = useRef(null);

  useEffect(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem(HISTORY_KEY) || '[]');
      // Approval buttons are only valid in the session that produced them, so they aren't restored.
      if (Array.isArray(saved)) setMessages(saved.slice(-40).map(({ pending, ...m }) => m));
    } catch {}
  }, []);
  useEffect(() => {
    try { window.localStorage.setItem(HISTORY_KEY, JSON.stringify(messages.slice(-40))); } catch {}
    end.current?.scrollIntoView({ block: 'nearest' });
  }, [messages]);

  const send = (text) => {
    const q = text.trim();
    if (!q || pending) return;
    setError(null);
    setInput('');
    const next = [...messages, { role: 'user', content: q }];
    setMessages(next);
    let business = '';
    try { business = window.localStorage.getItem(BUSINESS_KEY) || ''; } catch {}
    start(async () => {
      const r = await chiefAction(next.map(({ role, content }) => ({ role, content })), { business });
      if (!r.ok) {
        setError(r.message);
        return;
      }
      setMessages((m) => [...m, { role: 'assistant', content: r.reply, steps: r.steps, pending: r.pending }]);
    });
  };

  return (
    <section className="pane chief" aria-labelledby="chief-h">
      <div className="chief-head">
        <div>
          <h1 id="chief-h">הסוכן הראשי</h1>
          <p>כתוב מה צריך. הסוכן הראשי מעביר את המשימה לסוכן הפרסום או לסוכן הקריאייטיב ומחזיר תשובה אחת. שום שינוי בפרסום לא מתבצע בלי האישור שלך.</p>
        </div>
        {messages.length > 0 && (
          <button type="button" className="link" onClick={() => { if (window.confirm('לנקות את השיחה?')) setMessages([]); }}>שיחה חדשה</button>
        )}
      </div>

      <div className="chat" aria-live="polite">
        {messages.length === 0 && (
          <div className="suggest" aria-label="שאלות לדוגמה">
            {SUGGESTIONS.map((s) => (
              <button key={s} type="button" disabled={!aiReady || pending} onClick={() => send(s)}>{s}</button>
            ))}
          </div>
        )}
        {messages.map((m, i) => (
          <div key={i} className={`msg ${m.role}`}>
            {m.role === 'assistant' && <span className="who">הסוכן הראשי</span>}
            {m.steps?.length > 0 && (
              <div className="steps">
                {m.steps.map((s, j) => (
                  <span key={j} className={`step ${s.ok ? '' : 'bad'}`}><b>{AGENT[s.agent] || s.agent}</b> {s.label}{s.ok ? '' : ' (נכשל)'}</span>
                ))}
              </div>
            )}
            <div className="bubble">{m.content}</div>
            {m.pending?.map((p, j) => <PendingCard key={j} action={p} />)}
          </div>
        ))}
        {pending && <div className="msg assistant"><span className="who">הסוכן הראשי</span><div className="bubble typing">עובד על זה…</div></div>}
        {error && <div className="result err">{error}</div>}
        <div ref={end} />
      </div>

      <form className="ask" onSubmit={(e) => { e.preventDefault(); send(input); }}>
        <textarea
          rows={2}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(input); } }}
          placeholder={aiReady ? 'למשל: איזה קמפיין מביא לידים הכי זולים?' : 'חסר מפתח OpenAI'}
          disabled={!aiReady}
          maxLength={4000}
        />
        <button className="btn primary" disabled={!aiReady || pending || !input.trim()}>{pending ? 'רגע…' : 'שלח'}</button>
      </form>
    </section>
  );
}

function PendingCard({ action }) {
  const a = useAction();
  const [done, setDone] = useState(false);
  const what = action.kind === 'set_budget' ? `${KIND.set_budget} ל־₪${action.amount} ליום` : KIND[action.kind];
  return (
    <div className="pending-card">
      <div>
        <b>{what}: {action.name}</b>
        {action.reason && <p className="sub">{action.reason}</p>}
      </div>
      {!done && (
        <div className="actions">
          <button
            className="chip primary"
            disabled={a.pending}
            onClick={() => {
              if (!window.confirm(`${what} — "${action.name}"?`)) return;
              a.go(async () => {
                const r = await executePending(action);
                if (r.ok) setDone(true);
                return r;
              });
            }}
          >
            {a.pending ? 'מבצע…' : 'אשר ובצע'}
          </button>
          <button className="chip" disabled={a.pending} onClick={() => { setDone(true); a.clear(); }}>דחה</button>
        </div>
      )}
      {done && !a.result && <span className="sub">נדחה</span>}
      <Result result={a.result} />
    </div>
  );
}
