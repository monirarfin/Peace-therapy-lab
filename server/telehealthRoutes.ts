import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type Express, type Request, type Response } from 'express';
import { GoogleGenAI } from '@google/genai';
import agoraTokenPkg from 'agora-token';

const { RtcTokenBuilder, RtcRole } = agoraTokenPkg;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const BOOTSTRAP_ADMIN_EMAIL = 'mdmonirahamedarfin@gmail.com';
const SAFE_ID_RE = /^[a-zA-Z0-9_\-]{1,128}$/;
const SAFE_CHANNEL_RE = /^[a-zA-Z0-9_\-]{6,64}$/;
const AGORA_HEX32_RE = /^[a-fA-F0-9]{32}$/;

const GOOGLE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

interface FirebaseAppletConfig {
  projectId?: string;
  firestoreDatabaseId?: string;
}

function loadFirebaseConfig(): FirebaseAppletConfig {
  try {
    const cfgPath = path.resolve(__dirname, '..', 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      return JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as FirebaseAppletConfig;
    }
    const cwdPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(cwdPath)) {
      return JSON.parse(fs.readFileSync(cwdPath, 'utf8')) as FirebaseAppletConfig;
    }
  } catch {
    // Fall back to env vars
  }
  return {};
}

const fbConfig = loadFirebaseConfig();
const FIREBASE_PROJECT_ID =
  (process.env.FIREBASE_PROJECT_ID || fbConfig.projectId || '').trim();
const FIRESTORE_DATABASE_ID =
  (process.env.FIRESTORE_DATABASE_ID || fbConfig.firestoreDatabaseId || '(default)').trim();

// Server-side HMAC signing secret for verified SSLCommerz payment receipts
const SIGNING_SECRET =
  process.env.TELEHEALTH_SIGNING_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

/* ---------- Rate limiting ---------- */
interface RateEntry {
  count: number;
  resetAt: number;
}
const routeRates = new Map<string, RateEntry>();

function checkLimit(key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  if (routeRates.size > 3000) {
    for (const [k, v] of routeRates.entries()) {
      if (v.resetAt <= now) routeRates.delete(k);
    }
  }
  const existing = routeRates.get(key);
  if (!existing || existing.resetAt <= now) {
    routeRates.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (existing.count >= max) return false;
  existing.count += 1;
  return true;
}

function getIp(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) return fwd.split(',')[0].trim();
  return req.ip || req.socket.remoteAddress || 'unknown';
}

/* ---------- Firebase ID Token Verification (no IAM needed) ---------- */
let cachedCerts: { certs: Record<string, string>; expiresAt: number } | null = null;

async function getGooglePublicCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (cachedCerts && cachedCerts.expiresAt > now) {
    return cachedCerts.certs;
  }
  const res = await fetch(GOOGLE_CERTS_URL, { signal: AbortSignal.timeout(5000) });
  if (!res.ok) throw new Error('Unable to fetch token signing certificates.');
  const certs = (await res.json()) as Record<string, string>;
  const cc = res.headers.get('cache-control') || '';
  const match = cc.match(/max-age=(\d+)/i);
  const maxAgeSec = match ? Math.min(Math.max(Number(match[1]), 60), 3600) : 600;
  cachedCerts = { certs, expiresAt: now + maxAgeSec * 1000 };
  return certs;
}

interface VerifiedUser {
  uid: string;
  email: string;
  emailVerified: boolean;
  phoneNumber: string;
  idToken: string;
}

function normalizePhoneDigits(raw: string): string {
  const digits = (raw || '').replace(/\D+/g, '');
  if (!digits) return '';
  if (digits.startsWith('880') && digits.length === 13) return `+${digits}`;
  if (digits.startsWith('01') && digits.length === 11) return `+880${digits.slice(1)}`;
  if (digits.startsWith('1') && digits.length === 10) return `+880${digits}`;
  return `+${digits}`;
}

function phonesMatch(a: string, b: string): boolean {
  const na = normalizePhoneDigits(a);
  const nb = normalizePhoneDigits(b);
  return Boolean(na && nb && na === nb);
}

function base64UrlToBuffer(input: string): Buffer {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
  return Buffer.from(padded, 'base64');
}

async function verifyFirebaseBearer(req: Request): Promise<VerifiedUser | null> {
  if (!FIREBASE_PROJECT_ID) return null;
  const authHeader = req.headers.authorization;
  if (typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  try {
    const header = JSON.parse(base64UrlToBuffer(parts[0]).toString('utf8')) as {
      alg?: string;
      kid?: string;
    };
    if (header.alg !== 'RS256' || !header.kid) return null;

    const certs = await getGooglePublicCerts();
    const cert = certs[header.kid];
    if (!cert) return null;

    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${parts[0]}.${parts[1]}`);
    verifier.end();
    const validSig = verifier.verify(cert, base64UrlToBuffer(parts[2]));
    if (!validSig) return null;

    const payload = JSON.parse(base64UrlToBuffer(parts[1]).toString('utf8')) as {
      aud?: string;
      iss?: string;
      sub?: string;
      email?: string;
      email_verified?: boolean;
      phone_number?: string;
      exp?: number;
      iat?: number;
    };
    const nowSec = Math.floor(Date.now() / 1000);
    if (payload.aud !== FIREBASE_PROJECT_ID) return null;
    if (payload.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`) return null;
    if (!payload.sub || !SAFE_ID_RE.test(payload.sub)) return null;
    if (typeof payload.exp !== 'number' || payload.exp <= nowSec) return null;
    if (typeof payload.iat !== 'number' || payload.iat > nowSec + 60) return null;

    return {
      uid: payload.sub,
      email: typeof payload.email === 'string' ? payload.email.toLowerCase() : '',
      emailVerified: Boolean(payload.email_verified),
      phoneNumber: typeof payload.phone_number === 'string' ? normalizePhoneDigits(payload.phone_number) : '',
      idToken: token,
    };
  } catch {
    return null;
  }
}

/* ---------- Firestore REST Read Using Caller's Own Verified Token ---------- */
interface FirestoreDocFields {
  [key: string]: {
    stringValue?: string;
    integerValue?: string;
    doubleValue?: number;
    booleanValue?: boolean;
  };
}

function fsStr(fields: FirestoreDocFields, key: string): string {
  return fields[key]?.stringValue ?? '';
}

function fsNum(fields: FirestoreDocFields, key: string): number {
  const f = fields[key];
  if (!f) return 0;
  if (typeof f.doubleValue === 'number') return f.doubleValue;
  if (typeof f.integerValue === 'string') return Number(f.integerValue) || 0;
  return 0;
}

async function fetchDocAsUser(
  collectionPath: string,
  docId: string,
  idToken: string,
): Promise<{ ok: boolean; status: number; fields?: FirestoreDocFields }> {
  if (!FIREBASE_PROJECT_ID || !SAFE_ID_RE.test(docId)) {
    return { ok: false, status: 400 };
  }
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    FIREBASE_PROJECT_ID,
  )}/databases/${encodeURIComponent(FIRESTORE_DATABASE_ID)}/documents/${collectionPath}/${encodeURIComponent(
    docId,
  )}`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${idToken}` },
    signal: AbortSignal.timeout(5000),
  });
  if (!res.ok) return { ok: false, status: res.status };
  const json = (await res.json()) as { fields?: FirestoreDocFields };
  return { ok: true, status: 200, fields: json.fields || {} };
}

async function isCallerAdmin(user: VerifiedUser): Promise<boolean> {
  if (user.emailVerified && user.email === BOOTSTRAP_ADMIN_EMAIL.toLowerCase()) {
    return true;
  }
  const doc = await fetchDocAsUser('admins', user.uid, user.idToken);
  return doc.ok;
}

/* ---------- Signed SSLCommerz Payment Receipts ---------- */
interface PaymentReceiptPayload {
  sessionId: string;
  tranId: string;
  valId: string;
  amount: number;
  currency: string;
  exp: number;
}

function signPaymentReceipt(payload: PaymentReceiptPayload): string {
  const data = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SIGNING_SECRET).update(data).digest('base64url');
  return `${data}.${sig}`;
}

function verifyPaymentReceipt(
  receipt: string,
  expectedSessionId: string,
): PaymentReceiptPayload | null {
  try {
    const parts = receipt.split('.');
    if (parts.length !== 2) return null;
    const expectedSig = crypto
      .createHmac('sha256', SIGNING_SECRET)
      .update(parts[0])
      .digest('base64url');
    const a = Buffer.from(parts[1]);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const payload = JSON.parse(
      Buffer.from(parts[0], 'base64url').toString('utf8'),
    ) as PaymentReceiptPayload;
    if (payload.sessionId !== expectedSessionId) return null;
    if (typeof payload.exp !== 'number' || payload.exp <= Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}

/* ---------- SSLCommerz Helpers ---------- */
function getSslConfig() {
  const storeId = (process.env.SSLCOMMERZ_STORE_ID || '').trim();
  const storePasswd = (process.env.SSLCOMMERZ_STORE_PASSWD || '').trim();
  const isLive = String(process.env.SSLCOMMERZ_IS_LIVE || 'false').toLowerCase() === 'true';
  const baseHost = isLive ? 'https://securepay.sslcommerz.com' : 'https://sandbox.sslcommerz.com';
  return {
    configured: Boolean(storeId && storePasswd),
    storeId,
    storePasswd,
    isLive,
    baseHost,
  };
}

function getAppBaseUrl(req: Request): string {
  const envUrl = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
  if (/^https?:\/\//i.test(envUrl)) return envUrl;
  const proto = String(req.headers['x-forwarded-proto'] || req.protocol || 'https').split(',')[0].trim();
  const host = String(req.headers['x-forwarded-host'] || req.get('host') || '').split(',')[0].trim();
  if (host) return `${proto === 'http' ? 'http' : 'https'}://${host}`;
  return 'http://localhost:3000';
}

function isAllowedGatewayUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    const h = parsed.hostname.toLowerCase();
    return (
      h === 'sandbox.sslcommerz.com' ||
      h === 'securepay.sslcommerz.com' ||
      h.endsWith('.sslcommerz.com')
    );
  } catch {
    return false;
  }
}

async function validateSslTransaction(valId: string): Promise<{
  ok: boolean;
  status: string;
  amount: number;
  currency: string;
  tranId: string;
  sessionId: string;
}> {
  const ssl = getSslConfig();
  if (!ssl.configured || !valId) {
    return { ok: false, status: 'NOT_CONFIGURED', amount: 0, currency: 'BDT', tranId: '', sessionId: '' };
  }
  const params = new URLSearchParams({
    val_id: valId,
    store_id: ssl.storeId,
    store_passwd: ssl.storePasswd,
    v: '1',
    format: 'json',
  });
  const res = await fetch(`${ssl.baseHost}/validator/api/validationserverAPI.php?${params.toString()}`, {
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) {
    return { ok: false, status: 'HTTP_ERROR', amount: 0, currency: 'BDT', tranId: '', sessionId: '' };
  }
  const data = (await res.json()) as Record<string, unknown>;
  const status = String(data.status || '').toUpperCase();
  const isValid = status === 'VALID' || status === 'VALIDATED';
  return {
    ok: isValid,
    status,
    amount: Number(data.amount) || 0,
    currency: String(data.currency || 'BDT').toUpperCase(),
    tranId: String(data.tran_id || ''),
    sessionId: String(data.value_a || ''),
  };
}

function safeStr(val: unknown, maxLen: number): string {
  return typeof val === 'string' ? val.trim().slice(0, maxLen) : '';
}

function hasDangerousKeys(obj: unknown): boolean {
  if (!obj || typeof obj !== 'object') return false;
  for (const k of Object.keys(obj as Record<string, unknown>)) {
    if (k === '__proto__' || k === 'constructor' || k === 'prototype') return true;
    const v = (obj as Record<string, unknown>)[k];
    if (v && typeof v === 'object' && hasDangerousKeys(v)) return true;
  }
  return false;
}

function sanitizeCitationUrl(raw: unknown): string {
  const s = safeStr(raw, 500);
  try {
    const parsed = new URL(s);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    // Ignore
  }
  return '';
}

export function mountTelehealthRoutes(app: Express): void {
  const urlencodedParser = express.urlencoded({ extended: false, limit: '16kb' });
  const analyzeJsonParser = express.json({ limit: '96kb', strict: true });

  /* ---------- Health Endpoint (booleans only, zero secrets) ---------- */
  app.get('/api/telehealth/health', (_req: Request, res: Response) => {
    const ssl = getSslConfig();
    res.json({
      agoraCertificateConfigured: Boolean(process.env.AGORA_APP_CERTIFICATE?.trim()),
      sslcommerzConfigured: ssl.configured,
      sslcommerzIsLive: ssl.isLive,
      aiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    });
  });

  /* ---------- Mint Agora RTC Token (RBAC + Payment Verified) ---------- */
  app.post('/api/telehealth/agora-token', async (req: Request, res: Response) => {
    const ip = getIp(req);
    if (!checkLimit(`agora:${ip}`, 40, 60_000)) {
      res.status(429).json({ ok: false, error: 'Too many token requests.' });
      return;
    }
    if (hasDangerousKeys(req.body)) {
      res.status(400).json({ ok: false, error: 'Invalid payload.' });
      return;
    }

    const user = await verifyFirebaseBearer(req);
    if (!user) {
      res.status(401).json({ ok: false, error: 'Authentication required.' });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const sessionId = safeStr(body.sessionId, 128);
    const paymentReceipt = safeStr(body.paymentReceipt, 1500);

    if (!SAFE_ID_RE.test(sessionId)) {
      res.status(400).json({ ok: false, error: 'Invalid session ID.' });
      return;
    }

    // Authoritative RBAC read via caller's own verified Firebase Bearer token
    const sessionDoc = await fetchDocAsUser('telehealthSessions', sessionId, user.idToken);
    if (!sessionDoc.ok || !sessionDoc.fields) {
      res.status(sessionDoc.status === 404 ? 404 : 403).json({
        ok: false,
        error: 'Access denied to this consultation session.',
      });
      return;
    }

    const fields = sessionDoc.fields;
    const patientUid = fsStr(fields, 'patientUid');
    const therapistUid = fsStr(fields, 'therapistUid');
    const therapistEmail = fsStr(fields, 'therapistEmail').toLowerCase();
    const therapistPhone = fsStr(fields, 'therapistPhone');
    const channelName = fsStr(fields, 'channelName');
    const paymentStatus = fsStr(fields, 'paymentStatus');
    const sessionStatus = fsStr(fields, 'status');
    const isPatient = user.uid === patientUid;
    const isTherapist =
      (therapistUid !== '' && user.uid === therapistUid) ||
      Boolean(user.emailVerified && therapistEmail && user.email.toLowerCase() === therapistEmail) ||
      Boolean(user.phoneNumber && therapistPhone && phonesMatch(user.phoneNumber, therapistPhone));

    // Strict Privacy Rule: Video calling with a patient's guardian is strictly ONLY between
    // the guardian and the assigned Therapist or Doctor (not even Admin can join private calls).
    if (!isPatient && !isTherapist) {
      res.status(403).json({
        ok: false,
        error: 'ভিডিও কল কেবল সংশ্লিষ্ট অভিভাবক এবং নির্ধারিত থেরাপিস্ট বা ডাক্তারের জন্য সংরক্ষিত।',
      });
      return;
    }
    if (sessionStatus === 'cancelled') {
      res.status(403).json({ ok: false, error: 'This session has been cancelled.' });
      return;
    }

    // Fetch public telehealth config (Agora App ID + Admin-controlled videoTestMode)
    const cfgDoc = await fetchDocAsUser('telehealthConfig', 'public', user.idToken);
    const appId = cfgDoc.ok && cfgDoc.fields ? fsStr(cfgDoc.fields, 'agoraAppId').trim() : '';
    const agoraEnabled = cfgDoc.ok && cfgDoc.fields ? Boolean(cfgDoc.fields.agoraEnabled?.booleanValue) : false;
    const videoTestMode = cfgDoc.ok && cfgDoc.fields ? Boolean(cfgDoc.fields.videoTestMode?.booleanValue) : false;

    const hasValidReceipt = Boolean(paymentReceipt && verifyPaymentReceipt(paymentReceipt, sessionId));
    if (!isTherapist && !videoTestMode && paymentStatus !== 'paid' && !hasValidReceipt) {
      res.status(402).json({
        ok: false,
        error: 'Payment must be verified before joining this video consultation.',
      });
      return;
    }

    if (!SAFE_CHANNEL_RE.test(channelName)) {
      res.status(400).json({ ok: false, error: 'Invalid room channel.' });
      return;
    }

    if (!agoraEnabled || !AGORA_HEX32_RE.test(appId)) {
      res.status(400).json({
        ok: false,
        error: 'Agora App ID is not configured yet in Admin → Telehealth.',
      });
      return;
    }

    // Stable numeric UID derived from Firebase UID hash for Agora RTC
    const uidHash = crypto.createHash('sha256').update(user.uid).digest();
    const agoraUid = (uidHash.readUInt32BE(0) % 2_000_000_000) + 1;
    const cert = (process.env.AGORA_APP_CERTIFICATE || '').trim();
    const expiresInSec = 7200; // 2 hours
    const expiresAt = Math.floor(Date.now() / 1000) + expiresInSec;

    if (cert && AGORA_HEX32_RE.test(cert)) {
      const token = RtcTokenBuilder.buildTokenWithUid(
        appId,
        cert,
        channelName,
        agoraUid,
        RtcRole.PUBLISHER,
        expiresAt,
        expiresAt,
      );
      res.json({
        ok: true,
        mode: 'token',
        appId,
        channelName,
        uid: agoraUid,
        token,
        expiresAt,
        role: isTherapist ? 'therapist' : 'patient',
        testMode: videoTestMode,
      });
      return;
    }

    // Testing Mode (App ID only) when AGORA_APP_CERTIFICATE is not yet added in Secrets
    res.json({
      ok: true,
      mode: 'testing_app_id',
      appId,
      channelName,
      uid: agoraUid,
      token: null,
      expiresAt,
      role: isTherapist ? 'therapist' : 'patient',
      testMode: videoTestMode,
    });
  });

  /* ---------- SSLCommerz Initiate Payment ---------- */
  app.post('/api/payments/sslcommerz/init', async (req: Request, res: Response) => {
    const ip = getIp(req);
    if (!checkLimit(`ssl-init:${ip}`, 20, 60_000)) {
      res.status(429).json({ ok: false, error: 'Too many payment requests.' });
      return;
    }
    if (hasDangerousKeys(req.body)) {
      res.status(400).json({ ok: false, error: 'Invalid payload.' });
      return;
    }

    const user = await verifyFirebaseBearer(req);
    if (!user) {
      res.status(401).json({ ok: false, error: 'Please sign in before paying.' });
      return;
    }

    const ssl = getSslConfig();
    if (!ssl.configured) {
      res.status(503).json({
        ok: false,
        needsSecrets: true,
        error:
          'SSLCommerz credentials (SSLCOMMERZ_STORE_ID & SSLCOMMERZ_STORE_PASSWD) are not configured in server Secrets yet.',
      });
      return;
    }

    const sessionId = safeStr((req.body as Record<string, unknown>)?.sessionId, 128);
    if (!SAFE_ID_RE.test(sessionId)) {
      res.status(400).json({ ok: false, error: 'Invalid session ID.' });
      return;
    }

    const sessionDoc = await fetchDocAsUser('telehealthSessions', sessionId, user.idToken);
    if (!sessionDoc.ok || !sessionDoc.fields) {
      res.status(403).json({ ok: false, error: 'Booking session not found or access denied.' });
      return;
    }

    const fields = sessionDoc.fields;
    const patientUid = fsStr(fields, 'patientUid');
    if (patientUid !== user.uid) {
      res.status(403).json({ ok: false, error: 'Only the booking owner can initiate payment.' });
      return;
    }
    if (fsStr(fields, 'paymentStatus') === 'paid') {
      res.status(400).json({ ok: false, error: 'Session is already paid.' });
      return;
    }

    const fee = Math.max(10, Math.round(fsNum(fields, 'feeBdt')));
    const currency = fsStr(fields, 'currency') === 'USD' ? 'USD' : 'BDT';
    const patientName = fsStr(fields, 'patientName') || 'Parent';
    const patientEmail = fsStr(fields, 'patientEmail') || user.email || 'parent@peacetherapylab.com';
    const phone = fsStr(fields, 'phone') || '01700000000';
    const therapistName = fsStr(fields, 'therapistNameEn') || 'Therapy Specialist';
    const tranId = `PTL-${sessionId.slice(0, 12)}-${Date.now().toString(36).toUpperCase()}`;
    const appBase = getAppBaseUrl(req);

    const form = new URLSearchParams({
      store_id: ssl.storeId,
      store_passwd: ssl.storePasswd,
      total_amount: String(fee),
      currency,
      tran_id: tranId,
      success_url: `${appBase}/api/payments/sslcommerz/callback/success`,
      fail_url: `${appBase}/api/payments/sslcommerz/callback/fail`,
      cancel_url: `${appBase}/api/payments/sslcommerz/callback/cancel`,
      ipn_url: `${appBase}/api/payments/sslcommerz/callback/ipn`,
      shipping_method: 'NO',
      product_name: `Telehealth Therapy Session - ${therapistName}`.slice(0, 100),
      product_category: 'Healthcare Consultation',
      product_profile: 'non-physical-goods',
      cus_name: patientName.slice(0, 50),
      cus_email: patientEmail.slice(0, 50),
      cus_add1: 'Dhaka',
      cus_city: 'Dhaka',
      cus_country: 'Bangladesh',
      cus_phone: phone.slice(0, 20),
      value_a: sessionId,
      value_b: user.uid,
    });

    try {
      const gwRes = await fetch(`${ssl.baseHost}/gwprocess/v4/api.php`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: form.toString(),
        signal: AbortSignal.timeout(10000),
      });
      const gwJson = (await gwRes.json()) as {
        status?: string;
        GatewayPageURL?: string;
        failedreason?: string;
      };
      if (gwJson.status?.toUpperCase() === 'SUCCESS' && gwJson.GatewayPageURL && isAllowedGatewayUrl(gwJson.GatewayPageURL)) {
        res.json({
          ok: true,
          gatewayUrl: gwJson.GatewayPageURL,
          tranId,
          mode: ssl.isLive ? 'live' : 'sandbox',
        });
        return;
      }
      res.status(502).json({
        ok: false,
        error: gwJson.failedreason || 'SSLCommerz could not start payment session.',
      });
    } catch {
      res.status(502).json({ ok: false, error: 'Unable to reach SSLCommerz gateway.' });
    }
  });

  /* ---------- SSLCommerz Return / IPN Callbacks ---------- */
  app.post('/api/payments/sslcommerz/callback/:outcome', urlencodedParser, async (req: Request, res: Response) => {
    const outcome = String(req.params.outcome || 'fail').toLowerCase();
    const body = (req.body || {}) as Record<string, unknown>;
    const valId = safeStr(body.val_id, 120);
    const tranId = safeStr(body.tran_id, 80);
    const sessionId = safeStr(body.value_a, 128);
    const appBase = getAppBaseUrl(req);

    if (outcome === 'ipn') {
      if (valId) {
        const verified = await validateSslTransaction(valId).catch(() => null);
        res.status(verified?.ok ? 200 : 400).json({ ok: Boolean(verified?.ok) });
        return;
      }
      res.status(400).json({ ok: false });
      return;
    }

    if (outcome === 'success' && valId && SAFE_ID_RE.test(sessionId)) {
      try {
        const check = await validateSslTransaction(valId);
        if (check.ok) {
          const receipt = signPaymentReceipt({
            sessionId: check.sessionId || sessionId,
            tranId: check.tranId || tranId,
            valId,
            amount: check.amount,
            currency: check.currency,
            exp: Date.now() + 1000 * 60 * 60 * 24 * 7, // 7 days
          });
          const q = new URLSearchParams({
            payment: 'success',
            sessionId: check.sessionId || sessionId,
            tranId: check.tranId || tranId,
            valId,
            receipt,
          });
          res.redirect(303, `${appBase}/#/telehealth?${q.toString()}`);
          return;
        }
      } catch {
        // Fall through to failed redirect
      }
    }

    const q = new URLSearchParams({
      payment: outcome === 'cancel' ? 'cancel' : 'fail',
      ...(SAFE_ID_RE.test(sessionId) ? { sessionId } : {}),
      ...(tranId ? { tranId } : {}),
    });
    res.redirect(303, `${appBase}/#/telehealth?${q.toString()}`);
  });

  /* ---------- Verify Payment Receipt or val_id ---------- */
  app.post('/api/payments/sslcommerz/verify', async (req: Request, res: Response) => {
    const user = await verifyFirebaseBearer(req);
    if (!user) {
      res.status(401).json({ ok: false, error: 'Authentication required.' });
      return;
    }
    const body = (req.body || {}) as Record<string, unknown>;
    const sessionId = safeStr(body.sessionId, 128);
    const valId = safeStr(body.valId, 120);
    const receipt = safeStr(body.receipt, 1500);

    if (!SAFE_ID_RE.test(sessionId)) {
      res.status(400).json({ ok: false, error: 'Invalid session ID.' });
      return;
    }

    if (receipt) {
      const valid = verifyPaymentReceipt(receipt, sessionId);
      if (valid) {
        res.json({ ok: true, verified: true, tranId: valid.tranId, valId: valid.valId, amount: valid.amount, currency: valid.currency });
        return;
      }
    }

    if (valId) {
      const check = await validateSslTransaction(valId);
      if (check.ok && (!check.sessionId || check.sessionId === sessionId)) {
        const signed = signPaymentReceipt({
          sessionId,
          tranId: check.tranId,
          valId,
          amount: check.amount,
          currency: check.currency,
          exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
        });
        res.json({ ok: true, verified: true, receipt: signed, tranId: check.tranId, valId, amount: check.amount, currency: check.currency });
        return;
      }
    }

    res.status(400).json({ ok: false, verified: false, error: 'Payment could not be verified.' });
  });

  /* ---------- AI Clinical Transcript Analysis & Evidence-Based Draft (Therapist / Admin Only) ---------- */
  app.post('/api/telehealth/analyze', analyzeJsonParser, async (req: Request, res: Response) => {
    const ip = getIp(req);
    if (!checkLimit(`ai-analyze:${ip}`, 12, 60_000)) {
      res.status(429).json({ ok: false, error: 'Please wait a moment before generating another draft.' });
      return;
    }
    if (hasDangerousKeys(req.body)) {
      res.status(400).json({ ok: false, error: 'Invalid payload.' });
      return;
    }

    const user = await verifyFirebaseBearer(req);
    if (!user) {
      res.status(401).json({ ok: false, error: 'Authentication required.' });
      return;
    }

    if (!process.env.GEMINI_API_KEY?.trim()) {
      res.status(503).json({
        ok: false,
        error: 'AI service key is not configured yet in Settings → Secrets.',
      });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const sessionId = safeStr(body.sessionId, 128);
    const transcript = safeStr(body.transcript, 30000);
    const lang = body.lang === 'en' ? 'en' : 'bn';
    const childAge = safeStr(body.childAge, 40);
    const concernNotes = safeStr(body.concernNotes, 1000);
    const priorContext = safeStr(body.priorContext, 3000);

    if (!SAFE_ID_RE.test(sessionId)) {
      res.status(400).json({ ok: false, error: 'Invalid session ID.' });
      return;
    }
    if (transcript.length < 20) {
      res.status(400).json({
        ok: false,
        error: lang === 'bn'
          ? 'বিশ্লেষণের জন্য কমপক্ষে কয়েক লাইনের সেশন কথোপকথন বা নোট লিখুন।'
          : 'Please provide at least a short session transcript or clinical notes to analyze.',
      });
      return;
    }

    // RBAC Check: ONLY assigned therapist (UID or verified Gmail) or admin may run clinical AI analysis
    const sessionDoc = await fetchDocAsUser('telehealthSessions', sessionId, user.idToken);
    if (!sessionDoc.ok || !sessionDoc.fields) {
      res.status(403).json({ ok: false, error: 'Access denied to session.' });
      return;
    }
    const therapistUid = fsStr(sessionDoc.fields, 'therapistUid');
    const therapistEmail = fsStr(sessionDoc.fields, 'therapistEmail').toLowerCase();
    const therapistPhone = fsStr(sessionDoc.fields, 'therapistPhone');
    const isAdmin = await isCallerAdmin(user);
    const isTherapist =
      (therapistUid !== '' && user.uid === therapistUid) ||
      Boolean(user.emailVerified && therapistEmail && user.email.toLowerCase() === therapistEmail) ||
      Boolean(user.phoneNumber && therapistPhone && phonesMatch(user.phoneNumber, therapistPhone));
    if (!isAdmin && !isTherapist) {
      res.status(403).json({
        ok: false,
        error: 'Only the assigned therapist, doctor, or admin can generate AI clinical drafts.',
      });
      return;
    }

    const systemInstruction = [
      'You are an evidence-based pediatric speech, occupational, and developmental therapy clinical documentation assistant.',
      'You are drafting a preliminary recommendation strictly for review, editing, and sign-off by a licensed therapist.',
      'Use Google Search to ground interventions and typical improvement timeline ranges in reputable peer-reviewed sources (PubMed, Cochrane, ASHA, NICE, WHO, AAP).',
      'NEVER diagnose definitively, NEVER prescribe restricted pharmaceuticals, and NEVER promise a guaranteed cure date or exact recovery speed.',
      'Always express progress timelines honestly as evidence-based typical ranges (e.g., "Research suggests noticeable gains often emerge over 8–16 weeks with consistent daily parent-led practice, though individual trajectories vary").',
      lang === 'bn'
        ? 'Write ALL clinical text fields in clear, empathetic, accurate Bengali (keeping technical study names/URLs accurate).'
        : 'Write ALL clinical text fields in clear, empathetic, accurate English.',
      'Respond ONLY with a valid JSON object matching the requested schema (no markdown fences).',
    ].join(' ');

    const userPrompt = [
      `Child Age: ${childAge || fsStr(sessionDoc.fields, 'childAge') || 'Not specified'}`,
      `Initial Parent Concern: ${concernNotes || fsStr(sessionDoc.fields, 'concernNotes') || 'None'}`,
      priorContext ? `Previous Session SOAP Summary / Clinical History:\n${priorContext}` : '',
      `Session Transcript / Notes:\n${transcript}`,
      '',
      'Generate a structured evidence-informed therapy care plan draft citing real peer-reviewed clinical guidelines or studies via Google Search.',
    ]
      .filter(Boolean)
      .join('\n');

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction: systemInstruction,
        input: userPrompt,
        tools: [{ type: 'google_search' }],
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              clinicalImpression: { type: 'string' },
              expectedTimelineRange: { type: 'string' },
              recommendedInterventions: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    title: { type: 'string' },
                    frequency: { type: 'string' },
                    homeActivity: { type: 'string' },
                    evidenceNote: { type: 'string' },
                  },
                  required: ['title', 'frequency', 'homeActivity', 'evidenceNote'],
                },
              },
              milestoneCheckpoints: { type: 'array', items: { type: 'string' } },
              parentGuidance: { type: 'array', items: { type: 'string' } },
              redFlagsToEscalate: { type: 'array', items: { type: 'string' } },
              disclaimer: { type: 'string' },
            },
            required: [
              'clinicalImpression',
              'expectedTimelineRange',
              'recommendedInterventions',
              'milestoneCheckpoints',
              'parentGuidance',
              'redFlagsToEscalate',
              'disclaimer',
            ],
          },
        },
      });

      const rawText = (interaction.output_text || '').trim();
      if (!rawText) {
        res.status(502).json({ ok: false, error: 'AI returned an empty response.' });
        return;
      }

      const cleaned = rawText
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/```$/i, '')
        .trim();
      const plan = JSON.parse(cleaned) as Record<string, unknown>;

      // Extract real Google Search url_citation annotations
      const citationMap = new Map<string, { title: string; url: string; source?: string }>();
      for (const step of interaction.steps ?? []) {
        if (step.type === 'model_output') {
          for (const block of step.content ?? []) {
            if (block.type === 'text') {
              for (const ann of block.annotations ?? []) {
                if (ann.type === 'url_citation' && ann.url) {
                  const safeUrl = sanitizeCitationUrl(ann.url);
                  if (safeUrl && !citationMap.has(safeUrl)) {
                    let host = '';
                    try {
                      host = new URL(safeUrl).hostname.replace(/^www\./, '');
                    } catch {
                      host = '';
                    }
                    citationMap.set(safeUrl, {
                      title: safeStr(ann.title, 180) || host || 'Clinical Reference',
                      url: safeUrl,
                      source: host || undefined,
                    });
                  }
                }
              }
            }
          }
        }
      }

      res.json({
        ok: true,
        plan,
        citations: Array.from(citationMap.values()).slice(0, 12),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'AI analysis failed.';
      res.status(502).json({
        ok: false,
        error: msg.includes('API_KEY')
          ? 'Please check the Gemini API key in Settings → Secrets.'
          : 'Unable to generate clinical draft right now. Please try again.',
      });
    }
  });
}
