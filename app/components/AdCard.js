'use client';

import { useState } from 'react';
import { editAd } from '../manage-actions.js';
import { EntityActions, Result, useAction } from './Controls.js';
import AdFields, { CTA_LABELS } from './AdFields.js';

const STATUS = { ACTIVE: ['פעילה', 'ok'], PAUSED: ['מושהית', ''], ADSET_PAUSED: ['הקבוצה מושהית', ''], CAMPAIGN_PAUSED: ['הקמפיין מושהה', ''], PENDING_REVIEW: ['בבדיקת Meta', 'warn'], IN_PROCESS: ['בעיבוד', 'warn'], DISAPPROVED: ['נדחתה', 'bad'], WITH_ISSUES: ['יש בעיה', 'bad'], PREAPPROVED: ['אושרה מראש', 'warn'], PENDING_BILLING_INFO: ['חסר אמצעי תשלום', 'bad'] };
const ils = (n) => (n === null || n === undefined ? '—' : `₪${Math.round(n).toLocaleString('he-IL')}`);

export default function AdCard({ ad, disabled }) {
  const [editing, setEditing] = useState(false);
  const a = useAction();
  const [label, tone] = STATUS[ad.effective] || [ad.effective, ''];

  if (editing) {
    return (
      <form
        className="ad-card editing"
        onSubmit={(e) => {
          e.preventDefault();
          if (!window.confirm('לעדכן את המודעה? היא תישלח לבדיקה מחדש של Meta.')) return;
          const fd = new FormData(e.currentTarget);
          a.go(async () => {
            const r = await editAd(fd);
            if (r.ok) setEditing(false);
            return r;
          });
        }}
      >
        <h4>עריכת "{ad.name}"</h4>
        <input type="hidden" name="ad_id" value={ad.id} />
        <AdFields initial={ad} />
        <div className="actions">
          <button className="btn primary" disabled={a.pending}>{a.pending ? 'שומר…' : 'שמור ושלח לבדיקה'}</button>
          <button type="button" className="btn ghost" onClick={() => setEditing(false)} disabled={a.pending}>ביטול</button>
        </div>
        <Result result={a.result} />
      </form>
    );
  }

  return (
    <article className="ad-card">
      <div className="ad-img">{ad.image ? <img src={ad.image} alt="" loading="lazy" /> : <span>אין תמונה</span>}</div>
      <div className="ad-body">
        <div className="ad-top">
          <b>{ad.name}</b>
          <span className={`pill ${tone}`}><span className="dot" />{label}</span>
        </div>
        {ad.body && <p className="ad-text">{ad.body}</p>}
        <p className="ad-meta">
          {ad.title && <span>{ad.title}</span>}
          {ad.cta && <span>כפתור: {CTA_LABELS[ad.cta] || ad.cta}</span>}
        </p>
        <div className="ad-stats">
          <span><small>הוצאה</small>{ils(ad.metrics.spend)}</span>
          <span><small>לידים</small>{ad.metrics.leads}</span>
          <span><small>עלות לליד</small>{ils(ad.metrics.cpl)}</span>
          <span><small>הקלקה</small>{ad.metrics.impressions ? `${ad.metrics.ctr.toFixed(2)}%` : '—'}</span>
        </div>
        <div className="ad-actions">
          {ad.editable ? (
            <button className="chip" disabled={disabled} onClick={() => { a.clear(); setEditing(true); }}>עריכת מודעה</button>
          ) : (
            <span className="sub">עריכה זמינה למודעות תמונה בלבד</span>
          )}
          <EntityActions id={ad.id} name={ad.name} status={ad.status} kindLabel="המודעה" disabled={disabled} />
        </div>
        <Result result={a.result} />
      </div>
    </article>
  );
}
