import { getConfig, missingConfig } from '../../lib/config.js';
import { loadTree } from '../../lib/tree.js';
import { aiConfig } from '../../lib/openai.js';
import CreativeStudio from '../components/CreativeStudio.js';

export const dynamic = 'force-dynamic';
// Image generation can take close to a minute; server actions on this page share this limit.
export const maxDuration = 180;
export const metadata = { title: 'סוכן הקריאייטיב – Wowindow' };

export default async function CreativePage() {
  const cfg = getConfig();
  const missing = missingConfig(cfg);
  const aiReady = Boolean(aiConfig().key);

  let adsets = [];
  if (!missing.length) {
    const tree = await loadTree(cfg).catch(() => null);
    adsets = (tree?.campaigns || []).flatMap((c) => c.adsets.map((s) => ({ id: s.id, label: `${c.name} › ${s.name}` })));
  }

  return (
    <main className="wrap">
      <header className="page-head">
        <h1>סוכן הקריאייטיב</h1>
        <p className="lead">כותב מודעות ויוצר תמונות לפי בריף. שום דבר לא עולה לפרסום בלי שתלחץ, וקמפיין חדש תמיד נוצר מושהה.</p>
      </header>
      {!aiReady && (
        <div className="banner readonly">
          חסר מפתח OpenAI. מוסיפים ב־Vercel ← Settings ← Environment Variables משתנה בשם OPENAI_API_KEY, ועושים Redeploy.
        </div>
      )}
      {missing.length > 0 && <div className="banner readonly">החיבור ל־Meta לא מוגדר ({missing.join(', ')}), אז אפשר ליצור מודעות אבל לא להעלות אותן.</div>}
      {!cfg.allowWrites && <div className="banner readonly">שינויים בפרסום כבויים (ALLOW_WRITES). אפשר ליצור מודעות, אבל לא להעלות אותן.</div>}
      <CreativeStudio adsets={adsets} aiReady={aiReady} canPublish={cfg.allowWrites && !missing.length} maxBudget={cfg.maxTotalDailyBudget} />
    </main>
  );
}
