import Link from 'next/link';
import { getConfig, missingConfig } from '../lib/config.js';
import { loadDashboard } from '../lib/meta.js';
import { buildProposals } from '../lib/noa.js';
import { checkReadiness } from '../lib/readiness.js';
import { aiConfig } from '../lib/openai.js';
import ChiefChat from './components/ChiefChat.js';
import { ROLES } from '../lib/roles.js';
import { loadStore, storeReady } from '../lib/store.js';
import { PIPELINES } from '../lib/pipelines.js';

export const dynamic = 'force-dynamic';
// The chief may run several agents in one answer; server actions on this page share this limit.
export const maxDuration = 300;
export const metadata = { title: 'סוכן העל – Wowindow' };

const ils = (n) => `₪${Math.round(n || 0).toLocaleString('he-IL')}`;
const int = (n) => Number(n || 0).toLocaleString('he-IL');

function Status({ tone, children }) {
  return <span className={`pill ${tone}`}><span className="dot" />{children}</span>;
}

export default async function Home({ searchParams }) {
  const workspace = (await searchParams)?.workspace === 'shop' ? 'shop' : 'services';
  const shopMode = workspace === 'shop';
  const roles = ROLES.filter(r => shopMode ? ['store','creative','paid-campaigns','profitability','acquisition-analyst','followup','collections'].includes(r.id) : r.id !== 'store');
  const cfg = getConfig();
  const metaReady = !missingConfig(cfg).length;
  const aiReady = Boolean(aiConfig().key);
  const [dash, readiness, store] = await Promise.all([
    metaReady ? loadDashboard(cfg).catch(() => null) : null,
    metaReady && !cfg.mock ? checkReadiness(cfg).catch(() => null) : null,
    storeReady() ? loadStore() : null,
  ]);
  const proposals = dash ? buildProposals(dash, cfg).proposals : [];
  const active = dash ? dash.campaigns.filter((c) => c.status === 'ACTIVE').length : 0;
  const missing = readiness ? readiness.checks.filter((c) => !c.ok && !c.optional) : [];

  return (
    <main className="wrap home-one">
      <header className="header"><div><h1>{shopMode ? 'חנות מוצרי ניקיון' : 'חברת הניקיון Wowindow'}</h1><p className="sub">{shopMode ? 'מכירות, מוצרים ושיווק החנות' : 'שירותי ניקיון, לידים ועבודות'}</p></div></header>
      <nav className="mode-tabs"><Link className={!shopMode?'on':''} href="/?workspace=services">חברת הניקיון</Link><Link className={shopMode?'on':''} href="/?workspace=shop">חנות מוצרי ניקיון</Link></nav>
      <ChiefChat key={workspace} workspace={workspace} aiReady={aiReady} />

      <section className="team-sum" aria-labelledby="team-h">
        <div className="team-sum-head">
          <div>
            <h2 id="team-h">הסוכנים</h2>
          </div>
        </div>
        <div className="agents9">
          {roles.map((r) => {
            const ads = r.screen === '/ads';
            const shop = r.id === 'store';
            return (
              <article key={r.id} className={`a9${ads || shop ? ' wide' : ''}`}>
                <Link href={(r.screen || `/team/${r.id}`) + '?workspace=' + workspace} className="a9-link">
                  <span className="role-n">{r.n}</span>
                  <b>{r.name}</b>
                </Link>
                {shop && (
                  <div className="a9-ads">
                    <Status tone={store?.ok ? 'ok' : 'warn'}>{store?.ok ? 'מחובר לחנות' : store ? 'שגיאה בחיבור' : 'לא מחובר'}</Status>
                    <p className="a9-figs">
                      {store?.ok ? <><b>{ils(store.summary.weekRevenue)}</b> · <b>{int(store.summary.weekOrders)}</b> הזמנות השבוע</> : 'אין נתונים'}
                    </p>
                    {store?.ok && store.summary.newOrders > 0 && (
                      <Link href="/store" className="a9-wait"><b>{store.summary.newOrders}</b> הזמנות חדשות</Link>
                    )}
                  </div>
                )}
                {ads && (
                  <div className="a9-ads">
                    <Status tone={dash ? 'ok' : 'warn'}>{dash ? (cfg.mock ? 'דמו' : 'מחובר ל־Meta') : metaReady ? 'שגיאה בחיבור' : 'לא מחובר'}</Status>
                    <p className="a9-figs">
                      {dash ? <><b>{ils(dash.week.spend)}</b> · <b>{int(dash.week.leads)}</b> לידים השבוע</> : 'אין נתונים'}
                    </p>
                    {proposals.length > 0 && (
                      <Link href="/ads" className="a9-wait"><b>{proposals.length}</b> לאישור</Link>
                    )}
                    {missing.length > 0 && <p className="todo-warn">חסר: {missing.map((c) => c.label).join(', ')}</p>}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </section>

      <section className="stack" aria-labelledby="flows-h">
        <h2 id="flows-h" className="sec-h">תהליכים</h2>
        <div className="flow-cards">
          {(shopMode ? [] : PIPELINES).map((p) => (
            <Link key={p.id} href={`/team/flow/${p.id}`} className="flow-card">
              <b>{p.name}</b>
              <span className="chain">{p.steps.length} סוכנים ברצף</span>
            </Link>
          ))}
        </div>
      </section>
    </main>
  );
}
