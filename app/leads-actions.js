'use server';

import { aiConfig, explainAIError, AIError } from '../lib/openai.js';
import { huntLeads, writeOpener } from '../lib/leads.js';
import { clip } from '../lib/creative.js';

// The lead hunter: searches the web for businesses that fit, and drafts a first message. It never contacts anyone itself.

const noKey = () => ({ ok: false, message: explainAIError(new AIError('missing', 401), 'noa_leads_failed') });

export async function huntAction(input) {
  if (!aiConfig().key) return noKey();
  if (clip(input?.segment, 600).length < 3) return { ok: false, message: 'כתוב את מי לחפש.' };
  try {
    const leads = await huntLeads(input);
    console.log(JSON.stringify({ audit: 'noa_leads', action: 'hunt', found: leads.length, at: new Date().toISOString() }));
    if (!leads.length) return { ok: false, message: 'לא נמצאו עסקים עם פרטי קשר. נסה תחום רחב יותר או אזור אחר.' };
    return { ok: true, leads };
  } catch (err) {
    return { ok: false, message: explainAIError(err, 'noa_leads_failed') };
  }
}

export async function openerAction({ business, lead }) {
  if (!aiConfig().key) return noKey();
  if (!clip(lead?.name, 160)) return { ok: false, message: 'חסר שם העסק.' };
  try {
    const r = await writeOpener({ business, lead });
    return { ok: true, message: clip(r.message, 800), call: clip(r.call, 800) };
  } catch (err) {
    return { ok: false, message: explainAIError(err, 'noa_leads_failed') };
  }
}
