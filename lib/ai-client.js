// Browser helper for /api/ai. Never throws: failures come back as { ok: false, message }.
export async function callAI(op, ...args) {
  try {
    const res = await fetch('/api/ai', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ op, args }),
      signal: AbortSignal.timeout ? AbortSignal.timeout(290000) : undefined,
    });
    const data = await res.json().catch(() => null);
    if (data && typeof data.ok === 'boolean') return data;
    if (res.status === 504) return { ok: false, message: 'זה לקח יותר מדי זמן. נסה שוב.' };
    return { ok: false, message: 'שגיאה בשרת. נסה שוב.' };
  } catch (err) {
    if (err?.name === 'TimeoutError') return { ok: false, message: 'זה לקח יותר מדי זמן. נסה שוב.' };
    return { ok: false, message: 'החיבור נקטע. בדוק אינטרנט ונסה שוב.' };
  }
}
