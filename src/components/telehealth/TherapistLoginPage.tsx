import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  LogOut,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  UserCircle2,
  Wallet,
} from 'lucide-react';
import { collection, getDocs, query, serverTimestamp, updateDoc, doc, where } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useApp } from '../../context/AppContext';
import { buildWhatsAppUrl } from '../../lib/validation';
import type { TherapistProfile } from '../../types';

type VerifyState = 'idle' | 'checking' | 'authorized' | 'inactive' | 'unauthorized';

export function TherapistLoginPage() {
  const { lang, user, authReady, isAdmin, settings, signIn, signOut, goHome, navigateTo } = useApp();
  const [verifyState, setVerifyState] = useState<VerifyState>('idle');
  const [matchedProfile, setMatchedProfile] = useState<TherapistProfile | null>(null);

  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      setVerifyState('idle');
      setMatchedProfile(null);
      return;
    }
    if (isAdmin) {
      setVerifyState('authorized');
      setMatchedProfile(null);
      return;
    }
    let active = true;
    setVerifyState('checking');
    void (async () => {
      try {
        const lowerEmail = (user.email || '').toLowerCase();
        let found: TherapistProfile | null = null;

        if (lowerEmail && user.emailVerified) {
          const emailSnap = await getDocs(
            query(collection(db, 'therapists'), where('email', '==', lowerEmail)),
          ).catch(() => null);
          if (emailSnap && !emailSnap.empty) {
            const d = emailSnap.docs[0];
            found = { id: d.id, ...(d.data() as Omit<TherapistProfile, 'id'>) };
            // Auto-link UID seamlessly on first verified Gmail login when active
            if (found.active && !found.therapistUid) {
              await updateDoc(doc(db, 'therapists', d.id), {
                therapistUid: user.uid,
                updatedAt: serverTimestamp(),
                updatedBy: user.uid,
              }).catch(() => undefined);
              await updateDoc(doc(db, 'therapistBindings', d.id), {
                therapistUid: user.uid,
                updatedAt: serverTimestamp(),
                updatedBy: user.uid,
              }).catch(() => undefined);
              found = { ...found, therapistUid: user.uid };
            }
          }
        }

        if (!found) {
          const uidSnap = await getDocs(
            query(collection(db, 'therapists'), where('therapistUid', '==', user.uid)),
          ).catch(() => null);
          if (uidSnap && !uidSnap.empty) {
            const d = uidSnap.docs[0];
            found = { id: d.id, ...(d.data() as Omit<TherapistProfile, 'id'>) };
          }
        }

        if (!active) return;
        if (!found) {
          setMatchedProfile(null);
          setVerifyState('unauthorized');
        } else if (!found.active) {
          setMatchedProfile(found);
          setVerifyState('inactive');
        } else {
          setMatchedProfile(found);
          setVerifyState('authorized');
        }
      } catch {
        if (active) {
          setMatchedProfile(null);
          setVerifyState('unauthorized');
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [authReady, user, isAdmin]);

  const features = [
    {
      Icon: Calendar,
      bn: 'লাইভ স্লট ক্যালেন্ডার (ডাবল বুকিং বন্ধ)',
      en: 'Live Slot Calendar (no double-bookings)',
    },
    {
      Icon: Sparkles,
      bn: 'Agora ভিডিও কল ও AI রিসার্চ-ভিত্তিক প্রেসক্রিপশন ড্রাফট',
      en: 'Agora Video Room & AI research care-plan drafts',
    },
    {
      Icon: ClipboardList,
      bn: 'প্রাইভেট SOAP নোট ও পূর্ববর্তী পেশেন্ট হিস্ট্রি',
      en: 'Private SOAP Notes & longitudinal patient history',
    },
    {
      Icon: MessageSquare,
      bn: 'পেশেন্ট মেসেজ ইনবক্স ও হোম এক্সারসাইজ লাইব্রেরি',
      en: 'Patient Messages Inbox & Home Exercise Library',
    },
    {
      Icon: UserCircle2,
      bn: 'নিজের প্রোফাইল ছবি, পরিচিতি ও সময়সূচি ম্যানেজমেন্ট',
      en: 'Self-service profile photo, bio & availability',
    },
    {
      Icon: Wallet,
      bn: 'মাসিক সেশন ও পে-আউট হিসাব রিপোর্ট',
      en: 'Monthly session count & payout report',
    },
  ];

  const supportWhatsAppUrl = settings.whatsapp
    ? buildWhatsAppUrl(
        settings.whatsapp,
        lang === 'bn'
          ? `আসসালামু আলাইকুম অ্যাডমিন, আমি থেরাপিস্ট পোর্টালে লগইন করতে চাই। আমার Gmail: ${user?.email || ''}`
          : `Hello Admin, please link my Therapist Gmail for portal access: ${user?.email || ''}`,
      )
    : '';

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
        {/* Left column: clinical workspace summary */}
        <div className="lg:col-span-6 bg-[#12366A] text-white rounded-3xl p-7 sm:p-9 flex flex-col justify-between gap-8">
          <div className="space-y-3">
            <p className="text-xs font-semibold text-[#93C5FD] tracking-wide">
              {lang === 'bn' ? 'থেরাপিস্ট ক্লিনিক্যাল পোর্টাল' : 'Therapist Clinical Portal'}
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold leading-tight">
              {lang === 'bn'
                ? 'অনুমোদিত Gmail দিয়ে সরাসরি থেরাপিস্ট ডেস্কে প্রবেশ করুন'
                : 'Sign In to Your Assigned Clinical Desk'}
            </h1>
            <p className="text-sm text-white/80 leading-relaxed">
              {lang === 'bn'
                ? 'অ্যাডমিন প্যানেলে আপনার যে Gmail যুক্ত করা হয়েছে, শুধু সেই Gmail দিয়েই সাইন-ইন করলে সিস্টেম স্বয়ংক্রিয়ভাবে আপনার প্রোফাইল ও রোগীদের সেশন সংযুক্ত করে দেবে।'
                : 'Sign in with the verified Gmail registered by your clinic admin. Your profile and assigned patient sessions link automatically.'}
            </p>
          </div>

          <ul className="space-y-3 pt-4 border-t border-white/15">
            {features.map(({ Icon, bn, en }) => (
              <li key={en} className="flex items-start gap-2.5 text-xs sm:text-sm text-white/90">
                <Icon className="w-4 h-4 text-[#7DD3FC] shrink-0 mt-0.5" />
                <span>{lang === 'bn' ? bn : en}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Right column: strict RBAC sign-in & status handling */}
        <div className="lg:col-span-6 bg-white border border-[#DCE7F2] rounded-3xl p-7 sm:p-9 flex flex-col justify-between gap-6">
          <div className="space-y-5">
            <div className="space-y-1.5">
              <h2 className="text-xl font-bold text-[#12366A]">
                {lang === 'bn' ? 'থেরাপিস্ট লগইন' : 'Therapist Sign In'}
              </h2>
              <p className="text-xs text-[#5F738D]">
                {lang === 'bn'
                  ? 'কেবল অ্যাডমিন-অনুমোদিত ভেরিফায়েড Gmail অ্যাকাউন্ট এখানে অ্যাক্সেস পাবে।'
                  : 'Access is restricted to verified Gmail accounts linked by an administrator.'}
              </p>
            </div>

            {!authReady || verifyState === 'checking' ? (
              <div className="p-6 rounded-2xl bg-[#F6FAFD] border border-[#DCE7F2] text-center space-y-2">
                <div className="w-6 h-6 border-2 border-[#2563EB] border-t-transparent rounded-full animate-spin mx-auto" />
                <p className="text-xs text-[#5F738D]">
                  {lang === 'bn' ? 'আপনার Gmail অনুমতি যাচাই হচ্ছে...' : 'Verifying therapist access...'}
                </p>
              </div>
            ) : !user ? (
              <div className="space-y-4">
                <button
                  type="button"
                  onClick={() => void signIn()}
                  className="w-full min-h-[48px] px-5 rounded-xl bg-[#12366A] hover:bg-[#0D2850] text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  {lang === 'bn' ? 'অনুমোদিত Gmail দিয়ে লগইন' : 'Sign in with Therapist Gmail'}
                </button>

                <div className="p-4 rounded-2xl bg-[#F8FBFE] border border-[#DCE7F2] text-xs text-[#334863] space-y-1.5">
                  <p className="font-semibold text-[#12366A]">
                    {lang === 'bn' ? 'প্রথমবার প্রবেশ করছেন?' : 'First time signing in?'}
                  </p>
                  <p className="leading-relaxed">
                    {lang === 'bn'
                      ? 'কোনো আলাদা পাসওয়ার্ড বা UID কপি করার দরকার নেই। ক্লিনিক অ্যাডমিন আপনার Gmail যুক্ত করে দিলেই প্রথম লগইনেই সব চালু হবে।'
                      : 'No password or UID setup is required. Once Admin adds your Gmail, your workspace activates automatically.'}
                  </p>
                </div>
              </div>
            ) : verifyState === 'authorized' ? (
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-[#F0FDF4] border border-[#BBF7D0] space-y-1">
                  <p className="text-xs font-semibold text-[#15803D] inline-flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" />
                    {isAdmin
                      ? lang === 'bn'
                        ? 'অ্যাডমিন অ্যাক্সেস নিশ্চিত হয়েছে'
                        : 'Admin Access Verified'
                      : lang === 'bn'
                        ? 'থেরাপিস্ট প্রোফাইল যাচাই ও যুক্ত হয়েছে'
                        : 'Therapist Profile Verified'}
                  </p>
                  <p className="text-sm font-bold text-[#12366A]">
                    {matchedProfile
                      ? lang === 'bn'
                        ? matchedProfile.nameBn
                        : matchedProfile.nameEn
                      : user.displayName || user.email}
                  </p>
                  <p className="text-xs text-[#5F738D]">{user.email}</p>
                </div>

                <button
                  type="button"
                  onClick={() => navigateTo('url', '#/telehealth?view=therapist_desk')}
                  className="w-full min-h-[48px] rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-medium transition-colors cursor-pointer"
                >
                  {lang === 'bn' ? 'থেরাপিস্ট ডেস্কে প্রবেশ করুন' : 'Open Therapist Desk'}
                </button>

                <button
                  type="button"
                  onClick={() => void signOut()}
                  className="w-full inline-flex items-center justify-center gap-1.5 text-xs text-[#5F738D] hover:text-[#DC2626] py-1 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  {lang === 'bn' ? 'লগআউট করুন' : 'Sign Out'}
                </button>
              </div>
            ) : verifyState === 'inactive' ? (
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] space-y-1.5 text-[#92400E]">
                  <p className="text-sm font-bold inline-flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    {lang === 'bn'
                      ? 'আপনার থেরাপিস্ট অ্যাকাউন্টটি সাময়িকভাবে বন্ধ আছে'
                      : 'Therapist Account Temporarily Paused'}
                  </p>
                  <p className="text-xs leading-relaxed">
                    {lang === 'bn'
                      ? `Gmail (${user.email}) পাওয়া গেছে, কিন্তু অ্যাডমিন প্রোফাইলটি নিষ্ক্রিয় (inactive) রেখেছেন। পুনরায় চালু করতে অ্যাডমিনের সাথে যোগাযোগ করুন।`
                      : `Your profile (${user.email}) is currently inactive. Please contact your clinic administrator to re-enable access.`}
                  </p>
                </div>

                <div className="space-y-2.5">
                  {supportWhatsAppUrl && (
                    <a
                      href={supportWhatsAppUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full min-h-[44px] rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-sm font-medium inline-flex items-center justify-center gap-2"
                    >
                      <ExternalLink className="w-4 h-4" />
                      {lang === 'bn' ? 'অ্যাডমিনকে WhatsApp করুন' : 'Contact Admin on WhatsApp'}
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => void signOut()}
                    className="w-full min-h-[44px] rounded-xl border border-[#DCE7F2] bg-white hover:bg-[#EEF5FB] text-[#12366A] text-sm font-medium cursor-pointer"
                  >
                    {lang === 'bn' ? 'অন্য Gmail দিয়ে চেষ্টা করুন' : 'Try Another Gmail'}
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-[#FEF2F2] border border-[#FECACA] space-y-1.5 text-[#991B1B]">
                  <p className="text-sm font-bold inline-flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    {lang === 'bn'
                      ? 'এই Gmail এখনো থেরাপিস্ট হিসেবে নিবন্ধিত নয়'
                      : 'Gmail Not Registered as a Therapist'}
                  </p>
                  <p className="text-xs leading-relaxed">
                    {lang === 'bn'
                      ? `আপনি বর্তমানে ${user.email} দিয়ে সাইন-ইন করেছেন। ক্লিনিক অ্যাডমিনকে আপনার এই Gmail থেরাপিস্ট তালিকায় যুক্ত করতে বলুন, অথবা অনুমোদিত Gmail দিয়ে আবার লগইন করুন।`
                      : `You signed in as ${user.email}, which is not linked to an active therapist profile yet.`}
                  </p>
                </div>

                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      void signOut().then(() => void signIn());
                    }}
                    className="w-full min-h-[46px] rounded-xl bg-[#12366A] hover:bg-[#0D2850] text-white text-sm font-medium cursor-pointer"
                  >
                    {lang === 'bn' ? 'অন্য Gmail দিয়ে চেষ্টা করুন' : 'Switch Gmail Account'}
                  </button>
                  {supportWhatsAppUrl && (
                    <a
                      href={supportWhatsAppUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full min-h-[44px] rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] hover:bg-[#DCFCE7] text-[#15803D] text-sm font-medium inline-flex items-center justify-center gap-2"
                    >
                      <ExternalLink className="w-4 h-4" />
                      {lang === 'bn' ? 'অ্যাডমিনকে লিংক করার অনুরোধ পাঠান' : 'Request Admin Access'}
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => navigateTo('url', '#/patient-login')}
                    className="w-full min-h-[42px] rounded-xl border border-[#DCE7F2] bg-white hover:bg-[#EEF5FB] text-[#334863] text-xs font-medium cursor-pointer"
                  >
                    {lang === 'bn' ? 'পেশেন্ট / অভিভাবক পোর্টালে যান' : 'Go to Parent / Patient Portal'}
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="pt-4 border-t border-[#EEF5FB] flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-[#5F738D]">
              {lang === 'bn' ? 'আপনি কি অভিভাবক?' : 'Are you a parent?'}
            </span>
            <button
              type="button"
              onClick={() => navigateTo('url', '#/patient-login')}
              className="font-semibold text-[#2563EB] hover:underline cursor-pointer"
            >
              {lang === 'bn' ? 'পেশেন্ট লগইনে যান' : 'Go to Patient Login'}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
