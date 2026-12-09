import { loadStore, storeConfig } from '../../lib/store.js';
import { roleById } from '../../lib/roles.js';
import { aiConfig } from '../../lib/openai.js';
import RoleRunner from '../components/RoleRunner.js';
import { OrderStatus, CouponActions, ProductEditor, NewProduct, CouponEditor } from '../components/StoreControls.js';

export const dynamic = 'force-dynamic';
// The store agent runs on this page; an AI run can take up to a minute or two.
export const maxDuration = 300;
export const metadata = { title: 'סוכן ניהול החנות – Wowindow' };

const ils = (n) => `₪${Number(n || 0).toLocaleString('he-IL', { maximumFractionDigits: 2 })}`;
const when = (iso) => {
  const d = new Date(iso);
  return `${d.toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric', timeZone: 'Asia/Jerusalem' })} ${d.toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jerusalem' })}`;
};

export default async function StorePage() {
  const role = roleById('store');
  const cfg = storeConfig();
  const s = await loadStore();
  const aiReady = Boolean(aiConfig().key);
  const waiting = s.ok ? s.orders.filter((o) => o.status === 'new' || o.status === 'processing') : [];
  const rest = s.ok ? s.orders.filter((o) => o.status === 'shipped' || o.status === 'cancelled').slice(0, 15) : [];

  return (
    <main className="wrap">
      <header className="header">
        <div>
          <h1><span className="h-n">{role.n}</span>{role.name}</h1>
        </div>
        <div className="end">
          <a className="chip go" href={cfg.site} target="_blank" rel="noreferrer">לחנות ←</a>
        </div>
      </header>

      {!s.ok ? (
        <p className="note">{s.error}</p>
      ) : (
        <>
          <section className="kpis" aria-label="מדדי החנות">
            <div className="kpi"><span className="label">הכנסות</span><span className="value num">{ils(s.summary.revenue)}</span><span className="hint">{s.summary.orders} הזמנות</span></div>
            <div className="kpi"><span className="label">7 ימים</span><span className="value num">{ils(s.summary.weekRevenue)}</span><span className="hint">{s.summary.weekOrders} הזמנות</span></div>
            <div className="kpi"><span className="label">ממתינות לטיפול</span><span className="value num">{waiting.length}</span><span className="hint">{s.summary.newOrders} חדשות</span></div>
            <div className="kpi"><span className="label">הזמנה ממוצעת</span><span className="value num">{ils(s.summary.avgOrder)}</span><span className="hint">{s.products.length} מוצרים</span></div>
            <div className="kpi"><span className="label">עמלות לתשלום</span><span className="value num">{ils(s.summary.commissionDue)}</span><span className="hint">{s.summary.activeCoupons} קופונים פעילים</span></div>
          </section>

          <section className="panel store-panel">
<h2>ניהול מוצרים ומלאי</h2>
<p>מלאי נמוך: {s.products.filter(p=>p.stock!=null&&p.stock<=p.low_stock_threshold).length} מוצרים</p>
<details><summary>הוספת מוצר</summary><NewProduct/></details>
{s.products.map(p=><details key={p.id}><summary>{p.name} · {ils(p.price)} · מלאי {p.stock??'לא הוגדר'} {p.active?'':'· מוסתר'} {p.stock!=null&&p.stock<=p.low_stock_threshold?'· מלאי נמוך':''}</summary><ProductEditor product={p}/></details>)}
</section>
<section className="panel store-panel" aria-labelledby="orders-h">
            <h2 id="orders-h">הזמנות לטיפול{waiting.length > 0 && <span className="count">{waiting.length}</span>}</h2>
            {waiting.length ? <Orders orders={waiting} /> : <p className="empty">אין הזמנות שממתינות.</p>}
          </section>

          {rest.length > 0 && (
            <details className="panel store-panel">
              <summary><h2>הזמנות שטופלו</h2></summary>
              <Orders orders={rest} />
            </details>
          )}

          <section className="panel store-panel" aria-labelledby="coupons-h">
              <h2 id="coupons-h">קופונים ושותפים</h2><details><summary>קופון חדש</summary><CouponEditor/></details>
              {s.coupons.length ? (
                <div className="table-box">
                  <table>
                    <thead><tr><th>קוד</th><th className="n">הנחה</th><th className="n">עמלה</th><th className="n">הזמנות</th><th className="n">מכירות</th><th className="n">לתשלום</th><th /></tr></thead>
                    <tbody>
                      {s.coupons.map((c) => (
                        <tr key={c.code}>
                          <td className="name">{c.code}<span className="small">{c.name}{c.active ? '' : ' · כבוי'}</span></td>
                          <td className="n num">{c.discount}%</td>
                          <td className="n num">{c.commission}%</td>
                          <td className="n num">{c.stats?.orders || 0}</td>
                          <td className="n num">{ils(c.stats?.sales)}</td>
                          <td className="n num">{ils(c.stats?.unpaid)}</td>
                          <td><CouponActions code={c.code} active={c.active} unpaid={c.stats?.unpaid || 0} /><details><summary>עריכה</summary><CouponEditor coupon={c}/></details></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : <p className="empty">אין קופונים.</p>}
            </section>
            <section className="panel store-panel" aria-labelledby="top-h">
              <h2 id="top-h">נמכרים ביותר</h2>
              {s.top.length ? (
                <ol className="top-list">{s.top.map((t) => <li key={t.name}><span>{t.name}</span><b className="num">{t.qty}</b></li>)}</ol>
              ) : <p className="empty">עוד אין מכירות.</p>}
            </section>
        </>
      )}

      <section className="store-agent" aria-label={role.name}>
        <h2>שאל את {role.name}</h2>
        {!aiReady && <p className="note">חסר מפתח OpenAI (OPENAI_API_KEY).</p>}
        <RoleRunner role={role} aiReady={aiReady} />
      </section>
    </main>
  );
}

function Orders({ orders }) {
  return (
    <div className="table-box">
      <table>
        <thead><tr><th>הזמנה</th><th>לקוח</th><th>פריטים</th><th className="n">סכום</th><th>סטטוס</th></tr></thead>
        <tbody>
          {orders.map((o) => (
            <tr key={o.id}>
              <td className="name">#{o.number}<span className="small">{when(o.createdAt)}</span></td>
              <td>{o.customer?.name}<span className="small">{o.customer?.city} · <a href={`tel:${o.customer?.phone}`} dir="ltr">{o.customer?.phone}</a></span></td>
              <td>{(o.items || []).map((l) => `${l.name} ×${l.qty}`).join(', ')}{o.couponCode && <span className="small">קופון {o.couponCode}</span>}</td>
              <td className="n num">{ils(o.total)}</td>
              <td><OrderStatus id={o.id} status={o.status} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
