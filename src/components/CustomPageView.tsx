import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Edit3, Globe, MessageCircle, Phone } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { buildWhatsAppUrl, isSafeHref } from '../lib/validation';
import {
  applyPageSeoMeta,
  extractPageAssetId,
  parsePageBlocks,
  parsePageSeo,
  restoreDefaultSeoMeta,
} from '../lib/pageBlocks';
import { PageBlockListRenderer } from './PageBlockRenderer';
import { SafeImage } from './sections/CoreSections';
import type { CustomPage } from '../types';

export function CustomPageView({
  slug,
  onEditPage,
}: {
  slug: string;
  onEditPage: (page: CustomPage) => void;
}) {
  const { lang, setLang, customPages, isAdmin, settings, goHome, navigateTo, loadPageBlockAssets } = useApp();
  const [pageAssets, setPageAssets] = useState<Record<string, string>>({});

  const page = customPages.find((p) => p.slug === slug && (p.published || isAdmin));
  const modularBlocks = useMemo(() => parsePageBlocks(page?.blocksJson), [page?.blocksJson]);

  useEffect(() => {
    if (!page || modularBlocks.length === 0) return;
    const ids: string[] = [];
    modularBlocks.forEach((b) => {
      const aid = extractPageAssetId(b.image?.source);
      if (aid && !pageAssets[aid]) ids.push(aid);
    });
    if (ids.length === 0) return;
    let active = true;
    void loadPageBlockAssets(page.id, ids).then((resolved) => {
      if (active && Object.keys(resolved).length > 0) {
        setPageAssets((prev) => ({ ...prev, ...resolved }));
      }
    });
    return () => {
      active = false;
    };
  }, [page, modularBlocks, loadPageBlockAssets, pageAssets]);

  useEffect(() => {
    if (!page) return;
    const seo = parsePageSeo(page.seoJson);
    const metaTitle =
      lang === 'bn'
        ? seo.metaTitleBn || page.titleBn || page.titleEn
        : seo.metaTitleEn || page.titleEn || page.titleBn;
    const metaDesc =
      lang === 'bn'
        ? seo.metaDescBn || page.subtitleBn || page.subtitleEn || (page.bodyBn || '').slice(0, 160)
        : seo.metaDescEn || page.subtitleEn || page.subtitleBn || (page.bodyEn || '').slice(0, 160);
    applyPageSeoMeta({
      title: metaTitle,
      description: metaDesc,
      ogImageUrl: seo.ogImageUrl || page.imageUrl,
      noIndex: seo.noIndex,
    });
    return () => {
      restoreDefaultSeoMeta();
    };
  }, [page, lang]);

  const waHref = buildWhatsAppUrl(
    settings.whatsapp,
    lang === 'bn'
      ? `আসসালামু আলাইকুম, আমি "${page?.titleBn || slug}" পেইজ থেকে পরামর্শ নিতে চাই।`
      : `Hello Peace Therapy Lab, I am reaching out from the "${page?.titleEn || slug}" page.`,
  );

  if (!page) {
    return (
      <section className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-24 text-center">
        <div className="bg-white border border-[#DCE7F2] rounded-3xl p-10">
          <h1 className="text-2xl sm:text-3xl font-bold text-[#12366A] mb-3">
            {lang === 'bn' ? 'পেইজটি পাওয়া যায়নি' : 'Page Not Found'}
          </h1>
          <p className="text-sm sm:text-base text-[#5F738D] leading-relaxed mb-8">
            {lang === 'bn'
              ? 'আপনি যে পেইজটি খুঁজছেন সেটি এখনো প্রকাশ করা হয়নি অথবা সরানো হয়েছে।'
              : 'The page you are looking for is not published yet or has been moved.'}
          </p>
          <button
            type="button"
            onClick={goHome}
            className="inline-flex items-center justify-center gap-2 px-6 py-3 min-h-[48px] rounded-xl bg-[#2563EB] text-white text-sm font-medium hover:bg-[#1D4ED8] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            {lang === 'bn' ? 'হোম পেইজে ফিরে যান' : 'Back to Home'}
          </button>
        </div>
      </section>
    );
  }

  const title = lang === 'bn' ? page.titleBn || page.titleEn : page.titleEn || page.titleBn;
  const subtitle = lang === 'bn' ? page.subtitleBn || page.subtitleEn : page.subtitleEn || page.subtitleBn;
  const body = lang === 'bn' ? page.bodyBn || page.bodyEn : page.bodyEn || page.bodyBn;
  const ctaLabel = lang === 'bn' ? page.ctaLabelBn || page.ctaLabelEn : page.ctaLabelEn || page.ctaLabelBn;
  const ctaTarget = (page.ctaTarget || '').trim();
  const isExternalCta = ctaTarget && !ctaTarget.startsWith('#') && isSafeHref(ctaTarget);

  const handleCta = () => {
    if (!ctaTarget) {
      navigateTo('section', 'booking');
      return;
    }
    if (ctaTarget.startsWith('#/page/')) {
      navigateTo('page', ctaTarget);
      return;
    }
    if (ctaTarget.startsWith('#')) {
      navigateTo('section', ctaTarget.slice(1));
    }
  };

  return (
    <article className="py-10 sm:py-16">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        {/* Top utility strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-5 border-b border-[#DCE7F2]">
          <button
            type="button"
            onClick={goHome}
            className="inline-flex items-center gap-2 text-sm font-medium text-[#2563EB] hover:text-[#1D4ED8] min-h-[40px] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            {lang === 'bn' ? 'হোম পেইজে ফিরুন' : 'Back to Home'}
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setLang(lang === 'bn' ? 'en' : 'bn')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] rounded-lg border border-[#DCE7F2] bg-white text-xs font-medium text-[#12366A] hover:bg-[#EEF5FB] cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5 text-[#2563EB]" />
              {lang === 'bn' ? 'English' : 'বাংলা'}
            </button>

            {isAdmin && (
              <button
                type="button"
                onClick={() => onEditPage(page)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 min-h-[38px] rounded-lg bg-[#12366A] text-white text-xs font-medium hover:bg-[#1B4A8E] cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" />
                {lang === 'bn' ? 'পেইজ এডিট' : 'Edit Page'}
              </button>
            )}
          </div>
        </div>

        {/* Draft notice for admins only */}
        {!page.published && isAdmin && (
          <div className="p-4 rounded-2xl bg-[#FFF7ED] border border-[#FED7AA] text-sm text-[#9A3412]">
            {lang === 'bn'
              ? 'এই পেইজটি বর্তমানে ড্রাফট অবস্থায় আছে। শুধু অ্যাডমিন দেখতে পাচ্ছেন।'
              : 'This page is currently a draft and is visible only to admins.'}
          </div>
        )}

        {/* Header hero block */}
        <div className="space-y-4">
          <h1 className="text-[clamp(1.9rem,4vw,3rem)] font-bold leading-[1.2] text-[#12366A] text-balance">
            {title}
          </h1>
          {subtitle && (
            <p className="text-base sm:text-lg text-[#334863] leading-[1.7] max-w-3xl">
              {subtitle}
            </p>
          )}
        </div>

        {/* Modular Blocks (when configured in Page Builder) */}
        {modularBlocks.length > 0 ? (
          <PageBlockListRenderer
            blocks={modularBlocks}
            lang={lang}
            pageAssets={pageAssets}
            onNavigate={navigateTo}
          />
        ) : (
          <>
            {/* Cover image (legacy fallback) */}
            {page.imageUrl && (
              <div className="rounded-3xl overflow-hidden bg-white border border-[#DCE7F2] p-2">
                <div className="aspect-[16/9] w-full rounded-[18px] overflow-hidden bg-[#EEF5FB]">
                  <SafeImage
                    src={page.imageUrl}
                    alt={title}
                    fallbackTitle={title}
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
            )}

            {/* Main narrative body (legacy fallback) */}
            {body && (
              <div className="bg-white border border-[#DCE7F2] rounded-3xl p-6 sm:p-10">
                <div className="text-sm sm:text-base text-[#334863] leading-[1.85] whitespace-pre-line max-w-3xl">
                  {body}
                </div>
              </div>
            )}

            {/* Structured cards/blocks (legacy fallback) */}
            {page.items.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                {page.items.map((item) => {
                  const itemTitle = lang === 'bn' ? item.titleBn || item.titleEn : item.titleEn || item.titleBn;
                  const itemDesc = lang === 'bn' ? item.descBn || item.descEn : item.descEn || item.descBn;
                  return (
                    <div
                      key={item.id}
                      className="bg-white border border-[#DCE7F2] rounded-2xl overflow-hidden flex flex-col"
                    >
                      {item.imageUrl && (
                        <div className="aspect-[16/10] w-full bg-[#EEF5FB] overflow-hidden">
                          <SafeImage
                            src={item.imageUrl}
                            alt={itemTitle}
                            fallbackTitle={itemTitle}
                            className="w-full h-full object-cover"
                          />
                        </div>
                      )}
                      <div className="p-6 flex-1 flex flex-col">
                        <h2 className="text-lg font-semibold text-[#12366A] mb-2">
                          {itemTitle}
                        </h2>
                        {itemDesc && (
                          <p className="text-sm text-[#5F738D] leading-[1.7] whitespace-pre-line">
                            {itemDesc}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}

        {/* Quiet CTA & Contact card */}
        <div className="bg-[#EEF5FB] border border-[#DCE7F2] rounded-3xl p-6 sm:p-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-1.5">
            <h2 className="text-xl font-bold text-[#12366A]">
              {lang === 'bn' ? 'আরও জানতে চান বা সময় নিতে চান?' : 'Have Questions or Ready to Begin?'}
            </h2>
            <p className="text-sm text-[#5F738D]">
              {lang === 'bn'
                ? 'আমাদের সাথে সরাসরি কথা বলুন অথবা অনলাইনে অ্যাপয়েন্টমেন্ট অনুরোধ পাঠান।'
                : 'Speak directly with our team or submit a calm online booking request.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {isExternalCta ? (
              <a
                href={ctaTarget}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[46px] rounded-xl bg-[#2563EB] text-white text-sm font-medium hover:bg-[#1D4ED8] transition-colors whitespace-nowrap"
              >
                {ctaLabel || (lang === 'bn' ? 'বিস্তারিত দেখুন' : 'Learn More')}
                <ArrowRight className="w-4 h-4" />
              </a>
            ) : (
              <button
                type="button"
                onClick={handleCta}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[46px] rounded-xl bg-[#2563EB] text-white text-sm font-medium hover:bg-[#1D4ED8] transition-colors cursor-pointer whitespace-nowrap"
              >
                {ctaLabel || (lang === 'bn' ? 'অ্যাপয়েন্টমেন্ট নিন' : 'Book Appointment')}
                <ArrowRight className="w-4 h-4" />
              </button>
            )}

            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 px-4 py-3 min-h-[46px] rounded-xl bg-white border border-[#DCE7F2] text-[#15803D] text-sm font-medium hover:bg-[#F0FDF4] transition-colors whitespace-nowrap"
            >
              <MessageCircle className="w-4 h-4" />
              WhatsApp
            </a>

            <a
              href={`tel:${settings.phone.replace(/\s+/g, '')}`}
              className="inline-flex items-center justify-center gap-2 px-4 py-3 min-h-[46px] rounded-xl bg-white border border-[#DCE7F2] text-[#12366A] text-sm font-medium hover:bg-white/80 transition-colors tabular-nums whitespace-nowrap"
            >
              <Phone className="w-4 h-4 text-[#2563EB]" />
              {lang === 'bn' ? 'কল করুন' : 'Call'}
            </a>
          </div>
        </div>
      </div>
    </article>
  );
}
