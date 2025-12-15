import { postJson } from '../core/http.client.js';
import { buildAvailReq, VAN_BASE_URL } from '../core/builders.js';
import { safeJson } from '../core/parsers.js';

import { check, sleep } from 'k6';

import { avail_duration } from '../core/metrics.js';
import { routes } from '../matrices/routes.js';
import { paxList } from '../matrices/pax.js';

export default function smoke() {
  const route = routes[0];
  const pax = paxList[0];
  const req = buildAvailReq(route, 'ONEWAY', pax);

  const start = Date.now();
  const res = postJson(VAN_BASE_URL, req, { tags: { mode: 'SMOKE' } });
  avail_duration.add(Date.now() - start);

  check(res, {
    'http 2xx': r => r.status >= 200 && r.status < 300,
    'json parseable': r => !!safeJson(r),
  });

  sleep(1);
}
