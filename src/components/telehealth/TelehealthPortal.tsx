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
  MessageSquare,
  Printer,
  Bell,
  CalendarClock,
  TrendingUp,
  BookOpen,
  ClipboardList,
  Wallet,
  UserCircle2,
} from 'lucide-react';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useApp } from '../../context/AppContext';
import {
  DEFAULT_TELEHEALTH_CONFIG,
  isSafeAvatarUrl,
  parseActionPlan,
  parseCitations,
  parseTelehealthQueryFromHash,
} from '../../lib/telehealth';
import {
  downloadSessionIcsReminder,
  printApprovedPrescriptionPdf,
  printPaymentReceiptPdf,
} from '../../lib/telehealthPrint';
import { buildWhatsAppUrl } from '../../lib/validation';
import { VideoRoomModal } from './VideoRoomModal';
import { ChildProgressPanel } from './ChildProgressPanel';
import { SessionMessagesModal } from './SessionMessagesModal';
import { SlotManagerPanel } from './SlotManagerPanel';
import { SoapHistoryModal } from './SoapHistoryModal';
import { ExerciseLibraryPanel } from './ExerciseLibraryPanel';
import { PayoutReportPanel } from './PayoutReportPanel';
import { AssignedExercisesModal } from './AssignedExercisesModal';
import { TherapistProfileEditor } from './TherapistProfileEditor';
import type {
  ClinicalActionPlan,
  ResearchCitation,
  SessionClinicalNote,
  TelehealthConfig,
  TelehealthSession,
  TherapistProfile,
  TherapistSlot,
} from '../../types';

export function TelehealthPortal() {
  const { lang, user, userProfile, isAdmin, settings, goHome, navigateTo, notify } = useApp();

  const [config, setConfig] = useState<TelehealthConfig>(DEFAULT_TELEHEALTH_CONFIG);
  const [therapists, setTherapists] = useState<TherapistProfile[]>([]);
  const [patientSessions, setPatientSessions] = useState<TelehealthSession[]>([]);
  const [therapistSessions, setTherapistSessions] = useState<TelehealthSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'book' | 'my_sessions' | 'child_profile' | 'therapist_desk'>('book');
  const [deskTab, setDeskTab] = useState<'sessions' | 'messages' | 'slots' | 'exercises' | 'payouts' | 'profile'>('sessions');
  const [linkedTherapistProfile, setLinkedTherapistProfile] = useState<TherapistProfile | null>(null);

  // Booking form modal + live open slots
  const [selectedTherapist, setSelectedTherapist] = useState<TherapistProfile | null>(null);
  const [openSlots, setOpenSlots] = useState<TherapistSlot[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [selectedSlotId, setSelectedSlotId] = useState('');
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

  // Follow-up chat modal
  const [chatSession, setChatSession] = useState<{
    session: TelehealthSession;
    role: 'patient' | 'therapist' | 'admin';
  } | null>(null);

  // Assigned home exercises modal (patient)
  const [exerciseSession, setExerciseSession] = useState<TelehealthSession | null>(null);

  // SOAP note & patient history modal (therapist)
  const [soapSession, setSoapSession] = useState<TelehealthSession | null>(null);

  // Reschedule request modal (patient)
  const [rescheduleSession, setRescheduleSession] = useState<TelehealthSession | null>(null);
  const [rescheduleForm, setRescheduleForm] = useState({
    requestedSlot: '',
    rescheduleReason: '',
  });
  const [submittingReschedule, setSubmittingReschedule] = useState(false);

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
      setLinkedTherapistProfile(null);
      return;
    }
    const lowerEmail = (user.email || '').toLowerCase();
    const userPhone = user.phoneNumber || '';
    try {
      // Auto-Linking: find any therapist/doctor profile matching verified phone, verified email, or UID
      let myTherapist: TherapistProfile | null = null;
      if (userPhone) {
        const matchByPhone = await getDocs(
          query(collection(db, 'therapists'), where('phone', '==', userPhone)),
        ).catch(() => null);
        if (matchByPhone && !matchByPhone.empty) {
          const d = matchByPhone.docs[0];
          const data = d.data() as Omit<TherapistProfile, 'id'>;
          myTherapist = { id: d.id, ...data };
          if (data.active && !data.therapistUid) {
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
            myTherapist = { ...myTherapist, therapistUid: user.uid };
          }
        }
      }
      if (!myTherapist && lowerEmail && user.emailVerified) {
        const matchByEmail = await getDocs(
          query(collection(db, 'therapists'), where('email', '==', lowerEmail)),
        ).catch(() => null);
        if (matchByEmail && !matchByEmail.empty) {
          const d = matchByEmail.docs[0];
          const data = d.data() as Omit<TherapistProfile, 'id'>;
          myTherapist = { id: d.id, ...data };
          if (data.active && !data.therapistUid) {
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
            myTherapist = { ...myTherapist, therapistUid: user.uid };
          }
        }
      }
      if (!myTherapist) {
        const matchByUid = await getDocs(
          query(collection(db, 'therapists'), where('therapistUid', '==', user.uid)),
        ).catch(() => null);
        if (matchByUid && !matchByUid.empty) {
          const d = matchByUid.docs[0];
          myTherapist = { id: d.id, ...(d.data() as Omit<TherapistProfile, 'id'>) };
        }
      }
      setLinkedTherapistProfile(myTherapist);

      const [pSnap, tByUidSnap, tByEmailSnap, tByPhoneSnap] = await Promise.all([
        getDocs(
          query(collection(db, 'telehealthSessions'), where('patientUid', '==', user.uid)),
        ).catch(() => null),
        getDocs(
          query(collection(db, 'telehealthSessions'), where('therapistUid', '==', user.uid)),
        ).catch(() => null),
        lowerEmail && user.emailVerified
          ? getDocs(
              query(collection(db, 'telehealthSessions'), where('therapistEmail', '==', lowerEmail)),
            ).catch(() => null)
          : Promise.resolve(null),
        userPhone
          ? getDocs(
              query(collection(db, 'telehealthSessions'), where('therapistPhone', '==', userPhone)),
            ).catch(() => null)
          : Promise.resolve(null),
      ]);
      if (pSnap) {
        setPatientSessions(
          pSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TelehealthSession, 'id'>) })),
        );
      }

      const merged = new Map<string, TelehealthSession>();
      for (const snap of [tByUidSnap, tByEmailSnap, tByPhoneSnap]) {
        if (!snap) continue;
        for (const d of snap.docs) {
          const data = { id: d.id, ...(d.data() as Omit<TelehealthSession, 'id'>) };
          merged.set(d.id, data);
          const emailMatch = Boolean(lowerEmail && (data.therapistEmail || '').toLowerCase() === lowerEmail);
          const phoneMatch = Boolean(userPhone && data.therapistPhone === userPhone);
          if (!data.therapistUid && (emailMatch || phoneMatch)) {
            void updateDoc(doc(db, 'telehealthSessions', d.id), {
              therapistUid: user.uid,
              updatedAt: serverTimestamp(),
            }).catch(() => undefined);
          }
        }
      }
      setTherapistSessions(
        Array.from(merged.values()).sort((a, b) => b.scheduledAt.localeCompare(a.scheduledAt)),
      );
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
        patientName: prev.patientName || userProfile?.fullName || user.displayName || '',
        phone: prev.phone || user.phoneNumber || userProfile?.phone || '',
        childName: prev.childName || userProfile?.childName || '',
        childAge: prev.childAge || userProfile?.childAge || '',
      }));
    }
    void loadUserSessions();
  }, [user, userProfile]);

  // Load live open slots whenever booking modal opens for a therapist
  useEffect(() => {
    if (!selectedTherapist) {
      setOpenSlots([]);
      setSelectedSlotId('');
      return;
    }
    let active = true;
    setLoadingSlots(true);
    void (async () => {
      try {
        const snap = await getDocs(
          query(
            collection(db, 'therapistSlots'),
            where('therapistId', '==', selectedTherapist.id),
            where('status', '==', 'open'),
          ),
        );
        if (!active) return;
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<TherapistSlot, 'id'>) }))
          .sort((a, b) => a.isoSlot.localeCompare(b.isoSlot));
        setOpenSlots(list);
      } catch {
        if (active) setOpenSlots([]);
      } finally {
        if (active) setLoadingSlots(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [selectedTherapist]);

  // Honor ?view=my_sessions | child_profile | therapist_desk | book query param from dedicated login pages
  useEffect(() => {
    const syncViewParam = () => {
      const params = parseTelehealthQueryFromHash(window.location.hash);
      const requested = params.get('view');
      if (
        requested === 'book' ||
        requested === 'my_sessions' ||
        requested === 'child_profile' ||
        requested === 'therapist_desk'
      ) {
        setViewMode(requested);
      }
    };
    syncViewParam();
    window.addEventListener('hashchange', syncViewParam);
    return () => window.removeEventListener('hashchange', syncViewParam);
  }, []);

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

  const isTherapistInactive = !isAdmin && Boolean(linkedTherapistProfile && !linkedTherapistProfile.active);
  const isTherapistUser =
    !isTherapistInactive &&
    (Boolean(linkedTherapistProfile) ||
      therapistSessions.length > 0 ||
      therapists.some(
        (t) =>
          user &&
          t.active &&
          (t.therapistUid === user.uid ||
            (user.phoneNumber && Boolean(t.phone) && t.phone === user.phoneNumber) ||
            (user.emailVerified &&
              Boolean(t.email) &&
              t.email.toLowerCase() === (user.email || '').toLowerCase())),
      ));

  const handleBookSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      navigateTo('url', '#/patient-login');
      return;
    }
    if (!selectedTherapist) return;
    const chosenSlot = openSlots.find((s) => s.id === selectedSlotId) || null;
    const finalScheduledAt = chosenSlot ? chosenSlot.isoSlot : bookingForm.scheduledAt.trim();
    if (!bookingForm.childName.trim() || !bookingForm.phone.trim() || !finalScheduledAt) {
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
      const sessionPayload = {
        patientUid: user.uid,
        patientEmail: (user.email || userProfile?.email || '').toLowerCase(),
        patientName: (bookingForm.patientName || userProfile?.fullName || user.displayName || 'Parent').trim().slice(0, 100),
        childName: bookingForm.childName.trim().slice(0, 100),
        childAge: (bookingForm.childAge || 'N/A').trim().slice(0, 40),
        phone: bookingForm.phone.trim().slice(0, 25),
        concernNotes: bookingForm.concernNotes.trim().slice(0, 1000),
        therapistId: selectedTherapist.id,
        therapistUid: selectedTherapist.therapistUid || '',
        therapistEmail: (selectedTherapist.email || '').toLowerCase(),
        therapistPhone: selectedTherapist.phone || '',
        therapistNameBn: selectedTherapist.nameBn,
        therapistNameEn: selectedTherapist.nameEn,
        scheduledAt: finalScheduledAt.slice(0, 40),
        slotId: chosenSlot ? chosenSlot.id : '',
        durationMin: chosenSlot?.durationMin || selectedTherapist.durationMin || config.defaultDurationMin || 40,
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
      };

      if (chosenSlot) {
        // Atomic transaction prevents double-booking if two parents tap the same slot simultaneously
        await runTransaction(db, async (tx) => {
          const slotRef = doc(db, 'therapistSlots', chosenSlot.id);
          const slotSnap = await tx.get(slotRef);
          if (!slotSnap.exists() || slotSnap.data()?.status !== 'open') {
            throw new Error('SLOT_TAKEN');
          }
          tx.update(slotRef, {
            status: 'booked',
            bookedSessionId: sessionId,
            bookedByUid: user.uid,
            updatedAt: serverTimestamp(),
          });
          tx.set(doc(db, 'telehealthSessions', sessionId), sessionPayload);
        });
      } else {
        await setDoc(doc(db, 'telehealthSessions', sessionId), sessionPayload);
      }

      setSelectedTherapist(null);
      setSelectedSlotId('');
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
        config.videoTestMode
          ? lang === 'bn'
            ? 'বুকিং তৈরি হয়েছে! টেস্ট মোড চালু থাকায় SSLCommerz পেমেন্ট ছাড়াই সরাসরি ভিডিও কলে যুক্ত হতে পারবেন।'
            : 'Session booked! Test Mode is ON — you can join the video call directly without payment.'
          : lang === 'bn'
            ? 'বুকিং তৈরি হয়েছে। SSLCommerz দিয়ে পেমেন্ট সম্পন্ন করে ভিডিও সেশন নিশ্চিত করুন।'
            : 'Session reserved. Complete SSLCommerz payment to unlock your video room.',
        'success',
      );
    } catch (err) {
      const taken = err instanceof Error && err.message === 'SLOT_TAKEN';
      notify(
        taken
          ? lang === 'bn'
            ? 'দুঃখিত, এই স্লটটি এইমাত্র অন্য একজন বুক করেছেন। অন্য একটি সময় বেছে নিন।'
            : 'Sorry, this slot was just booked. Please pick another time.'
          : lang === 'bn'
            ? 'বুকিং সংরক্ষণ করা যায়নি।'
            : 'Could not create booking.',
        'error',
      );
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

  const handleSubmitReschedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rescheduleSession || !rescheduleForm.requestedSlot.trim()) return;
    setSubmittingReschedule(true);
    try {
      await updateDoc(doc(db, 'telehealthSessions', rescheduleSession.id), {
        rescheduleStatus: 'requested',
        requestedSlot: rescheduleForm.requestedSlot.trim().slice(0, 40),
        rescheduleReason: rescheduleForm.rescheduleReason.trim().slice(0, 300),
        updatedAt: serverTimestamp(),
      });
      setRescheduleSession(null);
      setRescheduleForm({ requestedSlot: '', rescheduleReason: '' });
      await loadUserSessions();
      notify(
        lang === 'bn'
          ? 'সময় পরিবর্তনের অনুরোধ পাঠানো হয়েছে। থেরাপিস্ট অনুমোদন করলে আপডেট দেখতে পাবেন।'
          : 'Reschedule request sent to your specialist.',
        'success',
      );
    } catch {
      notify(
        lang === 'bn' ? 'অনুরোধ পাঠানো যায়নি। আবার চেষ্টা করুন।' : 'Could not send reschedule request.',
        'error',
      );
    } finally {
      setSubmittingReschedule(false);
    }
  };

  const handleRescheduleDecision = async (
    sess: TelehealthSession,
    decision: 'approved' | 'declined',
  ) => {
    try {
      await updateDoc(doc(db, 'telehealthSessions', sess.id), {
        rescheduleStatus: decision,
        ...(decision === 'approved' && sess.requestedSlot
          ? { scheduledAt: sess.requestedSlot }
          : {}),
        updatedAt: serverTimestamp(),
      });
      await loadUserSessions();
      notify(
        decision === 'approved'
          ? lang === 'bn'
            ? 'নতুন সময় অনুমোদন করা হয়েছে।'
            : 'New slot approved.'
          : lang === 'bn'
            ? 'সময় পরিবর্তনের অনুরোধ প্রত্যাখ্যান করা হয়েছে।'
            : 'Reschedule request declined.',
        'success',
      );
    } catch {
      notify(
        lang === 'bn' ? 'সিদ্ধান্ত সংরক্ষণ করা যায়নি।' : 'Could not update reschedule status.',
        'error',
      );
    }
  };

  const clinicName = lang === 'bn' ? settings.clinicNameBn : settings.clinicNameEn;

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

        <div className="flex flex-wrap items-center gap-2">
          {!user ? (
            <>
              <button
                type="button"
                onClick={() => navigateTo('url', '#/patient-login')}
                className="px-4 py-2.5 min-h-[44px] rounded-xl bg-[#2563EB] text-white text-xs sm:text-sm font-medium hover:bg-[#1D4ED8] cursor-pointer whitespace-nowrap"
              >
                {lang === 'bn' ? 'অভিভাবক লগইন' : 'Patient Login'}
              </button>
              <button
                type="button"
                onClick={() => navigateTo('url', '#/therapist-login')}
                className="px-4 py-2.5 min-h-[44px] rounded-xl border border-[#DCE7F2] bg-white text-[#12366A] text-xs sm:text-sm font-medium hover:bg-[#EEF5FB] cursor-pointer whitespace-nowrap"
              >
                {lang === 'bn' ? 'থেরাপিস্ট লগইন' : 'Therapist Login'}
              </button>
            </>
          ) : (
            <div className="text-right">
              <p className="text-xs font-semibold text-[#12366A]">
                {userProfile?.fullName || user.displayName || user.phoneNumber || user.email}
              </p>
              <p className="text-[11px] text-[#5F738D]">
                {isAdmin
                  ? 'Admin'
                  : isTherapistUser
                    ? linkedTherapistProfile?.clinicianType === 'doctor'
                      ? lang === 'bn'
                        ? 'ডাক্তার অ্যাকাউন্ট'
                        : 'Doctor'
                      : lang === 'bn'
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

      {/* Test Mode Free Video Call banner */}
      {config.videoTestMode && (
        <div className="p-4 rounded-2xl bg-[#FFFBEB] border border-[#FCD34D] flex items-start gap-3 text-sm text-[#92400E]">
          <Video className="w-5 h-5 text-[#B45309] shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            {lang === 'bn'
              ? 'টেস্ট মোড চালু আছে: এখন অভিভাবক এবং নির্ধারিত ডাক্তার/থেরাপিস্ট SSLCommerz পেমেন্ট ছাড়াই সরাসরি ভিডিও কল ও সব টেলিহেলথ সেবা বিনাবাধায় ব্যবহার করতে পারবেন।'
              : 'Test Mode is ON: parents and assigned doctors/therapists can join video calls and use all telehealth services without SSLCommerz payment.'}
          </p>
        </div>
      )}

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
        <button
          type="button"
          onClick={() => setViewMode('child_profile')}
          className={`inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[42px] rounded-xl text-sm font-medium cursor-pointer transition-colors ${
            viewMode === 'child_profile'
              ? 'bg-[#12366A] text-white'
              : 'bg-white border border-[#DCE7F2] text-[#334863] hover:bg-[#EEF5FB]'
          }`}
        >
          <TrendingUp className="w-4 h-4" />
          {lang === 'bn' ? 'সন্তানের প্রোফাইল ও প্রোগ্রেস' : 'Child Progress'}
        </button>
        {isTherapistUser && (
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
              ? `ডাক্তার/থেরাপিস্ট ডেস্ক (${therapistSessions.length})`
              : `Clinician Desk (${therapistSessions.length})`}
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
                      {t.photoUrl && isSafeAvatarUrl(t.photoUrl) ? (
                        <img
                          src={t.photoUrl}
                          alt={lang === 'bn' ? t.nameBn : t.nameEn}
                          className="w-12 h-12 rounded-2xl object-cover shrink-0 border border-[#DCE7F2] bg-[#EFF6FF]"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-2xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center font-bold text-lg shrink-0">
                          {(lang === 'bn' ? t.nameBn : t.nameEn).slice(0, 1)}
                        </div>
                      )}
                      <div className="min-w-0">
                        <h3 className="text-base font-bold text-[#12366A] leading-snug">
                          {lang === 'bn' ? t.nameBn : t.nameEn}
                        </h3>
                        <p className="text-xs font-medium text-[#2563EB]">
                          {t.clinicianType === 'doctor' ? (lang === 'bn' ? 'ডাক্তার · ' : 'Doctor · ') : ''}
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
                        navigateTo('url', '#/patient-login');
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
                  ? 'আপনার বুকিং ও প্রেসক্রিপশন দেখতে মোবাইল OTP বা Google দিয়ে সাইন-ইন করুন।'
                  : 'Sign in with Mobile OTP or Google to view your private sessions and care plans.'}
              </p>
              <button
                type="button"
                onClick={() => navigateTo('url', '#/patient-login')}
                className="px-5 py-2.5 min-h-[44px] rounded-xl bg-[#2563EB] text-white text-sm font-medium cursor-pointer"
              >
                {lang === 'bn' ? 'লগইন / রেজিস্ট্রেশন করুন' : 'Sign In / Register'}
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
                const isTestMode = Boolean(config.videoTestMode);
                const canJoinCall = isPaid || isTestMode;
                const whatsappReminderUrl = settings.whatsapp
                  ? buildWhatsAppUrl(
                      settings.whatsapp,
                      lang === 'bn'
                        ? `আসসালামু আলাইকুম, ${sess.childName}-এর অনলাইন ভিডিও থেরাপি সেশন (${sess.scheduledAt}, থেরাপিস্ট: ${sess.therapistNameBn}) সম্পর্কে রিমাইন্ডার বা সহায়তা চাই।`
                        : `Hello, requesting a reminder/update for ${sess.childName}'s video therapy session on ${sess.scheduledAt} with ${sess.therapistNameEn}.`,
                    )
                  : '';
                return (
                  <div
                    key={sess.id}
                    className="p-5 rounded-3xl bg-white border border-[#DCE7F2] space-y-4"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-base font-bold text-[#12366A]">
                            {lang === 'bn' ? sess.therapistNameBn : sess.therapistNameEn}
                          </h3>
                          <span
                            className={`text-[11px] font-medium px-2.5 py-0.5 rounded-full ${
                              isPaid
                                ? 'bg-[#F0FDF4] text-[#15803D]'
                                : isTestMode
                                  ? 'bg-[#FEF3C7] text-[#92400E]'
                                  : 'bg-[#FFF7ED] text-[#C2410C]'
                            }`}
                          >
                            {isPaid
                              ? lang === 'bn'
                                ? 'পেমেন্ট নিশ্চিত'
                                : 'Paid'
                              : isTestMode
                                ? lang === 'bn'
                                  ? 'টেস্ট মোড — ফ্রি'
                                  : 'Test Mode — Free'
                                : lang === 'bn'
                                  ? 'পেমেন্ট বাকি'
                                  : 'Payment Pending'}
                          </span>
                          {sess.rescheduleStatus && sess.rescheduleStatus !== 'none' && (
                            <span
                              className={`text-[11px] font-medium px-2.5 py-0.5 rounded-full ${
                                sess.rescheduleStatus === 'requested'
                                  ? 'bg-[#FEF3C7] text-[#B45309]'
                                  : sess.rescheduleStatus === 'approved'
                                    ? 'bg-[#F0FDF4] text-[#15803D]'
                                    : 'bg-[#FEE2E2] text-[#B91C1C]'
                              }`}
                            >
                              {sess.rescheduleStatus === 'requested'
                                ? lang === 'bn'
                                  ? `রিশিডিউল অপেক্ষমাণ (${sess.requestedSlot || ''})`
                                  : `Reschedule Pending (${sess.requestedSlot || ''})`
                                : sess.rescheduleStatus === 'approved'
                                  ? lang === 'bn'
                                    ? 'নতুন সময় অনুমোদিত'
                                    : 'Reschedule Approved'
                                  : lang === 'bn'
                                    ? 'রিশিডিউল প্রত্যাখ্যাত'
                                    : 'Reschedule Declined'}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#5F738D] tabular-nums">
                          {sess.childName} ({sess.childAge}) · {sess.scheduledAt} · ৳{sess.feeBdt}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {!canJoinCall ? (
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

                    {/* Patient Portal Utilities: Follow-up Chat, Receipt PDF, Reminder (.ics/WhatsApp), Reschedule */}
                    <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[#EEF5FB]">
                      <button
                        type="button"
                        onClick={() => setChatSession({ session: sess, role: 'patient' })}
                        className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-xl bg-[#F6FAFD] border border-[#DCE7F2] text-xs font-medium text-[#12366A] hover:bg-[#EEF5FB] cursor-pointer"
                      >
                        <MessageSquare className="w-3.5 h-3.5 text-[#2563EB]" />
                        {lang === 'bn' ? 'ফলো-আপ মেসেজ' : 'Follow-Up Chat'}
                      </button>

                      {isPaid && (
                        <button
                          type="button"
                          onClick={() =>
                            printPaymentReceiptPdf({
                              session: sess,
                              lang,
                              clinicName,
                              clinicPhone: settings.phone,
                              paidLabel: lang === 'bn' ? 'পরিশোধিত (Verified)' : 'Paid (Verified)',
                            })
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-xl bg-[#F6FAFD] border border-[#DCE7F2] text-xs font-medium text-[#12366A] hover:bg-[#EEF5FB] cursor-pointer"
                        >
                          <Printer className="w-3.5 h-3.5 text-[#15803D]" />
                          {lang === 'bn' ? 'রিসিপ্ট PDF' : 'Receipt PDF'}
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => setExerciseSession(sess)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-xs font-medium text-[#1D4ED8] hover:bg-[#DBEAFE] cursor-pointer"
                      >
                        <BookOpen className="w-3.5 h-3.5" />
                        {lang === 'bn' ? 'হোম এক্সারসাইজ' : 'Home Exercises'}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          downloadSessionIcsReminder(sess, clinicName);
                          notify(
                            lang === 'bn'
                              ? 'ক্যালেন্ডার রিমাইন্ডার (.ics) ডাউনলোড হয়েছে।'
                              : 'Calendar reminder (.ics) downloaded.',
                            'success',
                          );
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-xl bg-[#F6FAFD] border border-[#DCE7F2] text-xs font-medium text-[#12366A] hover:bg-[#EEF5FB] cursor-pointer"
                      >
                        <Bell className="w-3.5 h-3.5 text-[#EA580C]" />
                        {lang === 'bn' ? 'রিমাইন্ডার (.ics)' : 'Add Reminder'}
                      </button>

                      {whatsappReminderUrl && (
                        <a
                          href={whatsappReminderUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-xl bg-[#F0FDF4] border border-[#BBF7D0] text-xs font-medium text-[#15803D] hover:bg-[#DCFCE7]"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          {lang === 'bn' ? 'WhatsApp অ্যালার্ট' : 'WhatsApp Alert'}
                        </a>
                      )}

                      {sess.status !== 'completed' && sess.status !== 'cancelled' && (
                        <button
                          type="button"
                          onClick={() => {
                            setRescheduleSession(sess);
                            setRescheduleForm({
                              requestedSlot: sess.requestedSlot || sess.scheduledAt || '',
                              rescheduleReason: sess.rescheduleReason || '',
                            });
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-xl bg-[#F6FAFD] border border-[#DCE7F2] text-xs font-medium text-[#334863] hover:bg-[#EEF5FB] cursor-pointer"
                        >
                          <CalendarClock className="w-3.5 h-3.5 text-[#2563EB]" />
                          {lang === 'bn' ? 'সময় পরিবর্তন' : 'Reschedule'}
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

      {/* ---------- CHILD PROFILE & PROGRESS TRACKER ---------- */}
      {viewMode === 'child_profile' && (
        <div>
          {!user ? (
            <div className="p-10 rounded-3xl bg-white border border-[#DCE7F2] text-center space-y-3">
              <Lock className="w-8 h-8 text-[#2563EB] mx-auto" />
              <p className="text-sm text-[#334863]">
                {lang === 'bn'
                  ? 'আপনার সন্তানের ব্যক্তিগত প্রোফাইল ও প্রোগ্রেস ট্র্যাকার দেখতে সাইন-ইন করুন।'
                  : 'Sign in with Google to access your private child profile and progress tracker.'}
              </p>
              <button
                type="button"
                onClick={() => navigateTo('url', '#/patient-login')}
                className="px-5 py-2.5 min-h-[44px] rounded-xl bg-[#2563EB] text-white text-sm font-medium cursor-pointer"
              >
                {lang === 'bn' ? 'লগইন / রেজিস্ট্রেশন করুন' : 'Sign In / Register'}
              </button>
            </div>
          ) : (
            <ChildProgressPanel
              defaultChildName={patientSessions[0]?.childName || ''}
              defaultChildAge={patientSessions[0]?.childAge || ''}
            />
          )}
        </div>
      )}

      {/* ---------- THERAPIST RBAC DESK (PHASE 2) ---------- */}
      {viewMode === 'therapist_desk' && user && isTherapistInactive && (
        <div className="p-8 rounded-3xl bg-[#FFFBEB] border border-[#FDE68A] text-center space-y-2 max-w-xl mx-auto">
          <p className="text-base font-bold text-[#92400E]">
            {lang === 'bn'
              ? 'আপনার থেরাপিস্ট অ্যাকাউন্ট সাময়িকভাবে বন্ধ আছে'
              : 'Your Therapist Account Is Currently Inactive'}
          </p>
          <p className="text-xs text-[#92400E]/90 leading-relaxed">
            {lang === 'bn'
              ? 'পুনরায় অ্যাক্সেস চালু করতে ক্লিনিক অ্যাডমিনের সাথে যোগাযোগ করুন।'
              : 'Please contact the clinic administrator to re-enable access.'}
          </p>
        </div>
      )}

      {viewMode === 'therapist_desk' && user && !isTherapistInactive && (
        <div className="space-y-5">
          {/* Gmail Auto-Link Status */}
          <div className="p-4 rounded-2xl bg-[#F0FDF4] border border-[#BBF7D0] flex flex-wrap items-center justify-between gap-2 text-xs text-[#166534]">
            <span className="flex items-center gap-2 font-medium">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              {linkedTherapistProfile
                ? lang === 'bn'
                  ? `${user.phoneNumber || user.email} দিয়ে আপনার ${linkedTherapistProfile.clinicianType === 'doctor' ? 'ডাক্তার' : 'থেরাপিস্ট'} প্রোফাইল স্বয়ংক্রিয়ভাবে যুক্ত রয়েছে।`
                  : `Auto-linked via verified account (${user.phoneNumber || user.email}).`
                : lang === 'bn'
                  ? `অ্যাডমিন আপনার নম্বর/Gmail (${user.phoneNumber || user.email}) অনুমোদন করলেই অ্যাক্সেস চালু হবে।`
                  : `Ask Admin to approve your account (${user.phoneNumber || user.email}).`}
            </span>
            {linkedTherapistProfile && (
              <span className="inline-flex items-center gap-2 text-[11px] font-semibold text-[#15803D]">
                {linkedTherapistProfile.photoUrl && isSafeAvatarUrl(linkedTherapistProfile.photoUrl) && (
                  <img
                    src={linkedTherapistProfile.photoUrl}
                    alt={lang === 'bn' ? linkedTherapistProfile.nameBn : linkedTherapistProfile.nameEn}
                    className="w-6 h-6 rounded-full object-cover border border-[#86EFAC]"
                  />
                )}
                {lang === 'bn' ? linkedTherapistProfile.nameBn : linkedTherapistProfile.nameEn}
              </span>
            )}
          </div>

          {/* Therapist Desk Sub-Tabs */}
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                {
                  key: 'sessions',
                  bn: `সেশনসমূহ (${therapistSessions.length})`,
                  en: `Sessions (${therapistSessions.length})`,
                  Icon: Video,
                },
                {
                  key: 'messages',
                  bn: `পেশেন্ট মেসেজ (${therapistSessions.length})`,
                  en: `Messages (${therapistSessions.length})`,
                  Icon: MessageSquare,
                },
                { key: 'slots', bn: 'স্লট ক্যালেন্ডার', en: 'Slot Calendar', Icon: Calendar },
                {
                  key: 'exercises',
                  bn: 'এক্সারসাইজ লাইব্রেরি',
                  en: 'Exercise Library',
                  Icon: BookOpen,
                },
                { key: 'payouts', bn: 'পে-আউট হিসাব', en: 'Payout Report', Icon: Wallet },
                { key: 'profile', bn: 'আমার প্রোফাইল', en: 'My Profile', Icon: UserCircle2 },
              ] as const
            ).map(({ key, bn, en, Icon }) => (
              <button
                key={key}
                type="button"
                onClick={() => setDeskTab(key)}
                className={`inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-xl text-xs sm:text-sm font-medium cursor-pointer transition-colors ${
                  deskTab === key
                    ? 'bg-[#12366A] text-white'
                    : 'bg-white border border-[#DCE7F2] text-[#334863] hover:bg-[#EEF5FB]'
                }`}
              >
                <Icon className="w-4 h-4" />
                {lang === 'bn' ? bn : en}
              </button>
            ))}
          </div>

          {/* Sub-tab: Sessions & SOAP */}
          {deskTab === 'sessions' && (
            <>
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
                      className="p-5 rounded-3xl bg-white border border-[#DCE7F2] space-y-3"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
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

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => setSoapSession(sess)}
                            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 min-h-[44px] rounded-xl bg-[#F6FAFD] border border-[#DCE7F2] text-[#12366A] text-xs sm:text-sm font-medium hover:bg-[#EEF5FB] cursor-pointer"
                          >
                            <ClipboardList className="w-4 h-4 text-[#2563EB]" />
                            {lang === 'bn' ? 'SOAP ও হিস্ট্রি' : 'SOAP / History'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setChatSession({ session: sess, role: 'therapist' })}
                            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 min-h-[44px] rounded-xl bg-[#F6FAFD] border border-[#DCE7F2] text-[#12366A] text-xs sm:text-sm font-medium hover:bg-[#EEF5FB] cursor-pointer"
                          >
                            <MessageSquare className="w-4 h-4 text-[#2563EB]" />
                            {lang === 'bn' ? 'মেসেজ' : 'Chat'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setActiveCall({ session: sess, role: 'therapist' })}
                            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[44px] rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs sm:text-sm font-medium cursor-pointer"
                          >
                            <Sparkles className="w-4 h-4" />
                            {lang === 'bn' ? 'কল ও AI প্রেসক্রিপশন' : 'Start Call & AI Notes'}
                          </button>
                        </div>
                      </div>

                      {sess.rescheduleStatus === 'requested' && (
                        <div className="p-3.5 rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] flex flex-wrap items-center justify-between gap-3 text-xs">
                          <div className="space-y-0.5 text-[#92400E]">
                            <p className="font-bold flex items-center gap-1.5">
                              <CalendarClock className="w-4 h-4" />
                              {lang === 'bn'
                                ? `রিশিডিউল অনুরোধ: ${sess.requestedSlot || ''}`
                                : `Reschedule Request: ${sess.requestedSlot || ''}`}
                            </p>
                            {sess.rescheduleReason && <p>{sess.rescheduleReason}</p>}
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => void handleRescheduleDecision(sess, 'approved')}
                              className="px-3 py-1.5 min-h-[36px] rounded-lg bg-[#15803D] text-white font-medium hover:bg-[#166534] cursor-pointer"
                            >
                              {lang === 'bn' ? 'অনুমোদন' : 'Approve'}
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleRescheduleDecision(sess, 'declined')}
                              className="px-3 py-1.5 min-h-[36px] rounded-lg bg-white border border-[#FCA5A5] text-[#B91C1C] font-medium hover:bg-[#FEE2E2] cursor-pointer"
                            >
                              {lang === 'bn' ? 'প্রত্যাখ্যান' : 'Decline'}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {/* Sub-tab: Patient Messages Inbox */}
          {deskTab === 'messages' && (
            <div className="space-y-3">
              {therapistSessions.length === 0 ? (
                <div className="p-10 rounded-3xl bg-white border border-dashed border-[#DCE7F2] text-center text-sm text-[#5F738D]">
                  {lang === 'bn'
                    ? 'কোনো রোগী/অভিভাবকের সেশন এখনো যুক্ত হয়নি। বুকিং এলে এখান থেকেই সরাসরি মেসেজিং করতে পারবেন।'
                    : 'No patient conversations yet. Once a session is booked, you can chat securely here.'}
                </div>
              ) : (
                therapistSessions.map((sess) => (
                  <div
                    key={sess.id}
                    className="p-4 sm:p-5 rounded-3xl bg-white border border-[#DCE7F2] flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-[#93C5FD] transition-colors"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="w-11 h-11 rounded-2xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center font-bold text-base shrink-0">
                        {(sess.childName || sess.patientName || 'P').slice(0, 1)}
                      </div>
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm sm:text-base font-bold text-[#12366A] truncate">
                            {sess.childName} ({sess.childAge})
                          </h3>
                          <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-[#EFF6FF] text-[#1D4ED8]">
                            {sess.status}
                          </span>
                        </div>
                        <p className="text-xs text-[#5F738D] truncate">
                          {lang === 'bn' ? 'অভিভাবক:' : 'Parent:'} {sess.patientName} · {sess.scheduledAt}
                        </p>
                        {sess.concernNotes && (
                          <p className="text-xs text-[#334863] line-clamp-1">{sess.concernNotes}</p>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setChatSession({ session: sess, role: 'therapist' })}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[44px] rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs sm:text-sm font-medium shrink-0 cursor-pointer"
                    >
                      <MessageSquare className="w-4 h-4" />
                      {lang === 'bn' ? 'চ্যাট খুলুন' : 'Open Chat'}
                    </button>
                  </div>
                ))
              )}
            </div>
          )}

          {/* Sub-tab: Live Slot Calendar */}
          {deskTab === 'slots' &&
            (linkedTherapistProfile ? (
              <SlotManagerPanel therapist={linkedTherapistProfile} />
            ) : (
              <div className="p-8 rounded-2xl bg-white border border-dashed border-[#DCE7F2] text-center text-xs text-[#5F738D]">
                {lang === 'bn'
                  ? 'স্লট ম্যানেজার ব্যবহার করতে আপনার থেরাপিস্ট প্রোফাইলটি Gmail দিয়ে যুক্ত থাকতে হবে।'
                  : 'Link your therapist profile by Gmail in Admin → Telehealth to manage open slots.'}
              </div>
            ))}

          {/* Sub-tab: Home Exercise Library */}
          {deskTab === 'exercises' && (
            <ExerciseLibraryPanel
              therapist={linkedTherapistProfile}
              sessions={therapistSessions}
            />
          )}

          {/* Sub-tab: Monthly Payout Report */}
          {deskTab === 'payouts' && (
            <PayoutReportPanel
              sessions={therapistSessions}
              platformFeePercent={config.platformFeePercent ?? 15}
              mode="therapist"
            />
          )}

          {/* Sub-tab: Therapist Self-Service Profile & Avatar */}
          {deskTab === 'profile' &&
            (linkedTherapistProfile ? (
              <TherapistProfileEditor
                key={linkedTherapistProfile.id}
                therapist={linkedTherapistProfile}
                onUpdated={(next) => {
                  setLinkedTherapistProfile(next);
                  setTherapists((prev) => prev.map((t) => (t.id === next.id ? next : t)));
                }}
              />
            ) : (
              <div className="p-8 rounded-2xl bg-white border border-dashed border-[#DCE7F2] text-center text-xs text-[#5F738D]">
                {lang === 'bn'
                  ? 'প্রোফাইল ছবি আপলোড ও এডিট করতে অ্যাডমিন প্যানেল থেকে আপনার Gmail যুক্ত করুন।'
                  : 'Ask Admin to link your Gmail in Admin → Telehealth to edit your profile and photo.'}
              </div>
            ))}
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

            <div className="space-y-2">
              <label className="block text-xs font-medium text-[#334863]">
                {openSlots.length > 0
                  ? lang === 'bn'
                    ? 'ফ্রি স্লট থেকে একটি সময় বেছে নিন (ডাবল বুকিং বন্ধ)'
                    : 'Choose an Available Open Slot'
                  : lang === 'bn'
                    ? 'পছন্দের তারিখ ও সময়'
                    : 'Preferred Date & Time'}
              </label>

              {loadingSlots ? (
                <p className="text-xs text-[#5F738D]">
                  {lang === 'bn' ? 'ফ্রি স্লট যাচাই হচ্ছে...' : 'Checking open slots...'}
                </p>
              ) : openSlots.length > 0 ? (
                <div className="flex flex-wrap gap-2 max-h-36 overflow-y-auto p-2 rounded-xl bg-[#F8FBFE] border border-[#DCE7F2]">
                  {openSlots.map((slot) => {
                    const active = selectedSlotId === slot.id;
                    return (
                      <button
                        key={slot.id}
                        type="button"
                        onClick={() => {
                          setSelectedSlotId(slot.id);
                          setBookingForm((p) => ({ ...p, scheduledAt: slot.isoSlot }));
                        }}
                        className={`px-3 py-2 min-h-[38px] rounded-xl text-xs font-medium tabular-nums border cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#2563EB] text-white border-[#2563EB]'
                            : 'bg-white text-[#12366A] border-[#DCE7F2] hover:border-[#93C5FD]'
                        }`}
                      >
                        {slot.dateStr} · {slot.timeStr}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <input
                  type="datetime-local"
                  required
                  value={bookingForm.scheduledAt}
                  onChange={(e) => setBookingForm((p) => ({ ...p, scheduledAt: e.target.value }))}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#DCE7F2] text-sm text-[#12366A]"
                />
              )}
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
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    printApprovedPrescriptionPdf({
                      session: viewingRx.session,
                      plan: viewingRx.plan,
                      citations: viewingRx.citations,
                      finalNote: viewingRx.finalNote,
                      lang,
                      clinicName,
                      clinicPhone: settings.phone,
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-xl bg-[#2563EB] text-white text-xs font-medium hover:bg-[#1D4ED8] cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  {lang === 'bn' ? 'PDF / প্রিন্ট' : 'Print / PDF'}
                </button>
                <button
                  type="button"
                  onClick={() => setViewingRx(null)}
                  className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-[#5F738D] hover:bg-[#EEF5FB] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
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

      {/* Reschedule Request Modal */}
      {rescheduleSession && (
        <div className="fixed inset-0 z-[72] flex items-center justify-center p-4 bg-[#0B2347]/55 backdrop-blur-xs">
          <form
            onSubmit={handleSubmitReschedule}
            className="bg-white w-full max-w-md rounded-3xl border border-[#DCE7F2] shadow-2xl p-6 space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-[#12366A] flex items-center gap-2">
                  <CalendarClock className="w-5 h-5 text-[#2563EB]" />
                  {lang === 'bn' ? 'সময় পরিবর্তনের অনুরোধ' : 'Request Reschedule'}
                </h2>
                <p className="text-xs text-[#5F738D] mt-0.5">
                  {rescheduleSession.childName} ·{' '}
                  {lang === 'bn' ? rescheduleSession.therapistNameBn : rescheduleSession.therapistNameEn}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRescheduleSession(null)}
                className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-[#5F738D] hover:bg-[#EEF5FB] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#334863] mb-1">
                {lang === 'bn' ? 'নতুন পছন্দের তারিখ ও সময়' : 'Preferred New Date & Time'}
              </label>
              <input
                type="datetime-local"
                required
                value={rescheduleForm.requestedSlot}
                onChange={(e) =>
                  setRescheduleForm((p) => ({ ...p, requestedSlot: e.target.value }))
                }
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#DCE7F2] text-sm text-[#12366A]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#334863] mb-1">
                {lang === 'bn' ? 'সংক্ষিপ্ত কারণ (ঐচ্ছিক)' : 'Reason (optional)'}
              </label>
              <textarea
                rows={3}
                maxLength={300}
                value={rescheduleForm.rescheduleReason}
                onChange={(e) =>
                  setRescheduleForm((p) => ({ ...p, rescheduleReason: e.target.value }))
                }
                placeholder={
                  lang === 'bn'
                    ? 'যেমন: শিশুর জ্বর / অন্য জরুরি কাজ...'
                    : 'e.g., child is unwell / scheduling conflict...'
                }
                className="w-full p-3 rounded-xl border border-[#DCE7F2] text-sm text-[#12366A]"
              />
            </div>

            <button
              type="submit"
              disabled={submittingReschedule}
              className="w-full min-h-[44px] rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-medium disabled:opacity-60 cursor-pointer"
            >
              {submittingReschedule
                ? lang === 'bn'
                  ? 'পাঠানো হচ্ছে...'
                  : 'Sending...'
                : lang === 'bn'
                  ? 'অনুরোধ পাঠান'
                  : 'Submit Request'}
            </button>
          </form>
        </div>
      )}

      {/* Secure Follow-Up Chat Modal */}
      {chatSession && (
        <SessionMessagesModal
          session={chatSession.session}
          senderRole={chatSession.role}
          onClose={() => setChatSession(null)}
        />
      )}

      {/* Assigned Home Exercises Modal (Patient) */}
      {exerciseSession && (
        <AssignedExercisesModal
          session={exerciseSession}
          onClose={() => setExerciseSession(null)}
        />
      )}

      {/* SOAP Notes & Patient History Modal (Therapist) */}
      {soapSession && (
        <SoapHistoryModal
          session={soapSession}
          allSessions={therapistSessions}
          onClose={() => setSoapSession(null)}
        />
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
