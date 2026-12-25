import { useCallback, useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';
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
import type { CustomPage, NavMenu, SiteSection } from './types';

function PeaceTherapyApp() {
  const {
    lang,
    isAdmin,
    sections,
    sectionsLoading,
    activePageSlug,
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
      <Header />

      <main className="flex-1">
        {activePageSlug ? (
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

      {/* Quiet floating button exclusively for signed-in admins */}
      {isAdmin && (
        <button
          type="button"
          onClick={() => {
            setActiveAdminTab(activePageSlug ? 'pages' : 'sections');
            setAdminDrawerOpen(true);
          }}
          className="fixed bottom-18 lg:bottom-6 left-4 z-40 inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-full bg-[#12366A] text-white text-xs sm:text-sm font-medium shadow-md hover:bg-[#1B4A8E] transition-colors cursor-pointer whitespace-nowrap"
        >
          <SlidersHorizontal className="w-4 h-4" />
          {lang === 'bn' ? 'সেকশন ও মেনু ম্যানেজ' : 'Manage Site'}
        </button>
      )}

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
