import type {
  AccentTone,
  Appointment,
  CustomPage,
  NavMenu,
  SectionItem,
  SectionType,
  SiteSection,
  SiteSettings,
} from '../types';

export const PHONE_REGEX = /^[0-9+\-\s()]+$/;
export const WHATSAPP_REGEX = /^[0-9+\-\s]+$/;
export const ID_REGEX = /^[a-zA-Z0-9_\-]+$/;

const VALID_TYPES: SectionType[] = [
  'hero',
  'values',
  'services',
  'therapy_guide',
  'specialist',
  'breathing',
  'checklist',
  'booking',
  'custom_text',
  'faq',
  'testimonials',
  'cta_banner',
];

const VALID_ACCENTS: AccentTone[] = [
  'blue',
  'sky',
  'green',
  'orange',
  'purple',
  'yellow',
  'navy',
];

export function clampStr(value: string, max: number): string {
  return value.trim().slice(0, max);
}

export function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_\-]/g, '-').slice(0, 100);
  return cleaned || `section-${Date.now()}`;
}

export function normalizeSectionPayload(
  input: Omit<SiteSection, 'id' | 'createdAt' | 'updatedAt' | 'updatedBy'>,
): Omit<SiteSection, 'id' | 'createdAt' | 'updatedAt' | 'updatedBy'> {
  const type = VALID_TYPES.includes(input.type) ? input.type : 'custom_text';
  const accent = VALID_ACCENTS.includes(input.accent) ? input.accent : 'blue';
  const items: SectionItem[] = (input.items || []).slice(0, 24).map((item, idx) => ({
    id: sanitizeId(item.id || `item-${idx + 1}`),
    titleBn: clampStr(item.titleBn || '', 160),
    titleEn: clampStr(item.titleEn || '', 160),
    descBn: clampStr(item.descBn || '', 600),
    descEn: clampStr(item.descEn || '', 600),
    ...(item.extraBn !== undefined ? { extraBn: clampStr(item.extraBn, 300) } : {}),
    ...(item.extraEn !== undefined ? { extraEn: clampStr(item.extraEn, 300) } : {}),
    ...(item.category ? { category: clampStr(item.category, 60) } : {}),
    ...(item.accent && VALID_ACCENTS.includes(item.accent) ? { accent: item.accent } : {}),
    ...(item.imageUrl ? { imageUrl: clampStr(item.imageUrl, 500) } : {}),
  }));

  return {
    type,
    order: Math.max(0, Math.min(1000, Number.isFinite(input.order) ? Math.round(input.order) : 0)),
    visible: Boolean(input.visible),
    accent,
    navLabelBn: clampStr(input.navLabelBn || '', 40),
    navLabelEn: clampStr(input.navLabelEn || '', 40),
    titleBn: clampStr(input.titleBn || 'নতুন সেকশন', 160),
    titleEn: clampStr(input.titleEn || 'New Section', 160),
    subtitleBn: clampStr(input.subtitleBn || '', 500),
    subtitleEn: clampStr(input.subtitleEn || '', 500),
    bodyBn: clampStr(input.bodyBn || '', 3000),
    bodyEn: clampStr(input.bodyEn || '', 3000),
    ctaLabelBn: clampStr(input.ctaLabelBn || '', 60),
    ctaLabelEn: clampStr(input.ctaLabelEn || '', 60),
    ctaTarget: clampStr(input.ctaTarget || '', 200),
    imageUrl: clampStr(input.imageUrl || '', 500),
    items,
  };
}

export function validateSettingsPayload(
  input: Omit<SiteSettings, 'updatedAt' | 'updatedBy'>,
): { ok: true; data: Omit<SiteSettings, 'updatedAt' | 'updatedBy'> } | { ok: false; errorBn: string; errorEn: string } {
  const phone = clampStr(input.phone, 30);
  const whatsapp = clampStr(input.whatsapp, 25);

  if (phone.length < 5 || !PHONE_REGEX.test(phone)) {
    return {
      ok: false,
      errorBn: 'সঠিক ফোন নম্বর দিন (যেমন: +880 1700-000000)।',
      errorEn: 'Enter a valid phone number (e.g., +880 1700-000000).',
    };
  }
  if (whatsapp.length < 5 || !WHATSAPP_REGEX.test(whatsapp)) {
    return {
      ok: false,
      errorBn: 'সঠিক হোয়াটসঅ্যাপ নম্বর দিন (যেমন: 8801700000000)।',
      errorEn: 'Enter a valid WhatsApp number (e.g., 8801700000000).',
    };
  }

  return {
    ok: true,
    data: {
      clinicNameBn: clampStr(input.clinicNameBn || 'পিস থেরাপি ল্যাব', 120),
      clinicNameEn: clampStr(input.clinicNameEn || 'Peace Therapy Lab', 120),
      phone,
      whatsapp,
      email: clampStr(input.email || '', 120),
      addressBn: clampStr(input.addressBn || '', 300),
      addressEn: clampStr(input.addressEn || '', 300),
      hoursBn: clampStr(input.hoursBn || '', 200),
      hoursEn: clampStr(input.hoursEn || '', 200),
      defaultLang: input.defaultLang === 'en' ? 'en' : 'bn',
      announcementBn: clampStr(input.announcementBn || '', 240),
      announcementEn: clampStr(input.announcementEn || '', 240),
      logoUrl: (() => {
        const raw = (input.logoUrl || '').trim();
        if (!raw) return '';
        if (raw.length > 100000) return '';
        if (
          raw.startsWith('/') ||
          raw.startsWith('https://') ||
          raw.startsWith('http://') ||
          /^data:image\/(png|jpeg|jpg|webp);base64,/i.test(raw)
        ) {
          return raw;
        }
        return '';
      })(),
      bnDisplayFont: clampStr(input.bnDisplayFont || 'baloo-da-2', 120) || 'baloo-da-2',
      bnBodyFont: clampStr(input.bnBodyFont || 'mina', 120) || 'mina',
      applyCustomToEnglish: Boolean(input.applyCustomToEnglish),
      seeded: Boolean(input.seeded),
    },
  };
}

export function validateAppointmentInput(
  input: Pick<
    Appointment,
    'parentName' | 'childName' | 'childAge' | 'phone' | 'serviceName' | 'preferredDate' | 'notes'
  >,
):
  | {
      ok: true;
      data: Pick<
        Appointment,
        'parentName' | 'childName' | 'childAge' | 'phone' | 'serviceName' | 'preferredDate' | 'notes'
      >;
    }
  | { ok: false; errorBn: string; errorEn: string } {
  const parentName = clampStr(input.parentName, 100);
  const childName = clampStr(input.childName, 100);
  const childAge = clampStr(input.childAge, 40);
  const phone = clampStr(input.phone, 25);
  const serviceName = clampStr(input.serviceName, 120);
  const preferredDate = clampStr(input.preferredDate, 40);
  const notes = clampStr(input.notes, 1000);

  if (parentName.length < 2) {
    return {
      ok: false,
      errorBn: 'অভিভাবকের নাম কমপক্ষে ২ অক্ষরের হতে হবে।',
      errorEn: 'Parent name must be at least 2 characters.',
    };
  }
  if (childName.length < 1) {
    return {
      ok: false,
      errorBn: 'শিশুর/ব্যক্তির নাম লিখুন।',
      errorEn: 'Please enter the child or client name.',
    };
  }
  if (childAge.length < 1) {
    return {
      ok: false,
      errorBn: 'বয়স উল্লেখ করুন।',
      errorEn: 'Please enter the age.',
    };
  }
  if (phone.length < 6 || !PHONE_REGEX.test(phone)) {
    return {
      ok: false,
      errorBn: 'সঠিক মোবাইল নম্বর দিন (যেমন: 01712345678)।',
      errorEn: 'Enter a valid phone number (e.g., 01712345678).',
    };
  }
  if (serviceName.length < 1) {
    return {
      ok: false,
      errorBn: 'একটি সেবা নির্বাচন করুন।',
      errorEn: 'Please select a service.',
    };
  }
  if (preferredDate.length < 4) {
    return {
      ok: false,
      errorBn: 'পছন্দের তারিখ নির্বাচন করুন।',
      errorEn: 'Please choose a preferred date.',
    };
  }

  return {
    ok: true,
    data: { parentName, childName, childAge, phone, serviceName, preferredDate, notes },
  };
}

export function buildWhatsAppUrl(whatsapp: string, text: string): string {
  const digits = whatsapp.replace(/\D/g, '');
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

export function sanitizeSlug(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s\-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80);
  return cleaned || `page-${Date.now()}`;
}

export function isSafeHref(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('#') || trimmed.startsWith('/')) return true;
  return /^(https?:|mailto:|tel:)/i.test(trimmed);
}

const VALID_NAV_TYPES = new Set(['home', 'section', 'page', 'url', 'none']);
const VALID_SUB_TYPES = new Set(['home', 'section', 'page', 'url']);

export function normalizeCustomPagePayload(
  input: Omit<CustomPage, 'id' | 'createdAt' | 'updatedAt' | 'updatedBy'>,
): Omit<CustomPage, 'id' | 'createdAt' | 'updatedAt' | 'updatedBy'> {
  const items: SectionItem[] = (input.items || []).slice(0, 24).map((item, idx) => ({
    id: sanitizeId(item.id || `block-${idx + 1}`),
    titleBn: clampStr(item.titleBn || '', 160),
    titleEn: clampStr(item.titleEn || '', 160),
    descBn: clampStr(item.descBn || '', 1200),
    descEn: clampStr(item.descEn || '', 1200),
    ...(item.imageUrl ? { imageUrl: clampStr(item.imageUrl, 500) } : {}),
  }));

  const blocksJson =
    typeof input.blocksJson === 'string' && input.blocksJson.length <= 120000
      ? input.blocksJson
      : undefined;

  const seoJson =
    typeof input.seoJson === 'string' && input.seoJson.length <= 2000
      ? input.seoJson
      : undefined;

  return {
    slug: sanitizeSlug(input.slug || input.titleEn || `page-${Date.now()}`),
    published: Boolean(input.published),
    titleBn: clampStr(input.titleBn || input.titleEn || 'নতুন পেইজ', 160),
    titleEn: clampStr(input.titleEn || input.titleBn || 'New Page', 160),
    subtitleBn: clampStr(input.subtitleBn || '', 500),
    subtitleEn: clampStr(input.subtitleEn || '', 500),
    bodyBn: clampStr(input.bodyBn || '', 8000),
    bodyEn: clampStr(input.bodyEn || '', 8000),
    imageUrl: clampStr(input.imageUrl || '', 500),
    ctaLabelBn: clampStr(input.ctaLabelBn || '', 60),
    ctaLabelEn: clampStr(input.ctaLabelEn || '', 60),
    ctaTarget: clampStr(input.ctaTarget || '', 300),
    items,
    ...(blocksJson !== undefined ? { blocksJson } : {}),
    ...(seoJson !== undefined ? { seoJson } : {}),
  };
}

export function normalizeNavMenuPayload(
  input: Omit<NavMenu, 'id' | 'createdAt' | 'updatedAt' | 'updatedBy'>,
): Omit<NavMenu, 'id' | 'createdAt' | 'updatedAt' | 'updatedBy'> {
  const linkType = VALID_NAV_TYPES.has(input.linkType) ? input.linkType : 'section';
  const children = (input.children || []).slice(0, 12).map((sub, idx) => ({
    id: sanitizeId(sub.id || `sub-${idx + 1}`),
    labelBn: clampStr(sub.labelBn || sub.labelEn || 'সাবমেনু', 40),
    labelEn: clampStr(sub.labelEn || sub.labelBn || 'Submenu', 40),
    linkType: (VALID_SUB_TYPES.has(sub.linkType) ? sub.linkType : 'section') as Exclude<NavMenu['linkType'], 'none'>,
    target: clampStr(sub.target || '', 300),
  }));

  return {
    order: Math.max(0, Math.min(100, Number.isFinite(input.order) ? Math.round(input.order) : 0)),
    visible: Boolean(input.visible),
    labelBn: clampStr(input.labelBn || input.labelEn || 'মেনু', 40),
    labelEn: clampStr(input.labelEn || input.labelBn || 'Menu', 40),
    linkType,
    target: clampStr(input.target || '', 300),
    children,
  };
}
