import Link from 'next/link';
import { ROLES, DEFAULT_BUSINESS } from '../../lib/roles.js';
import { PIPELINES } from '../../lib/pipelines.js';
import { aiConfig } from '../../lib/openai.js';
import BusinessProfile from '../components/BusinessProfile.js';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'הסוכנים – Wowindow' };


export default function TeamPage() {
  const aiReady = Boolean(aiConfig().key);
  return (
    <main className="wrap">
      <header className="header">
        <div>
          <h1>הסוכנים</h1>
          
        </div>
      </header>
      {!aiReady && <p className="note">חסר מפתח OpenAI (OPENAI_API_KEY).</p>}

      <BusinessProfile fallback={DEFAULT_BUSINESS} />


      <div className="agents9">
        {ROLES.map((r) => (
          <Link key={r.id} href={r.screen || `/team/${r.id}`} className="role-card">
            <span className="role-n">{r.n}</span>
            <b>{r.name}</b>
          </Link>
        ))}
      </div>

      <section className="stack" aria-labelledby="flows-h">
        <h2 id="flows-h" className="sec-h">תהליכים</h2>
        <div className="flow-cards">
          {PIPELINES.map((p) => (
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
