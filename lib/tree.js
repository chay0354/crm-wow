import { makeClient, currencyOffset, leadsFrom, INSIGHT_FIELDS, LIVE } from './meta.js';

// Full tree for the management screen: campaigns → ad sets → ads, with 7-day results per ad.
export async function loadTree(cfg) {
  const g = makeClient(cfg);
  const act = cfg.adAccountId;
  const creative = 'creative{id,thumbnail_url,image_url,body,title,call_to_action_type,object_story_spec}';
  const [account, campaigns, adsets, ads, campIns, adsetIns, adIns] = await Promise.all([
    g.request(act, { fields: 'name,currency' }),
    g.list(`${act}/campaigns`, { fields: 'id,name,status,effective_status,objective,daily_budget,lifetime_budget', effective_status: LIVE }),
    g.list(`${act}/adsets`, { fields: 'id,name,campaign_id,status,effective_status,daily_budget,lifetime_budget,optimization_goal', effective_status: LIVE }),
    g.list(`${act}/ads`, { fields: `id,name,adset_id,campaign_id,status,effective_status,${creative}`, effective_status: LIVE }),
    g.list(`${act}/insights`, { level: 'campaign', date_preset: 'last_7d', fields: `campaign_id,${INSIGHT_FIELDS}` }),
    g.list(`${act}/insights`, { level: 'adset', date_preset: 'last_7d', fields: `adset_id,${INSIGHT_FIELDS}` }),
    g.list(`${act}/insights`, { level: 'ad', date_preset: 'last_7d', fields: `ad_id,${INSIGHT_FIELDS}` }),
  ]);
  const offset = currencyOffset(account.currency);
  const m = (row) => {
    const spend = Number(row?.spend) || 0;
    const impressions = Number(row?.impressions) || 0;
    const clicks = Number(row?.clicks) || 0;
    const leads = leadsFrom(row?.actions);
    return { spend, impressions, clicks, leads, ctr: impressions ? (clicks / impressions) * 100 : 0, cpl: leads ? spend / leads : null };
  };
  const by = (rows, key) => Object.fromEntries(rows.map((r) => [r[key], m(r)]));
  const ci = by(campIns, 'campaign_id'), si = by(adsetIns, 'adset_id'), ai = by(adIns, 'ad_id');
  const budget = (x) => (x.daily_budget ? Number(x.daily_budget) / offset : null);

  const adView = (a) => {
    const c = a.creative || {};
    const ld = c.object_story_spec?.link_data;
    return {
      id: a.id,
      name: a.name,
      status: a.status,
      effective: a.effective_status,
      image: c.image_url || c.thumbnail_url || ld?.picture || null,
      body: c.body || ld?.message || '',
      title: c.title || ld?.name || '',
      description: ld?.description || '',
      link: ld?.link || ld?.call_to_action?.value?.link || '',
      cta: ld?.call_to_action?.type || c.call_to_action_type || '',
      editable: Boolean(ld && !ld.child_attachments),
      metrics: ai[a.id] || m(null),
    };
  };

  return {
    account: { name: account.name, currency: account.currency, offset },
    campaigns: campaigns.map((c) => ({
      id: c.id,
      name: c.name,
      status: c.status,
      effective: c.effective_status,
      objective: c.objective,
      dailyBudget: budget(c),
      lifetime: Boolean(c.lifetime_budget),
      metrics: ci[c.id] || m(null),
      adsets: adsets
        .filter((s) => s.campaign_id === c.id)
        .map((s) => ({
          id: s.id,
          name: s.name,
          status: s.status,
          effective: s.effective_status,
          dailyBudget: budget(s),
          lifetime: Boolean(s.lifetime_budget),
          metrics: si[s.id] || m(null),
          ads: ads.filter((a) => a.adset_id === s.id).map(adView),
        })),
    })),
  };
}
