import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  Info,
  Heart,
  AlertCircle,
  Sparkles,
  Search,
  Star,
  Play,
} from 'lucide-react';
import {
  extractPageAssetId,
  resolveBlockFontFamily,
  sanitizeBlockImageSource,
  sanitizeCssColor,
  sanitizeSafeLink,
} from '../lib/pageBlocks';
import type {
  BlockShadow,
  BlockWidth,
  ImageConfig,
  Language,
  NavLinkType,
  PageBlock,
  RichInlineSpan,
  RichParagraphNode,
  TableConfig,
  VideoGalleryConfig,
} from '../types';

function widthClass(w: BlockWidth): string {
  switch (w) {
    case 'narrow':
      return 'max-w-[680px]';
    case 'medium':
      return 'max-w-[920px]';
    case 'wide':
      return 'max-w-6xl';
    case 'full':
      return 'max-w-none';
  }
}

function shadowStyle(s: BlockShadow): string | undefined {
  if (s === 'soft') return '0 6px 24px -8px rgba(18, 54, 106, 0.08)';
  if (s === 'medium') return '0 16px 40px -12px rgba(18, 54, 106, 0.14)';
  return undefined;
}

function renderInlineSpans(spans: RichInlineSpan[], keyPrefix: string) {
  return (spans || []).map((span, idx) => {
    const key = `${keyPrefix}-${idx}`;
    if (span.text === '\n') {
      return <br key={key} />;
    }
    const parts = (span.text || '').split('\n');
    const content = parts.map((p, pIdx) => (
      <React.Fragment key={`${key}-p${pIdx}`}>
        {pIdx > 0 && <br />}
        {p}
      </React.Fragment>
    ));

    const style: React.CSSProperties = {};
    const col = sanitizeCssColor(span.color);
    const hi = sanitizeCssColor(span.highlight);
    if (col) style.color = col;
    if (hi) {
      style.backgroundColor = hi;
      style.borderRadius = '4px';
      style.padding = '0 3px';
    }

    let node: React.ReactNode = content;
    if (span.bold) node = <strong>{node}</strong>;
    if (span.italic) node = <em>{node}</em>;
    if (span.underline) node = <u>{node}</u>;
    if (span.strike) node = <s>{node}</s>;
    if (Object.keys(style).length > 0) {
      node = <span style={style}>{node}</span>;
    }

    const safeHref = sanitizeSafeLink(span.href);
    if (safeHref) {
      const isExternal = /^https?:/i.test(safeHref);
      return (
        <a
          key={key}
          href={safeHref}
          target={isExternal ? '_blank' : undefined}
          rel={isExternal ? 'noopener noreferrer' : undefined}
          className="text-[#2563EB] underline decoration-[#93C5FD] underline-offset-4 hover:text-[#1D4ED8]"
        >
          {node}
        </a>
      );
    }
    return <React.Fragment key={key}>{node}</React.Fragment>;
  });
}

function RichNodesView({
  nodes,
  block,
}: {
  nodes: RichParagraphNode[];
  block: PageBlock;
}) {
  const typo = block.typography;
  const fontFamily = resolveBlockFontFamily(typo?.fontKey);
  const containerStyle: React.CSSProperties = {
    fontFamily,
    fontSize: typo?.fontSizePx ? `${typo.fontSizePx}px` : undefined,
    fontWeight: typo?.fontWeight || undefined,
    lineHeight: typo?.lineHeight || undefined,
    letterSpacing:
      typo?.letterSpacingEm !== undefined ? `${typo.letterSpacingEm}em` : undefined,
    textAlign: typo?.textAlign || undefined,
    color: sanitizeCssColor(typo?.textColor) || undefined,
  };

  return (
    <div style={containerStyle} className="space-y-3.5">
      {nodes.map((node, idx) => {
        const key = `${block.id}-n-${idx}`;
        if (node.kind === 'h2') {
          return (
            <h2
              key={key}
              style={{
                fontSize: typo?.fontSizePx
                  ? `${Math.max(22, Math.round(typo.fontSizePx * 1.65))}px`
                  : undefined,
                lineHeight: 1.25,
                color: sanitizeCssColor(typo?.textColor) || '#12366A',
              }}
              className="font-bold text-balance"
            >
              {renderInlineSpans(node.spans, key)}
            </h2>
          );
        }
        if (node.kind === 'h3') {
          return (
            <h3
              key={key}
              style={{
                fontSize: typo?.fontSizePx
                  ? `${Math.max(18, Math.round(typo.fontSizePx * 1.3))}px`
                  : undefined,
                lineHeight: 1.35,
                color: sanitizeCssColor(typo?.textColor) || '#12366A',
              }}
              className="font-semibold text-balance"
            >
              {renderInlineSpans(node.spans, key)}
            </h3>
          );
        }
        if (node.kind === 'quote') {
          return (
            <blockquote
              key={key}
              className="pl-5 py-2 italic border-l-2 border-[#60A5FA] bg-[#F8FBFE] rounded-r-xl text-[#1E3A5F]"
            >
              {renderInlineSpans(node.spans, key)}
            </blockquote>
          );
        }
        if (node.kind === 'ul') {
          return (
            <ul key={key} className="list-disc pl-6 space-y-1.5">
              {(node.items || []).map((li, liIdx) => (
                <li key={`${key}-li-${liIdx}`}>
                  {renderInlineSpans(li, `${key}-li-${liIdx}`)}
                </li>
              ))}
            </ul>
          );
        }
        if (node.kind === 'ol') {
          return (
            <ol key={key} className="list-decimal pl-6 space-y-1.5">
              {(node.items || []).map((li, liIdx) => (
                <li key={`${key}-li-${liIdx}`}>
                  {renderInlineSpans(li, `${key}-li-${liIdx}`)}
                </li>
              ))}
            </ol>
          );
        }
        return (
          <p key={key} className="leading-[inherit]">
            {renderInlineSpans(node.spans, key)}
          </p>
        );
      })}
    </div>
  );
}

function BlockImageView({
  image,
  lang,
  pageAssets,
}: {
  image: ImageConfig;
  lang: Language;
  pageAssets: Record<string, string>;
}) {
  const safeSrc = sanitizeBlockImageSource(image.source);
  const assetId = extractPageAssetId(safeSrc);
  const resolvedSrc = assetId ? pageAssets[assetId] || '' : safeSrc;
  const caption = lang === 'bn' ? image.captionBn || image.captionEn : image.captionEn || image.captionBn;

  const alignClass =
    image.align === 'left'
      ? 'mr-auto'
      : image.align === 'right'
        ? 'ml-auto'
        : 'mx-auto';

  const frameStyle: React.CSSProperties = {
    width: `${Math.max(25, Math.min(100, image.widthPercent || 100))}%`,
    borderRadius: `${image.borderRadius ?? 18}px`,
    boxShadow: shadowStyle(image.shadow || 'none'),
  };

  if (image.aspectRatio === 'fixed') {
    frameStyle.height = `${Math.max(160, Math.min(720, image.fixedHeightPx || 360))}px`;
  } else if (image.aspectRatio !== 'auto') {
    frameStyle.aspectRatio = image.aspectRatio;
  }

  const filterCss = `brightness(${image.brightness ?? 100}%) contrast(${image.contrast ?? 100}%) saturate(${image.saturation ?? 100}%)`;
  const objPos =
    image.objectPosition === 'top'
      ? 'center top'
      : image.objectPosition === 'bottom'
        ? 'center bottom'
        : 'center center';

  return (
    <figure className={`space-y-2.5 ${alignClass}`} style={{ width: `${Math.max(25, Math.min(100, image.widthPercent || 100))}%` }}>
      <div
        className="w-full overflow-hidden bg-[#EEF5FB] flex items-center justify-center"
        style={{
          ...frameStyle,
          width: '100%',
        }}
      >
        {resolvedSrc ? (
          <img
            src={resolvedSrc}
            alt={image.alt || caption || 'Peace Therapy Lab'}
            className="w-full h-full"
            style={{
              objectFit: image.objectFit || 'cover',
              objectPosition: objPos,
              filter: filterCss,
            }}
            loading="lazy"
          />
        ) : (
          <div className="py-16 px-6 text-center text-xs text-[#5F738D]">
            {lang === 'bn' ? 'এখনো কোনো ছবি যোগ করা হয়নি' : 'No image selected yet'}
          </div>
        )}
      </div>
      {caption && (
        <figcaption className="text-xs text-[#5F738D] text-center leading-relaxed px-2">
          {caption}
        </figcaption>
      )}
    </figure>
  );
}

const HEADER_TONE_CLASSES: Record<TableConfig['headerTone'], string> = {
  navy: 'bg-[#12366A] text-white',
  blue: 'bg-[#2563EB] text-white',
  sky: 'bg-[#E6F1FC] text-[#12366A] border-b border-[#BFDBFE]',
  green: 'bg-[#15803D] text-white',
  orange: 'bg-[#EA580C] text-white',
};

function PremiumTableView({
  table,
  lang,
}: {
  table: TableConfig;
  lang: Language;
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const title = lang === 'bn' ? table.titleBn || table.titleEn : table.titleEn || table.titleBn;
  const subtitle = lang === 'bn' ? table.subtitleBn || table.subtitleEn : table.subtitleEn || table.subtitleBn;

  const densityPad =
    table.density === 'compact'
      ? 'px-3.5 py-2.5 text-xs'
      : table.density === 'spacious'
        ? 'px-5 py-4 text-sm sm:text-[15px]'
        : 'px-4 py-3.5 text-sm';

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return table.rows;
    return table.rows.filter((row) => {
      const cells = lang === 'bn' ? row.cellsBn : row.cellsEn;
      const altCells = lang === 'bn' ? row.cellsEn : row.cellsBn;
      return [...cells, ...altCells].some((c) => (c || '').toLowerCase().includes(q));
    });
  }, [table.rows, searchQuery, lang]);

  const alignClass = (a: 'left' | 'center' | 'right') =>
    a === 'center' ? 'text-center' : a === 'right' ? 'text-right' : 'text-left';

  const wrapperClass =
    table.styleVariant === 'elevated'
      ? 'rounded-2xl border border-[#DCE7F2] shadow-md overflow-hidden bg-white'
      : table.styleVariant === 'bordered'
        ? 'rounded-2xl border border-[#CBD5E1] overflow-hidden bg-white'
        : 'rounded-2xl border border-[#DCE7F2] overflow-hidden bg-white';

  return (
    <div className="space-y-4">
      {(title || subtitle || table.searchable) && (
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="space-y-1">
            {title && (
              <h3 className="text-lg sm:text-xl font-bold text-[#12366A]">
                {title}
              </h3>
            )}
            {subtitle && (
              <p className="text-xs sm:text-sm text-[#5F738D]">{subtitle}</p>
            )}
          </div>
          {table.searchable && (
            <div className="relative w-full sm:w-64 shrink-0">
              <Search className="w-4 h-4 text-[#5F738D] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={lang === 'bn' ? 'টেবিলে খুঁজুন...' : 'Search table...'}
                className="w-full min-h-[42px] pl-9 pr-3 rounded-xl border border-[#DCE7F2] bg-[#F8FBFE] text-sm text-[#12366A] outline-none focus:border-[#2563EB]"
              />
            </div>
          )}
        </div>
      )}

      <div className={wrapperClass}>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse min-w-[480px]">
            <thead>
              <tr className={HEADER_TONE_CLASSES[table.headerTone] || HEADER_TONE_CLASSES.navy}>
                {table.columns.map((col, cIdx) => (
                  <th
                    key={col.id}
                    className={`${densityPad} font-semibold whitespace-nowrap ${alignClass(col.align)} ${
                      table.styleVariant === 'bordered' && cIdx > 0 ? 'border-l border-white/15' : ''
                    } ${
                      table.stickyFirstCol && cIdx === 0
                        ? `sticky left-0 z-10 ${HEADER_TONE_CLASSES[table.headerTone] || HEADER_TONE_CLASSES.navy}`
                        : ''
                    }`}
                  >
                    {lang === 'bn' ? col.labelBn || col.labelEn : col.labelEn || col.labelBn}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filteredRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={Math.max(1, table.columns.length)}
                    className="px-4 py-8 text-center text-sm text-[#5F738D]"
                  >
                    {lang === 'bn' ? 'কোনো তথ্য পাওয়া যায়নি।' : 'No matching rows found.'}
                  </td>
                </tr>
              ) : (
                filteredRows.map((row, rIdx) => {
                  const rowBg = row.highlight
                    ? 'bg-[#EFF6FF]'
                    : table.styleVariant === 'striped' && rIdx % 2 === 1
                      ? 'bg-[#F8FBFE]'
                      : 'bg-white';
                  return (
                    <tr
                      key={row.id}
                      className={`${rowBg} ${
                        rIdx > 0 ? 'border-t border-[#E6EEF7]' : ''
                      } hover:bg-[#F0F7FD]/70 transition-colors`}
                    >
                      {table.columns.map((col, cIdx) => {
                        const cellText =
                          lang === 'bn'
                            ? row.cellsBn[cIdx] || row.cellsEn[cIdx] || ''
                            : row.cellsEn[cIdx] || row.cellsBn[cIdx] || '';
                        return (
                          <td
                            key={`${row.id}-${col.id}`}
                            className={`${densityPad} text-[#12366A] tabular-nums ${alignClass(col.align)} ${
                              table.styleVariant === 'bordered' && cIdx > 0 ? 'border-l border-[#E6EEF7]' : ''
                            } ${
                              cIdx === 0 ? 'font-medium' : 'text-[#334863]'
                            } ${
                              table.stickyFirstCol && cIdx === 0 ? `sticky left-0 ${rowBg}` : ''
                            }`}
                          >
                            <span className="inline-flex items-center gap-1.5">
                              {cIdx === 0 && row.highlight && (
                                <Star className="w-3.5 h-3.5 text-[#2563EB] shrink-0 fill-[#2563EB]/20" />
                              )}
                              <span>{cellText}</span>
                            </span>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function FaqBlockView({
  block,
  lang,
}: {
  block: PageBlock;
  lang: Language;
}) {
  const [openId, setOpenId] = useState<string | null>(block.faqs?.[0]?.id || null);
  const title = lang === 'bn' ? block.faqTitleBn || block.faqTitleEn : block.faqTitleEn || block.faqTitleBn;

  return (
    <div className="space-y-4">
      {title && (
        <h3 className="text-xl font-bold text-[#12366A]">{title}</h3>
      )}
      <div className="divide-y divide-[#DCE7F2] rounded-2xl border border-[#DCE7F2] bg-white overflow-hidden">
        {(block.faqs || []).map((faq) => {
          const isOpen = openId === faq.id;
          const q = lang === 'bn' ? faq.qBn || faq.qEn : faq.qEn || faq.qBn;
          const a = lang === 'bn' ? faq.aBn || faq.aEn : faq.aEn || faq.aBn;
          return (
            <div key={faq.id}>
              <button
                type="button"
                onClick={() => setOpenId(isOpen ? null : faq.id)}
                className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left hover:bg-[#F8FBFE] transition-colors cursor-pointer"
              >
                <span className="text-sm sm:text-base font-semibold text-[#12366A]">{q}</span>
                <ChevronDown
                  className={`w-4 h-4 text-[#2563EB] shrink-0 transition-transform ${
                    isOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>
              {isOpen && (
                <div className="px-5 pb-4 text-sm text-[#334863] leading-[1.8] whitespace-pre-line">
                  {a}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

const SAFE_YT_ID_RE = /^[a-zA-Z0-9_\-]{11}$/;

function VideoGalleryView({
  gallery,
  lang,
}: {
  gallery: VideoGalleryConfig;
  lang: Language;
}) {
  const [activeIds, setActiveIds] = useState<Set<string>>(new Set());
  const title = lang === 'bn' ? gallery.titleBn || gallery.titleEn : gallery.titleEn || gallery.titleBn;
  const subtitle = lang === 'bn' ? gallery.subtitleBn || gallery.subtitleEn : gallery.subtitleEn || gallery.subtitleBn;
  const gridCls =
    gallery.columns === 1
      ? 'grid-cols-1'
      : gallery.columns === 3
        ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
        : 'grid-cols-1 sm:grid-cols-2';

  const validItems = (gallery.items || []).filter((item) => SAFE_YT_ID_RE.test(item.youtubeVideoId));

  return (
    <div className="space-y-5">
      {(title || subtitle) && (
        <div className="space-y-1">
          {title && <h3 className="text-xl font-bold text-[#12366A]">{title}</h3>}
          {subtitle && <p className="text-sm text-[#5F738D]">{subtitle}</p>}
        </div>
      )}

      {validItems.length === 0 ? (
        <div className="p-8 rounded-2xl border border-dashed border-[#CBD5E1] text-center text-xs text-[#5F738D]">
          {lang === 'bn' ? 'এখনো কোনো YouTube ভিডিও যোগ করা হয়নি।' : 'No videos added yet.'}
        </div>
      ) : (
        <div className={`grid gap-5 ${gridCls}`}>
          {validItems.map((item) => {
            const playing = activeIds.has(item.id);
            const itemTitle = lang === 'bn' ? item.titleBn || item.titleEn : item.titleEn || item.titleBn;
            const itemDesc = lang === 'bn' ? item.descBn || item.descEn : item.descEn || item.descBn;
            return (
              <div
                key={item.id}
                className="rounded-2xl border border-[#DCE7F2] bg-white overflow-hidden flex flex-col"
              >
                <div className="relative aspect-video w-full bg-[#0F172A] overflow-hidden">
                  {playing ? (
                    <iframe
                      src={`https://www.youtube-nocookie.com/embed/${item.youtubeVideoId}?autoplay=1&rel=0&modestbranding=1`}
                      title={itemTitle || 'YouTube Video'}
                      className="w-full h-full border-0"
                      allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                      referrerPolicy="strict-origin-when-cross-origin"
                      sandbox="allow-scripts allow-same-origin allow-presentation"
                    />
                  ) : (
                    <button
                      type="button"
                      onClick={() => setActiveIds((prev) => new Set(prev).add(item.id))}
                      aria-label={`Play ${itemTitle || 'video'}`}
                      className="group relative w-full h-full cursor-pointer"
                    >
                      <img
                        src={`https://i.ytimg.com/vi/${item.youtubeVideoId}/hqdefault.jpg`}
                        alt={itemTitle || 'Video thumbnail'}
                        className="w-full h-full object-cover opacity-90 group-hover:opacity-100 group-hover:scale-[1.02] transition-all"
                        loading="lazy"
                      />
                      <span className="absolute inset-0 bg-[#0B2347]/25 group-hover:bg-[#0B2347]/15 transition-colors flex items-center justify-center">
                        <span className="w-14 h-14 rounded-full bg-white/95 text-[#2563EB] shadow-lg flex items-center justify-center group-hover:scale-105 transition-transform">
                          <Play className="w-6 h-6 fill-current ml-0.5" />
                        </span>
                      </span>
                    </button>
                  )}
                </div>
                {(itemTitle || itemDesc) && (
                  <div className="p-4 space-y-1">
                    {itemTitle && (
                      <h4 className="text-sm font-bold text-[#12366A]">{itemTitle}</h4>
                    )}
                    {itemDesc && (
                      <p className="text-xs text-[#5F738D] leading-relaxed">{itemDesc}</p>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function PageBlockListRenderer({
  blocks,
  lang,
  pageAssets,
  onNavigate,
}: {
  blocks: PageBlock[];
  lang: Language;
  pageAssets: Record<string, string>;
  onNavigate: (linkType: NavLinkType, target: string) => void;
}) {
  const triggerLink = (rawTarget?: string) => {
    const target = (rawTarget || '').trim();
    if (!target) {
      onNavigate('section', 'booking');
      return;
    }
    if (target.startsWith('#/page/')) {
      onNavigate('page', target);
      return;
    }
    if (target.startsWith('#')) {
      onNavigate('section', target.slice(1));
      return;
    }
    const safe = sanitizeSafeLink(target);
    if (safe) {
      window.location.href = safe;
    }
  };

  return (
    <div className="w-full">
      {blocks
        .filter((b) => b.visible !== false)
        .map((block) => {
          const st = block.style;
          const outerStyle: React.CSSProperties = {
            marginTop: `${st.marginTop ?? 0}px`,
            marginBottom: `${st.marginBottom ?? 24}px`,
          };
          const bg = sanitizeCssColor(st.bgColor, 'transparent');
          const border = sanitizeCssColor(st.borderColor, 'transparent');
          const innerStyle: React.CSSProperties = {
            paddingTop: `${st.paddingTop ?? 24}px`,
            paddingBottom: `${st.paddingBottom ?? 24}px`,
            paddingLeft: `${st.paddingX ?? 24}px`,
            paddingRight: `${st.paddingX ?? 24}px`,
            backgroundColor: bg,
            borderColor: border,
            borderWidth: border && border !== 'transparent' ? '1px' : '0px',
            borderStyle: 'solid',
            borderRadius: `${st.borderRadius ?? 20}px`,
            boxShadow: shadowStyle(st.shadow || 'none'),
          };

          const richNodes =
            lang === 'bn'
              ? block.richBn && block.richBn.length > 0
                ? block.richBn
                : block.richEn || []
              : block.richEn && block.richEn.length > 0
                ? block.richEn
                : block.richBn || [];

          let content: React.ReactNode = null;

          if (block.type === 'rich_text') {
            content = <RichNodesView nodes={richNodes} block={block} />;
          } else if (block.type === 'image' && block.image) {
            content = <BlockImageView image={block.image} lang={lang} pageAssets={pageAssets} />;
          } else if (block.type === 'video_gallery' && block.videoGallery) {
            content = <VideoGalleryView gallery={block.videoGallery} lang={lang} />;
          } else if (block.type === 'table' && block.table) {
            content = <PremiumTableView table={block.table} lang={lang} />;
          } else if (block.type === 'split_media') {
            const ratio = block.splitRatio || '50-50';
            const imgCol =
              ratio === '40-60'
                ? 'md:col-span-5'
                : ratio === '60-40'
                  ? 'md:col-span-7'
                  : 'md:col-span-6';
            const txtCol =
              ratio === '40-60'
                ? 'md:col-span-7'
                : ratio === '60-40'
                  ? 'md:col-span-5'
                  : 'md:col-span-6';
            const ctaLbl =
              lang === 'bn'
                ? block.ctaLabelBn || block.ctaLabelEn
                : block.ctaLabelEn || block.ctaLabelBn;
            const imgFirst = (block.splitLayout || 'image-left') === 'image-left';

            content = (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-6 sm:gap-8 items-center">
                <div className={`${imgCol} ${imgFirst ? '' : 'md:order-2'}`}>
                  {block.image && (
                    <BlockImageView image={block.image} lang={lang} pageAssets={pageAssets} />
                  )}
                </div>
                <div className={`${txtCol} space-y-4 ${imgFirst ? '' : 'md:order-1'}`}>
                  <RichNodesView nodes={richNodes} block={block} />
                  {ctaLbl && (
                    <button
                      type="button"
                      onClick={() => triggerLink(block.ctaTarget)}
                      className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] rounded-xl bg-[#2563EB] text-white text-sm font-medium hover:bg-[#1D4ED8] transition-colors cursor-pointer"
                    >
                      {ctaLbl}
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          } else if (block.type === 'callout') {
            const tone = block.calloutTone || 'info';
            const CalloutIcon =
              tone === 'calm'
                ? Heart
                : tone === 'warm'
                  ? AlertCircle
                  : tone === 'note'
                    ? Sparkles
                    : Info;
            const iconBg =
              tone === 'calm'
                ? 'bg-[#DCFCE7] text-[#15803D]'
                : tone === 'warm'
                  ? 'bg-[#FFEDD5] text-[#C2410C]'
                  : tone === 'note'
                    ? 'bg-[#EDE9FE] text-[#6D28D9]'
                    : tone === 'neutral'
                      ? 'bg-[#E2E8F0] text-[#334155]'
                      : 'bg-[#DBEAFE] text-[#1D4ED8]';
            const title =
              lang === 'bn'
                ? block.calloutTitleBn || block.calloutTitleEn
                : block.calloutTitleEn || block.calloutTitleBn;

            content = (
              <div className="flex items-start gap-4">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${iconBg}`}>
                  <CalloutIcon className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1 space-y-1.5">
                  {title && (
                    <h3 className="text-base font-bold text-[#12366A]">{title}</h3>
                  )}
                  <RichNodesView nodes={richNodes} block={block} />
                </div>
              </div>
            );
          } else if (block.type === 'faq') {
            content = <FaqBlockView block={block} lang={lang} />;
          } else if (block.type === 'cta') {
            const align =
              block.ctaAlign === 'left'
                ? 'text-left items-start'
                : block.ctaAlign === 'right'
                  ? 'text-right items-end'
                  : 'text-center items-center';
            const btnStyle =
              block.ctaVariant === 'outline'
                ? 'border border-[#2563EB] text-[#2563EB] bg-white hover:bg-[#EFF6FF]'
                : block.ctaVariant === 'soft'
                  ? 'bg-[#DBEAFE] text-[#1D4ED8] hover:bg-[#BFDBFE]'
                  : 'bg-[#2563EB] text-white hover:bg-[#1D4ED8]';
            const t = lang === 'bn' ? block.ctaTitleBn || block.ctaTitleEn : block.ctaTitleEn || block.ctaTitleBn;
            const sub =
              lang === 'bn'
                ? block.ctaSubtitleBn || block.ctaSubtitleEn
                : block.ctaSubtitleEn || block.ctaSubtitleBn;
            const lbl =
              lang === 'bn' ? block.ctaLabelBn || block.ctaLabelEn : block.ctaLabelEn || block.ctaLabelBn;

            content = (
              <div className={`flex flex-col gap-3 ${align}`}>
                {t && (
                  <h3 className="text-xl sm:text-2xl font-bold text-[#12366A] text-balance max-w-2xl">
                    {t}
                  </h3>
                )}
                {sub && (
                  <p className="text-sm sm:text-base text-[#5F738D] max-w-xl leading-relaxed">
                    {sub}
                  </p>
                )}
                {lbl && (
                  <button
                    type="button"
                    onClick={() => triggerLink(block.ctaTarget)}
                    className={`mt-1 inline-flex items-center gap-2 px-6 py-3 min-h-[46px] rounded-xl text-sm font-medium transition-colors cursor-pointer ${btnStyle}`}
                  >
                    {lbl}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                )}
              </div>
            );
          } else if (block.type === 'divider') {
            const h = Math.max(12, Math.min(120, block.dividerHeightPx ?? 36));
            const lineStyle = block.dividerLineStyle || 'gradient';
            const color = sanitizeCssColor(block.dividerColor, '#CBD5E1');
            return (
              <div
                key={block.id}
                style={{ height: `${h}px`, ...outerStyle }}
                className={`mx-auto w-full ${widthClass(st.maxWidth)} flex items-center`}
              >
                {lineStyle === 'solid' && (
                  <div className="w-full h-px" style={{ backgroundColor: color }} />
                )}
                {lineStyle === 'dashed' && (
                  <div className="w-full border-t border-dashed" style={{ borderColor: color }} />
                )}
                {lineStyle === 'gradient' && (
                  <div
                    className="w-full h-px"
                    style={{
                      background: `linear-gradient(90deg, transparent, ${color}, transparent)`,
                    }}
                  />
                )}
              </div>
            );
          }

          return (
            <div key={block.id} style={outerStyle} className={`mx-auto w-full ${widthClass(st.maxWidth)}`}>
              <div style={innerStyle}>{content}</div>
            </div>
          );
        })}
    </div>
  );
}
