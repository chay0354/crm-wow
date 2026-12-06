import Link from 'next/link';
import { getConfig, missingConfig } from '../lib/config.js';
import { loadDashboard } from '../lib/meta.js';
import { buildProposals } from '../lib/noa.js';
import { checkReadiness } from '../lib/readiness.js';
import { aiConfig } from '../lib/openai.js';
import ChiefChat from './components/ChiefChat.js';

export const dynamic = 'force-dynamic';
// The chief may run several agents in one answer; server actions on this page share this limit.
export const maxDuration = 300;
export const metadata = { title: 'הסוכן הראשי – Wowindow' };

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
    <main className="wrap home">
      {cfg.mock && <div className="banner demo">נתוני דמו. המערכת לא מחוברת לחשבון אמיתי (META_MOCK=1).</div>}

      <div className="window">
        <ChiefChat aiReady={aiReady} />

        <section className="pane agent" aria-labelledby="ads-h">
          <div className="agent-top">
            <h2 id="ads-h">סוכן הפרסום</h2>
            <Status tone={dash ? 'ok' : 'warn'}>{dash ? 'מחובר ל־Meta' : metaReady ? 'שגיאה בחיבור' : 'לא מחובר'}</Status>
          </div>
          <p className="agent-role">עוקב אחרי הקמפיינים ב־Meta, מציע שינויי תקציב והשהיות, ויוצר קמפיינים חדשים.</p>
          <dl className="figs">
            <div><dt>הוצאה השבוע</dt><dd>{dash ? ils(dash.week.spend) : '—'}</dd></div>
            <div><dt>לידים השבוע</dt><dd>{dash ? int(dash.week.leads) : '—'}</dd></div>
            <div><dt>קמפיינים פעילים</dt><dd>{dash ? `${int(active)} מתוך ${int(dash.campaigns.length)}` : '—'}</dd></div>
          </dl>
          {(missing.length > 0 || proposals.length > 0) && (
            <div className="todo">
              {missing.length > 0 && <p className="todo-warn">לפני עלייה לאוויר חסר: {missing.map((c) => c.label).join(', ')}. <Link href="/new">לפרטים</Link></p>}
              {proposals.length > 0 && <p><Link href="/ads">{proposals.length === 1 ? 'הצעה אחת לשינוי מחכה' : `${proposals.length} הצעות לשינוי מחכות`}</Link> לאישור שלך.</p>}
            </div>
          )}
          {dash && !missing.length && !proposals.length && <p className="todo-calm">אין כרגע הצעות שמחכות לך.</p>}
          <div className="agent-links">
            <Link href="/ads" className="btn primary">לסוכן הפרסום</Link>
            <Link href="/new" className="btn ghost">קמפיין חדש</Link>
          </div>
        </section>

        <section className="pane agent" aria-labelledby="cr-h">
          <div className="agent-top">
            <h2 id="cr-h">סוכן הקריאייטיב</h2>
            <Status tone={aiReady ? 'ok' : 'warn'}>{aiReady ? 'מוכן' : 'חסר מפתח OpenAI'}</Status>
          </div>
          <p className="agent-role">כותב מודעות בעברית לפי בריף, מכין תמונה לכל מודעה, ומעלה לקמפיין רק אחרי שתאשר.</p>
          <ol className="can">
            <li><b>בריף</b>מה מפרסמים ולמי</li>
            <li><b>מודעות</b>2 עד 4 כיוונים שונים, עם תמונה</li>
            <li><b>העלאה</b>לקבוצה קיימת או לקמפיין חדש ומושהה</li>
          </ol>
          <div className="agent-links">
            <Link href="/creative" className="btn primary">לסוכן הקריאייטיב</Link>
          </div>
        </section>
      </div>
    </main>
  );
}
