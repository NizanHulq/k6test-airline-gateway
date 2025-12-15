import { postJson } from '../core/http.client.js';
import { buildAvailReq, buildFareReq, buildBookingReq, buildRetrieveReq, VAN_BASE_URL } from '../core/builders.js';
import { safeJson, getGoList } from '../core/parsers.js';
import { routes } from '../matrices/routes.js';
import { paxList } from '../matrices/pax.js';

import { avail_duration, fare_duration, booking_duration, retrieve_duration, chain_success, chain_failed } from '../core/metrics.js';
import { sleep } from 'k6';

const DRY_RUN = String(__ENV.DRY_RUN_BOOKING || 'true').toLowerCase() === 'true';
const LIMIT_SCENARIOS = Number(__ENV.LIMIT_SCENARIOS || 2);

export default function chainE2E() {
  if (__ITER >= LIMIT_SCENARIOS) return;

  const route = routes[__ITER % routes.length];
  const pax = paxList[__VU % paxList.length];

  // Avail
  const aReq = buildAvailReq(route, 'ONEWAY', pax);
  let t = Date.now();
  const aRes = postJson(VAN_BASE_URL, aReq, { tags: { mode: 'E2E', step: 'avail' } });
  avail_duration.add(Date.now() - t);
  const aJson = safeJson(aRes);
  const goList = getGoList(aJson) || [];
  if (!(aRes.status >= 200 && aRes.status < 300 && goList.length > 0)) {
    chain_failed.add(1); return;
  }

  // Fare
  const goSegment = goList[0];
  const fReq = buildFareReq({
    availabilityRequest: aReq,
    goFlight: [goSegment],
  });
  t = Date.now();
  const fRes = postJson(VAN_BASE_URL, fReq, { tags: { mode: 'E2E', step: 'fare' } });
  fare_duration.add(Date.now() - t);
  const fJson = safeJson(fRes);
  if (!(fRes.status >= 200 && fRes.status < 300 && fJson && fJson.totalFare !== undefined)) {
    chain_failed.add(1); return;
  }

  if (DRY_RUN) { chain_success.add(1); return; }

  // Booking
  const bReq = buildBookingReq({ availabilityRequest: aReq, fareRequest: fReq });
  t = Date.now();
  const bRes = postJson(VAN_BASE_URL, bReq, { tags: { mode: 'E2E', step: 'booking' } });
  booking_duration.add(Date.now() - t);
  const bJson = safeJson(bRes);
  const bookingCode = bJson?.bookingCode || bJson?.pnr || null;
  if (!(bRes.status >= 200 && bRes.status < 300 && bookingCode)) { chain_failed.add(1); return; }

  // Retrieve
  const rReq = buildRetrieveReq(bookingCode);
  t = Date.now();
  const rRes = postJson(VAN_BASE_URL, rReq, { tags: { mode: 'E2E', step: 'retrieve' } });
  retrieve_duration.add(Date.now() - t);
  const rJson = safeJson(rRes);
  const okRetrieve = rRes.status >= 200 && rRes.status < 300 && rJson && ((rJson.bookingCode || rJson.pnr) === bookingCode);
  if (okRetrieve) chain_success.add(1); else chain_failed.add(1);

  sleep(0.5);
}
