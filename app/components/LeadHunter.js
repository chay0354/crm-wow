'use client';

import { useEffect, useMemo, useState } from 'react';
import { huntAction, openerAction } from '../leads-actions.js';
import { Result, useAction } from './Controls.js';

const LEADS_KEY = 'noa.leads.v1';
const BUSINESS_KEY = 'noa.creative.business';
const SEGMENTS = ['חברות ניהול ואחזקת מבנים', 'בנייני משרדים', 'מגרשי פאדל ומועדוני ספורט', 'חנויות ומסעדות עם חלונות ראווה', 'קבלנים ויזמי נדל״ן'];
const STATUS = [
  ['new', 'חדש'],
  ['contacted', 'נוצר קשר'],
  ['won', 'מעוניין'],
  ['no', 'לא רלוונטי'],
];
const STATUS_LABEL = Object.fromEntries(STATUS);

const keyOf = (l) => `${l.name}|${l.phone}`.toLowerCase();
// Israeli mobile numbers only: WhatsApp needs a mobile line.
function waNumber(phone) {
  const d = String(phone || '').replace(/\D/g, '');
  if (/^05\d{8}$/.test(d)) return `972${d.slice(1)}`;
  if (/^9725\d{8}$/.test(d)) return d;
  return null;
}
const host = (u) => {
  try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u; }
};

function toCsv(rows) {
  const cols = [['name', 'שם'], ['category', 'תחום'], ['city', 'עיר'], ['address', 'כתובת'], ['phone', 'טלפון'], ['email', 'מייל'], ['website', 'אתר'], ['fit', 'התאמה'], ['why', 'למה מתאים'], ['status', 'סטטוס'], ['note', 'הערות'], ['source', 'מקור']];
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const lines = rows.map((r) => cols.map(([k]) => esc(k === 'status' ? STATUS_LABEL[r.status] : k === 'fit' ? (r.fit === 'hot' ? 'חם' : 'פושר') : r[k])).join(','));
  return '﻿' + [cols.map(([, h]) => esc(h)).join(','), ...lines].join('\n');
}

export default function LeadHunter({ aiReady }) {
  const [form, setForm] = useState({ business: '', segment: '', area: '', count: 10 });
  const [leads, setLeads] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [filter, setFilter] = useState('all');
  const hunt = useAction();

  useEffect(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem(LEADS_KEY) || '[]');
      if (Array.isArray(saved)) setLeads(saved);
      const business = window.localStorage.getItem(BUSINESS_KEY);
      if (business) setForm((f) => ({ ...f, business }));
    } catch {}
    setLoaded(true);
  }, []);
  useEffect(() => {
    if (!loaded) return;
    try { window.localStorage.setItem(LEADS_KEY, JSON.stringify(leads)); } catch {}
  }, [leads, loaded]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const update = (key, patch) => setLeads((list) => list.map((l) => (keyOf(l) === key ? { ...l, ...patch } : l)));
  const remove = (key) => setLeads((list) => list.filter((l) => keyOf(l) !== key));

  const counts = useMemo(() => {
    const c = { all: leads.length };
    for (const [s] of STATUS) c[s] = leads.filter((l) => l.status === s).length;
    return c;
  }, [leads]);
  const shown = filter === 'all' ? leads : leads.filter((l) => l.status === filter);

  const submit = (e) => {
    e.preventDefault();
    try { window.localStorage.setItem(BUSINESS_KEY, form.business); } catch {}
    hunt.go(async () => {
      const r = await huntAction({ ...form, exclude: leads.map((l) => l.name) });
      if (!r.ok) return r;
      const known = new Set(leads.map(keyOf));
      const fresh = r.leads.filter((l) => !known.has(keyOf(l))).map((l) => ({ ...l, status: 'new', note: '', foundAt: new Date().toISOString(), search: form.segment }));
      setLeads((list) => [...fresh, ...list]);
      setFilter('all');
      return { ok: true, message: fresh.length ? `נוספו ${fresh.length} לידים חדשים לרשימה.` : 'כל העסקים שנמצאו כבר ברשימה. נסה תחום או אזור אחר.' };
    });
  };

  const exportCsv = () => {
    const blob = new Blob([toCsv(shown)], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `wowindow-leads-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <div className="hunter">
      <form className="panel brief" onSubmit={submit}>
        <h2>חיפוש לידים</h2>
        <p className="sub brief-lead">הצייד מחפש ברשת עסקים שמתאימים לך ומביא רק פרטי קשר שהעסק עצמו מפרסם.</p>
        <div className="fields">
          <label className="field">
            <span>את מי לחפש</span>
            <input required value={form.segment} onChange={set('segment')} maxLength={600} placeholder="למשל: חברות ניהול בניינים עם מגדלי משרדים" />
          </label>
          <div className="seg-chips" aria-label="רעיונות">
            {SEGMENTS.map((s) => (
              <button key={s} type="button" className={`seg${form.segment === s ? ' on' : ''}`} onClick={() => setForm((f) => ({ ...f, segment: s }))}>{s}</button>
            ))}
          </div>
          <div className="fields two">
            <label className="field">
              <span>אזור</span>
              <input value={form.area} onChange={set('area')} maxLength={200} placeholder="למשל: גוש דן" />
            </label>
            <label className="field">
              <span>כמה</span>
              <select value={form.count} onChange={set('count')}>
                {[5, 10, 15, 20].map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </label>
          </div>
          <label className="field">
            <span>על העסק שלך (משותף עם סוכן הקריאייטיב)</span>
            <textarea rows={2} value={form.business} onChange={set('business')} maxLength={1500} placeholder="מה אתם עושים ולמי. הצייד בוחר לידים לפי זה." />
          </label>
        </div>
        <div className="submit-row">
          <button className="btn primary big" disabled={!aiReady || hunt.pending}>{hunt.pending ? 'מחפש ברשת… (עד 2 דקות)' : 'מצא לידים'}</button>
          <Result result={hunt.result} />
        </div>
        <p className="law">לפי חוק הספאם, הודעה שיווקית בוואטסאפ או במייל צריכה הסכמה מראש. לעסק מותר לשלוח פנייה ראשונה אחת שמבקשת הסכמה, ולכן ההודעות שהצייד מנסח שואלות אם מעניין אותם לשמוע.</p>
      </form>

      <section className="leads" aria-labelledby="leads-h">
        <div className="leads-bar">
          <h2 id="leads-h">הלידים שלך</h2>
          {leads.length > 0 && (
            <div className="leads-tools">
              <button type="button" className="chip" onClick={exportCsv}>הורדה כ־CSV</button>
              <button type="button" className="link" onClick={() => { if (window.confirm('למחוק את כל הלידים מהרשימה?')) setLeads([]); }}>ניקוי הרשימה</button>
            </div>
          )}
        </div>

        {leads.length > 0 && (
          <div className="filters" role="tablist" aria-label="סינון לפי סטטוס">
            {[['all', 'הכל'], ...STATUS].map(([k, t]) => (
              <button key={k} type="button" role="tab" aria-selected={filter === k} className={filter === k ? 'on' : ''} onClick={() => setFilter(k)}>
                {t}<span className="n">{counts[k]}</span>
              </button>
            ))}
          </div>
        )}

        {loaded && leads.length === 0 && (
          <div className="concepts-empty">
            <h2>עוד אין לידים</h2>
            <p>כותבים את מי לחפש ואיפה, ולוחצים "מצא לידים". כל ליד נשמר כאן עם סטטוס, הערות והודעת פנייה מוכנה. הרשימה נשמרת בדפדפן הזה.</p>
          </div>
        )}
        {leads.length > 0 && shown.length === 0 && <p className="empty">אין לידים בסטטוס הזה.</p>}

        <div className="lead-list">
          {shown.map((l) => (
            <LeadRow key={keyOf(l)} lead={l} business={form.business} aiReady={aiReady} onChange={(patch) => update(keyOf(l), patch)} onRemove={() => remove(keyOf(l))} />
          ))}
        </div>
      </section>
    </div>
  );
}

function LeadRow({ lead: l, business, aiReady, onChange, onRemove }) {
  const op = useAction();
  const [copied, setCopied] = useState('');
  const wa = waNumber(l.phone);
  const copy = async (text, what) => {
    try { await navigator.clipboard.writeText(text); setCopied(what); setTimeout(() => setCopied(''), 1600); } catch {}
  };
  const draft = () =>
    op.go(async () => {
      const r = await openerAction({ business, lead: l });
      if (!r.ok) return r;
      onChange({ opener: { message: r.message, call: r.call } });
      return null;
    });

  return (
    <article className={`lead-card${l.status === 'no' ? ' is-off' : ''}`}>
      <div className="lead-head">
        <div className="lead-name">
          <h3>{l.name}</h3>
          <p className="sub">{[l.category, l.city].filter(Boolean).join(', ')}</p>
        </div>
        <span className={`pill ${l.fit === 'hot' ? 'ok' : ''}`}><span className="dot" />{l.fit === 'hot' ? 'חם' : 'פושר'}</span>
      </div>
      {l.why && <p className="lead-why">{l.why}</p>}

      <div className="contact">
        {l.phone && <a href={`tel:${l.phone.replace(/[^\d+]/g, '')}`} className="chip primary" dir="ltr">{l.phone}</a>}
        {wa && l.opener?.message && <a className="chip" href={`https://wa.me/${wa}?text=${encodeURIComponent(l.opener.message)}`} target="_blank" rel="noreferrer">וואטסאפ עם ההודעה</a>}
        {l.email && <a className="chip" href={`mailto:${l.email}`} dir="ltr">{l.email}</a>}
        {l.website && <a className="chip" href={l.website} target="_blank" rel="noreferrer" dir="ltr">{host(l.website)}</a>}
      </div>
      {l.address && <p className="sub">{l.address}</p>}

      <div className="lead-work">
        <div className="status" role="group" aria-label="סטטוס">
          {STATUS.map(([k, t]) => (
            <button key={k} type="button" className={l.status === k ? 'on' : ''} aria-pressed={l.status === k} onClick={() => onChange({ status: k })}>{t}</button>
          ))}
        </div>
        <input className="note-in" value={l.note || ''} onChange={(e) => onChange({ note: e.target.value })} maxLength={300} placeholder="הערה: עם מי דיברת, מתי לחזור…" aria-label={`הערה על ${l.name}`} />
      </div>

      {l.opener ? (
        <div className="opener">
          <div>
            <span className="opener-label">הודעה ראשונה</span>
            <p>{l.opener.message}</p>
            <button type="button" className="link" onClick={() => copy(l.opener.message, 'msg')}>{copied === 'msg' ? 'הועתק' : 'העתקה'}</button>
          </div>
          <div>
            <span className="opener-label">פתיחה לשיחת טלפון</span>
            <p>{l.opener.call}</p>
            <button type="button" className="link" onClick={() => copy(l.opener.call, 'call')}>{copied === 'call' ? 'הועתק' : 'העתקה'}</button>
          </div>
        </div>
      ) : null}

      <div className="lead-foot">
        <button type="button" className="chip" disabled={!aiReady || op.pending} onClick={draft}>
          {op.pending ? 'מנסח…' : l.opener ? 'ניסוח אחר' : 'נסח פנייה'}
        </button>
        {l.source && <a className="link" href={l.source} target="_blank" rel="noreferrer">איפה נמצא</a>}
        <button type="button" className="link danger-link" onClick={() => { if (window.confirm(`להסיר את "${l.name}" מהרשימה?`)) onRemove(); }}>הסרה</button>
      </div>
      <Result result={op.result} />
    </article>
  );
}
