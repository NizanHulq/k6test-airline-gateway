export function handleSummary(data, mode) {
  const out = [];
  out.push(`=== SUMMARY (${mode}) ===`);

  if (mode === 'SMOKE') {
    const checkValues = data.metrics['checks']?.values || {};
    const passes = checkValues.passes || 0;
    const fails = checkValues.fails || 0;
    const totalChecks = passes + fails;
    const passPct = totalChecks ? ((passes / totalChecks) * 100).toFixed(2) : '0.00';
    out.push(`Smoke checks: ${passes}/${totalChecks} (${passPct}%)`);
  } else {
    const chainSuccess = data.metrics['chain_success']?.values?.count || 0;
    const chainFailed = data.metrics['chain_failed']?.values?.count || 0;
    const totalChains = chainSuccess + chainFailed;
    const successPct = totalChains ? ((chainSuccess / totalChains) * 100).toFixed(2) : '0.00';
    out.push(`Chain success: ${chainSuccess}/${totalChains} (${successPct}%)`);
  }

  const availP95 = data.metrics['avail_duration']?.values?.['p(95)'];
  const fareP95 = data.metrics['fare_duration']?.values?.['p(95)'];

  if (availP95 !== undefined) out.push(`p95 avail_duration = ${availP95} ms`);
  if (fareP95 !== undefined) out.push(`p95 fare_duration = ${fareP95} ms`);

  return { stdout: out.join('\n') + '\n' };
}
