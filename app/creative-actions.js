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
    const concepts = await writeConcepts({ ...input, count: 1 });
    if (!concepts.length) return { ok: false, message: 'לא התקבלו קונספטים. נסה שוב.' };
    return { ok: true, concepts: concepts.slice(0, 1) };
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

const STYLES = {
  photo: 'Photorealistic professional photograph, natural light, sharp detail, shot on a full-frame camera.',
  ad: 'Clean, bright commercial advertising photo with an uncluttered background and space for copy.',
  lifestyle: 'Warm, authentic lifestyle photo of real people in a real Israeli home or street setting.',
  illustration: 'Modern flat vector illustration, clean shapes, limited harmonious palette.',
  render: 'High-end 3D product render, studio lighting, soft shadows.',
};

// A free-form image from the creative agent: the user's description (any language) plus a style.
export async function createImage({ description, style, format, business } = {}) {
  if (!aiConfig().key) return noKey();
  const d = clip(description, 1500);
  if (!d) return { ok: false, message: 'תאר מה צריך להיות בתמונה.' };
  const ctx = clip(business, 400);
  const prompt = [
    `Image request (may be written in Hebrew): ${d}`,
    ctx ? `Business context: ${ctx}` : '',
    STYLES[style] || STYLES.photo,
    'No text, letters, numbers, logos or watermarks in the image.',
  ].filter(Boolean).join('\n\n');
  try {
    const image = await makeImage(prompt, format);
    console.log(JSON.stringify({ audit: 'noa_creative', action: 'free_image', style, format, at: new Date().toISOString() }));
    return { ok: true, image };
  } catch (err) { return { ok: false, message: explainAIError(err, 'noa_creative_failed') }; }
}
