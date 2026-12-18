// Wowindow store (wow-store-back) admin API. Signs in with the store's admin password and keeps
// the token in memory; a 401 signs in again once. Reads are used by the store agent and the
// super agent; changes (order status, coupons, paying commissions) only from the /store screen.
const STATUS = { new: 'חדשה', processing: 'בטיפול', shipped: 'נשלחה', cancelled: 'בוטלה' };
export const ORDER_STATUSES = Object.keys(STATUS);
export const statusLabel = (s) => STATUS[s] || s;

export function storeConfig() {
  return {
    url: (process.env.STORE_API_URL || 'https://wow-store-back.vercel.app').replace(/\/+$/, ''),
    password: process.env.STORE_ADMIN_PASSWORD || '',
    site: process.env.STORE_SITE_URL || 'https://wow-store-front.vercel.app',
  };
}

export const storeReady = () => Boolean(storeConfig().password);

let token = null;

async function call(path, { method = 'GET', body, auth = true } = {}, retried = false) {
  const cfg = storeConfig();
  if (auth && !token) await login();
  const res = await fetch(`${cfg.url}/api${path}`, {
    method,
    cache: 'no-store',
    headers: {
      ...(body ? { 'content-type': 'application/json' } : {}),
      ...(auth && token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(20000),
  });
  if (res.status === 401 && auth && !retried) {
    token = null;
    return call(path, { method, body, auth }, true);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `החנות החזירה שגיאה ${res.status}`);
  return data;
}

async function login() {
  const { password } = storeConfig();
  if (!password) throw new Error('החנות לא מחוברת: חסר STORE_ADMIN_PASSWORD.');
  const data = await call('/admin/login', { method: 'POST', body: { password }, auth: false });
  token = data.token;
}

export const getSummary = () => call('/admin/summary');
export const getOrders = async () => (await call('/admin/orders')).orders || [];
export const getCoupons = async () => (await call('/admin/coupons')).coupons || [];
export const getProducts = async () => {
  const data = await call('/admin/products');
  return Array.isArray(data) ? data : data.products || [];
};
export const updateProduct = (id, patch) => call('/admin/products/'+encodeURIComponent(id), {method:'PATCH',body:patch});
export const createProduct = (body) => call('/admin/products',{method:'POST',body});
export const createCoupon = (body) => call('/admin/coupons',{method:'POST',body});
export const updateCoupon = (code,body) => call('/admin/coupons/'+encodeURIComponent(code),{method:'PATCH',body});
export const setOrderStatus = (id, status) => call(`/admin/orders/${encodeURIComponent(id)}`, { method: 'PATCH', body: { status } });
export const setCouponActive = (code, active) => call(`/admin/coupons/${encodeURIComponent(code)}`, { method: 'PATCH', body: { active } });
export const payCommissions = (code) => call(`/admin/coupons/${encodeURIComponent(code)}/pay`, { method: 'POST' });

// Everything the agents need, in one call. Never throws: failures come back as { ok: false, error }.
export async function loadStore() {
  if (!storeReady()) return { ok: false, error: 'החנות לא מחוברת (חסר STORE_ADMIN_PASSWORD).' };
  try {
    const [summary, orders, coupons, products] = await Promise.all([getSummary(), getOrders(), getCoupons(), getProducts()]);
    const weekAgo = Date.now() - 7 * 864e5;
    const live = orders.filter((o) => o.status !== 'cancelled');
    const week = live.filter((o) => new Date(o.createdAt).getTime() >= weekAgo);
    const sold = {};
    for (const o of live) for (const l of o.items || []) {
      const k = l.name || l.productId;
      sold[k] = (sold[k] || 0) + (Number(l.qty) || 0);
    }
    const top = Object.entries(sold).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([name, qty]) => ({ name, qty }));
    const round = (n) => Math.round(n * 100) / 100;
    return {
      ok: true,
      summary: {
        ...summary,
        avgOrder: live.length ? round(summary.revenue / live.length) : 0,
        weekOrders: week.length,
        weekRevenue: round(week.reduce((s, o) => s + o.total, 0)),
      },
      orders,
      coupons,
      products,
      top,
    };
  } catch (err) {
    console.error('noa_store_failed', err?.message || err);
    return { ok: false, error: err?.message || 'לא הצלחתי לקרוא את החנות.' };
  }
}

// Short text version for the AI agents.
export function storeText(s) {
  if (!s.ok) return `Wowindow store: ${s.error}`;
  const m = s.summary;
  const orders = s.orders.slice(0, 25).map((o) =>
    `#${o.number} ${o.createdAt?.slice(0, 10)} [${o.status}] ₪${o.total} ${o.customer?.city || ''}${o.couponCode ? ` coupon ${o.couponCode}` : ''}: ${(o.items || []).map((l) => `${l.name}×${l.qty}`).join(', ')}`
  );
  const coupons = s.coupons.map((c) => `${c.code} (${c.name}) ${c.active ? 'active' : 'off'} discount ${c.discount}% commission ${c.commission}%: ${c.stats?.orders || 0} orders, sales ₪${c.stats?.sales || 0}, unpaid commission ₪${c.stats?.unpaid || 0}`);
  const products = s.products.map((p) => `#${p.id} ${p.name} מלאי: ${p.stock ?? 'לא הוגדר'} סף: ${p.low_stock_threshold} עלות יחידה: ${p.unit_cost ?? 'לא הוגדרה'} פעיל: ${p.active} ₪${p.price}${p.was ? ` (was ₪${p.was})` : ''} [${p.category}]`);
  return [
    `Wowindow online store (cleaning products), read-only. Totals: revenue ₪${m.revenue} from ${m.orders} orders (avg ₪${m.avgOrder}); last 7 days ${m.weekOrders} orders, ₪${m.weekRevenue}. New orders waiting: ${m.newOrders}. Commission owed to affiliates: ₪${m.commissionDue}. Active coupons: ${m.activeCoupons}.`,
    `Best sellers: ${s.top.length ? s.top.map((t) => `${t.name} ×${t.qty}`).join(', ') : 'no sales yet'}.`,
    `Recent orders:\n${orders.join('\n') || 'none yet'}`,
    `Coupons / affiliates:\n${coupons.join('\n') || 'none'}`,
    `Products (${s.products.length}): ${products.join(' | ')}`,
  ].join('\n');
}
