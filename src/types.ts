export type Language = 'bn' | 'en';

export type SectionType =
  | 'hero'
  | 'values'
  | 'services'
  | 'therapy_guide'
  | 'specialist'
  | 'breathing'
  | 'checklist'
  | 'booking'
  | 'custom_text'
  | 'faq'
  | 'testimonials'
  | 'cta_banner';

export type AccentTone =
  | 'blue'
  | 'sky'
  | 'green'
  | 'orange'
  | 'purple'
  | 'yellow'
  | 'navy';

export interface SectionItem {
  id: string;
  titleBn: string;
  titleEn: string;
  descBn: string;
  descEn: string;
  extraBn?: string;
  extraEn?: string;
  category?: string;
  accent?: AccentTone;
  imageUrl?: string;
}

export interface SiteSection {
  id: string;
  type: SectionType;
  order: number;
  visible: boolean;
  accent: AccentTone;
  navLabelBn?: string;
  navLabelEn?: string;
  titleBn: string;
  titleEn: string;
  subtitleBn: string;
  subtitleEn: string;
  bodyBn: string;
  bodyEn: string;
  ctaLabelBn: string;
  ctaLabelEn: string;
  ctaTarget: string;
  imageUrl: string;
  items: SectionItem[];
  createdAt?: unknown;
  updatedAt?: unknown;
  updatedBy?: string;
}

export interface SiteSettings {
  clinicNameBn: string;
  clinicNameEn: string;
  phone: string;
  whatsapp: string;
  email: string;
  addressBn: string;
  addressEn: string;
  hoursBn: string;
  hoursEn: string;
  defaultLang: Language;
  announcementBn: string;
  announcementEn: string;
  logoUrl?: string;
  bnDisplayFont?: string;
  bnBodyFont?: string;
  applyCustomToEnglish?: boolean;
  seeded: boolean;
  updatedAt?: unknown;
  updatedBy?: string;
}

export type FontFileFormat = 'woff2' | 'ttf' | 'otf';

export interface UploadedFontMeta {
  id: string;
  name: string;
  format: FontFileFormat;
  mimeType: string;
  chunkCount: number;
  byteSize: number;
  createdAt?: unknown;
  updatedBy?: string;
}

export interface FontPreset {
  key: string;
  label: string;
  family: string;
  googleParam: string;
  descBn: string;
  descEn: string;
  recommendedFor: 'display' | 'body' | 'both';
}

export type HeroMediaMode = 'images' | 'youtube';
export type HeroDeviceKey = 'desktop' | 'tablet' | 'mobile';
export type HeroObjectFit = 'cover' | 'contain';
export type HeroObjectPosition = 'center' | 'top' | 'bottom';

export interface HeroDeviceSlot {
  imageSource: string; // '', https://..., /..., or asset:<assetId>
  heightPx: number;
  objectFit: HeroObjectFit;
  objectPosition: HeroObjectPosition;
}

export interface HeroMediaConfig {
  mode: HeroMediaMode;
  youtubeVideoId: string;
  youtubeAutoplay: boolean;
  youtubeLoop: boolean;
  youtubeOverscan: number;
  showCaptionOverlay: boolean;
  captionTitleBn: string;
  captionTitleEn: string;
  captionSubtitleBn: string;
  captionSubtitleEn: string;
  desktop: HeroDeviceSlot;
  tablet: HeroDeviceSlot;
  mobile: HeroDeviceSlot;
  updatedAt?: unknown;
  updatedBy?: string;
}

export type TrackingEventName =
  | 'PageView'
  | 'ViewContent'
  | 'Contact'
  | 'Lead'
  | 'CompleteRegistration'
  | 'ScrollDepth';

export type TrackingConsentState = 'granted' | 'denied' | 'unset';

export interface TrackingConfig {
  pixelEnabled: boolean;
  pixelId: string;
  capiEnabled: boolean;
  advancedMatching: boolean;
  ga4Enabled: boolean;
  ga4MeasurementId: string;
  gtmEnabled: boolean;
  gtmContainerId: string;
  domainVerificationCode: string;
  serverGtmUrl: string;
  consentBannerEnabled: boolean;
  testModeEnabled: boolean;
  testEventCode: string;
  trackPageView: boolean;
  trackViewContent: boolean;
  trackContact: boolean;
  trackLead: boolean;
  trackChecklist: boolean;
  trackScrollDepth: boolean;
  updatedAt?: unknown;
  updatedBy?: string;
}

export interface TrackingHealthStatus {
  capiConfigured: boolean;
  hasEnvPixelId: boolean;
  hasServerGtmEnv: boolean;
  graphVersion: string;
  checked: boolean;
}

export interface TrackedEventLogItem {
  id: string;
  eventId: string;
  eventName: TrackingEventName;
  timestamp: number;
  browserSent: boolean;
  ga4Sent: boolean;
  serverSent: boolean;
  serverNote?: string;
  label?: string;
}

export interface TrackingUserMatchInput {
  phone?: string;
  email?: string;
  fullName?: string;
}

export type AppointmentStatus = 'pending' | 'confirmed' | 'completed' | 'cancelled';

export interface Appointment {
  id: string;
  parentName: string;
  childName: string;
  childAge: string;
  phone: string;
  serviceName: string;
  preferredDate: string;
  notes: string;
  status: AppointmentStatus;
  adminNotes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AdminRole {
  id: string;
  email: string;
  label: string;
  grantedBy: string;
  createdAt?: unknown;
}

export type NavLinkType = 'home' | 'section' | 'page' | 'url' | 'none';

export interface SubMenuItem {
  id: string;
  labelBn: string;
  labelEn: string;
  linkType: Exclude<NavLinkType, 'none'>;
  target: string;
}

export interface NavMenu {
  id: string;
  order: number;
  visible: boolean;
  labelBn: string;
  labelEn: string;
  linkType: NavLinkType;
  target: string;
  children: SubMenuItem[];
  createdAt?: unknown;
  updatedAt?: unknown;
  updatedBy?: string;
}

export interface CustomPage {
  id: string;
  slug: string;
  published: boolean;
  titleBn: string;
  titleEn: string;
  subtitleBn: string;
  subtitleEn: string;
  bodyBn: string;
  bodyEn: string;
  imageUrl: string;
  ctaLabelBn: string;
  ctaLabelEn: string;
  ctaTarget: string;
  items: SectionItem[];
  createdAt?: unknown;
  updatedAt?: unknown;
  updatedBy?: string;
}

export const SECTION_TYPE_LABELS: Record<
  SectionType,
  { bn: string; en: string; descBn: string; descEn: string }
> = {
  hero: {
    bn: 'হিরো ব্যানার',
    en: 'Hero Banner',
    descBn: 'মূল শিরোনাম, বার্তা ও প্রধান ছবি',
    descEn: 'Primary headline, welcome copy, and hero image',
  },
  values: {
    bn: 'মূল্যবোধ সেকশন',
    en: 'Our Values',
    descBn: 'ব্র্যান্ডের ৪টি মূল নীতি ও প্রতিশ্রুতি',
    descEn: 'Core brand principles and family care promise',
  },
  services: {
    bn: 'থেরাপি সেবাসমূহ',
    en: 'Therapy Services',
    descBn: 'সকল থেরাপি ও বিশেষ শিক্ষা সেবা',
    descEn: 'Full list of therapy and special education services',
  },
  therapy_guide: {
    bn: 'শিশু ও বয়স্ক থেরাপি গাইড',
    en: 'Pediatric & Adult Guide',
    descBn: 'যাদের জন্য স্পিচ ও ল্যাংগুয়েজ থেরাপি প্রয়োজন',
    descEn: 'Conditions supported for children and adults',
  },
  specialist: {
    bn: 'বিশেষজ্ঞ পরিচিতি',
    en: 'Specialist Profile',
    descBn: 'আহনাফ হাসান সোহাম ও টিম পরিচিতি',
    descEn: 'Lead clinician credentials and portrait',
  },
  breathing: {
    bn: 'মানসিক শান্তি ও শ্বাস গাইড',
    en: 'Parent Breathing Guide',
    descBn: 'অভিভাবকদের জন্য ইন্টারেক্টিভ ব্রিদিং টুল',
    descEn: 'Interactive calming breath exercise for parents',
  },
  checklist: {
    bn: 'বিকাশ চেকলিস্ট',
    en: 'Development Checklist',
    descBn: 'বয়সভিত্তিক শিশুর স্পিচ ও যোগাযোগ চেকলিস্ট',
    descEn: 'Age-based gentle speech & milestone checklist',
  },
  booking: {
    bn: 'অ্যাপয়েন্টমেন্ট বুকিং',
    en: 'Appointment Booking',
    descBn: 'অনলাইন বুকিং ফর্ম ও সরাসরি যোগাযোগ',
    descEn: 'Online consultation request form and direct contact',
  },
  custom_text: {
    bn: 'কাস্টম তথ্য / ছবি ব্লক',
    en: 'Custom Content & Media',
    descBn: 'যেকোনো নতুন ঘোষণা, টিপস বা ছবিসহ সেকশন',
    descEn: 'Flexible block for announcements, tips, or media',
  },
  faq: {
    bn: 'সাধারণ প্রশ্নোত্তর (FAQ)',
    en: 'FAQ Accordion',
    descBn: 'অভিভাবকদের সাধারণ প্রশ্ন ও সহজ উত্তর',
    descEn: 'Helpful Q&A accordion for parents',
  },
  testimonials: {
    bn: 'অভিভাবকদের অভিজ্ঞতা',
    en: 'Parent Stories',
    descBn: 'পরিবারের বাস্তব মতামত ও গল্প',
    descEn: 'Attributable family reflections and outcomes',
  },
  cta_banner: {
    bn: 'কল-টু-অ্যাকশন ব্যানার',
    en: 'Call-to-Action Banner',
    descBn: 'যোগাযোগ বা বুকিংয়ের জন্য শান্তিপূর্ণ ব্যানার',
    descEn: 'Focused banner inviting families to reach out',
  },
};

export const BOOTSTRAP_ADMIN_EMAIL = 'mdmonirahamedarfin@gmail.com';
