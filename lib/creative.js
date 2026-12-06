import { chatJSON } from './openai.js';

// Creative agent core: turns a brief into ad concepts. Used by the creative screen and by the chief agent.

export const CTAS = ['LEARN_MORE', 'CONTACT_US', 'GET_QUOTE', 'SIGN_UP', 'APPLY_NOW', 'BOOK_NOW', 'SHOP_NOW', 'GET_OFFER'];
export const TONES = { pro: 'מקצועי ואמין', warm: 'חם ואישי', direct: 'ישיר ומכירתי', premium: 'יוקרתי ומוקפד' };
const GOALS = {
  OUTCOME_TRAFFIC: 'להביא כמה שיותר כניסות לאתר',
  OUTCOME_LEADS: 'שאנשים ישאירו פרטים לקבלת הצעת מחיר',
  OUTCOME_AWARENESS: 'שכמה שיותר אנשים באזור יכירו את המותג',
};

const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['concepts'],
  properties: {
    concepts: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['angle', 'message', 'headline', 'description', 'cta', 'image_prompt'],
        properties: {
          angle: { type: 'string' },
          message: { type: 'string' },
          headline: { type: 'string' },
          description: { type: 'string' },
          cta: { type: 'string', enum: CTAS },
          image_prompt: { type: 'string' },
        },
      },
    },
  },
};

const SYSTEM = `You are the creative agent on a small Israeli business's marketing team. You write Facebook and Instagram ads.
Write all ad copy in natural, fluent Israeli Hebrew — the way a good Israeli copywriter writes, never like a translation.
For each concept:
- message (primary text): up to about 350 characters. The first line is a hook. You may use one or two line breaks and at most two emojis.
- headline: up to 40 characters.
- description: up to 30 characters, or an empty string.
- cta: the button from the allowed list that best fits the goal.
- angle: a 2–4 word Hebrew label for the concept's angle.
- image_prompt: in English. A photorealistic advertising photo for this concept: scene, subject, lighting, composition, square 1:1 framing. No text, letters, numbers, logos or watermarks anywhere in the image. Israeli setting and people where relevant.
Every concept must take a clearly different angle (for example: a problem the customer has, the main benefit, trust and experience, the offer).
Follow Meta's advertising policies: never assert or imply personal attributes of the reader (no "אתה סובל מ..." or "בגלל שאתה..."), no exaggerated or unverifiable claims, and no prices, discounts, guarantees or deadlines unless the brief states them. No fake urgency.`;

export const clip = (v, n) => String(v || '').trim().slice(0, n);

export async function writeConcepts(input) {
  const offer = clip(input?.offer, 1500);
  if (!offer) throw new Error('missing offer');
  const count = Math.min(4, Math.max(1, Number(input?.count) || 3));
  const user = [
    `על העסק: ${clip(input?.business, 1500) || 'לא צוין'}`,
    `מה מפרסמים: ${offer}`,
    `קהל: ${clip(input?.audience, 600) || 'לא צוין — כל ישראל, גילאי 25–65'}`,
    `טון: ${TONES[input?.tone] || TONES.pro}`,
    `מטרת המודעה: ${GOALS[input?.objective] || GOALS.OUTCOME_TRAFFIC}`,
    `כתוב בדיוק ${count} קונספטים שונים.`,
  ].join('\n');
  const out = await chatJSON({ system: SYSTEM, user, schema: SCHEMA, name: 'ad_concepts' });
  const concepts = (out.concepts || []).slice(0, count).map((c) => ({
    angle: clip(c.angle, 60),
    message: clip(c.message, 2000),
    headline: clip(c.headline, 255),
    description: clip(c.description, 255),
    cta: CTAS.includes(c.cta) ? c.cta : 'LEARN_MORE',
    imagePrompt: clip(c.image_prompt, 2000),
  }));
  console.log(JSON.stringify({ audit: 'noa_creative', action: 'concepts', count: concepts.length, at: new Date().toISOString() }));
  return concepts;
}
