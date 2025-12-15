import http from 'k6/http';

function resolveTimeout(override) {
  if (override) {
    const value = String(override).trim();
    if (/^\d+$/.test(value)) return `${value}ms`;
    return value;
  }
  return '65000ms';
}

export function postJson(url, payload, params = {}) {
  const headers = Object.assign(
    {
      'Content-Type': 'application/x-www-form-urlencoded',
      'Accept': '*/*',
      'Accept-Language': __ENV.ACCEPT_LANG || 'id',
      'User-Agent': __ENV.USER_AGENT || 'k6-script',
    },
    params.headers || {},
  );

  const timeout = params.timeout || resolveTimeout(__ENV.TIMEOUT_MS);
  const bodyObject = payload || {};
  const encodedBody = `requeststring=${encodeURIComponent(JSON.stringify(bodyObject))}`;

  const requestParams = {
    headers,
    tags: params.tags || {},
    timeout,
  };

  return http.post(url, encodedBody, requestParams);
}

export function getJson(url, params = {}) {
  const headers = Object.assign(
    {
      'Accept': 'application/json',
      'Accept-Language': __ENV.ACCEPT_LANG || 'id',
      'User-Agent': __ENV.USER_AGENT || 'k6-script',
    },
    params.headers || {},
  );

  const requestParams = {
    headers,
    tags: params.tags || {},
    timeout: params.timeout || resolveTimeout(__ENV.TIMEOUT_MS),
  };

  return http.get(url, requestParams);
}
