import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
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
  googleProvider,
  handleFirestoreError,
  OperationType,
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
  BOOTSTRAP_ADMIN_EMAIL,
  type AdminRole,
  type Appointment,
  type AppointmentStatus,
  type CustomPage,
  type Language,
  type NavLinkType,
  type NavMenu,
  type SiteSection,
  type SiteSettings,
} from '../types';

export type AdminTab = 'sections' | 'menus' | 'pages' | 'bookings' | 'settings' | 'admins';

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
  isAdmin: boolean;
  isBootstrapOwner: boolean;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
  sections: SiteSection[];
  sectionsLoading: boolean;
  usingFallbackData: boolean;
  navMenus: NavMenu[];
  menusUsingFallback: boolean;
  customPages: CustomPage[];
  activePageSlug: string | null;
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
  saveSettings: (next: Omit<SiteSettings, 'updatedAt' | 'updatedBy'>) => Promise<boolean>;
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
}

const AppContext = createContext<AppContextValue | null>(null);

const LANG_STORAGE_KEY = 'ptl_lang';

function parsePageSlugFromHash(hash: string): string | null {
  const match = hash.match(/^#\/page\/([a-z0-9\-]+)\/?$/i);
  return match ? match[1].toLowerCase() : null;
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
  const [isAdmin, setIsAdmin] = useState(false);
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
  const [settings, setSettings] = useState<SiteSettings>(DEFAULT_SETTINGS);
  const [adminDrawerOpen, setAdminDrawerOpen] = useState(false);
  const [activeAdminTab, setActiveAdminTab] = useState<AdminTab>('sections');
  const [editingSection, setEditingSection] = useState<SiteSection | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const isBootstrapOwner = useMemo(
    () =>
      Boolean(
        user &&
          user.emailVerified &&
          user.email?.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase(),
      ),
    [user],
  );

  // Sync hash changes for custom pages (#/page/<slug>)
  useEffect(() => {
    const handleHashChange = () => {
      setActivePageSlug(parsePageSlugFromHash(window.location.hash));
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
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
        setActivePageSlug(slug);
        window.location.hash = `/page/${slug}`;
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      if (linkType === 'url') {
        const cleaned = target.trim();
        if (!isSafeHref(cleaned)) return;
        if (cleaned.startsWith('#/page/')) {
          const slug = sanitizeSlug(cleaned.replace(/^#\/page\//i, ''));
          setActivePageSlug(slug);
          window.location.hash = `/page/${slug}`;
          window.scrollTo({ top: 0, behavior: 'smooth' });
        } else if (cleaned.startsWith('#')) {
          const id = cleaned.slice(1);
          const wasOnPage = Boolean(activePageSlug);
          if (wasOnPage) {
            setActivePageSlug(null);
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
      const wasOnPage = Boolean(activePageSlug);
      if (wasOnPage) {
        setActivePageSlug(null);
        window.history.pushState(null, '', window.location.pathname + window.location.search);
      }
      if (cleanId) {
        window.setTimeout(() => scrollToSectionId(cleanId), wasOnPage ? 80 : 0);
      }
    },
    [activePageSlug, goHome, scrollToSectionId],
  );

  // Auth listener & admin verification
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (!nextUser) {
        setIsAdmin(false);
        setAuthReady(true);
        return;
      }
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
  }, []);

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

  const signIn = useCallback(async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      notify(
        lang === 'bn'
          ? 'সফলভাবে সাইন-ইন সম্পন্ন হয়েছে।'
          : 'Signed in successfully.',
        'success',
      );
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      if (!msg.includes('popup-closed-by-user')) {
        notify(
          lang === 'bn'
            ? 'সাইন-ইন সম্পন্ন করা যায়নি। আবার চেষ্টা করুন।'
            : 'Could not complete sign-in. Please try again.',
          'error',
        );
      }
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
    [user, isAdmin, lang, notify],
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
    [lang],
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

  const value: AppContextValue = {
    lang,
    setLang,
    toggleLang,
    authReady,
    user,
    isAdmin,
    isBootstrapOwner,
    signIn,
    signOut,
    sections,
    sectionsLoading,
    usingFallbackData,
    navMenus,
    menusUsingFallback,
    customPages,
    activePageSlug,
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
    saveSettings,
    submitAppointment,
    loadAppointments,
    updateAppointment,
    deleteAppointment,
    loadAdmins,
    grantAdmin,
    revokeAdmin,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
