export function handleSummary(data, mode) {
  const chainSuccess = data.metrics['chain_success']?.values?.count || 0;
  const chainFailed = data.metrics['chain_failed']?.values?.count || 0;
  const total = chainSuccess + chainFailed;
  const successPct = total ? ((chainSuccess / total) * 100).toFixed(2) : '0.00';

  const availP95 = data.metrics['avail_duration']?.values?.['p(95)'];
  const fareP95 = data.metrics['fare_duration']?.values?.['p(95)'];
  const bookP95 = data.metrics['booking_duration']?.values?.['p(95)'];
  const retP95  = data.metrics['retrieve_duration']?.values?.['p(95)'];

  let out = [];
  out.push(`=== SUMMARY (${mode}) ===`);
  out.push(`E2E success: ${chainSuccess}/${total} (${successPct}%)`);
  if (availP95 !== undefined) out.push(`p95 avail_duration = ${availP95} ms`);
  if (fareP95 !== undefined) out.push(`p95 fare_duration = ${fareP95} ms`);
  if (bookP95 !== undefined) out.push(`p95 booking_duration = ${bookP95} ms`);
  if (retP95  !== undefined) out.push(`p95 retrieve_duration = ${retP95} ms`);
  return { stdout: out.join('\n') + '\n' };
}
