export function handleSummary(data, mode) {
  const checked = data.metrics['fare_combo_checked']?.count || 0;
  const ok = data.metrics['fare_combo_ok']?.count || 0;
  const failed = data.metrics['fare_combo_failed']?.count || 0;
  const availP95 = data.metrics['avail_duration']?.values?.['p(95)'];
  const fareP95 = data.metrics['fare_duration']?.values?.['p(95)'];

  let out = [];
  out.push(`=== SUMMARY (${mode}) ===`);
  out.push(`Fare combos: checked=${checked}, ok=${ok}, failed=${failed}`);
  if (availP95 !== undefined) out.push(`p95 avail_duration = ${availP95} ms`);
  if (fareP95 !== undefined) out.push(`p95 fare_duration = ${fareP95} ms`);
  out.push(`Note: slow_avail metric records availability > 60s (inspect in trend series).`);
  return { stdout: out.join('\n') + '\n' };
}

