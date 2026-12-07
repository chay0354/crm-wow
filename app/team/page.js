import Link from 'next/link';
import { DEPARTMENTS, ROLES, DEFAULT_BUSINESS } from '../../lib/roles.js';
import { PIPELINES } from '../../lib/pipelines.js';
import { roleByN } from '../../lib/roles.js';
import { aiConfig } from '../../lib/openai.js';
import BusinessProfile from '../components/BusinessProfile.js';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'הצוות – 50 תפקידים – Wowindow' };

function RoleTags({ role }) {
  return (
    <span className="tags">
      {role.screen && <span className="tag ok">מסך מלא</span>}
      {role.mode === 'web' && <span className="tag">חיפוש ברשת</span>}
      {role.meta && <span className="tag">נתוני Meta</span>}
    </span>
  );
}

export default function TeamPage() {
  const aiReady = Boolean(aiConfig().key);
  return (
    <main className="wrap">
      <header className="header">
        <div>
          <h1>הצוות</h1>
          <p className="lead">{ROLES.length} תפקידי AI ב־{DEPARTMENTS.length} מחלקות. כל תפקיד מכין עבודה ומחזיר אותה אליך; מה ששולח הודעה, מוציא כסף או מתחייב — מסומן לאישור שלך.</p>
        </div>
      </header>
      {!aiReady && <p className="note">חסר מפתח OpenAI. מוסיפים ב־Vercel משתנה בשם OPENAI_API_KEY ועושים Redeploy.</p>}

      <BusinessProfile fallback={DEFAULT_BUSINESS} />

      <section className="stack" aria-labelledby="flows-h">
        <h2 id="flows-h" className="sec-h">תהליכים — כמה סוכנים ברצף</h2>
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

      {DEPARTMENTS.map((d, i) => (
        <section key={d.id} id={d.id} className="dept" aria-labelledby={`d-${d.id}`}>
          <div className="dept-head">
            <span className="dept-n">{i + 1}</span>
            <div>
              <h2 id={`d-${d.id}`}>{d.name}</h2>
              <p className="sub">{d.blurb}</p>
            </div>
          </div>
          <div className="role-grid">
            {d.roles.map((r) => (
              <Link key={r.id} href={`/team/${r.id}`} className="role-card">
                <span className="role-n">{r.n}</span>
                <b>{r.name}</b>
                <span className="role-does">{r.does}</span>
                <RoleTags role={r} />
              </Link>
            ))}
          </div>
        </section>
      ))}
    </main>
  );
}
