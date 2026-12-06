'use client';

import { useRef, useState } from 'react';
import { createCampaign, addAd } from '../manage-actions.js';
import { Result, useAction } from './Controls.js';
import AdFields from './AdFields.js';

const OBJECTIVES = [
  { v: 'OUTCOME_TRAFFIC', t: 'כניסות לאתר', d: 'Meta תביא כמה שיותר אנשים שילחצו ויגיעו לאתר.' },
  { v: 'OUTCOME_LEADS', t: 'לידים מהאתר', d: 'אופטימיזציה לאנשים שישאירו פרטים באתר. דורש פיקסל מותקן שמדווח אירוע Lead.' },
  { v: 'OUTCOME_AWARENESS', t: 'חשיפה', d: 'להגיע לכמה שיותר אנשים באזור, במחיר הכי נמוך.' },
];

export function NewCampaignForm({ disabled, maxBudget }) {
  const [objective, setObjective] = useState('OUTCOME_TRAFFIC');
  const [formKey, setFormKey] = useState(0);
  const a = useAction();

  return (
    <form
      key={formKey}
      className="new-form"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        if (!window.confirm(`ליצור את הקמפיין "${fd.get('name')}" בתקציב ₪${fd.get('budget')} ליום?\nהוא ייווצר במצב מושהה, ויתחיל לרוץ רק כשתפעיל אותו.`)) return;
        a.go(async () => {
          const r = await createCampaign(fd);
          if (r.ok) setFormKey((k) => k + 1);
          return r;
        });
      }}
    >
      <section className="panel form-step">
        <h2><span className="step-n">1</span>הקמפיין</h2>
        <div className="fields two">
          <label className="field">
            <span>שם הקמפיין</span>
            <input name="name" required maxLength={200} placeholder="למשל: חלונות אלומיניום, דצמבר" />
          </label>
          <label className="field">
            <span>תקציב יומי (₪)</span>
            <input name="budget" type="number" min="5" max={maxBudget} step="1" required inputMode="decimal" placeholder="100" />
          </label>
        </div>
        <fieldset className="choices">
          <legend>מטרה</legend>
          {OBJECTIVES.map((o) => (
            <label key={o.v} className={`choice ${objective === o.v ? 'on' : ''}`}>
              <input type="radio" name="objective" value={o.v} checked={objective === o.v} onChange={() => setObjective(o.v)} />
              <b>{o.t}</b>
              <small>{o.d}</small>
            </label>
          ))}
        </fieldset>
      </section>

      <section className="panel form-step">
        <h2><span className="step-n">2</span>הקהל</h2>
        <div className="fields three">
          <label className="field">
            <span>גיל מ־</span>
            <input name="age_min" type="number" min="18" max="65" defaultValue="25" />
          </label>
          <label className="field">
            <span>עד גיל</span>
            <input name="age_max" type="number" min="18" max="65" defaultValue="65" />
          </label>
          <label className="field">
            <span>מגדר</span>
            <select name="gender" defaultValue="all">
              <option value="all">כולם</option>
              <option value="1">גברים</option>
              <option value="2">נשים</option>
            </select>
          </label>
        </div>
        <p className="sub">מיקום: כל ישראל. מיקומי מודעות: אוטומטי (פייסבוק ואינסטגרם, לפי מה ש־Meta מחליטה שעובד).</p>
      </section>

      <section className="panel form-step">
        <h2><span className="step-n">3</span>המודעה</h2>
        <AdFields imageRequired />
      </section>

      <div className="submit-row">
        <button className="btn primary big" disabled={disabled || a.pending}>{a.pending ? 'יוצר את הקמפיין…' : 'צור קמפיין (מושהה)'}</button>
        <Result result={a.result} />
      </div>
    </form>
  );
}

export function AddAdForm({ adsetId, adsetName, disabled }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const a = useAction();
  if (!open) {
    return (
      <div className="add-wrap">
        <button className="chip add" disabled={disabled} onClick={() => { a.clear(); setOpen(true); }}>
          + מודעה חדשה לקבוצה
        </button>
        <Result result={a.result} />
      </div>
    );
  }
  return (
    <form
      ref={ref}
      className="ad-card editing"
      onSubmit={(e) => {
        e.preventDefault();
        if (!window.confirm(`ליצור מודעה חדשה ב"${adsetName}"? היא תתחיל לרוץ אחרי האישור של Meta, אם הקבוצה והקמפיין פעילים.`)) return;
        const fd = new FormData(e.currentTarget);
        a.go(async () => {
          const r = await addAd(fd);
          if (r.ok) setOpen(false);
          return r;
        });
      }}
    >
      <h4>מודעה חדשה ב"{adsetName}"</h4>
      <input type="hidden" name="adset_id" value={adsetId} />
      <label className="field">
        <span>שם המודעה (לשימוש פנימי)</span>
        <input name="ad_name" maxLength={200} placeholder="למשל: גרסה עם המלצה" />
      </label>
      <AdFields imageRequired />
      <div className="actions">
        <button className="btn primary" disabled={a.pending}>{a.pending ? 'יוצר…' : 'צור מודעה'}</button>
        <button type="button" className="btn ghost" onClick={() => setOpen(false)} disabled={a.pending}>ביטול</button>
      </div>
      <Result result={a.result} />
    </form>
  );
}
