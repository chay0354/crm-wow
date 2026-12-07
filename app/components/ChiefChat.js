'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import { chiefAction, executePending } from '../agent-actions.js';
import { Result, useAction } from './Controls.js';

const HISTORY_KEY = 'noa.chief.v1';
const BUSINESS_KEY = 'noa.creative.business';
const AGENT = { ads: 'סוכן הפרסום', creative: 'סוכן הקריאייטיב', leads: 'צייד הלידים', team: 'הצוות' };
const SUGGESTIONS = [
  'איך הקמפיינים עובדים השבוע?',
  'אפשר כבר לעלות לאוויר? מה חסר?',
  'תכתוב 3 מודעות לניקוי חלונות בוילות',
  'תכין הצעת מחיר לבניין 10 קומות, 40 דירות, חלונות חוץ',
  'יש לי 3 לקוחות שלא שילמו — תנסח תזכורות',
  'יש קמפיין שכדאי להשהות או להגדיל לו תקציב?',
  'תמצא לי 5 חברות ניהול בניינים בגוש דן',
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

  const empty = messages.length === 0;
  return (
    <section className={`chief${empty ? ' is-empty' : ''}`} aria-labelledby="chief-h">
      <div className="chief-head">
        {empty ? (
          <>
            <h1 id="chief-h">מה צריך היום?</h1>
            <p>הסוכן הראשי מנהל את כל הצוות — 50 תפקידים, מאסטרטגיה ומכירות ועד גבייה ורכש — מעביר כל משימה לתפקיד המתאים ומחזיר תשובה אחת. מה ששולח, מוציא כסף או מתחייב מחכה לאישור שלך.</p>
          </>
        ) : (
          <>
            <h1 id="chief-h" className="chief-title">הסוכן הראשי</h1>
            <button type="button" className="link" onClick={() => { if (window.confirm('לנקות את השיחה?')) setMessages([]); }}>שיחה חדשה</button>
          </>
        )}
      </div>

      <form className="ask" onSubmit={(e) => { e.preventDefault(); send(input); }}>
        <textarea
          rows={empty ? 3 : 2}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(input); } }}
          placeholder={aiReady ? 'למשל: איזה קמפיין מביא לידים הכי זולים?' : 'הסוכן הראשי צריך מפתח OpenAI כדי לענות'}
          disabled={!aiReady}
          maxLength={4000}
          aria-label="הודעה לסוכן הראשי"
        />
        <div className="ask-bar">
          <span className="ask-hint">Enter לשליחה, Shift+Enter לשורה חדשה</span>
          <button className="btn primary" disabled={!aiReady || pending || !input.trim()}>{pending ? 'רגע…' : 'שלח'}</button>
        </div>
      </form>

      {empty && (
        <div className="suggest" aria-label="שאלות לדוגמה">
          <span className="suggest-label">אפשר להתחיל מכאן</span>
          {SUGGESTIONS.map((s) => (
            <button key={s} type="button" disabled={!aiReady || pending} onClick={() => send(s)}>{s}</button>
          ))}
        </div>
      )}

      {!empty && (
        <div className="chat" aria-live="polite">
          {messages.map((m, i) => (
            <div key={i} className={`msg ${m.role}`}>
              {m.role === 'assistant' && <span className="who">הסוכן הראשי</span>}
              {m.steps?.length > 0 && (
                <ul className="steps" aria-label="מה נעשה">
                  {m.steps.map((s, j) => (
                    <li key={j} className={s.ok ? '' : 'bad'}><b>{AGENT[s.agent] || s.agent}</b> {s.label}{s.ok ? '' : ' (נכשל)'}</li>
                  ))}
                </ul>
              )}
              <div className="bubble">{m.content}</div>
              {m.pending?.map((p, j) => <PendingCard key={j} action={p} />)}
            </div>
          ))}
          {pending && <div className="msg assistant"><span className="who">הסוכן הראשי</span><div className="bubble typing"><span className="dots" aria-hidden="true"><i /><i /><i /></span>עובד על זה</div></div>}
          {error && <div className="result err">{error}</div>}
          <div ref={end} />
        </div>
      )}
      {empty && error && <div className="result err">{error}</div>}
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
