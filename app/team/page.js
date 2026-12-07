import Link from 'next/link';
import { ROLES, DEFAULT_BUSINESS } from '../../lib/roles.js';
import { PIPELINES } from '../../lib/pipelines.js';
import { roleByN } from '../../lib/roles.js';
import { aiConfig } from '../../lib/openai.js';
import BusinessProfile from '../components/BusinessProfile.js';

export const dynamic = 'force-dynamic';
export const metadata = { title: '9 הסוכנים – Wowindow' };

function RoleTags({ role }) {
  return (
    <span className="tags">
      {role.screen && <span className="tag ok">מסך מלא</span>}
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
          <h1>9 הסוכנים</h1>
          <p className="lead">סוכן העל מפעיל את כולם, ואפשר גם לפתוח כל סוכן ישירות. כל סוכן מכין עבודה ומחזיר אותה אליך; מה ששולח הודעה, מוציא כסף או מתחייב — מסומן לאישור שלך.</p>
        </div>
      </header>
      {!aiReady && <p className="note">חסר מפתח OpenAI. מוסיפים ב־Vercel משתנה בשם OPENAI_API_KEY ועושים Redeploy.</p>}

      <BusinessProfile fallback={DEFAULT_BUSINESS} />


      <div className="agents9">
        {ROLES.map((r) => (
          <Link key={r.id} href={`/team/${r.id}`} className="role-card">
            <span className="role-n">{r.n}</span>
            <b>{r.name}</b>
            <span className="role-does">{r.does}</span>
            <RoleTags role={r} />
          </Link>
        ))}
      </div>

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
    </main>
  );
}
