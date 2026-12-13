'use client';

import { useEffect, useRef, useState } from 'react';
import { usePending } from './Controls.js';
import { executePending } from '../agent-actions.js';
import { callAI } from '../../lib/ai-client.js';
import { Result, useAction } from './Controls.js';

// v2: the conversation was cleared on 13 Dec 2026; the old v1 history is deleted on load.
const HISTORY_KEY = 'noa.chief.v2';
const OLD_HISTORY_KEY = 'noa.chief.v1';
const BUSINESS_KEY = 'noa.creative.business';
const AGENT = { ads: 'מנהל הקמפיינים', creative: 'סוכן הקריאייטיב', team: 'הצוות' };
const SUGGESTIONS = [
  'תכין הצעת מחיר לבניין 10 קומות',
  'מי לא שילם?',
  'איך הקמפיינים השבוע?',
];
const KIND = { pause: 'להשהות', activate: 'להפעיל', set_budget: 'לשנות תקציב', archive: 'להעביר לארכיון' };

export default function ChiefChat({ aiReady, workspace = 'services' }) {
  const historyKey = HISTORY_KEY + '.' + workspace;
  const shop = workspace === 'shop';
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [error, setError] = useState(null);
  const [pending, start] = usePending();
  const end = useRef(null);

  useEffect(() => {
    try {
      window.localStorage.removeItem(OLD_HISTORY_KEY + '.' + workspace);
      const saved = JSON.parse(window.localStorage.getItem(historyKey) || '[]');
      // Approval buttons are only valid in the session that produced them, so they aren't restored.
      if (Array.isArray(saved)) setMessages(saved.slice(-40).map(({ pending, ...m }) => m));
    } catch {}
  }, []);
  useEffect(() => {
    try { window.localStorage.setItem(historyKey, JSON.stringify(messages.slice(-40))); } catch {}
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
    try { business = window.localStorage.getItem(BUSINESS_KEY + '.' + workspace) || ''; } catch {}
    start(async () => {
      const r = await callAI('chief', next.map(({ role, content }) => ({ role, content })), { business: (shop ? 'חנות מוצרי ניקיון בלבד, אתר https://wow-store-front.vercel.app. התמקד במוצרים, הזמנות ומכירות. ' : 'חברת שירותי ניקיון בלבד, אתר https://wowindow.vercel.app. התמקד בשירותים ולידים. ') + business });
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
          </>
        ) : (
          <>
            <h1 id="chief-h" className="chief-title">סוכן העל</h1>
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
          placeholder={aiReady ? 'מה צריך?' : 'חסר מפתח OpenAI'}
          disabled={!aiReady}
          maxLength={4000}
          aria-label="הודעה לסוכן העל"
        />
        <div className="ask-bar">
          <button className="btn primary" disabled={!aiReady || pending || !input.trim()}>{pending ? 'רגע…' : 'שלח'}</button>
        </div>
      </form>

      {empty && (
        <div className="suggest" aria-label="שאלות לדוגמה">
          {(shop ? ['מה מצב המלאי?', 'מה כדאי לקדם בחנות?', 'מה מצב ההזמנות?'] : SUGGESTIONS).map((s) => (
            <button key={s} type="button" disabled={!aiReady || pending} onClick={() => send(s)}>{s}</button>
          ))}
        </div>
      )}

      {!empty && (
        <div className="chat" aria-live="polite">
          {messages.map((m, i) => (
            <div key={i} className={`msg ${m.role}`}>
              {m.role === 'assistant' && <span className="who">סוכן העל</span>}
              {m.steps?.length > 0 && (
                <ul className="steps" aria-label="מה נעשה">
                  {m.steps.map((s, j) => (
                    <li key={j} className={s.ok ? '' : 'bad'}><b>{AGENT[s.agent] || s.agent}</b> {s.label}{s.ok ? '' : ' (נכשל)'}</li>
                  ))}
                </ul>
              )}
              <div className="bubble">{m.role === 'assistant' ? <Rich text={m.content} /> : m.content}</div>
              {m.pending?.map((p, j) => <PendingCard key={j} action={p} />)}
            </div>
          ))}
          {pending && <div className="msg assistant"><span className="who">סוכן העל</span><div className="bubble typing"><span className="dots" aria-hidden="true"><i /><i /><i /></span>עובד על זה</div></div>}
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

// Shows the model's light markdown as formatting: **bold**, ### headings as bold lines,
// and "- " / "* " bullets as "•". Built from React elements, never raw HTML.
function Rich({ text }) {
  const lines = String(text || '').split('\n');
  return lines.map((line, i) => {
    let l = line;
    let heading = false;
    const h = l.match(/^\s{0,3}#{1,6}\s+(.*)$/);
    if (h) { l = h[1]; heading = true; }
    l = l.replace(/^(\s*)[-*]\s+/, '$1• ');
    const parts = l.split(/(\*\*[^*]+\*\*)/g).filter(Boolean).map((part, j) =>
      /^\*\*[^*]+\*\*$/.test(part) ? <strong key={j}>{part.slice(2, -2)}</strong> : part.replace(/\*\*/g, '')
    );
    return (
      <span key={i}>
        {heading ? <strong>{parts}</strong> : parts}
        {i < lines.length - 1 ? '\n' : null}
      </span>
    );
  });
}
