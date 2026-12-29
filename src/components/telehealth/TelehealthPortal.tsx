import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  FileText,
  Lock,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Video,
  Clock,
  X,
} from 'lucide-react';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useApp } from '../../context/AppContext';
import {
  DEFAULT_TELEHEALTH_CONFIG,
  parseActionPlan,
  parseCitations,
  parseTelehealthQueryFromHash,
} from '../../lib/telehealth';
import { VideoRoomModal } from './VideoRoomModal';
import type {
  ClinicalActionPlan,
  ResearchCitation,
  SessionClinicalNote,
  TelehealthConfig,
  TelehealthSession,
  TherapistProfile,
} from '../../types';

export function TelehealthPortal() {
  const { lang, user, isAdmin, signIn, goHome, notify } = useApp();

  const [config, setConfig] = useState<TelehealthConfig>(DEFAULT_TELEHEALTH_CONFIG);
  const [therapists, setTherapists] = useState<TherapistProfile[]>([]);
  const [patientSessions, setPatientSessions] = useState<TelehealthSession[]>([]);
  const [therapistSessions, setTherapistSessions] = useState<TelehealthSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'book' | 'my_sessions' | 'therapist_desk'>('book');

  // Booking form modal
  const [selectedTherapist, setSelectedTherapist] = useState<TherapistProfile | null>(null);
  const [bookingForm, setBookingForm] = useState({
    patientName: '',
    childName: '',
    childAge: '',
    phone: '',
    scheduledAt: '',
    concernNotes: '',
  });
  const [creating, setCreating] = useState(false);
  const [payingSessionId, setPayingSessionId] = useState<string | null>(null);

  // Verified SSLCommerz payment receipts held in memory per session
  const [verifiedReceipts, setVerifiedReceipts] = useState<Record<string, string>>({});

  // Active video call
  const [activeCall, setActiveCall] = useState<{
    session: TelehealthSession;
    role: 'patient' | 'therapist' | 'admin';
  } | null>(null);

  // Approved prescription viewer modal (patient)
  const [viewingRx, setViewingRx] = useState<{
    session: TelehealthSession;
    plan: ClinicalActionPlan | null;
    citations: ResearchCitation[];
    finalNote: string;
  } | null>(null);

  const loadDirectoryAndConfig = async () => {
    setLoading(true);
    try {
      const [cfgSnap, tSnap] = await Promise.all([
        getDoc(doc(db, 'telehealthConfig', 'public')).catch(() => null),
        getDocs(query(collection(db, 'therapists'), where('active', '==', true), orderBy('order', 'asc'))).catch(
          () => null,
        ),
      ]);
      if (cfgSnap?.exists()) {
        setConfig({ ...DEFAULT_TELEHEALTH_CONFIG, ...(cfgSnap.data() as TelehealthConfig) });
      }
      if (tSnap) {
        setTherapists(
          tSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TherapistProfile, 'id'>) })),
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const loadUserSessions = async () => {
    if (!user) {
      setPatientSessions([]);
      setTherapistSessions([]);
      return;
    }
    try {
      const [pSnap, tSnap] = await Promise.all([
        getDocs(
          query(collection(db, 'telehealthSessions'), where('patientUid', '==', user.uid)),
        ).catch(() => null),
        getDocs(
          query(collection(db, 'telehealthSessions'), where('therapistUid', '==', user.uid)),
        ).catch(() => null),
      ]);
      if (pSnap) {
        setPatientSessions(
          pSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TelehealthSession, 'id'>) })),
        );
      }
      if (tSnap) {
        const list = tSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<TelehealthSession, 'id'>),
        }));
        setTherapistSessions(list);
      }
    } catch {
      // Non-fatal
    }
  };

  useEffect(() => {
    void loadDirectoryAndConfig();
  }, []);

  useEffect(() => {
    if (user) {
      setBookingForm((prev) => ({
        ...prev,
        patientName: prev.patientName || user.displayName || '',
      }));
    }
    void loadUserSessions();
  }, [user]);

  // Verify SSLCommerz return callback params on load
  useEffect(() => {
    const params = parseTelehealthQueryFromHash(window.location.hash);
    const payment = params.get('payment');
    const sessionId = params.get('sessionId') || '';
    const receipt = params.get('receipt') || '';
    const valId = params.get('valId') || '';
    if (!payment) return;

    if (payment === 'cancel') {
      notify(lang === 'bn' ? 'পেমেন্ট বাতিল করা হয়েছে।' : 'Payment was cancelled.', 'info');
      setViewMode('my_sessions');
      return;
    }
    if (payment === 'fail') {
      notify(lang === 'bn' ? 'পেমেন্ট সম্পন্ন হয়নি। আবার চেষ্টা করুন।' : 'Payment failed. Please retry.', 'error');
      setViewMode('my_sessions');
      return;
    }
    if (payment === 'success' && sessionId && user) {
      void (async () => {
        try {
          const idToken = await user.getIdToken();
          const res = await fetch('/api/payments/sslcommerz/verify', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${idToken}`,
            },
            body: JSON.stringify({ sessionId, valId, receipt }),
          });
          const data = (await res.json()) as {
            ok?: boolean;
            verified?: boolean;
            receipt?: string;
          };
          if (data.ok && data.verified) {
            const finalReceipt = data.receipt || receipt;
            if (finalReceipt) {
              setVerifiedReceipts((prev) => ({ ...prev, [sessionId]: finalReceipt }));
            }
            setViewMode('my_sessions');
            notify(
              lang === 'bn'
                ? 'পেমেন্ট যাচাই হয়েছে! এখন ভিডিও রুমে যুক্ত হতে পারবেন।'
                : 'Payment verified! You can now join your video session.',
              'success',
            );
          }
        } catch {
          // Ignore
        }
      })();
    }
  }, [user, lang, notify]);

  const isTherapistUser = therapistSessions.length > 0 || therapists.some((t) => user && t.therapistUid === user.uid);

  const handleBookSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      await signIn();
      return;
    }
    if (!selectedTherapist) return;
    if (!bookingForm.childName.trim() || !bookingForm.phone.trim() || !bookingForm.scheduledAt.trim()) {
      notify(
        lang === 'bn' ? 'শিশুর নাম, ফোন ও সময় নির্বাচন করুন।' : 'Fill child name, phone, and preferred slot.',
        'error',
      );
      return;
    }

    setCreating(true);
    try {
      const sessionId = `sess-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
      const channelName = `ptl_${sessionId.replace(/[^a-zA-Z0-9]/g, '_')}`;
      await setDoc(doc(db, 'telehealthSessions', sessionId), {
        patientUid: user.uid,
        patientEmail: (user.email || '').toLowerCase(),
        patientName: (bookingForm.patientName || user.displayName || 'Parent').trim().slice(0, 100),
        childName: bookingForm.childName.trim().slice(0, 100),
        childAge: (bookingForm.childAge || 'N/A').trim().slice(0, 40),
        phone: bookingForm.phone.trim().slice(0, 25),
        concernNotes: bookingForm.concernNotes.trim().slice(0, 1000),
        therapistId: selectedTherapist.id,
        therapistUid: selectedTherapist.therapistUid || '',
        therapistNameBn: selectedTherapist.nameBn,
        therapistNameEn: selectedTherapist.nameEn,
        scheduledAt: bookingForm.scheduledAt.trim().slice(0, 40),
        durationMin: selectedTherapist.durationMin || config.defaultDurationMin || 40,
        feeBdt: selectedTherapist.feeBdt,
        currency: config.currency || 'BDT',
        channelName,
        paymentStatus: 'pending',
        paymentMethod: '',
        tranId: '',
        valId: '',
        status: 'awaiting_payment',
        prescriptionApproved: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setSelectedTherapist(null);
      setBookingForm({
        patientName: user.displayName || '',
        childName: '',
        childAge: '',
        phone: '',
        scheduledAt: '',
        concernNotes: '',
      });
      await loadUserSessions();
      setViewMode('my_sessions');
      notify(
        lang === 'bn'
          ? 'বুকিং তৈরি হয়েছে। SSLCommerz দিয়ে পেমেন্ট সম্পন্ন করে ভিডিও সেশন নিশ্চিত করুন।'
          : 'Session reserved. Complete SSLCommerz payment to unlock your video room.',
        'success',
      );
    } catch {
      notify(lang === 'bn' ? 'বুকিং সংরক্ষণ করা যায়নি।' : 'Could not create booking.', 'error');
    } finally {
      setCreating(false);
    }
  };

  const handlePaySslCommerz = async (sess: TelehealthSession) => {
    if (!user) return;
    setPayingSessionId(sess.id);
    try {
      const idToken = await user.getIdToken();
      const res = await fetch('/api/payments/sslcommerz/init', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ sessionId: sess.id }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        gatewayUrl?: string;
        tranId?: string;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.gatewayUrl) {
        notify(
          data.error ||
            (lang === 'bn'
              ? 'SSLCommerz গেটওয়ে চালু করা যায়নি। অ্যাডমিনকে Credentials সেট করতে বলুন।'
              : 'SSLCommerz gateway is not ready yet.'),
          'error',
        );
        return;
      }
      if (data.tranId) {
        await updateDoc(doc(db, 'telehealthSessions', sess.id), {
          tranId: data.tranId,
          updatedAt: serverTimestamp(),
        }).catch(() => undefined);
      }
      // Redirect safely inside top frame / current window to SSLCommerz HTTPS checkout
      window.location.href = data.gatewayUrl;
    } catch {
      notify(lang === 'bn' ? 'পেমেন্ট সার্ভারে সংযোগ হয়নি।' : 'Payment server error.', 'error');
    } finally {
      setPayingSessionId(null);
    }
  };

  const openApprovedPrescription = async (sess: TelehealthSession) => {
    try {
      const snap = await getDoc(
        doc(db, 'telehealthSessions', sess.id, 'notes', 'approved_prescription'),
      );
      if (!snap.exists()) {
        notify(
          lang === 'bn' ? 'প্রেসক্রিপশন এখনো প্রস্তুত নয়।' : 'Care plan is not ready yet.',
          'info',
        );
        return;
      }
      const data = snap.data() as SessionClinicalNote;
      setViewingRx({
        session: sess,
        plan: parseActionPlan(data.actionPlanJson),
        citations: parseCitations(data.citationsJson),
        finalNote: data.therapistFinalNote || '',
      });
    } catch {
      notify(
        lang === 'bn' ? 'প্রেসক্রিপশন দেখার অনুমতি পাওয়া যায়নি।' : 'Unable to view approved care plan.',
        'error',
      );
    }
  };

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-[#DCE7F2]">
        <div className="space-y-1">
          <button
            type="button"
            onClick={goHome}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#2563EB] hover:underline mb-1 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            {lang === 'bn' ? 'হোম পেইজে ফিরুন' : 'Back to Home'}
          </button>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#12366A] flex items-center gap-2.5">
            <Video className="w-7 h-7 text-[#2563EB] shrink-0" />
            {lang === 'bn' ? 'অনলাইন ভিডিও থেরাপি পোর্টাল' : 'Online Video Therapy Portal'}
          </h1>
          <p className="text-sm text-[#5F738D] max-w-2xl">
            {lang === 'bn'
              ? 'পছন্দের থেরাপিস্ট নির্বাচন করুন, SSLCommerz দিয়ে নিরাপদে পে করুন এবং সুরক্ষিত ভিডিও রুমে পরামর্শ ও অনুমোদিত কেয়ার প্ল্যান নিন।'
              : 'Choose your preferred specialist, pay securely via SSLCommerz, join encrypted Agora video sessions, and receive therapist-approved care plans.'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {!user ? (
            <button
              type="button"
              onClick={() => void signIn()}
              className="px-5 py-2.5 min-h-[44px] rounded-xl bg-[#2563EB] text-white text-sm font-medium hover:bg-[#1D4ED8] cursor-pointer"
            >
              {lang === 'bn' ? 'গুগল দিয়ে সাইন-ইন' : 'Sign in with Google'}
            </button>
          ) : (
            <div className="text-right">
              <p className="text-xs font-semibold text-[#12366A]">{user.displayName || user.email}</p>
              <p className="text-[11px] text-[#5F738D]">
                {isAdmin
                  ? 'Admin'
                  : isTherapistUser
                    ? lang === 'bn'
                      ? 'থেরাপিস্ট অ্যাকাউন্ট'
                      : 'Therapist'
                    : lang === 'bn'
                      ? 'অভিভাবক অ্যাকাউন্ট'
                      : 'Parent / Patient'}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Instructions banner */}
      {(config.instructionsBn || config.instructionsEn) && (
        <div className="p-4 rounded-2xl bg-[#EFF6FF] border border-[#BFDBFE] flex items-start gap-3 text-sm text-[#1E3A8A]">
          <ShieldCheck className="w-5 h-5 text-[#2563EB] shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            {lang === 'bn' ? config.instructionsBn : config.instructionsEn}
          </p>
        </div>
      )}

      {/* Role-aware Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setViewMode('book')}
          className={`px-4 py-2.5 min-h-[42px] rounded-xl text-sm font-medium cursor-pointer transition-colors ${
            viewMode === 'book'
              ? 'bg-[#12366A] text-white'
              : 'bg-white border border-[#DCE7F2] text-[#334863] hover:bg-[#EEF5FB]'
          }`}
        >
          {lang === 'bn' ? 'থেরাপিস্ট ও বুকিং' : 'Book Specialist'}
        </button>
        <button
          type="button"
          onClick={() => setViewMode('my_sessions')}
          className={`px-4 py-2.5 min-h-[42px] rounded-xl text-sm font-medium cursor-pointer transition-colors ${
            viewMode === 'my_sessions'
              ? 'bg-[#12366A] text-white'
              : 'bg-white border border-[#DCE7F2] text-[#334863] hover:bg-[#EEF5FB]'
          }`}
        >
          {lang === 'bn'
            ? `আমার সেশনসমূহ (${patientSessions.length})`
            : `My Sessions (${patientSessions.length})`}
        </button>
        {(isTherapistUser || isAdmin) && (
          <button
            type="button"
            onClick={() => setViewMode('therapist_desk')}
            className={`inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[42px] rounded-xl text-sm font-medium cursor-pointer transition-colors ${
              viewMode === 'therapist_desk'
                ? 'bg-[#2563EB] text-white'
                : 'bg-white border border-[#BFDBFE] text-[#1D4ED8] hover:bg-[#EFF6FF]'
            }`}
          >
            <UserCheck className="w-4 h-4" />
            {lang === 'bn'
              ? `থেরাপিস্ট ডেস্ক (${therapistSessions.length})`
              : `Therapist Desk (${therapistSessions.length})`}
          </button>
        )}
      </div>

      {/* ---------- DIRECTORY & BOOKING ---------- */}
      {viewMode === 'book' && (
        <div className="space-y-4">
          {loading ? (
            <div className="p-12 text-center text-sm text-[#5F738D]">
              {lang === 'bn' ? 'থেরাপিস্ট তালিকা লোড হচ্ছে...' : 'Loading specialists...'}
            </div>
          ) : therapists.length === 0 ? (
            <div className="p-10 rounded-3xl border border-dashed border-[#DCE7F2] bg-white text-center space-y-2">
              <p className="text-base font-semibold text-[#12366A]">
                {lang === 'bn'
                  ? 'অনলাইন থেরাপিস্ট প্রোফাইল এখনো যুক্ত করা হয়নি'
                  : 'No online therapists published yet'}
              </p>
              <p className="text-xs text-[#5F738D]">
                {lang === 'bn'
                  ? 'অ্যাডমিন প্যানেল → টেলিহেলথ ট্যাব থেকে থেরাপিস্ট ও Agora App ID যুক্ত করলেই বুকিং চালু হবে।'
                  : 'Add specialists and your Agora App ID inside Admin → Telehealth to open bookings.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {therapists.map((t) => (
                <div
                  key={t.id}
                  className="bg-white border border-[#DCE7F2] rounded-3xl p-5 flex flex-col justify-between gap-4 hover:border-[#93C5FD] transition-colors"
                >
                  <div className="space-y-3">
                    <div className="flex items-start gap-3">
                      <div className="w-12 h-12 rounded-2xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center font-bold text-lg shrink-0">
                        {(lang === 'bn' ? t.nameBn : t.nameEn).slice(0, 1)}
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-base font-bold text-[#12366A] leading-snug">
                          {lang === 'bn' ? t.nameBn : t.nameEn}
                        </h3>
                        <p className="text-xs font-medium text-[#2563EB]">
                          {lang === 'bn' ? t.specialtyBn : t.specialtyEn}
                        </p>
                      </div>
                    </div>
                    {(t.bioBn || t.bioEn) && (
                      <p className="text-xs text-[#5F738D] leading-relaxed line-clamp-3">
                        {lang === 'bn' ? t.bioBn : t.bioEn}
                      </p>
                    )}
                    <div className="flex flex-wrap items-center gap-3 text-xs text-[#334863] pt-1">
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Clock className="w-3.5 h-3.5 text-[#2563EB]" />
                        {t.durationMin} {lang === 'bn' ? 'মিনিট' : 'min'}
                      </span>
                      <span className="font-bold text-[#12366A] tabular-nums">৳{t.feeBdt}</span>
                    </div>
                    {(t.availabilityBn || t.availabilityEn) && (
                      <p className="text-[11px] text-[#5F738D] flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 shrink-0" />
                        {lang === 'bn' ? t.availabilityBn : t.availabilityEn}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      if (!user) {
                        void signIn();
                        return;
                      }
                      setSelectedTherapist(t);
                    }}
                    className="w-full min-h-[44px] rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-medium cursor-pointer"
                  >
                    {lang === 'bn' ? 'সেশন বুক করুন' : 'Book Video Session'}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ---------- PATIENT SESSIONS ---------- */}
      {viewMode === 'my_sessions' && (
        <div className="space-y-4">
          {!user ? (
            <div className="p-10 rounded-3xl bg-white border border-[#DCE7F2] text-center space-y-3">
              <Lock className="w-8 h-8 text-[#2563EB] mx-auto" />
              <p className="text-sm text-[#334863]">
                {lang === 'bn'
                  ? 'আপনার বুকিং ও প্রেসক্রিপশন দেখতে গুগল দিয়ে সাইন-ইন করুন।'
                  : 'Sign in with Google to view your private sessions and approved care plans.'}
              </p>
              <button
                type="button"
                onClick={() => void signIn()}
                className="px-5 py-2.5 min-h-[44px] rounded-xl bg-[#2563EB] text-white text-sm font-medium cursor-pointer"
              >
                {lang === 'bn' ? 'সাইন-ইন করুন' : 'Sign In'}
              </button>
            </div>
          ) : patientSessions.length === 0 ? (
            <div className="p-10 rounded-3xl bg-white border border-dashed border-[#DCE7F2] text-center text-sm text-[#5F738D]">
              {lang === 'bn'
                ? 'আপনার এখনো কোনো ভিডিও সেশন বুক করা নেই।'
                : 'You have not booked any video consultations yet.'}
            </div>
          ) : (
            <div className="space-y-3">
              {patientSessions.map((sess) => {
                const isPaid = sess.paymentStatus === 'paid' || Boolean(verifiedReceipts[sess.id]);
                return (
                  <div
                    key={sess.id}
                    className="p-5 rounded-3xl bg-white border border-[#DCE7F2] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-bold text-[#12366A]">
                          {lang === 'bn' ? sess.therapistNameBn : sess.therapistNameEn}
                        </h3>
                        <span
                          className={`text-[11px] font-medium px-2.5 py-0.5 rounded-full ${
                            isPaid
                              ? 'bg-[#F0FDF4] text-[#15803D]'
                              : 'bg-[#FFF7ED] text-[#C2410C]'
                          }`}
                        >
                          {isPaid
                            ? lang === 'bn'
                              ? 'পেমেন্ট নিশ্চিত'
                              : 'Paid'
                            : lang === 'bn'
                              ? 'পেমেন্ট বাকি'
                              : 'Payment Pending'}
                        </span>
                      </div>
                      <p className="text-xs text-[#5F738D] tabular-nums">
                        {sess.childName} ({sess.childAge}) · {sess.scheduledAt} · ৳{sess.feeBdt}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {!isPaid ? (
                        <button
                          type="button"
                          disabled={payingSessionId === sess.id}
                          onClick={() => void handlePaySslCommerz(sess)}
                          className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-xs sm:text-sm font-medium disabled:opacity-60 cursor-pointer"
                        >
                          <CreditCard className="w-4 h-4" />
                          {payingSessionId === sess.id
                            ? lang === 'bn'
                              ? 'গেটওয়ে খুলছে...'
                              : 'Opening...'
                            : lang === 'bn'
                              ? 'SSLCommerz দিয়ে পে করুন'
                              : 'Pay via SSLCommerz'}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setActiveCall({ session: sess, role: 'patient' })}
                          className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs sm:text-sm font-medium cursor-pointer"
                        >
                          <Video className="w-4 h-4" />
                          {lang === 'bn' ? 'ভিডিও কলে যুক্ত হন' : 'Join Video Call'}
                        </button>
                      )}

                      {sess.prescriptionApproved && (
                        <button
                          type="button"
                          onClick={() => void openApprovedPrescription(sess)}
                          className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-[#1D4ED8] text-xs sm:text-sm font-medium hover:bg-[#DBEAFE] cursor-pointer"
                        >
                          <FileText className="w-4 h-4" />
                          {lang === 'bn' ? 'প্রেসক্রিপশন দেখুন' : 'View Care Plan'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ---------- THERAPIST RBAC DESK ---------- */}
      {viewMode === 'therapist_desk' && user && (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-white border border-[#DCE7F2] flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-[#5F738D]">
              {lang === 'bn'
                ? 'আপনার RBAC থেরাপিস্ট UID (অ্যাডমিনকে যুক্ত করার জন্য দিন):'
                : 'Your Firebase UID (share with Admin to link your profile):'}
            </span>
            <code className="bg-[#F0F7FD] border border-[#DCE7F2] px-2.5 py-1 rounded-lg text-[#12366A] select-all">
              {user.uid}
            </code>
          </div>

          {therapistSessions.length === 0 ? (
            <div className="p-10 rounded-3xl bg-white border border-dashed border-[#DCE7F2] text-center text-sm text-[#5F738D]">
              {lang === 'bn'
                ? 'আপনার নামে এখনো কোনো বুক করা সেশন নেই।'
                : 'No patient sessions are assigned to your account yet.'}
            </div>
          ) : (
            <div className="space-y-3">
              {therapistSessions.map((sess) => (
                <div
                  key={sess.id}
                  className="p-5 rounded-3xl bg-white border border-[#DCE7F2] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-bold text-[#12366A]">
                        {sess.childName} ({sess.childAge})
                      </h3>
                      <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-[#EFF6FF] text-[#1D4ED8]">
                        {sess.status}
                      </span>
                      {sess.prescriptionApproved && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#15803D]">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {lang === 'bn' ? 'অনুমোদিত' : 'Plan Approved'}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#5F738D] tabular-nums">
                      {sess.patientName} · {sess.scheduledAt} · {sess.paymentStatus}
                    </p>
                    {sess.concernNotes && (
                      <p className="text-xs text-[#334863] max-w-xl">{sess.concernNotes}</p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setActiveCall({ session: sess, role: 'therapist' })}
                    className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 min-h-[44px] rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-medium cursor-pointer shrink-0"
                  >
                    <Sparkles className="w-4 h-4" />
                    {lang === 'bn' ? 'কল ও AI প্রেসক্রিপশন' : 'Start Call & AI Notes'}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Booking Modal */}
      {selectedTherapist && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-[#0B2347]/55 backdrop-blur-xs">
          <form
            onSubmit={handleBookSession}
            className="bg-white w-full max-w-lg rounded-3xl border border-[#DCE7F2] shadow-2xl p-6 space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-[#12366A]">
                  {lang === 'bn' ? 'ভিডিও সেশন বুক করুন' : 'Book Video Consultation'}
                </h2>
                <p className="text-xs text-[#2563EB] mt-0.5 tabular-nums">
                  {lang === 'bn' ? selectedTherapist.nameBn : selectedTherapist.nameEn} · ৳
                  {selectedTherapist.feeBdt} ({selectedTherapist.durationMin} min)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTherapist(null)}
                className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-[#5F738D] hover:bg-[#EEF5FB] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                required
                placeholder={lang === 'bn' ? 'অভিভাবকের নাম' : 'Parent Name'}
                value={bookingForm.patientName}
                onChange={(e) => setBookingForm((p) => ({ ...p, patientName: e.target.value }))}
                className="min-h-[42px] px-3 rounded-xl border border-[#DCE7F2] text-sm text-[#12366A]"
              />
              <input
                type="tel"
                required
                placeholder={lang === 'bn' ? 'মোবাইল নম্বর' : 'Phone Number'}
                value={bookingForm.phone}
                onChange={(e) => setBookingForm((p) => ({ ...p, phone: e.target.value }))}
                className="min-h-[42px] px-3 rounded-xl border border-[#DCE7F2] text-sm text-[#12366A]"
              />
              <input
                type="text"
                required
                placeholder={lang === 'bn' ? 'শিশুর নাম' : 'Child Name'}
                value={bookingForm.childName}
                onChange={(e) => setBookingForm((p) => ({ ...p, childName: e.target.value }))}
                className="min-h-[42px] px-3 rounded-xl border border-[#DCE7F2] text-sm text-[#12366A]"
              />
              <input
                type="text"
                required
                placeholder={lang === 'bn' ? 'শিশুর বয়স (যেমন: ৪ বছর)' : 'Child Age'}
                value={bookingForm.childAge}
                onChange={(e) => setBookingForm((p) => ({ ...p, childAge: e.target.value }))}
                className="min-h-[42px] px-3 rounded-xl border border-[#DCE7F2] text-sm text-[#12366A]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#334863] mb-1">
                {lang === 'bn' ? 'পছন্দের তারিখ ও সময়' : 'Preferred Date & Time'}
              </label>
              <input
                type="datetime-local"
                required
                value={bookingForm.scheduledAt}
                onChange={(e) => setBookingForm((p) => ({ ...p, scheduledAt: e.target.value }))}
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#DCE7F2] text-sm text-[#12366A]"
              />
            </div>

            <textarea
              rows={3}
              placeholder={
                lang === 'bn'
                  ? 'সংক্ষেপে সমস্যার কথা লিখুন (ঐচ্ছিক)...'
                  : 'Briefly describe your child’s goals or concerns (optional)...'
              }
              value={bookingForm.concernNotes}
              onChange={(e) => setBookingForm((p) => ({ ...p, concernNotes: e.target.value }))}
              className="w-full p-3 rounded-xl border border-[#DCE7F2] text-sm text-[#12366A]"
            />

            <button
              type="submit"
              disabled={creating}
              className="w-full min-h-[46px] rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-medium disabled:opacity-60 cursor-pointer"
            >
              {creating
                ? lang === 'bn'
                  ? 'বুকিং হচ্ছে...'
                  : 'Reserving...'
                : lang === 'bn'
                  ? 'বুকিং নিশ্চিত করে পেমেন্টে যান'
                  : 'Reserve Session'}
            </button>
          </form>
        </div>
      )}

      {/* Approved Prescription Viewer (Patient) */}
      {viewingRx && (
        <div className="fixed inset-0 z-[75] flex items-center justify-center p-4 bg-[#0B2347]/55 backdrop-blur-xs">
          <div className="bg-white w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl border border-[#DCE7F2] shadow-2xl p-6 space-y-4">
            <div className="flex items-start justify-between gap-3 border-b border-[#EEF5FB] pb-3">
              <div>
                <h2 className="text-lg font-bold text-[#12366A]">
                  {lang === 'bn' ? 'থেরাপিস্ট-অনুমোদিত কেয়ার প্ল্যান ও প্রেসক্রিপশন' : 'Approved Care Plan'}
                </h2>
                <p className="text-xs text-[#5F738D]">
                  {viewingRx.session.childName} ·{' '}
                  {lang === 'bn' ? viewingRx.session.therapistNameBn : viewingRx.session.therapistNameEn}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewingRx(null)}
                className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-[#5F738D] hover:bg-[#EEF5FB] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {viewingRx.finalNote && (
              <div className="p-4 rounded-2xl bg-[#F0FDF4] border border-[#BBF7D0] text-sm text-[#14532D] whitespace-pre-line">
                <p className="text-xs font-bold mb-1">
                  {lang === 'bn' ? 'থেরাপিস্টের মূল নির্দেশনা' : 'Therapist Recommendation'}
                </p>
                {viewingRx.finalNote}
              </div>
            )}

            {viewingRx.plan && (
              <div className="space-y-3 text-sm text-[#334863]">
                <div>
                  <p className="text-xs font-bold text-[#12366A]">
                    {lang === 'bn' ? 'মূল্যায়ন সারাংশ' : 'Assessment Summary'}
                  </p>
                  <p className="mt-1 leading-relaxed">{viewingRx.plan.clinicalImpression}</p>
                </div>
                <div className="p-3.5 rounded-2xl bg-[#EFF6FF] border border-[#BFDBFE]">
                  <p className="text-xs font-bold text-[#1E40AF]">
                    {lang === 'bn' ? 'সম্ভাব্য উন্নতির সময়সীমা (গবেষণাভিত্তিক)' : 'Typical Progress Timeline'}
                  </p>
                  <p className="mt-1 text-xs text-[#1E3A8A] leading-relaxed">
                    {viewingRx.plan.expectedTimelineRange}
                  </p>
                </div>
                {viewingRx.plan.recommendedInterventions.map((it, idx) => (
                  <div key={idx} className="p-3 rounded-2xl bg-[#F8FBFE] border border-[#DCE7F2] space-y-1 text-xs">
                    <p className="font-bold text-[#12366A]">{it.title}</p>
                    <p className="text-[#2563EB]">{it.frequency}</p>
                    <p>{it.homeActivity}</p>
                  </div>
                ))}
                {viewingRx.citations.length > 0 && (
                  <div className="pt-2 border-t border-[#EEF5FB] space-y-1">
                    <p className="text-xs font-bold text-[#12366A]">
                      {lang === 'bn' ? 'গবেষণা সূত্রসমূহ' : 'Evidence References'}
                    </p>
                    {viewingRx.citations.map((c, idx) => (
                      <a
                        key={idx}
                        href={c.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1.5 text-xs text-[#2563EB] hover:underline"
                      >
                        <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                        <span>{c.title}</span>
                      </a>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Live Agora Video Call Room */}
      {activeCall && (
        <VideoRoomModal
          session={activeCall.session}
          role={activeCall.role}
          paymentReceipt={verifiedReceipts[activeCall.session.id]}
          aiEnabled={config.aiAssistantEnabled}
          onClose={() => {
            setActiveCall(null);
            void loadUserSessions();
          }}
        />
      )}
    </section>
  );
}
