'use server';

import { aiConfig, explainAIError, AIError } from '../lib/openai.js';
import { runChief } from '../lib/chief.js';
import { setStatus, setBudget, archive, createCampaign } from './manage-actions.js';

import { createHash } from 'node:crypto';
import { verifyStoreAction, verifyStoreFresh } from '../lib/chief-store.js';
import { changeOrderStatus, markCommissionsPaid, saveProduct, saveCoupon } from './store-actions.js';

const noKey = () => ({ ok: false, message: explainAIError(new AIError('missing', 401)) });

export async function chiefAction(history, context) {
  if (!aiConfig().key) return noKey();
  const clean = (Array.isArray(history) ? history : []).filter((m) => m && (m.role === 'user' || m.role === 'assistant') && m.content);
  if (!clean.length || clean[clean.length - 1].role !== 'user') return { ok: false, message: 'אין שאלה.' };
  try {
    const out = await runChief(clean, { business: String(context?.business || '').slice(0, 850), workspace: context?.workspace === 'shop' ? 'shop' : 'services' });
    console.log(JSON.stringify({ audit: 'noa_chief', steps: out.steps.map((s) => s.label), pending: out.pending.length, at: new Date().toISOString() }));
    return { ok: true, ...out };
  } catch (err) {
    return { ok: false, message: explainAIError(err, 'noa_chief_failed') };
  }
}

// Runs a change the chief proposed, after the owner pressed "אשר". The manage actions re-check
// ownership, the daily cap and ALLOW_WRITES, exactly as if the owner did it by hand.
export async function executePending(approval, image) {
  try {
    const action = verifyStoreAction(approval);
    const id = String(action.id || '');
    const kind = action.kind;
    if (kind.startsWith('store_')) {
      await verifyStoreFresh(action);
      switch (kind) {
        case 'store_order': return changeOrderStatus(id, action.status);
        case 'store_product': return saveProduct(id, action.patch);
        case 'store_coupon': return saveCoupon(id, action.patch);
        case 'store_commissions': return markCommissionsPaid(id);
      }
    }
    switch (kind) {
      case 'pause': return setStatus(id, 'PAUSED');
      case 'activate': return setStatus(id, 'ACTIVE');
      case 'set_budget': return setBudget(id, Number(action.amount));
      case 'archive': return archive(id);
      case 'create_campaign': {
        if (typeof image !== 'string' || image.length > 3_200_000 ||
            !/^data:image\/(jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(image) ||
            createHash('sha256').update(image).digest('hex') !== action.imageHash) {
          return { ok:false, message:'התמונה חסרה או השתנתה. בקש הצעה חדשה.' };
        }
        const form = new FormData();
        for (const [key, value] of Object.entries(action.form)) form.set(key, String(value));
        form.set('image_data', image);
        return createCampaign(form);
      }
      default: return { ok:false, message:'פעולה לא מוכרת.' };
    }
  } catch(err) {
    return {ok:false,message:err?.message || 'לא ניתן לבצע את הפעולה.'};
  }
}
