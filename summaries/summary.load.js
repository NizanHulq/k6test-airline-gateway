import { _getEmptySamplesForSummary } from '../modes/load.js';

export function handleSummary(data, mode) {
  const httpOk = data.metrics['http_ok']?.count || 0;
  const httpErr = data.metrics['http_error']?.count || 0;
  const availP95 = data.metrics['avail_duration']?.values?.['p(95)'];
  const fareP95  = data.metrics['fare_duration']?.values?.['p(95)'];

  let out = [];
  out.push(`=== LOAD SUMMARY ===`);
  out.push(`HTTP ok/error = ${httpOk}/${httpErr}`);
  if (availP95 !== undefined) out.push(`p95 avail_duration = ${availP95} ms`);
  if (fareP95  !== undefined) out.push(`p95 fare_duration = ${fareP95} ms`);

  const emptyCount = data.metrics['ok_but_empty']?.count || 0;
  out.push(`HTTP OK but empty results: ${emptyCount}`);

  const samples = _getEmptySamplesForSummary();
  if (samples.length) {
    out.push(`--- Examples (max 100) ---`);
    samples.forEach(s => out.push(`- ${s}`));
  }

  return { stdout: out.join('\n') + '\n' };
}

