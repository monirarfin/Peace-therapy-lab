import { Edit3, EyeOff, Settings2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  HeroSection,
  ServicesSection,
  SpecialistSection,
  TherapyGuideSection,
  ValuesSection,
} from './sections/CoreSections';
import { BreathingSection, ChecklistSection } from './sections/ParentToolsSections';
import {
  BookingSection,
  CtaBannerSection,
  CustomTextSection,
  FaqSection,
  TestimonialsSection,
} from './sections/InteractiveSections';
import type { SiteSection } from '../types';

export function SectionRenderer({
  section,
  prefilledService,
  prefilledNote,
  onBook,
  onEdit,
}: {
  section: SiteSection;
  prefilledService: string;
  prefilledNote: string;
  onBook: (service?: string, note?: string) => void;
  onEdit: (section: SiteSection) => void;
}) {
  const { isAdmin, lang, setAdminDrawerOpen, setActiveAdminTab } = useApp();

  if (!section.visible && !isAdmin) {
    return null;
  }

  let content: React.ReactNode = null;
  switch (section.type) {
    case 'hero':
      content = <HeroSection section={section} onBook={onBook} />;
      break;
    case 'values':
      content = <ValuesSection section={section} />;
      break;
    case 'services':
      content = <ServicesSection section={section} onBook={onBook} />;
      break;
    case 'therapy_guide':
      content = <TherapyGuideSection section={section} onBook={onBook} />;
      break;
    case 'specialist':
      content = <SpecialistSection section={section} onBook={onBook} />;
      break;
    case 'breathing':
      content = <BreathingSection section={section} />;
      break;
    case 'checklist':
      content = <ChecklistSection section={section} onBook={onBook} />;
      break;
    case 'booking':
      content = (
        <BookingSection
          section={section}
          prefilledService={prefilledService}
          prefilledNote={prefilledNote}
        />
      );
      break;
    case 'custom_text':
      content = <CustomTextSection section={section} onBook={onBook} />;
      break;
    case 'faq':
      content = <FaqSection section={section} />;
      break;
    case 'testimonials':
      content = <TestimonialsSection section={section} />;
      break;
    case 'cta_banner':
      content = <CtaBannerSection section={section} onBook={onBook} />;
      break;
    default:
      content = <CustomTextSection section={section} onBook={onBook} />;
  }

  if (!isAdmin) {
    return <>{content}</>;
  }

  return (
    <div className={`relative group/sec ${!section.visible ? 'opacity-55' : ''}`}>
      {content}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-4 pb-2 flex justify-end relative z-10 pointer-events-none">
        <div className="pointer-events-auto inline-flex items-center gap-1.5 bg-white border border-[#BFDBFE] rounded-lg px-2 py-1 shadow-xs opacity-90 group-hover/sec:opacity-100 transition-opacity">
          {!section.visible && (
            <span className="inline-flex items-center gap-1 text-[11px] text-[#B45309] px-1.5">
              <EyeOff className="w-3 h-3" />
              {lang === 'bn' ? 'লুকানো' : 'Hidden'}
            </span>
          )}
          <button
            type="button"
            onClick={() => onEdit(section)}
            className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium text-[#2563EB] hover:bg-[#EFF6FF] cursor-pointer"
          >
            <Edit3 className="w-3 h-3" />
            {lang === 'bn' ? 'এডিট' : 'Edit'}
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveAdminTab('sections');
              setAdminDrawerOpen(true);
            }}
            className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium text-[#334863] hover:bg-[#EEF5FB] cursor-pointer"
          >
            <Settings2 className="w-3 h-3" />
            {lang === 'bn' ? 'ম্যানেজ' : 'Manage'}
          </button>
        </div>
      </div>
    </div>
  );
}
