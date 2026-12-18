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
const AGENT = { store: 'סוכן ניהול החנות', ads: 'מנהל הקמפיינים', creative: 'סוכן הקריאייטיב', team: 'הצוות' };
const SUGGESTIONS = [
  'קלוט ליד והכן לו הצעת מחיר',
  'הכן מודעה ותמונה לשירות ניקוי חלונות',
  'נתח את הקמפיינים והצע פעולות',
];
const KIND = { pause: 'להשהות', activate: 'להפעיל', set_budget: 'לשנות תקציב', archive: 'להעביר לארכיון', store_product: 'עדכון מוצר ומלאי', store_order: 'עדכון הזמנה', store_coupon: 'עדכון קופון', store_commissions: 'סימון עמלות כשולמו', create_campaign:'יצירת קמפיין מושהה' };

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
    try { window.localStorage.setItem(historyKey, JSON.stringify(messages.slice(-40).map(({pending, artifacts, ...m}) => ({...m, artifacts:artifacts?.map(({image,...a}) => a)})))); } catch {}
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
      const r = await callAI('chief', next.slice(-20).map(({ role, content, artifacts, actionResults }) => ({ role, content: [content, ...(artifacts || []).map(a => a.agent + ': ' + a.text.slice(0,2500)), ...(actionResults || [])].filter(Boolean).join('\n') })), { workspace, business: (shop ? 'חנות מוצרי ניקיון בלבד, אתר https://wow-store-front.vercel.app. התמקד במוצרים, הזמנות ומכירות. ' : 'חברת שירותי ניקיון בלבד, אתר https://wowindow.vercel.app. התמקד בשירותים ולידים. ') + business });
      if (!r.ok) {
        setError(r.message);
        return;
      }
      setMessages((m) => [...m, { role: 'assistant', content: r.reply, steps: r.steps, pending: r.pending, artifacts:r.artifacts }]);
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
            <button type="button" className="link" disabled={pending} onClick={() => { if (window.confirm('לנקות את השיחה?')) setMessages([]); }}>שיחה חדשה</button>
          </>
        )}
      </div>

      <form className="ask" onSubmit={(e) => { e.preventDefault(); send(input); }}>
        <textarea
          rows={empty ? 3 : 2}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(input); } }}
          placeholder={aiReady ? 'תן משימה לסוכן העל…' : 'חסר מפתח OpenAI'}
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
          {(shop ? ['בדוק מלאי והצע עדכונים', 'הכן מודעה ותמונה לחנות', 'בדוק הזמנות שמחכות לטיפול'] : SUGGESTIONS).map((s) => (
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
                    <li key={j} className={s.ok ? '' : 'bad'}><b>{s.name || AGENT[s.agent] || s.agent}</b> {s.label}{s.ok ? '' : ' (נכשל)'}</li>
                  ))}
                </ul>
              )}
              <div className="bubble">{m.role === 'assistant' ? <Rich text={m.content} /> : m.content}</div>
              {m.artifacts?.map(a => <ArtifactCard key={a.run_id} artifact={a} workspace={workspace} />)}
              {m.pending?.map((p, j) => <PendingCard key={j} action={p} image={m.artifacts?.find(a=>a.run_id===p.id)?.image}
                onResult={message=>setMessages(list=>list.map((item,k)=>k===i?{...item, actionResults:[...(item.actionResults||[]), message]}:item))}/>)}
              {!m.pending?.length && m.actionResults?.map((r,j)=><p className="sub" key={j}>{r}</p>)}
            </div>
          ))}
          {pending && <div className="msg assistant"><span className="who">סוכן העל</span><div className="bubble typing"><span className="dots" aria-hidden="true"><i /><i /><i /></span>מפעיל את הסוכנים ועובד על המשימה</div></div>}
          {error && <div className="result err">{error}</div>}
          <div ref={end} />
        </div>
      )}
      {empty && error && <div className="result err">{error}</div>}
    </section>
  );
}

function PendingCard({ action, image, onResult }) {
  const a = useAction();
  const [done, setDone] = useState(false);
  const what = action.kind === 'set_budget' ? `${KIND.set_budget} ל־₪${action.amount} ליום` : KIND[action.kind];
  return (
    <div className="pending-card">
      <div>
        <b>{what}: {action.name}</b>
        {action.description && <p>{action.description}</p>}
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
                const r = await executePending(action.approval, action.kind === 'create_campaign' ? image : undefined);
                if (r.ok) { setDone(true); onResult?.('בוצע: ' + what + ' — ' + action.name + '. ' + r.message); }
                return r;
              });
            }}
          >
            {a.pending ? 'מבצע…' : 'אשר ובצע'}
          </button>
          <button className="chip" disabled={a.pending} onClick={() => { setDone(true); a.clear(); onResult?.('נדחה: ' + what + ' — ' + action.name); }}>דחה</button>
        </div>
      )}
      {done && !a.result && <span className="sub">נדחה</span>}
      <Result result={a.result} />
    </div>
  );
}

function ArtifactCard({ artifact: a, workspace }) {
  const [copied,setCopied] = useState(false);
  const openStudio = () => {
    if (!a.concept) return;
    try {
      const link = workspace === 'shop' ? 'https://wow-store-front.vercel.app' : 'https://wowindow.vercel.app';
      window.sessionStorage.setItem('noa.creative.draft.'+workspace,JSON.stringify([{...a.concept,image:a.image,key:String(Date.now()),link}]));
      window.location.href='/creative?workspace='+workspace;
    } catch { window.alert('לא ניתן לשמור את הטיוטה. אפשר להעתיק את התוצר.'); }
  };
  return (
    <details className="pending-card chief-artifact" style={{display:'block'}} open={Boolean(a.concept || a.image)}>
      <summary><b>תוצר: {a.agent}</b></summary>
      <div style={{whiteSpace:'pre-wrap',marginBlock:'12px',overflowWrap:'anywhere'}}>{a.text}</div>
      {a.image && <img src={a.image} alt="תמונה שנוצרה על ידי סוכן הקריאייטיב" style={{maxWidth:'100%',maxHeight:420,borderRadius:10,display:'block'}}/>}
      <div className="actions" style={{marginTop:12,flexWrap:'wrap'}}>
        <button className="chip" type="button" onClick={async()=>{try{await navigator.clipboard.writeText(a.text);setCopied(true);}catch{window.alert('לא ניתן להעתיק אוטומטית.');}}}>{copied?'הועתק':'העתק תוצר'}</button>
        {a.image && <a className="chip" href={a.image} download="wowindow-creative.jpg">הורד תמונה</a>}
        {a.concept ? <button className="chip primary" type="button" onClick={openStudio}>פתח טיוטה בקריאייטיב</button> : <a className="chip" href={a.screen+'?workspace='+workspace}>מסך הסוכן</a>}
      </div>
    </details>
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
