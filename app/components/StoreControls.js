'use client';

import { useState } from 'react';
import { changeOrderStatus, toggleCoupon, markCommissionsPaid, saveProduct, addProduct, saveCoupon } from '../store-actions.js';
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

export function ProductEditor({product}) {
 const a=useAction();
 return <form onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);const patch={name:f.get('name'),price:Number(f.get('price')),stock:f.get('stock')===''?null:Number(f.get('stock')),low_stock_threshold:Number(f.get('threshold')),unit_cost:f.get('cost')===''?null:Number(f.get('cost')),active:f.get('active')==='on'};if(window.confirm('לשמור את השינויים במוצר?'))a.go(()=>saveProduct(product.id,patch));}}>
 <label>שם <input name="name" defaultValue={product.name} required/></label>
 <label>מחיר <input name="price" type="number" min="0" step="0.01" defaultValue={product.price} required/></label>
 <label>מלאי <input name="stock" type="number" min="0" defaultValue={product.stock??''}/></label>
 <label>סף מלאי נמוך <input name="threshold" type="number" min="0" defaultValue={product.low_stock_threshold} required/></label>
 <label>עלות יחידה <input name="cost" type="number" min="0" step="0.01" defaultValue={product.unit_cost??''}/></label>
 <label>פעיל <input name="active" type="checkbox" defaultChecked={product.active}/></label>
 <button className="chip primary" disabled={a.pending}>שמור</button><Result result={a.result}/></form>;
}
export function NewProduct(){
 const a=useAction();
 return <form onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);const body=Object.fromEntries(f);body.id=Number(body.id);body.price=Number(body.price);body.stock=body.stock===''?null:Number(body.stock);if(window.confirm('ליצור מוצר מוסתר?'))a.go(()=>addProduct(body));}}>
 {['id','name','category','shape','color','cap','price','stock','image'].map(k=><label key={k}>{({id:'מזהה',name:'שם',category:'קטגוריה',shape:'צורה',color:'צבע',cap:'פקק',price:'מחיר',stock:'מלאי',image:'כתובת תמונה'})[k]} <input name={k} required={!['stock','image'].includes(k)} type={['id','price','stock'].includes(k)?'number':'text'} step={k==='price'?'0.01':undefined}/></label>)}<button className="chip" disabled={a.pending}>צור מוצר</button><Result result={a.result}/></form>;
}
export function CouponEditor({coupon}){
 const a=useAction();
 return <form onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);const b=Object.fromEntries(f);b.discount=Number(b.discount);b.commission=Number(b.commission);if(!b.pin)delete b.pin;if(window.confirm('לשמור קופון?'))a.go(()=>saveCoupon(coupon?.code,b));}}>
 {!coupon&&<label>קוד <input name="code" required/></label>}<label>שם <input name="name" defaultValue={coupon?.name} required/></label><label>הנחה <input name="discount" type="number" min="0" max="50" defaultValue={coupon?.discount??0} required/></label><label>עמלה <input name="commission" type="number" min="0" max="50" defaultValue={coupon?.commission??0} required/></label><label>PIN <input name="pin" type="password" minLength={4} required={!coupon}/></label><button className="chip" disabled={a.pending}>שמור קופון</button><Result result={a.result}/></form>;
}
