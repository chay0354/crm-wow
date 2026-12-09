'use server';

import { aiConfig, explainAIError, AIError } from '../lib/openai.js';
import { runRole } from '../lib/team.js';
import { roleById } from '../lib/roles.js';

// Runs one role from the team screens. Roles only prepare work; nothing is sent, spent or published here.
export async function runRoleAction(id, input) {
  if (!aiConfig().key) return { ok: false, message: explainAIError(new AIError('missing', 401), 'noa_team_failed') };
  const role = roleById(id);
  if (!role || role.own) return { ok: false, message: 'תפקיד לא מוכר.' };
  const hasInput = String(input?.task || '').trim() || Object.values(input?.fields || {}).some((v) => String(v || '').trim()) || (input?.previous || []).length;
  if (!hasInput) return { ok: false, message: 'כתוב מה צריך, או הדבק נתונים.' };
  try {
    const output = await runRole(role.id, input);
    console.log(JSON.stringify({ audit: 'noa_team', role: role.n, approvals: output.actions.filter((a) => a.needsApproval).length, at: new Date().toISOString() }));
    return { ok: true, output };
  } catch (err) {
    return { ok: false, message: explainAIError(err, 'noa_team_failed') };
  }
}
