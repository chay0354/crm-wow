'use client';

import { useRef, useState } from 'react';
import { generateImage } from '../creative-actions.js';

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
  const [mode, setMode] = useState('ai');
  const [prompt, setPrompt] = useState('');
  const [gen, setGen] = useState({ pending: false, error: '' });
  const [aiImage, setAiImage] = useState('');
  const fileRef = useRef(null);

  // Generate with AI; the result is sent with the form as image_data.
  const makeImage = async () => {
    const p = prompt.trim() || [headline, message].filter(Boolean).join('. ');
    if (!p) { setGen({ pending: false, error: 'תאר מה צריך להיות בתמונה.' }); return; }
    setGen({ pending: true, error: '' });
    try {
      const r = await generateImage(`Professional advertising photo for a window-cleaning business. ${p}`);
      if (!r.ok) { setGen({ pending: false, error: r.message || 'יצירת התמונה נכשלה.' }); return; }
      if (fileRef.current) fileRef.current.value = '';
      setAiImage(r.image);
      setPreview(r.image);
      setGen({ pending: false, error: '' });
    } catch {
      setGen({ pending: false, error: 'יצירת התמונה נכשלה. נסה שוב.' });
    }
  };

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
        <div className="field">
          <span>{imageRequired ? 'תמונה' : 'תמונה חדשה (לא חובה)'}</span>
          <div className="mode-tabs small" role="tablist">
            <button type="button" role="tab" aria-selected={mode === 'ai'} className={mode === 'ai' ? 'on' : ''} onClick={() => setMode('ai')}>צור עם AI</button>
            <button type="button" role="tab" aria-selected={mode === 'upload'} className={mode === 'upload' ? 'on' : ''} onClick={() => setMode('upload')}>העלאה</button>
          </div>
          {mode === 'ai' && (
            <div className="ai-image">
              <textarea rows={2} value={prompt} onChange={(e) => setPrompt(e.target.value)} maxLength={1500} placeholder="מה בתמונה? (ריק = לפי הטקסט של המודעה)" />
              <button type="button" className="chip primary" disabled={gen.pending} onClick={makeImage}>
                {gen.pending ? 'יוצר… (עד דקה)' : preview ? 'תמונה אחרת' : 'צור תמונה'}
              </button>
              {gen.error && <p className="err">{gen.error}</p>}
            </div>
          )}
          <input
            ref={fileRef}
            name="image"
            type="file"
            accept="image/jpeg,image/png"
            required={imageRequired && mode === 'upload' && !aiImage}
            hidden={mode === 'ai'}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) { setAiImage(''); setPreview(URL.createObjectURL(f)); }
            }}
          />
          <input type="hidden" name="image_data" value={aiImage} />
          {imageRequired && mode === 'ai' && !aiImage && (
            <input className="visually-hidden" tabIndex={-1} aria-hidden="true" required value="" onChange={() => {}} onInvalid={(e) => e.target.setCustomValidity('צור תמונה לפני שממשיכים.')} />
          )}
        </div>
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
