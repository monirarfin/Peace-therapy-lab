import React, { useEffect, useState } from 'react';
import {
  Video,
  CheckCircle2,
  AlertCircle,
  Save,
  Plus,
  Trash2,
  Edit3,
  RefreshCw,
  ShieldCheck,
  CreditCard,
  Sparkles,
  Users,
  CalendarCheck,
  ExternalLink,
  MessageSquare,
  Printer,
  CalendarClock,
  ClipboardList,
  BookOpen,
  Wallet,
  Upload,
  Lock,
  Stethoscope,
  Clock,
  XCircle,
} from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, normalizeBdPhone } from '../../lib/firebase';
import { useApp } from '../../context/AppContext';
import {
  DEFAULT_TELEHEALTH_CONFIG,
  DEFAULT_TELEHEALTH_HEALTH,
  compressProfileImage,
  createEmptyTherapist,
  isSafeAvatarUrl,
  isValidAgoraAppId,
} from '../../lib/telehealth';
import { printPaymentReceiptPdf } from '../../lib/telehealthPrint';
import { SessionMessagesModal } from '../telehealth/SessionMessagesModal';
import { SlotManagerPanel } from '../telehealth/SlotManagerPanel';
import { ExerciseLibraryPanel } from '../telehealth/ExerciseLibraryPanel';
import { PayoutReportPanel } from '../telehealth/PayoutReportPanel';
import { SoapHistoryModal } from '../telehealth/SoapHistoryModal';
import type {
  TelehealthConfig,
  TelehealthHealthStatus,
  TelehealthPaymentStatus,
  TelehealthSession,
  TherapistProfile,
  UserProfile,
} from '../../types';

export function TelehealthPanel() {
  const { lang, user, settings, notify, navigateTo, setAdminDrawerOpen } = useApp();

  const [config, setConfig] = useState<TelehealthConfig>(DEFAULT_TELEHEALTH_CONFIG);
  const [health, setHealth] = useState<TelehealthHealthStatus>(DEFAULT_TELEHEALTH_HEALTH);
  const [therapists, setTherapists] = useState<TherapistProfile[]>([]);
  const [sessions, setSessions] = useState<TelehealthSession[]>([]);
  const [pendingClinicians, setPendingClinicians] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingConfig, setSavingConfig] = useState(false);
  const [togglingTestMode, setTogglingTestMode] = useState(false);

  const [editingTherapist, setEditingTherapist] = useState<TherapistProfile | null>(null);
  const [savingTherapist, setSavingTherapist] = useState(false);
  const [chatSession, setChatSession] = useState<TelehealthSession | null>(null);
  const [soapSession, setSoapSession] = useState<TelehealthSession | null>(null);
  const [slotTherapistId, setSlotTherapistId] = useState<string>('');
  const [adminSubView, setAdminSubView] = useState<'overview' | 'slots' | 'exercises' | 'payouts'>('overview');

  const loadAll = async () => {
    setLoading(true);
    try {
      const [healthRes, tSnap, sSnap, pSnap] = await Promise.all([
        fetch('/api/telehealth/health').then((r) => r.json()).catch(() => null),
        getDocs(query(collection(db, 'therapists'), orderBy('order', 'asc'))),
        getDocs(query(collection(db, 'telehealthSessions'), orderBy('createdAt', 'desc'))),
        getDocs(
          query(collection(db, 'userProfiles'), where('approvalStatus', '==', 'pending')),
        ).catch(() => null),
      ]);
      if (healthRes) {
        setHealth({
          agoraCertificateConfigured: Boolean(healthRes.agoraCertificateConfigured),
          sslcommerzConfigured: Boolean(healthRes.sslcommerzConfigured),
          sslcommerzIsLive: Boolean(healthRes.sslcommerzIsLive),
          aiConfigured: Boolean(healthRes.aiConfigured),
          checked: true,
        });
      }
      setTherapists(
        tSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TherapistProfile, 'id'>) })),
      );
      setSessions(
        sSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TelehealthSession, 'id'>) })),
      );
      if (pSnap) {
        setPendingClinicians(
          pSnap.docs
            .map((d) => d.data() as UserProfile)
            .filter((p) => p.role === 'therapist' || p.role === 'doctor'),
        );
      }

      // Config doc
      const { getDoc } = await import('firebase/firestore');
      const cfgSnap = await getDoc(doc(db, 'telehealthConfig', 'public'));
      if (cfgSnap.exists()) {
        setConfig({ ...DEFAULT_TELEHEALTH_CONFIG, ...(cfgSnap.data() as TelehealthConfig) });
      }
    } catch {
      notify(lang === 'bn' ? 'টেলিহেলথ তথ্য লোড হয়নি।' : 'Could not load telehealth data.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
  }, []);

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const cleanId = config.agoraAppId.trim();
    if (!isValidAgoraAppId(cleanId)) {
      notify(
        lang === 'bn'
          ? 'Agora App ID অবশ্যই ৩২ অক্ষরের হেক্সাডেসিমাল (0-9, a-f) হতে হবে।'
          : 'Agora App ID must be a 32-character hex string.',
        'error',
      );
      return;
    }
    setSavingConfig(true);
    try {
      await setDoc(doc(db, 'telehealthConfig', 'public'), {
        agoraEnabled: Boolean(config.agoraEnabled),
        agoraAppId: cleanId,
        sslcommerzEnabled: Boolean(config.sslcommerzEnabled),
        sslcommerzMode: config.sslcommerzMode === 'live' ? 'live' : 'sandbox',
        currency: config.currency === 'USD' ? 'USD' : 'BDT',
        aiAssistantEnabled: Boolean(config.aiAssistantEnabled),
        videoTestMode: Boolean(config.videoTestMode),
        defaultDurationMin: Math.min(120, Math.max(15, Number(config.defaultDurationMin) || 40)),
        platformFeePercent: Math.min(80, Math.max(0, Number(config.platformFeePercent ?? 15))),
        instructionsBn: (config.instructionsBn || '').slice(0, 600),
        instructionsEn: (config.instructionsEn || '').slice(0, 600),
        updatedAt: serverTimestamp(),
        updatedBy: user.uid,
      });
      notify(
        lang === 'bn' ? 'টেলিহেলথ ও Agora সেটিংস সেভ হয়েছে।' : 'Telehealth & Agora settings saved.',
        'success',
      );
    } catch {
      notify(lang === 'bn' ? 'সেটিংস সেভ করা যায়নি।' : 'Could not save settings.', 'error');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleToggleTestMode = async () => {
    if (!user || togglingTestMode) return;
    const nextValue = !config.videoTestMode;
    const cleanId = isValidAgoraAppId(config.agoraAppId.trim()) ? config.agoraAppId.trim() : '';
    setTogglingTestMode(true);
    try {
      await setDoc(doc(db, 'telehealthConfig', 'public'), {
        agoraEnabled: Boolean(config.agoraEnabled),
        agoraAppId: cleanId,
        sslcommerzEnabled: Boolean(config.sslcommerzEnabled),
        sslcommerzMode: config.sslcommerzMode === 'live' ? 'live' : 'sandbox',
        currency: config.currency === 'USD' ? 'USD' : 'BDT',
        aiAssistantEnabled: Boolean(config.aiAssistantEnabled),
        videoTestMode: nextValue,
        defaultDurationMin: Math.min(120, Math.max(15, Number(config.defaultDurationMin) || 40)),
        platformFeePercent: Math.min(80, Math.max(0, Number(config.platformFeePercent ?? 15))),
        instructionsBn: (config.instructionsBn || '').slice(0, 600),
        instructionsEn: (config.instructionsEn || '').slice(0, 600),
        updatedAt: serverTimestamp(),
        updatedBy: user.uid,
      });
      setConfig((prev) => ({ ...prev, videoTestMode: nextValue }));
      notify(
        nextValue
          ? lang === 'bn'
            ? 'টেস্ট মোড চালু হয়েছে — এখন পেমেন্ট ছাড়াই অভিভাবক ও ডাক্তার/থেরাপিস্ট ভিডিও কলে যুক্ত হতে পারবেন।'
            : 'Test Mode enabled — parents and assigned clinicians can now join video calls without payment.'
          : lang === 'bn'
            ? 'টেস্ট মোড বন্ধ হয়েছে — এখন ভিডিও কলের আগে SSLCommerz পেমেন্ট প্রয়োজন হবে।'
            : 'Test Mode disabled — SSLCommerz payment is now required before joining calls.',
        'success',
      );
    } catch {
      notify(
        lang === 'bn' ? 'টেস্ট মোড পরিবর্তন করা যায়নি।' : 'Could not update Test Mode.',
        'error',
      );
    } finally {
      setTogglingTestMode(false);
    }
  };

  const handleSaveTherapist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !editingTherapist) return;
    if (!editingTherapist.nameBn.trim() || !editingTherapist.nameEn.trim()) {
      notify(lang === 'bn' ? 'থেরাপিস্টের নাম দিন।' : 'Enter therapist name.', 'error');
      return;
    }
    setSavingTherapist(true);
    try {
      const id = editingTherapist.id;
      const existing = therapists.find((t) => t.id === id);
      const cleanEmail = editingTherapist.email.trim().toLowerCase();
      const rawPhone = (editingTherapist.phone || '').trim();
      const cleanPhone = rawPhone ? normalizeBdPhone(rawPhone) || rawPhone : '';
      const clinicianType = editingTherapist.clinicianType === 'doctor' ? 'doctor' : 'therapist';
      if (!cleanEmail && !cleanPhone) {
        notify(
          lang === 'bn'
            ? 'অটো-লিংকের জন্য অন্তত মোবাইল নম্বর বা Gmail দিন।'
            : 'Provide at least a phone number or Gmail for auto-linking.',
          'error',
        );
        setSavingTherapist(false);
        return;
      }
      await setDoc(doc(db, 'therapists', id), {
        therapistUid: editingTherapist.therapistUid.trim(),
        email: cleanEmail,
        phone: cleanPhone,
        clinicianType,
        regNo: (editingTherapist.regNo || '').trim().slice(0, 80),
        nameBn: editingTherapist.nameBn.trim().slice(0, 100),
        nameEn: editingTherapist.nameEn.trim().slice(0, 100),
        specialtyBn: (
          editingTherapist.specialtyBn || (clinicianType === 'doctor' ? 'শিশু বিশেষজ্ঞ' : 'স্পিচ থেরাপিস্ট')
        )
          .trim()
          .slice(0, 120),
        specialtyEn: (
          editingTherapist.specialtyEn || (clinicianType === 'doctor' ? 'Pediatric Specialist' : 'Speech Therapist')
        )
          .trim()
          .slice(0, 120),
        credentialsBn: editingTherapist.credentialsBn.trim().slice(0, 160),
        credentialsEn: editingTherapist.credentialsEn.trim().slice(0, 160),
        bioBn: editingTherapist.bioBn.trim().slice(0, 800),
        bioEn: editingTherapist.bioEn.trim().slice(0, 800),
        photoUrl: isSafeAvatarUrl(editingTherapist.photoUrl) ? editingTherapist.photoUrl.trim() : '',
        feeBdt: Math.max(0, Math.min(50000, Number(editingTherapist.feeBdt) || 0)),
        durationMin: Math.max(15, Math.min(120, Number(editingTherapist.durationMin) || 40)),
        experienceYears: Math.max(0, Math.min(60, Number(editingTherapist.experienceYears) || 0)),
        availabilityBn: editingTherapist.availabilityBn.trim().slice(0, 160),
        availabilityEn: editingTherapist.availabilityEn.trim().slice(0, 160),
        active: Boolean(editingTherapist.active),
        order: Number(editingTherapist.order) || 0,
        createdAt: existing?.createdAt || serverTimestamp(),
        updatedAt: serverTimestamp(),
        updatedBy: user.uid,
      });
      await setDoc(doc(db, 'therapistBindings', id), {
        therapistId: id,
        email: cleanEmail,
        phone: cleanPhone,
        therapistUid: editingTherapist.therapistUid.trim(),
        active: Boolean(editingTherapist.active),
        updatedAt: serverTimestamp(),
        updatedBy: user.uid,
      }).catch(() => undefined);
      setEditingTherapist(null);
      notify(lang === 'bn' ? 'ডাক্তার/থেরাপিস্ট প্রোফাইল সেভ হয়েছে।' : 'Clinician profile saved.', 'success');
      await loadAll();
    } catch {
      notify(lang === 'bn' ? 'প্রোফাইল সেভ করা যায়নি।' : 'Could not save profile.', 'error');
    } finally {
      setSavingTherapist(false);
    }
  };

  const handleApproveClinician = async (profile: UserProfile) => {
    if (!user) return;
    try {
      const existingByUid = therapists.find((t) => t.therapistUid === profile.uid);
      const therapistId = existingByUid?.id || `clin-${profile.uid.slice(0, 12)}`;
      const isDoc = profile.role === 'doctor';
      const cleanPhone = profile.phone ? normalizeBdPhone(profile.phone) || profile.phone : '';
      const cleanEmail = (profile.email || '').trim().toLowerCase();

      await setDoc(doc(db, 'therapists', therapistId), {
        therapistUid: profile.uid,
        email: cleanEmail,
        phone: cleanPhone,
        clinicianType: isDoc ? 'doctor' : 'therapist',
        regNo: (profile.regNo || '').trim().slice(0, 80),
        nameBn: profile.fullName.slice(0, 100),
        nameEn: profile.fullName.slice(0, 100),
        specialtyBn: (profile.specialty || (isDoc ? 'শিশু বিশেষজ্ঞ' : 'স্পিচ থেরাপিস্ট')).slice(0, 120),
        specialtyEn: (profile.specialty || (isDoc ? 'Pediatric Doctor' : 'Speech Therapist')).slice(0, 120),
        credentialsBn: profile.regNo ? `Reg: ${profile.regNo}` : '',
        credentialsEn: profile.regNo ? `Reg: ${profile.regNo}` : '',
        bioBn: '',
        bioEn: '',
        photoUrl: existingByUid?.photoUrl || '',
        feeBdt: existingByUid?.feeBdt ?? 1500,
        durationMin: existingByUid?.durationMin ?? config.defaultDurationMin ?? 40,
        experienceYears: existingByUid?.experienceYears ?? 1,
        availabilityBn: existingByUid?.availabilityBn || 'শনি–বৃহস্পতি, বিকাল ৪টা–রাত ৯টা',
        availabilityEn: existingByUid?.availabilityEn || 'Sat–Thu, 4:00 PM–9:00 PM',
        active: true,
        order: existingByUid?.order ?? therapists.length,
        createdAt: existingByUid?.createdAt || serverTimestamp(),
        updatedAt: serverTimestamp(),
        updatedBy: user.uid,
      });
      await setDoc(doc(db, 'therapistBindings', therapistId), {
        therapistId,
        email: cleanEmail,
        phone: cleanPhone,
        therapistUid: profile.uid,
        active: true,
        updatedAt: serverTimestamp(),
        updatedBy: user.uid,
      }).catch(() => undefined);
      await updateDoc(doc(db, 'userProfiles', profile.uid), {
        approvalStatus: 'approved',
        linkedTherapistId: therapistId,
        updatedAt: serverTimestamp(),
      });
      notify(
        lang === 'bn'
          ? `${profile.fullName} অনুমোদিত ও পোর্টালে যুক্ত হয়েছে!`
          : `${profile.fullName} approved and activated!`,
        'success',
      );
      await loadAll();
    } catch {
      notify(lang === 'bn' ? 'অনুমোদন করা যায়নি।' : 'Could not approve request.', 'error');
    }
  };

  const handleDeclineClinician = async (profile: UserProfile) => {
    try {
      await updateDoc(doc(db, 'userProfiles', profile.uid), {
        approvalStatus: 'declined',
        updatedAt: serverTimestamp(),
      });
      notify(lang === 'bn' ? 'আবেদন প্রত্যাখ্যান করা হয়েছে।' : 'Request declined.', 'info');
      await loadAll();
    } catch {
      notify(lang === 'bn' ? 'আপডেট ব্যর্থ হয়েছে।' : 'Could not update request.', 'error');
    }
  };

  const handleDeleteTherapist = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'therapists', id));
      await deleteDoc(doc(db, 'therapistBindings', id)).catch(() => undefined);
      setTherapists((prev) => prev.filter((t) => t.id !== id));
      notify(lang === 'bn' ? 'থেরাপিস্ট মুছে ফেলা হয়েছে।' : 'Therapist removed.', 'info');
    } catch {
      notify(lang === 'bn' ? 'মুছা যায়নি।' : 'Could not delete.', 'error');
    }
  };

  const markPayment = async (sess: TelehealthSession, nextPayment: TelehealthPaymentStatus) => {
    try {
      await updateDoc(doc(db, 'telehealthSessions', sess.id), {
        paymentStatus: nextPayment,
        paymentMethod: nextPayment === 'paid' ? sess.paymentMethod || 'manual_admin' : sess.paymentMethod,
        status: nextPayment === 'paid' ? 'confirmed' : sess.status,
        updatedAt: serverTimestamp(),
      });
      await loadAll();
      notify(lang === 'bn' ? 'পেমেন্ট স্ট্যাটাস আপডেট হয়েছে।' : 'Payment status updated.', 'success');
    } catch {
      notify(lang === 'bn' ? 'আপডেট করা যায়নি।' : 'Could not update payment.', 'error');
    }
  };

  if (loading) {
    return (
      <div className="p-8 text-center text-xs text-[#5F738D]">
        {lang === 'bn' ? 'টেলিহেলথ প্যানেল লোড হচ্ছে...' : 'Loading telehealth console...'}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Quick jump to live portal */}
      <div className="p-4 rounded-2xl bg-[#EFF6FF] border border-[#BFDBFE] flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-bold text-[#12366A] flex items-center gap-1.5">
            <Video className="w-4 h-4 text-[#2563EB]" />
            {lang === 'bn' ? 'পেশেন্ট ও থেরাপিস্ট ভিডিও পোর্টাল' : 'Patient & Therapist Portal'}
          </p>
          <p className="text-xs text-[#334863] mt-0.5">
            {lang === 'bn'
              ? 'অভিভাবক ও থেরাপিস্টরা #/telehealth পাতায় লগইন করে বুকিং, পেমেন্ট ও ভিডিও কল করবেন।'
              : 'Live booking, SSLCommerz checkout, video calls, and approved care plans live at #/telehealth.'}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void loadAll()}
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl bg-white border border-[#DCE7F2] text-[#12366A] hover:bg-[#F8FBFE] cursor-pointer"
            title="Refresh"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setAdminDrawerOpen(false);
              navigateTo('url', '#/telehealth');
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-xl bg-[#2563EB] text-white text-xs font-medium hover:bg-[#1D4ED8] cursor-pointer"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            {lang === 'bn' ? 'পোর্টাল খুলুন' : 'Open Portal'}
          </button>
        </div>
      </div>

      {/* Server Secret Status Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div className="p-3 rounded-xl border border-[#DCE7F2] bg-white flex items-center gap-2.5">
          {health.agoraCertificateConfigured ? (
            <CheckCircle2 className="w-4 h-4 text-[#15803D] shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-[#D97706] shrink-0" />
          )}
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#12366A] truncate">Agora Token Secret</p>
            <p className="text-[11px] text-[#5F738D]">
              {health.agoraCertificateConfigured
                ? lang === 'bn'
                  ? 'টোকেন সুরক্ষিত'
                  : 'Signed tokens active'
                : lang === 'bn'
                  ? 'টেস্টিং মোড (App ID)'
                  : 'Testing mode (App ID)'}
            </p>
          </div>
        </div>

        <div className="p-3 rounded-xl border border-[#DCE7F2] bg-white flex items-center gap-2.5">
          {health.sslcommerzConfigured ? (
            <CheckCircle2 className="w-4 h-4 text-[#15803D] shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-[#D97706] shrink-0" />
          )}
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#12366A] truncate">SSLCommerz Backend</p>
            <p className="text-[11px] text-[#5F738D]">
              {health.sslcommerzConfigured
                ? health.sslcommerzIsLive
                  ? 'Live Ready'
                  : 'Sandbox Ready'
                : lang === 'bn'
                  ? 'Secrets-এ যোগ করুন'
                  : 'Add keys in Secrets'}
            </p>
          </div>
        </div>

        <div className="p-3 rounded-xl border border-[#DCE7F2] bg-white flex items-center gap-2.5">
          {health.aiConfigured ? (
            <CheckCircle2 className="w-4 h-4 text-[#15803D] shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-[#D97706] shrink-0" />
          )}
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#12366A] truncate">AI Clinical Draft</p>
            <p className="text-[11px] text-[#5F738D]">
              {health.aiConfigured
                ? lang === 'bn'
                  ? 'সক্রিয় ও প্রস্তুত'
                  : 'Ready (server-side)'
                : lang === 'bn'
                  ? 'Secrets যাচাই করুন'
                  : 'Check Secrets'}
            </p>
          </div>
        </div>
      </div>

      {/* 1-Click Video Calling Test Mode Toggle */}
      <div
        className={`p-4 sm:p-5 rounded-2xl border transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
          config.videoTestMode
            ? 'bg-[#FFFBEB] border-[#FCD34D]'
            : 'bg-white border-[#DCE7F2]'
        }`}
      >
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Video
              className={`w-4 h-4 shrink-0 ${
                config.videoTestMode ? 'text-[#B45309]' : 'text-[#2563EB]'
              }`}
            />
            <h3 className="text-sm font-bold text-[#12366A]">
              {lang === 'bn'
                ? 'ভিডিও কল টেস্ট মোড (SSLCommerz পেমেন্ট ছাড়াই ফ্রি কল)'
                : 'Video Call Test Mode (Free Calls Without Payment)'}
            </h3>
            <span
              className={`text-[11px] font-semibold px-2 py-0.5 rounded-md ${
                config.videoTestMode
                  ? 'bg-[#FEF3C7] text-[#92400E] border border-[#F59E0B]/40'
                  : 'bg-[#F1F5F9] text-[#475569]'
              }`}
            >
              {config.videoTestMode
                ? lang === 'bn'
                  ? 'চালু (ON)'
                  : 'ON'
                : lang === 'bn'
                  ? 'বন্ধ (OFF)'
                  : 'OFF'}
            </span>
          </div>
          <p className="text-xs text-[#5F738D] leading-relaxed">
            {lang === 'bn'
              ? 'চালু থাকলে অভিভাবক এবং নির্ধারিত ডাক্তার/থেরাপিস্ট পেমেন্ট ছাড়াই সরাসরি ভিডিও কল, ট্রান্সক্রিপ্ট ও AI প্রেসক্রিপশনসহ সব সেবা ব্যবহার করতে পারবেন। প্রাইভেসি আগের মতোই সুরক্ষিত থাকবে—অ্যাডমিন বা অন্য কেউ কলে ঢুকতে পারবেন না।'
              : 'When ON, parents and assigned doctors/therapists can join video calls and use transcripts, AI drafts, and care plans without SSLCommerz payment. Call privacy stays strictly enforced.'}
          </p>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={Boolean(config.videoTestMode)}
          disabled={togglingTestMode}
          onClick={() => void handleToggleTestMode()}
          className={`shrink-0 min-h-[44px] px-4 rounded-xl text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60 inline-flex items-center justify-center gap-2 ${
            config.videoTestMode
              ? 'bg-[#B45309] hover:bg-[#92400E] text-white'
              : 'bg-[#12366A] hover:bg-[#0E2B54] text-white'
          }`}
        >
          <span
            className={`w-2.5 h-2.5 rounded-full ${
              config.videoTestMode ? 'bg-[#FDE68A]' : 'bg-[#93C5FD]'
            }`}
          />
          {togglingTestMode
            ? lang === 'bn'
              ? 'পরিবর্তন হচ্ছে...'
              : 'Updating...'
            : config.videoTestMode
              ? lang === 'bn'
                ? 'টেস্ট মোড বন্ধ করুন'
                : 'Turn Off Test Mode'
              : lang === 'bn'
                ? 'টেস্ট মোড চালু করুন'
                : 'Turn On Test Mode'}
        </button>
      </div>

      {/* Agora & SSLCommerz Configuration Form */}
      <form
        onSubmit={handleSaveConfig}
        className="p-5 rounded-2xl border border-[#DCE7F2] bg-white space-y-4"
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-[#12366A] flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#2563EB]" />
            {lang === 'bn' ? 'Agora App ID ও টেলিহেলথ কনফিগারেশন' : 'Agora App ID & Telehealth Config'}
          </h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-[#334863] mb-1">
              Agora App ID (32-char hex — এখানে বসালেই ভিডিও কল চালু হবে)
            </label>
            <input
              type="text"
              maxLength={32}
              value={config.agoraAppId}
              onChange={(e) => setConfig((p) => ({ ...p, agoraAppId: e.target.value.trim() }))}
              placeholder="e.g. 9f3c2a1b4d5e6f7a8b9c0d1e2f3a4b5c"
              className="w-full min-h-[42px] px-3 rounded-xl border border-[#DCE7F2] bg-[#F8FBFE] text-sm text-[#12366A] font-mono"
            />
            <p className="text-[11px] text-[#5F738D] mt-1">
              {lang === 'bn'
                ? 'প্রোডাকশনে অতিরিক্ত সুরক্ষার জন্য Settings → Secrets-এ AGORA_APP_CERTIFICATE যোগ করুন।'
                : 'For signed production tokens, set AGORA_APP_CERTIFICATE in Settings → Secrets.'}
            </p>
          </div>

          <label className="flex items-center gap-2.5 min-h-[42px] px-3.5 rounded-xl bg-[#F8FBFE] border border-[#DCE7F2] text-sm text-[#12366A] cursor-pointer">
            <input
              type="checkbox"
              checked={config.agoraEnabled}
              onChange={(e) => setConfig((p) => ({ ...p, agoraEnabled: e.target.checked }))}
              className="w-4 h-4 accent-[#2563EB]"
            />
            {lang === 'bn' ? 'Agora ভিডিও কল চালু' : 'Enable Agora Video'}
          </label>

          <label className="flex items-center gap-2.5 min-h-[42px] px-3.5 rounded-xl bg-[#F8FBFE] border border-[#DCE7F2] text-sm text-[#12366A] cursor-pointer">
            <input
              type="checkbox"
              checked={config.aiAssistantEnabled}
              onChange={(e) => setConfig((p) => ({ ...p, aiAssistantEnabled: e.target.checked }))}
              className="w-4 h-4 accent-[#2563EB]"
            />
            <Sparkles className="w-3.5 h-3.5 text-[#2563EB]" />
            {lang === 'bn' ? 'AI প্রেসক্রিপশন ড্রাফট চালু' : 'Enable AI Research Draft'}
          </label>

          <div>
            <label className="block text-xs font-medium text-[#334863] mb-1">
              <CreditCard className="inline w-3.5 h-3.5 mr-1 text-[#2563EB]" />
              {lang === 'bn' ? 'SSLCommerz মোড' : 'SSLCommerz Mode'}
            </label>
            <select
              value={config.sslcommerzMode}
              onChange={(e) =>
                setConfig((p) => ({ ...p, sslcommerzMode: e.target.value as 'sandbox' | 'live' }))
              }
              className="w-full min-h-[42px] px-3 rounded-xl border border-[#DCE7F2] bg-white text-sm text-[#12366A]"
            >
              <option value="sandbox">Sandbox (Testing)</option>
              <option value="live">Live (Production)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#334863] mb-1">
              {lang === 'bn' ? 'ডিফল্ট সেশন সময় (মিনিট)' : 'Default Duration (min)'}
            </label>
            <input
              type="number"
              min={15}
              max={120}
              value={config.defaultDurationMin}
              onChange={(e) =>
                setConfig((p) => ({ ...p, defaultDurationMin: Number(e.target.value) || 40 }))
              }
              className="w-full min-h-[42px] px-3 rounded-xl border border-[#DCE7F2] bg-white text-sm text-[#12366A] tabular-nums"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#334863] mb-1">
              <Wallet className="inline w-3.5 h-3.5 mr-1 text-[#2563EB]" />
              {lang === 'bn' ? 'ক্লিনিক কমিশন (%)' : 'Platform Fee (%)'}
            </label>
            <input
              type="number"
              min={0}
              max={80}
              value={config.platformFeePercent ?? 15}
              onChange={(e) =>
                setConfig((p) => ({
                  ...p,
                  platformFeePercent: Math.min(80, Math.max(0, Number(e.target.value) || 0)),
                }))
              }
              className="w-full min-h-[42px] px-3 rounded-xl border border-[#DCE7F2] bg-white text-sm text-[#12366A] tabular-nums"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={savingConfig}
          className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-medium disabled:opacity-60 cursor-pointer"
        >
          <Save className="w-4 h-4" />
          {savingConfig
            ? lang === 'bn'
              ? 'সংরক্ষণ হচ্ছে...'
              : 'Saving...'
            : lang === 'bn'
              ? 'Agora ও সেটিংস সেভ করুন'
              : 'Save Agora & Settings'}
        </button>
      </form>

      {/* Pending Doctor / Therapist Registration Requests */}
      {pendingClinicians.length > 0 && (
        <div className="p-4 rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] space-y-3">
          <h3 className="text-sm font-bold text-[#92400E] flex items-center gap-2">
            <Clock className="w-4 h-4 shrink-0" />
            {lang === 'bn'
              ? `অনুমোদনের অপেক্ষায় ডাক্তার ও থেরাপিস্ট (${pendingClinicians.length})`
              : `Pending Doctor & Therapist Approvals (${pendingClinicians.length})`}
          </h3>
          <div className="space-y-2">
            {pendingClinicians.map((req) => (
              <div
                key={req.uid}
                className="p-3.5 rounded-xl bg-white border border-[#FDE68A] flex flex-wrap items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#12366A] flex items-center gap-1.5">
                    {req.role === 'doctor' ? (
                      <Stethoscope className="w-3.5 h-3.5 text-[#2563EB]" />
                    ) : (
                      <Users className="w-3.5 h-3.5 text-[#15803D]" />
                    )}
                    {req.fullName}{' '}
                    <span className="text-[11px] font-medium text-[#5F738D]">
                      ({req.role === 'doctor' ? (lang === 'bn' ? 'ডাক্তার' : 'Doctor') : lang === 'bn' ? 'থেরাপিস্ট' : 'Therapist'})
                    </span>
                  </p>
                  <p className="text-xs text-[#5F738D]">
                    {req.phone || req.email}
                    {req.specialty ? ` · ${req.specialty}` : ''}
                    {req.regNo ? ` · Reg: ${req.regNo}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleApproveClinician(req)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 min-h-[36px] rounded-lg bg-[#15803D] text-white text-xs font-medium hover:bg-[#166534] cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {lang === 'bn' ? 'অনুমোদন' : 'Approve'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDeclineClinician(req)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 min-h-[36px] rounded-lg bg-white border border-[#FCA5A5] text-[#B91C1C] text-xs font-medium hover:bg-[#FEE2E2] cursor-pointer"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    {lang === 'bn' ? 'বাতিল' : 'Decline'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Doctor & Therapist Directory & RBAC Access */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-[#12366A] flex items-center gap-2">
            <Users className="w-4 h-4 text-[#2563EB]" />
            {lang === 'bn'
              ? `ডাক্তার ও থেরাপিস্ট তালিকা (${therapists.length})`
              : `Doctors & Therapists (${therapists.length})`}
          </h3>
          <button
            type="button"
            onClick={() => setEditingTherapist(createEmptyTherapist(therapists.length))}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl bg-[#2563EB] text-white text-xs font-medium hover:bg-[#1D4ED8] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            {lang === 'bn' ? 'নতুন যুক্ত করুন' : 'Add Clinician'}
          </button>
        </div>

        {editingTherapist && (
          <form
            onSubmit={handleSaveTherapist}
            className="p-4 rounded-2xl border border-[#BFDBFE] bg-[#EFF6FF] space-y-3"
          >
            <div className="flex flex-wrap items-center gap-3 pb-2 border-b border-[#BFDBFE]">
              <div className="w-14 h-14 rounded-2xl overflow-hidden bg-white border border-[#DCE7F2] flex items-center justify-center shrink-0">
                {editingTherapist.photoUrl && isSafeAvatarUrl(editingTherapist.photoUrl) ? (
                  <img
                    src={editingTherapist.photoUrl}
                    alt={editingTherapist.nameEn || 'Therapist'}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="text-lg font-bold text-[#2563EB]">
                    {(editingTherapist.nameBn || editingTherapist.nameEn || 'T').slice(0, 1)}
                  </span>
                )}
              </div>
              <div className="flex-1 min-w-[200px] space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-medium cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    {lang === 'bn' ? 'ছবি আপলোড' : 'Upload Photo'}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (!file) return;
                        void compressProfileImage(file)
                          .then((dataUrl) =>
                            setEditingTherapist((prev) =>
                              prev ? { ...prev, photoUrl: dataUrl } : prev,
                            ),
                          )
                          .catch(() =>
                            notify(
                              lang === 'bn'
                                ? 'ছবি প্রসেস করা যায়নি (JPG/PNG/WebP, সর্বোচ্চ ৫ MB)।'
                                : 'Could not process image (JPG/PNG/WebP, max 5 MB).',
                              'error',
                            ),
                          );
                      }}
                    />
                  </label>
                  {editingTherapist.photoUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        setEditingTherapist({ ...editingTherapist, photoUrl: '' })
                      }
                      className="px-2.5 py-1.5 min-h-[34px] rounded-lg bg-[#FEE2E2] text-[#DC2626] text-xs font-medium hover:bg-[#FECACA] cursor-pointer"
                    >
                      {lang === 'bn' ? 'ছবি মুছুন' : 'Remove'}
                    </button>
                  )}
                </div>
                <input
                  type="text"
                  placeholder="https://example.com/photo.jpg (optional)"
                  value={editingTherapist.photoUrl.startsWith('data:') ? '' : editingTherapist.photoUrl}
                  onChange={(e) =>
                    setEditingTherapist({ ...editingTherapist, photoUrl: e.target.value })
                  }
                  className="w-full min-h-[34px] px-2.5 rounded-lg border border-[#DCE7F2] bg-white text-[11px] text-[#12366A]"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                required
                placeholder="নাম (বাংলা)"
                value={editingTherapist.nameBn}
                onChange={(e) => setEditingTherapist({ ...editingTherapist, nameBn: e.target.value })}
                className="min-h-[40px] px-3 rounded-xl border border-[#DCE7F2] bg-white text-xs text-[#12366A]"
              />
              <input
                type="text"
                required
                placeholder="Name (English)"
                value={editingTherapist.nameEn}
                onChange={(e) => setEditingTherapist({ ...editingTherapist, nameEn: e.target.value })}
                className="min-h-[40px] px-3 rounded-xl border border-[#DCE7F2] bg-white text-xs text-[#12366A]"
              />
              <input
                type="text"
                placeholder="স্পেশালিটি (বাংলা)"
                value={editingTherapist.specialtyBn}
                onChange={(e) =>
                  setEditingTherapist({ ...editingTherapist, specialtyBn: e.target.value })
                }
                className="min-h-[40px] px-3 rounded-xl border border-[#DCE7F2] bg-white text-xs text-[#12366A]"
              />
              <input
                type="text"
                placeholder="Specialty (English)"
                value={editingTherapist.specialtyEn}
                onChange={(e) =>
                  setEditingTherapist({ ...editingTherapist, specialtyEn: e.target.value })
                }
                className="min-h-[40px] px-3 rounded-xl border border-[#DCE7F2] bg-white text-xs text-[#12366A]"
              />
              <select
                value={editingTherapist.clinicianType || 'therapist'}
                onChange={(e) =>
                  setEditingTherapist({
                    ...editingTherapist,
                    clinicianType: e.target.value as 'therapist' | 'doctor',
                  })
                }
                className="min-h-[40px] px-3 rounded-xl border border-[#DCE7F2] bg-white text-xs font-medium text-[#12366A]"
              >
                <option value="therapist">{lang === 'bn' ? 'ধরন: থেরাপিস্ট' : 'Role: Therapist'}</option>
                <option value="doctor">{lang === 'bn' ? 'ধরন: ডাক্তার' : 'Role: Doctor'}</option>
              </select>
              <input
                type="text"
                placeholder={lang === 'bn' ? 'BMDC / রেজিঃ নম্বর (ঐচ্ছিক)' : 'BMDC / Reg No. (optional)'}
                value={editingTherapist.regNo || ''}
                onChange={(e) =>
                  setEditingTherapist({ ...editingTherapist, regNo: e.target.value })
                }
                className="min-h-[40px] px-3 rounded-xl border border-[#DCE7F2] bg-white text-xs text-[#12366A]"
              />
              <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold text-[#15803D]">
                    {lang === 'bn' ? 'মোবাইল নম্বর (OTP অটো-লিংক)' : 'Mobile (OTP auto-link)'}
                  </label>
                  <input
                    type="tel"
                    placeholder="01712345678"
                    value={editingTherapist.phone || ''}
                    onChange={(e) =>
                      setEditingTherapist({ ...editingTherapist, phone: e.target.value })
                    }
                    className="w-full min-h-[40px] px-3 rounded-xl border border-[#86EFAC] bg-white text-xs text-[#12366A]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold text-[#15803D]">
                    {lang === 'bn' ? 'Gmail (Google অটো-লিংক)' : 'Gmail (Google auto-link)'}
                  </label>
                  <input
                    type="email"
                    placeholder="clinician@gmail.com"
                    value={editingTherapist.email}
                    onChange={(e) =>
                      setEditingTherapist({ ...editingTherapist, email: e.target.value })
                    }
                    className="w-full min-h-[40px] px-3 rounded-xl border border-[#86EFAC] bg-white text-xs text-[#12366A]"
                  />
                </div>
              </div>
              <input
                type="text"
                placeholder={
                  lang === 'bn'
                    ? 'Firebase UID (ঐচ্ছিক — অটো পূরণ হবে)'
                    : 'Firebase UID (optional — auto-filled)'
                }
                value={editingTherapist.therapistUid}
                onChange={(e) =>
                  setEditingTherapist({ ...editingTherapist, therapistUid: e.target.value })
                }
                className="min-h-[40px] px-3 rounded-xl border border-[#DCE7F2] bg-white text-xs text-[#12366A] font-mono sm:col-span-2"
              />
              <input
                type="number"
                min={0}
                placeholder="Fee (BDT)"
                value={editingTherapist.feeBdt}
                onChange={(e) =>
                  setEditingTherapist({ ...editingTherapist, feeBdt: Number(e.target.value) || 0 })
                }
                className="min-h-[40px] px-3 rounded-xl border border-[#DCE7F2] bg-white text-xs text-[#12366A] tabular-nums"
              />
              <input
                type="number"
                min={15}
                max={120}
                placeholder="Duration (min)"
                value={editingTherapist.durationMin}
                onChange={(e) =>
                  setEditingTherapist({
                    ...editingTherapist,
                    durationMin: Number(e.target.value) || 40,
                  })
                }
                className="min-h-[40px] px-3 rounded-xl border border-[#DCE7F2] bg-white text-xs text-[#12366A] tabular-nums"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-[#12366A]">
                <input
                  type="checkbox"
                  checked={editingTherapist.active}
                  onChange={(e) =>
                    setEditingTherapist({ ...editingTherapist, active: e.target.checked })
                  }
                  className="w-4 h-4 accent-[#2563EB]"
                />
                {lang === 'bn' ? 'পোর্টালে দৃশ্যমান (Active)' : 'Active in portal'}
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditingTherapist(null)}
                  className="px-3.5 py-2 rounded-xl border border-[#DCE7F2] bg-white text-xs text-[#334863] cursor-pointer"
                >
                  {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={savingTherapist}
                  className="px-4 py-2 rounded-xl bg-[#2563EB] text-white text-xs font-medium hover:bg-[#1D4ED8] cursor-pointer"
                >
                  {lang === 'bn' ? 'সেভ করুন' : 'Save'}
                </button>
              </div>
            </div>
          </form>
        )}

        <div className="space-y-2">
          {therapists.length === 0 ? (
            <div className="p-6 text-center rounded-2xl border border-dashed border-[#DCE7F2] text-xs text-[#5F738D]">
              {lang === 'bn'
                ? 'কোনো থেরাপিস্ট যোগ করা হয়নি। “নতুন থেরাপিস্ট” বাটনে ক্লিক করে যোগ করুন।'
                : 'No therapists added yet.'}
            </div>
          ) : (
            therapists.map((t) => (
              <div
                key={t.id}
                className="p-3.5 rounded-2xl border border-[#DCE7F2] bg-white flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  {t.photoUrl && isSafeAvatarUrl(t.photoUrl) ? (
                    <img
                      src={t.photoUrl}
                      alt={lang === 'bn' ? t.nameBn : t.nameEn}
                      className="w-10 h-10 rounded-xl object-cover shrink-0 border border-[#DCE7F2] bg-[#EFF6FF]"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center font-bold text-sm shrink-0">
                      {(lang === 'bn' ? t.nameBn : t.nameEn).slice(0, 1)}
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#12366A] truncate">
                      {lang === 'bn' ? t.nameBn : t.nameEn}{' '}
                      <span className="text-xs font-normal text-[#5F738D] tabular-nums">
                        · {t.clinicianType === 'doctor' ? (lang === 'bn' ? 'ডাক্তার' : 'Doctor') : lang === 'bn' ? 'থেরাপিস্ট' : 'Therapist'} · ৳{t.feeBdt} ({t.durationMin}m)
                      </span>
                    </p>
                    <p className="text-xs text-[#5F738D] truncate">
                      {lang === 'bn' ? t.specialtyBn : t.specialtyEn}
                      {t.phone ? ` · ${t.phone}` : ''}
                      {' · '}
                      <span className={t.active ? 'text-[#15803D] font-medium' : 'text-[#B45309] font-medium'}>
                        {t.active
                          ? lang === 'bn'
                            ? 'সক্রিয়'
                            : 'Active'
                          : lang === 'bn'
                            ? 'বন্ধ'
                            : 'Inactive'}
                      </span>
                      {t.therapistUid ? ` · UID: ${t.therapistUid.slice(0, 8)}…` : ' · Auto-links on login'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => setEditingTherapist(t)}
                    className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-[#2563EB] hover:bg-[#EFF6FF] cursor-pointer"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDeleteTherapist(t.id)}
                    className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-[#DC2626] hover:bg-[#FEE2E2] cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Admin Sub-View Navigation */}
      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#DCE7F2]">
        {(
          [
            { key: 'overview', bn: `সেশনসমূহ (${sessions.length})`, en: `Sessions (${sessions.length})`, Icon: CalendarCheck },
            { key: 'payouts', bn: 'পে-আউট রিপোর্ট', en: 'Payout Report', Icon: Wallet },
            { key: 'slots', bn: 'স্লট ম্যানেজার', en: 'Slot Manager', Icon: CalendarClock },
            { key: 'exercises', bn: 'এক্সারসাইজ লাইব্রেরি', en: 'Exercise Library', Icon: BookOpen },
          ] as const
        ).map(({ key, bn, en, Icon }) => (
          <button
            key={key}
            type="button"
            onClick={() => {
              setAdminSubView(key);
              if (key === 'slots' && !slotTherapistId && therapists[0]) {
                setSlotTherapistId(therapists[0].id);
              }
            }}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-xl text-xs font-medium cursor-pointer ${
              adminSubView === key
                ? 'bg-[#12366A] text-white'
                : 'bg-white border border-[#DCE7F2] text-[#334863] hover:bg-[#EEF5FB]'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            {lang === 'bn' ? bn : en}
          </button>
        ))}
      </div>

      {adminSubView === 'payouts' && (
        <PayoutReportPanel
          sessions={sessions}
          platformFeePercent={config.platformFeePercent ?? 15}
          mode="admin"
        />
      )}

      {adminSubView === 'slots' && (
        <div className="space-y-3">
          {therapists.length === 0 ? (
            <p className="text-xs text-[#5F738D] p-6 rounded-2xl border border-dashed border-[#DCE7F2] text-center">
              {lang === 'bn' ? 'প্রথমে একজন থেরাপিস্ট যোগ করুন।' : 'Add a therapist profile first.'}
            </p>
          ) : (
            <>
              <select
                value={slotTherapistId || therapists[0].id}
                onChange={(e) => setSlotTherapistId(e.target.value)}
                className="min-h-[40px] px-3 rounded-xl border border-[#DCE7F2] bg-white text-xs text-[#12366A]"
              >
                {therapists.map((t) => (
                  <option key={t.id} value={t.id}>
                    {lang === 'bn' ? t.nameBn : t.nameEn} ({t.email})
                  </option>
                ))}
              </select>
              <SlotManagerPanel
                therapist={
                  therapists.find((t) => t.id === slotTherapistId) || therapists[0]
                }
              />
            </>
          )}
        </div>
      )}

      {adminSubView === 'exercises' && (
        <ExerciseLibraryPanel
          therapist={therapists[0] || null}
          sessions={sessions}
        />
      )}

      {/* Sessions & Payment Oversight */}
      {adminSubView === 'overview' && (
      <div className="space-y-3">
        <h3 className="text-sm font-bold text-[#12366A] flex items-center gap-2">
          <CalendarCheck className="w-4 h-4 text-[#2563EB]" />
          {lang === 'bn'
            ? `ভিডিও সেশন ও পেমেন্ট তালিকা (${sessions.length})`
            : `Video Sessions & Payments (${sessions.length})`}
        </h3>
        {sessions.length === 0 ? (
          <div className="p-6 text-center rounded-2xl border border-dashed border-[#DCE7F2] text-xs text-[#5F738D]">
            {lang === 'bn' ? 'এখনো কোনো ভিডিও সেশন বুক হয়নি।' : 'No video sessions booked yet.'}
          </div>
        ) : (
          <div className="space-y-2.5">
            {sessions.map((s) => (
              <div
                key={s.id}
                className="p-4 rounded-2xl border border-[#DCE7F2] bg-white space-y-2.5"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-[#12366A]">
                      {s.childName} ({s.childAge}) → {lang === 'bn' ? s.therapistNameBn : s.therapistNameEn}
                    </p>
                    <p className="text-xs text-[#5F738D] tabular-nums">
                      {s.patientName} · {s.phone} · {s.scheduledAt} · ৳{s.feeBdt}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium">
                    <span
                      className={`px-2 py-0.5 rounded-full ${
                        s.paymentStatus === 'paid'
                          ? 'bg-[#F0FDF4] text-[#15803D]'
                          : 'bg-[#FFF7ED] text-[#C2410C]'
                      }`}
                    >
                      {s.paymentStatus}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-[#EFF6FF] text-[#1D4ED8]">
                      {s.status}
                    </span>
                    {s.rescheduleStatus === 'requested' && (
                      <span className="px-2 py-0.5 rounded-full bg-[#FEF3C7] text-[#B45309]">
                        {lang === 'bn' ? 'রিশিডিউল অনুরোধ' : 'Reschedule Req'}
                      </span>
                    )}
                  </div>
                </div>

                {s.rescheduleStatus === 'requested' && (
                  <div className="p-3 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="text-[#92400E] space-y-0.5">
                      <p className="font-semibold flex items-center gap-1">
                        <CalendarClock className="w-3.5 h-3.5" />
                        {lang === 'bn'
                          ? `নতুন সময় অনুরোধ: ${s.requestedSlot || ''}`
                          : `Requested slot: ${s.requestedSlot || ''}`}
                      </p>
                      {s.rescheduleReason && <p>{s.rescheduleReason}</p>}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          void updateDoc(doc(db, 'telehealthSessions', s.id), {
                            rescheduleStatus: 'approved',
                            ...(s.requestedSlot ? { scheduledAt: s.requestedSlot } : {}),
                            updatedAt: serverTimestamp(),
                          })
                            .then(() => {
                              notify(
                                lang === 'bn' ? 'নতুন সময় অনুমোদন হয়েছে।' : 'Reschedule approved.',
                                'success',
                              );
                              void loadAll();
                            })
                            .catch(() =>
                              notify(
                                lang === 'bn' ? 'আপডেট ব্যর্থ হয়েছে।' : 'Update failed.',
                                'error',
                              ),
                            );
                        }}
                        className="px-2.5 py-1 rounded-lg bg-[#15803D] text-white font-medium hover:bg-[#166534] cursor-pointer"
                      >
                        {lang === 'bn' ? 'অনুমোদন' : 'Approve'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          void updateDoc(doc(db, 'telehealthSessions', s.id), {
                            rescheduleStatus: 'declined',
                            updatedAt: serverTimestamp(),
                          })
                            .then(() => {
                              notify(
                                lang === 'bn' ? 'অনুরোধ প্রত্যাখ্যান হয়েছে।' : 'Reschedule declined.',
                                'info',
                              );
                              void loadAll();
                            })
                            .catch(() =>
                              notify(
                                lang === 'bn' ? 'আপডেট ব্যর্থ হয়েছে।' : 'Update failed.',
                                'error',
                              ),
                            );
                        }}
                        className="px-2.5 py-1 rounded-lg bg-white border border-[#FCA5A5] text-[#B91C1C] font-medium hover:bg-[#FEE2E2] cursor-pointer"
                      >
                        {lang === 'bn' ? 'প্রত্যাখ্যান' : 'Decline'}
                      </button>
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#EEF5FB]">
                  {s.paymentStatus !== 'paid' && (
                    <button
                      type="button"
                      onClick={() => void markPayment(s, 'paid')}
                      className="px-3 py-1.5 rounded-lg bg-[#15803D] text-white text-xs font-medium hover:bg-[#166534] cursor-pointer"
                    >
                      {lang === 'bn' ? 'পেমেন্ট নিশ্চিত করুন (Paid)' : 'Mark Paid'}
                    </button>
                  )}
                  {s.paymentStatus === 'paid' && (
                    <button
                      type="button"
                      onClick={() =>
                        printPaymentReceiptPdf({
                          session: s,
                          lang,
                          clinicName: lang === 'bn' ? settings.clinicNameBn : settings.clinicNameEn,
                          clinicPhone: settings.phone,
                          paidLabel: lang === 'bn' ? 'পরিশোধিত (Verified)' : 'Paid (Verified)',
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F6FAFD] border border-[#DCE7F2] text-[#12366A] text-xs font-medium hover:bg-[#EEF5FB] cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5 text-[#15803D]" />
                      {lang === 'bn' ? 'রিসিপ্ট PDF' : 'Receipt PDF'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setSoapSession(s)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F6FAFD] border border-[#DCE7F2] text-[#12366A] text-xs font-medium hover:bg-[#EEF5FB] cursor-pointer"
                  >
                    <ClipboardList className="w-3.5 h-3.5 text-[#2563EB]" />
                    SOAP
                  </button>
                  <button
                    type="button"
                    onClick={() => setChatSession(s)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F6FAFD] border border-[#DCE7F2] text-[#12366A] text-xs font-medium hover:bg-[#EEF5FB] cursor-pointer"
                  >
                    <MessageSquare className="w-3.5 h-3.5 text-[#2563EB]" />
                    {lang === 'bn' ? 'মেসেজ' : 'Chat'}
                  </button>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F8FAFC] border border-[#DCE7F2] text-[#5F738D] text-[11px] font-medium">
                    <Lock className="w-3 h-3" />
                    {lang === 'bn'
                      ? 'ভিডিও কল কেবল অভিভাবক ও নির্ধারিত ডাক্তার/থেরাপিস্টের জন্য'
                      : 'Private call: Guardian ↔ Clinician only'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      )}

      {soapSession && (
        <SoapHistoryModal
          session={soapSession}
          allSessions={sessions}
          onClose={() => setSoapSession(null)}
        />
      )}

      {chatSession && (
        <SessionMessagesModal
          session={chatSession}
          senderRole="admin"
          onClose={() => setChatSession(null)}
        />
      )}
    </div>
  );
}
