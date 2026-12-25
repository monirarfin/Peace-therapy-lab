import { Phone, MessageCircle, CalendarPlus } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { buildWhatsAppUrl } from '../lib/validation';

export function MobileActionBar({ onBook }: { onBook: () => void }) {
  const { lang, settings } = useApp();
  const waHref = buildWhatsAppUrl(
    settings.whatsapp,
    lang === 'bn'
      ? 'আসসালামু আলাইকুম, আমি পিস থেরাপি ল্যাবে পরামর্শ নিতে চাই।'
      : 'Hello Peace Therapy Lab, I would like to inquire about therapy.',
  );

  return (
    <div className="lg:hidden fixed bottom-0 inset-x-0 z-40 h-14 pb-safe bg-white/95 backdrop-blur-md border-t border-[#DCE7F2] px-3 flex items-center gap-2">
      <a
        href={`tel:${settings.phone.replace(/\s+/g, '')}`}
        className="flex-1 h-10 inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#DCE7F2] text-xs font-medium text-[#12366A] whitespace-nowrap"
      >
        <Phone className="w-3.5 h-3.5 text-[#2563EB]" />
        {lang === 'bn' ? 'কল করুন' : 'Call'}
      </a>
      <a
        href={waHref}
        target="_blank"
        rel="noopener noreferrer"
        className="flex-1 h-10 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#F0FDF4] border border-[#BBF7D0] text-xs font-medium text-[#15803D] whitespace-nowrap"
      >
        <MessageCircle className="w-3.5 h-3.5" />
        WhatsApp
      </a>
      <button
        type="button"
        onClick={onBook}
        className="flex-[1.3] h-10 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#2563EB] text-white text-xs font-medium cursor-pointer whitespace-nowrap"
      >
        <CalendarPlus className="w-3.5 h-3.5" />
        {lang === 'bn' ? 'বুক করুন' : 'Book'}
      </button>
    </div>
  );
}
