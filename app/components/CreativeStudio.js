'use client';

import { useEffect, useRef, useState } from 'react';
import { callAI } from '../../lib/ai-client.js';
import { addAd, createCampaign } from '../manage-actions.js';
import { Result, useAction } from './Controls.js';
import { CTA_LABELS } from './AdFields.js';
import { DEFAULT_BUSINESS } from '../../lib/roles.js';

const TONES = [
  ['pro', 'מקצועי ואמין'],
  ['warm', 'חם ואישי'],
  ['direct', 'ישיר ומכירתי'],
  ['premium', 'יוקרתי ומוקפד'],
];
const OBJECTIVES = [
  ['OUTCOME_TRAFFIC', 'כניסות לאתר'],
  ['OUTCOME_LEADS', 'לידים מהאתר'],
  ['OUTCOME_AWARENESS', 'חשיפה'],
];
const BUSINESS_KEY = 'noa.creative.business';
const DRAFT_KEY = 'noa.creative.draft';

function dataUrlToFile(url) {
  const [head, b64] = url.split(',');
  const type = (head.match(/data:(.*?);/) || [])[1] || 'image/jpeg';
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new File([bytes], type === 'image/png' ? 'ad.png' : 'ad.jpg', { type });
}

export default function CreativeStudio({ adsets, aiReady, canPublish, maxBudget }) {
  const [brief, setBrief] = useState({ business: '', offer: '', audience: '', tone: 'pro', objective: 'OUTCOME_TRAFFIC', count: 3, link: '' });
  const [concepts, setConcepts] = useState([]);
  const a = useAction();

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(BUSINESS_KEY);
      setBrief((b) => ({ ...b, business: saved || DEFAULT_BUSINESS, link: b.link || 'https://wowindow.com' }));
    } catch {}
  }, []);

  // Keep the ads and their images if the page reloads (phones reload tabs left in the background).
  const restored = useRef(false);
  useEffect(() => {
    try {
      const saved = JSON.parse(window.sessionStorage.getItem(DRAFT_KEY) || 'null');
      if (Array.isArray(saved) && saved.length) setConcepts(saved);
    } catch {}
    restored.current = true;
  }, []);
  useEffect(() => {
    if (!restored.current) return;
    try { window.sessionStorage.setItem(DRAFT_KEY, JSON.stringify(concepts)); } catch {}
  }, [concepts]);

  const set = (k) => (e) => setBrief((b) => ({ ...b, [k]: e.target.value }));

  const [mode, setMode] = useState('ads');

  return (
    <>
    <div className="mode-tabs" role="tablist">
      <button type="button" role="tab" aria-selected={mode === 'ads'} className={mode === 'ads' ? 'on' : ''} onClick={() => setMode('ads')}>מודעות</button>
      <button type="button" role="tab" aria-selected={mode === 'images'} className={mode === 'images' ? 'on' : ''} onClick={() => setMode('images')}>תמונות</button>
    </div>
    {mode === 'images' ? <ImageMaker aiReady={aiReady} business={brief.business} /> : (
    <div className="creative">
      <form
        className="panel brief"
        onSubmit={(e) => {
          e.preventDefault();
          try { window.localStorage.setItem(BUSINESS_KEY, brief.business); } catch {}
          a.go(async () => {
            const r = await callAI('concepts', brief);
            if (r.ok) {
              setConcepts(r.concepts.map((c, i) => ({ ...c, key: `${Date.now()}-${i}`, link: brief.link })));
              return { ok: true, message: `נוצרו ${r.concepts.length} מודעות. התמונות נוצרות עכשיו.` };
            }
            return r;
          });
        }}
      >
        <h2>בריף</h2>
        <div className="fields">
          <label className="field">
            <span>על העסק (נשמר בדפדפן לפעם הבאה)</span>
            <textarea rows={2} value={brief.business} onChange={set('business')} maxLength={1500} placeholder="למשל: Wowindow, ניקוי חלונות במים מטוהרים לבתים, משרדים ובניינים." />
          </label>
          <label className="field">
            <span>מה מפרסמים עכשיו</span>
            <textarea rows={3} required value={brief.offer} onChange={set('offer')} maxLength={1500} placeholder="שירות או מבצע. פרטים אמיתיים שכדאי להזכיר: מחיר, אזור, זמינות, הנחה." />
          </label>
          <label className="field">
            <span>קהל (לא חובה)</span>
            <input value={brief.audience} onChange={set('audience')} maxLength={600} placeholder="למשל: בעלי בתים ומשרדים במרכז" />
          </label>
          <div className="fields three">
            <label className="field">
              <span>טון</span>
              <select value={brief.tone} onChange={set('tone')}>
                {TONES.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
              </select>
            </label>
            <label className="field">
              <span>מטרה</span>
              <select value={brief.objective} onChange={set('objective')}>
                {OBJECTIVES.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
              </select>
            </label>
            <label className="field">
              <span>כמה מודעות</span>
              <select value={brief.count} onChange={set('count')}>
                {[1, 2, 3, 4].map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </label>
          </div>
          <label className="field">
            <span>כתובת האתר שהמודעות יובילו אליה</span>
            <input type="url" dir="ltr" value={brief.link} onChange={set('link')} placeholder="https://" />
          </label>
        </div>
        <div className="submit-row">
          <button className="btn primary big" disabled={!aiReady || a.pending}>{a.pending ? 'הסוכן כותב…' : 'צור מודעות ותמונות'}</button>
          <Result result={a.result} />
        </div>
      </form>

      <div className="concepts">
        {concepts.length === 0 && (
          <div className="concepts-empty">
            <h2>המודעות יופיעו כאן</h2>
          </div>
        )}
      {concepts.map((c, i) => (
        <ConceptCard
          key={c.key}
          index={i}
          concept={c}
          brief={brief}
          adsets={adsets}
          aiReady={aiReady}
          canPublish={canPublish}
          maxBudget={maxBudget}
          onChange={(patch) => setConcepts((list) => list.map((x) => (x.key === c.key ? { ...x, ...patch } : x)))}
          onRemove={() => setConcepts((list) => list.filter((x) => x.key !== c.key))}
        />
      ))}
      </div>
    </div>
    )}
    </>
  );
}

const STYLE_OPTIONS = [
  ['photo', 'צילום'],
  ['ad', 'צילום פרסומי'],
  ['lifestyle', 'אנשים ובית'],
  ['illustration', 'איור'],
  ['render', 'הדמיה תלת-ממדית'],
];
const FORMAT_OPTIONS = [
  ['square', 'ריבוע'],
  ['portrait', 'סטורי'],
  ['landscape', 'לרוחב'],
];

function ImageMaker({ aiReady, business }) {
  const [req, setReq] = useState({ description: '', style: 'photo', format: 'square' });
  const [images, setImages] = useState([]);
  const a = useAction();
  const set = (k) => (e) => setReq((r) => ({ ...r, [k]: e.target.value }));

  const run = () => a.go(async () => {
    const r = await callAI('freeImage', { ...req, business });
    if (!r.ok) return r;
    setImages((list) => [{ key: Date.now(), src: r.image, ...req }, ...list]);
    return { ok: true, message: 'מוכן.' };
  });

  return (
    <div className="creative">
      <form className="panel brief" onSubmit={(e) => { e.preventDefault(); run(); }}>
        <h2>תמונה חדשה</h2>
        <div className="fields">
          <label className="field">
            <span>מה בתמונה</span>
            <textarea rows={4} required value={req.description} onChange={set('description')} maxLength={1500} placeholder="למשל: חלון ויטרינה מבריק אחרי ניקוי, אור בוקר, רחוב תל-אביבי ברקע" />
          </label>
          <div className="fields two">
            <label className="field">
              <span>סגנון</span>
              <select value={req.style} onChange={set('style')}>
                {STYLE_OPTIONS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
              </select>
            </label>
            <label className="field">
              <span>פורמט</span>
              <select value={req.format} onChange={set('format')}>
                {FORMAT_OPTIONS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
              </select>
            </label>
          </div>
        </div>
        <div className="submit-row">
          <button className="btn primary big" disabled={!aiReady || a.pending}>{a.pending ? 'יוצר… (עד דקה)' : 'צור תמונה'}</button>
          <Result result={a.result} />
        </div>
      </form>

      <div className="gallery">
        {images.length === 0 && !a.pending && (
          <div className="concepts-empty"><h2>התמונות יופיעו כאן</h2></div>
        )}
        {a.pending && <div className={`gallery-item loading f-${req.format}`} aria-label="יוצר תמונה" />}
        {images.map((im, i) => (
          <figure key={im.key} className="gallery-item">
            <img src={im.src} alt={im.description} className={`f-${im.format}`} />
            <figcaption>
              <span>{im.description}</span>
              <span className="img-actions">
                <a className="chip" href={im.src} download={`wowindow-image-${images.length - i}.jpg`}>הורדה</a>
                <button type="button" className="chip danger" onClick={() => setImages((l) => l.filter((x) => x.key !== im.key))}>מחק</button>
              </span>
            </figcaption>
          </figure>
        ))}
      </div>
    </div>
  );
}

function ConceptCard({ index, concept: c, brief, adsets, aiReady, canPublish, maxBudget, onChange, onRemove }) {
  const img = useAction();
  const pub = useAction();
  const [target, setTarget] = useState(adsets[0]?.id || 'new');
  const [camp, setCamp] = useState({ name: '', budget: '', objective: brief.objective });
  const field = (k) => (e) => onChange({ [k]: e.target.value });

  const makeImg = () =>
    img.go(async () => {
      const r = await callAI('image', c.imagePrompt);
      if (r.ok) {
        onChange({ image: r.image });
        return null;
      }
      return r;
    });

  // Every ad gets its image right away; "תמונה אחרת" makes a new one.
  const started = useRef(false);
  useEffect(() => {
    if (started.current || c.image || !aiReady || !c.imagePrompt) return;
    started.current = true;
    makeImg();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const publish = (e) => {
    e.preventDefault();
    if (!c.image) return window.alert('התמונה עוד לא מוכנה. לחץ "צור תמונה".');
    const fd = new FormData();
    fd.set('message', c.message);
    fd.set('headline', c.headline);
    fd.set('description', c.description);
    fd.set('cta', c.cta);
    fd.set('link', c.link || '');
    fd.set('image', dataUrlToFile(c.image));
    if (target === 'new') {
      if (!window.confirm(`ליצור קמפיין חדש "${camp.name}" בתקציב ₪${camp.budget} ליום עם המודעה הזו?\nהוא ייווצר מושהה ולא יוציא כסף עד שתפעיל אותו.`)) return;
      fd.set('name', camp.name);
      fd.set('budget', camp.budget);
      fd.set('objective', camp.objective);
      fd.set('age_min', '25');
      fd.set('age_max', '65');
      fd.set('gender', 'all');
      pub.go(() => createCampaign(fd));
    } else {
      const set = adsets.find((s) => s.id === target);
      if (!window.confirm(`להוסיף את המודעה לקבוצה "${set?.label}"? היא תישלח לבדיקה של Meta ותרוץ אם הקבוצה והקמפיין פעילים.`)) return;
      fd.set('adset_id', target);
      fd.set('ad_name', `קריאייטיב · ${c.angle || `מודעה ${index + 1}`}`);
      pub.go(() => addAd(fd));
    }
  };

  return (
    <section className="panel concept">
      <div className="concept-head">
        <h2>
          <span className="concept-n">{index + 1}</span>
          {c.angle || `מודעה ${index + 1}`}
        </h2>
        <button type="button" className="link" onClick={onRemove}>הסר</button>
      </div>
      <div className="ad-fields">
        <div className="fields">
          <label className="field">
            <span>טקסט ראשי</span>
            <textarea rows={5} value={c.message} onChange={field('message')} />
          </label>
          <div className="fields two">
            <label className="field">
              <span>כותרת</span>
              <input value={c.headline} onChange={field('headline')} maxLength={255} />
            </label>
            <label className="field">
              <span>כפתור</span>
              <select value={c.cta} onChange={field('cta')}>
                {Object.entries(CTA_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </label>
          </div>
          <label className="field">
            <span>תיאור (לא חובה)</span>
            <input value={c.description} onChange={field('description')} maxLength={255} />
          </label>

          <div className="img-tools">
            <button type="button" className="chip primary" disabled={!aiReady || img.pending} onClick={makeImg}>
              {img.pending ? 'יוצר תמונה… (עד דקה)' : c.image ? 'תמונה אחרת' : 'צור תמונה'}
            </button>
            {c.image && <a className="chip" href={c.image} download={`wowindow-ad-${index + 1}.jpg`}>הורדה</a>}
          </div>
          <details>
            <summary>התיאור שממנו נוצרת התמונה (אפשר לערוך)</summary>
            <textarea className="prompt" rows={4} dir="ltr" value={c.imagePrompt} onChange={field('imagePrompt')} />
          </details>
          <Result result={img.result} />
        </div>

        <div className="ad-preview" aria-label="תצוגה מקדימה">
          <div className="pv-head">
            <span className="pv-logo" />
            <span><b>Wowindow</b><small>ממומן</small></span>
          </div>
          <p className="pv-text">{c.message}</p>
          <div className="pv-img">{c.image ? <img src={c.image} alt="" /> : <span>{img.pending ? 'יוצר…' : 'התמונה תופיע כאן'}</span>}</div>
          <div className="pv-foot">
            <b>{c.headline || 'כותרת'}</b>
            <span className="pv-cta">{CTA_LABELS[c.cta]}</span>
          </div>
        </div>
      </div>

      <form className="publish" onSubmit={publish}>
        <h3>העלאה לפרסום</h3>
        <div className="fields two">
          <label className="field">
            <span>כתובת האתר</span>
            <input type="url" required dir="ltr" value={c.link || ''} onChange={field('link')} placeholder="https://" />
          </label>
          <label className="field">
            <span>לאן</span>
            <select value={target} onChange={(e) => setTarget(e.target.value)}>
              <option value="new">קמפיין חדש (נוצר מושהה)</option>
              {adsets.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
            </select>
          </label>
        </div>
        {target === 'new' && (
          <div className="fields three">
            <label className="field">
              <span>שם הקמפיין</span>
              <input required maxLength={200} value={camp.name} onChange={(e) => setCamp({ ...camp, name: e.target.value })} />
            </label>
            <label className="field">
              <span>תקציב יומי (₪)</span>
              <input required type="number" min="5" max={maxBudget} step="1" inputMode="decimal" value={camp.budget} onChange={(e) => setCamp({ ...camp, budget: e.target.value })} />
            </label>
            <label className="field">
              <span>מטרה</span>
              <select value={camp.objective} onChange={(e) => setCamp({ ...camp, objective: e.target.value })}>
                {OBJECTIVES.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
              </select>
            </label>
          </div>
        )}
        {target === 'new' && <p className="sub">כל ישראל, 25–65</p>}
        <div className="submit-row">
          <button className="btn primary" disabled={!canPublish || pub.pending}>
            {pub.pending ? 'מעלה ל־Meta…' : target === 'new' ? 'צור קמפיין עם המודעה' : 'הוסף את המודעה לקבוצה'}
          </button>
          <Result result={pub.result} />
        </div>
      </form>
    </section>
  );
}
