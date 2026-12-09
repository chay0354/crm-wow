import { getConfig, missingConfig } from '../../lib/config.js';
import { NewCampaignForm } from '../components/NewCampaignForm.js';
import { checkReadiness } from '../../lib/readiness.js';

export const dynamic = 'force-dynamic';
// AI image generation in the ad form can take close to a minute.
export const maxDuration = 180;
export const metadata = { title: 'קמפיין חדש – Wowindow' };

export default async function NewPage() {
  const cfg = getConfig();
  const missing = missingConfig(cfg);
  const readiness = missing.length || cfg.mock ? null : await checkReadiness(cfg).catch(() => null);
  return (
    <main className="wrap narrow">
      <header className="header">
        <div>
        <h1>קמפיין חדש</h1>
        </div>
      </header>
      {missing.length > 0 && <p className="note">חסרים משתני סביבה: {missing.join(', ')}</p>}
      {!cfg.allowWrites && <p className="note">יצירה כבויה (ALLOW_WRITES).</p>}
      {readiness && (
        <details className="panel readiness" open={!readiness.ready}>
          <summary>
            <h2>מוכנות לעלייה לאוויר</h2>
            <span className={`pill ${readiness.ready ? 'ok' : 'bad'}`}><span className="dot" />{readiness.ready ? 'הכל מוכן' : `חסרים ${readiness.checks.filter((c) => !c.ok && !c.optional).length} דברים`}</span>
          </summary>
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
        </details>
      )}
      <NewCampaignForm disabled={!cfg.allowWrites || missing.length > 0} maxBudget={cfg.maxTotalDailyBudget} />
    </main>
  );
}
