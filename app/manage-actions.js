'use server';

import { revalidatePath } from 'next/cache';
import { getConfig } from '../lib/config.js';
import { makeClient, currencyOffset, MetaError } from '../lib/meta.js';

// Manual control of the ad account. Every action re-reads the object from Meta,
// checks it belongs to this ad account, and logs an audit line.

class UserError extends Error {}

const CTAS = ['LEARN_MORE', 'CONTACT_US', 'GET_QUOTE', 'SIGN_UP', 'APPLY_NOW', 'BOOK_NOW', 'SHOP_NOW', 'GET_OFFER'];
const OBJECTIVES = ['OUTCOME_TRAFFIC', 'OUTCOME_LEADS', 'OUTCOME_AWARENESS'];

async function run(label, fn) {
  const cfg = getConfig();
  if (!cfg.allowWrites) {
    return { ok: false, message: 'שינויים כבויים (ALLOW_WRITES=false). כדי לשלוט בפרסום, הגדר ALLOW_WRITES=true ב־Vercel.' };
  }
  try {
    const g = makeClient(cfg);
    const message = await fn(cfg, g);
    revalidatePath('/manage');
    revalidatePath('/');
    return { ok: true, message };
  } catch (err) {
    if (err instanceof UserError) return { ok: false, message: err.message };
    console.error('noa_manage_failed', label, err instanceof MetaError ? `${err.code}: ${err.message}` : err);
    return { ok: false, message: err instanceof MetaError ? `Meta החזירה שגיאה: ${err.message}` : 'שגיאה בביצוע. נסה שוב.' };
  }
}

const audit = (action, data) => console.log(JSON.stringify({ audit: 'noa_manage', action, at: new Date().toISOString(), ...data }));

function checkId(cfg, id) {
  const ok = cfg.mock ? /^[a-z]?\d+$/.test(String(id)) : /^\d+$/.test(String(id));
  if (!ok) throw new UserError('מזהה לא תקין.');
}

async function owned(cfg, g, id, fields = '') {
  checkId(cfg, id);
  const e = await g.request(id, { fields: `id,name,account_id${fields ? `,${fields}` : ''}` });
  if (!cfg.mock && `act_${e.account_id}` !== cfg.adAccountId) throw new UserError('הפריט לא שייך לחשבון המודעות של המערכת.');
  return e;
}

async function accountOffset(cfg, g) {
  const a = await g.request(cfg.adAccountId, { fields: 'currency' });
  return currencyOffset(a.currency);
}

// Sum of daily budgets that are spending right now (campaign budget, or ad set budget under a campaign without one).
async function activeDailyTotal(cfg, g, offset, skipId) {
  const act = cfg.adAccountId;
  const [camps, sets] = await Promise.all([
    g.list(`${act}/campaigns`, { fields: 'id,daily_budget', effective_status: ['ACTIVE'] }),
    g.list(`${act}/adsets`, { fields: 'id,campaign_id,daily_budget', effective_status: ['ACTIVE'] }),
  ]);
  const cbo = new Set(camps.filter((c) => c.daily_budget).map((c) => c.id));
  let total = 0;
  for (const c of camps) if (c.daily_budget && c.id !== skipId) total += Number(c.daily_budget);
  for (const s of sets) if (s.daily_budget && !cbo.has(s.campaign_id) && s.id !== skipId) total += Number(s.daily_budget);
  return total / offset;
}

function capError(cfg, total) {
  return new UserError(
    `זה יעביר את סך התקציב היומי הפעיל ל־₪${Math.round(total)}, מעל התקרה (₪${cfg.maxTotalDailyBudget}). אפשר להעלות את התקרה ב־Vercel: MAX_TOTAL_DAILY_BUDGET.`
  );
}

export async function setStatus(id, status) {
  return run('status', async (cfg, g) => {
    if (!['ACTIVE', 'PAUSED'].includes(status)) throw new UserError('סטטוס לא תקין.');
    const e = await owned(cfg, g, id, 'daily_budget');
    if (status === 'ACTIVE' && e.daily_budget) {
      const offset = await accountOffset(cfg, g);
      const total = (await activeDailyTotal(cfg, g, offset, id)) + Number(e.daily_budget) / offset;
      if (total > cfg.maxTotalDailyBudget) throw capError(cfg, total);
    }
    await g.request(id, { status }, 'POST');
    audit('status', { id, name: e.name, status });
    return status === 'ACTIVE' ? 'הופעל.' : 'הושהה.';
  });
}

export async function setBudget(id, amount) {
  return run('budget', async (cfg, g) => {
    const value = Number(amount);
    if (!Number.isFinite(value) || value <= 0) throw new UserError('הזן סכום חיובי.');
    const e = await owned(cfg, g, id, 'daily_budget,effective_status');
    if (!e.daily_budget) throw new UserError('לפריט הזה אין תקציב יומי (התקציב מוגדר ברמה אחרת או כתקציב כולל).');
    const offset = await accountOffset(cfg, g);
    if (e.effective_status === 'ACTIVE') {
      const total = (await activeDailyTotal(cfg, g, offset, id)) + value;
      if (total > cfg.maxTotalDailyBudget) throw capError(cfg, total);
    }
    const minor = Math.round(value * offset);
    await g.request(id, { daily_budget: minor }, 'POST');
    audit('budget', { id, name: e.name, before: e.daily_budget, after: minor });
    return `התקציב היומי עודכן ל־₪${value.toLocaleString('he-IL')}.`;
  });
}

export async function rename(id, name) {
  return run('rename', async (cfg, g) => {
    const clean = String(name || '').trim().slice(0, 200);
    if (!clean) throw new UserError('השם ריק.');
    const e = await owned(cfg, g, id);
    await g.request(id, { name: clean }, 'POST');
    audit('rename', { id, before: e.name, after: clean });
    return 'השם עודכן.';
  });
}

export async function archive(id) {
  return run('archive', async (cfg, g) => {
    const e = await owned(cfg, g, id);
    await g.request(id, { status: 'ARCHIVED' }, 'POST');
    audit('archive', { id, name: e.name });
    return 'הועבר לארכיון.';
  });
}

// The image comes either as an uploaded file or, when made with AI in the form, as a data URL.
async function uploadImage(cfg, g, file, dataUrl) {
  let bytes;
  const ai = typeof dataUrl === 'string' ? dataUrl.match(/^data:image\/(jpeg|png);base64,([A-Za-z0-9+/=]+)$/) : null;
  if (file && typeof file !== 'string' && file.size) {
    if (!/^image\/(jpeg|png)$/.test(file.type)) throw new UserError('התמונה צריכה להיות JPG או PNG.');
    if (file.size > 4 * 1024 * 1024) throw new UserError('התמונה גדולה מדי (עד 4MB).');
    bytes = Buffer.from(await file.arrayBuffer()).toString('base64');
  } else if (ai) {
    if (ai[2].length > 6 * 1024 * 1024) throw new UserError('התמונה גדולה מדי.');
    bytes = ai[2];
  } else return null;
  const res = await g.request(`${cfg.adAccountId}/adimages`, { bytes }, 'POST');
  const first = res.images && Object.values(res.images)[0];
  if (!first?.hash) throw new UserError('העלאת התמונה נכשלה.');
  return first.hash;
}

function creativeFields(form) {
  const f = (k) => String(form.get(k) || '').trim();
  const link = f('link');
  if (!/^https?:\/\/[^\s]+\.[^\s]+/.test(link)) throw new UserError('כתובת האתר צריכה להתחיל ב־https://');
  const message = f('message');
  if (!message) throw new UserError('חסר טקסט ראשי למודעה.');
  const cta = CTAS.includes(f('cta')) ? f('cta') : 'LEARN_MORE';
  return { link, message, name: f('headline').slice(0, 255), description: f('description').slice(0, 255), cta };
}

function linkData(c, imageHash) {
  const ld = { link: c.link, message: c.message, call_to_action: { type: c.cta, value: { link: c.link } } };
  if (c.name) ld.name = c.name;
  if (c.description) ld.description = c.description;
  if (imageHash) ld.image_hash = imageHash;
  return ld;
}

async function createAd(cfg, g, adsetId, form, label) {
  const c = creativeFields(form);
  const hash = await uploadImage(cfg, g, form.get('image'), form.get('image_data'));
  if (!hash) throw new UserError('חסרה תמונה למודעה.');
  const creative = await g.request(
    `${cfg.adAccountId}/adcreatives`,
    { name: `${label} · קריאייטיב`, object_story_spec: { page_id: cfg.pageId, link_data: linkData(c, hash) } },
    'POST'
  );
  const ad = await g.request(
    `${cfg.adAccountId}/ads`,
    { name: label, adset_id: adsetId, creative: { creative_id: creative.id }, status: 'ACTIVE' },
    'POST'
  );
  return ad.id;
}

// New campaign → ad set → ad. The campaign is created PAUSED, so nothing spends until you press "הפעל".
export async function createCampaign(form) {
  return run('create', async (cfg, g) => {
    const name = String(form.get('name') || '').trim().slice(0, 200);
    if (!name) throw new UserError('חסר שם לקמפיין.');
    const objective = String(form.get('objective'));
    if (!OBJECTIVES.includes(objective)) throw new UserError('מטרה לא תקינה.');
    const daily = Number(form.get('budget'));
    if (!Number.isFinite(daily) || daily <= 0) throw new UserError('הזן תקציב יומי.');
    if (daily > cfg.maxTotalDailyBudget) throw capError(cfg, daily);
    const ageMin = Math.min(65, Math.max(18, Number(form.get('age_min')) || 18));
    const ageMax = Math.min(65, Math.max(ageMin, Number(form.get('age_max')) || 65));
    const gender = String(form.get('gender'));
    creativeFields(form); // validate before creating anything

    const offset = await accountOffset(cfg, g);
    const act = cfg.adAccountId;
    const campaign = await g.request(
      `${act}/campaigns`,
      {
        name,
        objective,
        status: 'PAUSED',
        special_ad_categories: [],
        daily_budget: Math.round(daily * offset),
        bid_strategy: 'LOWEST_COST_WITHOUT_CAP',
      },
      'POST'
    );

    try {
      const targeting = {
        geo_locations: { countries: ['IL'] },
        age_min: ageMin,
        age_max: ageMax,
        targeting_automation: { advantage_audience: 0 },
      };
      if (gender === '1' || gender === '2') targeting.genders = [Number(gender)];
      const adset = { name: `${name} · קהל`, campaign_id: campaign.id, status: 'ACTIVE', billing_event: 'IMPRESSIONS', targeting };
      if (objective === 'OUTCOME_TRAFFIC') Object.assign(adset, { optimization_goal: 'LINK_CLICKS', destination_type: 'WEBSITE' });
      if (objective === 'OUTCOME_LEADS')
        Object.assign(adset, {
          optimization_goal: 'OFFSITE_CONVERSIONS',
          destination_type: 'WEBSITE',
          promoted_object: { pixel_id: cfg.pixelId, custom_event_type: 'LEAD' },
        });
      if (objective === 'OUTCOME_AWARENESS') Object.assign(adset, { optimization_goal: 'REACH' });
      const set = await g.request(`${act}/adsets`, adset, 'POST');
      await createAd(cfg, g, set.id, form, `${name} · מודעה 1`);
    } catch (err) {
      // Don't leave a half-built campaign behind.
      await g.request(campaign.id, { status: 'DELETED' }, 'POST').catch(() => {});
      throw err;
    }
    audit('create_campaign', { id: campaign.id, name, objective, daily });
    return `הקמפיין "${name}" נוצר במצב מושהה. כשתרצה שיתחיל לרוץ, לחץ עליו "הפעל" במסך הניהול.`;
  });
}

export async function addAd(form) {
  return run('add_ad', async (cfg, g) => {
    const adsetId = String(form.get('adset_id'));
    const set = await owned(cfg, g, adsetId);
    const label = String(form.get('ad_name') || '').trim().slice(0, 200) || `${set.name} · מודעה חדשה`;
    const id = await createAd(cfg, g, adsetId, form, label);
    audit('add_ad', { id, adset: adsetId });
    return 'המודעה נוצרה ונשלחה לבדיקה של Meta.';
  });
}

// Meta doesn't let you edit a live creative, so we build a new one from the old one and swap it in.
export async function editAd(form) {
  return run('edit_ad', async (cfg, g) => {
    const adId = String(form.get('ad_id'));
    const ad = await owned(cfg, g, adId, 'creative{object_story_spec}');
    const spec = ad.creative?.object_story_spec;
    const old = spec?.link_data;
    if (!old || old.child_attachments) throw new UserError('אפשר לערוך מכאן רק מודעות תמונה בודדת.');
    const c = creativeFields(form);
    const hash = await uploadImage(cfg, g, form.get('image'), form.get('image_data'));
    const ld = linkData(c, hash || old.image_hash);
    if (!hash && !old.image_hash && old.picture) ld.picture = old.picture;
    const { link_data, ...rest } = spec;
    const creative = await g.request(
      `${cfg.adAccountId}/adcreatives`,
      { name: `${ad.name} · עריכה ${new Date().toISOString().slice(0, 10)}`, object_story_spec: { ...rest, link_data: ld } },
      'POST'
    );
    await g.request(adId, { creative: { creative_id: creative.id } }, 'POST');
    audit('edit_ad', { id: adId, creative: creative.id });
    return 'המודעה עודכנה ונשלחה לבדיקה מחדש של Meta.';
  });
}
