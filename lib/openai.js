// Thin OpenAI client for the creative agent. Server-only: the key never reaches the browser.
const BASE = process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1';

export class AIError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

// Text models in order of preference. OpenAI retires models (gpt-5-mini was shut down on
// 11 Dec 2026), so a model that is retired or not available on the account is skipped and the
// next one is tried; the first one that works is remembered for this server instance.
const TEXT_MODELS = ['gpt-6.1-terra', 'gpt-5.6-terra', 'gpt-6-luna', 'gpt-5.6-luna'];
let workingTextModel = null;

const isModelUnavailable = (err) =>
  err instanceof AIError &&
  (err.status === 404 || ((err.status === 400 || err.status === 403) && /deprecat|retired|shut ?down|does not exist|model_not_found|do(es)? not have access|unsupported model|invalid model|model .{0,60}not (found|available)/i.test(err.message)));

// Runs `fn(model)` with the preferred text model, moving to the next one if OpenAI says the
// model is retired or unavailable. A model set in an env var is tried first.
async function withTextModel(preferred, fn) {
  const order = [...new Set([preferred, workingTextModel, ...TEXT_MODELS].filter(Boolean))];
  let lastErr;
  for (const model of order) {
    try {
      const out = await fn(model);
      if (workingTextModel !== model) {
        workingTextModel = model;
        console.log(JSON.stringify({ audit: 'noa_text_model', model }));
      }
      return out;
    } catch (err) {
      if (!isModelUnavailable(err)) throw err;
      console.error('noa_text_model_unavailable', model, err.message);
      lastErr = err;
    }
  }
  throw lastErr || new AIError('אין מודל טקסט זמין בחשבון OpenAI', 404);
}

export function aiConfig() {
  return {
    key: process.env.OPENAI_API_KEY || '',
    textModel: process.env.OPENAI_TEXT_MODEL || TEXT_MODELS[0],
    imageModel: process.env.OPENAI_IMAGE_MODEL || 'gpt-image-2',
  };
}

async function call(path, body, timeoutMs) {
  const { key } = aiConfig();
  if (!key) throw new AIError('OPENAI_API_KEY is not set', 401);
  const res = await fetch(`${BASE}${path}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
    cache: 'no-store',
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new AIError(data?.error?.message || `HTTP ${res.status}`, res.status);
  return data;
}

// Chat completion that must answer with JSON matching `schema`.
export async function chatJSON({ system, user, schema, name, timeoutMs = 100000 }) {
  const data = await withTextModel(process.env.OPENAI_TEXT_MODEL, (model) => call(
    '/chat/completions',
    {
      model,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
      response_format: { type: 'json_schema', json_schema: { name, strict: true, schema } },
    },
    timeoutMs
  ));
  const msg = data.choices?.[0]?.message;
  if (msg?.refusal) throw new AIError(`המודל סירב: ${msg.refusal}`, 400);
  try {
    return JSON.parse(msg?.content || '');
  } catch {
    throw new AIError('תשובה לא תקינה מהמודל', 502);
  }
}

// One model turn with tools available. Returns the assistant message (may contain tool_calls).
export async function chatTools({ messages, tools, toolChoice = 'auto', timeoutMs = 90000 }) {
  const data = await withTextModel(process.env.OPENAI_CHIEF_MODEL || process.env.OPENAI_TEXT_MODEL, (model) => call(
    '/chat/completions',
    // Newer reasoning models accept function tools on /chat/completions only with reasoning_effort 'none'.
    { model, messages, tools, tool_choice: toolChoice, reasoning_effort: 'none' },
    timeoutMs
  ));
  return data.choices?.[0]?.message || { role: 'assistant', content: '' };
}

// Turns any AI failure into a short Hebrew message for the screen, and logs it.
export function explainAIError(err, tag = 'noa_ai_failed') {
  console.error(tag, err?.status ?? '', err?.message ?? err);
  if (err instanceof AIError) {
    if (err.status === 401) return 'מפתח OpenAI חסר, לא תקין או בוטל. מעדכנים את OPENAI_API_KEY ב־Vercel ועושים Redeploy.';
    if (err.status === 429) return 'OpenAI: חריגה מהמכסה או שאין יתרה בחשבון. בודקים Billing ב־platform.openai.com.';
    if (err.status === 400 && /safety|policy|moderation/i.test(err.message)) return 'OpenAI חסמה את הבקשה בגלל מדיניות התוכן. נסה לנסח אחרת.';
    return `OpenAI החזירה שגיאה: ${err.message}`;
  }
  if (err?.name === 'TimeoutError') return 'OpenAI לא ענתה בזמן. נסה שוב.';
  return 'שגיאה בביצוע. נסה שוב.';
}

// Image models come and go on OpenAI accounts. Try the configured one first, then newer and older
// GPT Image models, and move on only when the account says the model does not exist.
const IMAGE_MODELS = ['gpt-image-2', 'gpt-image-2.5-flare', 'gpt-image-1.5', 'gpt-image-1-mini', 'gpt-image-1', 'dall-e-3'];
let workingImageModel = null;
const missingModel = (err) => err instanceof AIError && (err.status === 404 || /does not exist|model_not_found|not found|invalid model|unknown model/i.test(err.message));

// One square image, returned as a data URL. JPEG keeps it small enough to upload to Meta.
const SIZES = {
  square: { gpt: '1024x1024', dalle: '1024x1024' },
  portrait: { gpt: '1024x1536', dalle: '1024x1792' },
  landscape: { gpt: '1536x1024', dalle: '1792x1024' },
};

export async function makeImage(prompt, format = 'square', timeoutMs = 150000) {
  const size = SIZES[format] || SIZES.square;
  const configured = process.env.OPENAI_IMAGE_MODEL;
  const order = [...new Set([workingImageModel, configured, ...IMAGE_MODELS].filter(Boolean))];
  let lastErr;
  for (const model of order) {
    const gptImage = model.startsWith('gpt-image');
    const body = { model, prompt, size: gptImage ? size.gpt : size.dalle, n: 1 };
    if (gptImage) Object.assign(body, { quality: 'medium', output_format: 'jpeg', output_compression: 85 });
    else body.response_format = 'b64_json';
    try {
      const data = await call('/images/generations', body, timeoutMs);
      const b64 = data.data?.[0]?.b64_json;
      if (!b64) throw new AIError('לא התקבלה תמונה', 502);
      if (workingImageModel !== model) console.log(JSON.stringify({ audit: 'noa_image_model', model }));
      workingImageModel = model;
      return `data:image/${gptImage ? 'jpeg' : 'png'};base64,${b64}`;
    } catch (err) {
      lastErr = err;
      if (!missingModel(err)) throw err;
      console.warn('noa_image_model_missing', model);
    }
  }
  throw lastErr || new AIError('אין מודל תמונות זמין בחשבון OpenAI', 404);
}

// One Responses API turn with live web search. Returns the answer text and the pages it cited.
export async function searchWeb({ instructions, input, timeoutMs = 170000 }) {
  const data = await withTextModel(process.env.OPENAI_LEADS_MODEL || process.env.OPENAI_TEXT_MODEL, (model) => {
    const body = {
      model,
      instructions,
      input,
      tools: [{ type: 'web_search', user_location: { type: 'approximate', country: 'IL' } }],
    };
    // Reasoning models only search when reasoning is above "minimal".
    if (/^(gpt-[5-9]|o\d)/.test(model)) body.reasoning = { effort: 'low' };
    return call('/responses', body, timeoutMs);
  });
  const parts = (data.output || [])
    .filter((o) => o.type === 'message')
    .flatMap((o) => o.content || [])
    .filter((c) => c.type === 'output_text');
  const text = parts.map((c) => c.text).join('\n').trim();
  const sources = parts
    .flatMap((c) => c.annotations || [])
    .filter((a) => a.type === 'url_citation' && a.url)
    .map((a) => ({ url: a.url, title: a.title || '' }));
  if (!text) throw new AIError('החיפוש לא החזיר תשובה', 502);
  return { text, sources };
}
