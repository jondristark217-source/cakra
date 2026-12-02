const ALLOWED_ORIGINS = new Set(["https://jondristark217-source.github.io"]);
const ALLOWED_PATHS = new Set(["/v1/models", "/v1/responses"]);
const DEFAULT_MODELS = ["gpt-6-luna", "gpt-6.1-terra", "gpt-6.2-sol", "gpt-6.2-astra"];
const MAX_BODY_BYTES = 1_048_576;
const MAX_OUTPUT_TOKENS = 16_384;

function corsHeaders(origin, allowed) {
  const headers = new Headers({
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    "Cache-Control": "no-store",
    "Vary": "Origin",
    "X-Content-Type-Options": "nosniff"
  });
  if (allowed) headers.set("Access-Control-Allow-Origin", origin);
  return headers;
}

function reply(body, status, headers) {
  return new Response(body, { status, headers });
}

async function readLimitedBody(stream, maxBytes) {
  if (!stream) return "";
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
  const extra = String(env.OPENAI_ALLOWED_MODELS || "")
    .split(",")
    .map(value => value.trim())
    .filter(Boolean);
  return new Set([...DEFAULT_MODELS, ...extra]);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin") || "";
    const isAllowedOrigin = ALLOWED_ORIGINS.has(origin);
    const cors = corsHeaders(origin, isAllowedOrigin);

    if (!isAllowedOrigin) return reply("Origin not allowed", 403, cors);
    if (!ALLOWED_PATHS.has(url.pathname)) return reply("Not found", 404, cors);
    if (url.search) return reply("Query parameters are not supported", 400, cors);

    if (request.method === "OPTIONS") return reply(null, 204, cors);

    const method = url.pathname === "/v1/models" ? "GET" : "POST";
    if (request.method !== method) return reply("Method not allowed", 405, cors);

    const apiKey = String(env.OPENAI_API_KEY || "").trim();
    if (!apiKey) return reply("Missing OPENAI_API_KEY Worker secret", 503, cors);
    if (!env.CAKRA_RATE_LIMITER || typeof env.CAKRA_RATE_LIMITER.limit !== "function") {
      return reply("Missing CAKRA_RATE_LIMITER binding", 503, cors);
    }

    let rate;
    try {
      const clientKey = request.headers.get("CF-Connecting-IP") || "unknown-client";
      rate = await env.CAKRA_RATE_LIMITER.limit({ key: clientKey });
    } catch {
      return reply("Rate limiter unavailable", 503, cors);
    }
    if (!rate?.success) return reply("Rate limit exceeded", 429, cors);

    const headers = new Headers({
      Authorization: "Bearer " + apiKey,
      Accept: "application/json"
    });
    let body;

    if (method === "POST") {
      const contentType = request.headers.get("Content-Type") || "";
      if (!/^application\/json(?:\s*;|$)/i.test(contentType)) {
        return reply("Content-Type must be application/json", 415, cors);
      }
      const contentLength = Number(request.headers.get("Content-Length") || 0);
      if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
        return reply("Request body too large (max 1 MiB)", 413, cors);
      }

      let raw;
      try {
        raw = await readLimitedBody(request.body, MAX_BODY_BYTES);
      } catch {
        return reply("Invalid request body", 400, cors);
      }
      if (raw === null) return reply("Request body too large (max 1 MiB)", 413, cors);

      let payload;
      try {
        payload = JSON.parse(raw);
      } catch {
        return reply("Invalid JSON body", 400, cors);
      }
      if (!payload || typeof payload !== "object" || Array.isArray(payload)
        || typeof payload.model !== "string" || !payload.model.trim()) {
        return reply("A JSON object with a model is required", 400, cors);
      }
      if (!allowedModels(env).has(payload.model)) {
        return reply("Model is not allowlisted", 400, cors);
      }

      const requestedTokens = Number(payload.max_output_tokens ?? 8192);
      if (!Number.isInteger(requestedTokens) || requestedTokens < 1) {
        return reply("max_output_tokens must be a positive integer", 400, cors);
      }
      payload.max_output_tokens = Math.min(requestedTokens, MAX_OUTPUT_TOKENS);
      payload.store = false;
      payload.stream = false;
      body = JSON.stringify(payload);
      headers.set("Content-Type", "application/json");
    }

    try {
      const upstream = await fetch("https://api.openai.com" + url.pathname, {
        method,
        headers,
        body,
        signal: request.signal
      });
      const responseHeaders = new Headers({
        "Content-Type": upstream.headers.get("Content-Type") || "application/json",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff"
      });
      cors.forEach((value, key) => responseHeaders.set(key, value));
      return new Response(upstream.body, {
        status: upstream.status,
        statusText: upstream.statusText,
        headers: responseHeaders
      });
    } catch {
      return reply("OpenAI upstream unavailable", 502, cors);
    }
  }
};