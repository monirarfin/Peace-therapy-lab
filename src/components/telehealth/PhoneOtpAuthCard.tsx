import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  HeartHandshake,
  Loader2,
  Lock,
  Phone,
  RefreshCw,
  ShieldCheck,
  Stethoscope,
  UserCheck,
} from 'lucide-react';
import {
  collection,
  doc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  auth,
  db,
  formatAuthError,
  isValidE164Phone,
  normalizeBdPhone,
  RecaptchaVerifier,
  signInWithPhoneNumber,
  type ConfirmationResult,
} from '../../lib/firebase';
import { useApp } from '../../context/AppContext';
import type { TherapistProfile, UserProfile, UserRoleType } from '../../types';

interface PhoneOtpAuthCardProps {
  defaultRole?: UserRoleType;
  allowedRoles?: UserRoleType[];
  onComplete?: (profile: UserProfile | null) => void;
  compact?: boolean;
}

export function PhoneOtpAuthCard({
  defaultRole = 'patient',
  allowedRoles = ['patient', 'therapist', 'doctor'],
  onComplete,
}: PhoneOtpAuthCardProps) {
  const {
    lang,
    user,
    userProfile,
    refreshUserProfile,
    signIn,
    signInWithGoogleRedirect,
    lastAuthError,
    clearLastAuthError,
    notify,
  } = useApp();

  const [step, setStep] = useState<'phone' | 'otp' | 'register'>('phone');
  const [phoneInput, setPhoneInput] = useState('');
  const [normalizedPhone, setNormalizedPhone] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [confirmation, setConfirmation] = useState<ConfirmationResult | null>(null);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [localError, setLocalError] = useState<{ code: string; message: string } | null>(null);

  // Registration form (ultra-simple 1-screen step for new users)
  const [role, setRole] = useState<UserRoleType>(defaultRole);
  const [fullName, setFullName] = useState('');
  const [childName, setChildName] = useState('');
  const [childAge, setChildAge] = useState('');
  const [specialty, setSpecialty] = useState('');
  const [regNo, setRegNo] = useState('');
  const [emailInput, setEmailInput] = useState('');

  const recaptchaRef = useRef<RecaptchaVerifier | null>(null);
  const recaptchaContainerId = useRef(`ptl-recaptcha-${Math.random().toString(36).slice(2, 8)}`);

  useEffect(() => {
    setRole(defaultRole);
  }, [defaultRole]);

  // Move signed-in users without a completed profile straight to the fast registration screen
  useEffect(() => {
    if (user && !userProfile) {
      setFullName((prev) => prev || user.displayName || '');
      setEmailInput((prev) => prev || user.email || '');
      setNormalizedPhone((prev) => prev || user.phoneNumber || '');
      setStep('register');
    }
  }, [user, userProfile]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = window.setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => window.clearInterval(t);
  }, [cooldown]);

  useEffect(() => {
    return () => {
      try {
        recaptchaRef.current?.clear();
      } catch {
        // Ignore cleanup errors
      }
      recaptchaRef.current = null;
    };
  }, []);

  const resetRecaptcha = () => {
    try {
      recaptchaRef.current?.clear();
    } catch {
      // Ignore
    }
    recaptchaRef.current = null;
  };

  const ensureRecaptcha = (): RecaptchaVerifier => {
    if (!recaptchaRef.current) {
      recaptchaRef.current = new RecaptchaVerifier(auth, recaptchaContainerId.current, {
        size: 'invisible',
      });
    }
    return recaptchaRef.current;
  };

  const handleSendOtp = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setLocalError(null);
    clearLastAuthError();

    const e164 = normalizeBdPhone(phoneInput);
    if (!isValidE164Phone(e164)) {
      setLocalError({
        code: 'auth/invalid-phone-number',
        message:
          lang === 'bn'
            ? 'সঠিক ১১ সংখ্যার মোবাইল নম্বর দিন (যেমন: 01712345678)।'
            : 'Enter a valid 11-digit mobile number (e.g. 01712345678).',
      });
      return;
    }

    setSendingOtp(true);
    try {
      const verifier = ensureRecaptcha();
      const result = await signInWithPhoneNumber(auth, e164, verifier);
      setConfirmation(result);
      setNormalizedPhone(e164);
      setStep('otp');
      setOtpCode('');
      setCooldown(30);
      notify(
        lang === 'bn'
          ? `${e164} নম্বরে ৬ সংখ্যার OTP পাঠানো হয়েছে।`
          : `6-digit OTP sent to ${e164}.`,
        'success',
      );
    } catch (err) {
      resetRecaptcha();
      const formatted = formatAuthError(err, lang);
      setLocalError(formatted);
    } finally {
      setSendingOtp(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    const cleanCode = otpCode.replace(/\D+/g, '').slice(0, 6);
    if (cleanCode.length !== 6 || !confirmation) {
      setLocalError({
        code: 'auth/invalid-verification-code',
        message:
          lang === 'bn'
            ? 'SMS-এ প্রাপ্ত ৬ সংখ্যার কোডটি লিখুন।'
            : 'Please enter the 6-digit code from SMS.',
      });
      return;
    }

    setVerifyingOtp(true);
    try {
      const cred = await confirmation.confirm(cleanCode);
      const profile = await refreshUserProfile(cred.user.uid);
      if (profile) {
        notify(
          lang === 'bn' ? 'সফলভাবে লগইন হয়েছে।' : 'Signed in successfully.',
          'success',
        );
        onComplete?.(profile);
      } else {
        setNormalizedPhone(cred.user.phoneNumber || normalizedPhone);
        setFullName(cred.user.displayName || '');
        setEmailInput(cred.user.email || '');
        setStep('register');
        notify(
          lang === 'bn'
            ? 'নম্বর যাচাই সম্পন্ন! এখন মাত্র ১০ সেকেন্ডে রেজিস্ট্রেশন শেষ করুন।'
            : 'Phone verified! Complete your quick registration below.',
          'success',
        );
      }
    } catch (err) {
      const formatted = formatAuthError(err, lang);
      setLocalError(formatted);
    } finally {
      setVerifyingOtp(false);
    }
  };

  const handleCompleteRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    const activeUser = auth.currentUser;
    if (!activeUser) {
      setStep('phone');
      return;
    }
    const cleanName = fullName.trim().slice(0, 100);
    if (!cleanName) {
      setLocalError({
        code: 'validation/name',
        message: lang === 'bn' ? 'আপনার পূর্ণ নাম লিখুন।' : 'Please enter your full name.',
      });
      return;
    }

    setSavingProfile(true);
    try {
      const finalPhone = activeUser.phoneNumber || normalizedPhone || normalizeBdPhone(phoneInput);
      const finalEmail = (activeUser.email || emailInput || '').trim().toLowerCase().slice(0, 160);

      // Try auto-linking existing Admin-registered active Therapist/Doctor record by phone or verified email
      let matchedClinicianId = '';
      if (role === 'therapist' || role === 'doctor') {
        if (finalPhone) {
          const phoneSnap = await getDocs(
            query(collection(db, 'therapists'), where('phone', '==', finalPhone)),
          ).catch(() => null);
          if (phoneSnap && !phoneSnap.empty) {
            const d = phoneSnap.docs[0];
            const data = d.data() as TherapistProfile;
            if (data.active) {
              matchedClinicianId = d.id;
              if (!data.therapistUid) {
                await updateDoc(doc(db, 'therapists', d.id), {
                  therapistUid: activeUser.uid,
                  updatedAt: serverTimestamp(),
                  updatedBy: activeUser.uid,
                }).catch(() => undefined);
                await updateDoc(doc(db, 'therapistBindings', d.id), {
                  therapistUid: activeUser.uid,
                  updatedAt: serverTimestamp(),
                  updatedBy: activeUser.uid,
                }).catch(() => undefined);
              }
            }
          }
        }
        if (!matchedClinicianId && activeUser.emailVerified && finalEmail) {
          const emailSnap = await getDocs(
            query(collection(db, 'therapists'), where('email', '==', finalEmail)),
          ).catch(() => null);
          if (emailSnap && !emailSnap.empty) {
            const d = emailSnap.docs[0];
            const data = d.data() as TherapistProfile;
            if (data.active) {
              matchedClinicianId = d.id;
              if (!data.therapistUid) {
                await updateDoc(doc(db, 'therapists', d.id), {
                  therapistUid: activeUser.uid,
                  updatedAt: serverTimestamp(),
                  updatedBy: activeUser.uid,
                }).catch(() => undefined);
                await updateDoc(doc(db, 'therapistBindings', d.id), {
                  therapistUid: activeUser.uid,
                  updatedAt: serverTimestamp(),
                  updatedBy: activeUser.uid,
                }).catch(() => undefined);
              }
            }
          }
        }
      }

      // Security rule strictly enforces: 'patient' -> 'approved', 'therapist'|'doctor' -> 'pending'
      // (Admin approves new clinicians in 1 click inside Admin → Telehealth; pre-added clinicians still auto-link immediately via /therapists!)
      const approvalStatus = role === 'patient' ? 'approved' : 'pending';
      const payload = {
        uid: activeUser.uid,
        role,
        fullName: cleanName,
        phone: finalPhone,
        email: finalEmail,
        childName: role === 'patient' ? childName.trim().slice(0, 100) : '',
        childAge: role === 'patient' ? childAge.trim().slice(0, 40) : '',
        specialty: role !== 'patient' ? specialty.trim().slice(0, 120) : '',
        regNo: role !== 'patient' ? regNo.trim().slice(0, 80) : '',
        approvalStatus,
        ...(matchedClinicianId ? { linkedTherapistId: matchedClinicianId } : {}),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      await setDoc(doc(db, 'userProfiles', activeUser.uid), payload);
      const saved = await refreshUserProfile(activeUser.uid);

      if (role === 'patient') {
        notify(
          lang === 'bn'
            ? 'রেজিস্ট্রেশন সম্পন্ন! আপনার অভিভাবক পোর্টাল প্রস্তুত।'
            : 'Registration complete! Welcome to your parent portal.',
          'success',
        );
      } else if (matchedClinicianId) {
        notify(
          lang === 'bn'
            ? 'আপনার প্রোফাইল স্বয়ংক্রিয়ভাবে যুক্ত হয়েছে!'
            : 'Your clinician profile matched and linked automatically!',
          'success',
        );
      } else {
        notify(
          lang === 'bn'
            ? 'আবেদন জমা হয়েছে! অ্যাডমিন অনুমোদন করলেই ভিডিও কল চালু হবে।'
            : 'Registration submitted! Once Admin approves, your video desk will unlock.',
          'info',
        );
      }

      onComplete?.(saved);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setLocalError({
        code: 'profile/save-failed',
        message:
          lang === 'bn'
            ? `রেজিস্ট্রেশন সেভ করা যায়নি। আবার চেষ্টা করুন।`
            : `Could not save registration. Please try again. (${msg.slice(0, 60)})`,
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const activeError = localError || lastAuthError;

  const allRoleChoices: Array<{
    key: UserRoleType;
    bn: string;
    en: string;
    subBn: string;
    subEn: string;
    Icon: typeof HeartHandshake;
  }> = [
    {
      key: 'patient',
      bn: 'অভিভাবক',
      en: 'Parent',
      subBn: 'সন্তানের সেশন ও কেয়ার প্ল্যান',
      subEn: 'Child sessions & plans',
      Icon: HeartHandshake,
    },
    {
      key: 'therapist',
      bn: 'থেরাপিস্ট',
      en: 'Therapist',
      subBn: 'স্পিচ / অকুপেশনাল / ABA',
      subEn: 'Speech / OT / ABA',
      Icon: UserCheck,
    },
    {
      key: 'doctor',
      bn: 'ডাক্তার',
      en: 'Doctor',
      subBn: 'চিকিৎসক / শিশু বিশেষজ্ঞ',
      subEn: 'Physician / Specialist',
      Icon: Stethoscope,
    },
  ];
  const roleChoices = allRoleChoices.filter((item) => allowedRoles.includes(item.key));

  return (
    <div className="space-y-4">
      {/* Hidden container required by Firebase invisible reCAPTCHA */}
      <div id={recaptchaContainerId.current} className="hidden" />

      {/* Clear inline error diagnostic box */}
      {activeError && (
        <div className="p-3.5 rounded-2xl bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] text-xs space-y-2">
          <p className="font-medium flex items-start gap-2 leading-relaxed">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{activeError.message}</span>
          </p>
          {(activeError.code === 'auth/popup-blocked' ||
            activeError.code === 'auth/cancelled-popup-request' ||
            activeError.code === 'auth/unknown') && (
            <button
              type="button"
              onClick={() => void signInWithGoogleRedirect()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#FCA5A5] text-[#991B1B] text-xs font-semibold hover:bg-[#FEE2E2] cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              {lang === 'bn' ? 'Redirect দিয়ে Google লগইন করুন' : 'Sign in with Google Redirect'}
            </button>
          )}
        </div>
      )}

      {/* STEP 1: MOBILE NUMBER */}
      {step === 'phone' && (
        <div className="space-y-4">
          <form onSubmit={handleSendOtp} className="space-y-3">
            <label className="block text-xs font-semibold text-[#12366A]">
              {lang === 'bn'
                ? 'মোবাইল নম্বর দিয়ে দ্রুত লগইন / রেজিস্ট্রেশন'
                : 'Fast Mobile OTP Login / Sign Up'}
            </label>
            <div className="flex items-stretch rounded-xl border border-[#DCE7F2] bg-[#F8FBFE] focus-within:border-[#2563EB] focus-within:ring-2 focus-within:ring-[#2563EB]/15 overflow-hidden transition-all">
              <span className="px-3.5 bg-[#EEF5FB] text-[#12366A] text-sm font-semibold inline-flex items-center gap-1 border-r border-[#DCE7F2] shrink-0 select-none">
                🇧🇩 +880
              </span>
              <input
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                required
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
                placeholder="01712345678"
                className="flex-1 min-h-[48px] px-3.5 bg-transparent text-base font-medium text-[#12366A] tracking-wide outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={sendingOtp}
              className="w-full min-h-[48px] px-5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60 cursor-pointer"
            >
              {sendingOtp ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  {lang === 'bn' ? 'OTP পাঠানো হচ্ছে...' : 'Sending OTP...'}
                </>
              ) : (
                <>
                  <Phone className="w-4 h-4" />
                  {lang === 'bn' ? 'OTP কোড পাঠান' : 'Send OTP Code'}
                </>
              )}
            </button>
          </form>

          <div className="relative py-1 flex items-center">
            <div className="flex-grow border-t border-[#DCE7F2]" />
            <span className="mx-3 text-[11px] font-medium text-[#5F738D]">
              {lang === 'bn' ? 'অথবা' : 'OR'}
            </span>
            <div className="flex-grow border-t border-[#DCE7F2]" />
          </div>

          <button
            type="button"
            onClick={() => void signIn()}
            className="w-full min-h-[46px] px-5 rounded-xl border border-[#DCE7F2] bg-white hover:bg-[#F6FAFD] text-[#12366A] text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Lock className="w-4 h-4 text-[#2563EB] shrink-0" />
            {lang === 'bn' ? 'Google অ্যাকাউন্ট দিয়ে লগইন' : 'Continue with Google'}
          </button>
        </div>
      )}

      {/* STEP 2: 6-DIGIT OTP VERIFICATION */}
      {step === 'otp' && (
        <form onSubmit={handleVerifyOtp} className="space-y-4">
          <div className="p-3.5 rounded-2xl bg-[#EFF6FF] border border-[#BFDBFE] flex items-center justify-between gap-2 text-xs text-[#1E3A8A]">
            <span>
              {lang === 'bn' ? `${normalizedPhone} নম্বরে কোড পাঠানো হয়েছে` : `Code sent to ${normalizedPhone}`}
            </span>
            <button
              type="button"
              onClick={() => {
                setStep('phone');
                setOtpCode('');
                setLocalError(null);
                resetRecaptcha();
              }}
              className="font-semibold text-[#2563EB] hover:underline shrink-0 cursor-pointer"
            >
              {lang === 'bn' ? 'পরিবর্তন' : 'Change'}
            </button>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[#12366A]">
              {lang === 'bn' ? '৬ সংখ্যার OTP কোড লিখুন' : 'Enter 6-digit OTP code'}
            </label>
            <input
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              autoFocus
              maxLength={6}
              required
              value={otpCode}
              onChange={(e) => setOtpCode(e.target.value.replace(/\D+/g, '').slice(0, 6))}
              placeholder="••••••"
              className="w-full min-h-[54px] px-4 rounded-xl border-2 border-[#2563EB]/40 focus:border-[#2563EB] bg-white text-center text-2xl font-bold tracking-[0.5em] text-[#12366A] tabular-nums outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={verifyingOtp || otpCode.length !== 6}
            className="w-full min-h-[48px] px-5 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60 cursor-pointer"
          >
            {verifyingOtp ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                {lang === 'bn' ? 'যাচাই হচ্ছে...' : 'Verifying...'}
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4" />
                {lang === 'bn' ? 'যাচাই করে এগিয়ে যান' : 'Verify & Continue'}
              </>
            )}
          </button>

          <div className="text-center">
            {cooldown > 0 ? (
              <p className="text-xs text-[#5F738D] tabular-nums">
                {lang === 'bn' ? `নতুন কোড পাঠাতে পারবেন ${cooldown} সেকেন্ড পর` : `Resend OTP in ${cooldown}s`}
              </p>
            ) : (
              <button
                type="button"
                disabled={sendingOtp}
                onClick={() => void handleSendOtp()}
                className="text-xs font-semibold text-[#2563EB] hover:underline cursor-pointer"
              >
                {lang === 'bn' ? 'OTP কোড আবার পাঠান' : 'Resend OTP Code'}
              </button>
            )}
          </div>
        </form>
      )}

      {/* STEP 3: ULTRA-SIMPLE 1-SCREEN REGISTRATION */}
      {step === 'register' && (
        <form onSubmit={handleCompleteRegistration} className="space-y-4">
          <div className="p-3 rounded-2xl bg-[#F0FDF4] border border-[#BBF7D0] text-xs font-medium text-[#15803D] flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>
              {lang === 'bn'
                ? 'অ্যাকাউন্ট যাচাই সম্পন্ন! নিচের তথ্য দিয়েই প্রবেশ করুন।'
                : 'Account verified! Just pick your role and name to finish.'}
            </span>
          </div>

          {/* Role Selection Cards */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[#12366A]">
              {lang === 'bn' ? 'আপনি কে হিসেবে যুক্ত হচ্ছেন?' : 'Who are you registering as?'}
            </label>
            <div className={`grid gap-2 ${roleChoices.length === 2 ? 'grid-cols-2' : 'grid-cols-3'}`}>
              {roleChoices.map(({ key, bn, en, subBn, subEn, Icon }) => {
                const selected = role === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setRole(key)}
                    className={`p-2.5 sm:p-3 rounded-2xl border-2 text-center transition-all cursor-pointer space-y-1 ${
                      selected
                        ? 'border-[#2563EB] bg-[#EFF6FF] text-[#12366A]'
                        : 'border-[#DCE7F2] bg-white text-[#5F738D] hover:border-[#93C5FD]'
                    }`}
                  >
                    <Icon
                      className={`w-5 h-5 mx-auto ${selected ? 'text-[#2563EB]' : 'text-[#94A3B8]'}`}
                    />
                    <p className="text-xs font-bold leading-tight">{lang === 'bn' ? bn : en}</p>
                    <p className="text-[10px] leading-tight hidden sm:block">
                      {lang === 'bn' ? subBn : subEn}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Full Name (always required) */}
          <input
            type="text"
            required
            autoFocus
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder={
              role === 'doctor'
                ? lang === 'bn'
                  ? 'ডাক্তারের পূর্ণ নাম (যেমন: ডা. ...)'
                  : 'Doctor Full Name (e.g. Dr. ...)'
                : lang === 'bn'
                  ? 'আপনার পূর্ণ নাম *'
                  : 'Your Full Name *'
            }
            className="w-full min-h-[46px] px-3.5 rounded-xl border border-[#DCE7F2] bg-white text-sm text-[#12366A] focus:border-[#2563EB] outline-none"
          />

          {/* Role-specific minimal optional fields */}
          {role === 'patient' ? (
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="text"
                value={childName}
                onChange={(e) => setChildName(e.target.value)}
                placeholder={lang === 'bn' ? 'সন্তানের নাম (ঐচ্ছিক)' : 'Child name (optional)'}
                className="min-h-[44px] px-3 rounded-xl border border-[#DCE7F2] bg-white text-xs sm:text-sm text-[#12366A] focus:border-[#2563EB] outline-none"
              />
              <input
                type="text"
                value={childAge}
                onChange={(e) => setChildAge(e.target.value)}
                placeholder={lang === 'bn' ? 'বয়স (যেমন: ৪ বছর)' : 'Age (e.g. 4 yrs)'}
                className="min-h-[44px] px-3 rounded-xl border border-[#DCE7F2] bg-white text-xs sm:text-sm text-[#12366A] focus:border-[#2563EB] outline-none"
              />
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={specialty}
                  onChange={(e) => setSpecialty(e.target.value)}
                  placeholder={
                    role === 'doctor'
                      ? lang === 'bn'
                        ? 'বিভাগ (যেমন: শিশু বিশেষজ্ঞ)'
                        : 'Specialty (e.g. Pediatrician)'
                      : lang === 'bn'
                        ? 'স্পেশালিটি (যেমন: স্পিচ থেরাপি)'
                        : 'Specialty (e.g. Speech Therapy)'
                  }
                  className="min-h-[44px] px-3 rounded-xl border border-[#DCE7F2] bg-white text-xs sm:text-sm text-[#12366A] focus:border-[#2563EB] outline-none"
                />
                <input
                  type="text"
                  value={regNo}
                  onChange={(e) => setRegNo(e.target.value)}
                  placeholder={
                    role === 'doctor'
                      ? lang === 'bn'
                        ? 'BMDC রেজিস্ট্রেশন নম্বর'
                        : 'BMDC Reg. No.'
                      : lang === 'bn'
                        ? 'লাইসেন্স / রেজিঃ নম্বর (ঐচ্ছিক)'
                        : 'License / Reg No. (optional)'
                  }
                  className="min-h-[44px] px-3 rounded-xl border border-[#DCE7F2] bg-white text-xs sm:text-sm text-[#12366A] focus:border-[#2563EB] outline-none"
                />
              </div>
              {!user?.email && (
                <input
                  type="email"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder={lang === 'bn' ? 'ইমেইল (ঐচ্ছিক)' : 'Email (optional)'}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-[#DCE7F2] bg-white text-xs sm:text-sm text-[#12366A] focus:border-[#2563EB] outline-none"
                />
              )}
              <p className="text-[11px] text-[#5F738D] leading-relaxed">
                {lang === 'bn'
                  ? 'নিরাপত্তার জন্য নতুন ডাক্তার/থেরাপিস্ট অ্যাকাউন্ট ক্লিনিক অ্যাডমিন অনুমোদন করলেই অভিভাবকের সাথে ভিডিও কল চালু হবে।'
                  : 'For patient safety, new doctor/therapist registrations activate for video calls once Clinic Admin approves.'}
              </p>
            </div>
          )}

          <button
            type="submit"
            disabled={savingProfile}
            className="w-full min-h-[48px] px-5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60 cursor-pointer"
          >
            {savingProfile ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                {lang === 'bn' ? 'সম্পন্ন হচ্ছে...' : 'Saving...'}
              </>
            ) : (
              <>
                {lang === 'bn' ? 'রেজিস্ট্রেশন সম্পন্ন করে প্রবেশ করুন' : 'Complete & Enter Portal'}
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>
      )}
    </div>
  );
}
