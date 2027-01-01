import React, { useEffect, useState } from 'react';
import {
  X,
  Plus,
  Edit3,
  Trash2,
  Eye,
  EyeOff,
  ArrowUp,
  ArrowDown,
  CloudUpload,
  LogOut,
  Phone,
  MessageCircle,
  ShieldCheck,
  RefreshCw,
  Upload,
  ExternalLink,
  Menu as MenuIcon,
  FilePlus2,
} from 'lucide-react';
import { useApp, type AdminTab } from '../../context/AppContext';
import { FontManagerPanel } from './FontManagerPanel';
import { HeroMediaPanel } from './HeroMediaPanel';
import { TrackingPanel } from './TrackingPanel';
import { TelehealthPanel } from './TelehealthPanel';
import {
  ASSETS,
  createEmptyCustomPage,
  createEmptyNavMenu,
  createSectionTemplate,
} from '../../data/defaultContent';
import { buildWhatsAppUrl } from '../../lib/validation';
import {
  SECTION_TYPE_LABELS,
  type AdminRole,
  type Appointment,
  type AppointmentStatus,
  type CustomPage,
  type NavMenu,
  type SectionType,
  type SiteSection,
} from '../../types';

const ADDABLE_TYPES: SectionType[] = [
  'custom_text',
  'services',
  'faq',
  'testimonials',
  'cta_banner',
  'values',
  'therapy_guide',
  'breathing',
  'checklist',
  'specialist',
  'booking',
];

export function AdminDrawer({
  onRequestNewSection,
  onRequestEditSection,
  onRequestNewMenu,
  onRequestEditMenu,
  onRequestNewPage,
  onRequestEditPage,
}: {
  onRequestNewSection: (template: SiteSection) => void;
  onRequestEditSection: (section: SiteSection) => void;
  onRequestNewMenu: (template: NavMenu) => void;
  onRequestEditMenu: (menu: NavMenu) => void;
  onRequestNewPage: (template: CustomPage) => void;
  onRequestEditPage: (page: CustomPage) => void;
}) {
  const {
    lang,
    user,
    isAdmin,
    isBootstrapOwner,
    lastAuthError,
    signIn,
    signInWithGoogleRedirect,
    signOut,
    sections,
    usingFallbackData,
    navMenus,
    menusUsingFallback,
    customPages,
    navigateTo,
    settings,
    adminDrawerOpen,
    setAdminDrawerOpen,
    activeAdminTab,
    setActiveAdminTab,
    seedCloudData,
    deleteSection,
    toggleSectionVisibility,
    moveSection,
    seedDefaultMenus,
    deleteNavMenu,
    toggleNavMenuVisibility,
    moveNavMenu,
    deleteCustomPage,
    toggleCustomPagePublished,
    saveSettings,
    loadAppointments,
    updateAppointment,
    deleteAppointment,
    loadAdmins,
    grantAdmin,
    revokeAdmin,
  } = useApp();

  const [showAddPicker, setShowAddPicker] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmDeleteMenuId, setConfirmDeleteMenuId] = useState<string | null>(null);
  const [confirmDeletePageId, setConfirmDeletePageId] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);
  const [seedingMenus, setSeedingMenus] = useState(false);

  // Appointments state
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loadingAppts, setLoadingAppts] = useState(false);
  const [apptFilter, setApptFilter] = useState<'all' | AppointmentStatus>('all');

  // Settings draft
  const [settingsDraft, setSettingsDraft] = useState(settings);
  const [savingSettings, setSavingSettings] = useState(false);
  const [logoUploadError, setLogoUploadError] = useState('');

  const handleLogoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setLogoUploadError('');
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setLogoUploadError(
        lang === 'bn'
          ? 'অনুগ্রহ করে PNG, JPG বা WebP ছবি নির্বাচন করুন।'
          : 'Please choose a PNG, JPG, or WebP image file.',
      );
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxSide = 220;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        let dataUrl = canvas.toDataURL('image/webp', 0.85);
        if (dataUrl.length > 95000) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.72);
        }
        if (dataUrl.length > 98000) {
          setLogoUploadError(
            lang === 'bn'
              ? 'ছবিটি অনেক বড়—দয়া করে ছোট বা পরিষ্কার লোগো ব্যবহার করুন অথবা ছবির URL দিন।'
              : 'Image is still too large. Please pick a simpler logo or paste an image URL.',
          );
          return;
        }
        setSettingsDraft((prev) => ({ ...prev, logoUrl: dataUrl }));
      };
      img.onerror = () => {
        setLogoUploadError(
          lang === 'bn' ? 'ছবিটি পড়া যায়নি।' : 'Could not read image file.',
        );
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  // Admin roles state
  const [admins, setAdmins] = useState<AdminRole[]>([]);
  const [newAdminUid, setNewAdminUid] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminLabel, setNewAdminLabel] = useState('');

  useEffect(() => {
    setSettingsDraft(settings);
  }, [settings]);

  useEffect(() => {
    if (!adminDrawerOpen || !isAdmin) return;
    if (activeAdminTab === 'bookings') {
      void refreshAppointments();
    }
    if (activeAdminTab === 'admins') {
      void refreshAdmins();
    }
  }, [adminDrawerOpen, isAdmin, activeAdminTab]);

  const refreshAppointments = async () => {
    setLoadingAppts(true);
    try {
      const rows = await loadAppointments();
      setAppointments(rows);
    } finally {
      setLoadingAppts(false);
    }
  };

  const refreshAdmins = async () => {
    try {
      const rows = await loadAdmins();
      setAdmins(rows);
    } catch {
      setAdmins([]);
    }
  };

  const handleSeed = async () => {
    setSeeding(true);
    try {
      await seedCloudData();
    } finally {
      setSeeding(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    await saveSettings(settingsDraft);
    setSavingSettings(false);
  };

  const handleAddAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAdminUid.trim() || !newAdminEmail.trim()) return;
    const ok = await grantAdmin(newAdminUid, newAdminEmail, newAdminLabel || 'Staff Admin');
    if (ok) {
      setNewAdminUid('');
      setNewAdminEmail('');
      setNewAdminLabel('');
      await refreshAdmins();
    }
  };

  if (!adminDrawerOpen) return null;

  const filteredAppointments =
    apptFilter === 'all'
      ? appointments
      : appointments.filter((a) => a.status === apptFilter);

  const statusLabels: Record<AppointmentStatus, { bn: string; en: string; cls: string }> = {
    pending: { bn: 'অপেক্ষমাণ', en: 'Pending', cls: 'bg-[#FFF7ED] text-[#C2410C]' },
    confirmed: { bn: 'নিশ্চিত', en: 'Confirmed', cls: 'bg-[#EFF6FF] text-[#1D4ED8]' },
    completed: { bn: 'সম্পন্ন', en: 'Completed', cls: 'bg-[#F0FDF4] text-[#15803D]' },
    cancelled: { bn: 'বাতিল', en: 'Cancelled', cls: 'bg-[#F1F5F9] text-[#475569]' },
  };

  return (
    <div className="fixed inset-0 z-[60] flex justify-end bg-[#0B2347]/40 backdrop-blur-xs">
      <div className="bg-white w-full max-w-2xl h-full flex flex-col border-l border-[#DCE7F2] shadow-2xl">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#DCE7F2] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <ShieldCheck className="w-5 h-5 text-[#2563EB] shrink-0" />
            <div className="min-w-0">
              <h2 className="text-base font-bold text-[#12366A] truncate">
                {lang === 'bn' ? 'অ্যাডমিন কন্ট্রোল প্যানেল' : 'Admin Console'}
              </h2>
              {user && (
                <p className="text-xs text-[#5F738D] truncate">{user.email}</p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {user && (
              <button
                type="button"
                onClick={() => void signOut()}
                className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-lg border border-[#DCE7F2] text-xs font-medium text-[#334863] hover:bg-[#F8FBFE] cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                {lang === 'bn' ? 'লগআউট' : 'Sign Out'}
              </button>
            )}
            <button
              type="button"
              onClick={() => setAdminDrawerOpen(false)}
              aria-label="Close admin panel"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#5F738D] hover:bg-[#EEF5FB] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Auth gate */}
        {!user ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
            <ShieldCheck className="w-10 h-10 text-[#2563EB] mb-4" />
            <h3 className="text-lg font-bold text-[#12366A] mb-2">
              {lang === 'bn' ? 'অ্যাডমিন হিসেবে সাইন-ইন করুন' : 'Sign in to Manage Peace Therapy Lab'}
            </h3>
            <p className="text-sm text-[#5F738D] max-w-sm leading-relaxed mb-6">
              {lang === 'bn'
                ? 'সেকশন যোগ/ডিলিট করতে এবং অ্যাপয়েন্টমেন্ট দেখতে অনুমোদিত গুগল অ্যাকাউন্ট দিয়ে লগইন করুন।'
                : 'Sign in with an authorized Google account to edit sections and view private booking requests.'}
            </p>
            <div className="flex flex-col items-center gap-3 w-full max-w-sm">
              <button
                type="button"
                onClick={() => void signIn()}
                className="w-full px-6 py-3 min-h-[48px] rounded-xl bg-[#2563EB] text-white text-sm font-medium hover:bg-[#1D4ED8] cursor-pointer"
              >
                {lang === 'bn' ? 'গুগল দিয়ে সাইন-ইন করুন' : 'Sign in with Google'}
              </button>
              <button
                type="button"
                onClick={() => void signInWithGoogleRedirect()}
                className="w-full px-5 py-2.5 min-h-[42px] rounded-xl border border-[#DCE7F2] bg-[#F8FBFE] text-[#12366A] text-xs font-medium hover:bg-[#EEF5FB] cursor-pointer"
              >
                {lang === 'bn'
                  ? 'পপ-আপ ব্লক হলে Redirect দিয়ে লগইন করুন'
                  : 'Use Redirect Login (Mobile / Tablet)'}
              </button>
              {lastAuthError && (
                <div className="w-full p-3.5 rounded-2xl bg-[#FEF2F2] border border-[#FECACA] text-left text-xs text-[#991B1B] space-y-1 leading-relaxed">
                  <p className="font-bold">
                    {lang === 'bn' ? 'সাইন-ইন সমস্যা:' : 'Sign-In Issue:'} {lastAuthError.code}
                  </p>
                  <p>{lastAuthError.message}</p>
                </div>
              )}
            </div>
          </div>
        ) : !isAdmin ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
            <h3 className="text-lg font-bold text-[#12366A] mb-2">
              {lang === 'bn' ? 'অ্যাডমিন অনুমতি প্রয়োজন' : 'Admin Access Required'}
            </h3>
            <p className="text-sm text-[#5F738D] max-w-sm leading-relaxed mb-4">
              {lang === 'bn'
                ? 'এই অ্যাকাউন্টে অ্যাডমিন অনুমতি নেই। মালিককে আপনার UID নিচে শেয়ার করুন।'
                : 'This account does not have admin access yet. Share your UID below with the site owner.'}
            </p>
            <code className="text-xs bg-[#F0F7FD] border border-[#DCE7F2] px-3 py-2 rounded-lg text-[#12366A] select-all break-all">
              {user.uid}
            </code>
          </div>
        ) : (
          <>
            {/* Navigation tabs */}
            <div className="px-5 pt-3 border-b border-[#DCE7F2] flex items-center gap-1 overflow-x-auto shrink-0">
              {(
                [
                  { id: 'sections', bn: 'সেকশনসমূহ', en: 'Sections' },
                  { id: 'heroMedia', bn: 'হিরো মিডিয়া', en: 'Hero Media' },
                  { id: 'menus', bn: 'মেনু ও সাবমেনু', en: 'Menus' },
                  { id: 'pages', bn: 'পেইজসমূহ', en: 'Pages' },
                  { id: 'fonts', bn: 'ফন্ট', en: 'Fonts' },
                  { id: 'telehealth', bn: 'টেলিহেলথ', en: 'Telehealth' },
                  { id: 'bookings', bn: 'বুকিং ইনবক্স', en: 'Bookings' },
                  { id: 'tracking', bn: 'ট্র্যাকিং', en: 'Tracking' },
                  { id: 'settings', bn: 'ক্লিনিক সেটিংস', en: 'Settings' },
                  ...(isBootstrapOwner
                    ? [{ id: 'admins' as const, bn: 'অ্যাডমিন দল', en: 'Admins' }]
                    : []),
                ] satisfies Array<{ id: AdminTab; bn: string; en: string }>
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveAdminTab(t.id)}
                  className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeAdminTab === t.id
                      ? 'border-[#2563EB] text-[#2563EB]'
                      : 'border-transparent text-[#5F738D] hover:text-[#12366A]'
                  }`}
                >
                  {lang === 'bn' ? t.bn : t.en}
                </button>
              ))}
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-5">
              {/* ---------- SECTIONS TAB ---------- */}
              {activeAdminTab === 'sections' && (
                <div className="space-y-4">
                  {usingFallbackData && (
                    <div className="p-4 rounded-2xl bg-[#F0F7FD] border border-[#BFDBFE] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div>
                        <p className="text-sm font-semibold text-[#12366A]">
                          {lang === 'bn'
                            ? 'ক্লাউড ডেটাবেসে ডিফল্ট সেকশন সিঙ্ক করুন'
                            : 'Initialize Cloud Sections'}
                        </p>
                        <p className="text-xs text-[#334863] mt-1">
                          {lang === 'bn'
                            ? 'এক ক্লিকেই সব ডিফল্ট সেকশন Firestore-এ সেভ করুন, যাতে যেকোনো ডিভাইস থেকে এডিট ও ডিলিট করা যায়।'
                            : 'Copy the default Peace Therapy Lab sections into Firestore to enable live cloud editing, reordering, and deletion.'}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={seeding}
                        onClick={() => void handleSeed()}
                        className="shrink-0 inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-[#2563EB] text-white text-sm font-medium hover:bg-[#1D4ED8] disabled:opacity-60 cursor-pointer whitespace-nowrap"
                      >
                        <CloudUpload className="w-4 h-4" />
                        {seeding
                          ? lang === 'bn'
                            ? 'সিঙ্ক হচ্ছে...'
                            : 'Syncing...'
                          : lang === 'bn'
                            ? 'ক্লাউডে সেভ করুন'
                            : 'Sync Defaults'}
                      </button>
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-3">
                    <h3 className="text-sm font-semibold text-[#12366A] tabular-nums">
                      {lang === 'bn'
                        ? `মোট সেকশন: ${sections.length}`
                        : `Total Sections: ${sections.length}`}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setShowAddPicker((v) => !v)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[42px] rounded-xl bg-[#2563EB] text-white text-xs sm:text-sm font-medium hover:bg-[#1D4ED8] cursor-pointer whitespace-nowrap"
                    >
                      <Plus className="w-4 h-4" />
                      {lang === 'bn' ? 'নতুন সেকশন যোগ করুন' : 'Add Section'}
                    </button>
                  </div>

                  {/* Template picker */}
                  {showAddPicker && (
                    <div className="p-4 rounded-2xl border border-[#DCE7F2] bg-[#F8FBFE] space-y-3">
                      <p className="text-xs font-medium text-[#334863]">
                        {lang === 'bn'
                          ? 'কোন ধরনের সেকশন যোগ করতে চান?'
                          : 'Choose a section type to add:'}
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {ADDABLE_TYPES.map((type) => {
                          const info = SECTION_TYPE_LABELS[type];
                          return (
                            <button
                              key={type}
                              type="button"
                              onClick={() => {
                                setShowAddPicker(false);
                                const template = createSectionTemplate(type, sections.length);
                                onRequestNewSection(template);
                              }}
                              className="text-left p-3 rounded-xl bg-white border border-[#DCE7F2] hover:border-[#2563EB] transition-colors cursor-pointer"
                            >
                              <p className="text-sm font-semibold text-[#12366A]">
                                {lang === 'bn' ? info.bn : info.en}
                              </p>
                              <p className="text-xs text-[#5F738D] mt-0.5">
                                {lang === 'bn' ? info.descBn : info.descEn}
                              </p>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Ordered section list */}
                  <div className="space-y-2.5">
                    {sections.map((sec, idx) => {
                      const info = SECTION_TYPE_LABELS[sec.type];
                      const confirming = confirmDeleteId === sec.id;
                      return (
                        <div
                          key={sec.id}
                          className={`p-4 rounded-2xl border transition-colors ${
                            sec.visible
                              ? 'bg-white border-[#DCE7F2]'
                              : 'bg-[#F8FAFC] border-dashed border-[#CBD5E1] opacity-80'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <p className="text-xs text-[#5F738D]">
                                {String(idx + 1).padStart(2, '0')} · {lang === 'bn' ? info.bn : info.en}
                                {!sec.visible && (lang === 'bn' ? ' · লুকানো' : ' · Hidden')}
                              </p>
                              <p className="text-sm font-semibold text-[#12366A] truncate mt-0.5">
                                {lang === 'bn' ? sec.titleBn : sec.titleEn}
                              </p>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              {!usingFallbackData && (
                                <>
                                  <button
                                    type="button"
                                    disabled={idx === 0}
                                    onClick={() => void moveSection(sec.id, 'up')}
                                    aria-label="Move up"
                                    className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#5F738D] hover:bg-[#EEF5FB] disabled:opacity-30 cursor-pointer"
                                  >
                                    <ArrowUp className="w-4 h-4" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={idx === sections.length - 1}
                                    onClick={() => void moveSection(sec.id, 'down')}
                                    aria-label="Move down"
                                    className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#5F738D] hover:bg-[#EEF5FB] disabled:opacity-30 cursor-pointer"
                                  >
                                    <ArrowDown className="w-4 h-4" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => void toggleSectionVisibility(sec)}
                                    aria-label="Toggle visibility"
                                    className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#5F738D] hover:bg-[#EEF5FB] cursor-pointer"
                                  >
                                    {sec.visible ? (
                                      <Eye className="w-4 h-4" />
                                    ) : (
                                      <EyeOff className="w-4 h-4" />
                                    )}
                                  </button>
                                </>
                              )}
                              <button
                                type="button"
                                onClick={() => onRequestEditSection(sec)}
                                aria-label="Edit section"
                                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#2563EB] hover:bg-[#EFF6FF] cursor-pointer"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                              {!usingFallbackData && (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(confirming ? null : sec.id)}
                                  aria-label="Delete section"
                                  className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#DC2626] hover:bg-[#FEE2E2] cursor-pointer"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          </div>

                          {confirming && (
                            <div className="mt-3 pt-3 border-t border-[#FEE2E2] flex items-center justify-between gap-3">
                              <span className="text-xs text-[#991B1B]">
                                {lang === 'bn'
                                  ? 'নিশ্চিতভাবে এই সেকশনটি মুছে ফেলবেন?'
                                  : 'Permanently delete this section?'}
                              </span>
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="px-3 py-1.5 rounded-lg border border-[#DCE7F2] text-xs font-medium text-[#334863] cursor-pointer"
                                >
                                  {lang === 'bn' ? 'না' : 'Cancel'}
                                </button>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await deleteSection(sec.id);
                                    setConfirmDeleteId(null);
                                  }}
                                  className="px-3 py-1.5 rounded-lg bg-[#DC2626] text-white text-xs font-medium hover:bg-[#B91C1C] cursor-pointer"
                                >
                                  {lang === 'bn' ? 'মুছুন' : 'Delete'}
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* ---------- HERO MEDIA TAB ---------- */}
              {activeAdminTab === 'heroMedia' && <HeroMediaPanel />}

              {/* ---------- MENUS & SUBMENUS TAB ---------- */}
              {activeAdminTab === 'menus' && (
                <div className="space-y-4">
                  {menusUsingFallback && (
                    <div className="p-4 rounded-2xl bg-[#F0F7FD] border border-[#BFDBFE] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div>
                        <p className="text-sm font-semibold text-[#12366A]">
                          {lang === 'bn'
                            ? 'ডিফল্ট মেনুগুলো ক্লাউডে সেভ করুন'
                            : 'Initialize Cloud Navigation Menus'}
                        </p>
                        <p className="text-xs text-[#334863] mt-1">
                          {lang === 'bn'
                            ? 'এক ক্লিকেই বর্তমান মেনু ও সাবমেনুগুলো Firestore-এ সংরক্ষণ করুন যাতে যেকোনো মেনু এডিট, সাজানো বা বাদ দিতে পারেন।'
                            : 'Save the starter menus to Firestore so you can freely edit, reorder, or remove them anytime.'}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={seedingMenus}
                        onClick={async () => {
                          setSeedingMenus(true);
                          await seedDefaultMenus();
                          setSeedingMenus(false);
                        }}
                        className="shrink-0 inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-[#2563EB] text-white text-sm font-medium hover:bg-[#1D4ED8] disabled:opacity-60 cursor-pointer whitespace-nowrap"
                      >
                        <CloudUpload className="w-4 h-4" />
                        {seedingMenus
                          ? lang === 'bn'
                            ? 'সিঙ্ক হচ্ছে...'
                            : 'Syncing...'
                          : lang === 'bn'
                            ? 'ক্লাউডে সেভ করুন'
                            : 'Sync Defaults'}
                      </button>
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-3">
                    <h3 className="text-sm font-semibold text-[#12366A] tabular-nums">
                      {lang === 'bn'
                        ? `মোট মেনু: ${navMenus.length}`
                        : `Total Menus: ${navMenus.length}`}
                    </h3>
                    <button
                      type="button"
                      onClick={() => onRequestNewMenu(createEmptyNavMenu(navMenus.length))}
                      className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[42px] rounded-xl bg-[#2563EB] text-white text-xs sm:text-sm font-medium hover:bg-[#1D4ED8] cursor-pointer whitespace-nowrap"
                    >
                      <Plus className="w-4 h-4" />
                      {lang === 'bn' ? 'নতুন মেনু যোগ করুন' : 'Add Menu'}
                    </button>
                  </div>

                  {navMenus.length === 0 ? (
                    <div className="py-10 text-center border border-dashed border-[#DCE7F2] rounded-2xl text-sm text-[#5F738D]">
                      <MenuIcon className="w-7 h-7 mx-auto mb-2 text-[#94A3B8]" />
                      {lang === 'bn'
                        ? 'এখনো কোনো ক্লাউড মেনু নেই। ডিফল্ট সিঙ্ক করুন অথবা নতুন মেনু যোগ করুন।'
                        : 'No cloud menus yet. Sync defaults or add a new menu.'}
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {navMenus.map((menu, idx) => {
                        const confirming = confirmDeleteMenuId === menu.id;
                        const subCount = (menu.children || []).length;
                        const targetSummary =
                          menu.linkType === 'home'
                            ? lang === 'bn'
                              ? 'হোম'
                              : 'Home'
                            : menu.linkType === 'none'
                              ? lang === 'bn'
                                ? 'ড্রপডাউন'
                                : 'Dropdown'
                              : menu.linkType === 'page'
                                ? `#/page/${menu.target}`
                                : menu.linkType === 'url'
                                  ? menu.target
                                  : `#${menu.target}`;

                        return (
                          <div
                            key={menu.id}
                            className={`p-4 rounded-2xl border transition-colors ${
                              menu.visible
                                ? 'bg-white border-[#DCE7F2]'
                                : 'bg-[#F8FAFC] border-dashed border-[#CBD5E1] opacity-80'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0">
                                <p className="text-sm font-semibold text-[#12366A] truncate">
                                  {lang === 'bn' ? menu.labelBn : menu.labelEn}
                                  {!menu.visible && (lang === 'bn' ? ' · লুকানো' : ' · Hidden')}
                                </p>
                                <p className="text-xs text-[#5F738D] truncate mt-0.5 tabular-nums">
                                  {targetSummary}
                                  {subCount > 0 &&
                                    (lang === 'bn'
                                      ? ` · ${subCount}টি সাবমেনু`
                                      : ` · ${subCount} submenus`)}
                                </p>
                              </div>

                              <div className="flex items-center gap-1 shrink-0">
                                {!menusUsingFallback && (
                                  <>
                                    <button
                                      type="button"
                                      disabled={idx === 0}
                                      onClick={() => void moveNavMenu(menu.id, 'up')}
                                      aria-label="Move menu up"
                                      className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#5F738D] hover:bg-[#EEF5FB] disabled:opacity-30 cursor-pointer"
                                    >
                                      <ArrowUp className="w-4 h-4" />
                                    </button>
                                    <button
                                      type="button"
                                      disabled={idx === navMenus.length - 1}
                                      onClick={() => void moveNavMenu(menu.id, 'down')}
                                      aria-label="Move menu down"
                                      className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#5F738D] hover:bg-[#EEF5FB] disabled:opacity-30 cursor-pointer"
                                    >
                                      <ArrowDown className="w-4 h-4" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => void toggleNavMenuVisibility(menu)}
                                      aria-label="Toggle menu visibility"
                                      className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#5F738D] hover:bg-[#EEF5FB] cursor-pointer"
                                    >
                                      {menu.visible ? (
                                        <Eye className="w-4 h-4" />
                                      ) : (
                                        <EyeOff className="w-4 h-4" />
                                      )}
                                    </button>
                                  </>
                                )}
                                <button
                                  type="button"
                                  onClick={() => onRequestEditMenu(menu)}
                                  aria-label="Edit menu"
                                  className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#2563EB] hover:bg-[#EFF6FF] cursor-pointer"
                                >
                                  <Edit3 className="w-4 h-4" />
                                </button>
                                {!menusUsingFallback && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setConfirmDeleteMenuId(confirming ? null : menu.id)
                                    }
                                    aria-label="Delete menu"
                                    className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#DC2626] hover:bg-[#FEE2E2] cursor-pointer"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                )}
                              </div>
                            </div>

                            {subCount > 0 && (
                              <div className="mt-2.5 pt-2.5 border-t border-[#EEF5FB] flex flex-wrap gap-1.5">
                                {menu.children.map((sub) => (
                                  <span
                                    key={sub.id}
                                    className="text-[11px] text-[#334863] bg-[#F0F7FD] border border-[#DCE7F2] px-2 py-0.5 rounded-md"
                                  >
                                    {lang === 'bn' ? sub.labelBn : sub.labelEn}
                                  </span>
                                ))}
                              </div>
                            )}

                            {confirming && (
                              <div className="mt-3 pt-3 border-t border-[#FEE2E2] flex items-center justify-between gap-3">
                                <span className="text-xs text-[#991B1B]">
                                  {lang === 'bn'
                                    ? 'এই মেনু ও এর সাবমেনুগুলো মুছে ফেলবেন?'
                                    : 'Delete this menu and its submenus?'}
                                </span>
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteMenuId(null)}
                                    className="px-3 py-1.5 rounded-lg border border-[#DCE7F2] text-xs font-medium text-[#334863] cursor-pointer"
                                  >
                                    {lang === 'bn' ? 'না' : 'Cancel'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      await deleteNavMenu(menu.id);
                                      setConfirmDeleteMenuId(null);
                                    }}
                                    className="px-3 py-1.5 rounded-lg bg-[#DC2626] text-white text-xs font-medium hover:bg-[#B91C1C] cursor-pointer"
                                  >
                                    {lang === 'bn' ? 'মুছুন' : 'Delete'}
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* ---------- CUSTOM PAGES TAB ---------- */}
              {activeAdminTab === 'pages' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="text-sm font-semibold text-[#12366A] tabular-nums">
                      {lang === 'bn'
                        ? `মোট কাস্টম পেইজ: ${customPages.length}`
                        : `Custom Pages: ${customPages.length}`}
                    </h3>
                    <button
                      type="button"
                      onClick={() => onRequestNewPage(createEmptyCustomPage())}
                      className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[42px] rounded-xl bg-[#2563EB] text-white text-xs sm:text-sm font-medium hover:bg-[#1D4ED8] cursor-pointer whitespace-nowrap"
                    >
                      <FilePlus2 className="w-4 h-4" />
                      {lang === 'bn' ? 'নতুন পেইজ তৈরি করুন' : 'Create Page'}
                    </button>
                  </div>

                  {customPages.length === 0 ? (
                    <div className="py-10 text-center border border-dashed border-[#DCE7F2] rounded-2xl text-sm text-[#5F738D] px-4">
                      <p>
                        {lang === 'bn'
                          ? 'এখনো কোনো নতুন পেইজ তৈরি করা হয়নি।'
                          : 'No custom pages created yet.'}
                      </p>
                      <p className="text-xs text-[#94A3B8] mt-1">
                        {lang === 'bn'
                          ? 'নতুন পেইজ বানিয়ে "মেনু ও সাবমেনু" ট্যাব থেকে যেকোনো মেনুতে যুক্ত করতে পারবেন।'
                          : 'Create a page and link it to any menu or submenu from the Menus tab.'}
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {customPages.map((pg) => {
                        const confirming = confirmDeletePageId === pg.id;
                        return (
                          <div
                            key={pg.id}
                            className={`p-4 rounded-2xl border transition-colors ${
                              pg.published
                                ? 'bg-white border-[#DCE7F2]'
                                : 'bg-[#FFFDF8] border-dashed border-[#FED7AA]'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0">
                                <p className="text-sm font-semibold text-[#12366A] truncate">
                                  {lang === 'bn' ? pg.titleBn : pg.titleEn}
                                </p>
                                <p className="text-xs text-[#5F738D] truncate mt-0.5">
                                  #/page/{pg.slug} ·{' '}
                                  {pg.published
                                    ? lang === 'bn'
                                      ? 'প্রকাশিত'
                                      : 'Published'
                                    : lang === 'bn'
                                      ? 'ড্রাফট'
                                      : 'Draft'}
                                </p>
                              </div>

                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setAdminDrawerOpen(false);
                                    navigateTo('page', pg.slug);
                                  }}
                                  aria-label="Open page"
                                  title={lang === 'bn' ? 'পেইজ দেখুন' : 'Open page'}
                                  className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#0284C7] hover:bg-[#F0F9FF] cursor-pointer"
                                >
                                  <ExternalLink className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void toggleCustomPagePublished(pg)}
                                  aria-label="Toggle published"
                                  title={
                                    pg.published
                                      ? lang === 'bn'
                                        ? 'ড্রাফটে রাখুন'
                                        : 'Set draft'
                                      : lang === 'bn'
                                        ? 'প্রকাশ করুন'
                                        : 'Publish'
                                  }
                                  className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#5F738D] hover:bg-[#EEF5FB] cursor-pointer"
                                >
                                  {pg.published ? (
                                    <Eye className="w-4 h-4" />
                                  ) : (
                                    <EyeOff className="w-4 h-4" />
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onRequestEditPage(pg)}
                                  aria-label="Edit page"
                                  className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#2563EB] hover:bg-[#EFF6FF] cursor-pointer"
                                >
                                  <Edit3 className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setConfirmDeletePageId(confirming ? null : pg.id)
                                  }
                                  aria-label="Delete page"
                                  className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#DC2626] hover:bg-[#FEE2E2] cursor-pointer"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </div>

                            <div className="mt-2.5 pt-2.5 border-t border-[#EEF5FB] flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  const template = createEmptyNavMenu(navMenus.length);
                                  onRequestNewMenu({
                                    ...template,
                                    labelBn: pg.titleBn.slice(0, 40),
                                    labelEn: pg.titleEn.slice(0, 40),
                                    linkType: 'page',
                                    target: pg.slug,
                                  });
                                }}
                                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#2563EB] hover:text-[#1D4ED8] cursor-pointer"
                              >
                                <Plus className="w-3.5 h-3.5" />
                                {lang === 'bn' ? 'মেনুতে যোগ করুন' : 'Add to Menu'}
                              </button>
                            </div>

                            {confirming && (
                              <div className="mt-3 pt-3 border-t border-[#FEE2E2] flex items-center justify-between gap-3">
                                <span className="text-xs text-[#991B1B]">
                                  {lang === 'bn'
                                    ? 'নিশ্চিতভাবে এই পেইজটি মুছে ফেলবেন?'
                                    : 'Permanently delete this page?'}
                                </span>
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeletePageId(null)}
                                    className="px-3 py-1.5 rounded-lg border border-[#DCE7F2] text-xs font-medium text-[#334863] cursor-pointer"
                                  >
                                    {lang === 'bn' ? 'না' : 'Cancel'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      await deleteCustomPage(pg.id);
                                      setConfirmDeletePageId(null);
                                    }}
                                    className="px-3 py-1.5 rounded-lg bg-[#DC2626] text-white text-xs font-medium hover:bg-[#B91C1C] cursor-pointer"
                                  >
                                    {lang === 'bn' ? 'মুছুন' : 'Delete'}
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* ---------- FONTS TAB ---------- */}
              {activeAdminTab === 'fonts' && <FontManagerPanel />}

              {/* ---------- TELEHEALTH TAB ---------- */}
              {activeAdminTab === 'telehealth' && <TelehealthPanel />}

              {/* ---------- TRACKING TAB ---------- */}
              {activeAdminTab === 'tracking' && <TrackingPanel />}

              {/* ---------- BOOKINGS TAB ---------- */}
              {activeAdminTab === 'bookings' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="inline-flex p-1 rounded-lg bg-[#EEF5FB] text-xs">
                      {(['all', 'pending', 'confirmed', 'completed'] as const).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => setApptFilter(st)}
                          className={`px-3 py-1.5 rounded-md font-medium transition-colors cursor-pointer ${
                            apptFilter === st
                              ? 'bg-white text-[#12366A] shadow-xs'
                              : 'text-[#5F738D]'
                          }`}
                        >
                          {st === 'all'
                            ? lang === 'bn'
                              ? 'সব'
                              : 'All'
                            : lang === 'bn'
                              ? statusLabels[st].bn
                              : statusLabels[st].en}
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => void refreshAppointments()}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#DCE7F2] text-xs font-medium text-[#334863] hover:bg-[#F8FBFE] cursor-pointer"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${loadingAppts ? 'animate-spin' : ''}`} />
                      {lang === 'bn' ? 'রিফ্রেশ' : 'Refresh'}
                    </button>
                  </div>

                  {loadingAppts ? (
                    <div className="py-12 text-center text-sm text-[#5F738D]">
                      {lang === 'bn' ? 'লোড হচ্ছে...' : 'Loading appointments...'}
                    </div>
                  ) : filteredAppointments.length === 0 ? (
                    <div className="py-12 text-center border border-dashed border-[#DCE7F2] rounded-2xl text-sm text-[#5F738D]">
                      {lang === 'bn'
                        ? 'এখনো কোনো অ্যাপয়েন্টমেন্ট অনুরোধ নেই।'
                        : 'No appointment requests yet.'}
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {filteredAppointments.map((appt) => {
                        const badge = statusLabels[appt.status];
                        const wa = buildWhatsAppUrl(
                          appt.phone,
                          lang === 'bn'
                            ? `আসসালামু আলাইকুম ${appt.parentName}, পিস থেরাপি ল্যাব থেকে বলছি। আপনার অ্যাপয়েন্টমেন্ট (${appt.preferredDate}) সম্পর্কে কথা বলতে চাই।`
                            : `Hello ${appt.parentName}, reaching out from Peace Therapy Lab regarding your appointment on ${appt.preferredDate}.`,
                        );

                        return (
                          <div
                            key={appt.id}
                            className="p-4 rounded-2xl border border-[#DCE7F2] bg-white space-y-3"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div>
                                <p className="text-sm font-semibold text-[#12366A]">
                                  {appt.parentName} · {appt.childName} ({appt.childAge})
                                </p>
                                <p className="text-xs text-[#5F738D] mt-0.5 tabular-nums">
                                  {appt.serviceName} · {appt.preferredDate}
                                </p>
                              </div>
                              <span
                                className={`text-xs font-medium px-2.5 py-1 rounded-md shrink-0 ${badge.cls}`}
                              >
                                {lang === 'bn' ? badge.bn : badge.en}
                              </span>
                            </div>

                            {appt.notes && (
                              <p className="text-xs text-[#334863] bg-[#F8FBFE] p-2.5 rounded-lg">
                                {appt.notes}
                              </p>
                            )}

                            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#EEF5FB]">
                              <div className="flex items-center gap-2">
                                <a
                                  href={`tel:${appt.phone.replace(/\s+/g, '')}`}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#EFF6FF] text-[#2563EB] text-xs font-medium tabular-nums"
                                >
                                  <Phone className="w-3.5 h-3.5" />
                                  {appt.phone}
                                </a>
                                <a
                                  href={wa}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F0FDF4] text-[#15803D] text-xs font-medium"
                                >
                                  <MessageCircle className="w-3.5 h-3.5" />
                                  WhatsApp
                                </a>
                              </div>

                              <div className="flex items-center gap-2">
                                <select
                                  value={appt.status}
                                  onChange={async (e) => {
                                    const nextStatus = e.target.value as AppointmentStatus;
                                    await updateAppointment(appt.id, nextStatus, appt.adminNotes || '');
                                    await refreshAppointments();
                                  }}
                                  className="text-xs px-2.5 py-1.5 rounded-lg border border-[#DCE7F2] bg-[#F8FBFE] text-[#12366A]"
                                >
                                  <option value="pending">{lang === 'bn' ? 'অপেক্ষমাণ' : 'Pending'}</option>
                                  <option value="confirmed">{lang === 'bn' ? 'নিশ্চিত' : 'Confirmed'}</option>
                                  <option value="completed">{lang === 'bn' ? 'সম্পন্ন' : 'Completed'}</option>
                                  <option value="cancelled">{lang === 'bn' ? 'বাতিল' : 'Cancelled'}</option>
                                </select>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await deleteAppointment(appt.id);
                                    await refreshAppointments();
                                  }}
                                  aria-label="Delete booking"
                                  className="p-1.5 rounded-lg text-[#DC2626] hover:bg-[#FEE2E2] cursor-pointer"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* ---------- SETTINGS TAB ---------- */}
              {activeAdminTab === 'settings' && (
                <form onSubmit={handleSaveSettings} className="space-y-5">
                  {/* Brand Logo Upload & Preview */}
                  <div className="p-4 rounded-2xl border border-[#DCE7F2] bg-[#F8FBFE] space-y-3">
                    <p className="text-xs font-semibold text-[#12366A]">
                      {lang === 'bn' ? 'ব্র্যান্ড লোগো (হেডার ও ফুটার)' : 'Brand Logo (Header & Footer)'}
                    </p>
                    <div className="flex flex-wrap items-center gap-4">
                      <img
                        src={settingsDraft.logoUrl || ASSETS.logoBadge}
                        alt="Logo preview"
                        className="w-16 h-16 rounded-full object-contain bg-white border border-[#DCE7F2] shrink-0"
                      />
                      <div className="flex flex-wrap items-center gap-2">
                        <label className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl bg-white border border-[#DCE7F2] text-xs font-medium text-[#12366A] hover:border-[#2563EB] cursor-pointer">
                          <Upload className="w-3.5 h-3.5 text-[#2563EB]" />
                          {lang === 'bn' ? 'নতুন লোগো আপলোড করুন' : 'Upload Logo'}
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            onChange={handleLogoFileChange}
                            className="hidden"
                          />
                        </label>
                        {settingsDraft.logoUrl && (
                          <button
                            type="button"
                            onClick={() => setSettingsDraft({ ...settingsDraft, logoUrl: '' })}
                            className="px-3 py-2 min-h-[40px] rounded-xl border border-[#DCE7F2] text-xs font-medium text-[#5F738D] hover:bg-white cursor-pointer"
                          >
                            {lang === 'bn' ? 'ডিফল্ট লোগো ফিরিয়ে আনুন' : 'Reset to Default'}
                          </button>
                        )}
                      </div>
                    </div>
                    <input
                      type="text"
                      value={settingsDraft.logoUrl?.startsWith('data:') ? '' : settingsDraft.logoUrl || ''}
                      onChange={(e) => setSettingsDraft({ ...settingsDraft, logoUrl: e.target.value })}
                      placeholder={
                        lang === 'bn'
                          ? 'অথবা লোগোর সরাসরি URL পেস্ট করুন (https://...)'
                          : 'Or paste a direct logo image URL (https://...)'
                      }
                      className="w-full min-h-[40px] px-3 rounded-lg border border-[#DCE7F2] bg-white text-xs text-[#12366A]"
                    />
                    {logoUploadError && (
                      <p className="text-xs text-[#B91C1C]">{logoUploadError}</p>
                    )}
                    <p className="text-[11px] text-[#5F738D]">
                      {lang === 'bn'
                        ? 'আপলোড করা লোগো স্বয়ংক্রিয়ভাবে হালকা সাইজে অপ্টিমাইজ হয়ে ক্লাউডে সেভ হবে। পরিবর্তন করতে নিচে "সেটিংস সেভ করুন" বাটনে ক্লিক করুন।'
                        : 'Uploaded logos are auto-resized for high speed and synced to the cloud when you click Save Clinic Settings.'}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-[#334863] mb-1">
                        {lang === 'bn' ? 'ফোন নম্বর' : 'Phone Number'}
                      </label>
                      <input
                        type="text"
                        required
                        value={settingsDraft.phone}
                        onChange={(e) => setSettingsDraft({ ...settingsDraft, phone: e.target.value })}
                        className="w-full min-h-[44px] px-3 rounded-xl border border-[#DCE7F2] bg-[#F8FBFE] text-sm text-[#12366A] tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#334863] mb-1">
                        {lang === 'bn' ? 'হোয়াটসঅ্যাপ নম্বর (কোডসহ)' : 'WhatsApp Number'}
                      </label>
                      <input
                        type="text"
                        required
                        value={settingsDraft.whatsapp}
                        onChange={(e) =>
                          setSettingsDraft({ ...settingsDraft, whatsapp: e.target.value })
                        }
                        placeholder="88017XXXXXXXX"
                        className="w-full min-h-[44px] px-3 rounded-xl border border-[#DCE7F2] bg-[#F8FBFE] text-sm text-[#12366A] tabular-nums"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-medium text-[#334863] mb-1">
                        {lang === 'bn' ? 'ইমেইল' : 'Email'}
                      </label>
                      <input
                        type="email"
                        value={settingsDraft.email}
                        onChange={(e) => setSettingsDraft({ ...settingsDraft, email: e.target.value })}
                        className="w-full min-h-[44px] px-3 rounded-xl border border-[#DCE7F2] bg-[#F8FBFE] text-sm text-[#12366A]"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-medium text-[#334863] mb-1">
                        {lang === 'bn' ? 'ঠিকানা (বাংলা)' : 'Address (Bengali)'}
                      </label>
                      <input
                        type="text"
                        value={settingsDraft.addressBn}
                        onChange={(e) =>
                          setSettingsDraft({ ...settingsDraft, addressBn: e.target.value })
                        }
                        className="w-full min-h-[44px] px-3 rounded-xl border border-[#DCE7F2] bg-[#F8FBFE] text-sm text-[#12366A]"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-medium text-[#334863] mb-1">
                        {lang === 'bn' ? 'Address (English)' : 'Address (English)'}
                      </label>
                      <input
                        type="text"
                        value={settingsDraft.addressEn}
                        onChange={(e) =>
                          setSettingsDraft({ ...settingsDraft, addressEn: e.target.value })
                        }
                        className="w-full min-h-[44px] px-3 rounded-xl border border-[#DCE7F2] bg-[#F8FBFE] text-sm text-[#12366A]"
                      />
                      <p className="mt-1.5 text-[11px] text-[#5F738D] leading-relaxed">
                        {lang === 'bn'
                          ? 'এখানে নোয়াখালীর পূর্ণাঙ্গ ঠিকানা, আসল ফোন ও হোয়াটসঅ্যাপ নম্বর দিলে Google, ChatGPT ও Gemini তা স্বয়ংক্রিয়ভাবে সার্চ ফলাফলে দেখাবে।'
                          : 'Your real phone, WhatsApp, and Noakhali street address here automatically feed Google, ChatGPT, and Gemini structured data.'}
                      </p>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#334863] mb-1">
                        {lang === 'bn' ? 'সময়সূচি (বাংলা)' : 'Hours (Bengali)'}
                      </label>
                      <input
                        type="text"
                        value={settingsDraft.hoursBn}
                        onChange={(e) =>
                          setSettingsDraft({ ...settingsDraft, hoursBn: e.target.value })
                        }
                        className="w-full min-h-[44px] px-3 rounded-xl border border-[#DCE7F2] bg-[#F8FBFE] text-sm text-[#12366A]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#334863] mb-1">
                        {lang === 'bn' ? 'Hours (English)' : 'Hours (English)'}
                      </label>
                      <input
                        type="text"
                        value={settingsDraft.hoursEn}
                        onChange={(e) =>
                          setSettingsDraft({ ...settingsDraft, hoursEn: e.target.value })
                        }
                        className="w-full min-h-[44px] px-3 rounded-xl border border-[#DCE7F2] bg-[#F8FBFE] text-sm text-[#12366A]"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={savingSettings}
                    className="w-full min-h-[46px] rounded-xl bg-[#2563EB] text-white text-sm font-medium hover:bg-[#1D4ED8] disabled:opacity-60 cursor-pointer"
                  >
                    {savingSettings
                      ? lang === 'bn'
                        ? 'সংরক্ষণ হচ্ছে...'
                        : 'Saving...'
                      : lang === 'bn'
                        ? 'সেটিংস সেভ করুন'
                        : 'Save Clinic Settings'}
                  </button>
                </form>
              )}

              {/* ---------- ADMINS TAB (Owner only) ---------- */}
              {activeAdminTab === 'admins' && isBootstrapOwner && (
                <div className="space-y-5">
                  <form
                    onSubmit={handleAddAdmin}
                    className="p-4 rounded-2xl border border-[#DCE7F2] bg-[#F8FBFE] space-y-3"
                  >
                    <p className="text-sm font-semibold text-[#12366A]">
                      {lang === 'bn' ? 'নতুন অ্যাডমিন যুক্ত করুন' : 'Grant Admin Access'}
                    </p>
                    <input
                      type="text"
                      required
                      value={newAdminUid}
                      onChange={(e) => setNewAdminUid(e.target.value)}
                      placeholder="Firebase User UID"
                      className="w-full min-h-[42px] px-3 rounded-lg border border-[#DCE7F2] bg-white text-sm"
                    />
                    <input
                      type="email"
                      required
                      value={newAdminEmail}
                      onChange={(e) => setNewAdminEmail(e.target.value)}
                      placeholder="user@example.com"
                      className="w-full min-h-[42px] px-3 rounded-lg border border-[#DCE7F2] bg-white text-sm"
                    />
                    <input
                      type="text"
                      value={newAdminLabel}
                      onChange={(e) => setNewAdminLabel(e.target.value)}
                      placeholder={lang === 'bn' ? 'পদবি (যেমন: কো-অ্যাডমিন)' : 'Label (e.g., Coordinator)'}
                      className="w-full min-h-[42px] px-3 rounded-lg border border-[#DCE7F2] bg-white text-sm"
                    />
                    <button
                      type="submit"
                      className="px-4 py-2 min-h-[42px] rounded-lg bg-[#2563EB] text-white text-xs font-medium hover:bg-[#1D4ED8] cursor-pointer"
                    >
                      {lang === 'bn' ? 'অ্যাডমিন যোগ করুন' : 'Add Admin'}
                    </button>
                  </form>

                  <div className="space-y-2">
                    {admins.length === 0 ? (
                      <p className="text-xs text-[#5F738D]">
                        {lang === 'bn'
                          ? 'আপনিই বর্তমানে একমাত্র প্রধান অ্যাডমিন।'
                          : 'No additional admins assigned yet.'}
                      </p>
                    ) : (
                      admins.map((a) => (
                        <div
                          key={a.id}
                          className="p-3.5 rounded-xl border border-[#DCE7F2] flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-[#12366A] truncate">
                              {a.email}
                            </p>
                            <p className="text-xs text-[#5F738D] truncate">
                              {a.label} · {a.id}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={async () => {
                              await revokeAdmin(a.id);
                              await refreshAdmins();
                            }}
                            className="p-2 rounded-lg text-[#DC2626] hover:bg-[#FEE2E2] cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
