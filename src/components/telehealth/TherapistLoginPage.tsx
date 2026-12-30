import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Clock,
  ExternalLink,
  LogOut,
  MessageSquare,
  Sparkles,
  Stethoscope,
  UserCircle2,
  Wallet,
} from 'lucide-react';
import { collection, getDocs, query, serverTimestamp, updateDoc, doc, where } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useApp } from '../../context/AppContext';
import { buildWhatsAppUrl } from '../../lib/validation';
import { PhoneOtpAuthCard } from './PhoneOtpAuthCard';
import type { TherapistProfile } from '../../types';

type VerifyState = 'idle' | 'checking' | 'authorized' | 'inactive' | 'pending_approval' | 'unauthorized';

export function TherapistLoginPage() {
  const { lang, user, userProfile, authReady, isAdmin, settings, signOut, goHome, navigateTo } = useApp();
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
        const phone = user.phoneNumber || '';
        let found: TherapistProfile | null = null;

        // 1. Match by verified phone number (Mobile OTP login)
        if (phone) {
          const phoneSnap = await getDocs(
            query(collection(db, 'therapists'), where('phone', '==', phone)),
          ).catch(() => null);
          if (phoneSnap && !phoneSnap.empty) {
            const d = phoneSnap.docs[0];
            found = { id: d.id, ...(d.data() as Omit<TherapistProfile, 'id'>) };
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

        // 2. Match by verified Gmail
        if (!found && lowerEmail && user.emailVerified) {
          const emailSnap = await getDocs(
            query(collection(db, 'therapists'), where('email', '==', lowerEmail)),
          ).catch(() => null);
          if (emailSnap && !emailSnap.empty) {
            const d = emailSnap.docs[0];
            found = { id: d.id, ...(d.data() as Omit<TherapistProfile, 'id'>) };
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

        // 3. Match by already linked UID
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
        if (found) {
          setMatchedProfile(found);
          setVerifyState(found.active ? 'authorized' : 'inactive');
        } else if (
          userProfile &&
          (userProfile.role === 'therapist' || userProfile.role === 'doctor') &&
          userProfile.approvalStatus === 'pending'
        ) {
          setMatchedProfile(null);
          setVerifyState('pending_approval');
        } else {
          setMatchedProfile(null);
          setVerifyState('unauthorized');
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
  }, [authReady, user, userProfile, isAdmin]);

  const features = [
    {
      Icon: Calendar,
      bn: 'লাইভ স্লট ক্যালেন্ডার (ডাবল বুকিং বন্ধ)',
      en: 'Live Slot Calendar (no double-bookings)',
    },
    {
      Icon: Sparkles,
      bn: 'গোপনীয় Agora ভিডিও কল ও AI প্রেসক্রিপশন ড্রাফট',
      en: 'Private Agora Video Room & AI care-plan drafts',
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

  const userIdentifier = user?.phoneNumber || user?.email || '';
  const supportWhatsAppUrl = settings.whatsapp
    ? buildWhatsAppUrl(
        settings.whatsapp,
        lang === 'bn'
          ? `আসসালামু আলাইকুম অ্যাডমিন, আমি ডাক্তার/থেরাপিস্ট পোর্টালে অ্যাক্সেস চাই। আমার তথ্য: ${userProfile?.fullName || ''} (${userIdentifier})`
          : `Hello Admin, please approve my Doctor/Therapist portal access: ${userProfile?.fullName || ''} (${userIdentifier})`,
      )
    : '';

  const showOtpOrRegister = !user || (!userProfile && !matchedProfile && !isAdmin);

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
            <p className="text-xs font-semibold text-[#93C5FD] tracking-wide inline-flex items-center gap-1.5">
              <Stethoscope className="w-4 h-4" />
              {lang === 'bn' ? 'ডাক্তার ও থেরাপিস্ট ক্লিনিক্যাল পোর্টাল' : 'Doctor & Therapist Clinical Portal'}
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold leading-tight">
              {lang === 'bn'
                ? 'মোবাইল OTP বা Google দিয়ে সরাসরি ক্লিনিক্যাল ডেস্কে প্রবেশ করুন'
                : 'Fast Access to Your Assigned Clinical Desk'}
            </h1>
            <p className="text-sm text-white/80 leading-relaxed">
              {lang === 'bn'
                ? 'অভিভাবকের সাথে ভিডিও কল কেবল নির্ধারিত ডাক্তার বা থেরাপিস্টের সাথেই সম্পন্ন হয়। নতুন ডাক্তার/থেরাপিস্ট আবেদন করলে অ্যাডমিন ১ ক্লিকে অনুমোদন দিতে পারবেন।'
                : 'Private video calls with guardians connect exclusively to the assigned doctor or therapist. New registrations activate after one-click Admin approval.'}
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

        {/* Right column: strict RBAC OTP / Google sign-in & status handling */}
        <div className="lg:col-span-6 bg-white border border-[#DCE7F2] rounded-3xl p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-5">
            <div className="space-y-1">
              <h2 className="text-xl font-bold text-[#12366A]">
                {lang === 'bn' ? 'ডাক্তার ও থেরাপিস্ট লগইন / রেজিস্ট্রেশন' : 'Doctor & Therapist Sign In'}
              </h2>
              <p className="text-xs text-[#5F738D]">
                {lang === 'bn'
                  ? 'মোবাইল নম্বরে OTP পাঠিয়ে বা Google দিয়ে দ্রুত লগইন ও আবেদন করুন।'
                  : 'Sign in or register rapidly with Mobile OTP or Google.'}
              </p>
            </div>

            {!authReady || verifyState === 'checking' ? (
              <div className="p-6 rounded-2xl bg-[#F6FAFD] border border-[#DCE7F2] text-center space-y-2">
                <div className="w-6 h-6 border-2 border-[#2563EB] border-t-transparent rounded-full animate-spin mx-auto" />
                <p className="text-xs text-[#5F738D]">
                  {lang === 'bn' ? 'অনুমতি যাচাই হচ্ছে...' : 'Verifying clinician access...'}
                </p>
              </div>
            ) : showOtpOrRegister ? (
              <PhoneOtpAuthCard
                defaultRole="therapist"
                allowedRoles={['therapist', 'doctor']}
                onComplete={() => {
                  // Effect re-runs and shows authorized or pending_approval state cleanly
                }}
              />
            ) : verifyState === 'authorized' ? (
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-[#F0FDF4] border border-[#BBF7D0] space-y-1">
                  <p className="text-xs font-semibold text-[#15803D] inline-flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" />
                    {isAdmin
                      ? lang === 'bn'
                        ? 'অ্যাডমিন অ্যাক্সেস নিশ্চিত হয়েছে'
                        : 'Admin Access Verified'
                      : matchedProfile?.clinicianType === 'doctor'
                        ? lang === 'bn'
                          ? 'ডাক্তার প্রোফাইল যাচাই ও যুক্ত হয়েছে'
                          : 'Doctor Profile Verified'
                        : lang === 'bn'
                          ? 'থেরাপিস্ট প্রোফাইল যাচাই ও যুক্ত হয়েছে'
                          : 'Therapist Profile Verified'}
                  </p>
                  <p className="text-sm font-bold text-[#12366A]">
                    {matchedProfile
                      ? lang === 'bn'
                        ? matchedProfile.nameBn
                        : matchedProfile.nameEn
                      : userProfile?.fullName || user?.displayName || userIdentifier}
                  </p>
                  <p className="text-xs text-[#5F738D]">{userIdentifier}</p>
                </div>

                <button
                  type="button"
                  onClick={() => navigateTo('url', '#/telehealth?view=therapist_desk')}
                  className="w-full min-h-[48px] rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-medium transition-colors cursor-pointer"
                >
                  {lang === 'bn' ? 'ক্লিনিক্যাল ডেস্কে প্রবেশ করুন' : 'Open Clinical Desk'}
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
            ) : verifyState === 'pending_approval' ? (
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] space-y-1.5 text-[#92400E]">
                  <p className="text-sm font-bold inline-flex items-center gap-1.5">
                    <Clock className="w-4 h-4 shrink-0" />
                    {lang === 'bn'
                      ? 'আপনার আবেদন অ্যাডমিন অনুমোদনের অপেক্ষায় আছে'
                      : 'Pending Clinic Admin Approval'}
                  </p>
                  <p className="text-xs leading-relaxed">
                    {lang === 'bn'
                      ? `${userProfile?.fullName || ''} (${userIdentifier}) — রোগীর নিরাপত্তার জন্য ক্লিনিক অ্যাডমিন আপনার অ্যাকাউন্ট অনুমোদন করলেই ভিডিও কল ও ডেস্ক চালু হবে।`
                      : `Your registration (${userIdentifier}) is submitted. Once an administrator approves your profile, video consultations will unlock automatically.`}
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
                      {lang === 'bn' ? 'অ্যাডমিনকে WhatsApp-এ জানান' : 'Notify Admin on WhatsApp'}
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => void signOut()}
                    className="w-full min-h-[44px] rounded-xl border border-[#DCE7F2] bg-white hover:bg-[#EEF5FB] text-[#12366A] text-sm font-medium cursor-pointer"
                  >
                    {lang === 'bn' ? 'লগআউট করুন' : 'Sign Out'}
                  </button>
                </div>
              </div>
            ) : verifyState === 'inactive' ? (
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] space-y-1.5 text-[#92400E]">
                  <p className="text-sm font-bold inline-flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    {lang === 'bn'
                      ? 'আপনার অ্যাকাউন্টটি সাময়িকভাবে বন্ধ আছে'
                      : 'Account Temporarily Paused'}
                  </p>
                  <p className="text-xs leading-relaxed">
                    {lang === 'bn'
                      ? `(${userIdentifier}) প্রোফাইলটি পাওয়া গেছে, কিন্তু অ্যাডমিন এটি নিষ্ক্রিয় রেখেছেন। পুনরায় চালু করতে যোগাযোগ করুন।`
                      : `Your profile (${userIdentifier}) is currently inactive. Contact the clinic administrator to re-enable access.`}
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
                    {lang === 'bn' ? 'অন্য অ্যাকাউন্ট দিয়ে চেষ্টা করুন' : 'Switch Account'}
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-[#FEF2F2] border border-[#FECACA] space-y-1.5 text-[#991B1B]">
                  <p className="text-sm font-bold inline-flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    {lang === 'bn'
                      ? 'এই অ্যাকাউন্টটি এখনো ডাক্তার বা থেরাপিস্ট হিসেবে যুক্ত নয়'
                      : 'Not Registered as a Clinician'}
                  </p>
                  <p className="text-xs leading-relaxed">
                    {lang === 'bn'
                      ? `আপনি ${userIdentifier} দিয়ে লগইন আছেন। অ্যাডমিনকে আপনার ফোন নম্বর বা Gmail যুক্ত করতে বলুন, অথবা অভিভাবক পোর্টালে যান।`
                      : `You signed in as ${userIdentifier}, which is not linked to an active doctor or therapist profile yet.`}
                  </p>
                </div>

                <div className="space-y-2.5">
                  {supportWhatsAppUrl && (
                    <a
                      href={supportWhatsAppUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full min-h-[44px] rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] hover:bg-[#DCFCE7] text-[#15803D] text-sm font-medium inline-flex items-center justify-center gap-2"
                    >
                      <ExternalLink className="w-4 h-4" />
                      {lang === 'bn' ? 'অ্যাডমিনকে অনুরোধ পাঠান' : 'Request Admin Access'}
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => navigateTo('url', '#/patient-login')}
                    className="w-full min-h-[42px] rounded-xl border border-[#DCE7F2] bg-white hover:bg-[#EEF5FB] text-[#334863] text-xs font-medium cursor-pointer"
                  >
                    {lang === 'bn' ? 'অভিভাবক / পেশেন্ট পোর্টালে যান' : 'Go to Parent / Patient Portal'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void signOut()}
                    className="w-full min-h-[42px] rounded-xl text-xs text-[#5F738D] hover:text-[#DC2626] cursor-pointer"
                  >
                    {lang === 'bn' ? 'অন্য অ্যাকাউন্ট দিয়ে লগইন করুন' : 'Sign Out'}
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
              {lang === 'bn' ? 'অভিভাবক লগইনে যান' : 'Go to Patient Login'}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
