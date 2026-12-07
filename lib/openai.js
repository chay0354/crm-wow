// Thin OpenAI client for the agents. Server-only: the key never reaches the browser.
const BASE = process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1';

export class AIError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

export function aiConfig() {
  return {
    key: process.env.OPENAI_API_KEY || '',
    textModel: process.env.OPENAI_TEXT_MODEL || 'gpt-5-mini',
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
export async function chatJSON({ system, user, schema, name }) {
  const { textModel } = aiConfig();
  const data = await call(
    '/chat/completions',
    {
      model: textModel,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
      response_format: { type: 'json_schema', json_schema: { name, strict: true, schema } },
    },
    100000
  );
  const msg = data.choices?.[0]?.message;
  if (msg?.refusal) throw new AIError(`המודל סירב: ${msg.refusal}`, 400);
  try {
    return JSON.parse(msg?.content || '');
  } catch {
    throw new AIError('תשובה לא תקינה מהמודל', 502);
  }
}

// One model turn with tools available. Returns the assistant message (may contain tool_calls).
export async function chatTools({ messages, tools }) {
  const { textModel } = aiConfig();
  const data = await call(
    '/chat/completions',
    { model: process.env.OPENAI_CHIEF_MODEL || textModel, messages, tools, tool_choice: 'auto' },
    120000
  );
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
