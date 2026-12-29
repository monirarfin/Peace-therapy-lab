import type {
  HeroDeviceKey,
  HeroDeviceSlot,
  HeroMediaConfig,
  HeroObjectFit,
  HeroObjectPosition,
} from '../types';

export const YOUTUBE_EMBED_ORIGIN = 'https://www.youtube-nocookie.com';
export const HERO_ASSET_CHUNK_CHAR_LIMIT = 400_000;
export const HERO_ASSET_MAX_CHUNKS = 5;
const HERO_MEDIA_CACHE_KEY = 'ptl_hero_media_cache';
const YT_ID_REGEX = /^[a-zA-Z0-9_\-]{11}$/;
const ASSET_ID_REGEX = /^[a-zA-Z0-9_\-]+$/;

export const HERO_DEVICE_SPECS: Record<
  HeroDeviceKey,
  {
    labelBn: string;
    labelEn: string;
    rangeBn: string;
    rangeEn: string;
    recPx: string;
    minH: number;
    maxH: number;
    defaultH: number;
    maxUploadWidth: number;
    previewWidthPx: number;
  }
> = {
  desktop: {
    labelBn: 'ডেস্কটপ / ল্যাপটপ',
    labelEn: 'Desktop',
    rangeBn: '≥ ১০২৪px',
    rangeEn: '≥ 1024px',
    recPx: '1280 × 720 px',
    minH: 280,
    maxH: 760,
    defaultH: 465,
    maxUploadWidth: 1400,
    previewWidthPx: 620,
  },
  tablet: {
    labelBn: 'ট্যাবলেট',
    labelEn: 'Tablet',
    rangeBn: '৬৪০ – ১০২৩px',
    rangeEn: '640 – 1023px',
    recPx: '960 × 640 px',
    minH: 240,
    maxH: 680,
    defaultH: 400,
    maxUploadWidth: 1024,
    previewWidthPx: 440,
  },
  mobile: {
    labelBn: 'মোবাইল',
    labelEn: 'Mobile',
    rangeBn: '< ৬৪০px',
    rangeEn: '< 640px',
    recPx: '720 × 840 px',
    minH: 200,
    maxH: 560,
    defaultH: 320,
    maxUploadWidth: 760,
    previewWidthPx: 290,
  },
};

export const DEFAULT_HERO_MEDIA_CONFIG: Omit<HeroMediaConfig, 'updatedAt' | 'updatedBy'> = {
  mode: 'images',
  youtubeVideoId: '',
  youtubeAutoplay: true,
  youtubeLoop: true,
  youtubeOverscan: 1.18,
  showCaptionOverlay: true,
  captionTitleBn: 'শান্ত ও আলোঝলমলে থেরাপি পরিবেশ',
  captionTitleEn: 'A Sunlit Sanctuary for Growth',
  captionSubtitleBn: 'খেলাধুলা, ধৈর্য ও ভালোবাসার মাধ্যমে শিশুর স্বাভাবিক যোগাযোগ বিকাশ।',
  captionSubtitleEn: 'Gentle, play-led speech and developmental sessions designed for comfort.',
  desktop: {
    imageSource: '',
    heightPx: HERO_DEVICE_SPECS.desktop.defaultH,
    objectFit: 'cover',
    objectPosition: 'center',
  },
  tablet: {
    imageSource: '',
    heightPx: HERO_DEVICE_SPECS.tablet.defaultH,
    objectFit: 'cover',
    objectPosition: 'center',
  },
  mobile: {
    imageSource: '',
    heightPx: HERO_DEVICE_SPECS.mobile.defaultH,
    objectFit: 'cover',
    objectPosition: 'center',
  },
};

export function extractYouTubeVideoId(raw: string): string {
  const input = raw.trim();
  if (!input) return '';
  if (YT_ID_REGEX.test(input)) return input;

  try {
    const normalized = input.startsWith('http://') || input.startsWith('https://')
      ? input
      : `https://${input}`;
    const url = new URL(normalized);
    const host = url.hostname.replace(/^www\.|^m\./i, '').toLowerCase();

    if (host === 'youtu.be') {
      const candidate = url.pathname.split('/').filter(Boolean)[0] || '';
      return YT_ID_REGEX.test(candidate) ? candidate : '';
    }

    if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
      const vParam = url.searchParams.get('v');
      if (vParam && YT_ID_REGEX.test(vParam)) return vParam;

      const segments = url.pathname.split('/').filter(Boolean);
      const markerIdx = segments.findIndex((s) =>
        ['embed', 'shorts', 'live', 'v'].includes(s.toLowerCase()),
      );
      if (markerIdx !== -1 && segments[markerIdx + 1]) {
        const candidate = segments[markerIdx + 1];
        return YT_ID_REGEX.test(candidate) ? candidate : '';
      }
    }
  } catch {
    return '';
  }

  return '';
}

export function buildYouTubeEmbedUrl(
  videoId: string,
  options: { autoplay: boolean; loop: boolean },
): string {
  if (!YT_ID_REGEX.test(videoId)) return '';
  const params = new URLSearchParams({
    autoplay: options.autoplay ? '1' : '0',
    mute: '1',
    controls: '0',
    rel: '0',
    playsinline: '1',
    iv_load_policy: '3',
    disablekb: '1',
    fs: '0',
    cc_load_policy: '0',
    modestbranding: '1',
    enablejsapi: '1',
  });
  if (options.loop) {
    params.set('loop', '1');
    params.set('playlist', videoId);
  }
  return `${YOUTUBE_EMBED_ORIGIN}/embed/${videoId}?${params.toString()}`;
}

export function sendYouTubeCommand(
  iframe: HTMLIFrameElement | null,
  command: 'mute' | 'unMute' | 'playVideo' | 'pauseVideo',
): void {
  if (!iframe || !iframe.contentWindow) return;
  try {
    iframe.contentWindow.postMessage(
      JSON.stringify({ event: 'command', func: command, args: '' }),
      YOUTUBE_EMBED_ORIGIN,
    );
  } catch {
    // Ignore cross-origin postMessage hiccups before iframe mounts
  }
}

export function subscribeYouTubeEvents(iframe: HTMLIFrameElement | null): void {
  if (!iframe || !iframe.contentWindow) return;
  try {
    iframe.contentWindow.postMessage(
      JSON.stringify({ event: 'listening', id: 'ptl-hero-yt' }),
      YOUTUBE_EMBED_ORIGIN,
    );
  } catch {
    // Ignore before frame ready
  }
}

export function isHeroAssetRef(source?: string): boolean {
  return Boolean(source && source.startsWith('asset:'));
}

export function extractHeroAssetId(source?: string): string | null {
  if (!source || !source.startsWith('asset:')) return null;
  const id = source.slice('asset:'.length).trim();
  return ASSET_ID_REGEX.test(id) ? id : null;
}

export function sanitizeHeroImageSource(raw?: string): string {
  const value = (raw || '').trim().slice(0, 500);
  if (!value) return '';
  if (extractHeroAssetId(value)) return value;
  if (value.startsWith('/')) return value;
  if (/^https?:\/\//i.test(value)) return value;
  return '';
}

function clampHeight(slot: HeroDeviceKey, value: unknown): number {
  const spec = HERO_DEVICE_SPECS[slot];
  const n = Number(value);
  if (!Number.isFinite(n)) return spec.defaultH;
  return Math.max(spec.minH, Math.min(spec.maxH, Math.round(n)));
}

function normalizeSlot(slot: HeroDeviceKey, raw?: Partial<HeroDeviceSlot>): HeroDeviceSlot {
  const fit: HeroObjectFit = raw?.objectFit === 'contain' ? 'contain' : 'cover';
  const pos: HeroObjectPosition =
    raw?.objectPosition === 'top' || raw?.objectPosition === 'bottom'
      ? raw.objectPosition
      : 'center';
  return {
    imageSource: sanitizeHeroImageSource(raw?.imageSource),
    heightPx: clampHeight(slot, raw?.heightPx),
    objectFit: fit,
    objectPosition: pos,
  };
}

export function normalizeHeroMediaConfig(
  raw?: Partial<HeroMediaConfig>,
): Omit<HeroMediaConfig, 'updatedAt' | 'updatedBy'> {
  const overscanRaw = Number(raw?.youtubeOverscan);
  const youtubeOverscan = Number.isFinite(overscanRaw)
    ? Math.max(1.0, Math.min(1.4, Number(overscanRaw.toFixed(2))))
    : 1.18;

  const ytCandidate = raw?.youtubeVideoId ? extractYouTubeVideoId(raw.youtubeVideoId) : '';

  return {
    mode: raw?.mode === 'youtube' ? 'youtube' : 'images',
    youtubeVideoId: ytCandidate,
    youtubeAutoplay: raw?.youtubeAutoplay !== false,
    youtubeLoop: raw?.youtubeLoop !== false,
    youtubeOverscan,
    showCaptionOverlay: raw?.showCaptionOverlay !== false,
    captionTitleBn: (raw?.captionTitleBn ?? DEFAULT_HERO_MEDIA_CONFIG.captionTitleBn).trim().slice(0, 120),
    captionTitleEn: (raw?.captionTitleEn ?? DEFAULT_HERO_MEDIA_CONFIG.captionTitleEn).trim().slice(0, 120),
    captionSubtitleBn: (raw?.captionSubtitleBn ?? DEFAULT_HERO_MEDIA_CONFIG.captionSubtitleBn).trim().slice(0, 240),
    captionSubtitleEn: (raw?.captionSubtitleEn ?? DEFAULT_HERO_MEDIA_CONFIG.captionSubtitleEn).trim().slice(0, 240),
    desktop: normalizeSlot('desktop', raw?.desktop),
    tablet: normalizeSlot('tablet', raw?.tablet),
    mobile: normalizeSlot('mobile', raw?.mobile),
  };
}

export function readCachedHeroMedia(): Omit<HeroMediaConfig, 'updatedAt' | 'updatedBy'> | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(HERO_MEDIA_CACHE_KEY);
    if (!raw) return null;
    return normalizeHeroMediaConfig(JSON.parse(raw) as Partial<HeroMediaConfig>);
  } catch {
    return null;
  }
}

export function writeCachedHeroMedia(config: Omit<HeroMediaConfig, 'updatedAt' | 'updatedBy'>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(HERO_MEDIA_CACHE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota issues
  }
}

export function hasCustomHeroImages(config: HeroMediaConfig): boolean {
  return Boolean(
    config.desktop.imageSource || config.tablet.imageSource || config.mobile.imageSource,
  );
}

/**
 * Resizes and compresses an uploaded image file via Canvas for the target device slot,
 * then slices its base64 data into Firestore-safe chunks (<= 400k chars each).
 */
export async function optimizeAndChunkHeroImage(
  file: File,
  slot: HeroDeviceKey,
): Promise<
  | {
      ok: true;
      mimeType: 'image/webp' | 'image/jpeg';
      chunks: string[];
      width: number;
      height: number;
      approxBytes: number;
      previewDataUrl: string;
    }
  | { ok: false; errorBn: string; errorEn: string }
> {
  if (!/^image\/(png|jpeg|jpg|webp)$/i.test(file.type)) {
    return {
      ok: false,
      errorBn: 'অনুগ্রহ করে PNG, JPG অথবা WebP ছবি নির্বাচন করুন।',
      errorEn: 'Please choose a PNG, JPG, or WebP image.',
    };
  }

  // Verify actual binary magic bytes (reject renamed SVG/HTML/executable files)
  try {
    const header = new Uint8Array(await file.slice(0, 12).arrayBuffer());
    const isPng =
      header.length >= 8 &&
      header[0] === 0x89 && header[1] === 0x50 && header[2] === 0x4e && header[3] === 0x47;
    const isJpeg =
      header.length >= 3 &&
      header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff;
    const isWebp =
      header.length >= 12 &&
      header[0] === 0x52 && header[1] === 0x49 && header[2] === 0x46 && header[3] === 0x46 &&
      header[8] === 0x57 && header[9] === 0x45 && header[10] === 0x42 && header[11] === 0x50;
    if (!isPng && !isJpeg && !isWebp) {
      return {
        ok: false,
        errorBn: 'ফাইলটি সঠিক ছবি নয় (PNG, JPG বা WebP ফরম্যাট ব্যবহার করুন)।',
        errorEn: 'File signature does not match a valid PNG, JPG, or WebP image.',
      };
    }
  } catch {
    return {
      ok: false,
      errorBn: 'ফাইলটি যাচাই করা যায়নি।',
      errorEn: 'Could not verify image file header.',
    };
  }

  const maxW = HERO_DEVICE_SPECS[slot].maxUploadWidth;

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('read_failed'));
    reader.readAsDataURL(file);
  }).catch(() => '');

  if (!dataUrl) {
    return {
      ok: false,
      errorBn: 'ছবিটি পড়া যায়নি। আবার চেষ্টা করুন।',
      errorEn: 'Could not read the selected image file.',
    };
  }

  const img = await new Promise<HTMLImageElement | null>((resolve) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => resolve(null);
    el.src = dataUrl;
  });

  if (!img) {
    return {
      ok: false,
      errorBn: 'ছবিটি প্রক্রিয়াজাত করা যায়নি।',
      errorEn: 'Could not decode image dimensions.',
    };
  }

  const scale = Math.min(1, maxW / img.width);
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return {
      ok: false,
      errorBn: 'ব্রাউজার ক্যানভাস সাপোর্ট পাওয়া যায়নি।',
      errorEn: 'Canvas processing is unavailable.',
    };
  }
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);

  let mimeType: 'image/webp' | 'image/jpeg' = 'image/webp';
  let quality = 0.84;
  let encoded = canvas.toDataURL(mimeType, quality);
  if (!encoded.startsWith('data:image/webp')) {
    mimeType = 'image/jpeg';
    encoded = canvas.toDataURL(mimeType, 0.82);
  }

  // Step down quality gently if needed to stay within max chunk budget
  while (encoded.length > HERO_ASSET_CHUNK_CHAR_LIMIT * HERO_ASSET_MAX_CHUNKS && quality > 0.5) {
    quality -= 0.1;
    encoded = canvas.toDataURL(mimeType, quality);
  }

  const commaIdx = encoded.indexOf(',');
  const base64 = commaIdx >= 0 ? encoded.slice(commaIdx + 1) : encoded;
  if (!base64 || base64.length > HERO_ASSET_CHUNK_CHAR_LIMIT * HERO_ASSET_MAX_CHUNKS) {
    return {
      ok: false,
      errorBn: 'ছবিটি অনেক বড়—দয়া করে ছোট রেজোলিউশনের ছবি আপলোড করুন বা URL দিন।',
      errorEn: 'Compressed image is still too large. Please try a smaller image or URL.',
    };
  }

  const chunks: string[] = [];
  for (let i = 0; i < base64.length; i += HERO_ASSET_CHUNK_CHAR_LIMIT) {
    chunks.push(base64.slice(i, i + HERO_ASSET_CHUNK_CHAR_LIMIT));
  }

  return {
    ok: true,
    mimeType,
    chunks,
    width: w,
    height: h,
    approxBytes: Math.round((base64.length * 3) / 4),
    previewDataUrl: encoded,
  };
}
