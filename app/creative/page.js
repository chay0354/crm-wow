import { getConfig, missingConfig } from '../../lib/config.js';
import { loadTree } from '../../lib/tree.js';
import { aiConfig } from '../../lib/openai.js';
import CreativeStudio from '../components/CreativeStudio.js';

export const dynamic = 'force-dynamic';
// Image generation can take close to a minute; server actions on this page share this limit.
export const maxDuration = 180;
export const metadata = { title: 'סוכן הקריאייטיב – Wowindow' };

export default async function CreativePage({ searchParams }) {
  const workspace = (await searchParams)?.workspace === 'shop' ? 'shop' : 'services';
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
      <header className="header">
        <div>
        <h1>סוכן הקריאייטיב</h1>
        </div>
      </header>
      {!aiReady && (
        <div className="note">
          חסר מפתח OpenAI (OPENAI_API_KEY).
        </div>
      )}
      {missing.length > 0 && <div className="note">Meta לא מחובר — אפשר ליצור, לא להעלות.</div>}
      {!cfg.allowWrites && <div className="note">העלאה כבויה (ALLOW_WRITES).</div>}
      <CreativeStudio key={workspace} workspace={workspace} adsets={adsets} aiReady={aiReady} canPublish={cfg.allowWrites && !missing.length} maxBudget={cfg.maxTotalDailyBudget} />
    </main>
  );
}
