import { ArrowLeft, CalendarCheck, FileText, HeartHandshake, Lock, MessageSquare, ShieldCheck, TrendingUp, Video } from 'lucide-react';
import { auth } from '../../lib/firebase';
import { useApp } from '../../context/AppContext';

export function PatientLoginPage() {
  const { lang, user, authReady, signIn, signOut, goHome, navigateTo } = useApp();

  const benefits = [
    {
      Icon: Video,
      bnTitle: 'সুরক্ষিত অনলাইন ভিডিও সেশন',
      enTitle: 'Encrypted Video Consultations',
      bnDesc: 'পছন্দের থেরাপিস্টের সাথে সরাসরি নিরাপদ ভিডিও কলে পরামর্শ নিন।',
      enDesc: 'Connect face-to-face with your chosen specialist from home.',
    },
    {
      Icon: CalendarCheck,
      bnTitle: 'লাইভ স্লট বুকিং ও পেমেন্ট রিসিপ্ট',
      enTitle: 'Live Slot Booking & Receipts',
      bnDesc: 'ফ্রি সময় বেছে নিন, SSLCommerz-এ পে করুন ও PDF রিসিপ্ট ডাউনলোড করুন।',
      enDesc: 'Reserve open slots, pay securely via SSLCommerz, and save PDF receipts.',
    },
    {
      Icon: FileText,
      bnTitle: 'অনুমোদিত প্রেসক্রিপশন ও হোম এক্সারসাইজ',
      enTitle: 'Approved Care Plans & Exercises',
      bnDesc: 'থেরাপিস্ট-অনুমোদিত কেয়ার প্ল্যান, PDF প্রিন্ট ও অনুশীলনের নির্দেশনা।',
      enDesc: 'View therapist-approved prescriptions and assigned daily home activities.',
    },
    {
      Icon: TrendingUp,
      bnTitle: 'সন্তানের প্রোগ্রেস ট্র্যাকার ও মেসেজিং',
      enTitle: 'Child Progress & Follow-Up Chat',
      bnDesc: 'প্রতিদিনের উন্নতির নোট রাখুন ও থেরাপিস্টকে নিরাপদে প্রশ্ন করুন।',
      enDesc: 'Track daily practice milestones and message your assigned therapist.',
    },
  ];

  return (
    <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-16">
      <button
        type="button"
        onClick={goHome}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#2563EB] hover:underline mb-6 cursor-pointer"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        {lang === 'bn' ? 'হোম পেইজে ফিরুন' : 'Back to Home'}
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        {/* Left column: calm onboarding overview */}
        <div className="lg:col-span-7 flex flex-col justify-between bg-white border border-[#DCE7F2] rounded-3xl p-7 sm:p-9 space-y-8">
          <div className="space-y-3">
            <p className="text-xs font-semibold text-[#2563EB] tracking-wide">
              {lang === 'bn' ? 'অভিভাবক ও পেশেন্ট পোর্টাল' : 'Parent & Patient Portal'}
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#12366A] leading-tight">
              {lang === 'bn'
                ? 'আপনার সন্তানের থেরাপি যাত্রা, এক নিরাপদ জায়গায়'
                : 'Your Child’s Care Journey, Safe and Organized'}
            </h1>
            <p className="text-sm text-[#5F738D] leading-relaxed max-w-xl">
              {lang === 'bn'
                ? 'Google অ্যাকাউন্ট দিয়ে সাইন-ইন করলে কেবল আপনার নিজের বুকিং, সন্তানের প্রোফাইল, প্রেসক্রিপশন ও থেরাপিস্ট চ্যাট দেখতে পারবেন—অন্য কেউ এগুলো দেখতে পারে না।'
                : 'Sign in with Google to access only your own bookings, private child progress tracker, approved care plans, and therapist messages.'}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-2 border-t border-[#EEF5FB]">
            {benefits.map(({ Icon, bnTitle, enTitle, bnDesc, enDesc }) => (
              <div key={enTitle} className="space-y-1.5">
                <div className="w-9 h-9 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
                  <Icon className="w-4 h-4" />
                </div>
                <h2 className="text-sm font-semibold text-[#12366A]">
                  {lang === 'bn' ? bnTitle : enTitle}
                </h2>
                <p className="text-xs text-[#5F738D] leading-relaxed">
                  {lang === 'bn' ? bnDesc : enDesc}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Right column: dedicated parent sign-in card */}
        <div className="lg:col-span-5 bg-white border border-[#DCE7F2] rounded-3xl p-7 sm:p-9 flex flex-col justify-between gap-6">
          <div className="space-y-5">
            <div className="w-12 h-12 rounded-2xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
              <HeartHandshake className="w-6 h-6" />
            </div>

            <div className="space-y-1.5">
              <h2 className="text-xl font-bold text-[#12366A]">
                {lang === 'bn' ? 'অভিভাবক লগইন' : 'Parent Sign In'}
              </h2>
              <p className="text-xs text-[#5F738D] leading-relaxed">
                {lang === 'bn'
                  ? 'আলাদা পাসওয়ার্ড মনে রাখার প্রয়োজন নেই—আপনার ভেরিফায়েড Google অ্যাকাউন্ট দিয়ে নিরাপদে প্রবেশ করুন।'
                  : 'No separate password needed—continue securely with your verified Google account.'}
              </p>
            </div>

            {!authReady ? (
              <div className="h-12 rounded-xl bg-[#F0F6FC] animate-pulse" />
            ) : user ? (
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-[#F0FDF4] border border-[#BBF7D0] space-y-1">
                  <p className="text-xs font-semibold text-[#15803D]">
                    {lang === 'bn' ? 'আপনি ইতিমধ্যে লগইন অবস্থায় আছেন' : 'Already Signed In'}
                  </p>
                  <p className="text-sm font-bold text-[#12366A] truncate">
                    {user.displayName || user.email}
                  </p>
                  <p className="text-xs text-[#5F738D] truncate">{user.email}</p>
                </div>

                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={() => navigateTo('url', '#/telehealth?view=my_sessions')}
                    className="w-full min-h-[46px] rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-medium transition-colors cursor-pointer"
                  >
                    {lang === 'bn' ? 'আমার সেশনসমূহে যান' : 'Go to My Sessions'}
                  </button>
                  <button
                    type="button"
                    onClick={() => navigateTo('url', '#/telehealth?view=child_profile')}
                    className="w-full min-h-[44px] rounded-xl bg-[#F6FAFD] border border-[#DCE7F2] hover:bg-[#EEF5FB] text-[#12366A] text-sm font-medium transition-colors cursor-pointer"
                  >
                    {lang === 'bn' ? 'সন্তানের প্রোগ্রেস ট্র্যাকার' : 'Child Progress Tracker'}
                  </button>
                  <button
                    type="button"
                    onClick={() => navigateTo('url', '#/telehealth?view=book')}
                    className="w-full min-h-[44px] rounded-xl bg-white border border-[#DCE7F2] hover:bg-[#EEF5FB] text-[#334863] text-sm font-medium transition-colors cursor-pointer"
                  >
                    {lang === 'bn' ? 'নতুন থেরাপিস্ট বুক করুন' : 'Book a Specialist'}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => void signOut()}
                  className="w-full text-xs text-[#5F738D] hover:text-[#DC2626] py-1 cursor-pointer"
                >
                  {lang === 'bn' ? 'অন্য অ্যাকাউন্ট দিয়ে লগইন করুন' : 'Sign out and switch account'}
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <button
                  type="button"
                  onClick={() => {
                    void signIn().then(() => {
                      if (auth.currentUser) {
                        navigateTo('url', '#/telehealth?view=my_sessions');
                      }
                    });
                  }}
                  className="w-full min-h-[48px] px-5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Lock className="w-4 h-4 shrink-0" />
                  {lang === 'bn' ? 'Google দিয়ে অভিভাবক লগইন' : 'Continue with Google'}
                </button>

                <button
                  type="button"
                  onClick={() => navigateTo('url', '#/telehealth?view=book')}
                  className="w-full min-h-[44px] px-4 rounded-xl border border-[#DCE7F2] bg-[#F8FBFE] hover:bg-[#EEF5FB] text-[#12366A] text-xs sm:text-sm font-medium transition-colors cursor-pointer"
                >
                  {lang === 'bn' ? 'আগে থেরাপিস্ট তালিকা দেখুন' : 'Browse Specialists First'}
                </button>
              </div>
            )}
          </div>

          <div className="space-y-3 pt-4 border-t border-[#EEF5FB]">
            <p className="text-[11px] text-[#5F738D] flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[#15803D] shrink-0" />
              {lang === 'bn'
                ? 'সকল রোগীর তথ্য ও মেসেজ রোল-ভিত্তিক সুরক্ষিত অ্যাক্সেসে সংরক্ষিত।'
                : 'Your family records and messages are strictly isolated to your account.'}
            </p>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-[#5F738D] inline-flex items-center gap-1">
                <MessageSquare className="w-3.5 h-3.5 text-[#2563EB]" />
                {lang === 'bn' ? 'আপনি কি থেরাপিস্ট?' : 'Are you a therapist?'}
              </span>
              <button
                type="button"
                onClick={() => navigateTo('url', '#/therapist-login')}
                className="font-semibold text-[#2563EB] hover:underline cursor-pointer"
              >
                {lang === 'bn' ? 'থেরাপিস্ট লগইনে যান' : 'Go to Therapist Login'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
