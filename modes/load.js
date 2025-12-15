import { postJson } from '../core/http.client.js';
import { buildAvailReq, buildFareReq, VAN_BASE_URL } from '../core/builders.js';
import { safeJson, getGoList, getBackList, isEmptyGo, isEmptyBack } from '../core/parsers.js';
import { routes } from '../matrices/routes.js';
import { paxList } from '../matrices/pax.js';
import { http_ok, http_error, avail_http_ok, avail_http_error, fare_http_ok, fare_http_error, ok_but_empty, avail_duration, fare_duration } from '../core/metrics.js';
import { sleep } from 'k6';

const TARGET = __ENV.LOAD_TARGET || 'AVAIL';

// local memory for summary
const emptySamples = [];
const MAX_EMPTY_SAMPLES = 100;

function recordEmpty(route, pax, trip, goCount, backCount) {
  if (emptySamples.length < MAX_EMPTY_SAMPLES) {
    emptySamples.push(`${route.from}-${route.to} | ${pax.ADT}ADT${pax.CHD ? (pax.CHD + 'CHD') : ''}${pax.INF ? (pax.INF + 'INF') : ''} | ${trip} -> listItemGo:${goCount}${trip === 'RETURN' ? ', listItemBack:' + backCount : ''}`);
  }
}

export default function loadMode() {
  const route = routes[__ITER % routes.length];
  const pax = paxList[__VU % paxList.length];

  if (TARGET === 'AVAIL') {
    const availReq = buildAvailReq(route, 'ONEWAY', pax);
    const t = Date.now();
    const res = postJson(VAN_BASE_URL, availReq, { tags: { mode: 'LOAD', target: 'AVAIL' } });
    avail_duration.add(Date.now() - t);
    if (res.status >= 200 && res.status < 300) {
      avail_http_ok.add(1); http_ok.add(1);
      const json = safeJson(res) || {};
      const go = getGoList(json);
      if (isEmptyGo(go)) {
        ok_but_empty.add(1);
        recordEmpty(route, pax, 'ONEWAY', (go || []).length, 0);
      }
    } else {
      avail_http_error.add(1); http_error.add(1);
    }
  } else if (TARGET === 'FARE') {
    const availabilitySample = buildAvailReq(route, 'ONEWAY', pax);
    const fareReq = buildFareReq({ availabilityRequest: availabilitySample });
    const t = Date.now();
    const res = postJson(VAN_BASE_URL, fareReq, { tags: { mode: 'LOAD', target: 'FARE' } });
    fare_duration.add(Date.now() - t);
    if (res.status >= 200 && res.status < 300) { fare_http_ok.add(1); http_ok.add(1); } else { fare_http_error.add(1); http_error.add(1); }
  } else {
    // CHAIN: Avail + Fare (short path, first valid)
    const aReq = buildAvailReq(route, 'RETURN', pax);
    let t = Date.now();
    const aRes = postJson(VAN_BASE_URL, aReq, { tags: { mode: 'LOAD', target: 'CHAIN', step: 'avail' } });
    avail_duration.add(Date.now() - t);

    if (aRes.status >= 200 && aRes.status < 300) {
      avail_http_ok.add(1); http_ok.add(1);
      const aJson = safeJson(aRes) || {};
      const go = getGoList(aJson);
      const back = getBackList(aJson);
      const empty = isEmptyGo(go) || isEmptyBack(back);
      if (empty) {
        ok_but_empty.add(1);
        recordEmpty(route, pax, 'RETURN', (go || []).length, (back || []).length);
      } else {
        const fReq = buildFareReq({
          availabilityRequest: aReq,
          goFlight: Array.isArray(go) && go.length ? [go[0]] : [],
          backFlight: Array.isArray(back) && back.length ? [back[0]] : [],
        });
        t = Date.now();
        const fRes = postJson(VAN_BASE_URL, fReq, { tags: { mode: 'LOAD', target: 'CHAIN', step: 'fare' } });
        fare_duration.add(Date.now() - t);
        if (fRes.status >= 200 && fRes.status < 300) { fare_http_ok.add(1); http_ok.add(1); } else { fare_http_error.add(1); http_error.add(1); }
      }
    } else {
      avail_http_error.add(1); http_error.add(1);
    }
  }

  // Stash samples for summary
  if (emptySamples.length) __ENV.__EMPTY_SAMPLES__ = JSON.stringify(emptySamples);

  sleep(0.01);
}

// Export samples for summary file (k6 modules are singletons per VU; we'll read env var in summary)
export function _getEmptySamplesForSummary() {
  try { return JSON.parse(__ENV.__EMPTY_SAMPLES__ || '[]'); } catch (e) { return []; }
}
