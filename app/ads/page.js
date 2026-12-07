import { getConfig, missingConfig } from '../../lib/config.js';
import { loadDashboard, MetaError } from '../../lib/meta.js';
import { buildProposals } from '../../lib/noa.js';
import ProposalCard from '../components/ProposalCard.js';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'מנהל הקמפיינים – Wowindow' };

const ils = (n, digits = 0) =>
  n === null || n === undefined ? '—' : `₪${Number(n).toLocaleString('he-IL', { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
const int = (n) => Number(n || 0).toLocaleString('he-IL');
const dm = (iso) => iso.slice(5).split('-').reverse().join('.');

const STATUS = {
  ACTIVE: ['פעיל', 'ok'],
  PAUSED: ['מושהה', ''],
  CAMPAIGN_PAUSED: ['מושהה', ''],
  ADSET_PAUSED: ['מושהה', ''],
  IN_PROCESS: ['בעיבוד', 'warn'],
  PENDING_REVIEW: ['בבדיקת Meta', 'warn'],
  WITH_ISSUES: ['יש בעיה', 'bad'],
};
const ACCOUNT_STATUS = { 1: ['חשבון פעיל', 'ok'], 2: ['חשבון מושבת', 'bad'], 3: ['חוב פתוח', 'bad'], 7: ['בבדיקה', 'warn'], 9: ['תקופת חסד', 'warn'], 101: ['סגור', 'bad'] };

function Setup({ missing }) {
  return (
    <main className="setup">
      <h1>מנהל הקמפיינים עוד לא מחובר ל־Meta</h1>
      <p>חסרים משתני הסביבה האלה. מוסיפים אותם ב־Vercel ← Project ← Settings ← Environment Variables, ואז Redeploy:</p>
      <ul>
        {missing.map((m) => (
          <li key={m}>
            <code>{m}</code>
          </li>
        ))}
      </ul>
    </main>
  );
}

function ErrorView({ message }) {
  return (
    <main className="setup">
      <h1>Meta לא החזירה נתונים</h1>
      <p>{message}</p>
      <p className="sub">הסיבות הנפוצות: הטוקן בוטל או שגוי, ה־App Secret לא תואם לאפליקציה, או ש־System User לא משויך לחשבון המודעות.</p>
    </main>
  );
}

export default async function Page() {
  const cfg = getConfig();
  const missing = missingConfig(cfg);
  if (missing.length) return <Setup missing={missing} />;

  let data;
  try {
    data = await loadDashboard(cfg);
  } catch (err) {
    console.error('dashboard_load_failed', err instanceof MetaError ? `${err.code}: ${err.message}` : err);
    return <ErrorView message={err instanceof MetaError ? err.message : 'שגיאה בטעינת הנתונים.'} />;
  }

  const { proposals, notes, benchmark, benchmarkLabel } = buildProposals(data, cfg);
  const [accLabel, accTone] = ACCOUNT_STATUS[data.account.status] || ['סטטוס לא ידוע', 'warn'];
  const maxSpend = Math.max(1, ...data.daily.map((d) => d.spend));
  const totalLeads14 = data.daily.reduce((s, d) => s + d.leads, 0);
  const capPct = Math.min(100, Math.round((data.totalDailyBudget / cfg.maxTotalDailyBudget) * 100));

  return (
    <main className="wrap">
      <header className="header">
        <div>
          <h1>סקירה והצעות</h1>
          {data.account.name && <p className="meta">{data.account.name}, חשבון Meta Ads{data.account.currency ? ` ב־${data.account.currency}` : ''}</p>}
        </div>
        <div className="end">
          <span className={`pill ${accTone}`}>
            <span className="dot" />
            {accLabel}
          </span>
          <div className="cap" title="סך התקציב היומי הפעיל מול התקרה שהוגדרה">
            <span>תקציב יומי פעיל <b className="num">{ils(data.totalDailyBudget)}</b> מתוך {ils(cfg.maxTotalDailyBudget)}</span>
            <i><s style={{ width: `${capPct}%` }} /></i>
          </div>
        </div>
      </header>

      {!cfg.allowWrites && (
        <p className="note">מצב הצעות בלבד: הסוכן קורא נתונים ומציע שינויים, אבל אי אפשר לאשר אותם. להפעלה מגדירים ALLOW_WRITES=true ב־Vercel.</p>
      )}

      <section className="kpis" aria-label="מדדים">
        <div className="kpi">
          <span className="label">הוצאה היום</span>
          <span className="value num">{ils(data.today.spend)}</span>
          <span className="hint">{int(data.today.leads)} לידים היום</span>
        </div>
        <div className="kpi">
          <span className="label">הוצאה, 7 ימים</span>
          <span className="value num">{ils(data.week.spend)}</span>
          <span className="hint">{int(data.week.impressions)} חשיפות</span>
        </div>
        <div className="kpi">
          <span className="label">לידים, 7 ימים</span>
          <span className="value num">{int(data.week.leads)}</span>
          <span className="hint">{int(totalLeads14)} ב־14 ימים</span>
        </div>
        <div className="kpi">
          <span className="label">עלות לליד, 7 ימים</span>
          <span className="value num">{ils(data.week.cpl, 1)}</span>
          <span className="hint">{cfg.targetCpl ? `יעד: ${ils(cfg.targetCpl)}` : 'אין יעד מוגדר'}</span>
        </div>
        <div className="kpi">
          <span className="label">אחוז הקלקה, 7 ימים</span>
          <span className="value num">{data.week.ctr.toFixed(2)}%</span>
          <span className="hint">{int(data.week.clicks)} הקלקות</span>
        </div>
      </section>

      <section className="queue" aria-labelledby="prop-h">
        <div className="queue-head">
          <h2 id="prop-h">מחכה לאישור שלך{proposals.length > 0 && <span className="count">{proposals.length}</span>}</h2>
          <p className="sub">
            {benchmark ? `ההשוואה היא לעלות לליד של ${benchmarkLabel}: ${ils(benchmark, 1)}.` : 'עוד אין לידים להשוואה. הסוכן מחכה לנתונים.'} שינוי תקציב מקסימלי: {cfg.maxChangePct}%.
          </p>
        </div>
        {proposals.length ? (
          <div className="queue-list">
            {proposals.map((p) => <ProposalCard key={`${p.entityId}-${p.kind}`} proposal={p} allowWrites={cfg.allowWrites} />)}
          </div>
        ) : (
          <p className="empty">אין כרגע שינויים להציע. כל הקמפיינים בטווח.</p>
        )}
      </section>

      <div className="cols">
        <section className="panel main" aria-labelledby="chart-h">
          <h2 id="chart-h">
            הוצאה יומית, 14 ימים <span className="sub">המספר מעל עמודה הוא מספר הלידים</span>
          </h2>
          {data.daily.length ? (
            <>
              <div className="chart" role="img" aria-label="הוצאה יומית ב־14 הימים האחרונים">
                {data.daily.map((d, i) => (
                  <div
                    key={d.date}
                    className={`bar${i === data.daily.length - 1 ? ' today' : ''}`}
                    style={{ height: `${Math.max(2, (d.spend / maxSpend) * 100)}%` }}
                    title={`${dm(d.date)}: ${ils(d.spend)}, ${d.leads} לידים`}
                  >
                    {d.leads > 0 && <span>{d.leads}</span>}
                  </div>
                ))}
              </div>
              <div className="chart-x">
                <span>{dm(data.daily[0].date)}</span>
                <span>היום</span>
              </div>
            </>
          ) : (
            <p className="empty">אין עדיין הוצאה ב־14 הימים האחרונים.</p>
          )}
        </section>

        <section className="panel side" aria-labelledby="notes-h">
          <h2 id="notes-h">שווה לדעת</h2>
          {notes.length > 0 ? (
            <ul className="notes">
              {notes.map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ul>
          ) : (
            <p className="empty">אין כרגע משהו חריג בחשבון.</p>
          )}
        </section>
      </div>

      <section className="panel" aria-labelledby="camp-h">
        <h2 id="camp-h">
          קמפיינים <span className="sub">7 ימים אחרונים</span>
        </h2>
        {data.campaigns.length ? (
          <div className="table-box">
            <table>
              <thead>
                <tr>
                  <th>קמפיין</th>
                  <th>סטטוס</th>
                  <th className="n">תקציב יומי</th>
                  <th className="n">הוצאה</th>
                  <th className="n">לידים</th>
                  <th className="n">עלות לליד</th>
                  <th className="n">הקלקה</th>
                </tr>
              </thead>
              <tbody>
                {data.campaigns.map((c) => {
                  const [label, tone] = STATUS[c.status] || [c.status, ''];
                  return (
                    <tr key={c.id}>
                      <td className="name">
                        {c.name}
                        <span className="small">{c.cbo ? 'תקציב ברמת קמפיין' : 'תקציב ברמת קבוצת מודעות'}</span>
                      </td>
                      <td>
                        <span className={`pill ${tone}`}><span className="dot" />{label}</span>
                      </td>
                      <td className="n">{c.dailyBudget ? ils(c.dailyBudget) : c.hasLifetimeBudget ? 'כולל' : '—'}</td>
                      <td className="n">{ils(c.spend)}</td>
                      <td className="n">{int(c.leads)}</td>
                      <td className="n">{ils(c.cpl, 1)}</td>
                      <td className="n">{c.impressions ? `${c.ctr.toFixed(2)}%` : '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="empty">אין קמפיינים בחשבון. קמפיין שתיצור יופיע כאן.</p>
        )}
      </section>
    </main>
  );
}
