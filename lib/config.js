function num(v, fallback) {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

export function getConfig() {
  const mock = process.env.META_MOCK === '1';
  const adAccountRaw = (process.env.META_AD_ACCOUNT_ID || '').trim();
  const adAccountId = adAccountRaw && !adAccountRaw.startsWith('act_') ? `act_${adAccountRaw}` : adAccountRaw;
  return {
    mock,
    token: process.env.META_ACCESS_TOKEN || '',
    appSecret: process.env.META_APP_SECRET || '',
    adAccountId,
    apiVersion: process.env.META_API_VERSION || 'v23.0',
    pageId: process.env.META_PAGE_ID || '1487299687800488',
    pixelId: process.env.META_PIXEL_ID || '1131394339801184',
    allowWrites: process.env.ALLOW_WRITES === 'true',
    maxChangePct: num(process.env.MAX_CHANGE_PCT, 20),
    maxTotalDailyBudget: num(process.env.MAX_TOTAL_DAILY_BUDGET, 2500),
    targetCpl: num(process.env.TARGET_CPL, null),
  };
}

export function missingConfig(cfg) {
  if (cfg.mock) return [];
  const missing = [];
  if (!cfg.token) missing.push('META_ACCESS_TOKEN');
  if (!cfg.adAccountId) missing.push('META_AD_ACCOUNT_ID');
  if (!cfg.appSecret) missing.push('META_APP_SECRET');
  return missing;
}
