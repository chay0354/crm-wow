import { aiConfig } from '../../lib/openai.js';
import LeadHunter from '../components/LeadHunter.js';

export const dynamic = 'force-dynamic';
// A web search for leads can take up to two minutes; server actions on this page share this limit.
export const maxDuration = 300;
export const metadata = { title: 'סוכן צייד הלידים – Wowindow' };

export default function LeadsPage() {
  const aiReady = Boolean(aiConfig().key);
  return (
    <main className="wrap">
      <header className="header">
        <div>
          <h1>סוכן צייד הלידים</h1>
          <p className="lead">מוצא עסקים שיכולים להיות לקוחות שלך, מסביר למה כל אחד מתאים, ומנסח פנייה ראשונה. הוא לא פונה לאף אחד בעצמו.</p>
        </div>
      </header>
      {!aiReady && <p className="note">חסר מפתח OpenAI. מוסיפים ב־Vercel משתנה בשם OPENAI_API_KEY ועושים Redeploy.</p>}
      <LeadHunter aiReady={aiReady} />
    </main>
  );
}
