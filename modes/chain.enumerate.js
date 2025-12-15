import { postJson } from '../core/http.client.js';
import { buildAvailReq, buildFareReq, VAN_BASE_URL } from '../core/builders.js';
import { safeJson, getGoList, getBackList } from '../core/parsers.js';
import { routes } from '../matrices/routes.js';
import { paxList } from '../matrices/pax.js';

import { Trend, Counter } from 'k6/metrics';
import { sleep } from 'k6';

export const fare_combo_checked = new Counter('fare_combo_checked');
export const fare_combo_ok = new Counter('fare_combo_ok');
export const fare_combo_failed = new Counter('fare_combo_failed');
export const slow_avail = new Trend('slow_avail');

const LIMIT_GO = Number(__ENV.LIMIT_GO || 5);
const LIMIT_BACK = Number(__ENV.LIMIT_BACK || 5);

export default function chainEnumerate() {
  const route = routes[__ITER % routes.length];
  const pax = paxList[__VU % paxList.length];

  const availReq = buildAvailReq(route, 'RETURN', pax); // RETURN gives more combos
  const t1 = Date.now();
  const availRes = postJson(VAN_BASE_URL, availReq, { tags: { mode: 'ENUM_FARE', step: 'avail' } });
  const aMs = Date.now() - t1;
  if (aMs > 60000) slow_avail.add(aMs);

  const availJson = safeJson(availRes) || {};
  const go = (getGoList(availJson) || []).slice(0, LIMIT_GO);
  const back = (getBackList(availJson) || []).slice(0, LIMIT_BACK);

  for (let i = 0; i < go.length; i++) {
    for (let j = 0; j < back.length; j++) {
      const fareReq = buildFareReq({
        availabilityRequest: availReq,
        goFlight: [go[i]],
        backFlight: [back[j]],
      });
      const fareRes = postJson(VAN_BASE_URL, fareReq, { tags: { mode: 'ENUM_FARE', step: 'fare' } });
      fare_combo_checked.add(1);
      const ok = fareRes.status >= 200 && fareRes.status < 300;
      if (ok) fare_combo_ok.add(1); else fare_combo_failed.add(1);
      sleep(0.05);
    }
  }
  sleep(0.5);
}
