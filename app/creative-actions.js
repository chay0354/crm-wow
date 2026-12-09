'use server';

import { aiConfig, makeImage, explainAIError, AIError } from '../lib/openai.js';
import { writeConcepts, clip } from '../lib/creative.js';

// The creative agent: writes ad concepts and makes images. It never publishes anything itself —
// publishing goes through the same Meta actions as the manual screens (addAd / createCampaign).

const noKey = () => ({ ok: false, message: explainAIError(new AIError('missing', 401), 'noa_creative_failed') });

export async function generateConcepts(input) {
  if (!aiConfig().key) return noKey();
  if (!clip(input?.offer, 10)) return { ok: false, message: 'כתוב מה מפרסמים.' };
  try {
    const concepts = await writeConcepts(input);
    if (!concepts.length) return { ok: false, message: 'לא התקבלו קונספטים. נסה שוב.' };
    return { ok: true, concepts };
  } catch (err) {
    return { ok: false, message: explainAIError(err, 'noa_creative_failed') };
  }
}

export async function generateImage(prompt) {
  if (!aiConfig().key) return noKey();
  const p = clip(prompt, 2000);
  if (!p) return { ok: false, message: 'חסר תיאור לתמונה.' };
  try {
    const image = await makeImage(`${p}\n\nNo text, letters, numbers, logos or watermarks in the image.`);
    console.log(JSON.stringify({ audit: 'noa_creative', action: 'image', at: new Date().toISOString() }));
    return { ok: true, image };
  } catch (err) {
    return { ok: false, message: explainAIError(err, 'noa_creative_failed') };
  }
}
