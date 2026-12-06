import { getConfig, missingConfig } from '../../lib/config.js';
import { NewCampaignForm } from '../components/NewCampaignForm.js';
import { checkReadiness } from '../../lib/readiness.js';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'קמפיין חדש – Wowindow' };

export default async function NewPage() {
  const cfg = getConfig();
  const missing = missingConfig(cfg);
  const readiness = missing.length || cfg.mock ? null : await checkReadiness(cfg).catch(() => null);
  return (
    <main className="wrap">
      <header className="page-head">
        <h1>קמפיין חדש</h1>
        <p className="lead">קמפיין, קהל ומודעה ראשונה בטופס אחד. הקמפיין נוצר מושהה, ושום דבר לא מוציא כסף עד שתלחץ "הפעל" במסך הניהול.</p>
      </header>
      {missing.length > 0 && <div className="banner readonly">חסרים משתני סביבה: {missing.join(', ')}</div>}
      {!cfg.allowWrites && <div className="banner readonly">שינויים כבויים. כדי ליצור קמפיינים, הגדר ALLOW_WRITES=true ב־Vercel ועשה Redeploy.</div>}
      {readiness && (
        <section className="panel" aria-labelledby="ready-h">
          <h2 id="ready-h">
            מוכנות לעלייה לאוויר
            <span className={`pill ${readiness.ready ? 'ok' : 'bad'}`}><span className="dot" />{readiness.ready ? 'מוכן' : 'חסרים דברים'}</span>
          </h2>
          <ul className="checks">
            {readiness.checks.map((c) => (
              <li key={c.label} className={c.ok ? 'ok' : c.optional ? 'opt' : 'bad'}>
                <span className="mk" aria-hidden="true">{c.ok ? '✓' : c.optional ? '–' : '✕'}</span>
                <b>{c.label}</b>
                <span className="sub">{c.detail}</span>
              </li>
            ))}
          </ul>
          <details className="diag">
            <summary>פרטים טכניים</summary>
            <dl dir="ltr">
              {Object.entries(readiness.diag).map(([k, v]) => (
                <div key={k}><dt>{k}</dt><dd>{v}</dd></div>
              ))}
            </dl>
          </details>
        </section>
      )}
      <NewCampaignForm disabled={!cfg.allowWrites || missing.length > 0} maxBudget={cfg.maxTotalDailyBudget} />
    </main>
  );
}
