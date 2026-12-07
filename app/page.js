import Link from 'next/link';
import { getConfig, missingConfig } from '../lib/config.js';
import { loadDashboard } from '../lib/meta.js';
import { buildProposals } from '../lib/noa.js';
import { checkReadiness } from '../lib/readiness.js';
import { aiConfig } from '../lib/openai.js';
import ChiefChat from './components/ChiefChat.js';
import { ROLES, roleByN } from '../lib/roles.js';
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

export default async function Home() {
  const cfg = getConfig();
  const metaReady = !missingConfig(cfg).length;
  const aiReady = Boolean(aiConfig().key);
  const [dash, readiness] = await Promise.all([
    metaReady ? loadDashboard(cfg).catch(() => null) : null,
    metaReady && !cfg.mock ? checkReadiness(cfg).catch(() => null) : null,
  ]);
  const proposals = dash ? buildProposals(dash, cfg).proposals : [];
  const active = dash ? dash.campaigns.filter((c) => c.status === 'ACTIVE').length : 0;
  const missing = readiness ? readiness.checks.filter((c) => !c.ok && !c.optional) : [];

  return (
    <main className="wrap home-one">
      <ChiefChat aiReady={aiReady} />

      <section className="team-sum" aria-labelledby="team-h">
        <div className="team-sum-head">
          <div>
            <h2 id="team-h">9 הסוכנים של סוכן העל</h2>
            <p className="sub">סוכן העל מפעיל אותם בשבילך מהשיחה למעלה. אפשר גם לפתוח כל סוכן ישירות.</p>
          </div>
        </div>
        <div className="agents9">
          {ROLES.map((r) => {
            const ads = r.screen === '/ads';
            return (
              <article key={r.id} className={`a9${ads ? ' wide' : ''}`}>
                <Link href={r.screen || `/team/${r.id}`} className="a9-link">
                  <span className="role-n">{r.n}</span>
                  <b>{r.name}</b>
                  <span className="role-does">{r.does}</span>
                </Link>
                {ads && (
                  <div className="a9-ads">
                    <Status tone={dash ? 'ok' : 'warn'}>{dash ? (cfg.mock ? 'דמו' : 'מחובר ל־Meta') : metaReady ? 'שגיאה בחיבור' : 'לא מחובר'}</Status>
                    <p className="a9-figs">
                      {dash ? <>השבוע: <b>{ils(dash.week.spend)}</b> · <b>{int(dash.week.leads)}</b> לידים · <b>{int(active)}</b> קמפיינים פעילים</> : 'אין נתונים מ־Meta כרגע'}
                    </p>
                    {proposals.length > 0 && (
                      <Link href="/ads" className="a9-wait"><b>{proposals.length}</b> {proposals.length === 1 ? 'הצעה מחכה לאישור שלך' : 'הצעות מחכות לאישור שלך'}</Link>
                    )}
                    {missing.length > 0 && <p className="todo-warn">לפני עלייה לאוויר חסר: {missing.map((c) => c.label).join(', ')}. <Link href="/new">לפרטים</Link></p>}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </section>

      <section className="stack" aria-labelledby="flows-h">
        <h2 id="flows-h" className="sec-h">תהליכים — סוכן העל מריץ כמה סוכנים ברצף</h2>
        <div className="flow-cards">
          {PIPELINES.map((p) => (
            <Link key={p.id} href={`/team/flow/${p.id}`} className="flow-card">
              <b>{p.name}</b>
              <span className="sub">{p.blurb}</span>
              <span className="chain">{p.steps.map((n) => roleByN(n).name).join(' ← ')}</span>
            </Link>
          ))}
        </div>
      </section>
    </main>
  );
}
