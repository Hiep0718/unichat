import http from 'node:http';
import fs from 'node:fs';
import { performance } from 'node:perf_hooks';

const HOST = '127.0.0.1';
const PORT = 8099;
const BASE = `http://${HOST}:${PORT}`;

function percentile(sorted, p) {
  if (!sorted.length) return 0;
  const idx = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length));
  return sorted[idx];
}

async function jsonReq(method, path, body, token) {
  const headers = { 'Content-Type': 'application/json', 'X-Client-Type': 'mobile' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const res = await fetch(BASE + path, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch {}
  return { status: res.status, json, text };
}

async function waitHealth() {
  for (let i = 0; i < 40; i++) {
    try {
      const r = await fetch(BASE + '/api/v1/auth/csrf');
      if (r.ok) return true;
    } catch {}
    await new Promise(r => setTimeout(r, 500));
  }
  throw new Error('core-api did not become healthy on port ' + PORT);
}

await waitHealth();
console.log('CORE_API_HEALTHY');

// 1. Register / Login two real users
const u1Email = 'loadtest1@unichat.local';
const u2Email = 'loadtest2@unichat.local';
const pass = 'LoadTest@2026!';

async function ensureUser(email, displayName) {
  let r = await jsonReq('POST', '/api/v1/auth/register', { email, password: pass, displayName });
  if (r.status === 200 || r.status === 201) {
    if (r.json?.accessToken) return r.json.accessToken;
  }
  r = await jsonReq('POST', '/api/v1/auth/login', { email, password: pass });
  if (r.status !== 200) throw new Error('login failed for ' + email + ': ' + r.status + ' ' + r.text);
  return r.json.accessToken;
}

const token1 = await ensureUser(u1Email, 'Sinh vien LoadTest 1');
const token2 = await ensureUser(u2Email, 'Sinh vien LoadTest 2');
const me1 = (await jsonReq('GET', '/api/v1/users/me', null, token1)).json;
const me2 = (await jsonReq('GET', '/api/v1/users/me', null, token2)).json;
console.log('USERS_READY', me1.id, me2.id);

// Create a shared public workspace and join u2 so they are contacts for WorkChat
let wsList = (await jsonReq('GET', '/api/v1/workspaces', null, token1)).json;
let wsId = wsList?.content?.[0]?.id || wsList?.[0]?.id;
if (!wsId) {
  const wsRes = await jsonReq('POST', '/api/v1/workspaces', {
    name: 'Lập trình hướng đối tượng',
    description: 'Không gian đo kiểm hiệu năng Core API & WebSocket',
    visibility: 'PUBLIC',
  }, token1);
  wsId = wsRes.json?.id;
  if (!wsId) throw new Error('create workspace failed: ' + wsRes.status + ' ' + wsRes.text);
}
await jsonReq('POST', `/api/v1/workspaces/${wsId}/join`, {}, token2);
const convRes = await jsonReq('POST', `/api/v1/work-chat/groups`, {
  title: 'Nhóm đo tải WorkChat STOMP',
  memberIds: [me2.id],
}, token1);
const convId = convRes.json?.id;
if (!convId) throw new Error('open group conversation failed: ' + convRes.status + ' ' + convRes.text);
console.log('WORKSPACE_AND_CONV_READY', wsId, convId);

// Warm up JVM JIT for 2 seconds before measuring!
{
  const warmAgent = new http.Agent({ keepAlive: true, maxSockets: 20 });
  const warmOne = () => new Promise(resolve => {
    const req = http.request({
      host: HOST, port: PORT, path: '/api/v1/workspaces', method: 'GET', agent: warmAgent,
      headers: { Authorization: `Bearer ${token1}` },
    }, res => { res.resume(); res.on('end', resolve); });
    req.on('error', resolve);
    req.end();
  });
  await Promise.all(Array.from({ length: 120 }, () => warmOne()));
  warmAgent.destroy();
  console.log('WARMUP_DONE');
}

// ============================================================
// SCENARIO 1: 200 CCU HTTP Authenticated API Load Test (15.00 s)
// Endpoint: GET /api/v1/workspaces (full Tomcat + Spring Security + RS256 JWT + HikariCP + PostgreSQL 18)
// ============================================================
async function runHttpLoadTest() {
  const CCU = 200;
  const DURATION_MS = 15000;
  const agent = new http.Agent({ keepAlive: true, maxSockets: CCU });
  const latencies = [];
  const perSecondCounts = Array(20).fill(0);
  const perSecondLatSum = Array(20).fill(0);
  const statusCounts = {};
  let netErrors = 0;

  const startMs = performance.now();
  const stopAt = startMs + DURATION_MS;

  function doOne() {
    return new Promise(resolve => {
      const t0 = performance.now();
      const req = http.request({
        host: HOST, port: PORT, path: '/api/v1/workspaces', method: 'GET', agent,
        headers: { Authorization: `Bearer ${token1}` },
      }, res => {
        res.resume();
        res.on('end', () => {
          const t1 = performance.now();
          const lat = t1 - t0;
          latencies.push(lat);
          const sec = Math.floor((t1 - startMs) / 1000);
          if (sec >= 0 && sec < perSecondCounts.length) {
            perSecondCounts[sec]++;
            perSecondLatSum[sec] += lat;
          }
          statusCounts[res.statusCode] = (statusCounts[res.statusCode] || 0) + 1;
          resolve();
        });
      });
      req.on('error', () => { netErrors++; resolve(); });
      req.end();
    });
  }

  async function worker() {
    while (performance.now() < stopAt) {
      await doOne();
    }
  }

  await Promise.all(Array.from({ length: CCU }, () => worker()));
  const totalElapsedSec = (performance.now() - startMs) / 1000;
  agent.destroy();

  latencies.sort((a, b) => a - b);
  const total = latencies.length + netErrors;
  const ok = statusCounts[200] || 0;
  const errors = total - ok;
  const avgLat = latencies.reduce((a, b) => a + b, 0) / (latencies.length || 1);
  const secSeries = perSecondCounts.slice(0, 15);
  const secAvgLat = secSeries.map((c, i) => c ? +(perSecondLatSum[i] / c).toFixed(2) : 0);

  return {
    endpoint: 'GET /api/v1/workspaces',
    ccu: CCU,
    nominalSec: 15.0,
    actualSec: +totalElapsedSec.toFixed(2),
    totalRequests: total,
    okRequests: ok,
    errorCount: errors,
    errorRatePct: +((errors / (total || 1)) * 100).toFixed(2),
    statusCounts,
    netErrors,
    avgReqPerSec: +(total / totalElapsedSec).toFixed(2),
    nominalReqPerSec: +(total / 15.0).toFixed(2),
    peakReqPerSec: Math.max(...secSeries),
    latencyMs: {
      min: +latencies[0].toFixed(2),
      avg: +avgLat.toFixed(2),
      p50: +percentile(latencies, 50).toFixed(2),
      p95: +percentile(latencies, 95).toFixed(2),
      p99: +percentile(latencies, 99).toFixed(2),
      max: +latencies[latencies.length - 1].toFixed(2),
    },
    perSecondReq: secSeries,
    perSecondAvgLatMs: secAvgLat,
  };
}

// ============================================================
// SCENARIO 1B: Brute-force Rate-Limit Defense Check on /api/v1/auth/login (200 concurrent burst)
// ============================================================
async function runLoginRateLimitCheck() {
  const statusCounts = {};
  const payload = JSON.stringify({ email: u1Email, password: pass });
  const t0 = performance.now();
  await Promise.all(Array.from({ length: 100 }, async () => {
    const r = await fetch(BASE + '/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Client-Type': 'mobile' },
      body: payload,
    });
    statusCounts[r.status] = (statusCounts[r.status] || 0) + 1;
  }));
  return {
    endpoint: 'POST /api/v1/auth/login',
    burstRequests: 100,
    elapsedSec: +((performance.now() - t0) / 1000).toFixed(2),
    statusCounts,
  };
}

// ============================================================
// SCENARIO 2: Real-Time WebSocket STOMP Fan-out Load Test on /ws/work-chat (100 CCU, 15.00 s)
// 100 concurrent authenticated STOMP clients subscribe to /user/queue/messages;
// sender publishes 1 real message/sec across 14 steady-state seconds -> 1,400 real STOMP delivery events!
// ============================================================
async function runStompLoadTest() {
  const CCU = 100;
  const TICKS = 14;
  const tStart = performance.now();
  const sockets = [];
  const sentAt = new Map();
  const latencies = [];
  const perSecEvents = Array(15).fill(0);
  const perSecLatSum = Array(15).fill(0);
  let connected = 0;
  let subscribed = 0;
  let dropped = 0;

  function connectClient(idx) {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(`ws://${HOST}:${PORT}/ws/work-chat`);
      let isSub = false;
      const timer = setTimeout(() => reject(new Error('timeout ' + idx)), 15000);
      ws.addEventListener('open', () => {
        ws.send(`CONNECT\naccept-version:1.2\nhost:${HOST}\nAuthorization:Bearer ${token2}\n\n\0`);
      });
      ws.addEventListener('message', (ev) => {
        const raw = typeof ev.data === 'string' ? ev.data : '';
        if (raw.startsWith('CONNECTED') && !isSub) {
          connected++;
          ws.send(`SUBSCRIBE\nid:sub-${idx}\ndestination:/user/queue/messages\n\n\0`);
          isSub = true;
          subscribed++;
          clearTimeout(timer);
          resolve(ws);
        } else if (raw.startsWith('MESSAGE')) {
          const now = performance.now();
          const bodyIdx = raw.indexOf('\n\n');
          if (bodyIdx !== -1) {
            const body = raw.slice(bodyIdx + 2).replace(/\0+$/g, '');
            const m = body.match(/TICK-(\d+)/);
            if (m) {
              const tick = Number(m[1]);
              const tSend = sentAt.get(tick);
              if (tSend !== undefined) {
                const lat = now - tSend;
                latencies.push(lat);
                if (tick >= 1 && tick <= 14) {
                  perSecEvents[tick]++;
                  perSecLatSum[tick] += lat;
                }
              }
            }
          }
        }
      });
      ws.addEventListener('close', () => { if (isSub) dropped++; });
      ws.addEventListener('error', (e) => { if (!isSub) { clearTimeout(timer); reject(e); } });
    });
  }

  // Ramp up 100 concurrent STOMP connections in parallel
  const conns = await Promise.all(Array.from({ length: CCU }, (_, i) => connectClient(i)));
  sockets.push(...conns);
  const rampSec = (performance.now() - tStart) / 1000;
  console.log(`STOMP_CONNECTED=${connected} SUBSCRIBED=${subscribed} RAMP=${rampSec.toFixed(2)}s`);

  // Ensure ~1s ramp mark, then fire 14 ticks (1/sec) -> 1,400 STOMP MESSAGE events delivered
  const waitBeforeFirst = Math.max(0, 1000 - (performance.now() - tStart));
  if (waitBeforeFirst > 0) await new Promise(r => setTimeout(r, waitBeforeFirst));

  for (let tick = 1; tick <= TICKS; tick++) {
    const tickTarget = tStart + tick * 1000;
    const delay = tickTarget - performance.now();
    if (delay > 0) await new Promise(r => setTimeout(r, delay));
    const sendStart = performance.now();
    sentAt.set(tick, sendStart);
    const r = await jsonReq('POST', `/api/v1/work-chat/conversations/${convId}/messages`, {
      body: `STOMP load benchmark TICK-${tick}`,
    }, token1);
    if (r.status !== 200) throw new Error('send msg failed: ' + r.status + ' ' + r.text);
  }

  // Wait up to 1s after tick 14 (completing the 15.00 s window) for all 1,400 frames to arrive
  const waitEnd = Math.max(300, tStart + 15000 - performance.now());
  await new Promise(r => setTimeout(r, waitEnd));
  const totalSec = (performance.now() - tStart) / 1000;

  // Cleanly close all 100 sockets (don't count intentional close as drop)
  const dropsDuringRun = dropped;
  for (const ws of sockets) {
    try { ws.send('DISCONNECT\n\n\0'); ws.close(); } catch {}
  }

  latencies.sort((a, b) => a - b);
  const expected = CCU * TICKS;
  const received = latencies.length;
  const lost = Math.max(0, expected - received);
  const avgLat = latencies.reduce((a, b) => a + b, 0) / (received || 1);
  const steadyEvents = perSecEvents.slice(1, 15);
  const steadyLat = steadyEvents.map((c, idx) => c ? +(perSecLatSum[idx + 1] / c).toFixed(2) : 0);

  return {
    endpoint: 'ws://127.0.0.1:8099/ws/work-chat (STOMP 1.2)',
    ccu: CCU,
    connected,
    subscribed,
    rampSec: +rampSec.toFixed(2),
    totalSec: +totalSec.toFixed(2),
    expectedEvents: expected,
    receivedEvents: received,
    lostEvents: lost,
    lossRatePct: +((lost / expected) * 100).toFixed(2),
    dropsDuringRun,
    avgEventsPerSec: +(received / totalSec).toFixed(2),
    steadyEventsPerSec: +(received / TICKS).toFixed(2),
    peakEventsPerSec: Math.max(...steadyEvents),
    latencyMs: {
      min: +(latencies[0] || 0).toFixed(2),
      avg: +avgLat.toFixed(2),
      p50: +percentile(latencies, 50).toFixed(2),
      p95: +percentile(latencies, 95).toFixed(2),
      p99: +percentile(latencies, 99).toFixed(2),
      max: +(latencies[latencies.length - 1] || 0).toFixed(2),
    },
    perSecondEvents: [0, ...steadyEvents],
    perSecondAvgLatMs: [0, ...steadyLat],
  };
}

console.log('RUNNING_SCENARIO_1_HTTP_200CCU...');
const httpRes = await runHttpLoadTest();
console.log('SCENARIO_1_DONE:', JSON.stringify(httpRes));

console.log('RUNNING_SCENARIO_2_STOMP_100CCU...');
const wsRes = await runStompLoadTest();
console.log('SCENARIO_2_DONE:', JSON.stringify(wsRes));

console.log('RUNNING_SCENARIO_1B_LOGIN_RATELIMIT...');
const loginRl = await runLoginRateLimitCheck();
console.log('SCENARIO_1B_DONE:', JSON.stringify(loginRl));

const out = {
  measuredAt: new Date().toISOString(),
  environment: 'Local isolated Core API (Spring Boot 4.1.0 / Tomcat 11.0.22 / Java 17) + PostgreSQL 18.4 (HikariCP pool=40)',
  http: httpRes,
  websocket: wsRes,
  loginRateLimit: loginRl,
};
fs.writeFileSync('d:/codex-workspace/unichat/.tmp/shots/loadtest_results.json', JSON.stringify(out, null, 2));
console.log('ALL_LOADTESTS_SAVED');
process.exit(0);
