'use server';

import { revalidatePath } from 'next/cache';
import { getConfig } from '../lib/config.js';
import { readEntity, updateEntity, MetaError } from '../lib/meta.js';

// Executes one approved proposal. Everything is re-checked against Meta here:
// the browser only says which proposal was approved.
export async function approveProposal(p) {
  const cfg = getConfig();
  if (!cfg.allowWrites) {
    return { ok: false, message: 'המערכת במצב "הצעות בלבד". כדי שאישור יבצע שינוי, הגדר ALLOW_WRITES=true ב־Vercel.' };
  }
  if (!p || !/^\d+$|^[ac]\d+$/.test(String(p.entityId)) || !['increase', 'decrease', 'pause'].includes(p.kind)) {
    return { ok: false, message: 'הצעה לא תקינה.' };
  }

  try {
    const fresh = await readEntity(cfg, p.entityId);
    if (!cfg.mock && `act_${fresh.account_id}` !== cfg.adAccountId) {
      return { ok: false, message: 'הקמפיין לא שייך לחשבון המודעות של המערכת.' };
    }

    let params;
    if (p.kind === 'pause') {
      if (fresh.effective_status !== 'ACTIVE') return { ok: false, message: 'הקמפיין כבר לא פעיל. רענן את הדף.' };
      params = { status: 'PAUSED' };
    } else {
      const current = Number(fresh.daily_budget);
      const next = Number(p.proposedMinor);
      if (!current || current !== Number(p.currentMinor)) {
        return { ok: false, message: 'התקציב השתנה מאז שההצעה נוצרה. רענן את הדף לקבלת הצעה מעודכנת.' };
      }
      const change = Math.abs(next - current) / current;
      if (!(next > 0) || change > cfg.maxChangePct / 100 + 0.01) {
        return { ok: false, message: `השינוי חורג מהמקסימום שהוגדר (${cfg.maxChangePct}%).` };
      }
      if (p.kind === 'increase' && next <= current) return { ok: false, message: 'הצעה לא תקינה.' };
      if (p.kind === 'decrease' && next >= current) return { ok: false, message: 'הצעה לא תקינה.' };
      params = { daily_budget: Math.round(next) };
    }

    await updateEntity(cfg, p.entityId, params);
    console.log(JSON.stringify({ audit: 'noa_action', at: new Date().toISOString(), entity: p.entityId, name: fresh.name, kind: p.kind, before: fresh.daily_budget, params }));
    revalidatePath('/');
    return { ok: true, message: p.kind === 'pause' ? 'הושהה.' : 'התקציב עודכן ב־Meta.' };
  } catch (err) {
    console.error('noa_action_failed', p.entityId, err instanceof MetaError ? err.message : err);
    return { ok: false, message: err instanceof MetaError ? `Meta החזירה שגיאה: ${err.message}` : 'שגיאה בביצוע. נסה שוב.' };
  }
}
