// Shop proposals use live object IDs and explicit before/after values. No mutation during an AI run.
import { createHmac, timingSafeEqual } from 'node:crypto';
import { ORDER_STATUSES, statusLabel, getProducts, getOrders, getCoupons } from './store.js';

const PRODUCT_FIELDS = {
  name: 'שם', price: 'מחיר (₪)', stock: 'מלאי', low_stock_threshold: 'סף מלאי נמוך',
  unit_cost: 'עלות יחידה (₪)', active: 'פעיל', was: 'מחיר קודם (₪)',
};
const COUPON_FIELDS = { name: 'שם', active: 'פעיל', discount: 'הנחה (%)', commission: 'עמלה (%)' };
const shown = (v) => v == null ? 'לא הוגדר' : typeof v === 'boolean' ? (v ? 'כן' : 'לא') : String(v);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const requireOK = (ok, message) => { if (!ok) throw new Error(message); };

export function validatePatch(kind, patch) {
  const fields = kind === 'store_product' ? PRODUCT_FIELDS : kind === 'store_coupon' ? COUPON_FIELDS : null;
  requireOK(fields && patch && typeof patch === 'object' && !Array.isArray(patch), 'שינוי לא תקין.');
  const entries = Object.entries(patch);
  requireOK(entries.length > 0 && entries.every(([k]) => Object.hasOwn(fields, k)), 'נדרש לפחות שדה מורשה אחד.');
  for (const [k, v] of entries) {
    let valid;
    if (k === 'name') valid = typeof v === 'string' && v.trim().length > 0 && v.length <= 80;
    else if (k === 'active') valid = typeof v === 'boolean';
    else if (v === null) valid = ['stock', 'was', 'unit_cost'].includes(k);
    else valid = typeof v === 'number' && Number.isFinite(v) && v >= 0 &&
      (!['stock','low_stock_threshold'].includes(k) || Number.isSafeInteger(v)) &&
      (!['discount','commission'].includes(k) || v <= 50);
    requireOK(valid, 'ערך לא תקין בשדה ' + fields[k]);
  }
  return Object.fromEntries(entries);
}

export function prepareStoreAction(args, snapshot) {
  requireOK(snapshot?.ok, snapshot?.error || 'אין נתוני חנות.');
  const kind = String(args.kind || '');
  const id = String(args.id || '');
  const reason = String(args.reason || '').slice(0, 300);
  if (kind === 'store_product' || kind === 'store_coupon') {
    const product = kind === 'store_product';
    const fields = product ? PRODUCT_FIELDS : COUPON_FIELDS;
    const target = (product ? snapshot.products : snapshot.coupons).find(x => String(product ? x.id : x.code) === id);
    requireOK(target, 'המזהה לא נמצא בחנות. קרא לנתוני החנות.');
    const patch = validatePatch(kind, args.patch);
    const before = Object.fromEntries(Object.keys(patch).map(k => [k, target[k] ?? null]));
    requireOK(Object.keys(patch).some(k => !same(before[k], patch[k])), 'אין שינוי לביצוע.');
    return { kind, id, name: target.name + ' (#' + id + ')', reason, patch, before,
      description: Object.keys(patch).map(k => fields[k] + ': ' + shown(before[k]) + ' ← ' + shown(patch[k])).join(' · ') };
  }
  if (kind === 'store_order') {
    const target = snapshot.orders.find(o => String(o.id) === id || String(o.number) === id.replace(/^#/, ''));
    requireOK(target, 'ההזמנה לא נמצאה.');
    requireOK(ORDER_STATUSES.includes(args.status) && target.status !== args.status, 'סטטוס לא תקין או ללא שינוי.');
    return { kind, id: String(target.id), name: 'הזמנה #' + target.number, reason, before: target.status, status: args.status,
      description: statusLabel(target.status) + ' ← ' + statusLabel(args.status) };
  }
  if (kind === 'store_commissions') {
    const target = snapshot.coupons.find(c => c.code === id);
    const unpaid = Number(target?.stats?.unpaid || 0);
    requireOK(Number.isFinite(unpaid) && unpaid > 0, 'לא נמצאו עמלות פתוחות לקופון.');
    return { kind, id, name: target.name + ' (' + id + ')', reason, before: unpaid,
      description: 'סימון ₪' + unpaid + ' כשולמו — אין העברת כסף בפועל' };
  }
  throw new Error('פעולת חנות לא מוכרת.');
}

// Bind approved fields, target and expiry to the proposal. No signing secret or raw credentials reach the client.
function mac(value) {
  const secret = process.env.DASHBOARD_PASSWORD;
  requireOK(secret, 'אימות המערכת אינו מוגדר.');
  return createHmac('sha256', secret).update('chief-store-v1:' + value).digest('hex');
}
export function sealStoreAction(action) {
  const payload = JSON.stringify({ ...action, expires: Date.now() + 15 * 60_000 });
  return { ...action, approval: Buffer.from(payload).toString('base64url') + '.' + mac(payload) };
}
export function verifyStoreAction(approval) {
  requireOK(typeof approval === 'string' && approval.length < 16000, 'אישור לא תקין.');
  const [encoded, sig, extra] = approval.split('.');
  requireOK(encoded && /^[a-f0-9]{64}$/.test(sig || '') && !extra, 'אישור לא תקין.');
  const payload = Buffer.from(encoded, 'base64url').toString();
  requireOK(timingSafeEqual(Buffer.from(sig, 'hex'), Buffer.from(mac(payload), 'hex')), 'אישור לא תקין.');
  const action = JSON.parse(payload);
  requireOK(Number(action.expires) > Date.now(), 'האישור פג. בקש מסוכן העל להכין אותו מחדש.');
  return action;
}

export async function verifyStoreFresh(action) {
  if (action.kind === 'store_product' || action.kind === 'store_coupon') {
    const product = action.kind === 'store_product';
    const patch = validatePatch(action.kind, action.patch);
    const rows = await (product ? getProducts() : getCoupons());
    const target = rows.find(x => String(product ? x.id : x.code) === action.id);
    requireOK(target && Object.keys(patch).every(k => same(target[k] ?? null, action.before[k])), 'הנתונים השתנו מאז ההצעה. בקש הצעה מעודכנת.');
  } else if (action.kind === 'store_order') {
    const order = (await getOrders()).find(o => String(o.id) === action.id);
    requireOK(order && order.status === action.before && ORDER_STATUSES.includes(action.status), 'סטטוס ההזמנה השתנה. בקש הצעה חדשה.');
  } else if (action.kind === 'store_commissions') {
    const coupon = (await getCoupons()).find(c => c.code === action.id);
    requireOK(coupon && Number(coupon.stats?.unpaid) === action.before && action.before > 0, 'סכום העמלות השתנה. בקש הצעה חדשה.');
  } else throw new Error('פעולה לא מוכרת.');
}
