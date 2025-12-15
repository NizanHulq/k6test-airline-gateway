export function optionsFactory(mode) {
  const MAX_VUS = Number(__ENV.MAX_VUS || 50);
  const TIMEOUT_MS = Number(__ENV.TIMEOUT_MS || 65000);
  const GRACEFUL_STOP = __ENV.GRACEFUL_STOP || '30s';

  const common = {
    thresholds: {
      http_req_failed: ['rate<0.03'],
    },
    insecureSkipTLSVerify: true,
  };

  if (mode === 'SMOKE') {
    return {
      ...common,
      scenarios: {
        smoke: {
          executor: 'constant-arrival-rate',
          rate: 1,
          timeUnit: '5s',
          duration: '1m',
          preAllocatedVUs: 5,
          maxVUs: 15,
          gracefulStop: GRACEFUL_STOP,
        },
      },
    };
  }

  if (mode === 'CHAIN_MIN' || mode === 'ENUM_FARE' || mode === 'E2E') {
    return {
      ...common,
      scenarios: {
        chain: {
          executor: 'shared-iterations',
          vus: 10,
          iterations: 40,
          maxDuration: '10m',
          gracefulStop: GRACEFUL_STOP,
        },
      },
      thresholds: {
        ...common.thresholds,
        avail_duration: ['p(95)<60000'],
        fare_duration: ['p(95)<10000'],
      },
    };
  }

  if (mode === 'LOAD') {
    // Prefer STAGES JSON, else fallback to simple steps
    let stages;
    try { stages = JSON.parse(__ENV.STAGES || '[]'); } catch (e) { stages = []; }
    if (!stages.length) {
      const RPS_1 = Number(__ENV.RPS_1 || 10);
      const RPS_2 = Number(__ENV.RPS_2 || 50);
      stages = [
        { target: RPS_1, duration: '2m' },
        { target: RPS_2, duration: '5m' },
        { target: 0, duration: '1m' },
      ];
    }
    return {
      ...common,
      scenarios: {
        load: {
          executor: 'ramping-arrival-rate',
          timeUnit: '1s',
          preAllocatedVUs: Math.min(MAX_VUS, 200),
          maxVUs: MAX_VUS,
          stages,
          gracefulStop: GRACEFUL_STOP,
        },
      },
      thresholds: {
        ...common.thresholds,
        // Data-aware gates intentionally omitted in LOAD
        // Only SLA-ish duration thresholds if the target produces those metrics
        // avail_duration/fare_duration are optional based on LOAD_TARGET
      },
    };
  }

  throw new Error(`Unknown mode in optionsFactory: ${mode}`);
}
