import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../nvidia-worker.mjs';

const APP_ORIGIN = 'https://jondristark217-source.github.io';
const SERVER_KEY = 'server-side-nvidia-secret';
const MODEL = 'moonshotai/kimi-k2.6';

function makeEnv(overrides = {}) {
  return {
    NVIDIA_API_KEY: SERVER_KEY,
    CAKRA_ALLOWED_ORIGIN: APP_ORIGIN,
    NVIDIA_ALLOWED_MODELS: MODEL + ',meta/llama-3.3-70b-instruct',
    CAKRA_NIM_RATE_LIMITER: { limit: async ({ key }) => ({ success: true, key }) },
    ...overrides,
  };
}

function request(path, { method = 'GET', body, origin = APP_ORIGIN, headers = {} } = {}) {
  return new Request('https://cakra-nim.example.workers.dev' + path, {
    method,
    headers: {
      ...(origin ? { Origin: origin } : {}),
      'CF-Connecting-IP': '203.0.113.10',
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...headers,
    },
    body,
  });
}

let originalFetch;
let upstreamCalls;

test.beforeEach(() => {
  originalFetch = globalThis.fetch;
  upstreamCalls = [];
  globalThis.fetch = async (url, init = {}) => {
    upstreamCalls.push({ url: String(url), init });
    if (String(url).endsWith('/v1/models')) {
      return new Response(JSON.stringify({ data: [{ id: MODEL }, { id: 'meta/safe-model' }, { id: 'not-allowed-model' }] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    return new Response(JSON.stringify({ id: 'nim-response', choices: [{ message: { content: 'ok' } }] }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  };
});

test.afterEach(() => {
  globalThis.fetch = originalFetch;
});

test('proxies requests with the server secret without requiring a browser API key', async () => {
  const response = await worker.fetch(request('/v1/models'), makeEnv());
  assert.equal(response.status, 200);
  assert.equal(upstreamCalls.length, 1);
  assert.equal(new Headers(upstreamCalls[0].init.headers).get('Authorization'), 'Bearer ' + SERVER_KEY);
});

test('never forwards an Authorization header supplied by the browser', async () => {
  const response = await worker.fetch(request('/v1/models', {
    headers: { Authorization: 'Bearer attacker-controlled-key' },
  }), makeEnv());
  assert.equal(response.status, 200);
  assert.equal(new Headers(upstreamCalls[0].init.headers).get('Authorization'), 'Bearer ' + SERVER_KEY);
});

test('rejects unapproved origins before contacting NVIDIA', async () => {
  const response = await worker.fetch(request('/v1/models', { origin: 'https://evil.example' }), makeEnv());
  assert.equal(response.status, 403);
  assert.equal(upstreamCalls.length, 0);
});

test('fails closed when the server secret or rate limiter is missing', async () => {
  const noKey = await worker.fetch(request('/v1/models'), makeEnv({ NVIDIA_API_KEY: '' }));
  assert.equal(noKey.status, 503);
  const noLimiter = await worker.fetch(request('/v1/models'), makeEnv({ CAKRA_NIM_RATE_LIMITER: undefined }));
  assert.equal(noLimiter.status, 503);
  assert.equal(upstreamCalls.length, 0);
});

test('enforces the per-IP rate limiter', async () => {
  const response = await worker.fetch(request('/v1/models'), makeEnv({
    CAKRA_NIM_RATE_LIMITER: { limit: async () => ({ success: false }) },
  }));
  assert.equal(response.status, 429);
  assert.equal(upstreamCalls.length, 0);
});

test('allows only the documented path and method combinations', async () => {
  const unknown = await worker.fetch(request('/v1/private'), makeEnv());
  const wrongMethod = await worker.fetch(request('/v1/chat/completions'), makeEnv());
  assert.equal(unknown.status, 404);
  assert.equal(wrongMethod.status, 405);
  assert.equal(upstreamCalls.length, 0);
});

test('rejects requests over 1 MiB before proxying', async () => {
  const body = JSON.stringify({ model: MODEL, messages: [{ role: 'user', content: 'x'.repeat(1_048_600) }] });
  const response = await worker.fetch(request('/v1/chat/completions', { method: 'POST', body }), makeEnv());
  assert.equal(response.status, 413);
  assert.equal(upstreamCalls.length, 0);
});

test('rejects models outside the configured allowlist', async () => {
  const response = await worker.fetch(request('/v1/chat/completions', {
    method: 'POST',
    body: JSON.stringify({ model: 'not-allowed-model', messages: [{ role: 'user', content: 'test' }] }),
  }), makeEnv());
  assert.equal(response.status, 400);
  assert.equal(upstreamCalls.length, 0);
});

test('returns an exact CORS allow-origin and prevents shared caching', async () => {
  const response = await worker.fetch(request('/v1/models'), makeEnv());
  assert.equal(response.headers.get('Access-Control-Allow-Origin'), APP_ORIGIN);
  assert.equal(response.headers.get('Vary'), 'Origin');
  assert.equal(response.headers.get('Cache-Control'), 'no-store');
  assert.notEqual(response.headers.get('Access-Control-Allow-Origin'), '*');
});

test('filters the model catalog to models allowed by the Worker', async () => {
  const response = await worker.fetch(request('/v1/models'), makeEnv());
  const data = await response.json();
  assert.deepEqual(data.data.map(item => item.id), [MODEL]);
});

test('supports NVIDIA asynchronous status polling without client credentials', async () => {
  const response = await worker.fetch(request('/v1/status/request-123'), makeEnv());
  assert.equal(response.status, 200);
  assert.equal(upstreamCalls[0].url, 'https://integrate.api.nvidia.com/v1/status/request-123');
  assert.equal(new Headers(upstreamCalls[0].init.headers).get('Authorization'), 'Bearer ' + SERVER_KEY);
});

test('handles a valid chat request with server-side authentication and capped tokens', async () => {
  const response = await worker.fetch(request('/v1/chat/completions', {
    method: 'POST',
    body: JSON.stringify({
      model: MODEL,
      messages: [{ role: 'user', content: 'hello' }],
      max_tokens: 20_000,
      stream: true,
    }),
    headers: { Authorization: 'Bearer browser-key' },
  }), makeEnv());
  assert.equal(response.status, 200);
  assert.equal(upstreamCalls.length, 1);
  assert.equal(upstreamCalls[0].url, 'https://integrate.api.nvidia.com/v1/chat/completions');
  assert.equal(new Headers(upstreamCalls[0].init.headers).get('Authorization'), 'Bearer ' + SERVER_KEY);
  const forwarded = JSON.parse(upstreamCalls[0].init.body);
  assert.equal(forwarded.max_tokens, 16_384);
  assert.equal(forwarded.stream, false);
});

test('rejects malformed JSON and non-JSON chat requests', async () => {
  const malformed = await worker.fetch(request('/v1/chat/completions', {
    method: 'POST',
    body: '{invalid',
  }), makeEnv());
  const wrongType = await worker.fetch(new Request('https://cakra-nim.example.workers.dev/v1/chat/completions', {
    method: 'POST',
    headers: { Origin: APP_ORIGIN, 'CF-Connecting-IP': '203.0.113.10', 'Content-Type': 'text/plain' },
    body: 'hello',
  }), makeEnv());
  assert.equal(malformed.status, 400);
  assert.equal(wrongType.status, 415);
  assert.equal(upstreamCalls.length, 0);
});

test('answers exact-origin CORS preflight without forwarding upstream', async () => {
  const response = await worker.fetch(request('/v1/chat/completions', {
    method: 'OPTIONS',
    headers: { 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'content-type' },
  }), makeEnv());
  assert.equal(response.status, 204);
  assert.equal(response.headers.get('Access-Control-Allow-Origin'), APP_ORIGIN);
  assert.equal(response.headers.get('Access-Control-Allow-Headers'), 'Content-Type');
  assert.equal(upstreamCalls.length, 0);
});

test('fails closed when the rate limiter throws', async () => {
  const response = await worker.fetch(request('/v1/models'), makeEnv({
    CAKRA_NIM_RATE_LIMITER: { limit: async () => { throw new Error('unavailable'); } },
  }));
  assert.equal(response.status, 503);
  assert.equal(upstreamCalls.length, 0);
});

test('does not request or persist an NVIDIA API key in the browser UI', async () => {
  const { readFile } = await import('node:fs/promises');
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  assert.doesNotMatch(html, /nimKeyInput|nimConfig\.key|cleanNimKey/);
  assert.match(html, /NVIDIA_API_KEY/);
  assert.match(html, /Kunci NVIDIA NIM lama.*dihapus/i);
});

test('embeds the same Worker source that is checked in for deployment', async () => {
  const { readFile } = await import('node:fs/promises');
  const [html, workerSource] = await Promise.all([
    readFile(new URL('../index.html', import.meta.url), 'utf8'),
    readFile(new URL('../nvidia-worker.mjs', import.meta.url), 'utf8'),
  ]);
  const match = html.match(/const NIM_WORKER_SOURCE\s*=\s*("(?:\\\\.|[^"])*");/);
  assert.ok(match, 'NIM_WORKER_SOURCE must be a JSON-encoded string constant');
  assert.equal(JSON.parse(match[1]), workerSource.trimEnd());
});

test('navigation dismisses an open settings sheet', async () => {
  const { readFile } = await import('node:fs/promises');
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(html.includes("if($('sheetOverlay').classList.contains('open'))closeSheet();"));
});

test('ships an exact app origin and rate-limit binding in the Worker config', async () => {
  const { readFile } = await import('node:fs/promises');
  const config = await readFile(new URL('../nvidia-wrangler.example.toml', import.meta.url), 'utf8');
  assert.match(config, /CAKRA_ALLOWED_ORIGIN\s*=\s*"https:\/\/jondristark217-source\.github\.io"/);
  assert.match(config, /name\s*=\s*"CAKRA_NIM_RATE_LIMITER"/);
  assert.match(config, /limit\s*=\s*60/);
});

test('3D office retries late layout and keeps a visual fallback without WebGL', async () => {
  const { readFile } = await import('node:fs/promises');
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /function officeFallbackBuild\(/);
  assert.match(html, /function officeHasWebGL\(/);
  assert.match(html, /officeBuild\(attempt\+1\)/);
  assert.match(html, /cdnjs\.cloudflare\.com\/ajax\/libs\/three\.js\/r128\/three\.min\.js/);
  assert.match(html, /WebGL tidak tersedia di browser\/perangkat ini/);
  assert.match(html, /id='office2dFallback'/);
});

test('3D office fallback is cleaned up when the scene is disposed', async () => {
  const { readFile } = await import('node:fs/promises');
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /office\.fallback=false;\$\('office2dFallback'\)\?\.remove\(\)/);
});

test('NIM settings template interpolates saved values and checkbox state', async () => {
  const { readFile } = await import('node:fs/promises');
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  const start = html.indexOf('function nimSettingsMarkup()');
  const end = html.indexOf('function bindNimSettings(sheet)', start);
  assert.ok(start >= 0 && end > start);
  const template = html.slice(start, end);
  assert.match(template, /value="\$\{esc\(proxy\)\}"/);
  assert.match(template, /value="\$\{esc\(nimConfig\.quick\)\}"/);
  assert.match(template, /\$\{nimConfig\.active\?'checked':''\}/);
  assert.doesNotMatch(template, /\\\$\{/);
});

test('3D office fallback renders on the office container when the stage has zero size', async () => {
  const { readFile } = await import('node:fs/promises');
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /const target=rect&&rect\.width>2&&rect\.height>2\?stage:officeNode/);
  assert.match(html, /target\.append\(holder\)/);
  assert.match(html, /Ukuran ruang 3D tidak tersedia\. Mode visual alternatif aktif\./);
});

test('uses NVIDIA_ALLOWED_MODELS as an exclusive model allowlist', async () => {
  const response = await worker.fetch(request('/v1/models'), makeEnv({
    NVIDIA_ALLOWED_MODELS: 'meta/safe-model',
  }));
  assert.equal(response.status, 200);
  const data = await response.json();
  assert.deepEqual(data.data.map(item => item.id), ['meta/safe-model']);
});

test('rejects a default model when an exclusive allowlist replaces it', async () => {
  const response = await worker.fetch(request('/v1/chat/completions', {
    method: 'POST',
    body: JSON.stringify({
      model: MODEL,
      messages: [{ role: 'user', content: 'test' }],
    }),
  }), makeEnv({ NVIDIA_ALLOWED_MODELS: 'meta/safe-model' }));
  assert.equal(response.status, 400);
  assert.equal(upstreamCalls.length, 0);
});

test('legacy direct NVIDIA API endpoints are cleared and never accepted as Worker URLs', async () => {
  const { readFile } = await import('node:fs/promises');
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /legacyUrl\.hostname==='integrate\.api\.nvidia\.com'/);
  assert.match(html, /url\.hostname==='integrate\.api\.nvidia\.com'/);
});
