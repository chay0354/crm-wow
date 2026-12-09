'use client';

import { useEffect, useState } from 'react';
import { BUSINESS_KEY } from './RoleOutput.js';

// One short description of the business that every agent reads. Kept in this browser.
export default function BusinessProfile({ fallback }) {
  const [text, setText] = useState('');
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    try { setText(window.localStorage.getItem(BUSINESS_KEY) || ''); } catch {}
  }, []);
  const save = () => {
    try { window.localStorage.setItem(BUSINESS_KEY, text.trim()); } catch {}
    setSaved(true);
    setTimeout(() => setSaved(false), 1600);
  };
  return (
    <details className="panel profile">
      <summary>
        <h2>על העסק</h2>
      </summary>
      <div className="stack">
        <textarea rows={4} value={text} onChange={(e) => setText(e.target.value)} placeholder={fallback} maxLength={1500} aria-label="תיאור העסק" />
        <div className="row">
          <button type="button" className="chip primary" onClick={save}>{saved ? 'נשמר' : 'שמור'}</button>
        </div>
      </div>
    </details>
  );
}
