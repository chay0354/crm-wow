import crypto from 'node:crypto';
import { mockGraph } from './mock.js';

// Currencies Meta stores without minor units (offset 1). Everything else: offset 100.
const ZERO_DECIMAL = new Set(['CLP', 'COP', 'CRC', 'HUF', 'ISK', 'IDR', 'JPY', 'KRW', 'PYG', 'TWD', 'VND']);
export const currencyOffset = (currency) => (ZERO_DECIMAL.has(currency) ? 1 : 100);

export class MetaError extends Error {
  constructor(message, code) {
    super(message);
    this.code = code;
  }
}

// Meta limits how many API calls an app may make. Several screens and agents read the same account
// data, so identical reads within a short window share one answer, and a rate-limit reply is retried
// once after a pause. Any write clears the cache so screens show the change right away.
const READ_TTL_MS = 45_000;
const readCache = new Map();
const RATE_LIMIT_CODES = new Set([4, 17, 32, 613, 80000, 80003, 80004, 80014]);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function makeClient(cfg) {
  const base = `https://graph.facebook.com/${cfg.apiVersion}`;
  const proof = cfg.appSecret
    ? crypto.createHmac('sha256', cfg.appSecret).update(cfg.token).digest('hex')
    : null;

  async function request(path, params = {}, method = 'GET') {
    if (cfg.mock) return mockGraph(path, params, method);
    const all = { ...params, access_token: cfg.token };
    if (proof) all.appsecret_proof = proof;
    const body = new URLSearchParams();
    for (const [k, v] of Object.entries(all)) {
      if (v === undefined || v === null) continue;
      body.set(k, typeof v === 'object' ? JSON.stringify(v) : String(v));
    }
    const url = method === 'GET' ? `${base}/${path}?${body}` : `${base}/${path}`;
    if (method !== 'GET') readCache.clear();
    else {
      const hit = readCache.get(url);
      if (hit && hit.until > Date.now()) return hit.promise;
      const promise = send(url, method, body).catch((err) => { readCache.delete(url); throw err; });
      readCache.set(url, { until: Date.now() + READ_TTL_MS, promise });
      if (readCache.size > 300) readCache.delete(readCache.keys().next().value);
      return promise;
    }
    return send(url, method, body);
  }

  async function send(url, method, body, retried = false) {
    const res = await fetch(url, {
      method,
      cache: 'no-store',
      headers: method === 'GET' ? undefined : { 'content-type': 'application/x-www-form-urlencoded' },
      body: method === 'GET' ? undefined : body,
    });
    let json;
    try {
      json = await res.json();
    } catch {
      throw new MetaError(`Meta returned HTTP ${res.status}`, res.status);
    }
    if (json.error) {
      if (!retried && method === 'GET' && RATE_LIMIT_CODES.has(json.error.code)) {
        await sleep(4000);
        return send(url, method, body, true);
      }
      throw new MetaError(json.error.error_user_msg || json.error.message, json.error.code);
    }
    return json;
  }

  async function list(path, params = {}, maxPages = 5) {
    let out = [];
    let json = await request(path, { limit: 200, ...params });
    out = out.concat(json.data || []);
    let pages = 1;
    while (json.paging?.cursors?.after && json.paging?.next && pages < maxPages) {
      json = await request(path, { limit: 200, ...params, after: json.paging.cursors.after });
      out = out.concat(json.data || []);
      pages++;
    }
    return out;
  }

  return { request, list };
}

const LEAD_TYPES = ['lead', 'onsite_conversion.lead_grouped', 'offsite_conversion.fb_pixel_lead'];

export function leadsFrom(actions) {
  if (!Array.isArray(actions)) return 0;
  const byType = Object.fromEntries(actions.map((a) => [a.action_type, Number(a.value) || 0]));
  if (byType.lead !== undefined) return byType.lead;
  return LEAD_TYPES.reduce((s, t) => s + (byType[t] || 0), 0);
}

export const INSIGHT_FIELDS = 'spend,impressions,clicks,actions';
export const LIVE = ['ACTIVE', 'PAUSED', 'CAMPAIGN_PAUSED', 'ADSET_PAUSED', 'IN_PROCESS', 'WITH_ISSUES', 'PENDING_REVIEW', 'DISAPPROVED', 'PREAPPROVED', 'PENDING_BILLING_INFO'];

export async function loadDashboard(cfg) {
  const g = makeClient(cfg);
  const act = cfg.adAccountId;

  const [account, campaigns, adsets, campIns, adsetIns, daily, today] = await Promise.all([
    g.request(act, { fields: 'name,currency,account_status,timezone_name,disable_reason' }),
    g.list(`${act}/campaigns`, { fields: 'id,name,effective_status,objective,daily_budget,lifetime_budget', effective_status: LIVE }),
    g.list(`${act}/adsets`, { fields: 'id,name,campaign_id,effective_status,daily_budget,lifetime_budget', effective_status: LIVE }),
    g.list(`${act}/insights`, { level: 'campaign', date_preset: 'last_7d', fields: `campaign_id,${INSIGHT_FIELDS}` }),
    g.list(`${act}/insights`, { level: 'adset', date_preset: 'last_7d', fields: `adset_id,${INSIGHT_FIELDS}` }),
    g.list(`${act}/insights`, { date_preset: 'last_14d', time_increment: 1, fields: INSIGHT_FIELDS }),
    g.list(`${act}/insights`, { date_preset: 'today', fields: INSIGHT_FIELDS }),
  ]);

  const offset = currencyOffset(account.currency);
  const metrics = (row) => {
    const spend = Number(row?.spend) || 0;
    const impressions = Number(row?.impressions) || 0;
    const clicks = Number(row?.clicks) || 0;
    const leads = leadsFrom(row?.actions);
    return {
      spend,
      impressions,
      clicks,
      leads,
      ctr: impressions ? (clicks / impressions) * 100 : 0,
      cpl: leads ? spend / leads : null,
    };
  };

  const campInsById = Object.fromEntries(campIns.map((r) => [r.campaign_id, metrics(r)]));
  const adsetInsById = Object.fromEntries(adsetIns.map((r) => [r.adset_id, metrics(r)]));
  const empty = metrics(null);

  const campaignRows = campaigns.map((c) => {
    const cAdsets = adsets.filter((a) => a.campaign_id === c.id);
    const cbo = Boolean(c.daily_budget);
    const dailyBudget = cbo
      ? Number(c.daily_budget) / offset
      : cAdsets.reduce((s, a) => s + (a.daily_budget ? Number(a.daily_budget) / offset : 0), 0);
    return {
      id: c.id,
      name: c.name,
      status: c.effective_status,
      objective: c.objective,
      cbo,
      hasLifetimeBudget: Boolean(c.lifetime_budget) || cAdsets.some((a) => a.lifetime_budget),
      dailyBudget,
      ...(campInsById[c.id] || empty),
    };
  });

  // The entities that actually hold a daily budget: the campaign (CBO) or its ad sets.
  const budgetEntities = [];
  for (const c of campaigns) {
    if (c.daily_budget) {
      budgetEntities.push({
        type: 'campaign',
        id: c.id,
        name: c.name,
        campaignName: c.name,
        status: c.effective_status,
        budgetMinor: Number(c.daily_budget),
        dailyBudget: Number(c.daily_budget) / offset,
        ...(campInsById[c.id] || empty),
      });
    } else {
      for (const a of adsets.filter((x) => x.campaign_id === c.id && x.daily_budget)) {
        budgetEntities.push({
          type: 'adset',
          id: a.id,
          name: a.name,
          campaignName: c.name,
          status: a.effective_status,
          budgetMinor: Number(a.daily_budget),
          dailyBudget: Number(a.daily_budget) / offset,
          ...(adsetInsById[a.id] || empty),
        });
      }
    }
  }

  const totals7 = campaignRows.reduce(
    (t, r) => ({ spend: t.spend + r.spend, leads: t.leads + r.leads, impressions: t.impressions + r.impressions, clicks: t.clicks + r.clicks }),
    { spend: 0, leads: 0, impressions: 0, clicks: 0 }
  );

  return {
    account: {
      name: account.name,
      currency: account.currency,
      offset,
      status: account.account_status,
      timezone: account.timezone_name,
    },
    today: metrics(today[0]),
    week: {
      ...totals7,
      ctr: totals7.impressions ? (totals7.clicks / totals7.impressions) * 100 : 0,
      cpl: totals7.leads ? totals7.spend / totals7.leads : null,
    },
    daily: daily
      .map((d) => ({ date: d.date_start, ...metrics(d) }))
      .sort((a, b) => a.date.localeCompare(b.date)),
    campaigns: campaignRows.sort((a, b) => b.spend - a.spend),
    budgetEntities,
    totalDailyBudget: budgetEntities.filter((e) => e.status === 'ACTIVE').reduce((s, e) => s + e.dailyBudget, 0),
  };
}

// Re-reads one campaign/ad set right before a write, so a proposal never acts on stale numbers.
export async function readEntity(cfg, id) {
  const g = makeClient(cfg);
  return g.request(id, { fields: 'id,name,account_id,daily_budget,effective_status' });
}

export async function updateEntity(cfg, id, params) {
  const g = makeClient(cfg);
  return g.request(id, params, 'POST');
}
