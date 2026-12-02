const UP = 'https://integrate.api.nvidia.com';
const OK = ['/v1/chat/completions', '/v1/models'];
const isStatus = path => {
  const parts = path.split('/');
  return parts.length === 4 && parts[1] === 'v1' && parts[2] === 'status' && /^[A-Za-z0-9-]{1,36}$/i.test(parts[3]);
};

export default {
  async fetch(request) {
    const cors = {
      'access-control-allow-origin': '*',
      'access-control-allow-methods': 'GET, POST, OPTIONS',
      'access-control-allow-headers': 'authorization, content-type',
      'access-control-expose-headers': 'retry-after',
      'access-control-max-age': '86400',
    };
    const response = (body, status) => new Response(body, { status, headers: cors });
    if (request.method === 'OPTIONS') return response(null, 204);
    const path = new URL(request.url).pathname;
    if (!OK.includes(path) && !isStatus(path)) return response('Not found', 404);
    const authorization = request.headers.get('authorization');
    if (!authorization) return response('Missing key', 401);
    try {
      const upstream = await fetch(UP + path, {
        method: request.method,
        headers: { authorization, 'content-type': 'application/json' },
        body: request.method === 'POST' ? request.body : undefined,
      });
      const result = new Response(upstream.body, upstream);
      for (const [name, value] of Object.entries(cors)) result.headers.set(name, value);
      return result;
    } catch (error) {
      return response('Upstream error: ' + error.message, 502);
    }
  },
};
