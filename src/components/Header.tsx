import { useEffect, useRef, useState } from 'react';
import { Menu, X, Globe, ChevronDown, ExternalLink, Video } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ASSETS } from '../data/defaultContent';
import { isSafeHref } from '../lib/validation';
import type { NavLinkType, NavMenu, SubMenuItem } from '../types';

export function Header() {
  const {
    lang,
    toggleLang,
    navMenus,
    sections,
    settings,
    goHome,
    navigateTo,
    activePageSlug,
  } = useApp();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [openDropdownId, setOpenDropdownId] = useState<string | null>(null);
  const [mobileExpandedId, setMobileExpandedId] = useState<string | null>(null);
  const navRef = useRef<HTMLElement | null>(null);

  const logoSrc = settings.logoUrl || ASSETS.logoBadge;
  const visibleMenus = navMenus.filter((m) => m.visible);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenDropdownId(null);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenDropdownId(null);
        setMobileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, []);

  const handleLinkActivate = (linkType: NavLinkType, target: string) => {
    setOpenDropdownId(null);
    setMobileOpen(false);
    navigateTo(linkType, target);
  };

  const handleBookClick = () => {
    setOpenDropdownId(null);
    setMobileOpen(false);
    const bookingSection = sections.find((s) => s.type === 'booking' && s.visible);
    navigateTo('section', bookingSection ? bookingSection.id : 'booking');
  };

  const isExternalUrl = (linkType: string, target: string) =>
    linkType === 'url' &&
    Boolean(target.trim()) &&
    !target.trim().startsWith('#') &&
    isSafeHref(target);

  const renderDesktopMenu = (menu: NavMenu) => {
    const label = lang === 'bn' ? menu.labelBn || menu.labelEn : menu.labelEn || menu.labelBn;
    const hasChildren = (menu.children || []).length > 0;
    const isOpen = openDropdownId === menu.id;
    const isActive =
      (menu.linkType === 'page' && activePageSlug === menu.target) ||
      (menu.linkType === 'home' && !activePageSlug);

    if (!hasChildren) {
      if (isExternalUrl(menu.linkType, menu.target)) {
        return (
          <a
            key={menu.id}
            href={menu.target}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 hover:text-[#2563EB] transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 border-transparent hover:border-[#2563EB]/40"
          >
            {label}
            <ExternalLink className="w-3 h-3 opacity-60" />
          </a>
        );
      }

      return (
        <button
          key={menu.id}
          type="button"
          onClick={() => handleLinkActivate(menu.linkType, menu.target)}
          className={`transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 cursor-pointer ${
            isActive
              ? 'text-[#2563EB] border-[#2563EB]'
              : 'border-transparent hover:text-[#2563EB] hover:border-[#2563EB]/40'
          }`}
        >
          {label}
        </button>
      );
    }

    return (
      <div
        key={menu.id}
        className="relative shrink-0"
        onMouseEnter={() => setOpenDropdownId(menu.id)}
        onMouseLeave={() => setOpenDropdownId((prev) => (prev === menu.id ? null : prev))}
      >
        <div className="inline-flex items-center gap-0.5">
          <button
            type="button"
            onClick={() => {
              if (menu.linkType === 'none') {
                setOpenDropdownId((prev) => (prev === menu.id ? null : menu.id));
              } else {
                handleLinkActivate(menu.linkType, menu.target);
              }
            }}
            aria-expanded={isOpen}
            className={`inline-flex items-center gap-1 transition-colors whitespace-nowrap py-1 border-b-2 cursor-pointer ${
              isActive || isOpen
                ? 'text-[#2563EB] border-[#2563EB]/60'
                : 'border-transparent hover:text-[#2563EB] hover:border-[#2563EB]/40'
            }`}
          >
            {label}
            <ChevronDown
              className={`w-3.5 h-3.5 transition-transform duration-150 ${isOpen ? 'rotate-180' : ''}`}
            />
          </button>
        </div>

        {isOpen && (
          <div className="absolute left-0 top-full pt-2 w-60 z-50">
            <div className="bg-white border border-[#DCE7F2] rounded-2xl shadow-lg py-2 overflow-hidden">
              {menu.children.map((sub: SubMenuItem) => {
                const subLabel =
                  lang === 'bn' ? sub.labelBn || sub.labelEn : sub.labelEn || sub.labelBn;
                if (isExternalUrl(sub.linkType, sub.target)) {
                  return (
                    <a
                      key={sub.id}
                      href={sub.target}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => setOpenDropdownId(null)}
                      className="flex items-center justify-between gap-2 px-4 py-2.5 text-sm text-[#334863] hover:bg-[#EEF5FB] hover:text-[#12366A] transition-colors"
                    >
                      <span className="truncate">{subLabel}</span>
                      <ExternalLink className="w-3.5 h-3.5 opacity-60 shrink-0" />
                    </a>
                  );
                }

                return (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => handleLinkActivate(sub.linkType, sub.target)}
                    className={`w-full text-left px-4 py-2.5 text-sm transition-colors cursor-pointer ${
                      sub.linkType === 'page' && activePageSlug === sub.target
                        ? 'bg-[#EFF6FF] text-[#2563EB] font-semibold'
                        : 'text-[#334863] hover:bg-[#EEF5FB] hover:text-[#12366A]'
                    }`}
                  >
                    {subLabel}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <header className="sticky top-0 z-40 h-14 lg:h-16 bg-white/95 backdrop-blur-md border-b border-[#DCE7F2]">
      <div className="max-w-7xl mx-auto h-full px-3 sm:px-6 lg:px-8 flex items-center justify-between gap-2 sm:gap-6">
        {/* Zone 1: Fixed circular logo badge + matching rounded wordmark */}
        <button
          type="button"
          onClick={() => {
            setMobileOpen(false);
            setOpenDropdownId(null);
            goHome();
          }}
          className="brand-trigger group inline-flex items-center gap-2 sm:gap-2.5 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/40 rounded-xl pr-1"
          aria-label="Peace Therapy Lab Home"
        >
          <img
            src={logoSrc}
            alt="Peace Therapy Lab logo"
            referrerPolicy="no-referrer"
            className="brand-logo-badge w-9 h-9 sm:w-10 sm:h-10 lg:w-11 lg:h-11 rounded-full object-contain shrink-0"
          />
          <span className="relative inline-flex flex-col items-start pb-1">
            <span
              className="text-[15.5px] sm:text-[21px] font-bold tracking-[-0.01em] leading-none"
              style={{ fontFamily: 'var(--font-brand)' }}
            >
              <span className="brand-word brand-word-1 text-[#0B4DA2]">Peace</span>{' '}
              <span className="brand-word brand-word-2 text-[#F97316]">Therapy</span>{' '}
              <span className="brand-word brand-word-3 text-[#169B46]">Lab</span>
            </span>
            <svg
              viewBox="0 0 180 8"
              fill="none"
              aria-hidden="true"
              className="w-full h-[6px] -mt-0.5 overflow-visible"
            >
              <defs>
                <linearGradient id="ptlSmileGrad" x1="0" y1="0" x2="180" y2="0" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#0B4DA2" />
                  <stop offset="52%" stopColor="#F97316" />
                  <stop offset="100%" stopColor="#169B46" />
                </linearGradient>
              </defs>
              <path
                d="M2 2.5 Q 90 8.5 178 2.5"
                stroke="url(#ptlSmileGrad)"
                strokeWidth="2.1"
                strokeLinecap="round"
                className="brand-smile-path transition-opacity duration-300"
              />
            </svg>
          </span>
        </button>

        {/* Zone 2: Dynamic single-line nav links with submenu dropdowns */}
        <nav
          ref={navRef}
          aria-label={lang === 'bn' ? 'প্রধান মেনু' : 'Primary Navigation'}
          className="hidden lg:flex items-center gap-6 text-sm font-medium text-[#334863]"
        >
          {visibleMenus.map(renderDesktopMenu)}
        </nav>

        {/* Zone 3: Language toggle + 1 primary action (desktop) + menu trigger (mobile) */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          <button
            type="button"
            onClick={toggleLang}
            aria-label={
              lang === 'bn' ? 'Switch language to English' : 'বাংলা ভাষায় পরিবর্তন করুন'
            }
            title={lang === 'bn' ? 'Switch to English' : 'বাংলায় দেখুন'}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 min-h-[38px] sm:min-h-[40px] rounded-lg border border-[#DCE7F2] bg-[#F8FBFE] hover:bg-[#EEF5FB] hover:border-[#BFDBFE] text-xs font-semibold text-[#12366A] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Globe className="w-3.5 h-3.5 text-[#2563EB] shrink-0" />
            <span>{lang === 'bn' ? 'EN' : 'বাংলা'}</span>
          </button>

          <button
            type="button"
            onClick={() => handleLinkActivate('url', '#/telehealth')}
            title={lang === 'bn' ? 'অনলাইন ভিডিও থেরাপি' : 'Online Video Therapy'}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[40px] rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] hover:bg-[#DBEAFE] text-xs font-semibold text-[#1D4ED8] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Video className="w-3.5 h-3.5 shrink-0" />
            <span>{lang === 'bn' ? 'ভিডিও সেবা' : 'Video Care'}</span>
          </button>

          <button
            type="button"
            onClick={handleBookClick}
            className="hidden sm:inline-flex items-center justify-center px-5 py-2.5 text-sm font-medium text-white bg-[#2563EB] rounded-lg hover:bg-[#1D4ED8] active:scale-[0.99] transition-all whitespace-nowrap shrink-0 min-h-[40px] cursor-pointer"
          >
            {lang === 'bn' ? 'অ্যাপয়েন্টমেন্ট নিন' : 'Book Appointment'}
          </button>

          <button
            type="button"
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="lg:hidden min-h-[42px] min-w-[42px] flex items-center justify-center rounded-lg text-[#12366A] hover:bg-[#EEF5FB] transition-colors cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile slide-down drawer with accordion submenus */}
      {mobileOpen && (
        <div className="lg:hidden bg-white border-b border-[#DCE7F2] px-4 py-4 shadow-sm max-h-[82vh] overflow-y-auto">
          <nav className="flex flex-col gap-1">
            {visibleMenus.map((menu) => {
              const label =
                lang === 'bn' ? menu.labelBn || menu.labelEn : menu.labelEn || menu.labelBn;
              const hasChildren = (menu.children || []).length > 0;
              const expanded = mobileExpandedId === menu.id;

              if (!hasChildren) {
                if (isExternalUrl(menu.linkType, menu.target)) {
                  return (
                    <a
                      key={menu.id}
                      href={menu.target}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => setMobileOpen(false)}
                      className="w-full px-3 min-h-[44px] flex items-center justify-between rounded-lg text-sm font-medium text-[#12366A] hover:bg-[#EEF5FB] transition-colors"
                    >
                      <span>{label}</span>
                      <ExternalLink className="w-3.5 h-3.5 opacity-60" />
                    </a>
                  );
                }

                return (
                  <button
                    key={menu.id}
                    type="button"
                    onClick={() => handleLinkActivate(menu.linkType, menu.target)}
                    className="w-full text-left px-3 min-h-[44px] flex items-center rounded-lg text-sm font-medium text-[#12366A] hover:bg-[#EEF5FB] transition-colors cursor-pointer"
                  >
                    {label}
                  </button>
                );
              }

              return (
                <div key={menu.id} className="rounded-xl overflow-hidden">
                  <div className="flex items-center">
                    <button
                      type="button"
                      onClick={() => {
                        if (menu.linkType === 'none') {
                          setMobileExpandedId((prev) => (prev === menu.id ? null : menu.id));
                        } else {
                          handleLinkActivate(menu.linkType, menu.target);
                        }
                      }}
                      className="flex-1 text-left px-3 min-h-[44px] flex items-center rounded-lg text-sm font-medium text-[#12366A] hover:bg-[#EEF5FB] transition-colors cursor-pointer"
                    >
                      {label}
                    </button>
                    <button
                      type="button"
                      aria-label={expanded ? 'Collapse submenu' : 'Expand submenu'}
                      onClick={() =>
                        setMobileExpandedId((prev) => (prev === menu.id ? null : menu.id))
                      }
                      className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-[#5F738D] hover:bg-[#EEF5FB] cursor-pointer"
                    >
                      <ChevronDown
                        className={`w-4 h-4 transition-transform ${expanded ? 'rotate-180' : ''}`}
                      />
                    </button>
                  </div>

                  {expanded && (
                    <div className="pl-5 pr-2 pb-2 flex flex-col gap-0.5 border-l border-[#DCE7F2] ml-4 mt-1">
                      {menu.children.map((sub) => {
                        const subLabel =
                          lang === 'bn'
                            ? sub.labelBn || sub.labelEn
                            : sub.labelEn || sub.labelBn;
                        if (isExternalUrl(sub.linkType, sub.target)) {
                          return (
                            <a
                              key={sub.id}
                              href={sub.target}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={() => setMobileOpen(false)}
                              className="px-3 min-h-[44px] flex items-center justify-between rounded-lg text-sm text-[#334863] hover:bg-[#EEF5FB]"
                            >
                              <span>{subLabel}</span>
                              <ExternalLink className="w-3.5 h-3.5 opacity-60" />
                            </a>
                          );
                        }

                        return (
                          <button
                            key={sub.id}
                            type="button"
                            onClick={() => handleLinkActivate(sub.linkType, sub.target)}
                            className="w-full text-left px-3 min-h-[44px] flex items-center rounded-lg text-sm text-[#334863] hover:bg-[#EEF5FB] cursor-pointer"
                          >
                            {subLabel}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </nav>

          <div className="mt-4 pt-4 border-t border-[#DCE7F2] space-y-2">
            <button
              type="button"
              onClick={() => handleLinkActivate('url', '#/telehealth')}
              className="w-full min-h-[46px] rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8] text-sm font-medium hover:bg-[#DBEAFE] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Video className="w-4 h-4" />
              {lang === 'bn' ? 'অনলাইন ভিডিও থেরাপি' : 'Online Video Therapy'}
            </button>
            <button
              type="button"
              onClick={handleBookClick}
              className="w-full min-h-[46px] rounded-lg bg-[#2563EB] text-white text-sm font-medium hover:bg-[#1D4ED8] transition-colors cursor-pointer"
            >
              {lang === 'bn' ? 'অ্যাপয়েন্টমেন্ট নিন' : 'Book Appointment'}
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
