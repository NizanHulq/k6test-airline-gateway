import { Trend, Counter, Rate } from 'k6/metrics';

export const avail_duration = new Trend('avail_duration');
export const fare_duration = new Trend('fare_duration');
export const booking_duration = new Trend('booking_duration');
export const retrieve_duration = new Trend('retrieve_duration');

export const chain_success = new Counter('chain_success');
export const chain_failed  = new Counter('chain_failed');

// LOAD-focused
export const http_ok = new Counter('http_ok');
export const http_error = new Counter('http_error');
export const avail_http_ok = new Counter('avail_http_ok');
export const avail_http_error = new Counter('avail_http_error');
export const fare_http_ok = new Counter('fare_http_ok');
export const fare_http_error = new Counter('fare_http_error');
export const ok_but_empty = new Counter('ok_but_empty');
