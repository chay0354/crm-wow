import Link from 'next/link';
import { notFound } from 'next/navigation';
import { roleById, DEPARTMENTS } from '../../../lib/roles.js';
import { aiConfig } from '../../../lib/openai.js';
import RoleRunner from '../../components/RoleRunner.js';

export const dynamic = 'force-dynamic';
// Roles that search the web can take up to two minutes; server actions on this page share this limit.
export const maxDuration = 300;

export async function generateMetadata({ params }) {
  const role = roleById((await params).role);
  return { title: role ? `${role.name} – Wowindow` : 'הצוות – Wowindow' };
}

export default async function RolePage({ params }) {
  const role = roleById((await params).role);
  if (!role) notFound();
  const dept = DEPARTMENTS.find((d) => d.id === role.dept);
  const aiReady = Boolean(aiConfig().key);
  return (
    <main className="wrap">
      <nav className="crumbs" aria-label="מיקום">
        <Link href="/team">הצוות</Link><span aria-hidden="true">›</span><Link href={`/team#${dept.id}`}>{dept.name}</Link>
      </nav>
      <header className="header">
        <div>
          <h1><span className="h-n">{role.n}</span>{role.name}</h1>
          <p className="lead">{role.does}</p>
        </div>
        {role.screen && (
          <div className="end"><Link href={role.screen} className="chip go">למסך המלא של הסוכן ←</Link></div>
        )}
      </header>
      {!aiReady && <p className="note">חסר מפתח OpenAI. מוסיפים ב־Vercel משתנה בשם OPENAI_API_KEY ועושים Redeploy.</p>}
      <RoleRunner role={role} aiReady={aiReady} />
    </main>
  );
}
