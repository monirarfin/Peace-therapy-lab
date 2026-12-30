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
  blocksJson?: string;
  seoJson?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
  updatedBy?: string;
}

export interface PageSeoConfig {
  metaTitleBn: string;
  metaTitleEn: string;
  metaDescBn: string;
  metaDescEn: string;
  ogImageUrl: string;
  noIndex: boolean;
}

export interface PageRevisionSnapshot {
  id: string;
  titleBn: string;
  titleEn: string;
  subtitleBn?: string;
  subtitleEn?: string;
  blocksJson: string;
  seoJson?: string;
  note?: string;
  createdAt?: unknown;
  createdBy: string;
  createdByEmail?: string;
}

export type PageBlockType =
  | 'rich_text'
  | 'image'
  | 'video_gallery'
  | 'table'
  | 'split_media'
  | 'callout'
  | 'faq'
  | 'cta'
  | 'divider';

export type BlockWidth = 'narrow' | 'medium' | 'wide' | 'full';
export type BlockShadow = 'none' | 'soft' | 'medium';
export type TextAlignMode = 'left' | 'center' | 'right' | 'justify';

export interface BlockStyle {
  paddingTop: number;
  paddingBottom: number;
  paddingX: number;
  marginTop: number;
  marginBottom: number;
  maxWidth: BlockWidth;
  bgColor: string; // 'transparent' | hex
  borderColor: string; // 'transparent' | hex
  borderRadius: number; // 0..32
  shadow: BlockShadow;
}

export interface TypographyStyle {
  fontKey: string; // '' (inherit) | preset key | custom:<fontId>
  fontSizePx: number; // 12..64
  fontWeight: number; // 400..800
  lineHeight: number; // 1.1..2.4
  letterSpacingEm: number; // -0.04..0.15
  textAlign: TextAlignMode;
  textColor: string; // '' (inherit) | hex
}

export interface RichInlineSpan {
  text: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strike?: boolean;
  color?: string;
  highlight?: string;
  href?: string;
}

export interface RichParagraphNode {
  kind: 'p' | 'h2' | 'h3' | 'quote' | 'ul' | 'ol';
  spans: RichInlineSpan[];
  items?: RichInlineSpan[][]; // For ul/ol lists
}

export interface ImageConfig {
  source: string; // '', https://..., /..., or pageasset:<assetId>
  alt: string;
  captionBn: string;
  captionEn: string;
  widthPercent: number; // 25..100
  aspectRatio: 'auto' | '16/9' | '4/3' | '1/1' | '21/9' | 'fixed';
  fixedHeightPx: number; // 160..720
  objectFit: 'cover' | 'contain';
  objectPosition: 'top' | 'center' | 'bottom';
  borderRadius: number; // 0..32
  shadow: BlockShadow;
  brightness: number; // 70..130
  contrast: number; // 80..130
  saturation: number; // 0..150
  align: 'left' | 'center' | 'right';
}

export interface TableColumnDef {
  id: string;
  labelBn: string;
  labelEn: string;
  align: 'left' | 'center' | 'right';
}

export interface TableRowDef {
  id: string;
  cellsBn: string[];
  cellsEn: string[];
  highlight?: boolean;
}

export interface TableConfig {
  titleBn: string;
  titleEn: string;
  subtitleBn: string;
  subtitleEn: string;
  styleVariant: 'minimal' | 'striped' | 'bordered' | 'elevated';
  headerTone: 'navy' | 'blue' | 'sky' | 'green' | 'orange';
  density: 'compact' | 'comfortable' | 'spacious';
  searchable: boolean;
  stickyFirstCol: boolean;
  columns: TableColumnDef[];
  rows: TableRowDef[];
}

export interface FaqEntry {
  id: string;
  qBn: string;
  qEn: string;
  aBn: string;
  aEn: string;
}

export interface PageBlock {
  id: string;
  type: PageBlockType;
  visible: boolean;
  style: BlockStyle;
  // rich_text & split_media text
  typography?: TypographyStyle;
  richBn?: RichParagraphNode[];
  richEn?: RichParagraphNode[];
  // image & split_media image
  image?: ImageConfig;
  // split_media layout
  splitLayout?: 'image-left' | 'image-right';
  splitRatio?: '40-60' | '50-50' | '60-40';
  // callout
  calloutTone?: 'info' | 'calm' | 'warm' | 'note' | 'neutral';
  calloutTitleBn?: string;
  calloutTitleEn?: string;
  // table
  table?: TableConfig;
  // faq
  faqTitleBn?: string;
  faqTitleEn?: string;
  faqs?: FaqEntry[];
  // cta (also optional inside split_media)
  ctaTitleBn?: string;
  ctaTitleEn?: string;
  ctaSubtitleBn?: string;
  ctaSubtitleEn?: string;
  ctaLabelBn?: string;
  ctaLabelEn?: string;
  ctaTarget?: string;
  ctaVariant?: 'primary' | 'outline' | 'soft';
  ctaAlign?: 'left' | 'center' | 'right';
  // divider
  dividerHeightPx?: number;
  dividerLineStyle?: 'none' | 'solid' | 'dashed' | 'gradient';
  dividerColor?: string;
  // video_gallery
  videoGallery?: VideoGalleryConfig;
}

export interface VideoGalleryItem {
  id: string;
  youtubeVideoId: string;
  titleBn: string;
  titleEn: string;
  descBn: string;
  descEn: string;
}

export interface VideoGalleryConfig {
  titleBn: string;
  titleEn: string;
  subtitleBn: string;
  subtitleEn: string;
  columns: 1 | 2 | 3;
  items: VideoGalleryItem[];
}

/* ---------- Telehealth (Agora + SSLCommerz + RBAC + AI Research Notes) ---------- */

export interface TelehealthConfig {
  agoraEnabled: boolean;
  agoraAppId: string;
  sslcommerzEnabled: boolean;
  sslcommerzMode: 'sandbox' | 'live';
  currency: 'BDT' | 'USD';
  aiAssistantEnabled: boolean;
  videoTestMode?: boolean;
  defaultDurationMin: number;
  platformFeePercent?: number;
  instructionsBn: string;
  instructionsEn: string;
  updatedAt?: unknown;
  updatedBy?: string;
}

export interface TelehealthHealthStatus {
  agoraCertificateConfigured: boolean;
  sslcommerzConfigured: boolean;
  sslcommerzIsLive: boolean;
  aiConfigured: boolean;
  checked: boolean;
}

export type UserRoleType = 'patient' | 'therapist' | 'doctor';
export type ApprovalStatus = 'approved' | 'pending' | 'declined';

export interface UserProfile {
  uid: string;
  role: UserRoleType;
  fullName: string;
  phone: string;
  email: string;
  childName?: string;
  childAge?: string;
  specialty?: string;
  regNo?: string;
  approvalStatus: ApprovalStatus;
  linkedTherapistId?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TherapistProfile {
  id: string;
  therapistUid: string;
  email: string;
  phone?: string;
  clinicianType?: 'therapist' | 'doctor';
  regNo?: string;
  nameBn: string;
  nameEn: string;
  specialtyBn: string;
  specialtyEn: string;
  credentialsBn: string;
  credentialsEn: string;
  bioBn: string;
  bioEn: string;
  photoUrl: string;
  feeBdt: number;
  durationMin: number;
  experienceYears: number;
  availabilityBn: string;
  availabilityEn: string;
  active: boolean;
  order: number;
  createdAt?: unknown;
  updatedAt?: unknown;
  updatedBy?: string;
}

export type TelehealthPaymentStatus = 'pending' | 'paid' | 'failed' | 'cancelled' | 'refunded';
export type TelehealthSessionStatus =
  | 'awaiting_payment'
  | 'confirmed'
  | 'in_progress'
  | 'completed'
  | 'cancelled';

export interface TelehealthSession {
  id: string;
  patientUid: string;
  patientEmail: string;
  patientName: string;
  childName: string;
  childAge: string;
  phone: string;
  concernNotes: string;
  therapistId: string;
  therapistUid: string;
  therapistEmail?: string;
  therapistPhone?: string;
  therapistNameBn: string;
  therapistNameEn: string;
  scheduledAt: string;
  slotId?: string;
  durationMin: number;
  feeBdt: number;
  currency: 'BDT' | 'USD';
  channelName: string;
  paymentStatus: TelehealthPaymentStatus;
  paymentMethod: string;
  tranId: string;
  valId: string;
  status: TelehealthSessionStatus;
  prescriptionApproved: boolean;
  rescheduleStatus?: 'none' | 'requested' | 'approved' | 'declined';
  requestedSlot?: string;
  rescheduleReason?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TherapistSlot {
  id: string;
  therapistId: string;
  therapistUid: string;
  therapistEmail: string;
  dateStr: string; // YYYY-MM-DD
  timeStr: string; // HH:mm
  isoSlot: string; // YYYY-MM-DDTHH:mm
  durationMin: number;
  status: 'open' | 'booked' | 'blocked';
  bookedSessionId: string;
  bookedByUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type HomeExerciseCategory = 'speech' | 'sensory' | 'motor' | 'behavior' | 'social';

export interface HomeExercise {
  id: string;
  therapistId: string;
  titleBn: string;
  titleEn: string;
  category: HomeExerciseCategory;
  targetAge: string;
  durationMin: number;
  instructionsBn: string;
  instructionsEn: string;
  mediaUrl: string;
  createdByUid: string;
  createdByEmail: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AssignedExercise {
  id: string;
  exerciseId: string;
  titleBn: string;
  titleEn: string;
  category: HomeExerciseCategory;
  instructionsBn: string;
  instructionsEn: string;
  mediaUrl: string;
  frequencyNote: string;
  assignedByUid: string;
  assignedByName: string;
  assignedAt?: unknown;
}

export interface PracticeChecklistItem {
  id: string;
  label: string;
  doneToday: boolean;
  lastCheckedDate?: string; // YYYY-MM-DD
  streak: number;
}

export interface ChildProgressEntry {
  id: string;
  date: string; // YYYY-MM-DD
  rating: number; // 1..5
  note: string;
}

export interface ChildProfile {
  patientUid: string;
  childName: string;
  ageText: string;
  primaryGoals: string;
  communicationNotes: string;
  dailyChecklist: PracticeChecklistItem[];
  progressNotes: ChildProgressEntry[];
  updatedAt?: unknown;
}

export interface SessionFollowUpMessage {
  id: string;
  senderUid: string;
  senderRole: 'patient' | 'therapist' | 'admin';
  senderName: string;
  text: string;
  createdAt?: unknown;
}

export interface ResearchCitation {
  title: string;
  url: string;
  source?: string;
}

export interface ClinicalPlanIntervention {
  title: string;
  frequency: string;
  homeActivity: string;
  evidenceNote: string;
}

export interface ClinicalActionPlan {
  clinicalImpression: string;
  recommendedInterventions: ClinicalPlanIntervention[];
  expectedTimelineRange: string;
  milestoneCheckpoints: string[];
  parentGuidance: string[];
  redFlagsToEscalate: string[];
  disclaimer: string;
}

export interface SessionClinicalNote {
  transcriptText?: string;
  aiSummaryBn?: string;
  aiSummaryEn?: string;
  actionPlanJson?: string;
  citationsJson?: string;
  therapistFinalNote?: string;
  soapSubjective?: string;
  soapObjective?: string;
  soapAssessment?: string;
  soapPlan?: string;
  approved: boolean;
  approvedAt?: unknown;
  approvedBy?: string;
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
