import { useState } from 'react';
import {
  ArrowRight,
  Heart,
  ShieldCheck,
  Users,
  Sun,
  MessageCircle,
  Globe,
  FileText,
  ChevronDown,
  ChevronUp,
  Award,
  Building2,
  Stethoscope,
  Sparkles,
  AudioWaveform,
  Utensils,
  HandHeart,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { ASSETS, SERVICE_DEFAULT_IMAGES } from '../../data/defaultContent';
import { buildWhatsAppUrl } from '../../lib/validation';
import type { AccentTone, SiteSection } from '../../types';

const ACCENT_ICON_COLORS: Record<AccentTone, string> = {
  blue: 'text-[#2563EB] bg-[#EFF6FF]',
  sky: 'text-[#0284C7] bg-[#F0F9FF]',
  green: 'text-[#16A34A] bg-[#F0FDF4]',
  orange: 'text-[#EA580C] bg-[#FFF7ED]',
  purple: 'text-[#7C3AED] bg-[#F5F3FF]',
  yellow: 'text-[#CA8A04] bg-[#FEFCE8]',
  navy: 'text-[#12366A] bg-[#EEF5FB]',
};

export function SafeImage({
  src,
  alt,
  className,
  fallbackTitle,
}: {
  src: string;
  alt: string;
  className?: string;
  fallbackTitle: string;
}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#E6F1FC] to-[#F4F9FD] text-[#12366A] p-8 text-center ${className || ''}`}
      >
        <Heart className="w-8 h-8 text-[#0EA5E9] mb-3" />
        <p className="text-sm font-medium">{fallbackTitle}</p>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
      loading="eager"
    />
  );
}

export function HeroSection({
  section,
  onBook,
}: {
  section: SiteSection;
  onBook: (service?: string) => void;
}) {
  const { lang, setLang, settings, isAdmin, user, signIn, setAdminDrawerOpen } = useApp();
  const waHref = buildWhatsAppUrl(
    settings.whatsapp,
    lang === 'bn'
      ? 'আসসালামু আলাইকুম, আমি পিস থেরাপি ল্যাবে অ্যাপয়েন্টমেন্ট সম্পর্কে জানতে চাই।'
      : 'Hello Peace Therapy Lab, I would like to ask about an appointment.',
  );

  const stats = section.items.slice(0, 4);

  return (
    <section id={section.id} className="pt-8 sm:pt-12 pb-12 sm:pb-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Quiet utility bar inside hero — keeps top header strictly 3 zones */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-6 mb-8 border-b border-[#DCE7F2]/80">
          <p className="text-xs sm:text-sm text-[#5F738D]">
            {lang === 'bn'
              ? 'শিশু বিকাশ ও বিশেষ শিক্ষা কেন্দ্র · ঢাকা, বাংলাদেশ'
              : 'Child Development & Special Education · Peace of Mind for Families'}
          </p>

          <div className="flex flex-wrap items-center gap-2.5">
            <div
              role="group"
              aria-label="Language switch"
              className="inline-flex items-center p-0.5 rounded-lg bg-[#EAF2FA]"
            >
              <button
                type="button"
                onClick={() => setLang('bn')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap min-h-[34px] ${
                  lang === 'bn'
                    ? 'bg-white text-[#12366A] shadow-xs'
                    : 'text-[#5F738D] hover:text-[#12366A]'
                }`}
              >
                <Globe className="w-3.5 h-3.5 text-[#2563EB]" />
                বাংলা
              </button>
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap min-h-[34px] ${
                  lang === 'en'
                    ? 'bg-white text-[#12366A] shadow-xs'
                    : 'text-[#5F738D] hover:text-[#12366A]'
                }`}
              >
                English
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                if (isAdmin || user) {
                  setAdminDrawerOpen(true);
                } else {
                  void signIn();
                }
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                isAdmin
                  ? 'bg-[#12366A] border-[#12366A] text-white hover:bg-[#1B4A8E]'
                  : 'bg-white border-[#DCE7F2] text-[#12366A] hover:border-[#2563EB] hover:text-[#2563EB]'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              {isAdmin
                ? lang === 'bn'
                  ? 'অ্যাডমিন প্যানেল'
                  : 'Admin Console'
                : lang === 'bn'
                  ? 'অ্যাডমিন লগইন'
                  : 'Admin Login'}
            </button>
          </div>
        </div>

        {/* Balanced 2-column Hero split */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-center py-2 lg:py-6">
            <h1 className="text-[clamp(2rem,4.2vw,3.5rem)] font-bold leading-[1.18] tracking-tight text-[#12366A] text-balance mb-5">
              {lang === 'bn' ? section.titleBn : section.titleEn}
            </h1>

            <p className="text-base sm:text-lg text-[#334863] leading-[1.7] max-w-2xl mb-4">
              {lang === 'bn' ? section.subtitleBn : section.subtitleEn}
            </p>

            {(section.bodyBn || section.bodyEn) && (
              <p
                className="text-sm font-medium text-[#0284C7] mb-8"
                style={{ fontFamily: 'var(--font-en)' }}
              >
                {lang === 'bn' ? section.bodyBn : section.bodyEn}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-3.5">
              <button
                type="button"
                onClick={() => onBook()}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 min-h-[48px] rounded-xl bg-[#2563EB] text-white text-sm sm:text-base font-medium hover:bg-[#1D4ED8] active:scale-[0.99] transition-all cursor-pointer whitespace-nowrap"
              >
                {lang === 'bn'
                  ? section.ctaLabelBn || 'অ্যাপয়েন্টমেন্ট নিন'
                  : section.ctaLabelEn || 'Book Appointment'}
                <ArrowRight className="w-4 h-4" />
              </button>

              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[48px] rounded-xl bg-white border border-[#DCE7F2] text-[#12366A] text-sm sm:text-base font-medium hover:bg-[#F0FDF4] hover:border-[#BBF7D0] hover:text-[#15803D] transition-colors whitespace-nowrap"
              >
                <MessageCircle className="w-4 h-4 text-[#16A34A]" />
                {lang === 'bn' ? 'হোয়াটসঅ্যাপে কথা বলুন' : 'WhatsApp Consultation'}
              </a>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="h-full min-h-[340px] lg:min-h-[440px] rounded-3xl overflow-hidden bg-white border border-[#DCE7F2] p-2">
              <div className="relative h-full w-full rounded-[16px] overflow-hidden">
                <SafeImage
                  src={section.imageUrl || ASSETS.specialistPortrait}
                  alt={
                    lang === 'bn'
                      ? 'আহনাফ হাসান সোহাম একটি শিশুর সাথে'
                      : 'Ahnaf Hasan Shoham smiling with a child'
                  }
                  fallbackTitle="Peace Therapy Lab"
                  className="w-full h-full object-cover object-top"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#12366A]/85 via-[#12366A]/35 to-transparent p-5 pt-16">
                  <p className="text-sm font-semibold text-white">
                    {lang === 'bn' ? 'আহনাফ হাসান সোহাম' : 'Ahnaf Hasan Shoham'}
                  </p>
                  <p className="text-xs text-white/85 mt-0.5">
                    {lang === 'bn'
                      ? 'শ্রবণ, বাক ও ভাষা বৈকল্য বিশেষজ্ঞ'
                      : 'Audiologist & Speech-Language Pathologist'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Full-width 4-column trust strip beneath the 2-column hero split */}
        {stats.length > 0 && (
          <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border-t border-b border-[#DCE7F2] bg-white/80 rounded-2xl overflow-hidden">
            {stats.map((item, idx) => (
              <div
                key={item.id}
                className={`p-5 sm:p-6 ${
                  idx !== stats.length - 1
                    ? 'border-b sm:border-b-0 sm:odd:border-r lg:border-r border-[#DCE7F2]'
                    : ''
                } ${idx >= 2 ? 'sm:border-t lg:border-t-0 border-[#DCE7F2]' : ''}`}
              >
                <p className="text-base font-semibold text-[#12366A] tabular-nums">
                  {lang === 'bn' ? item.titleBn : item.titleEn}
                </p>
                <p className="text-xs sm:text-sm text-[#5F738D] mt-1 leading-relaxed">
                  {lang === 'bn' ? item.descBn : item.descEn}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

export function ValuesSection({ section }: { section: SiteSection }) {
  const { lang } = useApp();
  const icons = [Heart, ShieldCheck, Users, Sun];

  return (
    <section id={section.id} className="py-14 sm:py-20 bg-white border-y border-[#DCE7F2]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mb-10">
          <h2 className="text-2xl sm:text-3xl font-bold text-[#12366A] text-balance">
            {lang === 'bn' ? section.titleBn : section.titleEn}
          </h2>
          {(section.subtitleBn || section.subtitleEn) && (
            <p className="text-sm sm:text-base text-[#5F738D] leading-relaxed mt-3">
              {lang === 'bn' ? section.subtitleBn : section.subtitleEn}
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          {section.items.map((item, idx) => {
            const Icon = icons[idx % icons.length];
            const accentClass = ACCENT_ICON_COLORS[item.accent || 'blue'];
            return (
              <div key={item.id} className="pt-5 border-t border-[#DCE7F2]">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center mb-4 ${accentClass}`}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="text-base font-semibold text-[#12366A] mb-2">
                  {lang === 'bn' ? item.titleBn : item.titleEn}
                </h3>
                <p className="text-sm text-[#5F738D] leading-[1.65]">
                  {lang === 'bn' ? item.descBn : item.descEn}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function ServiceFallbackVisual({
  id,
  accent,
  title,
}: {
  id: string;
  accent: AccentTone;
  title: string;
}) {
  const palette: Record<AccentTone, { bg: string; iconBg: string; iconColor: string; ring: string }> = {
    blue: { bg: 'from-[#EFF6FF] to-[#DBEAFE]/70', iconBg: 'bg-white', iconColor: 'text-[#2563EB]', ring: 'border-[#BFDBFE]' },
    sky: { bg: 'from-[#F0F9FF] to-[#E0F2FE]/80', iconBg: 'bg-white', iconColor: 'text-[#0284C7]', ring: 'border-[#BAE6FD]' },
    green: { bg: 'from-[#F0FDF4] to-[#DCFCE7]/80', iconBg: 'bg-white', iconColor: 'text-[#16A34A]', ring: 'border-[#BBF7D0]' },
    orange: { bg: 'from-[#FFF7ED] to-[#FFEDD5]/80', iconBg: 'bg-white', iconColor: 'text-[#EA580C]', ring: 'border-[#FED7AA]' },
    purple: { bg: 'from-[#F5F3FF] to-[#EDE9FE]/80', iconBg: 'bg-white', iconColor: 'text-[#7C3AED]', ring: 'border-[#DDD6FE]' },
    yellow: { bg: 'from-[#FEFCE8] to-[#FEF9C3]/80', iconBg: 'bg-white', iconColor: 'text-[#CA8A04]', ring: 'border-[#FEF08A]' },
    navy: { bg: 'from-[#EEF5FB] to-[#DCE7F2]/80', iconBg: 'bg-white', iconColor: 'text-[#12366A]', ring: 'border-[#CBD5E1]' },
  };
  const p = palette[accent] || palette.blue;
  const Icon =
    id === 'srv-08'
      ? AudioWaveform
      : id === 'srv-09'
        ? Utensils
        : id === 'srv-10'
          ? HandHeart
          : Sparkles;

  return (
    <div
      className={`w-full h-full bg-gradient-to-br ${p.bg} flex flex-col items-center justify-center p-6 text-center relative overflow-hidden`}
    >
      <div className="w-24 h-24 rounded-full bg-white/45 absolute -top-6 -right-6" aria-hidden="true" />
      <div className="w-20 h-20 rounded-full bg-white/40 absolute -bottom-6 -left-6" aria-hidden="true" />
      <div className={`relative z-10 w-14 h-14 rounded-2xl ${p.iconBg} border ${p.ring} flex items-center justify-center mb-3 shadow-xs`}>
        <Icon className={`w-7 h-7 ${p.iconColor}`} />
      </div>
      <p className="relative z-10 text-xs font-medium text-[#334863] line-clamp-1 max-w-[85%]">
        {title}
      </p>
    </div>
  );
}

export function ServicesSection({
  section,
  onBook,
}: {
  section: SiteSection;
  onBook: (service?: string) => void;
}) {
  const { lang } = useApp();

  return (
    <section id={section.id} className="py-16 sm:py-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
          <div className="max-w-2xl">
            <h2 className="text-2xl sm:text-3xl font-bold text-[#12366A] text-balance">
              {lang === 'bn' ? section.titleBn : section.titleEn}
            </h2>
            {(section.subtitleBn || section.subtitleEn) && (
              <p className="text-sm sm:text-base text-[#5F738D] leading-relaxed mt-3">
                {lang === 'bn' ? section.subtitleBn : section.subtitleEn}
              </p>
            )}
          </div>
          {section.ctaLabelBn || section.ctaLabelEn ? (
            <button
              type="button"
              onClick={() => onBook()}
              className="self-start md:self-auto inline-flex items-center gap-2 text-sm font-medium text-[#2563EB] hover:text-[#1D4ED8] transition-colors whitespace-nowrap min-h-[44px] cursor-pointer"
            >
              {lang === 'bn' ? section.ctaLabelBn : section.ctaLabelEn}
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : null}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {section.items.map((item, idx) => {
            const title = lang === 'bn' ? item.titleBn : item.titleEn;
            const desc = lang === 'bn' ? item.descBn : item.descEn;
            const number = String(idx + 1).padStart(2, '0');
            const isFeatured = idx === 0;
            const accent = item.accent || 'blue';
            const numColor = ACCENT_ICON_COLORS[accent];
            const photoUrl = item.imageUrl || SERVICE_DEFAULT_IMAGES[item.id] || '';

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onBook(title)}
                className={`group text-left bg-white border border-[#DCE7F2] hover:border-[#93C5FD] rounded-2xl overflow-hidden transition-all flex flex-col cursor-pointer ${
                  isFeatured ? 'sm:col-span-2 lg:col-span-2 lg:grid lg:grid-cols-12' : ''
                }`}
              >
                {/* Visual photo frame */}
                <div
                  className={`relative overflow-hidden bg-[#EEF5FB] ${
                    isFeatured
                      ? 'aspect-[4/3] lg:aspect-auto lg:h-full lg:col-span-6'
                      : 'aspect-[4/3] w-full'
                  }`}
                >
                  {photoUrl ? (
                    <SafeImage
                      src={photoUrl}
                      alt={title}
                      fallbackTitle={title}
                      className="w-full h-full object-cover object-top group-hover:scale-[1.03] transition-transform duration-300"
                    />
                  ) : (
                    <ServiceFallbackVisual id={item.id} accent={accent} title={title} />
                  )}
                </div>

                {/* Card content */}
                <div
                  className={`p-5 sm:p-6 flex flex-col justify-between flex-1 ${
                    isFeatured ? 'lg:col-span-6 lg:p-7' : ''
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-3 mb-3">
                      <span
                        className={`text-xs font-semibold px-2.5 py-1 rounded-md tabular-nums ${numColor}`}
                        style={{ fontFamily: 'var(--font-en)' }}
                      >
                        {number}
                      </span>
                      <ArrowRight className="w-4 h-4 text-[#94A3B8] group-hover:text-[#2563EB] group-hover:translate-x-0.5 transition-all" />
                    </div>
                    <h3
                      className={`font-semibold text-[#12366A] mb-2 ${
                        isFeatured ? 'text-lg sm:text-xl' : 'text-base'
                      }`}
                    >
                      {title}
                    </h3>
                    <p className="text-sm text-[#5F738D] leading-[1.65]">
                      {desc}
                    </p>
                  </div>

                  <p className="mt-5 text-xs font-medium text-[#2563EB]">
                    {lang === 'bn' ? 'এই সেবার জন্য বুক করুন' : 'Request this service'}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export function TherapyGuideSection({
  section,
  onBook,
}: {
  section: SiteSection;
  onBook: (service?: string) => void;
}) {
  const { lang } = useApp();
  const [tab, setTab] = useState<'pediatric' | 'adult'>('pediatric');
  const [showFlyer, setShowFlyer] = useState(false);

  const pediatric = section.items.filter((i) => !i.category || i.category === 'pediatric');
  const adultNeuro = section.items.filter((i) => i.category === 'adult-neuro');
  const adultMental = section.items.filter((i) => i.category === 'adult-mental');

  return (
    <section id={section.id} className="py-16 sm:py-24 bg-[#EEF5FB]/70 border-y border-[#DCE7F2]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          {/* Left overview */}
          <div className="lg:col-span-5">
            <h2 className="text-2xl sm:text-3xl font-bold text-[#12366A] text-balance mb-4">
              {lang === 'bn' ? section.titleBn : section.titleEn}
            </h2>
            <p className="text-sm sm:text-base text-[#334863] leading-[1.7] mb-4">
              {lang === 'bn' ? section.subtitleBn : section.subtitleEn}
            </p>
            {(section.bodyBn || section.bodyEn) && (
              <p className="text-sm text-[#5F738D] leading-[1.7] mb-7">
                {lang === 'bn' ? section.bodyBn : section.bodyEn}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() =>
                  onBook(
                    lang === 'bn'
                      ? 'স্পিচ অ্যান্ড ল্যাংগুয়েজ থেরাপি'
                      : 'Speech & Language Therapy',
                  )
                }
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] rounded-xl bg-[#12366A] text-white text-sm font-medium hover:bg-[#1B4A8E] transition-colors cursor-pointer whitespace-nowrap"
              >
                {lang === 'bn'
                  ? section.ctaLabelBn || 'বিশেষজ্ঞের পরামর্শ নিন'
                  : section.ctaLabelEn || 'Request Assessment'}
                <ArrowRight className="w-4 h-4" />
              </button>

              {section.imageUrl && (
                <button
                  type="button"
                  onClick={() => setShowFlyer((v) => !v)}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-white border border-[#DCE7F2] text-sm font-medium text-[#12366A] hover:bg-[#F8FBFE] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <FileText className="w-4 h-4 text-[#2563EB]" />
                  {showFlyer
                    ? lang === 'bn'
                      ? 'ফ্লায়ার বন্ধ করুন'
                      : 'Hide Reference Flyer'
                    : lang === 'bn'
                      ? 'মূল বাংলা গাইড ফ্লায়ার'
                      : 'View Original Flyer'}
                  {showFlyer ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                </button>
              )}
            </div>

            {showFlyer && section.imageUrl && (
              <div className="mt-6 rounded-2xl overflow-hidden border border-[#DCE7F2] bg-white p-2">
                <SafeImage
                  src={section.imageUrl}
                  alt={
                    lang === 'bn'
                      ? 'স্পিচ এ্যান্ড ল্যাংগুয়েজ থেরাপি চিকিৎসা ব্যবস্থা ফ্লায়ার'
                      : 'Speech and Language Therapy reference flyer'
                  }
                  fallbackTitle={lang === 'bn' ? 'বাংলা গাইড ফ্লায়ার' : 'Clinical Flyer'}
                  className="w-full h-auto rounded-xl object-contain"
                />
              </div>
            )}
          </div>

          {/* Right interactive tabbed conditions */}
          <div className="lg:col-span-7 bg-white border border-[#DCE7F2] rounded-2xl p-6 sm:p-8">
            <div
              role="tablist"
              className="inline-flex p-1 rounded-xl bg-[#EEF5FB] mb-6 w-full sm:w-auto"
            >
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'pediatric'}
                onClick={() => setTab('pediatric')}
                className={`flex-1 sm:flex-none px-5 py-2.5 min-h-[42px] text-sm font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                  tab === 'pediatric'
                    ? 'bg-white text-[#12366A] shadow-xs'
                    : 'text-[#5F738D] hover:text-[#12366A]'
                }`}
              >
                {lang === 'bn' ? '০১. শিশুদের ক্ষেত্রে' : '01. For Children'}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'adult'}
                onClick={() => setTab('adult')}
                className={`flex-1 sm:flex-none px-5 py-2.5 min-h-[42px] text-sm font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                  tab === 'adult'
                    ? 'bg-white text-[#12366A] shadow-xs'
                    : 'text-[#5F738D] hover:text-[#12366A]'
                }`}
              >
                {lang === 'bn' ? '০২. বয়স্কদের ক্ষেত্রে' : '02. For Adults'}
              </button>
            </div>

            {tab === 'pediatric' ? (
              <ul className="divide-y divide-[#EEF5FB]">
                {pediatric.map((item, idx) => (
                  <li
                    key={item.id}
                    className="py-3.5 flex items-start gap-3.5 text-sm sm:text-base text-[#12366A]"
                  >
                    <span
                      className="text-xs font-medium text-[#2563EB] mt-1 tabular-nums w-6 shrink-0"
                      style={{ fontFamily: 'var(--font-en)' }}
                    >
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span className="leading-relaxed">
                      {lang === 'bn' ? item.titleBn : item.titleEn}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="space-y-8">
                <div>
                  <h3 className="text-sm font-semibold text-[#12366A] pb-3 border-b border-[#DCE7F2] mb-2">
                    {lang === 'bn' ? 'স্নায়ুরোগ সম্বন্ধীয় (Neurological)' : 'Neurological Conditions'}
                  </h3>
                  <ul className="divide-y divide-[#EEF5FB]">
                    {adultNeuro.map((item, idx) => (
                      <li
                        key={item.id}
                        className="py-3 flex items-start gap-3.5 text-sm sm:text-base text-[#334863]"
                      >
                        <span
                          className="text-xs font-medium text-[#0284C7] mt-1 tabular-nums w-6 shrink-0"
                          style={{ fontFamily: 'var(--font-en)' }}
                        >
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <span>{lang === 'bn' ? item.titleBn : item.titleEn}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {adultMental.length > 0 && (
                  <div>
                    <h3 className="text-sm font-semibold text-[#12366A] pb-3 border-b border-[#DCE7F2] mb-2">
                      {lang === 'bn'
                        ? 'মানসিক স্বাস্থ্য সংক্রান্ত (Mental Health Support)'
                        : 'Mental Health Communication Support'}
                    </h3>
                    <ul className="divide-y divide-[#EEF5FB]">
                      {adultMental.map((item, idx) => (
                        <li
                          key={item.id}
                          className="py-3 flex items-start gap-3.5 text-sm sm:text-base text-[#334863]"
                        >
                          <span
                            className="text-xs font-medium text-[#7C3AED] mt-1 tabular-nums w-6 shrink-0"
                            style={{ fontFamily: 'var(--font-en)' }}
                          >
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          <span>{lang === 'bn' ? item.titleBn : item.titleEn}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

export function SpecialistSection({
  section,
  onBook,
}: {
  section: SiteSection;
  onBook: (service?: string) => void;
}) {
  const { lang } = useApp();
  const icons = [Award, Building2, Stethoscope];

  return (
    <section id={section.id} className="py-16 sm:py-24 bg-white border-b border-[#DCE7F2]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-stretch">
          <div className="lg:col-span-5">
            <div className="h-full min-h-[340px] rounded-3xl overflow-hidden bg-[#F6FAFD] border border-[#DCE7F2]">
              <SafeImage
                src={section.imageUrl || ASSETS.specialistPortrait}
                alt={lang === 'bn' ? section.titleBn : section.titleEn}
                fallbackTitle={lang === 'bn' ? section.titleBn : section.titleEn}
                className="w-full h-full object-cover object-top"
              />
            </div>
          </div>

          <div className="lg:col-span-7 flex flex-col justify-center">
            <p className="text-xs font-medium text-[#0284C7] mb-2">
              {lang === 'bn' ? 'প্রধান বিশেষজ্ঞ · Peace Therapy Lab' : 'Lead Specialist · Peace Therapy Lab'}
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#12366A] mb-2">
              {lang === 'bn' ? section.titleBn : section.titleEn}
            </h2>
            <p className="text-sm sm:text-base font-medium text-[#334863] mb-5">
              {lang === 'bn' ? section.subtitleBn : section.subtitleEn}
            </p>
            <p className="text-sm sm:text-base text-[#5F738D] leading-[1.7] max-w-2xl mb-8">
              {lang === 'bn' ? section.bodyBn : section.bodyEn}
            </p>

            <div className="space-y-4 border-t border-[#DCE7F2] pt-6 mb-8">
              {section.items.map((item, idx) => {
                const Icon = icons[idx % icons.length];
                return (
                  <div key={item.id} className="flex items-start gap-3.5">
                    <div className="w-9 h-9 rounded-lg bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center shrink-0 mt-0.5">
                      <Icon className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-[#12366A]">
                        {lang === 'bn' ? item.titleBn : item.titleEn}
                      </p>
                      <p className="text-xs sm:text-sm text-[#5F738D] mt-0.5 leading-relaxed">
                        {lang === 'bn' ? item.descBn : item.descEn}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>

            <div>
              <button
                type="button"
                onClick={() =>
                  onBook(
                    lang === 'bn'
                      ? 'স্পিচ অ্যান্ড ল্যাংগুয়েজ থেরাপি'
                      : 'Speech & Language Therapy',
                  )
                }
                className="inline-flex items-center justify-center gap-2 px-6 py-3 min-h-[48px] rounded-xl bg-[#2563EB] text-white text-sm font-medium hover:bg-[#1D4ED8] transition-colors cursor-pointer whitespace-nowrap"
              >
                {lang === 'bn'
                  ? section.ctaLabelBn || 'সরাসরি অ্যাপয়েন্টমেন্ট নিন'
                  : section.ctaLabelEn || 'Schedule Consultation'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
