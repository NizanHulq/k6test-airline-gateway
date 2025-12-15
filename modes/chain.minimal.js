import { postJson } from '../core/http.client.js';
import { buildAvailReq, buildFareReq, VAN_BASE_URL } from '../core/builders.js';
import { safeJson, getGoList, getBackList, isEmptyGo, isEmptyBack } from '../core/parsers.js';
import { routes } from '../matrices/routes.js';
import { paxList } from '../matrices/pax.js';
import { trips } from '../matrices/trips.js';

import { sleep } from 'k6';
import { avail_duration, fare_duration, chain_success, chain_failed } from '../core/metrics.js';

export default function chainMinimal() {
  const route = routes[__ITER % routes.length];
  const pax = paxList[__VU % paxList.length];
  const trip = trips[__VU % trips.length];

  const availReq = buildAvailReq(route, trip, pax);
  const t1 = Date.now();
  const availRes = postJson(VAN_BASE_URL, availReq, { tags: { mode: 'CHAIN_MIN', step: 'avail' } });
  const availMs = Date.now() - t1;
  avail_duration.add(availMs);

  const availJson = safeJson(availRes);

  const go = getGoList(availJson);
  const back = trip === 'RETURN' ? getBackList(availJson) : [];

  const okAvail = availRes.status >= 200 && availRes.status < 300 &&
    (trip === 'ONEWAY' ? !isEmptyGo(go) : (!isEmptyGo(go) && !isEmptyBack(back)));

  if (!okAvail) {
    chain_failed.add(1);
    return;
  }

  const fareReq = buildFareReq({
    availabilityRequest: availReq,
    goFlight: Array.isArray(go) && go.length ? [go[0]] : [],
    backFlight: trip === 'RETURN' && Array.isArray(back) && back.length ? [back[0]] : [],
  });
  const t2 = Date.now();
  const fareRes = postJson(VAN_BASE_URL, fareReq, { tags: { mode: 'CHAIN_MIN', step: 'fare' } });
  const fareMs = Date.now() - t2;
  fare_duration.add(fareMs);

  const fareJson = safeJson(fareRes);
  const okFare = fareRes.status >= 200 && fareRes.status < 300 && fareJson && (fareJson.totalFare !== undefined);

  if (okFare) chain_success.add(1); else chain_failed.add(1);

  sleep(0.5);
}
