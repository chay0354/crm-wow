import { getConfig, missingConfig } from '../../lib/config.js';
import { MetaError } from '../../lib/meta.js';
import { loadTree } from '../../lib/tree.js';
import AdCard from '../components/AdCard.js';
import { BudgetEditor, EntityActions } from '../components/Controls.js';
import { AddAdForm } from '../components/NewCampaignForm.js';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'ניהול קמפיינים – Wowindow' };

const STATUS = { ACTIVE: ['פעיל', 'ok'], PAUSED: ['מושהה', ''], CAMPAIGN_PAUSED: ['הקמפיין מושהה', ''], ADSET_PAUSED: ['מושהה', ''], IN_PROCESS: ['בעיבוד', 'warn'], PENDING_REVIEW: ['בבדיקת Meta', 'warn'], WITH_ISSUES: ['יש בעיה', 'bad'], DISAPPROVED: ['נדחה', 'bad'], PREAPPROVED: ['אושר מראש', 'warn'], PENDING_BILLING_INFO: ['חסר אמצעי תשלום', 'bad'] };
const OBJ = { OUTCOME_LEADS: 'לידים', OUTCOME_TRAFFIC: 'תנועה לאתר', OUTCOME_AWARENESS: 'חשיפה', OUTCOME_ENGAGEMENT: 'מעורבות', OUTCOME_SALES: 'מכירות', OUTCOME_APP_PROMOTION: 'אפליקציה' };
const ils = (n) => (n === null || n === undefined ? '—' : `₪${Math.round(n).toLocaleString('he-IL')}`);

function Stats({ m }) {
  return (
    <span className="stats">
      <span><small>הוצאה, 7 ימים</small>{ils(m.spend)}</span>
      <span><small>לידים</small>{m.leads}</span>
      <span><small>עלות לליד</small>{ils(m.cpl)}</span>
    </span>
  );
}

function Pill({ s }) {
  const [label, tone] = STATUS[s] || [s, ''];
  return <span className={`pill ${tone}`}>{label}</span>;
}

export default async function ManagePage() {
  const cfg = getConfig();
  const missing = missingConfig(cfg);
  let data = null;
  let error = null;
  if (!missing.length) {
    try {
      data = await loadTree(cfg);
    } catch (err) {
      console.error('manage_load_failed', err instanceof MetaError ? `${err.code}: ${err.message}` : err);
      error = err instanceof MetaError ? err.message : 'שגיאה בטעינת הנתונים.';
    }
  }
  const off = !cfg.allowWrites;

  return (
    <main className="wrap">
      <header className="page-head">
        <h1>ניהול קמפיינים</h1>
        <p className="lead">
          הפעלה והשהיה, תקציבים, שמות ועריכת מודעות{data?.account.name ? ` בחשבון ${data.account.name}` : ''}. כל שינוי נשלח ל־Meta רק אחרי שתאשר.
        </p>
      </header>
      {cfg.mock && <div className="banner demo">נתוני דמו. המערכת לא מחוברת לחשבון אמיתי (META_MOCK=1).</div>}
      {missing.length > 0 && <div className="banner readonly">חסרים משתני סביבה: {missing.join(', ')}</div>}
      {off && <div className="banner readonly">שינויים כבויים, אפשר רק לצפות. להפעלה: ALLOW_WRITES=true ב־Vercel ו־Redeploy.</div>}
      {error && <div className="banner readonly">Meta לא החזירה נתונים: {error}</div>}

      {data && data.campaigns.length === 0 && (
        <section className="panel">
          <p className="empty">אין עדיין קמפיינים בחשבון. אפשר ליצור את הראשון בלשונית "קמפיין חדש".</p>
        </section>
      )}

      {data?.campaigns.map((c) => (
        <section key={c.id} className="panel camp">
          <div className="camp-head">
            <div className="camp-title">
              <h2>{c.name}</h2>
              <div className="row">
                <Pill s={c.effective} />
                <span className="sub">{OBJ[c.objective] || c.objective}</span>
                <span className="sub">{c.dailyBudget ? 'תקציב ברמת הקמפיין' : c.lifetime ? 'תקציב כולל' : 'תקציב ברמת קבוצות המודעות'}</span>
              </div>
            </div>
            <Stats m={c.metrics} />
          </div>
          <div className="camp-controls">
            {c.dailyBudget !== null && <BudgetEditor id={c.id} value={c.dailyBudget} disabled={off} />}
            <EntityActions id={c.id} name={c.name} status={c.status} kindLabel="הקמפיין" disabled={off} />
          </div>

          {c.adsets.map((s) => (
            <div key={s.id} className="adset">
              <div className="adset-head">
                <div>
                  <h3><span className="lvl">קבוצת מודעות</span>{s.name}</h3>
                  <div className="row">
                    <Pill s={s.effective} />
                    <span className="sub">{s.ads.length === 1 ? 'מודעה אחת' : `${s.ads.length} מודעות`}</span>
                  </div>
                </div>
                <Stats m={s.metrics} />
              </div>
              <div className="camp-controls">
                {s.dailyBudget !== null && <BudgetEditor id={s.id} value={s.dailyBudget} disabled={off} />}
                <EntityActions id={s.id} name={s.name} status={s.status} kindLabel="קבוצת המודעות" disabled={off} />
              </div>
              <div className="ads">
                {s.ads.map((a) => (
                  <AdCard key={a.id} ad={a} disabled={off} />
                ))}
                <AddAdForm adsetId={s.id} adsetName={s.name} disabled={off} />
              </div>
            </div>
          ))}
        </section>
      ))}
    </main>
  );
}
