'use client';

import { useState } from 'react';
import { changeOrderStatus, toggleCoupon, markCommissionsPaid } from '../store-actions.js';
import { useAction, Result } from './Controls.js';

const LABELS = { new: 'חדשה', processing: 'בטיפול', shipped: 'נשלחה', cancelled: 'בוטלה' };

export function OrderStatus({ id, status }) {
  const [value, setValue] = useState(status);
  const a = useAction();
  const change = (e) => {
    const next = e.target.value;
    if (next === 'cancelled' && !window.confirm('לבטל את ההזמנה? עמלת השותף עליה תבוטל.')) {
      e.target.value = value;
      return;
    }
    setValue(next);
    a.go(async () => {
      const r = await changeOrderStatus(id, next);
      if (!r.ok) setValue(value);
      return r;
    });
  };
  return (
    <span className="store-status">
      <select value={value} onChange={change} disabled={a.pending} aria-label="סטטוס הזמנה" className={`st-${value}`}>
        {Object.entries(LABELS).map(([k, t]) => <option key={k} value={k}>{t}</option>)}
      </select>
      {a.result && !a.result.ok && <Result result={a.result} />}
    </span>
  );
}

export function CouponActions({ code, active, unpaid }) {
  const a = useAction();
  return (
    <span className="img-actions">
      <button type="button" className="chip" disabled={a.pending} onClick={() => a.go(() => toggleCoupon(code, !active))}>
        {active ? 'כבה' : 'הפעל'}
      </button>
      {unpaid > 0 && (
        <button
          type="button"
          className="chip primary"
          disabled={a.pending}
          onClick={() => {
            if (window.confirm(`לסמן ₪${unpaid} עמלות של ${code} כשולמו? זה רק סימון במערכת, לא העברת כסף.`)) a.go(() => markCommissionsPaid(code));
          }}
        >
          סמן ששולם
        </button>
      )}
      <Result result={a.result} />
    </span>
  );
}
