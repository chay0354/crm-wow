import { chatJSON, searchWeb } from './openai.js';
import { clip } from './creative.js';

// Lead hunter core: finds businesses that could buy from us, using live web search.
// Businesses only, with the contact details they publish themselves. Used by the leads screen and the chief agent.

const FIELDS = ['name', 'category', 'city', 'address', 'phone', 'email', 'website', 'why', 'fit', 'source'];

const LEAD = {
  type: 'object',
  additionalProperties: false,
  required: FIELDS,
  properties: {
    name: { type: 'string' },
    category: { type: 'string' },
    city: { type: 'string' },
    address: { type: 'string' },
    phone: { type: 'string' },
    email: { type: 'string' },
    website: { type: 'string' },
    why: { type: 'string' },
    fit: { type: 'string', enum: ['hot', 'warm'] },
    source: { type: 'string' },
  },
};
const SCHEMA = { type: 'object', additionalProperties: false, required: ['leads'], properties: { leads: { type: 'array', items: LEAD } } };

const SEARCH_RULES = `You are the lead hunter on a small Israeli business's sales team. You find real businesses and organisations in Israel that are likely to buy from this business, using web search.
Rules:
- Only businesses, companies, institutions and public bodies. Never private individuals, and never a person's private phone or email.
- Use only contact details the business itself publishes (its website, its Google or directory listing). Never guess or invent a phone, email or address; leave it empty when you did not see it.
- Every lead must be a real place you found in search results, with the page you found it on as "source".
- Prefer leads with a phone number. Skip chains' head offices unless the segment calls for them.
- "why": one short Hebrew sentence on why this lead fits, based on what you saw (size, type of building, something specific).
- "fit": "hot" when the need is obvious and concrete, otherwise "warm".
- Names, categories, cities and "why" in Hebrew; keep a business's own name as it appears.
Answer with JSON only, no prose before or after: {"leads":[{"name","category","city","address","phone","email","website","why","fit","source"}]}`;

function parseLeads(text) {
  const raw = text.replace(/^[\s\S]*?```(?:json)?/i, '').replace(/```[\s\S]*$/, '');
  for (const candidate of [raw, text]) {
    const start = candidate.indexOf('{');
    const end = candidate.lastIndexOf('}');
    if (start < 0 || end <= start) continue;
    try {
      const data = JSON.parse(candidate.slice(start, end + 1));
      if (Array.isArray(data?.leads)) return data.leads;
    } catch {}
  }
  return null;
}

const cleanPhone = (p) => clip(p, 40).replace(/[^\d+\-\s()]/g, '').trim();
const cleanUrl = (u) => {
  const s = clip(u, 400);
  return /^https?:\/\//i.test(s) ? s : s && /^[\w.-]+\.[a-z]{2,}/i.test(s) ? `https://${s}` : '';
};

function normalise(list, sources) {
  const seen = new Set();
  const cited = sources.map((s) => s.url);
  return (list || [])
    .map((l) => ({
      name: clip(l?.name, 160),
      category: clip(l?.category, 80),
      city: clip(l?.city, 60),
      address: clip(l?.address, 200),
      phone: cleanPhone(l?.phone),
      email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clip(l?.email, 120)) ? clip(l.email, 120) : '',
      website: cleanUrl(l?.website),
      why: clip(l?.why, 300),
      fit: l?.fit === 'hot' ? 'hot' : 'warm',
      source: cleanUrl(l?.source) || cited[0] || '',
    }))
    .filter((l) => {
      if (!l.name || (!l.phone && !l.email && !l.website)) return false;
      const key = `${l.name}|${l.phone}`.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

export async function huntLeads({ business, segment, area, count = 10, exclude = [] }) {
  const n = Math.min(20, Math.max(3, Number(count) || 10));
  const skip = (Array.isArray(exclude) ? exclude : []).map((x) => clip(x, 120)).filter(Boolean).slice(0, 80);
  const input = [
    `About our business: ${clip(business, 1500) || 'not given; infer from the segment.'}`,
    `Who to look for: ${clip(segment, 600)}`,
    `Area: ${clip(area, 200) || 'anywhere in Israel'}`,
    `Find up to ${n} leads.`,
    skip.length ? `Already on our list, do not return these again: ${skip.join('; ')}` : '',
  ].filter(Boolean).join('\n');

  const { text, sources } = await searchWeb({ instructions: SEARCH_RULES, input });
  let list = parseLeads(text);
  if (!list) {
    // The search answered in prose: turn it into the structure without adding anything.
    const data = await chatJSON({
      name: 'leads',
      schema: SCHEMA,
      system: 'Convert the research notes into the JSON structure. Use only facts that appear in the notes; leave a field empty when it is missing. Hebrew for category, city and why.',
      user: `${text}\n\nSources:\n${sources.map((s) => s.url).join('\n')}`,
    });
    list = data.leads;
  }
  return normalise(list, sources).slice(0, n);
}

const OPENER = {
  type: 'object',
  additionalProperties: false,
  required: ['message', 'call'],
  properties: { message: { type: 'string' }, call: { type: 'string' } },
};

export async function writeOpener({ business, lead }) {
  return chatJSON({
    name: 'opener',
    schema: OPENER,
    system: `You write first-contact outreach for a small Israeli business, in natural Israeli Hebrew, never like a translation.
- message: a WhatsApp message of up to about 300 characters. Polite, specific to this lead, says who we are in one line, and asks whether they are open to hearing an offer. It is the first message, so it asks for permission rather than pushing a sale. No emojis beyond one, no exclamation marks in a row.
- call: a phone opener of 2–3 short sentences the owner can say when someone picks up.
Never invent facts about the lead or about our business beyond what is given.`,
    user: `Our business: ${clip(business, 1500) || 'not given'}\nLead: ${lead.name} (${lead.category}, ${lead.city}). Why they fit: ${lead.why}`,
  });
}
