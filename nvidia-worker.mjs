const UPSTREAM = 'https://integrate.api.nvidia.com';
const DEFAULT_MODELS = [
  'meta/llama-3.3-70b-instruct',
  'moonshotai/kimi-k2.6',
  'deepseek-ai/deepseek-v4-pro',
];
const MAX_BODY_BYTES = 1_048_576;
const MAX_TOKENS = 16_384;

function isStatusPath(path) {
  return /^\/v1\/status\/[A-Za-z0-9-]{1,36}$/i.test(path);
}

function corsHeaders(origin, allowedOrigin) {
  const headers = new Headers({
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Expose-Headers': 'Retry-After',
    'Access-Control-Max-Age': '86400',
    'Cache-Control': 'no-store',
    'Vary': 'Origin',
    'X-Content-Type-Options': 'nosniff',
  });
  if (allowedOrigin && origin === allowedOrigin) {
    headers.set('Access-Control-Allow-Origin', allowedOrigin);
  }
  return headers;
}

function reply(body, status, headers) {
  return new Response(body, { status, headers });
}

async function readLimitedBody(stream, maxBytes) {
  if (!stream) return '';
  const reader = stream.getReader();
  const chunks = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        try { await reader.cancel(); } catch {}
        return null;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(bytes);
}

function allowedModels(env) {
  const configured = String(env.NVIDIA_ALLOWED_MODELS || '')
    .split(',')
    .map(value => value.trim())
    .filter(Boolean);
  return new Set(configured.length ? configured : DEFAULT_MODELS);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get('Origin') || '';
    const allowedOrigin = String(env.CAKRA_ALLOWED_ORIGIN || '').trim().replace(/\/+$/, '');
    const cors = corsHeaders(origin, allowedOrigin);

    if (!allowedOrigin || origin !== allowedOrigin) {
      return reply('Origin not allowed', 403, cors);
    }
    if (request.method === 'OPTIONS') {
      return reply(null, 204, cors);
    }

    const path = url.pathname;
    const isModels = path === '/v1/models';
    const isChat = path === '/v1/chat/completions';
    const isStatus = isStatusPath(path);
    if (!isModels && !isChat && !isStatus) {
      return reply('Not found', 404, cors);
    }
    const expectedMethod = isChat ? 'POST' : 'GET';
    if (request.method !== expectedMethod) {
      return reply('Method not allowed', 405, cors);
    }
    if (url.search) {
      return reply('Query parameters are not supported', 400, cors);
    }

    const apiKey = String(env.NVIDIA_API_KEY || '').trim();
    if (!apiKey) {
      return reply('Missing NVIDIA_API_KEY Worker secret', 503, cors);
    }
    if (!env.CAKRA_NIM_RATE_LIMITER || typeof env.CAKRA_NIM_RATE_LIMITER.limit !== 'function') {
      return reply('Missing CAKRA_NIM_RATE_LIMITER binding', 503, cors);
    }

    const clientIp = request.headers.get('CF-Connecting-IP') || 'unknown-client';
    let rate;
    try {
      rate = await env.CAKRA_NIM_RATE_LIMITER.limit({ key: clientIp });
    } catch {
      return reply('Rate limiter unavailable', 503, cors);
    }
    if (!rate || !rate.success) {
      return reply('Rate limit exceeded', 429, cors);
    }

    const headers = new Headers({
      Authorization: 'Bearer ' + apiKey,
      Accept: 'application/json',
    });
    let body;

    if (isChat) {
      const contentType = request.headers.get('Content-Type') || '';
      if (!/^application\/json(?:\s*;|$)/i.test(contentType)) {
        return reply('Content-Type must be application/json', 415, cors);
      }
      const contentLength = Number(request.headers.get('Content-Length') || 0);
      if (contentLength > MAX_BODY_BYTES) {
        return reply('Request body too large (max 1 MiB)', 413, cors);
      }
      const raw = await readLimitedBody(request.body, MAX_BODY_BYTES);
      if (raw === null) {
        return reply('Request body too large (max 1 MiB)', 413, cors);
      }

      let payload;
      try {
        payload = JSON.parse(raw);
      } catch {
        return reply('Invalid JSON body', 400, cors);
      }
      if (!payload || typeof payload !== 'object' || Array.isArray(payload)
        || typeof payload.model !== 'string' || !payload.model.trim()
        || !Array.isArray(payload.messages) || payload.messages.length < 1
        || payload.messages.length > 200) {
        return reply('A JSON object with an allowed model and 1-200 messages is required', 400, cors);
      }
      if (!allowedModels(env).has(payload.model)) {
        return reply('Model is not allowlisted', 400, cors);
      }

      const requestedTokens = Number(payload.max_tokens ?? 8192);
      if (!Number.isInteger(requestedTokens) || requestedTokens < 1) {
        return reply('max_tokens must be a positive integer', 400, cors);
      }
      payload.max_tokens = Math.min(requestedTokens, MAX_TOKENS);
      payload.stream = false;
      body = JSON.stringify(payload);
      headers.set('Content-Type', 'application/json');
    }

    try {
      const upstream = await fetch(UPSTREAM + path, {
        method: expectedMethod,
        headers,
        body,
        signal: request.signal,
      });
      const responseHeaders = new Headers({
        'Content-Type': upstream.headers.get('Content-Type') || 'application/json',
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      });
      const retryAfter = upstream.headers.get('Retry-After');
      if (retryAfter) responseHeaders.set('Retry-After', retryAfter);
      cors.forEach((value, key) => responseHeaders.set(key, value));

      if (isModels && upstream.ok) {
        let catalog;
        try {
          catalog = await upstream.json();
        } catch {
          return reply('Invalid model catalog from NVIDIA', 502, cors);
        }
        if (!catalog || !Array.isArray(catalog.data)) {
          return reply('Invalid model catalog from NVIDIA', 502, cors);
        }
        const allowlist = allowedModels(env);
        catalog.data = catalog.data.filter(model => model && allowlist.has(String(model.id || '')));
        return reply(JSON.stringify(catalog), upstream.status, responseHeaders);
      }

      return new Response(upstream.body, {
        status: upstream.status,
        statusText: upstream.statusText,
        headers: responseHeaders,
      });
    } catch {
      return reply('NVIDIA upstream unavailable', 502, cors);
    }
  },
};
