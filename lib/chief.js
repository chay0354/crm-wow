import { getConfig, missingConfig } from './config.js';
import { loadDashboard } from './meta.js';
import { buildProposals } from './noa.js';
import { checkReadiness } from './readiness.js';
import { chatTools } from './openai.js';
import { runRole } from './team.js';
import { writeConcepts } from './creative.js';
import { outputText } from './team-text.js';
import { TEAM, roleByN, roleById } from './roles.js';
import { loadStore, storeText } from './store.js';

// The chief agent: talks with the owner and runs the other agents as tools.
// It reads freely, but any change to the ad account comes back as a proposal the owner must approve.

export const AGENT_LABELS = {
  store: 'סוכן ניהול החנות',
  ads: 'מנהל קמפיינים ממומנים',
  creative: 'סוכן הקריאייטיב',
  team: 'הצוות',
};

const fn = (name, description, properties = {}, required = []) => ({
  type: 'function',
  function: { name, description, parameters: { type: 'object', properties, required, additionalProperties: false } },
});

const TOOLS = [
  fn('store_overview', 'סוכן ניהול החנות: נתוני חנות Wowindow — הכנסות, הזמנות חדשות וממתינות, הזמנות אחרונות, מוצרים נמכרים, קופונים ועמלות שותפים לתשלום.'),
  fn('ads_overview', 'מנהל הקמפיינים: נתוני חשבון המודעות ב־Meta ל־7 ימים — הוצאה, לידים, עלות לליד, וכל הקמפיינים עם תקציב ותוצאות, כולל מזהים.'),
  fn('ads_proposals', 'מנהל הקמפיינים: ההצעות שלו לשינויי תקציב והשהיות לפי הכללים, עם הנימוקים.'),
  fn('ads_readiness', 'מנהל הקמפיינים: בדיקת מוכנות לעלייה לאוויר — חשבון פעיל, אמצעי תשלום, הרשאות, דף, פיקסל.'),
  fn(
    'propose_ad_change',
    'מכין שינוי בחשבון המודעות שבעל העסק צריך לאשר בכפתור. לא מבצע כלום בעצמו. להשתמש רק במזהים שהתקבלו מ־ads_overview.',
    {
      action: { type: 'string', enum: ['pause', 'activate', 'set_budget', 'archive'] },
      id: { type: 'string', description: 'מזהה הקמפיין או קבוצת המודעות' },
      amount: { type: 'number', description: 'תקציב יומי חדש בשקלים, רק ל־set_budget' },
      reason: { type: 'string', description: 'נימוק קצר בעברית' },
    },
    ['action', 'id', 'reason']
  ),
  fn(
    'creative_concepts',
    'סוכן הקריאייטיב: כותב קונספטים למודעות (טקסט, כותרת, כפתור, תיאור תמונה). להעלאה לפרסום בעל העסק ממשיך במסך הקריאייטיב.',
    {
      offer: { type: 'string', description: 'מה מפרסמים' },
      audience: { type: 'string' },
      tone: { type: 'string', enum: ['pro', 'warm', 'direct', 'premium'] },
      objective: { type: 'string', enum: ['OUTCOME_TRAFFIC', 'OUTCOME_LEADS', 'OUTCOME_AWARENESS'] },
      count: { type: 'integer', minimum: 1, maximum: 4 },
    },
    ['offer']
  ),
  fn(
    'team_role',
    'מפעיל אחד מהסוכנים (לפי המספר שלו ברשימה) על משימה. הסוכן מחזיר עבודה מוכנה: סיכום, פריטים, טבלה וצעדים שחלקם דורשים אישור. אפשר לקרוא לכמה סוכנים ברצף ולהעביר פלט מאחד לשני דרך previous.',
    {
      role: { type: 'integer', minimum: 1, maximum: 9, description: 'מספר הסוכן' },
      task: { type: 'string', description: 'המשימה בעברית, עם כל הפרטים שבעל העסק נתן' },
      previous: { type: 'string', description: 'פלט של תפקיד קודם להמשך, אם יש' },
    },
    ['role', 'task']
  ),
];

const ROSTER = TEAM.map((r) => `${r.n}. ${r.name} — ${r.does}`).join('\n');

const STORE_N = roleById('store')?.n;
const CREATIVE_N = roleById('creative')?.n;
const ADS_N = roleById('paid-campaigns')?.n;

const SYSTEM = `אתה סוכן העל במערכת הסוכנים של Wowindow — ניקוי חלונות באוסמוזה הפוכה לוילות, לבנייני מגורים ולעסקים, וחנות אונליין של מוצרי ניקיון. אתה מדבר עם בעל העסק ומפעיל את הסוכנים. הראשונים בהיררכיה: ${STORE_N}. סוכן ניהול החנות, ${CREATIVE_N}. סוכן הקריאייטיב, ${ADS_N}. מנהל הקמפיינים. הסוכנים מופעלים דרך team_role לפי מספר:
${ROSTER}
לסוכן ${STORE_N} (ניהול החנות) יש כלי ישיר לנתוני החנות: store_overview. שינוי סטטוס הזמנה, קופונים ותשלום עמלות — רק בעל העסק, במסך /store.
סוכן הקריאייטיב (${CREATIVE_N}) כותב מודעות דרך creative_concepts. ליצירת תמונה (צילום, איור, הדמיה, בכל פורמט) או להעלאת מודעה הפנה למסך /creative, לשונית "תמונות".
לסוכן ${ADS_N} (מנהל קמפיינים ממומנים) יש גם כלים ישירים לחשבון המודעות: ads_overview, ads_proposals, ads_readiness ו־propose_ad_change.
לכל בקשה שמתאימה לסוכן — הפעל אותו, ואם צריך כמה, ברצף, והעבר את הפלט ב־previous. אם אין סוכן מתאים, תגיד שזה לא חלק מהמערכת.
כללים:
1. כל מספר או עובדה על החשבון מגיעים רק מהכלים. אל תמציא נתונים. אם כלי נכשל, תגיד מה נכשל.
2. שינויים בפרסום (השהיה, הפעלה, תקציב, ארכיון) רק דרך propose_ad_change. הם לא מתבצעים עד שבעל העסק לוחץ "אשר". אל תגיד ששינוי בוצע.
3. קמפיין חדש תמיד נוצר מושהה, במסך "קמפיין חדש".
4. כשסוכן מחזיר צעדים שדורשים אישור (שליחה ללקוח או לעובד, תשלום, מחיר, פרסום) — אמור במפורש שהם מחכים לאישור, ואל תגיד שבוצעו.
5. ענה בעברית, בשקלים. קצר: עד 8 שורות, בלי כותרות מיותרות. המספרים והשורה התחתונה קודם. כשמתאים, סיים בצעד הבא אחד.
6. מהירות: הפעל רק את הסוכן שהכי מתאים לבקשה. סוכן נוסף רק אם הבקשה באמת דורשת אותו, ואז הפעל אותם יחד באותו צעד (כמה קריאות במקביל), לא אחד אחרי השני.`;

const r0 = (n) => (n === null || n === undefined ? null : Math.round(n));

async function runTool(name, args, ctx) {
  const cfg = ctx.cfg;
  const metaReady = !missingConfig(cfg).length;
  const needMeta = () => {
    if (!metaReady) throw new Error('החיבור ל־Meta לא מוגדר');
  };
  switch (name) {
    case 'ads_overview': {
      needMeta();
      const d = await (ctx.dash ||= loadDashboard(cfg));
      return {
        account: d.account.name,
        week: { spend: r0(d.week.spend), leads: d.week.leads, cpl: r0(d.week.cpl), ctr: Number(d.week.ctr.toFixed(2)) },
        today: { spend: r0(d.today.spend), leads: d.today.leads },
        activeDailyBudget: r0(d.totalDailyBudget),
        dailyCap: cfg.maxTotalDailyBudget,
        campaigns: d.campaigns.map((c) => ({ id: c.id, name: c.name, status: c.status, objective: c.objective, dailyBudget: r0(c.dailyBudget), spend7d: r0(c.spend), leads7d: c.leads, cpl: r0(c.cpl), ctr: Number(c.ctr.toFixed(2)) })),
        budgetHolders: d.budgetEntities.map((e) => ({ id: e.id, type: e.type, name: e.name, campaign: e.campaignName, status: e.status, dailyBudget: r0(e.dailyBudget) })),
      };
    }
    case 'ads_proposals': {
      needMeta();
      const d = await (ctx.dash ||= loadDashboard(cfg));
      const { proposals, notes } = buildProposals(d, cfg);
      return { proposals: proposals.map((p) => ({ id: p.entityId, kind: p.kind, title: p.title, reason: p.reason, impact: p.impact, proposed: p.proposed ?? null })), notes };
    }
    case 'ads_readiness': {
      needMeta();
      const r = await checkReadiness(cfg);
      return { ready: r.ready, checks: r.checks.map((c) => ({ label: c.label, ok: c.ok, optional: Boolean(c.optional), detail: c.detail })) };
    }
    case 'propose_ad_change': {
      needMeta();
      const d = await (ctx.dash ||= loadDashboard(cfg));
      const known = [...d.campaigns.map((c) => ({ id: c.id, name: c.name })), ...d.budgetEntities.map((e) => ({ id: e.id, name: e.type === 'adset' ? `${e.campaignName} › ${e.name}` : e.name }))];
      const target = known.find((k) => k.id === String(args.id));
      if (!target) return { error: 'המזהה לא נמצא בחשבון. קרא קודם ל־ads_overview.' };
      if (args.action === 'set_budget' && !(Number(args.amount) > 0)) return { error: 'חסר תקציב חיובי.' };
      const action = { kind: args.action, id: target.id, name: target.name, amount: args.action === 'set_budget' ? Math.round(Number(args.amount)) : null, reason: String(args.reason || '').slice(0, 300) };
      ctx.pending.push(action);
      return { status: 'הוצג לבעל העסק לאישור. עדיין לא בוצע.' };
    }
    case 'store_overview': {
      const st = await (ctx.store ||= loadStore());
      if (!st.ok) return { error: st.error };
      return { text: storeText(st), screen: '/store' };
    }
    case 'creative_concepts': {
      const concepts = await writeConcepts({ ...args, business: ctx.business });
      return { concepts: concepts.map(({ imagePrompt, ...c }) => c) };
    }
    case 'team_role': {
      const role = roleByN(args.role);
      if (!role || role.own) return { error: `אין סוכן כזה ב־team_role. המספרים: ${TEAM.map((r) => r.n).join(', ')}.` };
      const out = await runRole(role.id, {
        task: args.task,
        business: ctx.business,
        previous: args.previous ? [{ role: 'תפקיד קודם', text: String(args.previous) }] : [],
      });
      ctx.lastRole = role;
      return { role: `${role.n}. ${role.name}`, screen: `/team/${role.id}`, output: outputText(out), handoff: out.handoff.map((h) => `${h.to}. ${h.name}: ${h.why}`) };
    }
    default:
      return { error: `כלי לא מוכר: ${name}` };
  }
}

const TOOL_AGENT = {
  ads_overview: 'ads',
  ads_proposals: 'ads',
  ads_readiness: 'ads',
  propose_ad_change: 'ads',
  creative_concepts: 'creative',
  store_overview: 'store',
  team_role: 'team',
};
const TOOL_LABEL = {
  ads_overview: 'בדק את חשבון המודעות',
  ads_proposals: 'הכין הצעות לשינויים',
  ads_readiness: 'בדק מוכנות לעלייה לאוויר',
  propose_ad_change: 'הכין שינוי לאישור',
  creative_concepts: 'כתב קונספטים למודעות',
  store_overview: 'בדק את נתוני החנות',
  team_role: 'הפעיל תפקיד מהצוות',
};

export async function runChief(history, { business } = {}) {
  const cfg = getConfig();
  const ctx = { cfg, business, pending: [], dash: null };
  const steps = [];
  const messages = [
    { role: 'system', content: SYSTEM + (business ? `\nעל העסק (מבעל העסק): ${business}` : '') },
    ...history.slice(-20).map((m) => ({ role: m.role === 'user' ? 'user' : 'assistant', content: String(m.content || '').slice(0, 4000) })),
  ];
  // The server stops a request at 300s. Stop starting new steps well before that and answer from
  // what the tools already returned, so the owner always gets a reply.
  const started = Date.now();
  const STEP_BUDGET_MS = 120_000; // no new tool rounds after this
  const TOOLS_DEADLINE_MS = 190_000; // tools still running by then are reported as not finished
  for (let round = 0; round < 8; round++) {
    const late = Date.now() - started > STEP_BUDGET_MS;
    const msg = late
      ? await chatTools({ messages: [...messages, { role: 'system', content: 'נגמר הזמן לצעדים נוספים. ענה עכשיו לבעל העסק לפי מה שכבר התקבל מהכלים, וציין מה לא הספקת ואיפה להמשיך (מסך הסוכן ב־/team).' }], tools: TOOLS, toolChoice: 'none', timeoutMs: 60000 })
      : await chatTools({ messages, tools: TOOLS });
    const calls = msg.tool_calls || [];
    if (!calls.length || late) return { reply: msg.content || '', steps, pending: ctx.pending };
    messages.push({ role: 'assistant', content: msg.content || null, tool_calls: calls });
    const results = await Promise.all(
      calls.map(async (c) => {
        let args = {};
        try {
          args = JSON.parse(c.function?.arguments || '{}');
        } catch {}
        const name = c.function?.name;
        let result;
        let ok = true;
        try {
          const left = TOOLS_DEADLINE_MS - (Date.now() - started);
          result = await Promise.race([
            runTool(name, args, ctx),
            new Promise((resolve) => setTimeout(() => resolve({ error: 'לא הספיק להסתיים בזמן. אפשר להפעיל את הסוכן ישירות במסך שלו.' }), Math.max(0, left))),
          ]);
          if (result?.error) ok = false;
        } catch (err) {
          ok = false;
          result = { error: err?.message || 'הכלי נכשל' };
          console.error('noa_chief_tool_failed', name, err?.message || err);
        }
        const label = name === 'team_role' && roleByN(args.role) ? `הפעיל את ${roleByN(args.role).name}` : TOOL_LABEL[name] || name;
        steps.push({ agent: TOOL_AGENT[name] || 'ads', label, ok });
        return { role: 'tool', tool_call_id: c.id, content: JSON.stringify(result).slice(0, 24000) };
      })
    );
    messages.push(...results);
  }
  return { reply: 'עצרתי כי הבקשה דרשה יותר מדי צעדים. נסה לפרק אותה לשאלות קטנות יותר.', steps, pending: ctx.pending };
}
