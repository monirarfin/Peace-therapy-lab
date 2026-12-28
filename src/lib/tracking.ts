import type {
  TrackingConfig,
  TrackingConsentState,
  TrackingEventName,
  TrackingUserMatchInput,
} from '../types';

declare global {
  interface Window {
    fbq?: ((...args: unknown[]) => void) & {
      callMethod?: (...args: unknown[]) => void;
      queue?: unknown[];
      loaded?: boolean;
      version?: string;
      push?: (...args: unknown[]) => void;
    };
    _fbq?: unknown;
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

export const PIXEL_ID_RE = /^[0-9]{10,20}$/;
export const GA4_ID_RE = /^G-[A-Z0-9]{4,16}$/;
export const GTM_ID_RE = /^GTM-[A-Z0-9]{4,12}$/;
export const DOMAIN_CODE_RE = /^[A-Za-z0-9_\-]{0,80}$/;
export const TEST_CODE_RE = /^[A-Za-z0-9_]{0,40}$/;

const TRACKING_CACHE_KEY = 'ptl_tracking_config_v1';
const CONSENT_STORAGE_KEY = 'ptl_tracking_consent';

export const DEFAULT_TRACKING_CONFIG: TrackingConfig = {
  pixelEnabled: false,
  pixelId: '',
  capiEnabled: true,
  advancedMatching: true,
  ga4Enabled: false,
  ga4MeasurementId: '',
  gtmEnabled: false,
  gtmContainerId: '',
  domainVerificationCode: '',
  serverGtmUrl: '',
  consentBannerEnabled: false,
  testModeEnabled: false,
  testEventCode: '',
  trackPageView: true,
  trackViewContent: true,
  trackContact: true,
  trackLead: true,
  trackChecklist: true,
  trackScrollDepth: true,
};

export function normalizeTrackingConfig(raw?: Partial<TrackingConfig> | null): TrackingConfig {
  const src = raw || {};
  const pixelId = typeof src.pixelId === 'string' ? src.pixelId.replace(/\s+/g, '') : '';
  const ga4MeasurementId =
    typeof src.ga4MeasurementId === 'string'
      ? src.ga4MeasurementId.trim().toUpperCase()
      : '';
  const gtmContainerId =
    typeof src.gtmContainerId === 'string'
      ? src.gtmContainerId.trim().toUpperCase()
      : '';
  const domainVerificationCode =
    typeof src.domainVerificationCode === 'string'
      ? src.domainVerificationCode.trim().slice(0, 80)
      : '';
  const serverGtmUrl =
    typeof src.serverGtmUrl === 'string' ? src.serverGtmUrl.trim().slice(0, 300) : '';
  const testEventCode =
    typeof src.testEventCode === 'string' ? src.testEventCode.trim().slice(0, 40) : '';

  return {
    pixelEnabled: Boolean(src.pixelEnabled),
    pixelId: PIXEL_ID_RE.test(pixelId) ? pixelId : '',
    capiEnabled: src.capiEnabled !== undefined ? Boolean(src.capiEnabled) : true,
    advancedMatching: src.advancedMatching !== undefined ? Boolean(src.advancedMatching) : true,
    ga4Enabled: Boolean(src.ga4Enabled),
    ga4MeasurementId: GA4_ID_RE.test(ga4MeasurementId) ? ga4MeasurementId : '',
    gtmEnabled: Boolean(src.gtmEnabled),
    gtmContainerId: GTM_ID_RE.test(gtmContainerId) ? gtmContainerId : '',
    domainVerificationCode: DOMAIN_CODE_RE.test(domainVerificationCode)
      ? domainVerificationCode
      : '',
    serverGtmUrl: serverGtmUrl.startsWith('https://') ? serverGtmUrl : '',
    consentBannerEnabled: Boolean(src.consentBannerEnabled),
    testModeEnabled: Boolean(src.testModeEnabled),
    testEventCode: TEST_CODE_RE.test(testEventCode) ? testEventCode : '',
    trackPageView: src.trackPageView !== undefined ? Boolean(src.trackPageView) : true,
    trackViewContent: src.trackViewContent !== undefined ? Boolean(src.trackViewContent) : true,
    trackContact: src.trackContact !== undefined ? Boolean(src.trackContact) : true,
    trackLead: src.trackLead !== undefined ? Boolean(src.trackLead) : true,
    trackChecklist: src.trackChecklist !== undefined ? Boolean(src.trackChecklist) : true,
    trackScrollDepth: src.trackScrollDepth !== undefined ? Boolean(src.trackScrollDepth) : true,
  };
}

export function validateTrackingConfigDraft(draft: TrackingConfig): {
  ok: boolean;
  errorBn?: string;
  errorEn?: string;
} {
  const pixelId = draft.pixelId.trim();
  if (pixelId && !PIXEL_ID_RE.test(pixelId)) {
    return {
      ok: false,
      errorBn: 'Meta Pixel ID সঠিক নয় (১০–২০ সংখ্যার শুধু ডিজিট দিন)।',
      errorEn: 'Invalid Meta Pixel ID (must be 10–20 digits).',
    };
  }
  const ga4 = draft.ga4MeasurementId.trim().toUpperCase();
  if (ga4 && !GA4_ID_RE.test(ga4)) {
    return {
      ok: false,
      errorBn: 'GA4 Measurement ID সঠিক নয় (উদাহরণ: G-XXXXXXXXXX)।',
      errorEn: 'Invalid GA4 Measurement ID (example: G-XXXXXXXXXX).',
    };
  }
  const gtm = draft.gtmContainerId.trim().toUpperCase();
  if (gtm && !GTM_ID_RE.test(gtm)) {
    return {
      ok: false,
      errorBn: 'GTM Container ID সঠিক নয় (উদাহরণ: GTM-XXXXXXX)।',
      errorEn: 'Invalid GTM Container ID (example: GTM-XXXXXXX).',
    };
  }
  const domCode = draft.domainVerificationCode.trim();
  if (domCode && !DOMAIN_CODE_RE.test(domCode)) {
    return {
      ok: false,
      errorBn: 'Domain Verification কোডে শুধু অক্ষর, সংখ্যা, - ও _ ব্যবহার করুন।',
      errorEn: 'Domain verification code may only contain letters, numbers, - and _.',
    };
  }
  const sgtm = draft.serverGtmUrl.trim();
  if (sgtm) {
    try {
      const parsed = new URL(sgtm);
      if (parsed.protocol !== 'https:') {
        return {
          ok: false,
          errorBn: 'Server-Side GTM URL অবশ্যই https:// দিয়ে শুরু হতে হবে।',
          errorEn: 'Server-Side GTM URL must start with https://.',
        };
      }
    } catch {
      return {
        ok: false,
        errorBn: 'Server-Side GTM URL সঠিক নয়।',
        errorEn: 'Invalid Server-Side GTM URL.',
      };
    }
  }
  const testCode = draft.testEventCode.trim();
  if (testCode && !TEST_CODE_RE.test(testCode)) {
    return {
      ok: false,
      errorBn: 'Test Event Code-এ শুধু ইংরেজি অক্ষর, সংখ্যা ও _ ব্যবহার করুন।',
      errorEn: 'Test Event Code may only contain alphanumeric characters and _.',
    };
  }
  return { ok: true };
}

export function readCachedTrackingConfig(): TrackingConfig | null {
  try {
    const raw = window.localStorage.getItem(TRACKING_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<TrackingConfig>;
    return normalizeTrackingConfig(parsed);
  } catch {
    return null;
  }
}

export function writeCachedTrackingConfig(config: TrackingConfig): void {
  try {
    window.localStorage.setItem(TRACKING_CACHE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage errors
  }
}

export function readConsentState(): TrackingConsentState {
  try {
    const saved = window.localStorage.getItem(CONSENT_STORAGE_KEY);
    if (saved === 'granted' || saved === 'denied') return saved;
  } catch {
    // Ignore storage errors
  }
  return 'unset';
}

export function writeConsentState(state: 'granted' | 'denied'): void {
  try {
    window.localStorage.setItem(CONSENT_STORAGE_KEY, state);
  } catch {
    // Ignore storage errors
  }
}

function getCookie(name: string): string {
  if (typeof document === 'undefined') return '';
  const pairs = document.cookie ? document.cookie.split('; ') : [];
  for (const pair of pairs) {
    const idx = pair.indexOf('=');
    if (idx === -1) continue;
    const k = pair.slice(0, idx);
    if (k === name) return decodeURIComponent(pair.slice(idx + 1));
  }
  return '';
}

function setCookie(name: string, value: string, maxAgeDays: number): void {
  if (typeof document === 'undefined') return;
  const maxAge = maxAgeDays * 86400;
  const secureFlag = window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=${maxAge}; SameSite=Lax${secureFlag}`;
}

export function captureMetaCookies(): { fbp: string; fbc: string } {
  if (typeof window === 'undefined') return { fbp: '', fbc: '' };
  let fbp = getCookie('_fbp');
  if (!fbp) {
    const rand = Math.floor(1000000000 + Math.random() * 8999999999);
    fbp = `fb.1.${Date.now()}.${rand}`;
    setCookie('_fbp', fbp, 90);
  }

  let fbc = getCookie('_fbc');
  try {
    const params = new URLSearchParams(window.location.search);
    const fbclid = params.get('fbclid');
    if (fbclid && /^[a-zA-Z0-9_\-.]{8,200}$/.test(fbclid)) {
      fbc = `fb.1.${Date.now()}.${fbclid}`;
      setCookie('_fbc', fbc, 90);
    }
  } catch {
    // Ignore URL parsing issues
  }
  return { fbp, fbc };
}

export function createEventId(prefix = 'ptl'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function normalizePhoneForMatch(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits || digits.length < 7 || digits.length > 15) return '';
  if (digits.startsWith('01') && digits.length === 11) return `880${digits.slice(1)}`;
  if (digits.startsWith('8801') && digits.length === 13) return digits;
  return digits;
}

export async function sha256HexClient(value: string): Promise<string> {
  const cleaned = value.trim().toLowerCase();
  if (!cleaned) return '';
  if (typeof crypto === 'undefined' || !crypto.subtle) return '';
  try {
    const buf = new TextEncoder().encode(cleaned);
    const digest = await crypto.subtle.digest('SHA-256', buf);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  } catch {
    return '';
  }
}

export async function hashUserMatchData(
  input?: TrackingUserMatchInput,
): Promise<Record<string, string>> {
  if (!input) return {};
  const out: Record<string, string> = {};

  if (input.phone) {
    const norm = normalizePhoneForMatch(input.phone);
    if (norm) {
      const hashed = await sha256HexClient(norm);
      if (hashed) out.ph = hashed;
    }
  }
  if (input.email && input.email.includes('@')) {
    const hashed = await sha256HexClient(input.email);
    if (hashed) out.em = hashed;
  }
  if (input.fullName) {
    const parts = input.fullName.trim().split(/\s+/).filter(Boolean);
    if (parts[0]) {
      const fn = await sha256HexClient(parts[0]);
      if (fn) out.fn = fn;
    }
    if (parts.length > 1) {
      const ln = await sha256HexClient(parts[parts.length - 1]);
      if (ln) out.ln = ln;
    }
  }
  return out;
}

let initializedPixelId = '';
let initializedGa4Id = '';
let initializedGtmId = '';

export function applyDomainVerificationMeta(code: string): void {
  if (typeof document === 'undefined') return;
  const existing = document.querySelector('meta[name="facebook-domain-verification"]');
  const safeCode = code.trim();
  if (!safeCode || !DOMAIN_CODE_RE.test(safeCode)) {
    if (existing) existing.remove();
    return;
  }
  if (existing) {
    existing.setAttribute('content', safeCode);
    return;
  }
  const meta = document.createElement('meta');
  meta.name = 'facebook-domain-verification';
  meta.content = safeCode;
  document.head.appendChild(meta);
}

export function initMetaPixel(pixelId: string, advancedMatching: boolean): void {
  if (typeof window === 'undefined' || !PIXEL_ID_RE.test(pixelId)) return;
  if (!window.fbq) {
    const fbqStub: NonNullable<Window['fbq']> = function (...args: unknown[]) {
      if (fbqStub.callMethod) {
        fbqStub.callMethod(...args);
      } else {
        fbqStub.queue?.push(args);
      }
    };
    fbqStub.queue = [];
    fbqStub.loaded = true;
    fbqStub.version = '2.0';
    fbqStub.push = (...args: unknown[]) => fbqStub(...args);
    window.fbq = fbqStub;
    window._fbq = fbqStub;

    const script = document.createElement('script');
    script.async = true;
    script.src = 'https://connect.facebook.net/en_US/fbevents.js';
    script.dataset.ptlScript = 'meta-pixel';
    document.head.appendChild(script);
  }

  if (initializedPixelId !== pixelId) {
    initializedPixelId = pixelId;
    window.fbq?.('init', pixelId, advancedMatching ? {} : undefined);
  }
}

export function initGA4(measurementId: string): void {
  if (typeof window === 'undefined' || !GA4_ID_RE.test(measurementId)) return;
  if (initializedGa4Id === measurementId) return;
  initializedGa4Id = measurementId;

  window.dataLayer = window.dataLayer || [];
  if (!window.gtag) {
    window.gtag = function (...args: unknown[]) {
      window.dataLayer?.push(args);
    };
    window.gtag('js', new Date());
  }

  if (!document.querySelector(`script[data-ptl-ga4="${measurementId}"]`)) {
    const script = document.createElement('script');
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`;
    script.dataset.ptlGa4 = measurementId;
    document.head.appendChild(script);
  }

  window.gtag('config', measurementId, { send_page_view: false });
}

export function initGTM(containerId: string): void {
  if (typeof window === 'undefined' || !GTM_ID_RE.test(containerId)) return;
  if (initializedGtmId === containerId) return;
  initializedGtmId = containerId;

  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });

  if (!document.querySelector(`script[data-ptl-gtm="${containerId}"]`)) {
    const script = document.createElement('script');
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(containerId)}`;
    script.dataset.ptlGtm = containerId;
    document.head.appendChild(script);
  }
}

function mapEventToGa4Name(eventName: TrackingEventName): string {
  switch (eventName) {
    case 'PageView':
      return 'page_view';
    case 'ViewContent':
      return 'view_item';
    case 'Contact':
      return 'contact';
    case 'Lead':
      return 'generate_lead';
    case 'CompleteRegistration':
      return 'sign_up';
    case 'ScrollDepth':
      return 'scroll';
  }
}

export function isEventEnabled(config: TrackingConfig, eventName: TrackingEventName): boolean {
  switch (eventName) {
    case 'PageView':
      return config.trackPageView;
    case 'ViewContent':
      return config.trackViewContent;
    case 'Contact':
      return config.trackContact;
    case 'Lead':
      return config.trackLead;
    case 'CompleteRegistration':
      return config.trackChecklist;
    case 'ScrollDepth':
      return config.trackScrollDepth;
  }
}

export async function dispatchTrackedEvent(args: {
  config: TrackingConfig;
  eventName: TrackingEventName;
  customData?: Record<string, string | number>;
  userMatch?: TrackingUserMatchInput;
}): Promise<{
  eventId: string;
  browserSent: boolean;
  ga4Sent: boolean;
  serverSent: boolean;
  serverNote?: string;
}> {
  const { config, eventName, customData, userMatch } = args;
  const eventId = createEventId('ptl');
  const { fbp, fbc } = captureMetaCookies();

  let browserSent = false;
  let ga4Sent = false;
  let serverSent = false;
  let serverNote: string | undefined;

  // Browser Meta Pixel (shared eventID for deduplication with CAPI)
  if (config.pixelEnabled && PIXEL_ID_RE.test(config.pixelId) && typeof window.fbq === 'function') {
    try {
      const method = eventName === 'ScrollDepth' ? 'trackCustom' : 'track';
      window.fbq(method, eventName, customData || {}, { eventID: eventId });
      browserSent = true;
    } catch {
      // Ignore pixel runtime failures (e.g. ad blocker)
    }
  }

  // GA4 & GTM dataLayer
  if (config.ga4Enabled && GA4_ID_RE.test(config.ga4MeasurementId) && typeof window.gtag === 'function') {
    try {
      window.gtag('event', mapEventToGa4Name(eventName), {
        ...(customData || {}),
        event_id: eventId,
        page_location: window.location.href,
      });
      ga4Sent = true;
    } catch {
      // Ignore GA4 failures
    }
  }

  if (config.gtmEnabled && GTM_ID_RE.test(config.gtmContainerId) && Array.isArray(window.dataLayer)) {
    window.dataLayer.push({
      event: eventName,
      event_id: eventId,
      ...(customData || {}),
    });
  }

  // Server-Side Conversions API (CAPI) + optional sGTM
  if (config.capiEnabled && (config.pixelId || config.serverGtmUrl)) {
    try {
      const hashedUserData = config.advancedMatching
        ? await hashUserMatchData(userMatch)
        : {};
      const res = await fetch('/api/tracking/capi', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        keepalive: true,
        body: JSON.stringify({
          eventName,
          eventId,
          pixelId: config.pixelId,
          eventSourceUrl: window.location.href,
          fbp,
          fbc,
          testEventCode: config.testModeEnabled ? config.testEventCode : '',
          serverGtmUrl: config.serverGtmUrl,
          customData: customData || {},
          userData: {
            ...hashedUserData,
            fbp,
            fbc,
          },
        }),
      });
      if (res.ok) {
        const json = (await res.json().catch(() => ({}))) as {
          sentToMeta?: boolean;
          sentToServerGtm?: boolean;
          skippedReason?: string;
        };
        serverSent = Boolean(json.sentToMeta || json.sentToServerGtm);
        serverNote = json.skippedReason;
      } else {
        serverNote = `http_${res.status}`;
      }
    } catch {
      serverNote = 'network_error';
    }
  }

  return { eventId, browserSent, ga4Sent, serverSent, serverNote };
}
