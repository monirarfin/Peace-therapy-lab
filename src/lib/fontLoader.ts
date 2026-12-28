import type { FontFileFormat, FontPreset, UploadedFontMeta } from '../types';

export const DEFAULT_BN_DISPLAY_FONT = 'baloo-da-2';
export const DEFAULT_BN_BODY_FONT = 'mina';
export const MAX_FONT_FILE_BYTES = 2_000_000; // 2 MB raw font file
export const FONT_CHUNK_CHAR_LIMIT = 400_000; // Safe below 450k Firestore rule limit

const TYPOGRAPHY_CACHE_KEY = 'ptl_typography_cache';

export const BENGALI_FONT_PRESETS: FontPreset[] = [
  {
    key: 'baloo-da-2',
    label: 'Baloo Da 2',
    family: 'Baloo Da 2',
    googleParam: 'Baloo+Da+2:wght@500;600;700',
    descBn: 'গোলগাল, কিউট ও লোগোর সাথে মানানসই',
    descEn: 'Rounded, playful, and logo-matched',
    recommendedFor: 'display',
  },
  {
    key: 'mina',
    label: 'Mina',
    family: 'Mina',
    googleParam: 'Mina:wght@400;700',
    descBn: 'নরম, শান্ত ও দীর্ঘ লেখায় সহজপাঠ্য',
    descEn: 'Soft, calm, and easy to read',
    recommendedFor: 'body',
  },
  {
    key: 'hind-siliguri',
    label: 'Hind Siliguri',
    family: 'Hind Siliguri',
    googleParam: 'Hind+Siliguri:wght@400;500;600;700',
    descBn: 'আধুনিক, পরিষ্কার ও প্রফেশনাল বাংলা',
    descEn: 'Clean, modern, crisp Bengali UI font',
    recommendedFor: 'both',
  },
  {
    key: 'anek-bangla',
    label: 'Anek Bangla',
    family: 'Anek Bangla',
    googleParam: 'Anek+Bangla:wght@400;500;600;700',
    descBn: 'স্মার্ট, জ্যামিতিক ও স্পষ্ট অক্ষর',
    descEn: 'Geometric, versatile, crisp shapes',
    recommendedFor: 'both',
  },
  {
    key: 'noto-sans-bengali',
    label: 'Noto Sans Bengali',
    family: 'Noto Sans Bengali',
    googleParam: 'Noto+Sans+Bengali:wght@400;500;600;700',
    descBn: 'ক্লাসিক ও সব ডিভাইসে পরিষ্কার',
    descEn: 'Classic balanced reading legibility',
    recommendedFor: 'body',
  },
  {
    key: 'noto-serif-bengali',
    label: 'Noto Serif Bengali',
    family: 'Noto Serif Bengali',
    googleParam: 'Noto+Serif+Bengali:wght@400;600;700',
    descBn: 'মার্জিত, আভিজাত্যপূর্ণ সেরিফ ধাঁচ',
    descEn: 'Warm, editorial Bengali serif',
    recommendedFor: 'display',
  },
  {
    key: 'tiro-bangla',
    label: 'Tiro Bangla',
    family: 'Tiro Bangla',
    googleParam: 'Tiro+Bangla:ital@0;1',
    descBn: 'ঐতিহ্যবাহী ও কোমল সাহিত্যিক ফন্ট',
    descEn: 'Gentle traditional literary serif',
    recommendedFor: 'body',
  },
  {
    key: 'galada',
    label: 'Galada',
    family: 'Galada',
    googleParam: 'Galada',
    descBn: 'চঞ্চল ও হাতের লেখার মতো শৈল্পিক',
    descEn: 'Playful expressive display script',
    recommendedFor: 'display',
  },
];

const PRESET_MAP = new Map<string, FontPreset>(
  BENGALI_FONT_PRESETS.map((p) => [p.key, p]),
);

const loadedGoogleLinks = new Set<string>();
const registeredCustomFamilies = new Set<string>();

export function getPresetByKey(key?: string): FontPreset | undefined {
  if (!key) return undefined;
  return PRESET_MAP.get(key);
}

export function isCustomFontKey(key?: string): boolean {
  return Boolean(key && key.startsWith('custom:'));
}

export function extractCustomFontId(key?: string): string | null {
  if (!key || !key.startsWith('custom:')) return null;
  const id = key.slice('custom:'.length).trim();
  return /^[a-zA-Z0-9_\-]+$/.test(id) ? id : null;
}

export function getCustomFontFamilyName(fontId: string): string {
  const safeId = fontId.replace(/[^a-zA-Z0-9_\-]/g, '');
  return `PTLCustom_${safeId}`;
}

export function isCustomFontRegistered(fontId: string): boolean {
  return registeredCustomFamilies.has(fontId);
}

/**
 * Dynamically loads a single allowlisted Google Font stylesheet only when needed.
 */
export function loadGoogleFontPreset(key: string): void {
  if (typeof document === 'undefined') return;
  const preset = PRESET_MAP.get(key);
  if (!preset || loadedGoogleLinks.has(preset.key)) return;
  // Baloo Da 2 & Mina are already loaded in index.html
  if (preset.key === 'baloo-da-2' || preset.key === 'mina') {
    loadedGoogleLinks.add(preset.key);
    return;
  }
  const existing = document.querySelector(`link[data-ptl-font="${preset.key}"]`);
  if (existing) {
    loadedGoogleLinks.add(preset.key);
    return;
  }
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = `https://fonts.googleapis.com/css2?family=${preset.googleParam}&display=swap`;
  link.setAttribute('data-ptl-font', preset.key);
  document.head.appendChild(link);
  loadedGoogleLinks.add(preset.key);
}

/**
 * Loads all curated Bengali presets for live preview inside the Admin Font Manager tab.
 */
export function loadAllPresetFontsForPreview(): void {
  BENGALI_FONT_PRESETS.forEach((p) => loadGoogleFontPreset(p.key));
}

function base64ToUint8Array(base64: string): Uint8Array {
  const binary = window.atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Safely registers an uploaded custom font using the native FontFace API (zero raw CSS/HTML injection).
 */
export async function registerCustomFontFromChunks(
  fontId: string,
  chunks: string[],
): Promise<boolean> {
  if (typeof window === 'undefined' || typeof FontFace === 'undefined') return false;
  if (registeredCustomFamilies.has(fontId)) return true;
  try {
    const combined = chunks.join('');
    const bytes = base64ToUint8Array(combined);
    const buffer = new ArrayBuffer(bytes.byteLength);
    new Uint8Array(buffer).set(bytes);
    const familyName = getCustomFontFamilyName(fontId);
    const face = new FontFace(familyName, buffer, {
      display: 'swap',
    });
    const loaded = await face.load();
    document.fonts.add(loaded);
    registeredCustomFamilies.add(fontId);
    return true;
  } catch (err) {
    console.error(`Failed to register custom font ${fontId}:`, err);
    return false;
  }
}

export function resolveFontLabel(
  key: string | undefined,
  uploadedFonts: UploadedFontMeta[],
): string {
  if (!key) return 'Baloo Da 2';
  const preset = PRESET_MAP.get(key);
  if (preset) return preset.label;
  const customId = extractCustomFontId(key);
  if (customId) {
    const found = uploadedFonts.find((f) => f.id === customId);
    return found ? found.name : 'Custom Font';
  }
  return 'Baloo Da 2';
}

/**
 * Resolves a font key into a safe CSS font-family stack.
 */
function buildStack(key: string | undefined, fallbackKey: string): string {
  const preset = getPresetByKey(key);
  if (preset) {
    loadGoogleFontPreset(preset.key);
    return `"${preset.family}", "Mina", "Montserrat", system-ui, sans-serif`;
  }
  const customId = extractCustomFontId(key);
  if (customId && registeredCustomFamilies.has(customId)) {
    const fam = getCustomFontFamilyName(customId);
    return `"${fam}", "Mina", "Montserrat", system-ui, sans-serif`;
  }
  const fallbackPreset = getPresetByKey(fallbackKey) ?? BENGALI_FONT_PRESETS[0];
  return `"${fallbackPreset.family}", "Mina", "Montserrat", system-ui, sans-serif`;
}

/**
 * Applies active typography CSS custom properties on :root while keeping --font-brand (Fredoka) intact.
 */
export function applyTypographyVars(options: {
  bnDisplayFont?: string;
  bnBodyFont?: string;
  applyCustomToEnglish?: boolean;
}): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const displayKey = options.bnDisplayFont || DEFAULT_BN_DISPLAY_FONT;
  const bodyKey = options.bnBodyFont || DEFAULT_BN_BODY_FONT;

  const displayStack = buildStack(displayKey, DEFAULT_BN_DISPLAY_FONT);
  const bodyStack = buildStack(bodyKey, DEFAULT_BN_BODY_FONT);

  root.style.setProperty('--font-bn-display', displayStack);
  root.style.setProperty('--font-bn', bodyStack);

  if (options.applyCustomToEnglish) {
    root.style.setProperty('--font-en', bodyStack);
  } else {
    root.style.setProperty('--font-en', '"Montserrat", system-ui, -apple-system, sans-serif');
  }

  try {
    window.localStorage.setItem(
      TYPOGRAPHY_CACHE_KEY,
      JSON.stringify({
        bnDisplayFont: displayKey,
        bnBodyFont: bodyKey,
        applyCustomToEnglish: Boolean(options.applyCustomToEnglish),
      }),
    );
  } catch {
    // Ignore storage issues
  }
}

export function readCachedTypography(): {
  bnDisplayFont: string;
  bnBodyFont: string;
  applyCustomToEnglish: boolean;
} | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(TYPOGRAPHY_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<{
      bnDisplayFont: string;
      bnBodyFont: string;
      applyCustomToEnglish: boolean;
    }>;
    return {
      bnDisplayFont:
        typeof parsed.bnDisplayFont === 'string' && parsed.bnDisplayFont.length <= 120
          ? parsed.bnDisplayFont
          : DEFAULT_BN_DISPLAY_FONT,
      bnBodyFont:
        typeof parsed.bnBodyFont === 'string' && parsed.bnBodyFont.length <= 120
          ? parsed.bnBodyFont
          : DEFAULT_BN_BODY_FONT,
      applyCustomToEnglish: Boolean(parsed.applyCustomToEnglish),
    };
  } catch {
    return null;
  }
}

function uint8ArrayToBase64(bytes: Uint8Array): string {
  const step = 0x8000;
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += step) {
    const slice = bytes.subarray(i, i + step);
    parts.push(String.fromCharCode(...slice));
  }
  return window.btoa(parts.join(''));
}

export async function parseAndChunkFontFile(file: File): Promise<
  | {
      ok: true;
      format: FontFileFormat;
      mimeType: string;
      byteSize: number;
      chunks: string[];
    }
  | {
      ok: false;
      errorBn: string;
      errorEn: string;
    }
> {
  const extMatch = file.name.toLowerCase().match(/\.(woff2|ttf|otf)$/);
  if (!extMatch) {
    return {
      ok: false,
      errorBn: 'শুধুমাত্র .woff2, .ttf অথবা .otf ফন্ট ফাইল আপলোড করা যাবে।',
      errorEn: 'Only .woff2, .ttf, or .otf font files are supported.',
    };
  }
  if (file.size < 100) {
    return {
      ok: false,
      errorBn: 'ফন্ট ফাইলটি সঠিক নয় বা খালি।',
      errorEn: 'The font file appears empty or invalid.',
    };
  }
  if (file.size > MAX_FONT_FILE_BYTES) {
    return {
      ok: false,
      errorBn: 'ফন্ট ফাইলটি সর্বোচ্চ ২ MB হতে পারবে (ভালো গতির জন্য .woff2 ব্যবহার করুন)।',
      errorEn: 'Font file must be 2 MB or smaller (.woff2 is recommended for fast loading).',
    };
  }

  const format = extMatch[1] as FontFileFormat;
  const mimeType =
    format === 'woff2'
      ? 'font/woff2'
      : format === 'otf'
        ? 'font/otf'
        : 'font/ttf';

  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const fullBase64 = uint8ArrayToBase64(bytes);

  const chunks: string[] = [];
  for (let i = 0; i < fullBase64.length; i += FONT_CHUNK_CHAR_LIMIT) {
    chunks.push(fullBase64.slice(i, i + FONT_CHUNK_CHAR_LIMIT));
  }

  if (chunks.length > 8) {
    return {
      ok: false,
      errorBn: 'ফাইলটি অনেক বড় হয়ে গেছে। অনুগ্রহ করে ছোট সাইজের .woff2 ফাইল ব্যবহার করুন।',
      errorEn: 'Font exceeds storage chunk limit. Please upload a compact .woff2 file.',
    };
  }

  return {
    ok: true,
    format,
    mimeType,
    byteSize: file.size,
    chunks,
  };
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
