import 'dotenv/config';
import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type Request, type Response } from 'express';
import { mountTelehealthRoutes } from './server/telehealthRoutes.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const GRAPH_VERSION = 'v21.0';
const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const ALLOWED_EVENTS = new Set([
  'PageView',
  'ViewContent',
  'Contact',
  'Lead',
  'CompleteRegistration',
  'ScrollDepth',
]);

const PIXEL_ID_RE = /^[0-9]{10,20}$/;
const EVENT_ID_RE = /^[a-zA-Z0-9_\-:.]{8,100}$/;
const TEST_CODE_RE = /^[A-Za-z0-9_]{0,40}$/;
const SHA256_RE = /^[a-f0-9]{64}$/;
const SAFE_COOKIE_RE = /^[a-zA-Z0-9._\-]{1,255}$/;
const CURRENCY_RE = /^[A-Z]{3}$/;

interface RateBucket {
  count: number;
  resetAt: number;
}

const rateBuckets = new Map<string, RateBucket>();

function checkRateLimit(key: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  // Keep memory bounded under bursts
  if (rateBuckets.size > 4000) {
    for (const [k, b] of rateBuckets.entries()) {
      if (b.resetAt <= now) rateBuckets.delete(k);
    }
  }
  const existing = rateBuckets.get(key);
  if (!existing || existing.resetAt <= now) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (existing.count >= maxRequests) {
    return false;
  }
  existing.count += 1;
  return true;
}

function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || req.socket.remoteAddress || '';
}

function isPrivateOrReservedIp(ip: string): boolean {
  const cleaned = ip.trim().toLowerCase().replace(/^::ffff:/, '');
  if (!net.isIP(cleaned)) return true;

  if (net.isIPv4(cleaned)) {
    const parts = cleaned.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
      return true;
    }
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
    if (a >= 224) return true; // Multicast / reserved
    return false;
  }

  // IPv6 loopback, unspecified, link-local, unique-local
  if (cleaned === '::1' || cleaned === '::') return true;
  if (cleaned.startsWith('fc') || cleaned.startsWith('fd')) return true;
  if (cleaned.startsWith('fe8') || cleaned.startsWith('fe9') || cleaned.startsWith('fea') || cleaned.startsWith('feb')) {
    return true;
  }
  return false;
}

async function isSafeServerGtmUrl(rawUrl: string): Promise<string | null> {
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 300) return null;
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'https:') return null;
  if (parsed.username || parsed.password) return null;

  const hostname = parsed.hostname.toLowerCase();
  if (
    hostname === 'localhost' ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal') ||
    hostname.endsWith('.localhost')
  ) {
    return null;
  }

  if (net.isIP(hostname)) {
    return isPrivateOrReservedIp(hostname) ? null : parsed.toString();
  }

  try {
    const resolved = await dns.lookup(hostname, { all: true });
    if (!resolved.length) return null;
    for (const record of resolved) {
      if (isPrivateOrReservedIp(record.address)) {
        return null;
      }
    }
  } catch {
    return null;
  }

  return parsed.toString();
}

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

function normalizePhoneForHash(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits || digits.length < 7 || digits.length > 15) return '';
  if (digits.startsWith('01') && digits.length === 11) {
    return `880${digits.slice(1)}`;
  }
  if (digits.startsWith('8801') && digits.length === 13) {
    return digits;
  }
  return digits;
}

function safeStr(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function sanitizeEventSourceUrl(raw: unknown): string {
  const str = safeStr(raw, 500);
  if (!str) return '';
  try {
    const parsed = new URL(str);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    // Ignore invalid URL
  }
  return '';
}

function sanitizeCustomData(raw: unknown): Record<string, string | number> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const src = raw as Record<string, unknown>;
  const out: Record<string, string | number> = {};

  const contentName = safeStr(src.content_name, 120);
  if (contentName) out.content_name = contentName;

  const contentCategory = safeStr(src.content_category, 60);
  if (contentCategory) out.content_category = contentCategory;

  const status = safeStr(src.status, 40);
  if (status) out.status = status;

  const currency = safeStr(src.currency, 3).toUpperCase();
  if (CURRENCY_RE.test(currency)) out.currency = currency;

  if (typeof src.value === 'number' && Number.isFinite(src.value) && src.value >= 0 && src.value <= 10000000) {
    out.value = Number(src.value.toFixed(2));
  }

  if (typeof src.depth_percent === 'number' && Number.isFinite(src.depth_percent)) {
    const d = Math.round(src.depth_percent);
    if (d >= 0 && d <= 100) out.depth_percent = d;
  }

  return out;
}

function buildMetaUserData(raw: unknown, clientIp: string, userAgent: string): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (clientIp && !isPrivateOrReservedIp(clientIp)) {
    out.client_ip_address = clientIp;
  }
  if (userAgent) {
    out.client_user_agent = userAgent.slice(0, 500);
  }

  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  const src = raw as Record<string, unknown>;

  const fbp = safeStr(src.fbp, 255);
  if (fbp && SAFE_COOKIE_RE.test(fbp)) out.fbp = fbp;

  const fbc = safeStr(src.fbc, 255);
  if (fbc && SAFE_COOKIE_RE.test(fbc)) out.fbc = fbc;

  // Support already SHA-256 hashed values or hash normalized raw values server-side
  const em = safeStr(src.em, 160).toLowerCase();
  if (em) {
    if (SHA256_RE.test(em)) {
      out.em = [em];
    } else if (em.includes('@')) {
      out.em = [sha256Hex(em)];
    }
  }

  const ph = safeStr(src.ph, 128).toLowerCase();
  if (ph) {
    if (SHA256_RE.test(ph)) {
      out.ph = [ph];
    } else {
      const normalized = normalizePhoneForHash(ph);
      if (normalized) out.ph = [sha256Hex(normalized)];
    }
  }

  const fn = safeStr(src.fn, 128).toLowerCase();
  if (fn) {
    out.fn = [SHA256_RE.test(fn) ? fn : sha256Hex(fn)];
  }

  const ln = safeStr(src.ln, 128).toLowerCase();
  if (ln) {
    out.ln = [SHA256_RE.test(ln) ? ln : sha256Hex(ln)];
  }

  const externalId = safeStr(src.external_id, 128).toLowerCase();
  if (externalId) {
    out.external_id = [SHA256_RE.test(externalId) ? externalId : sha256Hex(externalId)];
  }

  return out;
}

async function dispatchServerEvent(
  req: Request,
  body: Record<string, unknown>,
  options: { isTest: boolean },
): Promise<{
  status: number;
  payload: {
    ok: boolean;
    sentToMeta: boolean;
    sentToServerGtm: boolean;
    eventsReceived?: number;
    skippedReason?: string;
    error?: string;
  };
}> {
  const rawEventName = safeStr(body.eventName, 40);
  if (!ALLOWED_EVENTS.has(rawEventName)) {
    return { status: 400, payload: { ok: false, sentToMeta: false, sentToServerGtm: false, error: 'Unsupported event name.' } };
  }

  const rawEventId = safeStr(body.eventId, 100);
  const eventId = EVENT_ID_RE.test(rawEventId)
    ? rawEventId
    : `srv-${crypto.randomUUID()}`;

  const envPixelId = safeStr(process.env.META_PIXEL_ID, 25);
  const requestedPixelId = safeStr(body.pixelId, 25);
  const pixelId = PIXEL_ID_RE.test(requestedPixelId)
    ? requestedPixelId
    : PIXEL_ID_RE.test(envPixelId)
      ? envPixelId
      : '';

  const testEventCode = safeStr(body.testEventCode, 40);
  const safeTestCode = TEST_CODE_RE.test(testEventCode) ? testEventCode : '';

  const eventSourceUrl = sanitizeEventSourceUrl(body.eventSourceUrl);
  const clientIp = getClientIp(req);
  const userAgent = safeStr(req.headers['user-agent'], 500);
  const customData = sanitizeCustomData(body.customData);
  const userData = buildMetaUserData(body.userData, clientIp, userAgent);

  // Merge top-level fbp/fbc if sent outside userData
  const topFbp = safeStr(body.fbp, 255);
  if (!userData.fbp && topFbp && SAFE_COOKIE_RE.test(topFbp)) userData.fbp = topFbp;
  const topFbc = safeStr(body.fbc, 255);
  if (!userData.fbc && topFbc && SAFE_COOKIE_RE.test(topFbc)) userData.fbc = topFbc;

  const eventRecord: Record<string, unknown> = {
    event_name: rawEventName,
    event_time: Math.floor(Date.now() / 1000),
    event_id: eventId,
    action_source: 'website',
    user_data: userData,
  };
  if (eventSourceUrl) eventRecord.event_source_url = eventSourceUrl;
  if (Object.keys(customData).length > 0) eventRecord.custom_data = customData;

  const accessToken = safeStr(process.env.META_CAPI_ACCESS_TOKEN, 512);
  let sentToMeta = false;
  let eventsReceived: number | undefined;
  let skippedReason: string | undefined;

  if (accessToken && pixelId) {
    const graphPayload: Record<string, unknown> = {
      data: [eventRecord],
      access_token: accessToken,
    };
    if (safeTestCode) {
      graphPayload.test_event_code = safeTestCode;
    }

    try {
      const response = await fetch(
        `https://graph.facebook.com/${GRAPH_VERSION}/${pixelId}/events`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(graphPayload),
          signal: AbortSignal.timeout(5000),
        },
      );
      if (response.ok) {
        const json = (await response.json().catch(() => ({}))) as { events_received?: number };
        sentToMeta = true;
        eventsReceived = typeof json.events_received === 'number' ? json.events_received : 1;
      } else {
        skippedReason = `meta_http_${response.status}`;
      }
    } catch {
      skippedReason = 'meta_network_error';
    }
  } else if (!accessToken) {
    skippedReason = 'missing_server_token';
  } else {
    skippedReason = 'missing_pixel_id';
  }

  // Optional Server-Side GTM / Stape forwarding with strict SSRF protection
  let sentToServerGtm = false;
  const candidateGtmUrl = safeStr(body.serverGtmUrl, 300) || safeStr(process.env.SERVER_GTM_URL, 300);
  if (candidateGtmUrl) {
    const safeGtmUrl = await isSafeServerGtmUrl(candidateGtmUrl);
    if (safeGtmUrl) {
      try {
        const gtmRes = await fetch(safeGtmUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            event_name: rawEventName,
            event_id: eventId,
            event_time: eventRecord.event_time,
            event_source_url: eventSourceUrl,
            custom_data: customData,
            fbp: userData.fbp || '',
            fbc: userData.fbc || '',
            is_test: options.isTest,
          }),
          signal: AbortSignal.timeout(4000),
        });
        sentToServerGtm = gtmRes.ok;
      } catch {
        // Non-fatal forwarding failure
      }
    } else if (!skippedReason) {
      skippedReason = 'blocked_server_gtm_url';
    }
  }

  const ok = sentToMeta || sentToServerGtm || (!options.isTest && skippedReason === 'missing_server_token');
  return {
    status: 200,
    payload: {
      ok,
      sentToMeta,
      sentToServerGtm,
      ...(eventsReceived !== undefined ? { eventsReceived } : {}),
      ...(skippedReason ? { skippedReason } : {}),
    },
  };
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    res.setHeader('Permissions-Policy', 'camera=(self), microphone=(self), geolocation=(), payment=(self), usb=()');
    res.setHeader('Content-Security-Policy', "object-src 'none'; base-uri 'self';");
    if (IS_PROD) {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    if (req.path.startsWith('/api/')) {
      res.setHeader('Cache-Control', 'no-store, private');
    }
    next();
  });

  app.use(express.json({ limit: '32kb', strict: true }));

  // Reject malformed JSON cleanly without leaking stack traces
  app.use((err: { type?: string } | null, _req: Request, res: Response, next: express.NextFunction) => {
    if (err && (err.type === 'entity.parse.failed' || err.type === 'entity.too.large')) {
      res.status(err.type === 'entity.too.large' ? 413 : 400).json({ ok: false, error: 'Invalid request payload.' });
      return;
    }
    next(err);
  });

  function hasDangerousKey(obj: unknown): boolean {
    if (!obj || typeof obj !== 'object') return false;
    for (const key of Object.keys(obj as Record<string, unknown>)) {
      if (key === '__proto__' || key === 'constructor' || key === 'prototype') {
        return true;
      }
      const val = (obj as Record<string, unknown>)[key];
      if (val && typeof val === 'object' && hasDangerousKey(val)) {
        return true;
      }
    }
    return false;
  }

  app.get('/api/tracking/health', (_req: Request, res: Response) => {
    res.json({
      capiConfigured: Boolean(process.env.META_CAPI_ACCESS_TOKEN?.trim()),
      hasEnvPixelId: Boolean(process.env.META_PIXEL_ID?.trim()),
      hasServerGtmEnv: Boolean(process.env.SERVER_GTM_URL?.trim()),
      graphVersion: GRAPH_VERSION,
    });
  });

  app.post('/api/tracking/capi', async (req: Request, res: Response) => {
    const ip = getClientIp(req) || 'unknown';
    if (!checkRateLimit(`capi:${ip}`, 60, 60_000)) {
      res.status(429).json({ ok: false, sentToMeta: false, sentToServerGtm: false, error: 'Too many requests.' });
      return;
    }
    if (hasDangerousKey(req.body)) {
      res.status(400).json({ ok: false, sentToMeta: false, sentToServerGtm: false, error: 'Invalid payload keys.' });
      return;
    }
    const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const result = await dispatchServerEvent(req, body, { isTest: false });
    res.status(result.status).json(result.payload);
  });

  app.post('/api/tracking/test', async (req: Request, res: Response) => {
    const ip = getClientIp(req) || 'unknown';
    if (!checkRateLimit(`test:${ip}`, 10, 60_000)) {
      res.status(429).json({ ok: false, sentToMeta: false, sentToServerGtm: false, error: 'Too many test requests.' });
      return;
    }
    if (hasDangerousKey(req.body)) {
      res.status(400).json({ ok: false, sentToMeta: false, sentToServerGtm: false, error: 'Invalid payload keys.' });
      return;
    }
    const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const result = await dispatchServerEvent(
      req,
      { ...body, eventName: 'PageView', eventId: `test-${crypto.randomUUID()}` },
      { isTest: true },
    );
    res.status(result.status).json(result.payload);
  });

  mountTelehealthRoutes(app);

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Peace Therapy Lab server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
