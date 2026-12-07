import { chatJSON, searchWeb } from './openai.js';
import { getConfig, missingConfig } from './config.js';
import { loadDashboard } from './meta.js';
import { clip } from './creative.js';
import { ROLES, roleById, roleByN, DEFAULT_BUSINESS } from './roles.js';

// Runs one of the 50 roles. Every role answers in the same shape, so any role's output can be shown
// the same way and handed to the next role. Roles never act in the world by themselves: anything that
// sends, spends, publishes or commits comes back as an action marked "needs approval".

const STR = { type: 'string' };
const OUTPUT = {
  type: 'object',
  additionalProperties: false,
  required: ['summary', 'sections', 'table', 'actions', 'handoff', 'questions'],
  properties: {
    summary: STR,
    sections: {
      type: 'array',
      items: { type: 'object', additionalProperties: false, required: ['title', 'items'], properties: { title: STR, items: { type: 'array', items: STR } } },
    },
    table: {
      type: 'object',
      additionalProperties: false,
      required: ['title', 'columns', 'rows'],
      properties: { title: STR, columns: { type: 'array', items: STR }, rows: { type: 'array', items: { type: 'array', items: STR } } },
    },
    actions: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['text', 'needsApproval'],
        properties: { text: STR, needsApproval: { type: 'boolean' } },
      },
    },
    handoff: {
      type: 'array',
      items: { type: 'object', additionalProperties: false, required: ['to', 'why'], properties: { to: { type: 'integer' }, why: STR } },
    },
    questions: { type: 'array', items: STR },
  },
};

const BASE_RULES = `You are one AI role on the team of a small Israeli service business. Write everything in natural Israeli Hebrew (not a translation), shekels (₪), short and practical.
Output rules:
- summary: 2-4 sentences, the bottom line first.
- sections: the substance, as short bullet items under clear titles. Ready-to-send messages go in a section titled "הודעות מוכנות", each message as one item.
- table: when the content is naturally tabular, fill columns and rows (every row the same length as columns); otherwise title "" and empty arrays.
- actions: concrete next steps. needsApproval=true for anything that sends a message to a customer or worker, spends money, changes prices, publishes, or commits the business. needsApproval=false only for internal preparation.
- handoff: 0-3 other roles (by number 1-50) that should continue from this output, with why. Use only numbers from the team list.
- questions: what you needed but did not get (max 4). Empty if nothing.
Hard rules: never invent facts, numbers, prices, reviews or contact details. When you must assume, write "הנחה:" in the item. Judge people only by job-relevant criteria.`;

const TEAM_LIST = () => ROLES.map((r) => `${r.n}. ${r.name}`).join('; ');

const r0 = (n) => (n === null || n === undefined ? null : Math.round(n));

async function metaContext() {
  const cfg = getConfig();
  if (missingConfig(cfg).length) return 'Meta ad account: not connected.';
  try {
    const d = await loadDashboard(cfg);
    return `Meta ad account "${d.account.name}" (${d.account.currency}), read-only. Last 7 days: spend ₪${r0(d.week.spend)}, leads ${d.week.leads}, cost per lead ${d.week.cpl ? `₪${r0(d.week.cpl)}` : 'n/a'}, CTR ${d.week.ctr.toFixed(2)}%. Today: spend ₪${r0(d.today.spend)}, leads ${d.today.leads}. Active daily budget ₪${r0(d.totalDailyBudget)} (cap ₪${cfg.maxTotalDailyBudget}). Campaigns: ${
      d.campaigns.length
        ? d.campaigns.map((c) => `${c.name} [${c.status}] budget ₪${r0(c.dailyBudget)}/day, 7d spend ₪${r0(c.spend)}, leads ${c.leads}`).join(' | ')
        : 'none yet'
    }.`;
  } catch (err) {
    console.error('noa_team_meta_failed', err?.message || err);
    return 'Meta ad account: could not be read right now.';
  }
}

function clean(out, role) {
  const s = (v, n = 1200) => clip(v, n);
  const cols = (out.table?.columns || []).slice(0, 10).map((c) => s(c, 60));
  return {
    summary: s(out.summary, 1500),
    sections: (out.sections || []).slice(0, 8).map((x) => ({ title: s(x.title, 120), items: (x.items || []).slice(0, 20).map((i) => s(i, 1500)).filter(Boolean) })).filter((x) => x.items.length),
    table: cols.length
      ? { title: s(out.table.title, 120), columns: cols, rows: (out.table.rows || []).slice(0, 40).map((r) => cols.map((_, i) => s(r?.[i], 300))) }
      : null,
    actions: (out.actions || []).slice(0, 10).map((a) => ({ text: s(a.text, 400), needsApproval: Boolean(a.needsApproval) })).filter((a) => a.text),
    handoff: (out.handoff || [])
      .map((h) => ({ to: Number(h.to), why: s(h.why, 200) }))
      .filter((h) => h.to !== role.n && roleByN(h.to))
      .slice(0, 3)
      .map((h) => ({ ...h, id: roleByN(h.to).id, name: roleByN(h.to).name })),
    questions: (out.questions || []).slice(0, 4).map((q) => s(q, 300)).filter(Boolean),
  };
}

// input: { task, fields: {key: value}, business, previous: [{role, summary, text}] }
export async function runRole(id, input = {}) {
  const role = roleById(id);
  if (!role) throw new Error('תפקיד לא מוכר');
  const business = clip(input.business, 1500) || DEFAULT_BUSINESS;
  const task = clip(input.task, 8000);
  const extra = (role.fields || [])
    .map((f) => [f.label, clip(input.fields?.[f.key], 1500)])
    .filter(([, v]) => v)
    .map(([k, v]) => `${k}: ${v}`)
    .join('\n');
  const previous = (Array.isArray(input.previous) ? input.previous : [])
    .slice(-6)
    .map((p) => `— ${clip(p.role, 80)}:\n${clip(p.text, 5000)}`)
    .join('\n\n');

  const parts = [
    `About the business: ${business}`,
    `Task from the owner: ${task || '(no extra text — use the inputs below and the previous steps)'}`,
    extra,
    previous ? `Output of the previous roles in this flow (continue from it, do not repeat it):\n${previous}` : '',
  ];
  if (role.meta) parts.push(await metaContext());

  let sources = [];
  if (role.mode === 'web') {
    try {
      const found = await searchWeb({
        instructions: `You are the research step of the role "${role.name}" for a small Israeli business. Search the web and report facts you actually found, each with the page it came from. Do not invent anything. Write in Hebrew.\nFocus: ${role.focus}`,
        input: parts.filter(Boolean).join('\n\n'),
        timeoutMs: 150000,
      });
      sources = found.sources.filter((x, i, a) => a.findIndex((y) => y.url === x.url) === i).slice(0, 12);
      parts.push(`Web research notes (facts found, use only these for anything factual):\n${clip(found.text, 9000)}\nSources: ${sources.map((x) => x.url).join(' ')}`);
    } catch (err) {
      console.error('noa_team_search_failed', role.id, err?.message || err);
      parts.push('Web search failed this time: say so in the summary and answer only from what was given.');
    }
  }

  const out = await chatJSON({
    name: 'role_output',
    schema: OUTPUT,
    system: `${BASE_RULES}\n\nYour role: #${role.n} ${role.name} (department: ${role.deptName}).\nWhat you do: ${role.does}\nHow to do it: ${role.focus}\nYou may do alone: ${role.may}. Must come back to the owner for approval: ${role.approve}.\nThe team (for handoff): ${TEAM_LIST()}`,
    user: parts.filter(Boolean).join('\n\n'),
  });
  return { role: { n: role.n, id: role.id, name: role.name }, ...clean(out, role), sources };
}
