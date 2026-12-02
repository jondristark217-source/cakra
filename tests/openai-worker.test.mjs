import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../openai-worker.mjs';

const APP_ORIGIN = 'https://jondristark217-source.github.io';
const SERVER_KEY = 'server-side-openai-secret';
const MODEL = 'gpt-6.2-sol';

function makeEnv(overrides = {}) {
  return {
    OPENAI_API_KEY: SERVER_KEY,
    CAKRA_RATE_LIMITER: { limit: async ({ key }) => ({ success: true, key }) },
    ...overrides,
  };
}

function makeRequest(path, {
  method = 'GET',
  body,
  origin = APP_ORIGIN,
  headers = {},
} = {}) {
  return new Request('https://cakra-openai.example.workers.dev' + path, {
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
    upstreamCalls.push({
      url: String(url),
      init,
      body: init.body ? JSON.parse(init.body) : null,
    });
    if (String(url).endsWith('/v1/models')) {
      return new Response(JSON.stringify({
        data: [
          { id: 'gpt-6-luna' },
          { id: 'gpt-6.1-terra' },
          { id: MODEL },
          { id: 'gpt-6.2-astra' },
        ],
      }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    return new Response(JSON.stringify({ id: 'response-test', status: 'completed' }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  };
});

test.afterEach(() => {
  globalThis.fetch = originalFetch;
});

test('uses the server-side secret and ignores browser Authorization headers', async () => {
  const response = await worker.fetch(makeRequest('/v1/models', {
    headers: { Authorization: 'Bearer attacker-controlled-key' },
  }), makeEnv());

  assert.equal(response.status, 200);
  assert.equal(upstreamCalls.length, 1);
  assert.equal(upstreamCalls[0].url, 'https://api.openai.com/v1/models');
  assert.equal(new Headers(upstreamCalls[0].init.headers).get('Authorization'), 'Bearer ' + SERVER_KEY);
});

test('rejects unapproved origins without wildcard CORS', async () => {
  const response = await worker.fetch(makeRequest('/v1/models', {
    origin: 'https://evil.example',
  }), makeEnv());

  assert.equal(response.status, 403);
  assert.equal(response.headers.get('Access-Control-Allow-Origin'), null);
  assert.equal(upstreamCalls.length, 0);
});

test('fails closed when the secret or rate limiter is missing', async () => {
  const noSecret = await worker.fetch(makeRequest('/v1/models'), makeEnv({ OPENAI_API_KEY: '' }));
  const noLimiter = await worker.fetch(makeRequest('/v1/models'), makeEnv({ CAKRA_RATE_LIMITER: undefined }));

  assert.equal(noSecret.status, 503);
  assert.equal(noLimiter.status, 503);
  assert.equal(upstreamCalls.length, 0);
});

test('fails closed when the rate limiter rejects or throws', async () => {
  const limited = await worker.fetch(makeRequest('/v1/models'), makeEnv({
    CAKRA_RATE_LIMITER: { limit: async () => ({ success: false }) },
  }));
  const unavailable = await worker.fetch(makeRequest('/v1/models'), makeEnv({
    CAKRA_RATE_LIMITER: { limit: async () => { throw new Error('offline'); } },
  }));

  assert.equal(limited.status, 429);
  assert.equal(unavailable.status, 503);
  assert.equal(upstreamCalls.length, 0);
});

test('allows only the documented endpoint and method combinations', async () => {
  const unknownPath = await worker.fetch(makeRequest('/v1/private'), makeEnv());
  const wrongMethod = await worker.fetch(makeRequest('/v1/responses'), makeEnv());
  const unsupportedMethod = await worker.fetch(makeRequest('/v1/models', { method: 'POST' }), makeEnv());

  assert.equal(unknownPath.status, 404);
  assert.equal(wrongMethod.status, 405);
  assert.equal(unsupportedMethod.status, 405);
  assert.equal(upstreamCalls.length, 0);
});

test('rejects query parameters instead of silently discarding them', async () => {
  const response = await worker.fetch(makeRequest('/v1/models?api_key=unexpected'), makeEnv());

  assert.equal(response.status, 400);
  assert.equal(upstreamCalls.length, 0);
});

test('requires JSON content type for Responses API requests', async () => {
  const response = await worker.fetch(makeRequest('/v1/responses', {
    method: 'POST',
    body: JSON.stringify({ model: MODEL, input: 'hello' }),
    headers: { 'Content-Type': 'text/plain' },
  }), makeEnv());

  assert.equal(response.status, 415);
  assert.equal(upstreamCalls.length, 0);
});

test('rejects malformed JSON and non-object request bodies', async () => {
  const malformed = await worker.fetch(makeRequest('/v1/responses', {
    method: 'POST',
    body: '{invalid',
  }), makeEnv());
  const array = await worker.fetch(makeRequest('/v1/responses', {
    method: 'POST',
    body: JSON.stringify([{ model: MODEL }]),
  }), makeEnv());

  assert.equal(malformed.status, 400);
  assert.equal(array.status, 400);
  assert.equal(upstreamCalls.length, 0);
});

test('rejects request bodies larger than 1 MiB', async () => {
  const body = JSON.stringify({
    model: MODEL,
    input: 'x'.repeat(1_048_600),
  });
  const response = await worker.fetch(makeRequest('/v1/responses', {
    method: 'POST',
    body,
  }), makeEnv());

  assert.equal(response.status, 413);
  assert.equal(upstreamCalls.length, 0);
});

test('allows configured extra models but blocks models outside the allowlist', async () => {
  const extra = await worker.fetch(makeRequest('/v1/responses', {
    method: 'POST',
    body: JSON.stringify({ model: 'custom-approved-model', input: 'test' }),
  }), makeEnv({ OPENAI_ALLOWED_MODELS: 'custom-approved-model' }));
  const rejected = await worker.fetch(makeRequest('/v1/responses', {
    method: 'POST',
    body: JSON.stringify({ model: 'unapproved-model', input: 'test' }),
  }), makeEnv());

  assert.equal(extra.status, 200);
  assert.equal(rejected.status, 400);
  assert.equal(upstreamCalls.length, 1);
});

test('rejects invalid output-token limits', async () => {
  const response = await worker.fetch(makeRequest('/v1/responses', {
    method: 'POST',
    body: JSON.stringify({ model: MODEL, input: 'test', max_output_tokens: 1.5 }),
  }), makeEnv());

  assert.equal(response.status, 400);
  assert.equal(upstreamCalls.length, 0);
});

test('caps tokens and forces storage and streaming off', async () => {
  const response = await worker.fetch(makeRequest('/v1/responses', {
    method: 'POST',
    body: JSON.stringify({
      model: MODEL,
      input: 'test',
      max_output_tokens: 20_000,
      store: true,
      stream: true,
    }),
  }), makeEnv());

  assert.equal(response.status, 200);
  assert.equal(upstreamCalls.length, 1);
  assert.equal(upstreamCalls[0].url, 'https://api.openai.com/v1/responses');
  assert.equal(upstreamCalls[0].body.max_output_tokens, 16_384);
  assert.equal(upstreamCalls[0].body.store, false);
  assert.equal(upstreamCalls[0].body.stream, false);
});

test('does not cache success or error responses', async () => {
  const success = await worker.fetch(makeRequest('/v1/models'), makeEnv());
  const invalid = await worker.fetch(makeRequest('/v1/missing'), makeEnv());

  assert.equal(success.headers.get('Cache-Control'), 'no-store');
  assert.equal(invalid.headers.get('Cache-Control'), 'no-store');
  assert.equal(success.headers.get('X-Content-Type-Options'), 'nosniff');
});

test('answers an allowed CORS preflight without contacting OpenAI', async () => {
  const response = await worker.fetch(makeRequest('/v1/responses', {
    method: 'OPTIONS',
    headers: {
      'Access-Control-Request-Method': 'POST',
      'Access-Control-Request-Headers': 'content-type',
    },
  }), makeEnv());

  assert.equal(response.status, 204);
  assert.equal(response.headers.get('Access-Control-Allow-Origin'), APP_ORIGIN);
  assert.equal(response.headers.get('Access-Control-Allow-Methods'), 'GET, POST, OPTIONS');
  assert.equal(upstreamCalls.length, 0);
});
