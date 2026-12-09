// TEMPORARY one-off production check of image generation. Removed right after the test.
import { createImage } from '../../creative-actions.js';
export const dynamic = 'force-dynamic';
export const maxDuration = 180;
export async function GET(req) {
  if (new URL(req.url).searchParams.get('k') !== 'c1c3709808b2bb0b73cf9b1df4e02eb6') return new Response('no', { status: 404 });
  const t = Date.now();
  const r = await createImage({ description: 'חלון ויטרינה מבריק אחרי ניקוי, אור בוקר', style: 'photo', format: 'portrait' });
  return Response.json({ ok: r.ok, message: r.message || null, ms: Date.now() - t, kind: r.image ? r.image.slice(0, 30) : null, bytes: r.image ? Math.round(r.image.length * 0.75) : 0 });
}
