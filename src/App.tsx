import { useCallback, useState } from 'react';
import { LogOut, ShieldCheck } from 'lucide-react';
import { AppProvider, useApp } from './context/AppContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { SectionRenderer } from './components/SectionRenderer';
import { CustomPageView } from './components/CustomPageView';
import { MobileActionBar } from './components/MobileActionBar';
import { AdminDrawer } from './components/admin/AdminDrawer';
import { SectionEditorModal } from './components/admin/SectionEditorModal';
import { MenuEditorModal } from './components/admin/MenuEditorModal';
import { PageEditorModal } from './components/admin/PageEditorModal';
import { ToastHost } from './components/ToastHost';
import { CookieConsentBanner } from './components/CookieConsentBanner';
import { TelehealthPortal } from './components/telehealth/TelehealthPortal';
import { PatientLoginPage } from './components/telehealth/PatientLoginPage';
import { TherapistLoginPage } from './components/telehealth/TherapistLoginPage';
import { SeoHead } from './components/SeoHead';
import type { CustomPage, NavMenu, SiteSection } from './types';

function PeaceTherapyApp() {
  const {
    lang,
    isAdmin,
    signOut,
    sections,
    sectionsLoading,
    activePageSlug,
    activeTelehealth,
    activeAuthRoute,
    navigateTo,
    setAdminDrawerOpen,
    setActiveAdminTab,
  } = useApp();

  const [prefilledService, setPrefilledService] = useState('');
  const [prefilledNote, setPrefilledNote] = useState('');
  const [editorState, setEditorState] = useState<{
    section: SiteSection;
    isNew: boolean;
  } | null>(null);
  const [menuEditorState, setMenuEditorState] = useState<{
    menu: NavMenu;
    isNew: boolean;
  } | null>(null);
  const [pageEditorState, setPageEditorState] = useState<{
    page: CustomPage;
    isNew: boolean;
  } | null>(null);

  const handleBook = useCallback(
    (service?: string, note?: string) => {
      if (service) setPrefilledService(service);
      if (note) setPrefilledNote(note);
      const bookingSection = sections.find((s) => s.type === 'booking' && s.visible);
      navigateTo('section', bookingSection ? bookingSection.id : 'booking');
    },
    [sections, navigateTo],
  );

  return (
    <div id="top" className="min-h-screen flex flex-col bg-[#F6FAFD] text-[#12366A]">
      <SeoHead />
      <Header />

      {/* Slim inline toolbar exclusively for signed-in admins — never overlaps photos */}
      {isAdmin && (
        <div className="bg-[#12366A] text-white border-b border-white/10">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="inline-flex items-center gap-1.5 font-medium text-[#BAE6FD]">
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              <span>{lang === 'bn' ? 'অ্যাডমিন মোড' : 'Admin Mode'}</span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'sections', bn: 'সেকশন', en: 'Sections' },
                  { id: 'heroMedia', bn: 'হিরো', en: 'Hero' },
                  { id: 'menus', bn: 'মেনু', en: 'Menus' },
                  { id: 'pages', bn: 'পেইজ', en: 'Pages' },
                  { id: 'fonts', bn: 'ফন্ট', en: 'Fonts' },
                  { id: 'telehealth', bn: 'টেলিহেলথ', en: 'Telehealth' },
                  { id: 'bookings', bn: 'বুকিং', en: 'Bookings' },
                  { id: 'tracking', bn: 'ট্র্যাকিং', en: 'Tracking' },
                  { id: 'settings', bn: 'সেটিংস', en: 'Settings' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActiveAdminTab(tab.id);
                    setAdminDrawerOpen(true);
                  }}
                  className="px-2.5 py-1 rounded-md bg-white/10 hover:bg-white/20 text-white font-medium transition-colors cursor-pointer whitespace-nowrap"
                >
                  {lang === 'bn' ? tab.bn : tab.en}
                </button>
              ))}
              <button
                type="button"
                onClick={() => void signOut()}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white/5 hover:bg-[#DC2626]/80 text-white/90 transition-colors cursor-pointer whitespace-nowrap"
              >
                <LogOut className="w-3 h-3" />
                {lang === 'bn' ? 'লগআউট' : 'Exit'}
              </button>
            </div>
          </div>
        </div>
      )}

      <main className="flex-1">
        {activeAuthRoute === 'patient_login' ? (
          <PatientLoginPage />
        ) : activeAuthRoute === 'therapist_login' ? (
          <TherapistLoginPage />
        ) : activeTelehealth ? (
          <TelehealthPortal />
        ) : activePageSlug ? (
          <CustomPageView
            slug={activePageSlug}
            onEditPage={(pg) => setPageEditorState({ page: pg, isNew: false })}
          />
        ) : sectionsLoading ? (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 space-y-6">
            <div className="h-12 w-2/3 bg-[#E6F0FA] rounded-xl animate-pulse" />
            <div className="h-6 w-1/2 bg-[#EBF3FB] rounded-lg animate-pulse" />
            <div className="h-64 w-full bg-white border border-[#DCE7F2] rounded-3xl animate-pulse" />
          </div>
        ) : sections.length === 0 && isAdmin ? (
          <div className="max-w-2xl mx-auto px-4 py-24 text-center">
            <h1 className="text-2xl font-bold text-[#12366A] mb-3">
              {lang === 'bn'
                ? 'ক্লাউড সেকশন এখনো সিঙ্ক করা হয়নি'
                : 'Your Cloud Canvas Is Ready'}
            </h1>
            <p className="text-sm text-[#5F738D] leading-relaxed mb-6">
              {lang === 'bn'
                ? 'অ্যাডমিন প্যানেল খুলে এক ক্লিকেই পিস থেরাপি ল্যাবের ডিফল্ট সেকশনগুলো ক্লাউডে সংরক্ষণ করুন বা নতুন সেকশন তৈরি করুন।'
                : 'Open the Admin Console to sync the default Peace Therapy Lab sections or create your own from scratch.'}
            </p>
            <button
              type="button"
              onClick={() => {
                setActiveAdminTab('sections');
                setAdminDrawerOpen(true);
              }}
              className="px-6 py-3 min-h-[48px] rounded-xl bg-[#2563EB] text-white text-sm font-medium hover:bg-[#1D4ED8] cursor-pointer"
            >
              {lang === 'bn' ? 'অ্যাডমিন প্যানেল খুলুন' : 'Open Admin Console'}
            </button>
          </div>
        ) : (
          sections.map((section) => (
            <SectionRenderer
              key={section.id}
              section={section}
              prefilledService={prefilledService}
              prefilledNote={prefilledNote}
              onBook={handleBook}
              onEdit={(sec) => setEditorState({ section: sec, isNew: false })}
            />
          ))
        )}
      </main>

      <Footer />
      <MobileActionBar onBook={() => handleBook()} />

      <AdminDrawer
        onRequestNewSection={(template) =>
          setEditorState({ section: template, isNew: true })
        }
        onRequestEditSection={(sec) =>
          setEditorState({ section: sec, isNew: false })
        }
        onRequestNewMenu={(template) =>
          setMenuEditorState({ menu: template, isNew: true })
        }
        onRequestEditMenu={(menu) =>
          setMenuEditorState({ menu, isNew: false })
        }
        onRequestNewPage={(template) =>
          setPageEditorState({ page: template, isNew: true })
        }
        onRequestEditPage={(page) =>
          setPageEditorState({ page, isNew: false })
        }
      />

      {editorState && (
        <SectionEditorModal
          initial={editorState.section}
          isNew={editorState.isNew}
          onClose={() => setEditorState(null)}
        />
      )}

      {menuEditorState && (
        <MenuEditorModal
          initial={menuEditorState.menu}
          isNew={menuEditorState.isNew}
          onClose={() => setMenuEditorState(null)}
        />
      )}

      {pageEditorState && (
        <PageEditorModal
          initial={pageEditorState.page}
          isNew={pageEditorState.isNew}
          onClose={() => setPageEditorState(null)}
        />
      )}

      <CookieConsentBanner />
      <ToastHost />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <PeaceTherapyApp />
      </AppProvider>
    </ErrorBoundary>
  );
}
