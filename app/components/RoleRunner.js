'use client';

import { useEffect, useState, useTransition } from 'react';
import { runRoleAction } from '../team-actions.js';
import RoleOutput, { BUSINESS_KEY, HANDOFF_KEY } from './RoleOutput.js';

const historyKey = (id) => `noa.team.${id}`;

export default function RoleRunner({ role, aiReady }) {
  const [task, setTask] = useState('');
  const [fields, setFields] = useState({});
  const [carry, setCarry] = useState(null);
  const [history, setHistory] = useState([]);
  const [shown, setShown] = useState(0);
  const [error, setError] = useState(null);
  const [pending, start] = useTransition();

  useEffect(() => {
    try {
      const h = JSON.parse(window.localStorage.getItem(historyKey(role.id)) || '[]');
      if (Array.isArray(h)) setHistory(h);
      const ho = JSON.parse(window.localStorage.getItem(HANDOFF_KEY) || 'null');
      // A handoff is picked up once, by the role it was meant for, within an hour.
      if (ho && ho.to === role.id && Date.now() - ho.at < 3600_000) setCarry(ho);
      if (ho && ho.to === role.id) window.localStorage.removeItem(HANDOFF_KEY);
    } catch {}
  }, [role.id]);

  const run = () => {
    setError(null);
    let business = '';
    try { business = window.localStorage.getItem(BUSINESS_KEY) || ''; } catch {}
    const previous = carry ? [{ role: carry.from, text: carry.text }] : [];
    start(async () => {
      const r = await runRoleAction(role.id, { task, fields, business, previous });
      if (!r.ok) return setError(r.message);
      const entry = { at: Date.now(), task: task.slice(0, 200), output: r.output };
      const next = [entry, ...history].slice(0, 6);
      setHistory(next);
      setShown(0);
      try { window.localStorage.setItem(historyKey(role.id), JSON.stringify(next)); } catch {}
    });
  };

  const current = history[shown];
  return (
    <div className="runner">
      <form className="panel brief" onSubmit={(e) => { e.preventDefault(); run(); }}>
        <h2>מה צריך</h2>
        {carry && (
          <div className="carry">
            <span>ממשיך מהפלט של <b>{carry.from}</b></span>
            <button type="button" className="link" onClick={() => setCarry(null)}>הסר</button>
          </div>
        )}
        <div className="fields">
          <label className="field">
            {role.ask}
            <textarea rows={role.type === 'long' ? 9 : 4} value={task} onChange={(e) => setTask(e.target.value)} placeholder={role.ph} maxLength={8000} />
          </label>
          {(role.fields || []).map((f) => (
            <label key={f.key} className="field">
              {f.label}
              {f.type === 'select' ? (
                <select value={fields[f.key] || ''} onChange={(e) => setFields({ ...fields, [f.key]: e.target.value })}>
                  <option value="">בחר…</option>
                  {f.options.map((o) => <option key={o} value={o}>{o}</option>)}
                </select>
              ) : (
                <input value={fields[f.key] || ''} onChange={(e) => setFields({ ...fields, [f.key]: e.target.value })} placeholder={f.ph} maxLength={1500} />
              )}
            </label>
          ))}
        </div>
        <div className="submit-row">
          <button className="btn primary" disabled={!aiReady || pending}>
            {pending ? (role.mode === 'web' ? 'מחפש ברשת וכותב… (עד 2 דקות)' : 'עובד על זה…') : `הפעל את ${role.name}`}
          </button>
          {error && <div className="result err">{error}</div>}
        </div>
        <p className="law">הסוכן רשאי לבד: {role.may}. חוזר אליך לאישור: {role.approve}. שום דבר לא נשלח, מתפרסם או משלם מכאן.</p>
      </form>

      <div className="concepts">
        {history.length > 1 && (
          <div className="filters" role="tablist" aria-label="הפעלות קודמות">
            {history.map((h, i) => (
              <button key={h.at} type="button" className={i === shown ? 'on' : ''} onClick={() => setShown(i)}>
                {i === 0 ? 'אחרון' : new Date(h.at).toLocaleString('he-IL', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' })}
              </button>
            ))}
          </div>
        )}
        {pending && !current && <div className="concepts-empty"><h2>עובד על זה</h2><p>{role.mode === 'web' ? 'מחפש מידע ברשת ואז מסכם. זה לוקח עד שתי דקות.' : 'בדרך כלל פחות מדקה.'}</p></div>}
        {current ? (
          <div className="panel"><RoleOutput output={current.output} /></div>
        ) : !pending && (
          <div className="concepts-empty">
            <h2>{role.name}</h2>
            <p>{role.does}</p>
          </div>
        )}
      </div>
    </div>
  );
}
