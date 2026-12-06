'use server';

import { aiConfig, explainAIError, AIError } from '../lib/openai.js';
import { runChief } from '../lib/chief.js';
import { setStatus, setBudget, archive } from './manage-actions.js';

const noKey = () => ({ ok: false, message: explainAIError(new AIError('missing', 401)) });

export async function chiefAction(history, context) {
  if (!aiConfig().key) return noKey();
  const clean = (Array.isArray(history) ? history : []).filter((m) => m && (m.role === 'user' || m.role === 'assistant') && m.content);
  if (!clean.length || clean[clean.length - 1].role !== 'user') return { ok: false, message: 'אין שאלה.' };
  try {
    const out = await runChief(clean, { business: String(context?.business || '').slice(0, 1000) });
    console.log(JSON.stringify({ audit: 'noa_chief', steps: out.steps.map((s) => s.label), pending: out.pending.length, at: new Date().toISOString() }));
    return { ok: true, ...out };
  } catch (err) {
    return { ok: false, message: explainAIError(err, 'noa_chief_failed') };
  }
}

// Runs a change the chief proposed, after the owner pressed "אשר". The manage actions re-check
// ownership, the daily cap and ALLOW_WRITES, exactly as if the owner did it by hand.
export async function executePending(action) {
  const id = String(action?.id || '');
  switch (action?.kind) {
    case 'pause':
      return setStatus(id, 'PAUSED');
    case 'activate':
      return setStatus(id, 'ACTIVE');
    case 'set_budget':
      return setBudget(id, Number(action.amount));
    case 'archive':
      return archive(id);
    default:
      return { ok: false, message: 'פעולה לא מוכרת.' };
  }
}
