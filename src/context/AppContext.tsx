import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  formatAuthError,
  getRedirectResult,
  googleProvider,
  handleFirestoreError,
  OperationType,
  signInWithPopup,
  signInWithRedirect,
} from '../lib/firebase';
import {
  DEFAULT_NAV_MENUS,
  DEFAULT_SECTIONS,
  DEFAULT_SETTINGS,
} from '../data/defaultContent';
import {
  isSafeHref,
  normalizeCustomPagePayload,
  normalizeNavMenuPayload,
  normalizeSectionPayload,
  sanitizeId,
  sanitizeSlug,
  validateAppointmentInput,
  validateSettingsPayload,
} from '../lib/validation';
import {
  applyTypographyVars,
  DEFAULT_BN_BODY_FONT,
  DEFAULT_BN_DISPLAY_FONT,
  extractCustomFontId,
  isCustomFontRegistered,
  parseAndChunkFontFile,
  readCachedTypography,
  registerCustomFontFromChunks,
} from '../lib/fontLoader';
import {
  DEFAULT_HERO_MEDIA_CONFIG,
  extractHeroAssetId,
  normalizeHeroMediaConfig,
  optimizeAndChunkHeroImage,
  readCachedHeroMedia,
  writeCachedHeroMedia,
} from '../lib/heroMedia';
import { optimizeAndChunkPageImage } from '../lib/pageBlocks';
import {
  applyDomainVerificationMeta,
  captureMetaCookies,
  DEFAULT_TRACKING_CONFIG,
  dispatchTrackedEvent,
  initGA4,
  initGTM,
  initMetaPixel,
  isEventEnabled,
  normalizeTrackingConfig,
  readCachedTrackingConfig,
  readConsentState,
  validateTrackingConfigDraft,
  writeCachedTrackingConfig,
  writeConsentState,
} from '../lib/tracking';
import {
  BOOTSTRAP_ADMIN_EMAIL,
  type AdminRole,
  type Appointment,
  type AppointmentStatus,
  type CustomPage,
  type HeroDeviceKey,
  type HeroMediaConfig,
  type Language,
  type NavLinkType,
  type NavMenu,
  type PageRevisionSnapshot,
  type SiteSection,
  type SiteSettings,
  type TrackedEventLogItem,
  type TrackingConfig,
  type TrackingConsentState,
  type TrackingEventName,
  type TrackingHealthStatus,
  type TrackingUserMatchInput,
  type UploadedFontMeta,
  type UserProfile,
} from '../types';

export type AdminTab =
  | 'sections'
  | 'heroMedia'
  | 'menus'
  | 'pages'
  | 'fonts'
  | 'telehealth'
  | 'bookings'
  | 'tracking'
  | 'settings'
  | 'admins';

export interface ToastMessage {
  id: number;
  text: string;
  tone: 'success' | 'error' | 'info';
}

interface AppContextValue {
  lang: Language;
  setLang: (lang: Language) => void;
  toggleLang: () => void;
  authReady: boolean;
  user: User | null;
  userProfile: UserProfile | null;
  refreshUserProfile: (uidOverride?: string) => Promise<UserProfile | null>;
  isAdmin: boolean;
  isBootstrapOwner: boolean;
  lastAuthError: { code: string; message: string } | null;
  clearLastAuthError: () => void;
  signIn: () => Promise<boolean>;
  signInWithGoogleRedirect: () => Promise<void>;
  signOut: () => Promise<void>;
  sections: SiteSection[];
  sectionsLoading: boolean;
  usingFallbackData: boolean;
  navMenus: NavMenu[];
  menusUsingFallback: boolean;
  customPages: CustomPage[];
  activePageSlug: string | null;
  activeTelehealth: boolean;
  activeAuthRoute: 'patient_login' | 'therapist_login' | null;
  goHome: () => void;
  navigateTo: (linkType: NavLinkType, target: string) => void;
  settings: SiteSettings;
  adminDrawerOpen: boolean;
  setAdminDrawerOpen: (open: boolean) => void;
  activeAdminTab: AdminTab;
  setActiveAdminTab: (tab: AdminTab) => void;
  editingSection: SiteSection | null;
  setEditingSection: (section: SiteSection | null) => void;
  toasts: ToastMessage[];
  notify: (text: string, tone?: ToastMessage['tone']) => void;
  dismissToast: (id: number) => void;
  seedCloudData: () => Promise<void>;
  saveSection: (section: SiteSection, isNew?: boolean) => Promise<boolean>;
  deleteSection: (sectionId: string) => Promise<boolean>;
  toggleSectionVisibility: (section: SiteSection) => Promise<boolean>;
  moveSection: (sectionId: string, direction: 'up' | 'down') => Promise<boolean>;
  seedDefaultMenus: () => Promise<boolean>;
  saveNavMenu: (menu: NavMenu, isNew?: boolean) => Promise<boolean>;
  deleteNavMenu: (menuId: string) => Promise<boolean>;
  toggleNavMenuVisibility: (menu: NavMenu) => Promise<boolean>;
  moveNavMenu: (menuId: string, direction: 'up' | 'down') => Promise<boolean>;
  saveCustomPage: (page: CustomPage, isNew?: boolean) => Promise<boolean>;
  deleteCustomPage: (pageId: string) => Promise<boolean>;
  toggleCustomPagePublished: (page: CustomPage) => Promise<boolean>;
  uploadPageBlockImage: (
    pageId: string,
    file: File,
  ) => Promise<{
    ok: boolean;
    source?: string;
    previewDataUrl?: string;
    width?: number;
    height?: number;
    approxBytes?: number;
    error?: string;
  }>;
  loadPageBlockAssets: (pageId: string, assetIds: string[]) => Promise<Record<string, string>>;
  loadPageRevisions: (pageId: string) => Promise<PageRevisionSnapshot[]>;
  deletePageRevision: (pageId: string, revId: string) => Promise<boolean>;
  saveSettings: (next: Omit<SiteSettings, 'updatedAt' | 'updatedBy'>) => Promise<boolean>;
  uploadedFonts: UploadedFontMeta[];
  fontsLoading: boolean;
  updateTypography: (patch: {
    bnDisplayFont?: string;
    bnBodyFont?: string;
    applyCustomToEnglish?: boolean;
  }) => Promise<boolean>;
  uploadCustomFont: (
    file: File,
    label: string,
    applyTarget: 'both' | 'display' | 'body' | 'all',
  ) => Promise<{ ok: boolean; error?: string }>;
  deleteCustomFont: (fontId: string) => Promise<boolean>;
  heroMedia: HeroMediaConfig;
  heroAssetUrls: Record<string, string>;
  resolveHeroImage: (source?: string) => string;
  saveHeroMedia: (
    next: Omit<HeroMediaConfig, 'updatedAt' | 'updatedBy'>,
  ) => Promise<boolean>;
  uploadHeroDeviceImage: (
    file: File,
    slot: HeroDeviceKey,
  ) => Promise<{
    ok: boolean;
    imageSource?: string;
    width?: number;
    height?: number;
    approxBytes?: number;
    error?: string;
  }>;
  clearHeroDeviceImage: (slot: HeroDeviceKey) => Promise<boolean>;
  submitAppointment: (
    payload: Pick<
      Appointment,
      'parentName' | 'childName' | 'childAge' | 'phone' | 'serviceName' | 'preferredDate' | 'notes'
    >,
  ) => Promise<{ ok: boolean; error?: string }>;
  loadAppointments: () => Promise<Appointment[]>;
  updateAppointment: (
    appointmentId: string,
    status: AppointmentStatus,
    adminNotes: string,
  ) => Promise<boolean>;
  deleteAppointment: (appointmentId: string) => Promise<boolean>;
  loadAdmins: () => Promise<AdminRole[]>;
  grantAdmin: (uid: string, email: string, label: string) => Promise<boolean>;
  revokeAdmin: (uid: string) => Promise<boolean>;
  trackingConfig: TrackingConfig;
  trackingHealth: TrackingHealthStatus;
  refreshTrackingHealth: () => Promise<TrackingHealthStatus>;
  saveTrackingConfig: (
    next: Omit<TrackingConfig, 'updatedAt' | 'updatedBy'>,
  ) => Promise<boolean>;
  sendTestTrackingEvent: (
    override?: Partial<Pick<TrackingConfig, 'pixelId' | 'testEventCode' | 'serverGtmUrl'>>,
  ) => Promise<{
    ok: boolean;
    sentToMeta: boolean;
    sentToServerGtm: boolean;
    eventsReceived?: number;
    skippedReason?: string;
    error?: string;
  }>;
  trackEvent: (
    eventName: TrackingEventName,
    customData?: Record<string, string | number>,
    userMatch?: TrackingUserMatchInput,
  ) => void;
  recentTrackEvents: TrackedEventLogItem[];
  clearRecentTrackEvents: () => void;
  consentState: TrackingConsentState;
  setConsentState: (state: 'granted' | 'denied') => void;
}

const AppContext = createContext<AppContextValue | null>(null);

const LANG_STORAGE_KEY = 'ptl_lang';

function parsePageSlugFromHash(hash: string): string | null {
  const match = hash.match(/^#\/page\/([a-z0-9\-]+)\/?$/i);
  return match ? match[1].toLowerCase() : null;
}

function isAdminRouteHash(hash: string): boolean {
  return /^#\/admin\/?$/i.test(hash.trim());
}

function parseAuthRouteFromHash(hash: string): 'patient_login' | 'therapist_login' | null {
  const clean = hash.trim().toLowerCase();
  if (clean === '#/patient-login' || clean === '#/patient-login/') return 'patient_login';
  if (clean === '#/therapist-login' || clean === '#/therapist-login/') return 'therapist_login';
  return null;
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Language>(() => {
    try {
      const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
      if (saved === 'en' || saved === 'bn') return saved;
    } catch {
      // Ignore storage failures
    }
    return 'bn';
  });

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [lastAuthError, setLastAuthError] = useState<{ code: string; message: string } | null>(null);
  const [sections, setSections] = useState<SiteSection[]>(DEFAULT_SECTIONS);
  const [sectionsLoading, setSectionsLoading] = useState(true);
  const [usingFallbackData, setUsingFallbackData] = useState(true);
  const [navMenus, setNavMenus] = useState<NavMenu[]>(DEFAULT_NAV_MENUS);
  const [menusUsingFallback, setMenusUsingFallback] = useState(true);
  const [customPages, setCustomPages] = useState<CustomPage[]>([]);
  const [activePageSlug, setActivePageSlug] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    return parsePageSlugFromHash(window.location.hash);
  });
  const [settings, setSettings] = useState<SiteSettings>(() => {
    const cached = readCachedTypography();
    return cached ? { ...DEFAULT_SETTINGS, ...cached } : DEFAULT_SETTINGS;
  });
  const [uploadedFonts, setUploadedFonts] = useState<UploadedFontMeta[]>([]);
  const [fontsLoading, setFontsLoading] = useState(true);
  const [heroMedia, setHeroMedia] = useState<HeroMediaConfig>(
    () => readCachedHeroMedia() || DEFAULT_HERO_MEDIA_CONFIG,
  );
  const [heroAssetUrls, setHeroAssetUrls] = useState<Record<string, string>>({});
  const [trackingConfig, setTrackingConfig] = useState<TrackingConfig>(
    () => readCachedTrackingConfig() || DEFAULT_TRACKING_CONFIG,
  );
  const [trackingHealth, setTrackingHealth] = useState<TrackingHealthStatus>({
    capiConfigured: false,
    hasEnvPixelId: false,
    hasServerGtmEnv: false,
    graphVersion: 'v21.0',
    checked: false,
  });
  const [consentState, setConsentStateRaw] = useState<TrackingConsentState>(() =>
    readConsentState(),
  );
  const [recentTrackEvents, setRecentTrackEvents] = useState<TrackedEventLogItem[]>([]);
  const trackingConfigRef = useRef<TrackingConfig>(trackingConfig);
  const consentStateRef = useRef<TrackingConsentState>(consentState);
  const lastTrackedRouteRef = useRef<string>('');
  const scrollDepthFiredRef = useRef<Set<number>>(new Set());
  const [adminDrawerOpen, setAdminDrawerOpen] = useState(false);
  const [activeAdminTab, setActiveAdminTab] = useState<AdminTab>('sections');
  const [activeTelehealth, setActiveTelehealth] = useState(false);
  const [activeAuthRoute, setActiveAuthRoute] = useState<'patient_login' | 'therapist_login' | null>(null);
  const [editingSection, setEditingSection] = useState<SiteSection | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    trackingConfigRef.current = trackingConfig;
  }, [trackingConfig]);

  useEffect(() => {
    consentStateRef.current = consentState;
  }, [consentState]);

  const isBootstrapOwner = useMemo(
    () =>
      Boolean(
        user &&
          user.emailVerified &&
          user.email?.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase(),
      ),
    [user],
  );

  // Sync hash changes for custom pages (#/page/<slug>), telehealth (#/telehealth), and secret admin route (#/admin)
  useEffect(() => {
    const syncHash = () => {
      const hash = window.location.hash;
      if (isAdminRouteHash(hash)) {
        setActivePageSlug(null);
        setActiveTelehealth(false);
        setActiveAuthRoute(null);
        setAdminDrawerOpen(true);
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
        return;
      }
      const authRoute = parseAuthRouteFromHash(hash);
      if (authRoute) {
        setActivePageSlug(null);
        setActiveTelehealth(false);
        setActiveAuthRoute(authRoute);
        return;
      }
      setActiveAuthRoute(null);
      if (hash === '#/telehealth' || hash.startsWith('#/telehealth?')) {
        setActivePageSlug(null);
        setActiveTelehealth(true);
        return;
      }
      setActiveTelehealth(false);
      setActivePageSlug(parsePageSlugFromHash(hash));
    };
    syncHash();
    window.addEventListener('hashchange', syncHash);
    return () => window.removeEventListener('hashchange', syncHash);
  }, []);

  const notify = useCallback((text: string, tone: ToastMessage['tone'] = 'info') => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev.slice(-2), { id, text, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4200);
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const setLang = useCallback((next: Language) => {
    setLangState(next);
    document.documentElement.lang = next;
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, next);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const toggleLang = useCallback(() => {
    setLang(lang === 'bn' ? 'en' : 'bn');
  }, [lang, setLang]);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const goHome = useCallback(() => {
    setActivePageSlug(null);
    setActiveTelehealth(false);
    setActiveAuthRoute(null);
    if (window.location.hash) {
      window.history.pushState(null, '', window.location.pathname + window.location.search);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const scrollToSectionId = useCallback((sectionId: string) => {
    const attemptScroll = (triesLeft: number) => {
      const el =
        document.getElementById(sectionId) ||
        (sectionId === 'booking'
          ? document.getElementById('appointment-booking')
          : null);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else if (triesLeft > 0) {
        window.setTimeout(() => attemptScroll(triesLeft - 1), 80);
      }
    };
    attemptScroll(6);
  }, []);

  const navigateTo = useCallback(
    (linkType: NavLinkType, target: string) => {
      if (linkType === 'none') return;
      if (linkType === 'home') {
        goHome();
        return;
      }
      if (linkType === 'page') {
        const slug = sanitizeSlug(target.replace(/^#?\/?page\//i, ''));
        setActiveTelehealth(false);
        setActiveAuthRoute(null);
        setActivePageSlug(slug);
        window.location.hash = `/page/${slug}`;
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      if (linkType === 'url') {
        const cleaned = target.trim();
        const authRoute = parseAuthRouteFromHash(cleaned);
        if (authRoute) {
          setActivePageSlug(null);
          setActiveTelehealth(false);
          setActiveAuthRoute(authRoute);
          window.location.hash = cleaned.slice(1);
          window.scrollTo({ top: 0, behavior: 'smooth' });
          return;
        }
        if (cleaned === '#/telehealth' || cleaned.startsWith('#/telehealth?')) {
          setActivePageSlug(null);
          setActiveAuthRoute(null);
          setActiveTelehealth(true);
          window.location.hash = cleaned.slice(1);
          window.scrollTo({ top: 0, behavior: 'smooth' });
          return;
        }
        if (!isSafeHref(cleaned)) return;
        if (cleaned.startsWith('#/page/')) {
          const slug = sanitizeSlug(cleaned.replace(/^#\/page\//i, ''));
          setActiveTelehealth(false);
          setActiveAuthRoute(null);
          setActivePageSlug(slug);
          window.location.hash = `/page/${slug}`;
          window.scrollTo({ top: 0, behavior: 'smooth' });
        } else if (cleaned.startsWith('#')) {
          const id = cleaned.slice(1);
          const wasOnPage = Boolean(activePageSlug) || activeTelehealth || Boolean(activeAuthRoute);
          if (wasOnPage) {
            setActivePageSlug(null);
            setActiveTelehealth(false);
            setActiveAuthRoute(null);
            window.history.pushState(null, '', window.location.pathname + window.location.search);
          }
          window.setTimeout(() => scrollToSectionId(id), wasOnPage ? 80 : 0);
        } else {
          const anchor = document.createElement('a');
          anchor.href = cleaned;
          anchor.target = '_blank';
          anchor.rel = 'noopener noreferrer';
          anchor.click();
        }
        return;
      }
      // section target
      const cleanId = target.replace(/^#/, '').trim();
      const wasOnPage = Boolean(activePageSlug) || activeTelehealth || Boolean(activeAuthRoute);
      if (wasOnPage) {
        setActivePageSlug(null);
        setActiveTelehealth(false);
        setActiveAuthRoute(null);
        window.history.pushState(null, '', window.location.pathname + window.location.search);
      }
      if (cleanId) {
        window.setTimeout(() => scrollToSectionId(cleanId), wasOnPage ? 80 : 0);
      }
    },
    [activePageSlug, activeTelehealth, activeAuthRoute, goHome, scrollToSectionId],
  );

  const clearLastAuthError = useCallback(() => setLastAuthError(null), []);

  const refreshUserProfile = useCallback(async (uidOverride?: string): Promise<UserProfile | null> => {
    const targetUid = uidOverride || auth.currentUser?.uid;
    if (!targetUid) {
      setUserProfile(null);
      return null;
    }
    try {
      const snap = await getDoc(doc(db, 'userProfiles', targetUid));
      if (snap.exists()) {
        const profile = snap.data() as UserProfile;
        setUserProfile(profile);
        return profile;
      }
      setUserProfile(null);
      return null;
    } catch {
      setUserProfile(null);
      return null;
    }
  }, []);

  // Complete any pending Google redirect login (mobile / tablet fallback)
  useEffect(() => {
    void getRedirectResult(auth)
      .then((res) => {
        if (res?.user) {
          setLastAuthError(null);
          notify(
            lang === 'bn' ? 'সফলভাবে সাইন-ইন সম্পন্ন হয়েছে।' : 'Signed in successfully.',
            'success',
          );
        }
      })
      .catch((err) => {
        const formatted = formatAuthError(err, lang);
        if (formatted.code !== 'auth/popup-closed-by-user') {
          setLastAuthError(formatted);
          notify(formatted.message, 'error');
        }
      });
  }, []);

  // Auth listener & admin verification
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (!nextUser) {
        setIsAdmin(false);
        setUserProfile(null);
        setAuthReady(true);
        return;
      }
      setLastAuthError(null);
      void refreshUserProfile(nextUser.uid);
      if (
        nextUser.emailVerified &&
        nextUser.email?.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase()
      ) {
        setIsAdmin(true);
        setAuthReady(true);
        return;
      }
      if (!nextUser.emailVerified) {
        setIsAdmin(false);
        setAuthReady(true);
        return;
      }
      try {
        const snap = await getDoc(doc(db, 'admins', nextUser.uid));
        setIsAdmin(snap.exists());
      } catch {
        setIsAdmin(false);
      } finally {
        setAuthReady(true);
      }
    });
    return unsubscribe;
  }, [refreshUserProfile]);

  // Load public settings once on mount
  useEffect(() => {
    let active = true;
    async function fetchSettings() {
      try {
        const snap = await getDoc(doc(db, 'siteSettings', 'main'));
        if (active && snap.exists()) {
          const data = snap.data() as SiteSettings;
          setSettings({ ...DEFAULT_SETTINGS, ...data });
        }
      } catch {
        // Silently stay on defaults if not yet seeded
      }
    }
    void fetchSettings();
    return () => {
      active = false;
    };
  }, []);

  // Load public responsive hero media config once on mount
  useEffect(() => {
    let active = true;
    async function fetchHeroMedia() {
      try {
        const snap = await getDoc(doc(db, 'heroMedia', 'main'));
        if (active && snap.exists()) {
          const normalized = normalizeHeroMediaConfig(snap.data() as Partial<HeroMediaConfig>);
          setHeroMedia(normalized);
          writeCachedHeroMedia(normalized);
        }
      } catch {
        // Stay on cached/default showcase cleanly
      }
    }
    void fetchHeroMedia();
    return () => {
      active = false;
    };
  }, []);

  const refreshTrackingHealth = useCallback(async (): Promise<TrackingHealthStatus> => {
    try {
      const res = await fetch('/api/tracking/health', { cache: 'no-store' });
      if (res.ok) {
        const data = (await res.json()) as Partial<TrackingHealthStatus>;
        const next: TrackingHealthStatus = {
          capiConfigured: Boolean(data.capiConfigured),
          hasEnvPixelId: Boolean(data.hasEnvPixelId),
          hasServerGtmEnv: Boolean(data.hasServerGtmEnv),
          graphVersion: typeof data.graphVersion === 'string' ? data.graphVersion : 'v21.0',
          checked: true,
        };
        setTrackingHealth(next);
        return next;
      }
    } catch {
      // Ignore health check errors when backend unreachable
    }
    const fallback: TrackingHealthStatus = {
      capiConfigured: false,
      hasEnvPixelId: false,
      hasServerGtmEnv: false,
      graphVersion: 'v21.0',
      checked: true,
    };
    setTrackingHealth(fallback);
    return fallback;
  }, []);

  // Load public non-secret tracking config once on mount and check server CAPI health
  useEffect(() => {
    let active = true;
    async function loadTracking() {
      try {
        const snap = await getDoc(doc(db, 'trackingConfig', 'public'));
        if (active && snap.exists()) {
          const normalized = normalizeTrackingConfig(snap.data() as Partial<TrackingConfig>);
          setTrackingConfig(normalized);
          writeCachedTrackingConfig(normalized);
        }
      } catch {
        // Stay on cached/default config cleanly
      }
    }
    void loadTracking();
    void refreshTrackingHealth();
    return () => {
      active = false;
    };
  }, [refreshTrackingHealth]);

  const setConsentState = useCallback((next: 'granted' | 'denied') => {
    setConsentStateRaw(next);
    consentStateRef.current = next;
    writeConsentState(next);
  }, []);

  const clearRecentTrackEvents = useCallback(() => {
    setRecentTrackEvents([]);
  }, []);

  const trackEvent = useCallback(
    (
      eventName: TrackingEventName,
      customData?: Record<string, string | number>,
      userMatch?: TrackingUserMatchInput,
    ) => {
      const cfg = trackingConfigRef.current;
      const consent = consentStateRef.current;
      if (cfg.consentBannerEnabled && consent !== 'granted') return;
      if (!isEventEnabled(cfg, eventName)) return;
      if (!cfg.pixelEnabled && !cfg.capiEnabled && !cfg.ga4Enabled && !cfg.gtmEnabled) return;

      void dispatchTrackedEvent({
        config: cfg,
        eventName,
        customData,
        userMatch,
      }).then((res) => {
        const label =
          typeof customData?.content_name === 'string'
            ? customData.content_name
            : typeof customData?.content_category === 'string'
              ? customData.content_category
              : undefined;
        setRecentTrackEvents((prev) =>
          [
            {
              id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              eventId: res.eventId,
              eventName,
              timestamp: Date.now(),
              browserSent: res.browserSent,
              ga4Sent: res.ga4Sent,
              serverSent: res.serverSent,
              serverNote: res.serverNote,
              label,
            },
            ...prev,
          ].slice(0, 25),
        );
      });
    },
    [],
  );

  // Initialize Domain Verification meta, Meta Pixel, GA4 & GTM when allowed by consent
  useEffect(() => {
    applyDomainVerificationMeta(trackingConfig.domainVerificationCode);
    const allowed = !trackingConfig.consentBannerEnabled || consentState === 'granted';
    if (!allowed) return;

    captureMetaCookies();
    if (trackingConfig.pixelEnabled && trackingConfig.pixelId) {
      initMetaPixel(trackingConfig.pixelId, trackingConfig.advancedMatching);
    }
    if (trackingConfig.ga4Enabled && trackingConfig.ga4MeasurementId) {
      initGA4(trackingConfig.ga4MeasurementId);
    }
    if (trackingConfig.gtmEnabled && trackingConfig.gtmContainerId) {
      initGTM(trackingConfig.gtmContainerId);
    }
  }, [
    trackingConfig.domainVerificationCode,
    trackingConfig.consentBannerEnabled,
    trackingConfig.pixelEnabled,
    trackingConfig.pixelId,
    trackingConfig.advancedMatching,
    trackingConfig.ga4Enabled,
    trackingConfig.ga4MeasurementId,
    trackingConfig.gtmEnabled,
    trackingConfig.gtmContainerId,
    consentState,
  ]);

  // Track PageView & custom page ViewContent on initial load and SPA route changes
  useEffect(() => {
    const allowed = !trackingConfig.consentBannerEnabled || consentState === 'granted';
    if (!allowed) return;
    if (!trackingConfig.pixelEnabled && !trackingConfig.capiEnabled && !trackingConfig.ga4Enabled && !trackingConfig.gtmEnabled) {
      return;
    }
    const routeKey = activePageSlug ? `page:${activePageSlug}` : 'home';
    if (lastTrackedRouteRef.current === routeKey) return;
    lastTrackedRouteRef.current = routeKey;

    trackEvent('PageView', {
      content_name: activePageSlug ? `Page: ${activePageSlug}` : 'Home',
      content_category: activePageSlug ? 'custom_page' : 'landing',
    });
    if (activePageSlug) {
      trackEvent('ViewContent', {
        content_name: activePageSlug,
        content_category: 'custom_page',
      });
    }
  }, [activePageSlug, trackingConfig, consentState, trackEvent]);

  // Global delegated click tracking for every phone (tel:) and WhatsApp link across the site
  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      const anchor = target?.closest('a[href]') as HTMLAnchorElement | null;
      if (!anchor) return;
      const href = (anchor.getAttribute('href') || '').trim().toLowerCase();
      if (href.startsWith('tel:')) {
        trackEvent('Contact', { content_category: 'phone', content_name: 'Phone Call' });
      } else if (href.includes('wa.me') || href.includes('api.whatsapp.com')) {
        trackEvent('Contact', { content_category: 'whatsapp', content_name: 'WhatsApp Chat' });
      }
    };
    document.addEventListener('click', onDocClick, true);
    return () => document.removeEventListener('click', onDocClick, true);
  }, [trackEvent]);

  // Scroll depth tracking (50% and 90% once per session)
  useEffect(() => {
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(() => {
        ticking = false;
        const docEl = document.documentElement;
        const maxScroll = docEl.scrollHeight - window.innerHeight;
        if (maxScroll <= 100) return;
        const pct = Math.round((window.scrollY / maxScroll) * 100);
        for (const threshold of [50, 90]) {
          if (pct >= threshold && !scrollDepthFiredRef.current.has(threshold)) {
            scrollDepthFiredRef.current.add(threshold);
            trackEvent('ScrollDepth', {
              content_name: `Scroll ${threshold}%`,
              content_category: 'engagement',
              depth_percent: threshold,
            });
          }
        }
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [trackEvent]);

  // Resolve any asset:<id> references inside heroMedia into data URLs once
  useEffect(() => {
    let active = true;
    const refs = [
      heroMedia.desktop.imageSource,
      heroMedia.tablet.imageSource,
      heroMedia.mobile.imageSource,
    ];
    const needed = Array.from(
      new Set(
        refs
          .map((r) => extractHeroAssetId(r))
          .filter((id): id is string => Boolean(id && !heroAssetUrls[id])),
      ),
    );
    if (needed.length === 0) return;

    async function loadAssets() {
      const resolved: Record<string, string> = {};
      await Promise.all(
        needed.map(async (assetId) => {
          try {
            const snap = await getDocs(
              query(
                collection(db, 'heroMedia', 'main', 'assets'),
                where('assetId', '==', assetId),
                limit(6),
              ),
            );
            if (snap.empty) return;
            const rows = snap.docs
              .map(
                (d) =>
                  d.data() as {
                    index: number;
                    data: string;
                    mimeType: string;
                  },
              )
              .sort((a, b) => a.index - b.index);
            const mime = rows[0]?.mimeType || 'image/webp';
            resolved[assetId] = `data:${mime};base64,${rows.map((r) => r.data).join('')}`;
          } catch {
            // Silently ignore missing asset chunk and fall back cleanly
          }
        }),
      );
      if (active && Object.keys(resolved).length > 0) {
        setHeroAssetUrls((prev) => ({ ...prev, ...resolved }));
      }
    }
    void loadAssets();
    return () => {
      active = false;
    };
  }, [
    heroMedia.desktop.imageSource,
    heroMedia.tablet.imageSource,
    heroMedia.mobile.imageSource,
    heroAssetUrls,
  ]);

  // Load uploaded custom font metadata once on mount
  const fetchUploadedFonts = useCallback(async () => {
    try {
      const q = query(collection(db, 'siteFonts'), limit(12));
      const snap = await getDocs(q);
      const rows: UploadedFontMeta[] = snap.docs.map((d) => ({
        ...(d.data() as Omit<UploadedFontMeta, 'id'>),
        id: d.id,
      }));
      rows.sort((a, b) => {
        const aSec = (a.createdAt as { seconds?: number } | undefined)?.seconds ?? 0;
        const bSec = (b.createdAt as { seconds?: number } | undefined)?.seconds ?? 0;
        return bSec - aSec;
      });
      setUploadedFonts(rows);
    } catch {
      // Public site falls back cleanly to Google presets
    } finally {
      setFontsLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchUploadedFonts();
  }, [fetchUploadedFonts]);

  // Download chunks & register any active custom font via native FontFace API
  const ensureCustomFontLoaded = useCallback(async (fontKey?: string): Promise<boolean> => {
    const fontId = extractCustomFontId(fontKey);
    if (!fontId) return true;
    if (isCustomFontRegistered(fontId)) return true;
    try {
      const chunksSnap = await getDocs(
        query(collection(db, 'siteFonts', fontId, 'chunks'), limit(10)),
      );
      if (chunksSnap.empty) return false;
      const ordered = chunksSnap.docs
        .map((d) => d.data() as { index: number; data: string })
        .sort((a, b) => a.index - b.index)
        .map((c) => c.data);
      return await registerCustomFontFromChunks(fontId, ordered);
    } catch (err) {
      console.error('Could not load custom font chunks:', err);
      return false;
    }
  }, []);

  // Apply active typography vars immediately and after any custom font finishes loading
  useEffect(() => {
    let active = true;
    const displayKey = settings.bnDisplayFont || DEFAULT_BN_DISPLAY_FONT;
    const bodyKey = settings.bnBodyFont || DEFAULT_BN_BODY_FONT;
    const applyEnglish = Boolean(settings.applyCustomToEnglish);

    applyTypographyVars({
      bnDisplayFont: displayKey,
      bnBodyFont: bodyKey,
      applyCustomToEnglish: applyEnglish,
    });

    const needsDisplayCustom = Boolean(extractCustomFontId(displayKey));
    const needsBodyCustom = Boolean(extractCustomFontId(bodyKey));
    if (needsDisplayCustom || needsBodyCustom) {
      Promise.all([
        needsDisplayCustom ? ensureCustomFontLoaded(displayKey) : Promise.resolve(true),
        needsBodyCustom ? ensureCustomFontLoaded(bodyKey) : Promise.resolve(true),
      ]).then(() => {
        if (active) {
          applyTypographyVars({
            bnDisplayFont: displayKey,
            bnBodyFont: bodyKey,
            applyCustomToEnglish: applyEnglish,
          });
        }
      });
    }

    return () => {
      active = false;
    };
  }, [
    settings.bnDisplayFont,
    settings.bnBodyFont,
    settings.applyCustomToEnglish,
    ensureCustomFontLoaded,
  ]);

  // Subscribe to siteSections live sync (public sees visible only; admin sees all)
  useEffect(() => {
    if (!authReady) return;
    const sectionsRef = collection(db, 'siteSections');
    const q = isAdmin
      ? query(sectionsRef, limit(40))
      : query(sectionsRef, where('visible', '==', true), limit(40));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        if (snapshot.empty) {
          if (!isAdmin) {
            setSections(DEFAULT_SECTIONS);
            setUsingFallbackData(true);
          } else {
            setSections([]);
            setUsingFallbackData(true);
          }
        } else {
          const rows = snapshot.docs.map((d) => ({
            ...(d.data() as Omit<SiteSection, 'id'>),
            id: d.id,
          }));
          rows.sort((a, b) => a.order - b.order);
          setSections(rows);
          setUsingFallbackData(false);
        }
        setSectionsLoading(false);
      },
      (error) => {
        console.error('Sections listener fallback:', error);
        setSections(DEFAULT_SECTIONS);
        setUsingFallbackData(true);
        setSectionsLoading(false);
      },
    );

    return unsubscribe;
  }, [authReady, isAdmin]);

  // Subscribe to navMenus live sync (public sees visible only; admin sees all)
  useEffect(() => {
    if (!authReady) return;
    const menusRef = collection(db, 'navMenus');
    const q = isAdmin
      ? query(menusRef, limit(30))
      : query(menusRef, where('visible', '==', true), limit(30));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        if (snapshot.empty) {
          if (!isAdmin) {
            setNavMenus(DEFAULT_NAV_MENUS);
            setMenusUsingFallback(true);
          } else {
            setNavMenus([]);
            setMenusUsingFallback(true);
          }
        } else {
          const rows = snapshot.docs.map((d) => ({
            ...(d.data() as Omit<NavMenu, 'id'>),
            id: d.id,
            children: Array.isArray(d.data().children) ? d.data().children : [],
          }));
          rows.sort((a, b) => a.order - b.order);
          setNavMenus(rows);
          setMenusUsingFallback(false);
        }
      },
      (error) => {
        console.error('NavMenus listener fallback:', error);
        setNavMenus(DEFAULT_NAV_MENUS);
        setMenusUsingFallback(true);
      },
    );

    return unsubscribe;
  }, [authReady, isAdmin]);

  // Subscribe to customPages live sync (public sees published only; admin sees all)
  useEffect(() => {
    if (!authReady) return;
    const pagesRef = collection(db, 'customPages');
    const q = isAdmin
      ? query(pagesRef, limit(40))
      : query(pagesRef, where('published', '==', true), limit(40));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const rows = snapshot.docs.map((d) => ({
          ...(d.data() as Omit<CustomPage, 'id'>),
          id: d.id,
          items: Array.isArray(d.data().items) ? d.data().items : [],
        }));
        rows.sort((a, b) => {
          const aSec = (a.updatedAt as { seconds?: number } | undefined)?.seconds ?? 0;
          const bSec = (b.updatedAt as { seconds?: number } | undefined)?.seconds ?? 0;
          return bSec - aSec;
        });
        setCustomPages(rows);
      },
      (error) => {
        console.error('CustomPages listener error:', error);
        setCustomPages([]);
      },
    );

    return unsubscribe;
  }, [authReady, isAdmin]);

  const signInWithGoogleRedirect = useCallback(async () => {
    setLastAuthError(null);
    try {
      await signInWithRedirect(auth, googleProvider);
    } catch (error) {
      const formatted = formatAuthError(error, lang);
      setLastAuthError(formatted);
      notify(formatted.message, 'error');
    }
  }, [lang, notify]);

  const signIn = useCallback(async (): Promise<boolean> => {
    setLastAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
      notify(
        lang === 'bn'
          ? 'সফলভাবে সাইন-ইন সম্পন্ন হয়েছে।'
          : 'Signed in successfully.',
        'success',
      );
      return true;
    } catch (error) {
      const formatted = formatAuthError(error, lang);
      if (formatted.code === 'auth/popup-blocked' || formatted.code === 'auth/operation-not-supported-in-this-environment') {
        setLastAuthError(formatted);
        notify(formatted.message, 'info');
        try {
          await signInWithRedirect(auth, googleProvider);
        } catch (redirectErr) {
          const rf = formatAuthError(redirectErr, lang);
          setLastAuthError(rf);
          notify(rf.message, 'error');
        }
        return false;
      }
      if (formatted.code !== 'auth/popup-closed-by-user') {
        setLastAuthError(formatted);
        notify(formatted.message, 'error');
      }
      return false;
    }
  }, [lang, notify]);

  const signOut = useCallback(async () => {
    try {
      await firebaseSignOut(auth);
      setAdminDrawerOpen(false);
      setEditingSection(null);
      notify(
        lang === 'bn' ? 'সাইন-আউট করা হয়েছে।' : 'Signed out.',
        'info',
      );
    } catch {
      notify(
        lang === 'bn' ? 'সাইন-আউট করা যায়নি।' : 'Sign-out failed.',
        'error',
      );
    }
  }, [lang, notify]);

  const seedCloudData = useCallback(async () => {
    if (!user || !isAdmin) return;
    try {
      const batch = writeBatch(db);
      DEFAULT_SECTIONS.forEach((sec, index) => {
        const normalized = normalizeSectionPayload({ ...sec, order: index });
        const ref = doc(db, 'siteSections', sanitizeId(sec.id));
        batch.set(ref, {
          ...normalized,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
          updatedBy: user.uid,
        });
      });
      const settingsRef = doc(db, 'siteSettings', 'main');
      batch.set(settingsRef, {
        ...DEFAULT_SETTINGS,
        seeded: true,
        updatedAt: serverTimestamp(),
        updatedBy: user.uid,
      });
      await batch.commit();
      setSettings((prev) => ({ ...prev, seeded: true }));
      notify(
        lang === 'bn'
          ? 'সব ডিফল্ট সেকশন ক্লাউডে সংরক্ষণ করা হয়েছে।'
          : 'All default sections have been synced to the cloud.',
        'success',
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'siteSections');
    }
  }, [user, isAdmin, lang, notify]);

  const saveSection = useCallback(
    async (section: SiteSection, isNew = false): Promise<boolean> => {
      if (!user || !isAdmin) return false;
      const docId = sanitizeId(section.id);
      const path = `siteSections/${docId}`;
      const normalized = normalizeSectionPayload(section);

      try {
        if (isNew || usingFallbackData) {
          await setDoc(doc(db, 'siteSections', docId), {
            ...normalized,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
            updatedBy: user.uid,
          });
        } else {
          await updateDoc(doc(db, 'siteSections', docId), {
            ...normalized,
            updatedAt: serverTimestamp(),
            updatedBy: user.uid,
          });
        }
        notify(
          lang === 'bn' ? 'সেকশনটি সংরক্ষণ করা হয়েছে।' : 'Section saved to cloud.',
          'success',
        );
        return true;
      } catch (error) {
        notify(
          lang === 'bn'
            ? 'সেকশন সংরক্ষণ করা যায়নি। আগে ক্লাউড সিঙ্ক করুন।'
            : 'Could not save section. Please verify admin permissions.',
          'error',
        );
        handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
      }
    },
    [user, isAdmin, usingFallbackData, lang, notify],
  );

  const deleteSection = useCallback(
    async (sectionId: string): Promise<boolean> => {
      if (!user || !isAdmin) return false;
      const docId = sanitizeId(sectionId);
      try {
        await deleteDoc(doc(db, 'siteSections', docId));
        notify(
          lang === 'bn' ? 'সেকশনটি মুছে ফেলা হয়েছে।' : 'Section deleted.',
          'info',
        );
        return true;
      } catch (error) {
        notify(
          lang === 'bn' ? 'সেকশনটি মুছতে সমস্যা হয়েছে।' : 'Could not delete section.',
          'error',
        );
        handleFirestoreError(error, OperationType.DELETE, `siteSections/${docId}`);
      }
    },
    [user, isAdmin, lang, notify],
  );

  const toggleSectionVisibility = useCallback(
    async (section: SiteSection): Promise<boolean> => {
      if (!user || !isAdmin) return false;
      const docId = sanitizeId(section.id);
      try {
        await updateDoc(doc(db, 'siteSections', docId), {
          visible: !section.visible,
          updatedAt: serverTimestamp(),
          updatedBy: user.uid,
        });
        notify(
          !section.visible
            ? lang === 'bn'
              ? 'সেকশনটি আবার দৃশ্যমান করা হয়েছে।'
              : 'Section is now visible.'
            : lang === 'bn'
              ? 'সেকশনটি লুকানো হয়েছে।'
              : 'Section hidden from visitors.',
          'info',
        );
        return true;
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `siteSections/${docId}`);
      }
    },
    [user, isAdmin, lang, notify],
  );

  const moveSection = useCallback(
    async (sectionId: string, direction: 'up' | 'down'): Promise<boolean> => {
      if (!user || !isAdmin || usingFallbackData) return false;
      const ordered = [...sections].sort((a, b) => a.order - b.order);
      const idx = ordered.findIndex((s) => s.id === sectionId);
      if (idx === -1) return false;
      const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (swapIdx < 0 || swapIdx >= ordered.length) return false;

      const reordered = [...ordered];
      const [moved] = reordered.splice(idx, 1);
      reordered.splice(swapIdx, 0, moved);

      try {
        const batch = writeBatch(db);
        reordered.forEach((sec, newOrder) => {
          if (sec.order !== newOrder) {
            batch.update(doc(db, 'siteSections', sanitizeId(sec.id)), {
              order: newOrder,
              updatedAt: serverTimestamp(),
              updatedBy: user.uid,
            });
          }
        });
        await batch.commit();
        return true;
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, 'siteSections');
      }
    },
    [user, isAdmin, usingFallbackData, sections],
  );

  // ---------- Dynamic Navigation Menus CRUD ----------
  const seedDefaultMenus = useCallback(async (): Promise<boolean> => {
    if (!user || !isAdmin) return false;
    try {
      const batch = writeBatch(db);
      DEFAULT_NAV_MENUS.forEach((menu, index) => {
        const normalized = normalizeNavMenuPayload({ ...menu, order: index });
        const ref = doc(db, 'navMenus', sanitizeId(menu.id));
        batch.set(ref, {
          ...normalized,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
          updatedBy: user.uid,
        });
      });
      await batch.commit();
      notify(
        lang === 'bn'
          ? 'ডিফল্ট মেনুগুলো ক্লাউডে সংরক্ষণ করা হয়েছে।'
          : 'Default menus saved to cloud.',
        'success',
      );
      return true;
    } catch (error) {
      notify(
        lang === 'bn' ? 'মেনু সিঙ্ক করা যায়নি।' : 'Could not sync default menus.',
        'error',
      );
      handleFirestoreError(error, OperationType.WRITE, 'navMenus');
    }
  }, [user, isAdmin, lang, notify]);

  const saveNavMenu = useCallback(
    async (menu: NavMenu, isNew = false): Promise<boolean> => {
      if (!user || !isAdmin) return false;
      const docId = sanitizeId(menu.id);
      const path = `navMenus/${docId}`;
      const normalized = normalizeNavMenuPayload(menu);
      try {
        if (isNew || menusUsingFallback) {
          await setDoc(doc(db, 'navMenus', docId), {
            ...normalized,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
            updatedBy: user.uid,
          });
        } else {
          await updateDoc(doc(db, 'navMenus', docId), {
            ...normalized,
            updatedAt: serverTimestamp(),
            updatedBy: user.uid,
          });
        }
        notify(
          lang === 'bn' ? 'মেনু সংরক্ষণ করা হয়েছে।' : 'Menu saved.',
          'success',
        );
        return true;
      } catch (error) {
        notify(
          lang === 'bn' ? 'মেনু সংরক্ষণ করা যায়নি।' : 'Could not save menu.',
          'error',
        );
        handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
      }
    },
    [user, isAdmin, menusUsingFallback, lang, notify],
  );

  const deleteNavMenu = useCallback(
    async (menuId: string): Promise<boolean> => {
      if (!user || !isAdmin) return false;
      const docId = sanitizeId(menuId);
      try {
        await deleteDoc(doc(db, 'navMenus', docId));
        notify(
          lang === 'bn' ? 'মেনুটি মুছে ফেলা হয়েছে।' : 'Menu deleted.',
          'info',
        );
        return true;
      } catch (error) {
        notify(
          lang === 'bn' ? 'মেনুটি মুছতে সমস্যা হয়েছে।' : 'Could not delete menu.',
          'error',
        );
        handleFirestoreError(error, OperationType.DELETE, `navMenus/${docId}`);
      }
    },
    [user, isAdmin, lang, notify],
  );

  const toggleNavMenuVisibility = useCallback(
    async (menu: NavMenu): Promise<boolean> => {
      if (!user || !isAdmin) return false;
      const docId = sanitizeId(menu.id);
      try {
        await updateDoc(doc(db, 'navMenus', docId), {
          visible: !menu.visible,
          updatedAt: serverTimestamp(),
          updatedBy: user.uid,
        });
        notify(
          !menu.visible
            ? lang === 'bn'
              ? 'মেনুটি দৃশ্যমান করা হয়েছে।'
              : 'Menu visible.'
            : lang === 'bn'
              ? 'মেনুটি লুকানো হয়েছে।'
              : 'Menu hidden.',
          'info',
        );
        return true;
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `navMenus/${docId}`);
      }
    },
    [user, isAdmin, lang, notify],
  );

  const moveNavMenu = useCallback(
    async (menuId: string, direction: 'up' | 'down'): Promise<boolean> => {
      if (!user || !isAdmin || menusUsingFallback) return false;
      const ordered = [...navMenus].sort((a, b) => a.order - b.order);
      const idx = ordered.findIndex((m) => m.id === menuId);
      if (idx === -1) return false;
      const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (swapIdx < 0 || swapIdx >= ordered.length) return false;

      const reordered = [...ordered];
      const [moved] = reordered.splice(idx, 1);
      reordered.splice(swapIdx, 0, moved);

      try {
        const batch = writeBatch(db);
        reordered.forEach((m, newOrder) => {
          if (m.order !== newOrder) {
            batch.update(doc(db, 'navMenus', sanitizeId(m.id)), {
              order: newOrder,
              updatedAt: serverTimestamp(),
              updatedBy: user.uid,
            });
          }
        });
        await batch.commit();
        return true;
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, 'navMenus');
      }
    },
    [user, isAdmin, menusUsingFallback, navMenus],
  );

  // ---------- Custom Pages CRUD ----------
  const saveCustomPage = useCallback(
    async (page: CustomPage, isNew = false): Promise<boolean> => {
      if (!user || !isAdmin) return false;
      const docId = sanitizeId(page.id);
      const path = `customPages/${docId}`;
      const normalized = normalizeCustomPagePayload(page);
      try {
        if (isNew) {
          await setDoc(doc(db, 'customPages', docId), {
            ...normalized,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
            updatedBy: user.uid,
          });
        } else {
          // Automatically snapshot the previous saved state into admin-only revisions
          const prevPage = customPages.find((p) => p.id === page.id || p.id === docId);
          if (prevPage) {
            const revId = sanitizeId(`rev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`);
            try {
              await setDoc(doc(db, 'customPages', docId, 'revisions', revId), {
                titleBn: prevPage.titleBn.slice(0, 160),
                titleEn: prevPage.titleEn.slice(0, 160),
                subtitleBn: (prevPage.subtitleBn || '').slice(0, 500),
                subtitleEn: (prevPage.subtitleEn || '').slice(0, 500),
                blocksJson: (prevPage.blocksJson || '[]').slice(0, 120000),
                seoJson: (prevPage.seoJson || '{}').slice(0, 2000),
                note: 'Auto-saved before update',
                createdAt: serverTimestamp(),
                createdBy: user.uid,
                createdByEmail: (user.email || '').slice(0, 160),
              });
            } catch {
              // Non-fatal: still save the primary page update
            }
          }
          await updateDoc(doc(db, 'customPages', docId), {
            ...normalized,
            updatedAt: serverTimestamp(),
            updatedBy: user.uid,
          });
        }
        notify(
          lang === 'bn' ? 'পেইজটি সংরক্ষণ করা হয়েছে।' : 'Page saved.',
          'success',
        );
        return true;
      } catch (error) {
        notify(
          lang === 'bn' ? 'পেইজ সংরক্ষণ করা যায়নি।' : 'Could not save page.',
          'error',
        );
        handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
      }
    },
    [user, isAdmin, customPages, lang, notify],
  );

  const deleteCustomPage = useCallback(
    async (pageId: string): Promise<boolean> => {
      if (!user || !isAdmin) return false;
      const docId = sanitizeId(pageId);
      const removed = customPages.find((p) => p.id === pageId);
      try {
        await deleteDoc(doc(db, 'customPages', docId));
        if (removed && activePageSlug === removed.slug) {
          goHome();
        }
        notify(
          lang === 'bn' ? 'পেইজটি মুছে ফেলা হয়েছে।' : 'Page deleted.',
          'info',
        );
        return true;
      } catch (error) {
        notify(
          lang === 'bn' ? 'পেইজটি মুছতে সমস্যা হয়েছে।' : 'Could not delete page.',
          'error',
        );
        handleFirestoreError(error, OperationType.DELETE, `customPages/${docId}`);
      }
    },
    [user, isAdmin, customPages, activePageSlug, goHome, lang, notify],
  );

  const toggleCustomPagePublished = useCallback(
    async (page: CustomPage): Promise<boolean> => {
      if (!user || !isAdmin) return false;
      const docId = sanitizeId(page.id);
      try {
        await updateDoc(doc(db, 'customPages', docId), {
          published: !page.published,
          updatedAt: serverTimestamp(),
          updatedBy: user.uid,
        });
        notify(
          !page.published
            ? lang === 'bn'
              ? 'পেইজটি প্রকাশ করা হয়েছে।'
              : 'Page published.'
            : lang === 'bn'
              ? 'পেইজটি ড্রাফটে রাখা হয়েছে।'
              : 'Page set to draft.',
          'info',
        );
        return true;
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `customPages/${docId}`);
      }
    },
    [user, isAdmin, lang, notify],
  );

  const uploadPageBlockImage: AppContextValue['uploadPageBlockImage'] = useCallback(
    async (pageId, file) => {
      if (!user || !isAdmin) {
        return {
          ok: false,
          error: lang === 'bn' ? 'অ্যাডমিন অনুমতি প্রয়োজন।' : 'Admin access required.',
        };
      }
      const safePageId = sanitizeId(pageId);
      const optimized = await optimizeAndChunkPageImage(file);
      if (!optimized.ok) {
        return {
          ok: false,
          error: lang === 'bn' ? optimized.errorBn : optimized.errorEn,
        };
      }
      const assetId = sanitizeId(
        `pgimg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      );
      try {
        const batch = writeBatch(db);
        optimized.chunks.forEach((chunkData, idx) => {
          const chunkRef = doc(
            db,
            'customPages',
            safePageId,
            'assets',
            `${assetId}-${idx}`,
          );
          batch.set(chunkRef, {
            assetId,
            mimeType: optimized.mimeType,
            index: idx,
            data: chunkData,
            updatedAt: serverTimestamp(),
            updatedBy: user.uid,
          });
        });
        await batch.commit();
        return {
          ok: true,
          source: `pageasset:${assetId}`,
          previewDataUrl: optimized.previewDataUrl,
          width: optimized.width,
          height: optimized.height,
          approxBytes: optimized.approxBytes,
        };
      } catch (error) {
        console.error('Page block image upload failed:', error);
        return {
          ok: false,
          error:
            lang === 'bn'
              ? 'ছবি আপলোড করা যায়নি। আবার চেষ্টা করুন।'
              : 'Could not upload image. Please try again.',
        };
      }
    },
    [user, isAdmin, lang],
  );

  const loadPageBlockAssets: AppContextValue['loadPageBlockAssets'] = useCallback(
    async (pageId, assetIds) => {
      const safePageId = sanitizeId(pageId);
      const uniqueIds = Array.from(new Set(assetIds.filter(Boolean))).slice(0, 24);
      if (uniqueIds.length === 0) return {};
      const out: Record<string, string> = {};
      await Promise.all(
        uniqueIds.map(async (assetId) => {
          const safeAssetId = sanitizeId(assetId);
          try {
            const snap = await getDocs(
              query(
                collection(db, 'customPages', safePageId, 'assets'),
                where('assetId', '==', safeAssetId),
                limit(6),
              ),
            );
            if (snap.empty) return;
            const rows = snap.docs
              .map(
                (d) =>
                  d.data() as {
                    index: number;
                    data: string;
                    mimeType: string;
                  },
              )
              .sort((a, b) => a.index - b.index);
            const mime = rows[0]?.mimeType || 'image/webp';
            out[safeAssetId] = `data:${mime};base64,${rows.map((r) => r.data).join('')}`;
          } catch {
            // Silently skip missing chunk
          }
        }),
      );
      return out;
    },
    [],
  );

  const loadPageRevisions: AppContextValue['loadPageRevisions'] = useCallback(
    async (pageId) => {
      if (!user || !isAdmin) return [];
      const safePageId = sanitizeId(pageId);
      try {
        const snap = await getDocs(
          query(collection(db, 'customPages', safePageId, 'revisions'), limit(20)),
        );
        const rows = snap.docs.map((d) => ({
          ...(d.data() as Omit<PageRevisionSnapshot, 'id'>),
          id: d.id,
        }));
        rows.sort((a, b) => {
          const aSec = (a.createdAt as { seconds?: number } | undefined)?.seconds ?? 0;
          const bSec = (b.createdAt as { seconds?: number } | undefined)?.seconds ?? 0;
          return bSec - aSec;
        });
        return rows;
      } catch {
        return [];
      }
    },
    [user, isAdmin],
  );

  const deletePageRevision: AppContextValue['deletePageRevision'] = useCallback(
    async (pageId, revId) => {
      if (!user || !isAdmin) return false;
      const safePageId = sanitizeId(pageId);
      const safeRevId = sanitizeId(revId);
      try {
        await deleteDoc(doc(db, 'customPages', safePageId, 'revisions', safeRevId));
        return true;
      } catch {
        return false;
      }
    },
    [user, isAdmin],
  );

  const saveSettings = useCallback(
    async (next: Omit<SiteSettings, 'updatedAt' | 'updatedBy'>): Promise<boolean> => {
      if (!user || !isAdmin) return false;
      const check = validateSettingsPayload(next);
      if (!check.ok) {
        notify(lang === 'bn' ? check.errorBn : check.errorEn, 'error');
        return false;
      }
      try {
        await setDoc(doc(db, 'siteSettings', 'main'), {
          ...check.data,
          updatedAt: serverTimestamp(),
          updatedBy: user.uid,
        });
        setSettings(check.data);
        notify(
          lang === 'bn' ? 'ক্লিনিক সেটিংস আপডেট হয়েছে।' : 'Clinic settings saved.',
          'success',
        );
        return true;
      } catch (error) {
        notify(
          lang === 'bn' ? 'সেটিংস সেভ করা যায়নি।' : 'Could not save settings.',
          'error',
        );
        handleFirestoreError(error, OperationType.WRITE, 'siteSettings/main');
      }
    },
    [user, isAdmin, lang, notify],
  );

  // ---------- Typography & Custom Webfont Management ----------
  const updateTypography = useCallback(
    async (patch: {
      bnDisplayFont?: string;
      bnBodyFont?: string;
      applyCustomToEnglish?: boolean;
    }): Promise<boolean> => {
      if (!user || !isAdmin) return false;
      const merged: Omit<SiteSettings, 'updatedAt' | 'updatedBy'> = {
        ...DEFAULT_SETTINGS,
        ...settings,
        bnDisplayFont:
          patch.bnDisplayFont !== undefined
            ? patch.bnDisplayFont
            : settings.bnDisplayFont || DEFAULT_BN_DISPLAY_FONT,
        bnBodyFont:
          patch.bnBodyFont !== undefined
            ? patch.bnBodyFont
            : settings.bnBodyFont || DEFAULT_BN_BODY_FONT,
        applyCustomToEnglish:
          patch.applyCustomToEnglish !== undefined
            ? patch.applyCustomToEnglish
            : Boolean(settings.applyCustomToEnglish),
      };

      const check = validateSettingsPayload(merged);
      if (!check.ok) {
        notify(lang === 'bn' ? check.errorBn : check.errorEn, 'error');
        return false;
      }

      try {
        // Preload custom font binary if selected so the UI switches smoothly
        await Promise.all([
          ensureCustomFontLoaded(check.data.bnDisplayFont),
          ensureCustomFontLoaded(check.data.bnBodyFont),
        ]);

        const ref = doc(db, 'siteSettings', 'main');
        const existing = await getDoc(ref);
        if (existing.exists()) {
          await updateDoc(ref, {
            bnDisplayFont: check.data.bnDisplayFont,
            bnBodyFont: check.data.bnBodyFont,
            applyCustomToEnglish: check.data.applyCustomToEnglish,
            updatedAt: serverTimestamp(),
            updatedBy: user.uid,
          });
        } else {
          await setDoc(ref, {
            ...check.data,
            updatedAt: serverTimestamp(),
            updatedBy: user.uid,
          });
        }

        setSettings((prev) => ({
          ...prev,
          bnDisplayFont: check.data.bnDisplayFont,
          bnBodyFont: check.data.bnBodyFont,
          applyCustomToEnglish: check.data.applyCustomToEnglish,
        }));
        notify(
          lang === 'bn'
            ? 'পুরো ওয়েবসাইটের ফন্ট আপডেট হয়েছে।'
            : 'Website font updated.',
          'success',
        );
        return true;
      } catch (error) {
        notify(
          lang === 'bn' ? 'ফন্ট পরিবর্তন সংরক্ষণ করা যায়নি।' : 'Could not save font change.',
          'error',
        );
        handleFirestoreError(error, OperationType.WRITE, 'siteSettings/main');
      }
    },
    [user, isAdmin, settings, ensureCustomFontLoaded, lang, notify],
  );

  const uploadCustomFont = useCallback(
    async (
      file: File,
      label: string,
      applyTarget: 'both' | 'display' | 'body' | 'all',
    ): Promise<{ ok: boolean; error?: string }> => {
      if (!user || !isAdmin) {
        return {
          ok: false,
          error: lang === 'bn' ? 'অ্যাডমিন অনুমতি প্রয়োজন।' : 'Admin access required.',
        };
      }

      const parsed = await parseAndChunkFontFile(file);
      if (!parsed.ok) {
        return { ok: false, error: lang === 'bn' ? parsed.errorBn : parsed.errorEn };
      }

      const cleanLabel = (label.trim() || file.name.replace(/\.(woff2|ttf|otf)$/i, '')).slice(
        0,
        80,
      );
      const fontId = sanitizeId(`font-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`);

      // Validate that browser can genuinely parse the font file before uploading
      const previewOk = await registerCustomFontFromChunks(fontId, parsed.chunks);
      if (!previewOk) {
        return {
          ok: false,
          error:
            lang === 'bn'
              ? 'ফন্ট ফাইলটি ব্রাউজার পড়তে পারেনি। সঠিক .woff2 / .ttf / .otf ফাইল দিন।'
              : 'Could not decode this font file. Please verify it is a valid .woff2, .ttf, or .otf font.',
        };
      }

      try {
        const batch = writeBatch(db);
        const metaRef = doc(db, 'siteFonts', fontId);
        batch.set(metaRef, {
          name: cleanLabel,
          format: parsed.format,
          mimeType: parsed.mimeType,
          chunkCount: parsed.chunks.length,
          byteSize: parsed.byteSize,
          createdAt: serverTimestamp(),
          updatedBy: user.uid,
        });
        parsed.chunks.forEach((chunkData, idx) => {
          const chunkRef = doc(db, 'siteFonts', fontId, 'chunks', `chunk-${idx}`);
          batch.set(chunkRef, {
            index: idx,
            data: chunkData,
          });
        });
        await batch.commit();

        await fetchUploadedFonts();

        const key = `custom:${fontId}`;
        if (applyTarget === 'display') {
          await updateTypography({ bnDisplayFont: key });
        } else if (applyTarget === 'body') {
          await updateTypography({ bnBodyFont: key });
        } else if (applyTarget === 'all') {
          await updateTypography({
            bnDisplayFont: key,
            bnBodyFont: key,
            applyCustomToEnglish: true,
          });
        } else {
          await updateTypography({ bnDisplayFont: key, bnBodyFont: key });
        }

        notify(
          lang === 'bn'
            ? `“${cleanLabel}” ফন্টটি আপলোড ও পুরো সাইটে চালু হয়েছে।`
            : `“${cleanLabel}” uploaded and applied.`,
          'success',
        );
        return { ok: true };
      } catch (error) {
        notify(
          lang === 'bn'
            ? 'ফন্ট আপলোড করা যায়নি। আবার চেষ্টা করুন।'
            : 'Could not upload font. Please try again.',
          'error',
        );
        handleFirestoreError(error, OperationType.WRITE, `siteFonts/${fontId}`);
      }
    },
    [user, isAdmin, lang, fetchUploadedFonts, updateTypography, notify],
  );

  const deleteCustomFont = useCallback(
    async (fontId: string): Promise<boolean> => {
      if (!user || !isAdmin) return false;
      const safeId = sanitizeId(fontId);
      try {
        const chunksSnap = await getDocs(
          query(collection(db, 'siteFonts', safeId, 'chunks'), limit(10)),
        );
        const batch = writeBatch(db);
        chunksSnap.docs.forEach((d) => batch.delete(d.ref));
        batch.delete(doc(db, 'siteFonts', safeId));
        await batch.commit();

        const customKey = `custom:${safeId}`;
        if (
          settings.bnDisplayFont === customKey ||
          settings.bnBodyFont === customKey
        ) {
          await updateTypography({
            bnDisplayFont:
              settings.bnDisplayFont === customKey
                ? DEFAULT_BN_DISPLAY_FONT
                : settings.bnDisplayFont,
            bnBodyFont:
              settings.bnBodyFont === customKey
                ? DEFAULT_BN_BODY_FONT
                : settings.bnBodyFont,
            applyCustomToEnglish:
              settings.bnDisplayFont === customKey && settings.bnBodyFont === customKey
                ? false
                : settings.applyCustomToEnglish,
          });
        }

        await fetchUploadedFonts();
        notify(
          lang === 'bn' ? 'আপলোড করা ফন্টটি মুছে ফেলা হয়েছে।' : 'Custom font deleted.',
          'info',
        );
        return true;
      } catch (error) {
        notify(
          lang === 'bn' ? 'ফন্টটি মুছতে সমস্যা হয়েছে।' : 'Could not delete font.',
          'error',
        );
        handleFirestoreError(error, OperationType.DELETE, `siteFonts/${safeId}`);
      }
    },
    [user, isAdmin, settings, updateTypography, fetchUploadedFonts, lang, notify],
  );

  // ---------- Responsive Hero Media & YouTube Video CRUD ----------
  const resolveHeroImage = useCallback(
    (source?: string): string => {
      if (!source) return '';
      const assetId = extractHeroAssetId(source);
      if (assetId) return heroAssetUrls[assetId] || '';
      return source;
    },
    [heroAssetUrls],
  );

  const saveHeroMedia = useCallback(
    async (
      next: Omit<HeroMediaConfig, 'updatedAt' | 'updatedBy'>,
    ): Promise<boolean> => {
      if (!user || !isAdmin) return false;
      const normalized = normalizeHeroMediaConfig(next);
      try {
        await setDoc(doc(db, 'heroMedia', 'main'), {
          ...normalized,
          updatedAt: serverTimestamp(),
          updatedBy: user.uid,
        });
        setHeroMedia(normalized);
        writeCachedHeroMedia(normalized);
        notify(
          lang === 'bn'
            ? 'হিরো মিডিয়া সেটিংস সংরক্ষণ করা হয়েছে।'
            : 'Hero media settings saved.',
          'success',
        );
        return true;
      } catch (error) {
        notify(
          lang === 'bn'
            ? 'হিরো মিডিয়া সংরক্ষণ করা যায়নি।'
            : 'Could not save hero media settings.',
          'error',
        );
        handleFirestoreError(error, OperationType.WRITE, 'heroMedia/main');
      }
    },
    [user, isAdmin, lang, notify],
  );

  const deleteSlotChunks = useCallback(
    async (slot: HeroDeviceKey, keepAssetId?: string) => {
      try {
        const snap = await getDocs(
          query(
            collection(db, 'heroMedia', 'main', 'assets'),
            where('slot', '==', slot),
            limit(20),
          ),
        );
        const batch = writeBatch(db);
        let hasDeletes = false;
        snap.docs.forEach((d) => {
          const data = d.data() as { assetId?: string };
          if (!keepAssetId || data.assetId !== keepAssetId) {
            batch.delete(d.ref);
            hasDeletes = true;
          }
        });
        if (hasDeletes) {
          await batch.commit();
        }
      } catch {
        // Non-fatal cleanup error
      }
    },
    [],
  );

  const uploadHeroDeviceImage: AppContextValue['uploadHeroDeviceImage'] = useCallback(
    async (file, slot) => {
      if (!user || !isAdmin) {
        return {
          ok: false,
          error: lang === 'bn' ? 'অ্যাডমিন অনুমতি প্রয়োজন।' : 'Admin access required.',
        };
      }
      const optimized = await optimizeAndChunkHeroImage(file, slot);
      if (!optimized.ok) {
        return {
          ok: false,
          error: lang === 'bn' ? optimized.errorBn : optimized.errorEn,
        };
      }

      const assetId = sanitizeId(
        `hero-${slot}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      );
      try {
        const batch = writeBatch(db);
        optimized.chunks.forEach((chunkData, idx) => {
          const chunkRef = doc(db, 'heroMedia', 'main', 'assets', `${assetId}-${idx}`);
          batch.set(chunkRef, {
            assetId,
            slot,
            mimeType: optimized.mimeType,
            index: idx,
            data: chunkData,
            updatedAt: serverTimestamp(),
            updatedBy: user.uid,
          });
        });
        await batch.commit();

        setHeroAssetUrls((prev) => ({
          ...prev,
          [assetId]: optimized.previewDataUrl,
        }));

        // Clean up older asset chunks for this same device slot after new ones succeed
        void deleteSlotChunks(slot, assetId);

        const imageSource = `asset:${assetId}`;
        notify(
          lang === 'bn'
            ? 'ছবিটি অপ্টিমাইজ করে আপলোড হয়েছে। প্রকাশ করতে “সংরক্ষণ করুন” চাপুন।'
            : 'Image optimized & uploaded. Click Save to publish.',
          'success',
        );
        return {
          ok: true,
          imageSource,
          width: optimized.width,
          height: optimized.height,
          approxBytes: optimized.approxBytes,
        };
      } catch (error) {
        notify(
          lang === 'bn' ? 'ছবি আপলোড করা যায়নি।' : 'Could not upload hero image.',
          'error',
        );
        handleFirestoreError(error, OperationType.WRITE, `heroMedia/main/assets/${assetId}`);
      }
    },
    [user, isAdmin, lang, deleteSlotChunks, notify],
  );

  const clearHeroDeviceImage = useCallback(
    async (slot: HeroDeviceKey): Promise<boolean> => {
      if (!user || !isAdmin) return false;
      await deleteSlotChunks(slot);
      const next = normalizeHeroMediaConfig({
        ...heroMedia,
        [slot]: {
          ...heroMedia[slot],
          imageSource: '',
        },
      });
      return saveHeroMedia(next);
    },
    [user, isAdmin, deleteSlotChunks, heroMedia, saveHeroMedia],
  );

  const submitAppointment: AppContextValue['submitAppointment'] = useCallback(
    async (payload) => {
      const check = validateAppointmentInput(payload);
      if (!check.ok) {
        return { ok: false, error: lang === 'bn' ? check.errorBn : check.errorEn };
      }
      const apptId = `appt-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      try {
        await setDoc(doc(db, 'appointments', apptId), {
          ...check.data,
          status: 'pending',
          adminNotes: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        trackEvent(
          'Lead',
          {
            content_name: check.data.serviceName,
            content_category: 'appointment_booking',
          },
          {
            phone: check.data.phone,
            fullName: check.data.parentName,
          },
        );
        return { ok: true };
      } catch (error) {
        console.error('Appointment submission failed:', error);
        return {
          ok: false,
          error:
            lang === 'bn'
              ? 'অনুরোধ পাঠানো যায়নি। অনুগ্রহ করে ফোনে বা হোয়াটসঅ্যাপে যোগাযোগ করুন।'
              : 'Could not submit right now. Please reach out by phone or WhatsApp.',
        };
      }
    },
    [lang, trackEvent],
  );

  const loadAppointments = useCallback(async (): Promise<Appointment[]> => {
    if (!user || !isAdmin) return [];
    try {
      const q = query(collection(db, 'appointments'), limit(50));
      const snap = await getDocs(q);
      const rows = snap.docs.map((d) => ({
        ...(d.data() as Omit<Appointment, 'id'>),
        id: d.id,
      }));
      rows.sort((a, b) => {
        const aSec = (a.createdAt as { seconds?: number } | undefined)?.seconds ?? 0;
        const bSec = (b.createdAt as { seconds?: number } | undefined)?.seconds ?? 0;
        return bSec - aSec;
      });
      return rows;
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'appointments');
    }
  }, [user, isAdmin]);

  const updateAppointment = useCallback(
    async (
      appointmentId: string,
      status: AppointmentStatus,
      adminNotes: string,
    ): Promise<boolean> => {
      if (!user || !isAdmin) return false;
      const safeId = sanitizeId(appointmentId);
      try {
        await updateDoc(doc(db, 'appointments', safeId), {
          status,
          adminNotes: adminNotes.trim().slice(0, 500),
          updatedAt: serverTimestamp(),
        });
        notify(
          lang === 'bn' ? 'বুকিং স্ট্যাটাস আপডেট হয়েছে।' : 'Booking updated.',
          'success',
        );
        return true;
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `appointments/${safeId}`);
      }
    },
    [user, isAdmin, lang, notify],
  );

  const deleteAppointment = useCallback(
    async (appointmentId: string): Promise<boolean> => {
      if (!user || !isAdmin) return false;
      const safeId = sanitizeId(appointmentId);
      try {
        await deleteDoc(doc(db, 'appointments', safeId));
        notify(
          lang === 'bn' ? 'বুকিংটি মুছে ফেলা হয়েছে।' : 'Booking deleted.',
          'info',
        );
        return true;
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `appointments/${safeId}`);
      }
    },
    [user, isAdmin, lang, notify],
  );

  const loadAdmins = useCallback(async (): Promise<AdminRole[]> => {
    if (!user || !isAdmin) return [];
    try {
      const q = query(collection(db, 'admins'), limit(30));
      const snap = await getDocs(q);
      return snap.docs.map((d) => ({
        ...(d.data() as Omit<AdminRole, 'id'>),
        id: d.id,
      }));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'admins');
    }
  }, [user, isAdmin]);

  const grantAdmin = useCallback(
    async (uid: string, email: string, label: string): Promise<boolean> => {
      if (!user || !isBootstrapOwner) return false;
      const safeUid = sanitizeId(uid);
      try {
        await setDoc(doc(db, 'admins', safeUid), {
          email: email.trim().slice(0, 160),
          label: label.trim().slice(0, 80),
          grantedBy: user.uid,
          createdAt: serverTimestamp(),
        });
        notify(
          lang === 'bn' ? 'নতুন অ্যাডমিন যুক্ত করা হয়েছে।' : 'Admin access granted.',
          'success',
        );
        return true;
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `admins/${safeUid}`);
      }
    },
    [user, isBootstrapOwner, lang, notify],
  );

  const revokeAdmin = useCallback(
    async (uid: string): Promise<boolean> => {
      if (!user || !isBootstrapOwner) return false;
      const safeUid = sanitizeId(uid);
      try {
        await deleteDoc(doc(db, 'admins', safeUid));
        notify(
          lang === 'bn' ? 'অ্যাডমিন অ্যাক্সেস সরানো হয়েছে।' : 'Admin access removed.',
          'info',
        );
        return true;
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `admins/${safeUid}`);
      }
    },
    [user, isBootstrapOwner, lang, notify],
  );

  const saveTrackingConfig: AppContextValue['saveTrackingConfig'] = useCallback(
    async (next) => {
      if (!user || !isAdmin) return false;
      const check = validateTrackingConfigDraft(next);
      if (!check.ok) {
        notify(
          lang === 'bn' ? check.errorBn || 'তথ্য সঠিক নয়।' : check.errorEn || 'Invalid tracking settings.',
          'error',
        );
        return false;
      }
      const normalized = normalizeTrackingConfig(next);
      try {
        await setDoc(doc(db, 'trackingConfig', 'public'), {
          ...normalized,
          updatedAt: serverTimestamp(),
          updatedBy: user.uid,
        });
        setTrackingConfig(normalized);
        writeCachedTrackingConfig(normalized);
        lastTrackedRouteRef.current = '';
        notify(
          lang === 'bn'
            ? 'ট্র্যাকিং সেটিংস ক্লাউডে সেভ হয়েছে।'
            : 'Tracking settings saved to cloud.',
          'success',
        );
        return true;
      } catch (error) {
        notify(
          lang === 'bn' ? 'ট্র্যাকিং সেটিংস সেভ করা যায়নি।' : 'Could not save tracking settings.',
          'error',
        );
        handleFirestoreError(error, OperationType.WRITE, 'trackingConfig/public');
      }
    },
    [user, isAdmin, lang, notify],
  );

  const sendTestTrackingEvent: AppContextValue['sendTestTrackingEvent'] = useCallback(
    async (override) => {
      const cfg = trackingConfigRef.current;
      const { fbp, fbc } = captureMetaCookies();
      try {
        const res = await fetch('/api/tracking/test', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            pixelId: override?.pixelId ?? cfg.pixelId,
            testEventCode: override?.testEventCode ?? cfg.testEventCode,
            serverGtmUrl: override?.serverGtmUrl ?? cfg.serverGtmUrl,
            eventSourceUrl: window.location.href,
            fbp,
            fbc,
            customData: { content_name: 'Admin Test Event', content_category: 'diagnostics' },
          }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          sentToMeta?: boolean;
          sentToServerGtm?: boolean;
          eventsReceived?: number;
          skippedReason?: string;
          error?: string;
        };
        return {
          ok: Boolean(data.ok),
          sentToMeta: Boolean(data.sentToMeta),
          sentToServerGtm: Boolean(data.sentToServerGtm),
          eventsReceived: data.eventsReceived,
          skippedReason: data.skippedReason,
          error: data.error,
        };
      } catch {
        return {
          ok: false,
          sentToMeta: false,
          sentToServerGtm: false,
          error: 'network_error',
        };
      }
    },
    [],
  );

  const value: AppContextValue = {
    lang,
    setLang,
    toggleLang,
    authReady,
    user,
    userProfile,
    refreshUserProfile,
    isAdmin,
    isBootstrapOwner,
    lastAuthError,
    clearLastAuthError,
    signIn,
    signInWithGoogleRedirect,
    signOut,
    sections,
    sectionsLoading,
    usingFallbackData,
    navMenus,
    menusUsingFallback,
    customPages,
    activePageSlug,
    activeTelehealth,
    activeAuthRoute,
    goHome,
    navigateTo,
    settings,
    adminDrawerOpen,
    setAdminDrawerOpen,
    activeAdminTab,
    setActiveAdminTab,
    editingSection,
    setEditingSection,
    toasts,
    notify,
    dismissToast,
    seedCloudData,
    saveSection,
    deleteSection,
    toggleSectionVisibility,
    moveSection,
    seedDefaultMenus,
    saveNavMenu,
    deleteNavMenu,
    toggleNavMenuVisibility,
    moveNavMenu,
    saveCustomPage,
    deleteCustomPage,
    toggleCustomPagePublished,
    uploadPageBlockImage,
    loadPageBlockAssets,
    loadPageRevisions,
    deletePageRevision,
    saveSettings,
    uploadedFonts,
    fontsLoading,
    updateTypography,
    uploadCustomFont,
    deleteCustomFont,
    heroMedia,
    heroAssetUrls,
    resolveHeroImage,
    saveHeroMedia,
    uploadHeroDeviceImage,
    clearHeroDeviceImage,
    submitAppointment,
    loadAppointments,
    updateAppointment,
    deleteAppointment,
    loadAdmins,
    grantAdmin,
    revokeAdmin,
    trackingConfig,
    trackingHealth,
    refreshTrackingHealth,
    saveTrackingConfig,
    sendTestTrackingEvent,
    trackEvent,
    recentTrackEvents,
    clearRecentTrackEvents,
    consentState,
    setConsentState,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
