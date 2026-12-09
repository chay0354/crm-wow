'use server';

// Store changes, made only by the owner from the /store screen.
import { revalidatePath } from 'next/cache';
import { ORDER_STATUSES, setOrderStatus, setCouponActive, payCommissions, updateProduct, createProduct, createCoupon, updateCoupon } from '../lib/store.js';

function audit(action, detail) {
  console.log(JSON.stringify({ audit: 'noa_store', action, ...detail, at: new Date().toISOString() }));
}

const fail = (err) => ({ ok: false, message: err?.message || 'החנות לא קיבלה את השינוי. נסה שוב.' });

export async function changeOrderStatus(id, status) {
  if (!ORDER_STATUSES.includes(status)) return { ok: false, message: 'סטטוס לא תקין.' };
  try {
    await setOrderStatus(String(id), status);
    audit('order_status', { id, status });
    revalidatePath('/store');
    return { ok: true, message: 'עודכן.' };
  } catch (err) { return fail(err); }
}

export async function toggleCoupon(code, active) {
  try {
    await setCouponActive(String(code), Boolean(active));
    audit('coupon_active', { code, active: Boolean(active) });
    revalidatePath('/store');
    return { ok: true, message: active ? 'הקופון פעיל.' : 'הקופון כבוי.' };
  } catch (err) { return fail(err); }
}

export async function markCommissionsPaid(code) {
  try {
    const { paid } = await payCommissions(String(code));
    audit('commissions_paid', { code, paid });
    revalidatePath('/store');
    return { ok: true, message: paid ? `סומנו ${paid} עמלות כשולמו.` : 'אין עמלות פתוחות.' };
  } catch (err) { return fail(err); }
}

export async function saveProduct(id, patch) {
  try { await updateProduct(id,patch); audit('product_update',{id}); revalidatePath('/store'); return {ok:true,message:'המוצר עודכן'}; } catch(err){return fail(err);}
}
export async function addProduct(body) {
  try { await createProduct(body); audit('product_create',{id:body.id}); revalidatePath('/store'); return {ok:true,message:'המוצר נוצר'}; } catch(err){return fail(err);}
}
export async function saveCoupon(code,body) {
  try { if(code) await updateCoupon(code,body); else await createCoupon(body); revalidatePath('/store'); return {ok:true,message:'הקופון נשמר'}; } catch(err){return fail(err);}
}
