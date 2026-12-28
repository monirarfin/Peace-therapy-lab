import { ShieldCheck } from 'lucide-react';
import { useApp } from '../context/AppContext';

export function CookieConsentBanner() {
  const { lang, trackingConfig, consentState, setConsentState } = useApp();

  if (!trackingConfig.consentBannerEnabled || consentState !== 'unset') {
    return null;
  }

  return (
    <div
      role="region"
      aria-label={lang === 'bn' ? 'কুকি ও প্রাইভেসি অনুমতি' : 'Privacy & cookie preferences'}
      className="fixed bottom-[76px] md:bottom-5 inset-x-3 sm:inset-x-auto sm:right-5 sm:max-w-md z-40 rounded-2xl bg-white border border-[#DCE7F2] shadow-lg p-4"
    >
      <div className="flex items-start gap-3">
        <div className="w-9 h-9 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center shrink-0">
          <ShieldCheck className="w-5 h-5" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-[#12366A]">
            {lang === 'bn' ? 'আপনার গোপনীয়তা আমাদের অগ্রাধিকার' : 'Your privacy matters'}
          </p>
          <p className="text-xs text-[#5F738D] leading-relaxed mt-1">
            {lang === 'bn'
              ? 'সেবার মান উন্নয়ন ও সঠিক তথ্য পৌঁছে দিতে আমরা সাধারণ অ্যানালিটিক্স কুকি ব্যবহার করি।'
              : 'We use essential & analytics cookies to improve our family care resources.'}
          </p>
          <div className="flex items-center gap-2 mt-3">
            <button
              type="button"
              onClick={() => setConsentState('granted')}
              className="flex-1 min-h-[44px] px-3 rounded-xl bg-[#2563EB] text-white text-xs font-medium hover:bg-[#1D4ED8] transition-colors cursor-pointer"
            >
              {lang === 'bn' ? 'সম্মতি দিন' : 'Accept'}
            </button>
            <button
              type="button"
              onClick={() => setConsentState('denied')}
              className="flex-1 min-h-[44px] px-3 rounded-xl border border-[#DCE7F2] bg-[#F8FBFE] text-[#334863] text-xs font-medium hover:bg-[#EEF5FB] transition-colors cursor-pointer"
            >
              {lang === 'bn' ? 'প্রয়োজনীয় শুধু' : 'Essential Only'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
