#!/usr/bin/env node
/**
 * FEEDX Founder Review Private LAN Gateway (Milestone A — §04)
 * Binds to 0.0.0.0:54329 on the authorized private development network,
 * proxying strictly whitelisted Supabase Data/Auth/Edge/Storage/Realtime routes
 * to the isolated local Docker Kong gateway (127.0.0.1:54321).
 *
 * Security invariants:
 * - Blocks unapproved routes (no Studio, pg_meta, admin, or Postgres exposure).
 * - Blocks any external caller attempting to present a service_role JWT.
 * - Preserves X-Forwarded-Host so signed storage URLs resolve for physical phones on LAN.
 */

const http = require('http');
const net = require('net');

const LISTEN_HOST = process.env.REVIEW_GATEWAY_HOST || '0.0.0.0';
const LISTEN_PORT = Number(process.env.REVIEW_GATEWAY_PORT || 54329);
const TARGET_HOST = '127.0.0.1';
const TARGET_PORT = Number(process.env.SUPABASE_LOCAL_PORT || 54321);

const ALLOWED_PREFIXES = [
  '/auth/v1/',
  '/rest/v1/',
  '/functions/v1/',
  '/storage/v1/',
  '/realtime/v1/',
];

function isAllowedPath(urlPath) {
  if (urlPath === '/healthz') return true;
  return ALLOWED_PREFIXES.some((prefix) => urlPath.startsWith(prefix) || urlPath === prefix.slice(0, -1));
}

function hasServiceRoleBearer(headers) {
  const candidates = [headers['authorization'], headers['apikey']].filter(Boolean);
  for (const raw of candidates) {
    const token = String(raw).replace(/^Bearer\s+/i, '').trim();
    const parts = token.split('.');
    if (parts.length === 3) {
      try {
        const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
        if (payload && payload.role === 'service_role') {
          return true;
        }
      } catch (_) {}
    }
  }
  return false;
}

const server = http.createServer((clientReq, clientRes) => {
  const urlPath = clientReq.url || '/';

  if (urlPath === '/healthz') {
    clientRes.writeHead(200, { 'Content-Type': 'application/json' });
    clientRes.end(JSON.stringify({ ok: true, service: 'feedx-founder-review-gateway' }));
    return;
  }

  if (!isAllowedPath(urlPath)) {
    clientRes.writeHead(403, { 'Content-Type': 'application/json' });
    clientRes.end(JSON.stringify({ error: 'Route not permitted on founder review gateway.' }));
    return;
  }

  if (hasServiceRoleBearer(clientReq.headers)) {
    clientRes.writeHead(403, { 'Content-Type': 'application/json' });
    clientRes.end(JSON.stringify({ error: 'Privileged service_role credentials rejected on external gateway.' }));
    return;
  }

  const incomingHost = clientReq.headers.host || `127.0.0.1:${LISTEN_PORT}`;
  const fwdHeaders = {
    ...clientReq.headers,
    host: `${TARGET_HOST}:${TARGET_PORT}`,
    connection: 'close',
    'x-forwarded-host': incomingHost,
    'x-forwarded-proto': 'http',
    'x-forwarded-for': clientReq.socket.remoteAddress || '127.0.0.1',
  };

  const t0 = Date.now();
  const proxyReq = http.request(
    {
      hostname: TARGET_HOST,
      port: TARGET_PORT,
      path: urlPath,
      method: clientReq.method,
      headers: fwdHeaders,
      agent: false,
      timeout: 20000,
    },
    (proxyRes) => {
      const respHeaders = { ...proxyRes.headers, connection: 'close' };
      clientRes.writeHead(proxyRes.statusCode || 502, respHeaders);
      proxyRes.pipe(clientRes);
      console.log(`[gateway] ${clientReq.method} ${urlPath.split('?')[0]} -> ${proxyRes.statusCode} (${Date.now() - t0}ms)`);
    },
  );

  proxyReq.on('timeout', () => {
    proxyReq.destroy(new Error('ETIMEDOUT'));
  });

  proxyReq.on('error', (err) => {
    if (!clientRes.headersSent) {
      clientRes.writeHead(502, { 'Content-Type': 'application/json' });
    }
    clientRes.end(JSON.stringify({ error: 'Review backend temporarily unreachable', detail: err.code || 'ECONNREFUSED' }));
  });

  clientReq.pipe(proxyReq);
});

// Support WebSocket upgrades strictly for /realtime/v1/*
server.on('upgrade', (req, clientSocket, head) => {
  const urlPath = req.url || '/';
  if (!urlPath.startsWith('/realtime/v1/') || hasServiceRoleBearer(req.headers)) {
    clientSocket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
    clientSocket.destroy();
    return;
  }

  const targetSocket = net.connect(TARGET_PORT, TARGET_HOST, () => {
    const rawHeaders = [`GET ${urlPath} HTTP/1.1`];
    for (let i = 0; i < req.rawHeaders.length; i += 2) {
      rawHeaders.push(`${req.rawHeaders[i]}: ${req.rawHeaders[i + 1]}`);
    }
    rawHeaders.push('\r\n');
    targetSocket.write(rawHeaders.join('\r\n'));
    if (head && head.length) targetSocket.write(head);
    clientSocket.pipe(targetSocket).pipe(clientSocket);
  });

  targetSocket.on('error', () => clientSocket.destroy());
  clientSocket.on('error', () => targetSocket.destroy());
});

server.listen(LISTEN_PORT, LISTEN_HOST, () => {
  console.log(`[feedx-founder-review-gateway] Listening on http://${LISTEN_HOST}:${LISTEN_PORT} -> http://${TARGET_HOST}:${TARGET_PORT}`);
});
