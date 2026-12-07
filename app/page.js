import Link from 'next/link';
import { getConfig, missingConfig } from '../lib/config.js';
import { loadDashboard } from '../lib/meta.js';
import { buildProposals } from '../lib/noa.js';
import { checkReadiness } from '../lib/readiness.js';
import { aiConfig } from '../lib/openai.js';
import ChiefChat from './components/ChiefChat.js';
import { DEPARTMENTS, ROLES, roleByN } from '../lib/roles.js';
import { PIPELINES } from '../lib/pipelines.js';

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
      <ChiefChat aiReady={aiReady} />

      <aside className="rail" aria-label="הסוכנים">
        <section className="agent" aria-labelledby="ads-h">
          <div className="agent-top">
            <h2 id="ads-h"><Link href="/ads">סוכן הפרסום</Link></h2>
            <Status tone={dash ? 'ok' : 'warn'}>{dash ? (cfg.mock ? 'דמו' : 'מחובר') : metaReady ? 'שגיאה בחיבור' : 'לא מחובר'}</Status>
          </div>
          <p className="agent-role">עוקב אחרי הקמפיינים ב־Meta, מציע שינויי תקציב והשהיות, ויוצר קמפיינים חדשים.</p>
          <dl className="figs">
            <div><dt>הוצאה השבוע</dt><dd>{dash ? ils(dash.week.spend) : '—'}</dd></div>
            <div><dt>לידים השבוע</dt><dd>{dash ? int(dash.week.leads) : '—'}</dd></div>
            <div><dt>קמפיינים פעילים</dt><dd>{dash ? <>{int(active)}<small> מתוך {int(dash.campaigns.length)}</small></> : '—'}</dd></div>
          </dl>
          {proposals.length > 0 && (
            <Link href="/ads" className="waiting">
              <b>{proposals.length}</b>
              <span>{proposals.length === 1 ? 'הצעה לשינוי מחכה לאישור שלך' : 'הצעות לשינוי מחכות לאישור שלך'}</span>
            </Link>
          )}
          {missing.length > 0 && <p className="todo-warn">לפני עלייה לאוויר חסר: {missing.map((c) => c.label).join(', ')}. <Link href="/new">לפרטים</Link></p>}
          {dash && !missing.length && !proposals.length && <p className="todo-calm">אין כרגע הצעות שמחכות לך.</p>}
          <div className="agent-links">
            <Link href="/ads" className="chip">לסקירה</Link>
            <Link href="/new" className="chip">קמפיין חדש</Link>
          </div>
        </section>

        <section className="agent" aria-labelledby="cr-h">
          <div className="agent-top">
            <h2 id="cr-h"><Link href="/creative">סוכן הקריאייטיב</Link></h2>
            <Status tone={aiReady ? 'ok' : 'warn'}>{aiReady ? 'מוכן' : 'חסר מפתח'}</Status>
          </div>
          <p className="agent-role">כותב מודעות בעברית לפי בריף, מכין תמונה לכל מודעה, ומעלה לקמפיין רק אחרי שתאשר.</p>
          <ol className="flow">
            <li><b>בריף</b> מה מפרסמים ולמי</li>
            <li><b>מודעות</b> 2 עד 4 כיוונים שונים, עם תמונה</li>
            <li><b>העלאה</b> לקבוצה קיימת או לקמפיין חדש ומושהה</li>
          </ol>
          <div className="agent-links">
            <Link href="/creative" className="chip">לכתיבת מודעות</Link>
          </div>
        </section>

        <section className="agent" aria-labelledby="ld-h">
          <div className="agent-top">
            <h2 id="ld-h"><Link href="/leads">צייד הלידים</Link></h2>
            <Status tone={aiReady ? 'ok' : 'warn'}>{aiReady ? 'מוכן' : 'חסר מפתח'}</Status>
          </div>
          <p className="agent-role">מחפש ברשת עסקים שיכולים להיות לקוחות שלך, עם טלפון, אתר ונימוק למה כל אחד מתאים, ומנסח פנייה ראשונה.</p>
          <div className="agent-links">
            <Link href="/leads" className="chip">לחיפוש לידים</Link>
          </div>
        </section>
      </aside>
      <section className="team-sum" aria-labelledby="team-h">
        <div className="team-sum-head">
          <div>
            <h2 id="team-h">כל הצוות</h2>
            <p className="sub">הסוכן הראשי מנהל {ROLES.length} תפקידים ב־{DEPARTMENTS.length} מחלקות. אפשר לבקש ממנו כאן, או להפעיל כל תפקיד ישירות.</p>
          </div>
          <Link href="/team" className="chip go">לכל 50 התפקידים ←</Link>
        </div>
        <div className="dept-sum">
          {DEPARTMENTS.map((d, i) => (
            <Link key={d.id} href={`/team#${d.id}`} className="ds">
              <span className="ds-top"><span className="dept-n">{i + 1}</span><b>{d.name}</b></span>
              <span className="ds-roles">{d.roles.map((r) => r.name).join(' · ')}</span>
              <span className="ds-count">{d.roles.length} תפקידים{d.roles.some((r) => r.screen) ? ' · כולל מסך מלא' : ''}</span>
            </Link>
          ))}
        </div>
        <div className="flow-cards">
          {PIPELINES.map((p) => (
            <Link key={p.id} href={`/team/flow/${p.id}`} className="flow-card">
              <b>{p.name}</b>
              <span className="chain">{p.steps.map((n) => roleByN(n).name).join(' ← ')}</span>
            </Link>
          ))}
        </div>
      </section>
    </main>
  );
}
