import {
  extractCustomFontId,
  getCustomFontFamilyName,
  getPresetByKey,
  isCustomFontRegistered,
  loadGoogleFontPreset,
} from './fontLoader';
import type {
  BlockStyle,
  ImageConfig,
  PageBlock,
  PageBlockType,
  PageSeoConfig,
  RichInlineSpan,
  RichParagraphNode,
  TableConfig,
  TypographyStyle,
  VideoGalleryConfig,
} from '../types';

export const MAX_PAGE_BLOCKS = 32;
export const MAX_BLOCKS_JSON_BYTES = 118_000;
export const PAGE_ASSET_CHUNK_CHAR_LIMIT = 400_000;
export const PAGE_ASSET_MAX_CHUNKS = 5;

const HEX_COLOR_RE = /^#[0-9a-fA-F]{3,8}$/;
const SAFE_ASSET_ID_RE = /^[a-zA-Z0-9_\-]+$/;

export function sanitizeCssColor(value?: string, fallback = ''): string {
  const trimmed = (value || '').trim();
  if (!trimmed) return fallback;
  if (trimmed === 'transparent') return 'transparent';
  return HEX_COLOR_RE.test(trimmed) ? trimmed : fallback;
}

export function sanitizeSafeLink(raw?: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('#') || trimmed.startsWith('/')) return trimmed;
  if (/^(https?:|mailto:|tel:)/i.test(trimmed)) return trimmed;
  return '';
}

export function extractPageAssetId(source?: string): string | null {
  if (!source || !source.startsWith('pageasset:')) return null;
  const id = source.slice('pageasset:'.length).trim();
  return SAFE_ASSET_ID_RE.test(id) ? id : null;
}

export function sanitizeBlockImageSource(raw?: string): string {
  const val = (raw || '').trim().slice(0, 500);
  if (!val) return '';
  if (extractPageAssetId(val)) return val;
  if (val.startsWith('/')) return val;
  if (/^https?:\/\//i.test(val)) return val;
  return '';
}

export function resolveBlockFontFamily(fontKey?: string): string | undefined {
  if (!fontKey) return undefined;
  const preset = getPresetByKey(fontKey);
  if (preset) {
    loadGoogleFontPreset(preset.key);
    return `"${preset.family}", var(--font-bn), var(--font-en), sans-serif`;
  }
  const customId = extractCustomFontId(fontKey);
  if (customId && isCustomFontRegistered(customId)) {
    return `"${getCustomFontFamilyName(customId)}", var(--font-bn), var(--font-en), sans-serif`;
  }
  return undefined;
}

export function defaultBlockStyle(overrides?: Partial<BlockStyle>): BlockStyle {
  return {
    paddingTop: 28,
    paddingBottom: 28,
    paddingX: 28,
    marginTop: 0,
    marginBottom: 24,
    maxWidth: 'medium',
    bgColor: '#FFFFFF',
    borderColor: '#DCE7F2',
    borderRadius: 24,
    shadow: 'none',
    ...overrides,
  };
}

export function defaultTypographyStyle(overrides?: Partial<TypographyStyle>): TypographyStyle {
  return {
    fontKey: '',
    fontSizePx: 16,
    fontWeight: 400,
    lineHeight: 1.85,
    letterSpacingEm: 0,
    textAlign: 'left',
    textColor: '#334863',
    ...overrides,
  };
}

export function defaultImageConfig(overrides?: Partial<ImageConfig>): ImageConfig {
  return {
    source: '',
    alt: '',
    captionBn: '',
    captionEn: '',
    widthPercent: 100,
    aspectRatio: '16/9',
    fixedHeightPx: 380,
    objectFit: 'cover',
    objectPosition: 'center',
    borderRadius: 18,
    shadow: 'none',
    brightness: 100,
    contrast: 100,
    saturation: 100,
    align: 'center',
    ...overrides,
  };
}

export function defaultTableConfig(): TableConfig {
  return {
    titleBn: 'থেরাপি সেশন ও প্যাকেজ তুলনা',
    titleEn: 'Therapy Sessions & Schedule',
    subtitleBn: 'সেশন সময়সীমা, বয়স ও মূল সুবিধার সংক্ষিপ্ত তালিকা।',
    subtitleEn: 'Quick overview of session duration, age group, and key focus.',
    styleVariant: 'striped',
    headerTone: 'navy',
    density: 'comfortable',
    searchable: false,
    stickyFirstCol: true,
    columns: [
      { id: 'c1', labelBn: 'সেবার নাম', labelEn: 'Service', align: 'left' },
      { id: 'c2', labelBn: 'সময়সীমা', labelEn: 'Duration', align: 'center' },
      { id: 'c3', labelBn: 'বয়স', labelEn: 'Age Group', align: 'center' },
      { id: 'c4', labelBn: 'ফি / মন্তব্য', labelEn: 'Fee / Note', align: 'right' },
    ],
    rows: [
      {
        id: 'r1',
        cellsBn: ['স্পিচ অ্যান্ড ল্যাংগুয়েজ অ্যাসেসমেন্ট', '৪৫ মিনিট', '১.৫–১২ বছর', 'প্রাথমিক মূল্যায়ন'],
        cellsEn: ['Speech & Language Assessment', '45 min', '1.5–12 yrs', 'Initial review'],
        highlight: true,
      },
      {
        id: 'r2',
        cellsBn: ['ব্যক্তিগত স্পিচ থেরাপি সেশন', '৪০ মিনিট', '২–১৪ বছর', 'সপ্তাহে ২–৩ দিন'],
        cellsEn: ['1-on-1 Speech Therapy Session', '40 min', '2–14 yrs', '2–3x weekly'],
      },
      {
        id: 'r3',
        cellsBn: ['অভিভাবক গাইডেন্স ও হোম প্ল্যান', '৩০ মিনিট', 'সকল বয়স', 'সহজ অনুশীলন গাইড'],
        cellsEn: ['Parent Coaching & Home Plan', '30 min', 'All ages', 'Guided plan'],
      },
    ],
  };
}

export function defaultVideoGalleryConfig(): VideoGalleryConfig {
  return {
    titleBn: 'সহায়ক ভিডিও গ্যালারি',
    titleEn: 'Helpful Video Gallery',
    subtitleBn: 'অভিভাবকদের জন্য সংক্ষিপ্ত থেরাপি টিপস ও গাইড ভিডিও।',
    subtitleEn: 'Short therapy demonstrations and calming home tips for parents.',
    columns: 2,
    items: [],
  };
}

export function defaultPageSeoConfig(): PageSeoConfig {
  return {
    metaTitleBn: '',
    metaTitleEn: '',
    metaDescBn: '',
    metaDescEn: '',
    ogImageUrl: '',
    noIndex: false,
  };
}

export function parsePageSeo(seoJson?: string): PageSeoConfig {
  if (!seoJson || typeof seoJson !== 'string') return defaultPageSeoConfig();
  try {
    const raw = JSON.parse(seoJson) as Partial<PageSeoConfig>;
    return {
      metaTitleBn: typeof raw.metaTitleBn === 'string' ? raw.metaTitleBn.slice(0, 100) : '',
      metaTitleEn: typeof raw.metaTitleEn === 'string' ? raw.metaTitleEn.slice(0, 100) : '',
      metaDescBn: typeof raw.metaDescBn === 'string' ? raw.metaDescBn.slice(0, 260) : '',
      metaDescEn: typeof raw.metaDescEn === 'string' ? raw.metaDescEn.slice(0, 260) : '',
      ogImageUrl: sanitizeBlockImageSource(raw.ogImageUrl),
      noIndex: Boolean(raw.noIndex),
    };
  } catch {
    return defaultPageSeoConfig();
  }
}

export function serializePageSeo(seo: PageSeoConfig): string {
  const safe: PageSeoConfig = {
    metaTitleBn: seo.metaTitleBn.trim().slice(0, 100),
    metaTitleEn: seo.metaTitleEn.trim().slice(0, 100),
    metaDescBn: seo.metaDescBn.trim().slice(0, 260),
    metaDescEn: seo.metaDescEn.trim().slice(0, 260),
    ogImageUrl: sanitizeBlockImageSource(seo.ogImageUrl),
    noIndex: Boolean(seo.noIndex),
  };
  return JSON.stringify(safe);
}

const DEFAULT_DOC_TITLE = 'Peace Therapy Lab — পিস থেরাপি ল্যাব';
const DEFAULT_META_DESC =
  'Calming bilingual (Bengali & English) child development, speech therapy, and parent peace-of-mind platform for Peace Therapy Lab.';

function upsertMetaTag(attr: 'name' | 'property', key: string, content: string): void {
  let el = document.querySelector(`meta[${attr}="${key}"]`);
  if (!content) {
    if (el) el.remove();
    return;
  }
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

export function applyPageSeoMeta(options: {
  title: string;
  description: string;
  ogImageUrl?: string;
  noIndex?: boolean;
}): void {
  if (typeof document === 'undefined') return;
  const fullTitle = options.title ? `${options.title} | Peace Therapy Lab` : DEFAULT_DOC_TITLE;
  document.title = fullTitle;
  upsertMetaTag('name', 'description', options.description || DEFAULT_META_DESC);
  upsertMetaTag('property', 'og:title', fullTitle);
  upsertMetaTag('property', 'og:description', options.description || DEFAULT_META_DESC);
  if (options.ogImageUrl && /^https?:\/\//i.test(options.ogImageUrl)) {
    upsertMetaTag('property', 'og:image', options.ogImageUrl);
  } else {
    upsertMetaTag('property', 'og:image', '');
  }
  upsertMetaTag('name', 'robots', options.noIndex ? 'noindex, nofollow' : '');
}

export function restoreDefaultSeoMeta(): void {
  if (typeof document === 'undefined') return;
  document.title = DEFAULT_DOC_TITLE;
  upsertMetaTag('name', 'description', DEFAULT_META_DESC);
  upsertMetaTag('property', 'og:title', DEFAULT_DOC_TITLE);
  upsertMetaTag('property', 'og:description', DEFAULT_META_DESC);
  upsertMetaTag('property', 'og:image', '');
  upsertMetaTag('name', 'robots', '');
}

export function createRichParagraph(text: string, kind: RichParagraphNode['kind'] = 'p'): RichParagraphNode {
  return {
    kind,
    spans: [{ text }],
  };
}

export function createPageBlock(type: PageBlockType): PageBlock {
  const id = `blk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  switch (type) {
    case 'rich_text':
      return {
        id,
        type,
        visible: true,
        style: defaultBlockStyle(),
        typography: defaultTypographyStyle(),
        richBn: [
          createRichParagraph('শিরোনাম লিখুন', 'h2'),
          createRichParagraph('এখানে আপনার বিস্তারিত লেখা লিখুন। সিলেক্ট করে বোল্ড, ইটালিক, রঙ, হাইলাইট, লিস্ট ও লিংক যোগ করতে পারবেন।'),
        ],
        richEn: [
          createRichParagraph('Write a Heading', 'h2'),
          createRichParagraph('Add detailed formatted copy here. Select text to apply bold, italic, colors, highlights, lists, or links.'),
        ],
      };
    case 'image':
      return {
        id,
        type,
        visible: true,
        style: defaultBlockStyle({ paddingTop: 18, paddingBottom: 18, paddingX: 18 }),
        image: defaultImageConfig(),
      };
    case 'video_gallery':
      return {
        id,
        type,
        visible: true,
        style: defaultBlockStyle({ maxWidth: 'wide', paddingTop: 28, paddingBottom: 28, paddingX: 28 }),
        videoGallery: defaultVideoGalleryConfig(),
      };
    case 'table':
      return {
        id,
        type,
        visible: true,
        style: defaultBlockStyle({ maxWidth: 'wide', paddingTop: 28, paddingBottom: 28, paddingX: 28 }),
        table: defaultTableConfig(),
      };
    case 'split_media':
      return {
        id,
        type,
        visible: true,
        style: defaultBlockStyle({ maxWidth: 'wide', paddingTop: 28, paddingBottom: 28, paddingX: 28 }),
        splitLayout: 'image-left',
        splitRatio: '50-50',
        typography: defaultTypographyStyle({ fontSizePx: 15, lineHeight: 1.8 }),
        image: defaultImageConfig({ aspectRatio: '4/3' }),
        richBn: [
          createRichParagraph('শিশুর বিকাশে প্রতিটি ছোট পদক্ষেপ গুরুত্বপূর্ণ', 'h3'),
          createRichParagraph('খেলাধুলা ও সহানুভূতিশীল পরিবেশে আমরা শিশুর স্বাভাবিক যোগাযোগ দক্ষতা বাড়াতে কাজ করি।'),
        ],
        richEn: [
          createRichParagraph('Every Small Step Matters', 'h3'),
          createRichParagraph('Through warm, play-led guidance, we help children build confident everyday communication.'),
        ],
        ctaLabelBn: 'আরও জানুন',
        ctaLabelEn: 'Learn More',
        ctaTarget: '#booking',
      };
    case 'callout':
      return {
        id,
        type,
        visible: true,
        style: defaultBlockStyle({
          bgColor: '#EFF6FF',
          borderColor: '#BFDBFE',
          paddingTop: 22,
          paddingBottom: 22,
          paddingX: 24,
        }),
        calloutTone: 'info',
        calloutTitleBn: 'অভিভাবকদের জন্য গুরুত্বপূর্ণ পরামর্শ',
        calloutTitleEn: 'Helpful Note for Parents',
        typography: defaultTypographyStyle({ fontSizePx: 15, lineHeight: 1.75, textColor: '#1E3A5F' }),
        richBn: [createRichParagraph('নিয়মিত বাসায় ১০ মিনিট চোখের দিকে তাকিয়ে গল্প করলে শিশুর শব্দের ভান্ডার দ্রুত বাড়ে।')],
        richEn: [createRichParagraph('Just 10 minutes of playful face-to-face storytelling each day supports natural speech growth.')],
      };
    case 'faq':
      return {
        id,
        type,
        visible: true,
        style: defaultBlockStyle(),
        faqTitleBn: 'সাধারণ প্রশ্নোত্তর',
        faqTitleEn: 'Frequently Asked Questions',
        faqs: [
          {
            id: `faq-${Date.now()}-1`,
            qBn: 'প্রথম সেশনে কী কী হয়?',
            qEn: 'What happens in the first session?',
            aBn: 'একজন বিশেষজ্ঞ শিশুর সাথে খেলাচ্ছলে কথা বলেন এবং অভিভাবকের সাথে বিস্তারিত আলোচনা করে একটি সহজ পরিকল্পনা তৈরি করেন।',
            aEn: 'Our clinician observes play gently, listens to your goals, and builds a calm, practical plan together.',
          },
          {
            id: `faq-${Date.now()}-2`,
            qBn: 'প্রতি সেশনের সময়সীমা কত?',
            qEn: 'How long is each session?',
            aBn: 'সাধারণত প্রতিটি থেরাপি সেশন ৪০–৪৫ মিনিটের হয়ে থাকে।',
            aEn: 'Individual sessions typically run between 40 and 45 minutes.',
          },
        ],
      };
    case 'cta':
      return {
        id,
        type,
        visible: true,
        style: defaultBlockStyle({
          bgColor: '#EEF5FB',
          borderColor: '#BFDBFE',
          paddingTop: 36,
          paddingBottom: 36,
          paddingX: 28,
        }),
        ctaTitleBn: 'শিশুর জন্য একটি শান্তিপূর্ণ পরামর্শ সেশন বুক করুন',
        ctaTitleEn: 'Schedule a Calm Consultation',
        ctaSubtitleBn: 'কোনো দ্বিধা ছাড়াই সরাসরি আমাদের বিশেষজ্ঞ দলের সাথে কথা বলুন।',
        ctaSubtitleEn: 'Speak warmly with our team about your child’s next step.',
        ctaLabelBn: 'অ্যাপয়েন্টমেন্ট নিন',
        ctaLabelEn: 'Book Appointment',
        ctaTarget: '#booking',
        ctaVariant: 'primary',
        ctaAlign: 'center',
      };
    case 'divider':
      return {
        id,
        type,
        visible: true,
        style: defaultBlockStyle({
          bgColor: 'transparent',
          borderColor: 'transparent',
          paddingTop: 0,
          paddingBottom: 0,
          paddingX: 0,
          marginBottom: 12,
        }),
        dividerHeightPx: 36,
        dividerLineStyle: 'gradient',
        dividerColor: '#CBD5E1',
      };
  }
}

export const BLOCK_TYPE_META: Record<
  PageBlockType,
  { labelBn: string; labelEn: string; descBn: string; descEn: string }
> = {
  rich_text: {
    labelBn: 'এডভান্স টেক্সট',
    labelEn: 'Rich Text',
    descBn: 'ফন্ট, সাইজ, রঙ, হাইলাইট ও লিস্ট',
    descEn: 'Custom font, size, color, lists & links',
  },
  image: {
    labelBn: 'ছবি ব্লক',
    labelEn: 'Image',
    descBn: 'ছবি আপলোড, সাইজ, ফিল্টার ও ক্যাপশন',
    descEn: 'Upload, frame, filter & caption',
  },
  video_gallery: {
    labelBn: 'ভিডিও গ্যালারি',
    labelEn: 'Video Gallery',
    descBn: 'নিরাপদ YouTube ভিডিও গ্রিড',
    descEn: 'Privacy-enhanced YouTube grid',
  },
  table: {
    labelBn: 'প্রিমিয়াম টেবিল',
    labelEn: 'Data Table',
    descBn: 'সারি/কলাম, সার্চ ও থিমযুক্ত টেবিল',
    descEn: 'Styled rows, columns & optional search',
  },
  split_media: {
    labelBn: 'ছবি + টেক্সট',
    labelEn: 'Image + Text',
    descBn: 'দুই কলামের আধুনিক লেআউট',
    descEn: 'Two-column feature layout',
  },
  callout: {
    labelBn: 'হাইলাইট বক্স',
    labelEn: 'Callout Box',
    descBn: 'টিপস, নোট বা গুরুত্বপূর্ণ বার্তা',
    descEn: 'Tips, notices & gentle highlights',
  },
  faq: {
    labelBn: 'প্রশ্নোত্তর (FAQ)',
    labelEn: 'FAQ Accordion',
    descBn: 'ক্লিক করলে খুলে যাওয়া প্রশ্ন-উত্তর',
    descEn: 'Expandable parent Q&A list',
  },
  cta: {
    labelBn: 'কল-টু-অ্যাকশন',
    labelEn: 'CTA Banner',
    descBn: 'বাটনসহ আকর্ষণীয় আমন্ত্রণ ব্লক',
    descEn: 'Focused headline & action button',
  },
  divider: {
    labelBn: 'স্পেসার / লাইন',
    labelEn: 'Spacer / Line',
    descBn: 'ব্লকের মাঝে পিক্সেল গ্যাপ ও রেখা',
    descEn: 'Adjustable gap & hairline divider',
  },
};

export function createStarterTemplateBlocks(
  template: 'blank' | 'service' | 'pricing' | 'guide',
): PageBlock[] {
  if (template === 'blank') return [createPageBlock('rich_text')];
  if (template === 'service') {
    return [
      createPageBlock('split_media'),
      createPageBlock('callout'),
      createPageBlock('table'),
      createPageBlock('faq'),
      createPageBlock('cta'),
    ];
  }
  if (template === 'pricing') {
    const tbl = createPageBlock('table');
    if (tbl.table) {
      tbl.table.searchable = true;
      tbl.table.styleVariant = 'elevated';
      tbl.table.headerTone = 'navy';
    }
    return [tbl, createPageBlock('callout'), createPageBlock('cta')];
  }
  // guide
  return [
    createPageBlock('rich_text'),
    createPageBlock('image'),
    createPageBlock('callout'),
    createPageBlock('faq'),
    createPageBlock('cta'),
  ];
}

export function parsePageBlocks(blocksJson?: string): PageBlock[] {
  if (!blocksJson || typeof blocksJson !== 'string') return [];
  try {
    const parsed = JSON.parse(blocksJson);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .slice(0, MAX_PAGE_BLOCKS)
      .filter((b): b is PageBlock => Boolean(b && typeof b === 'object' && typeof b.id === 'string' && typeof b.type === 'string'));
  } catch {
    return [];
  }
}

export function serializePageBlocks(blocks: PageBlock[]): { ok: true; json: string } | { ok: false; errorBn: string; errorEn: string } {
  const json = JSON.stringify(blocks.slice(0, MAX_PAGE_BLOCKS));
  if (json.length > MAX_BLOCKS_JSON_BYTES) {
    return {
      ok: false,
      errorBn: 'পেইজের ব্লক ডেটা সর্বোচ্চ সীমা ছাড়িয়ে গেছে। কিছু অপ্রয়োজনীয় লেখা বা ব্লক কমান।',
      errorEn: 'Page block data exceeds the maximum size limit. Please trim some content or blocks.',
    };
  }
  return { ok: true, json };
}

// ---------- Safe AST <-> HTML helpers for the Rich Text Editor (ZERO raw HTML rendering on live site) ----------

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function richSpansToEditorHtml(spans: RichInlineSpan[]): string {
  return (spans || [])
    .map((span) => {
      let html = escapeHtml(span.text || '').replace(/\n/g, '<br>');
      if (!html) return '';
      if (span.bold) html = `<strong>${html}</strong>`;
      if (span.italic) html = `<em>${html}</em>`;
      if (span.underline) html = `<u>${html}</u>`;
      if (span.strike) html = `<s>${html}</s>`;
      const styles: string[] = [];
      const col = sanitizeCssColor(span.color);
      const hi = sanitizeCssColor(span.highlight);
      if (col) styles.push(`color:${col}`);
      if (hi) styles.push(`background-color:${hi}`);
      if (styles.length > 0) {
        html = `<span style="${styles.join(';')}">${html}</span>`;
      }
      const safeHref = sanitizeSafeLink(span.href);
      if (safeHref) {
        html = `<a href="${escapeHtml(safeHref)}">${html}</a>`;
      }
      return html;
    })
    .join('');
}

export function richNodesToEditorHtml(nodes?: RichParagraphNode[]): string {
  if (!nodes || nodes.length === 0) return '<p><br></p>';
  return nodes
    .map((node) => {
      if (node.kind === 'ul' || node.kind === 'ol') {
        const items = (node.items || []).map((li) => `<li>${richSpansToEditorHtml(li) || '<br>'}</li>`).join('');
        return `<${node.kind}>${items}</${node.kind}>`;
      }
      const inner = richSpansToEditorHtml(node.spans) || '<br>';
      if (node.kind === 'h2') return `<h2>${inner}</h2>`;
      if (node.kind === 'h3') return `<h3>${inner}</h3>`;
      if (node.kind === 'quote') return `<blockquote>${inner}</blockquote>`;
      return `<p>${inner}</p>`;
    })
    .join('');
}

function rgbToHex(raw: string): string {
  const trimmed = raw.trim();
  if (HEX_COLOR_RE.test(trimmed)) return trimmed;
  const match = trimmed.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
  if (!match) return '';
  const toHex = (n: string) => Math.max(0, Math.min(255, Number(n))).toString(16).padStart(2, '0');
  return `#${toHex(match[1])}${toHex(match[2])}${toHex(match[3])}`;
}

function collectSpans(
  node: Node,
  active: Omit<RichInlineSpan, 'text'>,
  out: RichInlineSpan[],
): void {
  if (node.nodeType === Node.TEXT_NODE) {
    const text = node.textContent || '';
    if (text) {
      out.push({
        text,
        ...(active.bold ? { bold: true } : {}),
        ...(active.italic ? { italic: true } : {}),
        ...(active.underline ? { underline: true } : {}),
        ...(active.strike ? { strike: true } : {}),
        ...(active.color ? { color: active.color } : {}),
        ...(active.highlight ? { highlight: active.highlight } : {}),
        ...(active.href ? { href: active.href } : {}),
      });
    }
    return;
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return;
  const el = node as HTMLElement;
  const tag = el.tagName.toLowerCase();
  if (tag === 'br') {
    out.push({ text: '\n' });
    return;
  }
  const next: Omit<RichInlineSpan, 'text'> = { ...active };
  if (tag === 'strong' || tag === 'b') next.bold = true;
  if (tag === 'em' || tag === 'i') next.italic = true;
  if (tag === 'u') next.underline = true;
  if (tag === 's' || tag === 'strike' || tag === 'del') next.strike = true;
  if (tag === 'mark') next.highlight = '#FEF08A';
  if (tag === 'a') {
    const safe = sanitizeSafeLink(el.getAttribute('href') || '');
    if (safe) next.href = safe;
  }
  if (tag === 'font') {
    const fc = el.getAttribute('color');
    if (fc) {
      const hex = rgbToHex(fc);
      if (hex) next.color = hex;
    }
  }
  const stColor = el.style?.color ? rgbToHex(el.style.color) : '';
  if (stColor) next.color = stColor;
  const stBg = el.style?.backgroundColor ? rgbToHex(el.style.backgroundColor) : '';
  if (stBg && stBg !== '#000000' && el.style.backgroundColor !== 'transparent') {
    next.highlight = stBg;
  }
  if (el.style?.fontWeight === 'bold' || Number(el.style?.fontWeight) >= 600) next.bold = true;
  if (el.style?.fontStyle === 'italic') next.italic = true;
  if (el.style?.textDecoration?.includes('underline')) next.underline = true;
  if (el.style?.textDecoration?.includes('line-through')) next.strike = true;

  el.childNodes.forEach((child) => collectSpans(child, next, out));
}

function mergeAdjacentSpans(spans: RichInlineSpan[]): RichInlineSpan[] {
  const merged: RichInlineSpan[] = [];
  for (const s of spans) {
    const prev = merged[merged.length - 1];
    if (
      prev &&
      Boolean(prev.bold) === Boolean(s.bold) &&
      Boolean(prev.italic) === Boolean(s.italic) &&
      Boolean(prev.underline) === Boolean(s.underline) &&
      Boolean(prev.strike) === Boolean(s.strike) &&
      (prev.color || '') === (s.color || '') &&
      (prev.highlight || '') === (s.highlight || '') &&
      (prev.href || '') === (s.href || '')
    ) {
      prev.text += s.text;
    } else {
      merged.push({ ...s });
    }
  }
  return merged;
}

/**
 * Safely parses contentEditable DOM into a pure JSON RichParagraphNode AST (zero scripts/event handlers).
 */
export function parseEditorElementToRichNodes(container: HTMLElement): RichParagraphNode[] {
  const result: RichParagraphNode[] = [];
  let inlineBuffer: RichInlineSpan[] = [];

  const flushInline = () => {
    const merged = mergeAdjacentSpans(inlineBuffer);
    if (merged.length > 0 && merged.some((s) => s.text.trim() !== '')) {
      result.push({ kind: 'p', spans: merged });
    }
    inlineBuffer = [];
  };

  container.childNodes.forEach((child) => {
    if (child.nodeType === Node.TEXT_NODE) {
      collectSpans(child, {}, inlineBuffer);
      return;
    }
    if (child.nodeType !== Node.ELEMENT_NODE) return;
    const el = child as HTMLElement;
    const tag = el.tagName.toLowerCase();

    if (tag === 'ul' || tag === 'ol') {
      flushInline();
      const items: RichInlineSpan[][] = [];
      el.querySelectorAll(':scope > li').forEach((li) => {
        const listSpans: RichInlineSpan[] = [];
        li.childNodes.forEach((c) => collectSpans(c, {}, listSpans));
        items.push(mergeAdjacentSpans(listSpans));
      });
      if (items.length > 0) {
        result.push({ kind: tag, spans: [], items });
      }
      return;
    }

    if (tag === 'h1' || tag === 'h2' || tag === 'h3' || tag === 'h4' || tag === 'blockquote' || tag === 'p' || tag === 'div') {
      flushInline();
      const spans: RichInlineSpan[] = [];
      el.childNodes.forEach((c) => collectSpans(c, {}, spans));
      const merged = mergeAdjacentSpans(spans);
      const kind: RichParagraphNode['kind'] =
        tag === 'h1' || tag === 'h2'
          ? 'h2'
          : tag === 'h3' || tag === 'h4'
            ? 'h3'
            : tag === 'blockquote'
              ? 'quote'
              : 'p';
      result.push({ kind, spans: merged.length > 0 ? merged : [{ text: '' }] });
      return;
    }

    collectSpans(el, {}, inlineBuffer);
  });

  flushInline();
  return result.length > 0 ? result : [{ kind: 'p', spans: [{ text: '' }] }];
}

/**
 * Compresses an uploaded image file via Canvas for custom page blocks and slices into Firestore-safe chunks.
 */
export async function optimizeAndChunkPageImage(file: File): Promise<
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
      errorBn: 'শুধুমাত্র PNG, JPG অথবা WebP ছবি আপলোড করা যাবে।',
      errorEn: 'Please select a PNG, JPG, or WebP image.',
    };
  }
  // Verify actual binary magic bytes (blocks renamed SVG/HTML/script files)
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
        errorBn: 'ফাইলটি সঠিক ছবি নয় (আসল PNG, JPG বা WebP ফাইল ব্যবহার করুন)।',
        errorEn: 'File signature is not a valid PNG, JPG, or WebP image.',
      };
    }
  } catch {
    return {
      ok: false,
      errorBn: 'ছবির ফাইলটি যাচাই করা যায়নি।',
      errorEn: 'Could not verify image header.',
    };
  }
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
      errorEn: 'Could not read image file.',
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
      errorBn: 'ছবিটি প্রসেস করা যায়নি।',
      errorEn: 'Could not decode image.',
    };
  }
  const maxW = 1280;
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
      errorBn: 'ক্যানভাস সাপোর্ট পাওয়া যায়নি।',
      errorEn: 'Canvas processing unavailable.',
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
  while (encoded.length > PAGE_ASSET_CHUNK_CHAR_LIMIT * PAGE_ASSET_MAX_CHUNKS && quality > 0.5) {
    quality -= 0.1;
    encoded = canvas.toDataURL(mimeType, quality);
  }
  const commaIdx = encoded.indexOf(',');
  const base64 = commaIdx >= 0 ? encoded.slice(commaIdx + 1) : encoded;
  if (!base64 || base64.length > PAGE_ASSET_CHUNK_CHAR_LIMIT * PAGE_ASSET_MAX_CHUNKS) {
    return {
      ok: false,
      errorBn: 'ছবিটি অনেক বড়—দয়া করে ছোট ছবি আপলোড করুন বা URL ব্যবহার করুন।',
      errorEn: 'Image is too large after compression. Try a smaller file or URL.',
    };
  }
  const chunks: string[] = [];
  for (let i = 0; i < base64.length; i += PAGE_ASSET_CHUNK_CHAR_LIMIT) {
    chunks.push(base64.slice(i, i + PAGE_ASSET_CHUNK_CHAR_LIMIT));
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
