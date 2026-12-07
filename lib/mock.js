// Demo data for local development only (META_MOCK=1). Shaped like real Graph API responses.
const lead = (n) => [{ action_type: 'lead', value: String(n) }];

const CAMPAIGNS = [
  { id: 'c1', name: 'לידים — חלונות אלומיניום', status: 'ACTIVE', effective_status: 'ACTIVE', objective: 'OUTCOME_LEADS', daily_budget: '25000' },
  { id: 'c2', name: 'רימרקטינג — מבקרי אתר', status: 'ACTIVE', effective_status: 'ACTIVE', objective: 'OUTCOME_LEADS' },
  { id: 'c3', name: 'מודעות — ויטרינות לעסקים', status: 'ACTIVE', effective_status: 'ACTIVE', objective: 'OUTCOME_LEADS', daily_budget: '15000' },
  { id: 'c4', name: 'קמפיין חורף (ישן)', status: 'PAUSED', effective_status: 'PAUSED', objective: 'OUTCOME_TRAFFIC', daily_budget: '10000' },
];
const ADSETS = [
  { id: 'a1', name: 'רימרקטינג 30 יום', campaign_id: 'c2', status: 'ACTIVE', effective_status: 'ACTIVE', daily_budget: '8000' },
  { id: 'a2', name: 'רימרקטינג 180 יום', campaign_id: 'c2', status: 'ACTIVE', effective_status: 'ACTIVE', daily_budget: '6000' },
  { id: 'a3', name: 'כל הארץ 25–55', campaign_id: 'c1', status: 'ACTIVE', effective_status: 'ACTIVE' },
];
const story = (message, name, cta) => ({ object_story_spec: { link_data: { message, name, link: 'https://wowindow.com', call_to_action: { type: cta } } } });
const ADS = [
  { id: 'ad1', name: 'חלון לפני ואחרי', adset_id: 'a3', campaign_id: 'c1', status: 'ACTIVE', effective_status: 'ACTIVE', creative: story('חלונות אלומיניום בהתאמה אישית, מדידה חינם והתקנה תוך 14 יום. מבקשים הצעת מחיר ומקבלים תשובה עוד היום.', 'הצעת מחיר תוך 24 שעות', 'GET_QUOTE') },
  { id: 'ad2', name: 'המלצת לקוח', adset_id: 'a3', campaign_id: 'c1', status: 'PAUSED', effective_status: 'PAUSED', creative: story('"החלונות הגיעו בזמן וההתקנה הייתה נקייה" — משפחת כהן, רעננה.', 'לקוחות ממליצים', 'LEARN_MORE') },
  { id: 'ad3', name: 'רימרקטינג כללי', adset_id: 'a1', campaign_id: 'c2', status: 'ACTIVE', effective_status: 'ACTIVE', creative: story('ראיתם אצלנו חלון שאהבתם? השאירו פרטים ונחזור עם הצעה.', 'עדיין מתלבטים?', 'CONTACT_US') },
];
const CAMP_INS = [
  { campaign_id: 'c1', spend: '1680.40', impressions: '61200', clicks: '1180', actions: lead(41) },
  { campaign_id: 'c2', spend: '905.10', impressions: '22100', clicks: '310', actions: lead(9) },
  { campaign_id: 'c3', spend: '1012.75', impressions: '48900', clicks: '220', actions: lead(0) },
  { campaign_id: 'c4', spend: '0', impressions: '0', clicks: '0' },
];
const ADSET_INS = [
  { adset_id: 'a1', spend: '540.00', impressions: '12100', clicks: '210', actions: lead(8) },
  { adset_id: 'a2', spend: '365.10', impressions: '10000', clicks: '100', actions: lead(1) },
];

function dailyRows() {
  const rows = [];
  const base = new Date('2026-11-23T00:00:00Z');
  const spend = [380, 402, 395, 410, 388, 420, 415, 455, 470, 462, 498, 512, 505, 530];
  const leads = [5, 6, 5, 7, 6, 6, 7, 6, 8, 7, 7, 8, 7, 9];
  for (let i = 0; i < 14; i++) {
    const d = new Date(base.getTime() + i * 86400000).toISOString().slice(0, 10);
    rows.push({ date_start: d, date_stop: d, spend: String(spend[i]), impressions: String(14000 + i * 300), clicks: String(220 + i * 5), actions: lead(leads[i]) });
  }
  return rows;
}

export async function mockGraph(path, params, method) {
  if (method === 'POST') return { success: true };
  if (/^act_[^/]+$/.test(path)) {
    return { name: 'Wowindow Ads (דמו)', currency: 'ILS', account_status: 1, timezone_name: 'Asia/Jerusalem' };
  }
  if (path.endsWith('/campaigns')) return { data: CAMPAIGNS };
  if (path.endsWith('/adsets')) return { data: ADSETS };
  if (path.endsWith('/ads')) return { data: ADS };
  if (path.endsWith('/insights')) {
    if (params.level === 'campaign') return { data: CAMP_INS };
    if (params.level === 'adset') return { data: ADSET_INS };
    if (params.level === 'ad') return { data: [{ ad_id: 'ad1', spend: '1210.00', impressions: '44100', clicks: '880', actions: lead(33) }, { ad_id: 'ad3', spend: '540.00', impressions: '12100', clicks: '210', actions: lead(8) }] };
    if (params.time_increment) return { data: dailyRows() };
    return { data: [{ spend: '312.40', impressions: '9800', clicks: '160', actions: lead(4) }] };
  }
  const entity = [...CAMPAIGNS, ...ADSETS].find((e) => e.id === path);
  if (entity) return { ...entity, account_id: 'mock' };
  return { data: [] };
}
