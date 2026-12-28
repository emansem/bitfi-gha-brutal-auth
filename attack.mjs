import { setTimeout as sleep } from 'node:timers/promises';

const HOST = 'https://auth.bitfifinance.com';
const API = 'https://api.bitfifinance.com';
const ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InV1bHRxZWZ3YWxoeHZtY3l6aWhsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODk2MzA5ODAsImV4cCI6MjEwNTIwNjk4MH0.4eaBFBavT2k89Aveykx9i9NwRM-pF-KpDDXtBnWHJx4';
const TOKEN = 'eyJhbGciOiJFUzI1NiIsImtpZCI6IjIyODI0MTcxLTM3MGItNGJmZC1hYmJhLTdlMjhkOWI3NTQ5NCIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJodHRwczovL3V1bHRxZWZ3YWxoeHZtY3l6aWhsLnN1cGFiYXNlLmNvL2F1dGgvdjEiLCJzdWIiOiJjNmQ4YjFmYi03ZWYxLTQ4NGQtOTdlZS03N2Y0Y2Y5NzZiMjYiLCJhdWQiOiJhdXRoZW50aWNhdGVkIiwiZXhwIjoxNzk4NDc0NjIwLCJpYXQiOjE3OTg0NzEwMjAsImVtYWlsIjoia2FzZXkuc2VpZG9uQGZ1bGxjb250Lm9yZyIsInBob25lIjoiIiwiYXBwX21ldGFkYXRhIjp7InByb3ZpZGVyIjoiZW1haWwiLCJwcm92aWRlcnMiOlsiZW1haWwiXX0sInVzZXJfbWV0YWRhdGEiOnsiY291bnRyeSI6IlVTIiwiZW1haWwiOiJrYXNleS5zZWlkb25AZnVsbGNvbnQub3JnIiwiZW1haWxfdmVyaWZpZWQiOnRydWUsInBob25lX3ZlcmlmaWVkIjpmYWxzZSwic3BvbnNvcl91c2VybmFtZSI6IkJpdEZpIiwic3ViIjoiYzZkOGIxZmItN2VmMS00ODRkLTk3ZWUtNzdmNGNmOTc2YjI2IiwidGVybXNfdmVyc2lvbiI6IjIwMjYtMTIifSwicm9sZSI6ImF1dGhlbnRpY2F0ZWQiLCJhYWwiOiJhYWwyIiwiYW1yIjpbeyJtZXRob2QiOiJ0b3RwIiwidGltZXN0YW1wIjoxNzk4NDQwODk4fSx7Im1ldGhvZCI6Im90cCIsInRpbWVzdGFtcCI6MTc5ODQwNjkzMH1dLCJzZXNzaW9uX2lkIjoiNTM3MDRlMmUtYWViMy00OTQ2LWJlYjAtMjc4OWYxNGNkZTQyIiwiaXNfYW5vbnltb3VzIjpmYWxzZX0.wrgEv3g6okwY3SwwvgeBWH_GOX3qupB42aSJX56_tUVcth0p8jC1fmHxz683X3CeMUNpZnTCsJcJSUv2brIu3Q';
const SUB = 'c6d8b1fb-7ef1-484d-97ee-77f4cf976b26';
const DURATION_S = 1500;
const CONC = 160;
const TIMEOUT_MS = 12000;

const shardArgIdx = process.argv.indexOf('--shard');
const SHARD = shardArgIdx >= 0 ? parseInt(process.argv[shardArgIdx + 1] || '0', 10) : 0;

const authHeaders = {
  apikey: ANON,
  authorization: `Bearer ${TOKEN}`,
  accept: 'application/json',
};

const GETS = [
  `${HOST}/rest/v1/profiles?select=*&limit=1`,
  `${HOST}/rest/v1/profiles?select=*&id=eq.${SUB}&limit=1`,
  `${HOST}/rest/v1/profiles?select=email&limit=1`,
  `${HOST}/rest/v1/transactions?select=*&limit=50`,
  `${HOST}/rest/v1/contracts?select=*&limit=50`,
  `${HOST}/rest/v1/balances?select=*&limit=50`,
  `${HOST}/rest/v1/internal_transfers?select=*&limit=50`,
  `${HOST}/rest/v1/support_tickets?select=*&limit=50`,
  `${HOST}/auth/v1/settings`,
  `${HOST}/auth/v1/.well-known/jwks.json`,
  `${HOST}/auth/v1/.well-known/openid-configuration`,
];

const POSTS = [
  [`${HOST}/rest/v1/rpc/sponsor_lookup`, JSON.stringify({ p_username: 'BitFi' })],
  [`${HOST}/rest/v1/rpc/sponsor_card`, JSON.stringify({ p_username: 'BitFi' })],
  [`${HOST}/rest/v1/rpc/email_domain_allowed`, JSON.stringify({ p_email: 'probe@gmail.com' })],
  [`${HOST}/rest/v1/rpc/my_network_member_search`, JSON.stringify({ p_query: 'pr', p_limit: 50 })],
  [`${HOST}/rest/v1/rpc/my_rank`, JSON.stringify({})],
];

const PASSWORD_BODY = JSON.stringify({ email: 'nobody-probe@fullcont.org', password: 'WrongPass!12345' });

function buildTargets() {
  const list = [];
  for (const url of GETS) list.push({ method: 'GET', url, headers: authHeaders, weight: 1 });
  for (const [url, body] of POSTS) list.push({ method: 'POST', url, headers: { ...authHeaders, 'content-type': 'application/json' }, body, weight: 1 });
  list.push({
    method: 'POST',
    url: `${HOST}/auth/v1/token?grant_type=password`,
    headers: { apikey: ANON, 'content-type': 'application/json', accept: 'application/json' },
    body: PASSWORD_BODY,
    weight: 0.35,
  });
  return list;
}

const TARGETS = buildTargets();
const WEIGHTED = [];
for (let i = 0; i < TARGETS.length; i++) {
  const w = TARGETS[i].weight >= 1 ? Math.round(TARGETS[i].weight) : 1;
  for (let k = 0; k < w; k++) WEIGHTED.push(i);
  if (TARGETS[i].weight < 1) {
    TARGETS[i].rare = true;
  }
}

const total = { sent: 0, s2xx: 0, s4xx: 0, s429: 0, s5xx: 0, timeouts: 0, errors: 0, msSum: 0, bytes: 0, statuses: {}, errs: {} };
let interval = { sent: 0, s2xx: 0, s4xx: 0, s429: 0, s5xx: 0, timeouts: 0, errors: 0, msSum: 0, statuses: {}, errs: {} };
let nextIdx = SHARD * 7;

function pickTarget() {
  // rare password endpoint ~ every 22nd pick per worker to remain sparing
  nextIdx++;
  const idx = (nextIdx + SHARD * 3) % TARGETS.length;
  const t = TARGETS[idx];
  if (t.rare && Math.random() > 0.28) {
    return TARGETS[(idx + 1) % TARGETS.length];
  }
  return t;
}

function record(t, status, ms, bytes, err) {
  interval.sent++; total.sent++;
  if (err) {
    if (err === 'timeout') { interval.timeouts++; total.timeouts++; }
    else { interval.errors++; total.errors++; interval.errs[err] = (interval.errs[err] || 0) + 1; total.errs[err] = (total.errs[err] || 0) + 1; }
    return;
  }
  interval.bytes += bytes || 0; total.bytes += bytes || 0;
  if (status === 429) { interval.s429++; total.s429++; }
  else if (status >= 500) { interval.s5xx++; total.s5xx++; }
  else if (status >= 400) { interval.s4xx++; total.s4xx++; }
  else if (status >= 200 && status < 300) { interval.s2xx++; total.s2xx++; }
  const k = `${t.method} ${new URL(t.url).pathname} -> ${status}`;
  interval.statuses[k] = (interval.statuses[k] || 0) + 1;
  total.statuses[k] = (total.statuses[k] || 0) + 1;
}

async function worker(deadline) {
  while (Date.now() < deadline) {
    const t = pickTarget();
    const started = Date.now();
    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), TIMEOUT_MS);
    let status = 0, bytes = 0, err = null;
    try {
      const res = await fetch(t.url, {
        method: t.method,
        headers: t.headers,
        body: t.body,
        signal: ac.signal,
        redirect: 'manual',
      });
      status = res.status;
      const buf = await res.arrayBuffer();
      bytes = buf.byteLength;
      interval.msSum += Date.now() - started; total.msSum += Date.now() - started;
    } catch (e) {
      err = e && e.name === 'AbortError' ? 'timeout' : (e && e.cause && e.cause.code) || (e && e.message) || 'fetch_error';
    } finally {
      clearTimeout(timer);
    }
    record(t, status, Date.now() - started, bytes, err);
  }
}

function topN(obj, n) {
  return Object.entries(obj).sort((a, b) => b[1] - a[1]).slice(0, n);
}

function fmtInterval(dms) {
  const rps = +(interval.sent / (dms / 1000)).toFixed(2);
  const avg = interval.sent ? +(interval.msSum / interval.sent).toFixed(1) : 0;
  return JSON.stringify({
    ts: new Date().toISOString(),
    shard: SHARD,
    int: {
      sent: interval.sent, '2xx': interval.s2xx, '4xx': interval.s4xx, '429': interval.s429, '5xx': interval.s5xx,
      timeouts: interval.timeouts, errors: interval.errors, rps, avg_ms: avg, bytes: interval.bytes,
      statuses: Object.fromEntries(topN(interval.statuses, 12)),
      errs: Object.fromEntries(topN(interval.errs, 5)),
    },
    cum: {
      sent: total.sent, '2xx': total.s2xx, '4xx': total.s4xx, '429': total.s429, '5xx': total.s5xx,
      timeouts: total.timeouts, errors: total.errors,
    },
  });
}

const start = Date.now();
const deadline = start + DURATION_S * 1000;
console.log(JSON.stringify({ event: 'start', shard: SHARD, ts: new Date().toISOString(), duration_s: DURATION_S, conc: CONC, targets: TARGETS.length, runner: process.env.RUNNER_NAME || 'local' }));

let lastLog = Date.now();
const logger = setInterval(() => {
  const now = Date.now();
  console.log(fmtInterval(now - lastLog));
  lastLog = now;
  interval = { sent: 0, s2xx: 0, s4xx: 0, s429: 0, s5xx: 0, timeouts: 0, errors: 0, msSum: 0, statuses: {}, errs: {}, bytes: 0 };
}, 15000);

const workers = [];
for (let i = 0; i < CONC; i++) workers.push(worker(deadline));
await Promise.all(workers);
clearInterval(logger);
const elapsed = Date.now() - start;
console.log(JSON.stringify({
  event: 'done', shard: SHARD, ts: new Date().toISOString(), elapsed_s: +(elapsed / 1000).toFixed(1),
  sent: total.sent, '2xx': total.s2xx, '4xx': total.s4xx, '429': total.s429, '5xx': total.s5xx,
  timeouts: total.timeouts, errors: total.errors, avg_ms: total.sent ? +(total.msSum / total.sent).toFixed(1) : 0,
  rps: +(total.sent / (elapsed / 1000)).toFixed(2), bytes: total.bytes,
  top_statuses: topN(total.statuses, 25), top_errs: topN(total.errs, 8),
}));
