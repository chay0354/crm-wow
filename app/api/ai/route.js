// Long AI calls (ads, images, agents, super agent) go through this route instead of server actions.
// Server actions run one at a time and block page navigation while they wait, and a dropped
// connection mid-call crashes the page. A plain fetch here does neither, and calls run in parallel.
import { generateConcepts, generateImage, createImage } from '../../creative-actions.js';
import { runRoleAction } from '../../team-actions.js';
import { chiefAction } from '../../agent-actions.js';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

const OPS = {
  concepts: (a) => generateConcepts(a[0]),
  image: (a) => generateImage(a[0]),
  freeImage: (a) => createImage(a[0]),
  role: (a) => runRoleAction(a[0], a[1]),
  chief: (a) => chiefAction(a[0], a[1]),
};

export async function POST(req) {
  let body;
  try { body = await req.json(); } catch { return Response.json({ ok: false, message: 'בקשה לא תקינה.' }, { status: 400 }); }
  const op = OPS[body?.op];
  if (!op) return Response.json({ ok: false, message: 'פעולה לא מוכרת.' }, { status: 400 });
  try {
    return Response.json(await op(Array.isArray(body.args) ? body.args : []));
  } catch (err) {
    console.error('noa_ai_route_failed', body.op, err?.message);
    return Response.json({ ok: false, message: 'שגיאה בביצוע. נסה שוב.' }, { status: 500 });
  }
}
