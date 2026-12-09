// Plain-text version of an output, for handing to the next role and for copying.
export function outputText(o) {
  if (!o) return '';
  const lines = [o.summary];
  for (const s of o.sections || []) lines.push(`\n${s.title}:`, ...(s.items || []).map((i) => `• ${i}`));
  if (o.table?.columns?.length) {
    lines.push(`\n${o.table.title || 'טבלה'}:`, o.table.columns.join(' | '), ...(o.table.rows || []).map((r) => (r || []).join(' | ')));
  }
  if (o.actions?.length) lines.push('\nצעדים:', ...o.actions.map((a) => `• ${a.text}${a.needsApproval ? ' (דורש אישור)' : ''}`));
  if (o.questions?.length) lines.push('\nחסר:', ...o.questions.map((q) => `• ${q}`));
  return lines.join('\n');
}
