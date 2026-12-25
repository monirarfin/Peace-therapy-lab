import { Globe, Mail, MapPin, Phone, ShieldCheck, MessageCircle, Clock } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ASSETS } from '../data/defaultContent';
import { buildWhatsAppUrl, isSafeHref } from '../lib/validation';

export function Footer() {
  const {
    lang,
    setLang,
    settings,
    navMenus,
    navigateTo,
    goHome,
    user,
    isAdmin,
    signIn,
    signOut,
    setAdminDrawerOpen,
  } = useApp();

  const quickLinks = navMenus.filter((m) => m.visible && m.linkType !== 'none').slice(0, 6);

  const waHref = buildWhatsAppUrl(
    settings.whatsapp,
    lang === 'bn'
      ? 'আসসালামু আলাইকুম, আমি পিস থেরাপি ল্যাব থেকে পরামর্শ নিতে চাই।'
      : 'Hello, I would like to inquire about therapy support at Peace Therapy Lab.',
  );

  return (
    <footer className="bg-[#12366A] text-white mt-20 pb-20 lg:pb-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-14 pb-10">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10 pb-12 border-b border-white/15">
          {/* Brand */}
          <div className="space-y-4">
            <button
              type="button"
              onClick={goHome}
              className="flex items-center gap-3 text-left cursor-pointer"
            >
              <img
                src={settings.logoUrl || ASSETS.logoBadge}
                alt="Peace Therapy Lab"
                referrerPolicy="no-referrer"
                className="w-14 h-14 rounded-full object-contain bg-white p-0.5 shrink-0"
              />
              <h3
                className="text-xl font-bold tracking-[-0.01em] text-white"
                style={{ fontFamily: 'var(--font-brand)' }}
              >
                Peace Therapy Lab
              </h3>
            </button>
            <p className="text-sm text-white/80 leading-relaxed max-w-xs">
              {lang === 'bn'
                ? 'শিশুর বিকাশ, স্পিচ ও ল্যাংগুয়েজ থেরাপি এবং অভিভাবকদের মানসিক প্রশান্তির জন্য বিশ্বস্ত ও সহানুভূতিশীল সেবা কেন্দ্র।'
                : 'Nurturing Potential, Building a Brighter Future. Calm, compassionate child development and speech therapy.'}
            </p>
            <div className="pt-1 flex items-center gap-2">
              <button
                type="button"
                onClick={() => setLang('bn')}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  lang === 'bn'
                    ? 'bg-white text-[#12366A]'
                    : 'bg-white/10 text-white/85 hover:bg-white/20'
                }`}
              >
                বাংলা
              </button>
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  lang === 'en'
                    ? 'bg-white text-[#12366A]'
                    : 'bg-white/10 text-white/85 hover:bg-white/20'
                }`}
              >
                English
              </button>
            </div>
          </div>

          {/* Quick links */}
          <div>
            <h4 className="text-sm font-semibold text-white mb-4">
              {lang === 'bn' ? 'প্রয়োজনীয় লিংক' : 'Quick Links'}
            </h4>
            <ul className="space-y-2.5 text-sm text-white/80">
              {quickLinks.map((m) => {
                const label = lang === 'bn' ? m.labelBn || m.labelEn : m.labelEn || m.labelBn;
                const isExternal =
                  m.linkType === 'url' &&
                  m.target &&
                  !m.target.startsWith('#') &&
                  isSafeHref(m.target);
                return (
                  <li key={m.id}>
                    {isExternal ? (
                      <a
                        href={m.target}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hover:text-white transition-colors"
                      >
                        {label}
                      </a>
                    ) : (
                      <button
                        type="button"
                        onClick={() => navigateTo(m.linkType, m.target)}
                        className="hover:text-white transition-colors text-left cursor-pointer"
                      >
                        {label}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Contact details */}
          <div className="lg:col-span-2">
            <h4 className="text-sm font-semibold text-white mb-4">
              {lang === 'bn' ? 'যোগাযোগ ও সময়সূচি' : 'Contact & Hours'}
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm text-white/80">
              <a
                href={`tel:${settings.phone.replace(/\s+/g, '')}`}
                className="flex items-start gap-2.5 hover:text-white transition-colors"
              >
                <Phone className="w-4 h-4 mt-0.5 shrink-0 text-[#7DD3FC]" />
                <span className="tabular-nums">{settings.phone}</span>
              </a>
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-start gap-2.5 hover:text-white transition-colors"
              >
                <MessageCircle className="w-4 h-4 mt-0.5 shrink-0 text-[#86EFAC]" />
                <span>{lang === 'bn' ? 'হোয়াটসঅ্যাপে বার্তা পাঠান' : 'Chat on WhatsApp'}</span>
              </a>
              {settings.email && (
                <a
                  href={`mailto:${settings.email}`}
                  className="flex items-start gap-2.5 hover:text-white transition-colors"
                >
                  <Mail className="w-4 h-4 mt-0.5 shrink-0 text-[#7DD3FC]" />
                  <span className="break-all">{settings.email}</span>
                </a>
              )}
              <div className="flex items-start gap-2.5">
                <Clock className="w-4 h-4 mt-0.5 shrink-0 text-[#FDE047]" />
                <span>{lang === 'bn' ? settings.hoursBn : settings.hoursEn}</span>
              </div>
              <div className="flex items-start gap-2.5 sm:col-span-2">
                <MapPin className="w-4 h-4 mt-0.5 shrink-0 text-[#FDBA74]" />
                <span>{lang === 'bn' ? settings.addressBn : settings.addressEn}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="pt-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-white/70">
          <p>
            © {new Date().getFullYear()} {lang === 'bn' ? settings.clinicNameBn : settings.clinicNameEn}.{' '}
            {lang === 'bn' ? 'সর্বস্বত্ব সংরক্ষিত।' : 'All rights reserved.'}
          </p>

          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => setLang(lang === 'bn' ? 'en' : 'bn')}
              className="inline-flex items-center gap-1.5 hover:text-white transition-colors cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5" />
              {lang === 'bn' ? 'Switch to English' : 'বাংলায় দেখুন'}
            </button>

            {isAdmin ? (
              <>
                <button
                  type="button"
                  onClick={() => setAdminDrawerOpen(true)}
                  className="inline-flex items-center gap-1.5 text-[#BAE6FD] hover:text-white transition-colors cursor-pointer"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  {lang === 'bn' ? 'অ্যাডমিন প্যানেল' : 'Admin Console'}
                </button>
                <button
                  type="button"
                  onClick={() => void signOut()}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  {lang === 'bn' ? 'সাইন আউট' : 'Sign Out'}
                </button>
              </>
            ) : user ? (
              <button
                type="button"
                onClick={() => void signOut()}
                className="inline-flex items-center gap-1.5 hover:text-white transition-colors cursor-pointer"
              >
                {lang === 'bn' ? 'সাইন আউট' : 'Sign Out'}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void signIn()}
                className="inline-flex items-center gap-1.5 hover:text-white transition-colors cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                {lang === 'bn' ? 'অ্যাডমিন লগইন' : 'Admin Login'}
              </button>
            )}
          </div>
        </div>
      </div>
    </footer>
  );
}
