import { makeClient } from './meta.js';

// Read-only checks that a live campaign can actually be launched. Each check runs on its own,
// so one failure doesn't hide the others.
export async function checkReadiness(cfg) {
  const g = makeClient(cfg);
  const act = cfg.adAccountId;
  const safe = (p) => p.then((v) => ({ v }), (e) => ({ e: e.message || String(e) }));

  const [acc, perms, pages, pixel, myPages, pageDirect] = await Promise.all([
    safe(g.request(act, { fields: 'name,account_status,disable_reason,funding_source,funding_source_details' })),
    safe(g.request('me/permissions')),
    safe(g.list(`${act}/promote_pages`, { fields: 'id,name' })),
    safe(g.request(cfg.pixelId, { fields: 'name,last_fired_time' })),
    safe(g.list('me/accounts', { fields: 'id,name,tasks' })),
    safe(g.request(cfg.pageId, { fields: 'id,name' })),
  ]);

  const checks = [];
  checks.push({
    label: 'חשבון המודעות פעיל',
    ok: acc.v?.account_status === 1,
    detail: acc.e || (acc.v?.account_status === 1 ? acc.v.name : `סטטוס ${acc.v?.account_status} (disable_reason ${acc.v?.disable_reason})`),
  });
  const hasFunding = Boolean(acc.v?.funding_source || acc.v?.funding_source_details?.id);
  checks.push({
    label: 'אמצעי תשלום מוגדר',
    ok: hasFunding,
    detail: acc.e || (hasFunding ? acc.v.funding_source_details?.display_string || 'מוגדר' : 'אין אמצעי תשלום — מוסיפים ב־Billing של חשבון המודעות'),
  });
  const granted = new Set((perms.v?.data || []).filter((p) => p.status === 'granted').map((p) => p.permission));
  const needed = ['ads_management', 'ads_read'];
  const missingPerms = needed.filter((p) => !granted.has(p));
  checks.push({
    label: 'הרשאות הטוקן (ads_management, ads_read)',
    ok: !perms.e && missingPerms.length === 0,
    detail: perms.e || (missingPerms.length ? `חסר: ${missingPerms.join(', ')}` : 'קיימות'),
  });
  // The page is usable for ads when the System User has the ADVERTISE task on it.
  const page = (myPages.v || []).find((p) => p.id === cfg.pageId);
  const canAdvertise = Boolean(page && (page.tasks || []).some((t) => t === 'ADVERTISE' || t === 'MANAGE'));
  checks.push({
    label: 'הרשאה לפרסם בשם הדף',
    ok: canAdvertise,
    detail: myPages.e || (canAdvertise ? page.name : page ? `לדף ${page.name} אין הרשאת פרסום (ADVERTISE)` : `הדף ${cfg.pageId} לא משויך ל־System User`),
  });
  checks.push({
    label: 'פיקסל באתר (נדרש רק למטרת "לידים מהאתר")',
    ok: Boolean(pixel.v?.last_fired_time),
    optional: true,
    detail: pixel.e || (pixel.v?.last_fired_time ? `פעיל, אירוע אחרון: ${pixel.v.last_fired_time.slice(0, 10)}` : 'הפיקסל עוד לא שלח אירועים — האתר לא מחובר'),
  });
  const diag = {
    permissions: [...granted].sort().join(', ') || perms.e || '—',
    systemUserPages: myPages.e || (myPages.v || []).map((p) => `${p.name} (${p.id}) [${(p.tasks || []).join('/')}]`).join(' · ') || 'אין',
    promotePages: pages.e || (pages.v || []).map((p) => `${p.name} (${p.id})`).join(' · ') || 'אין',
    configuredPage: pageDirect.e ? `${cfg.pageId}: ${pageDirect.e}` : `${pageDirect.v.name} (${pageDirect.v.id})`,
    funding: acc.e || `funding_source: ${acc.v?.funding_source ? 'יש' : 'אין'} · funding_source_details: ${acc.v?.funding_source_details ? 'יש' : 'אין'}`,
  };
  return { diag, checks, ready: checks.filter((c) => !c.optional).every((c) => c.ok) };
}
