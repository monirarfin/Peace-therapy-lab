import type {
  ClinicalActionPlan,
  ResearchCitation,
  TelehealthConfig,
  TelehealthHealthStatus,
  TherapistProfile,
} from '../types';

export const DEFAULT_TELEHEALTH_CONFIG: TelehealthConfig = {
  agoraEnabled: false,
  agoraAppId: '',
  sslcommerzEnabled: true,
  sslcommerzMode: 'sandbox',
  currency: 'BDT',
  aiAssistantEnabled: true,
  videoTestMode: false,
  defaultDurationMin: 40,
  platformFeePercent: 15,
  instructionsBn:
    'সেশনের ৫ মিনিট আগে শান্ত ও ভালো আলোযুক্ত জায়গায় বসুন এবং ক্যামেরা ও মাইক্রোফোন অনুমতি চালু রাখুন।',
  instructionsEn:
    'Join from a quiet, well-lit space 5 minutes early and allow camera and microphone permissions.',
};

export const DEFAULT_TELEHEALTH_HEALTH: TelehealthHealthStatus = {
  agoraCertificateConfigured: false,
  sslcommerzConfigured: false,
  sslcommerzIsLive: false,
  aiConfigured: false,
  checked: false,
};

export const AGORA_APP_ID_RE = /^[a-fA-F0-9]{32}$/;

export function isValidAgoraAppId(id: string): boolean {
  const trimmed = id.trim();
  return !trimmed || AGORA_APP_ID_RE.test(trimmed);
}

export function createEmptyTherapist(order = 0): TherapistProfile {
  return {
    id: `ther-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    therapistUid: '',
    email: '',
    phone: '',
    clinicianType: 'therapist',
    regNo: '',
    nameBn: '',
    nameEn: '',
    specialtyBn: 'স্পিচ অ্যান্ড ল্যাংগুয়েজ থেরাপিস্ট',
    specialtyEn: 'Speech & Language Therapist',
    credentialsBn: '',
    credentialsEn: '',
    bioBn: '',
    bioEn: '',
    photoUrl: '',
    feeBdt: 1500,
    durationMin: 40,
    experienceYears: 5,
    availabilityBn: 'শনি–বৃহস্পতি, বিকাল ৪টা–রাত ৯টা',
    availabilityEn: 'Sat–Thu, 4:00 PM–9:00 PM',
    active: true,
    order,
  };
}

export function isTelehealthHash(hash: string): boolean {
  const clean = (hash || '').trim();
  return clean === '#/telehealth' || clean.startsWith('#/telehealth?');
}

export function parseTelehealthQueryFromHash(hash: string): URLSearchParams {
  const idx = (hash || '').indexOf('?');
  if (idx === -1) return new URLSearchParams();
  return new URLSearchParams(hash.slice(idx + 1));
}

export function parseActionPlan(json?: string): ClinicalActionPlan | null {
  if (!json) return null;
  try {
    const raw = JSON.parse(json) as Partial<ClinicalActionPlan>;
    if (!raw || typeof raw !== 'object') return null;
    return {
      clinicalImpression: typeof raw.clinicalImpression === 'string' ? raw.clinicalImpression : '',
      expectedTimelineRange:
        typeof raw.expectedTimelineRange === 'string' ? raw.expectedTimelineRange : '',
      recommendedInterventions: Array.isArray(raw.recommendedInterventions)
        ? raw.recommendedInterventions
        : [],
      milestoneCheckpoints: Array.isArray(raw.milestoneCheckpoints)
        ? raw.milestoneCheckpoints
        : [],
      parentGuidance: Array.isArray(raw.parentGuidance) ? raw.parentGuidance : [],
      redFlagsToEscalate: Array.isArray(raw.redFlagsToEscalate) ? raw.redFlagsToEscalate : [],
      disclaimer: typeof raw.disclaimer === 'string' ? raw.disclaimer : '',
    };
  } catch {
    return null;
  }
}

export function parseCitations(json?: string): ResearchCitation[] {
  if (!json) return [];
  try {
    const arr = JSON.parse(json);
    if (!Array.isArray(arr)) return [];
    return arr.filter(
      (c): c is ResearchCitation =>
        Boolean(c && typeof c.url === 'string' && /^https?:\/\//i.test(c.url)),
    );
  } catch {
    return [];
  }
}

export function isSafeHttpsUrl(raw: string): boolean {
  const s = (raw || '').trim();
  if (!s) return false;
  try {
    const u = new URL(s);
    return u.protocol === 'https:';
  } catch {
    return false;
  }
}

export function getYouTubeEmbedUrl(raw: string): string | null {
  const s = (raw || '').trim();
  if (!s) return null;
  try {
    const u = new URL(s);
    if (u.hostname.includes('youtu.be')) {
      const id = u.pathname.replace('/', '').slice(0, 11);
      return /^[a-zA-Z0-9_\-]{11}$/.test(id)
        ? `https://www.youtube-nocookie.com/embed/${id}?rel=0`
        : null;
    }
    if (u.hostname.includes('youtube.com')) {
      const v = u.searchParams.get('v') || '';
      if (/^[a-zA-Z0-9_\-]{11}$/.test(v)) {
        return `https://www.youtube-nocookie.com/embed/${v}?rel=0`;
      }
      const m = u.pathname.match(/\/embed\/([a-zA-Z0-9_\-]{11})/);
      if (m) return `https://www.youtube-nocookie.com/embed/${m[1]}?rel=0`;
    }
  } catch {
    return null;
  }
  return null;
}

export function safeCsvCell(raw: string | number): string {
  const str = String(raw ?? '');
  const guarded = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${guarded.replace(/"/g, '""')}"`;
}

export function isSafeAvatarUrl(raw: string): boolean {
  const s = (raw || '').trim();
  if (!s || s.length > 100000) return false;
  if (/^data:image\/(webp|jpeg|jpg|png);base64,[A-Za-z0-9+/=]+$/i.test(s)) return true;
  return isSafeHttpsUrl(s);
}

export async function compressProfileImage(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('INVALID_TYPE');
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error('FILE_TOO_LARGE');
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('READ_FAILED'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('IMAGE_LOAD_FAILED'));
    el.src = dataUrl;
  });

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('CANVAS_UNAVAILABLE');

  const side = Math.min(img.width, img.height);
  const sx = (img.width - side) / 2;
  const sy = (img.height - side) / 2;
  ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);

  let out = canvas.toDataURL('image/webp', 0.82);
  if (out.length > 90000) out = canvas.toDataURL('image/webp', 0.65);
  if (out.length > 90000) out = canvas.toDataURL('image/jpeg', 0.68);
  if (out.length > 98000) throw new Error('TOO_LARGE_AFTER_COMPRESS');
  return out;
}
