'use client';

import { useState } from 'react';

export const CTA_LABELS = {
  LEARN_MORE: 'מידע נוסף',
  CONTACT_US: 'צור קשר',
  GET_QUOTE: 'קבלת הצעת מחיר',
  SIGN_UP: 'הרשמה',
  APPLY_NOW: 'הגשת בקשה',
  BOOK_NOW: 'הזמנה',
  SHOP_NOW: 'לקנייה',
  GET_OFFER: 'קבלת הצעה',
};

// The creative part of an ad, shared by "new campaign", "new ad" and "edit ad".
export default function AdFields({ initial = {}, imageRequired, pageNote }) {
  const [preview, setPreview] = useState(initial.image || null);
  const [message, setMessage] = useState(initial.body || '');
  const [headline, setHeadline] = useState(initial.title || '');
  const [cta, setCta] = useState(initial.cta || 'LEARN_MORE');

  return (
    <div className="ad-fields">
      <div className="fields">
        <label className="field">
          <span>טקסט ראשי</span>
          <textarea name="message" rows={4} required value={message} onChange={(e) => setMessage(e.target.value)} placeholder="מה הלקוח צריך לדעת? למשל: חלונות אלומיניום בהתאמה אישית, התקנה תוך 14 יום." />
        </label>
        <label className="field">
          <span>כותרת</span>
          <input name="headline" value={headline} onChange={(e) => setHeadline(e.target.value)} maxLength={255} placeholder="למשל: הצעת מחיר חינם תוך 24 שעות" />
        </label>
        <label className="field">
          <span>תיאור (לא חובה)</span>
          <input name="description" defaultValue={initial.description || ''} maxLength={255} />
        </label>
        <label className="field">
          <span>כתובת האתר שהמודעה מובילה אליה</span>
          <input name="link" type="url" required dir="ltr" defaultValue={initial.link || ''} placeholder="https://" />
        </label>
        <label className="field">
          <span>כפתור</span>
          <select name="cta" value={cta} onChange={(e) => setCta(e.target.value)}>
            {Object.entries(CTA_LABELS).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>{imageRequired ? 'תמונה (JPG/PNG, עד 4MB)' : 'תמונה חדשה (לא חובה — אחרת נשארת הנוכחית)'}</span>
          <input
            name="image"
            type="file"
            accept="image/jpeg,image/png"
            required={imageRequired}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) setPreview(URL.createObjectURL(f));
            }}
          />
        </label>
        {pageNote && <p className="sub">{pageNote}</p>}
      </div>

      <div className="ad-preview" aria-label="תצוגה מקדימה">
        <div className="pv-head">
          <span className="pv-logo" />
          <span>
            <b>Wowindow</b>
            <small>ממומן</small>
          </span>
        </div>
        <p className="pv-text">{message || 'הטקסט הראשי יופיע כאן'}</p>
        <div className="pv-img">{preview ? <img src={preview} alt="" /> : <span>התמונה תופיע כאן</span>}</div>
        <div className="pv-foot">
          <b>{headline || 'כותרת'}</b>
          <span className="pv-cta">{CTA_LABELS[cta]}</span>
        </div>
      </div>
    </div>
  );
}
