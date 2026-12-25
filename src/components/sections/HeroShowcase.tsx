import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Globe,
  MessageCircle,
  Pause,
  Phone,
  Play,
  ShieldCheck,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { ASSETS } from '../../data/defaultContent';
import { buildWhatsAppUrl } from '../../lib/validation';
import type { SiteSection } from '../../types';
import { Heart } from 'lucide-react';

function SlideImage({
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
        className={`w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#E6F1FC] to-[#F4F9FD] text-[#12366A] p-8 text-center ${className || ''}`}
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

interface HeroSlide {
  id: string;
  image: string;
  objectPosition: string;
  labelBn: string;
  labelEn: string;
  titleBn: string;
  titleEn: string;
  captionBn: string;
  captionEn: string;
}

const SLIDE_DURATION_MS = 6500;

export function HeroShowcase({
  section,
  onBook,
}: {
  section: SiteSection;
  onBook: (service?: string) => void;
}) {
  const {
    lang,
    setLang,
    settings,
    isAdmin,
    user,
    signIn,
    setAdminDrawerOpen,
    navigateTo,
    sections,
  } = useApp();

  const slides: HeroSlide[] = useMemo(
    () => [
      {
        id: 'sanctuary',
        image: ASSETS.heroSanctuary,
        objectPosition: 'object-center',
        labelBn: 'থেরাপি পরিবেশ',
        labelEn: 'Therapy Space',
        titleBn: 'শান্ত ও আলোঝলমলে থেরাপি পরিবেশ',
        titleEn: 'A Sunlit Sanctuary for Growth',
        captionBn: 'খেলাধুলা, ধৈর্য ও ভালোবাসার মাধ্যমে শিশুর স্বাভাবিক যোগাযোগ বিকাশ।',
        captionEn: 'Gentle, play-led speech and developmental sessions designed for comfort.',
      },
      {
        id: 'connection',
        image: ASSETS.heroJoyfulMoment,
        objectPosition: 'object-top',
        labelBn: 'পরিবার ও আনন্দ',
        labelEn: 'Family Joy',
        titleBn: 'প্রতিটি ছোট হাসি ও শব্দই বড় সাফল্য',
        titleEn: 'Celebrating Every Word & Smile',
        captionBn: 'অভিভাবকের অংশগ্রহণ ও সহজ হোম গাইডলাইনে শিশুর আত্মবিশ্বাস বৃদ্ধি।',
        captionEn: 'Practical home coaching that empowers parents alongside every milestone.',
      },
      {
        id: 'specialist',
        image: section.imageUrl || ASSETS.specialistPortrait,
        objectPosition: 'object-top',
        labelBn: 'প্রধান বিশেষজ্ঞ',
        labelEn: 'Lead Specialist',
        titleBn: 'আহনাফ হাসান সোহাম',
        titleEn: 'Ahnaf Hasan Shoham',
        captionBn: 'শ্রবণ, বাক ও ভাষা বৈকল্য বিশেষজ্ঞ · TalkTools USA সার্টিফায়েড',
        captionEn: 'Audiologist & Speech-Language Pathologist · TalkTools USA Certified',
      },
    ],
    [section.imageUrl],
  );

  const [activeSlide, setActiveSlide] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [parallax, setParallax] = useState({ x: 0, y: 0 });
  const stageRef = useRef<HTMLDivElement | null>(null);
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const handler = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  useEffect(() => {
    if (isPaused || reducedMotion) return;
    const timer = window.setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % slides.length);
    }, SLIDE_DURATION_MS);
    return () => window.clearInterval(timer);
  }, [isPaused, reducedMotion, slides.length]);

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (reducedMotion || e.pointerType !== 'mouse') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    setParallax({ x: nx * 10, y: ny * 8 });
  };

  const handlePointerLeave = () => {
    setParallax({ x: 0, y: 0 });
  };

  const goToSlide = (idx: number) => {
    setActiveSlide((idx + slides.length) % slides.length);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const diff = e.changedTouches[0].clientX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(diff) > 45) {
      goToSlide(diff < 0 ? activeSlide + 1 : activeSlide - 1);
    }
  };

  const waHref = buildWhatsAppUrl(
    settings.whatsapp,
    lang === 'bn'
      ? 'আসসালামু আলাইকুম, আমি পিস থেরাপি ল্যাবে অ্যাপয়েন্টমেন্ট সম্পর্কে জানতে চাই।'
      : 'Hello Peace Therapy Lab, I would like to ask about an appointment.',
  );

  const current = slides[activeSlide] || slides[0];
  const stats = section.items.slice(0, 4);

  const jumpToType = (type: string, fallbackId: string) => {
    const found = sections.find((s) => s.type === type && s.visible);
    navigateTo('section', found ? found.id : fallbackId);
  };

  return (
    <section
      id={section.id}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className="relative overflow-hidden pt-5 sm:pt-7 pb-14 sm:pb-20 bg-gradient-to-b from-[#EDF5FC] via-[#F6FAFD] to-[#F6FAFD]"
    >
      {/* Subtle architectural hairline grid & drifting ambient aura */}
      <div className="hero-grid-mask pointer-events-none absolute inset-0" aria-hidden="true" />
      <div
        aria-hidden="true"
        className="hero-aura-drift pointer-events-none absolute -top-28 -right-24 w-[460px] h-[460px] rounded-full bg-[radial-gradient(circle,rgba(14,165,233,0.16)_0%,rgba(14,165,233,0)_70%)]"
      />
      <div
        aria-hidden="true"
        className="hero-aura-drift pointer-events-none absolute top-44 -left-32 w-[400px] h-[400px] rounded-full bg-[radial-gradient(circle,rgba(22,163,74,0.09)_0%,rgba(22,163,74,0)_72%)]"
        style={{ animationDelay: '-9s' }}
      />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Quiet top utility bar — keeps <header> strictly 3 zones */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-5 mb-7 sm:mb-10 border-b border-[#D5E4F2]">
          <p className="text-xs sm:text-sm text-[#4B617C] tracking-normal">
            {lang === 'bn'
              ? 'শিশু বিকাশ ও বিশেষ শিক্ষা কেন্দ্র · ঢাকা, বাংলাদেশ'
              : 'Child Development & Special Education · Dhaka, Bangladesh'}
          </p>

          <div className="flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label="Language switch"
              className="inline-flex items-center p-0.5 rounded-lg bg-white/80 border border-[#DCE7F2]"
            >
              <button
                type="button"
                onClick={() => setLang('bn')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap min-h-[34px] ${
                  lang === 'bn'
                    ? 'bg-[#EEF5FB] text-[#12366A]'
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
                    ? 'bg-[#EEF5FB] text-[#12366A]'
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

        {/* Main 12-col Asymmetric Editorial Hero */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          {/* Left Copy Column */}
          <div className="lg:col-span-6 flex flex-col justify-center py-1 lg:py-4">
            <div className="hero-fade-up">
              <p className="text-xs sm:text-sm font-medium text-[#0284C7] mb-3.5 flex items-center gap-2 flex-wrap">
                <span>
                  {lang === 'bn' ? 'পিস থেরাপি ল্যাব' : 'Peace Therapy Lab'}
                </span>
                <span aria-hidden="true" className="text-[#94B5D4]">
                  ·
                </span>
                <span className="text-[#5F738D]">
                  {lang === 'bn'
                    ? 'স্পিচ, অকুপেশনাল ও সেন্সরি কেয়ার'
                    : 'Speech, Occupational & Sensory Care'}
                </span>
              </p>

              <h1 className="text-[clamp(2.15rem,4.4vw,3.65rem)] font-bold leading-[1.16] tracking-[-0.015em] text-[#12366A] text-balance mb-5">
                {lang === 'bn' ? section.titleBn : section.titleEn}
              </h1>
            </div>

            <div className="hero-fade-up-delay-1">
              <p className="text-base sm:text-[17px] text-[#334863] leading-[1.72] max-w-xl mb-3.5">
                {lang === 'bn' ? section.subtitleBn : section.subtitleEn}
              </p>

              {(section.bodyBn || section.bodyEn) && (
                <p
                  className="text-sm font-medium text-[#169B46] mb-8"
                  style={{ fontFamily: 'var(--font-en)' }}
                >
                  {lang === 'bn' ? section.bodyBn : section.bodyEn}
                </p>
              )}
            </div>

            {/* Primary CTA Row */}
            <div className="hero-fade-up-delay-2 space-y-6">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => onBook()}
                  className="group inline-flex items-center justify-center gap-2 px-6 py-3.5 min-h-[50px] rounded-xl bg-[#2563EB] text-white text-sm sm:text-base font-medium shadow-[0_10px_28px_-10px_rgba(37,99,235,0.65)] hover:bg-[#1D4ED8] hover:-translate-y-0.5 active:translate-y-0 transition-all duration-200 cursor-pointer whitespace-nowrap"
                >
                  {lang === 'bn'
                    ? section.ctaLabelBn || 'অ্যাপয়েন্টমেন্ট নিন'
                    : section.ctaLabelEn || 'Book Appointment'}
                  <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                </button>

                <a
                  href={waHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 px-5 py-3.5 min-h-[50px] rounded-xl bg-white border border-[#DCE7F2] text-[#12366A] text-sm sm:text-base font-medium hover:bg-[#F0FDF4] hover:border-[#86EFAC] hover:text-[#15803D] transition-all duration-200 whitespace-nowrap"
                >
                  <MessageCircle className="w-4 h-4 text-[#16A34A]" />
                  {lang === 'bn' ? 'হোয়াটসঅ্যাপে কথা বলুন' : 'WhatsApp Us'}
                </a>

                <a
                  href={`tel:${settings.phone.replace(/\s+/g, '')}`}
                  aria-label={lang === 'bn' ? 'সরাসরি কল করুন' : 'Call clinic'}
                  className="inline-flex items-center justify-center gap-2 px-4 py-3.5 min-h-[50px] rounded-xl text-sm font-medium text-[#12366A] hover:bg-white/80 transition-colors tabular-nums whitespace-nowrap"
                >
                  <Phone className="w-4 h-4 text-[#2563EB]" />
                  <span className="hidden sm:inline">{settings.phone}</span>
                  <span className="sm:hidden">{lang === 'bn' ? 'কল' : 'Call'}</span>
                </a>
              </div>

              {/* Clean unboxed quick-access pathway links */}
              <div className="pt-5 border-t border-[#DCE7F2] flex flex-wrap items-center gap-x-6 gap-y-2.5 text-xs sm:text-sm">
                <span className="text-[#5F738D]">
                  {lang === 'bn' ? 'দ্রুত শুরু করুন:' : 'Quick Start:'}
                </span>
                <button
                  type="button"
                  onClick={() => jumpToType('checklist', 'speech-checklist')}
                  className="inline-flex items-center gap-1 font-medium text-[#12366A] hover:text-[#2563EB] transition-colors cursor-pointer whitespace-nowrap"
                >
                  {lang === 'bn' ? 'বিকাশ চেকলিস্ট' : 'Milestone Checklist'}
                  <ArrowRight className="w-3.5 h-3.5 opacity-60" />
                </button>
                <button
                  type="button"
                  onClick={() => jumpToType('breathing', 'parent-calm')}
                  className="inline-flex items-center gap-1 font-medium text-[#12366A] hover:text-[#2563EB] transition-colors cursor-pointer whitespace-nowrap"
                >
                  {lang === 'bn' ? 'মানসিক শান্তির শ্বাস' : 'Parent Calm Guide'}
                  <ArrowRight className="w-3.5 h-3.5 opacity-60" />
                </button>
                <button
                  type="button"
                  onClick={() => jumpToType('services', 'therapy-services')}
                  className="inline-flex items-center gap-1 font-medium text-[#12366A] hover:text-[#2563EB] transition-colors cursor-pointer whitespace-nowrap"
                >
                  {lang === 'bn' ? 'সকল সেবা দেখুন' : 'All Therapies'}
                  <ArrowRight className="w-3.5 h-3.5 opacity-60" />
                </button>
              </div>
            </div>
          </div>

          {/* Right Dynamic Editorial Stage */}
          <div className="lg:col-span-6 flex flex-col gap-3.5">
            <div
              ref={stageRef}
              onMouseEnter={() => setIsPaused(true)}
              onMouseLeave={() => setIsPaused(false)}
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
              className="relative flex-1 min-h-[340px] sm:min-h-[420px] lg:min-h-[465px] rounded-[28px] bg-white border border-[#D7E6F4] p-2 shadow-[0_24px_60px_-28px_rgba(18,54,106,0.28)] transition-transform duration-300 ease-out"
              style={
                reducedMotion
                  ? undefined
                  : {
                      transform: `translate3d(${parallax.x * -0.4}px, ${parallax.y * -0.4}px, 0)`,
                    }
              }
            >
              <div className="relative w-full h-full rounded-[20px] overflow-hidden bg-[#E6F1FC]">
                {/* Crossfading high-resolution story slides */}
                {slides.map((slide, idx) => {
                  const isActive = idx === activeSlide;
                  return (
                    <div
                      key={slide.id}
                      aria-hidden={!isActive}
                      className={`absolute inset-0 transition-opacity duration-700 ease-out ${
                        isActive ? 'opacity-100 z-10' : 'opacity-0 z-0 pointer-events-none'
                      }`}
                    >
                      <div
                        className={`w-full h-full ${isActive && !reducedMotion && !isPaused ? 'hero-ken-burns' : ''}`}
                        key={`${slide.id}-${isActive ? 'on' : 'off'}`}
                      >
                        <SlideImage
                          src={slide.image}
                          alt={lang === 'bn' ? slide.titleBn : slide.titleEn}
                          fallbackTitle="Peace Therapy Lab"
                          className={`w-full h-full object-cover ${slide.objectPosition}`}
                        />
                      </div>
                    </div>
                  );
                })}

                {/* Contrast scrim protecting overlay caption */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-48 bg-gradient-to-t from-[#0D274D]/88 via-[#0D274D]/42 to-transparent"
                />

                {/* Top-right compact slideshow controls */}
                <div className="absolute top-3.5 right-3.5 z-30 flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => goToSlide(activeSlide - 1)}
                    aria-label={lang === 'bn' ? 'আগের ছবি' : 'Previous story'}
                    className="w-9 h-9 rounded-full bg-white/90 hover:bg-white text-[#12366A] flex items-center justify-center shadow-sm transition-colors cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsPaused((p) => !p)}
                    aria-label={
                      isPaused
                        ? lang === 'bn'
                          ? 'চালু করুন'
                          : 'Play slideshow'
                        : lang === 'bn'
                          ? 'বিরতি দিন'
                          : 'Pause slideshow'
                    }
                    className="w-9 h-9 rounded-full bg-white/90 hover:bg-white text-[#12366A] flex items-center justify-center shadow-sm transition-colors cursor-pointer"
                  >
                    {isPaused ? (
                      <Play className="w-3.5 h-3.5 ml-0.5" />
                    ) : (
                      <Pause className="w-3.5 h-3.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => goToSlide(activeSlide + 1)}
                    aria-label={lang === 'bn' ? 'পরের ছবি' : 'Next story'}
                    className="w-9 h-9 rounded-full bg-white/90 hover:bg-white text-[#12366A] flex items-center justify-center shadow-sm transition-colors cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                {/* Bottom glassmorphic caption card with subtle parallax counter-shift */}
                <div
                  className="absolute inset-x-4 bottom-4 z-30 flex flex-col sm:flex-row sm:items-end justify-between gap-3 transition-transform duration-300 ease-out"
                  style={
                    reducedMotion
                      ? undefined
                      : {
                          transform: `translate3d(${parallax.x * 0.45}px, ${parallax.y * 0.35}px, 0)`,
                        }
                  }
                >
                  <div className="min-w-0">
                    <p
                      className="text-xs font-medium text-[#BAE6FD] tabular-nums mb-1"
                      style={{ fontFamily: 'var(--font-en)' }}
                    >
                      0{activeSlide + 1} / 0{slides.length} ·{' '}
                      {lang === 'bn' ? current.labelBn : current.labelEn}
                    </p>
                    <h2 className="text-lg sm:text-xl font-bold text-white leading-snug">
                      {lang === 'bn' ? current.titleBn : current.titleEn}
                    </h2>
                    <p className="text-xs sm:text-sm text-white/88 mt-1 leading-relaxed max-w-md">
                      {lang === 'bn' ? current.captionBn : current.captionEn}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Interactive Story Selector Strip with Live Progress Line */}
            <div
              role="tablist"
              aria-label={lang === 'bn' ? 'হিরো গ্যালারি' : 'Featured stories'}
              className="grid grid-cols-3 gap-2.5 sm:gap-3.5"
            >
              {slides.map((slide, idx) => {
                const isActive = idx === activeSlide;
                return (
                  <button
                    key={slide.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => goToSlide(idx)}
                    className={`group text-left pt-2.5 pb-1 px-1 transition-colors cursor-pointer min-h-[44px] ${
                      isActive ? 'text-[#12366A]' : 'text-[#5F738D] hover:text-[#12366A]'
                    }`}
                  >
                    <div className="h-[3px] w-full rounded-full bg-[#D5E4F2] overflow-hidden mb-2">
                      {isActive && !isPaused && !reducedMotion ? (
                        <div
                          key={`prog-${activeSlide}`}
                          className="h-full w-full bg-[#2563EB] hero-progress-bar"
                        />
                      ) : (
                        <div
                          className={`h-full transition-all duration-300 ${
                            isActive ? 'w-full bg-[#2563EB]' : 'w-0 group-hover:w-1/3 bg-[#93C5FD]'
                          }`}
                        />
                      )}
                    </div>
                    <p className="text-[11px] sm:text-xs font-semibold truncate tabular-nums">
                      0{idx + 1}. {lang === 'bn' ? slide.labelBn : slide.labelEn}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Full-width 4-column Trust Strip below hero split */}
        {stats.length > 0 && (
          <div className="mt-10 sm:mt-14 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 bg-white border border-[#DCE7F2] rounded-2xl overflow-hidden shadow-[0_10px_34px_-22px_rgba(18,54,106,0.2)]">
            {stats.map((item, idx) => (
              <div
                key={item.id}
                className={`p-5 sm:p-6 transition-colors hover:bg-[#F8FBFE] ${
                  idx !== stats.length - 1
                    ? 'border-b sm:border-b-0 sm:odd:border-r lg:border-r border-[#DCE7F2]'
                    : ''
                } ${idx >= 2 ? 'sm:border-t lg:border-t-0 border-[#DCE7F2]' : ''}`}
              >
                <p
                  className="text-xs font-medium text-[#0284C7] tabular-nums mb-1.5"
                  style={{ fontFamily: 'var(--font-en)' }}
                >
                  0{idx + 1}
                </p>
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
