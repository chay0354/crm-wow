// Ad agent rules: turn last-7-day numbers into budget proposals the owner approves.
// Deterministic on purpose: every proposal carries the numbers that triggered it.

const ils = (n) => `₪${Math.round(n).toLocaleString('he-IL')}`;

export function buildProposals(data, cfg) {
  const { budgetEntities, week, totalDailyBudget, account } = data;
  const benchmark = cfg.targetCpl || week.cpl; // target CPL, else the account's own average
  const benchmarkLabel = cfg.targetCpl ? 'היעד שהגדרת' : 'ממוצע החשבון';
  const pct = cfg.maxChangePct / 100;
  const proposals = [];
  const notes = [];
  let headroom = cfg.maxTotalDailyBudget - totalDailyBudget;

  for (const e of budgetEntities) {
    if (e.status !== 'ACTIVE') continue;
    const where = e.type === 'adset' ? `${e.campaignName} › ${e.name}` : e.name;
    const base = { entityId: e.id, entityType: e.type, name: where, currentMinor: e.budgetMinor, current: e.dailyBudget };

    // 1) Spending with no leads at all → pause.
    const noLeadLimit = benchmark ? benchmark * 2 : e.dailyBudget * 3;
    if (e.leads === 0 && e.spend >= noLeadLimit && e.spend > 0) {
      proposals.push({
        ...base,
        kind: 'pause',
        title: `להשהות את "${where}"`,
        reason: `הוציא ${ils(e.spend)} ב־7 ימים בלי אף ליד${benchmark ? ` (פי ${(e.spend / benchmark).toFixed(1)} מעלות ליד של ${benchmarkLabel})` : ''}.`,
        impact: `חוסך עד ${ils(e.dailyBudget)} ביום.`,
      });
      continue;
    }

    if (!benchmark || !e.leads) continue;

    // 2) Clearly cheaper leads than the benchmark → raise budget, within the account cap.
    if (e.leads >= 3 && e.cpl <= benchmark * 0.75) {
      let next = Math.round(e.dailyBudget * (1 + pct));
      if (next - e.dailyBudget > headroom) next = Math.floor(e.dailyBudget + Math.max(0, headroom));
      if (next - e.dailyBudget >= 5) {
        headroom -= next - e.dailyBudget;
        proposals.push({
          ...base,
          kind: 'increase',
          proposed: next,
          proposedMinor: Math.round(next * account.offset),
          title: `להגדיל תקציב ל"${where}" ל־${ils(next)} ביום`,
          reason: `עלות לליד ${ils(e.cpl)} — זול ב־${Math.round((1 - e.cpl / benchmark) * 100)}% מ${benchmarkLabel} (${ils(benchmark)}), ${e.leads} לידים ב־7 ימים.`,
          impact: `‎+${ils(next - e.dailyBudget)} ביום · צפי של כ־${((next - e.dailyBudget) / e.cpl * 7).toFixed(0)} לידים נוספים בשבוע.`,
        });
      } else {
        notes.push(`"${where}" מביא לידים זולים, אבל הגעת לתקרת התקציב היומי (${ils(cfg.maxTotalDailyBudget)}).`);
      }
      continue;
    }

    // 3) Clearly more expensive → cut budget.
    if (e.cpl >= benchmark * 1.5 && e.spend >= benchmark * 2) {
      const next = Math.max(1, Math.round(e.dailyBudget * (1 - pct)));
      proposals.push({
        ...base,
        kind: 'decrease',
        proposed: next,
        proposedMinor: Math.round(next * account.offset),
        title: `להקטין תקציב ל"${where}" ל־${ils(next)} ביום`,
        reason: `עלות לליד ${ils(e.cpl)} — יקר ב־${Math.round((e.cpl / benchmark - 1) * 100)}% מ${benchmarkLabel} (${ils(benchmark)}).`,
        impact: `חוסך ${ils(e.dailyBudget - next)} ביום.`,
      });
    }
  }

  for (const c of data.campaigns) {
    if (c.status === 'ACTIVE' && c.impressions >= 2000 && c.ctr < 0.6) {
      notes.push(`ב"${c.name}" אחוז ההקלקה ${c.ctr.toFixed(2)}% — נמוך. כדאי לרענן את המודעות.`);
    }
    if (c.status === 'ACTIVE' && c.hasLifetimeBudget) {
      notes.push(`"${c.name}" עובד עם תקציב כולל (Lifetime) — הסוכן לא משנה אותו אוטומטית.`);
    }
  }

  return { proposals, notes, benchmark, benchmarkLabel };
}
