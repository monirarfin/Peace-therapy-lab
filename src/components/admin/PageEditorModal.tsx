import React, { useEffect, useState } from 'react';
import {
  X,
  Plus,
  Eye,
  Pencil,
  Monitor,
  Tablet,
  Smartphone,
  LayoutTemplate,
  Search,
  History,
  RotateCcw,
  Trash2,
  Globe,
  RefreshCw,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { sanitizeSlug } from '../../lib/validation';
import {
  BLOCK_TYPE_META,
  MAX_PAGE_BLOCKS,
  createPageBlock,
  createStarterTemplateBlocks,
  extractPageAssetId,
  parsePageBlocks,
  parsePageSeo,
  sanitizeBlockImageSource,
  serializePageBlocks,
  serializePageSeo,
} from '../../lib/pageBlocks';
import { PageBlockEditorCard } from './PageBlockEditor';
import { PageBlockListRenderer } from '../PageBlockRenderer';
import type {
  CustomPage,
  PageBlock,
  PageBlockType,
  PageRevisionSnapshot,
  PageSeoConfig,
} from '../../types';

const BLOCK_TYPES_LIST: PageBlockType[] = [
  'rich_text',
  'image',
  'video_gallery',
  'table',
  'split_media',
  'callout',
  'faq',
  'cta',
  'divider',
];

function formatRevisionTime(ts: unknown, lang: 'bn' | 'en'): string {
  try {
    let ms = 0;
    if (ts && typeof ts === 'object') {
      const obj = ts as { toMillis?: () => number; seconds?: number };
      if (typeof obj.toMillis === 'function') ms = obj.toMillis();
      else if (typeof obj.seconds === 'number') ms = obj.seconds * 1000;
    } else if (typeof ts === 'number') {
      ms = ts;
    } else if (typeof ts === 'string') {
      ms = Date.parse(ts);
    }
    if (!ms || Number.isNaN(ms)) return lang === 'bn' ? 'সর্বশেষ সংরক্ষিত' : 'Recently saved';
    return new Date(ms).toLocaleString(lang === 'bn' ? 'bn-BD' : 'en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return lang === 'bn' ? 'সর্বশেষ সংরক্ষিত' : 'Recently saved';
  }
}

export function PageEditorModal({
  initial,
  isNew,
  onClose,
}: {
  initial: CustomPage;
  isNew: boolean;
  onClose: () => void;
}) {
  const {
    lang,
    saveCustomPage,
    loadPageBlockAssets,
    loadPageRevisions,
    deletePageRevision,
    navigateTo,
    notify,
  } = useApp();
  const [draft, setDraft] = useState<CustomPage>(() => ({
    ...initial,
    items: (initial.items || []).map((i) => ({ ...i })),
  }));
  const [blocks, setBlocks] = useState<PageBlock[]>(() => {
    const parsed = parsePageBlocks(initial.blocksJson);
    if (parsed.length > 0) return parsed;
    if (isNew) return createStarterTemplateBlocks('blank');
    return [];
  });
  const [seo, setSeo] = useState<PageSeoConfig>(() => parsePageSeo(initial.seoJson));
  const [pageAssets, setPageAssets] = useState<Record<string, string>>({});
  const [slugTouched, setSlugTouched] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [mode, setMode] = useState<'edit' | 'preview' | 'seo' | 'history'>('edit');
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [showAddPicker, setShowAddPicker] = useState(false);
  const [revisions, setRevisions] = useState<PageRevisionSnapshot[]>([]);
  const [loadingRevs, setLoadingRevs] = useState(false);
  const [deletingRevId, setDeletingRevId] = useState<string | null>(null);
  const [revsLoadedOnce, setRevsLoadedOnce] = useState(false);

  // Load any previously uploaded pageasset:<id> images for this page
  useEffect(() => {
    const ids: string[] = [];
    blocks.forEach((b) => {
      const aid = extractPageAssetId(b.image?.source);
      if (aid && !pageAssets[aid]) ids.push(aid);
    });
    if (ids.length === 0) return;
    let active = true;
    void loadPageBlockAssets(draft.id, ids).then((resolved) => {
      if (active && Object.keys(resolved).length > 0) {
        setPageAssets((prev) => ({ ...prev, ...resolved }));
      }
    });
    return () => {
      active = false;
    };
  }, [blocks, draft.id, loadPageBlockAssets, pageAssets]);

  const fetchRevisions = async () => {
    if (isNew) return;
    setLoadingRevs(true);
    try {
      const list = await loadPageRevisions(draft.id);
      setRevisions(list);
      setRevsLoadedOnce(true);
    } finally {
      setLoadingRevs(false);
    }
  };

  useEffect(() => {
    if (mode === 'history' && !isNew && !revsLoadedOnce && !loadingRevs) {
      void fetchRevisions();
    }
  }, [mode, isNew, revsLoadedOnce, loadingRevs]);

  const updateSeo = <K extends keyof PageSeoConfig>(key: K, value: PageSeoConfig[K]) => {
    setSeo((prev) => ({ ...prev, [key]: value }));
  };

  const handleRestoreRevision = (rev: PageRevisionSnapshot) => {
    const restoredBlocks = parsePageBlocks(rev.blocksJson);
    const restoredSeo = parsePageSeo(rev.seoJson);
    setDraft((prev) => ({
      ...prev,
      titleBn: rev.titleBn || prev.titleBn,
      titleEn: rev.titleEn || prev.titleEn,
      subtitleBn: typeof rev.subtitleBn === 'string' ? rev.subtitleBn : prev.subtitleBn,
      subtitleEn: typeof rev.subtitleEn === 'string' ? rev.subtitleEn : prev.subtitleEn,
    }));
    setBlocks(restoredBlocks);
    setSeo(restoredSeo);
    setMode('edit');
    notify(
      lang === 'bn'
        ? 'পূর্বের ভার্সন রিস্টোর হয়েছে। পরিবর্তন দেখে “পেইজ সেভ করুন” বাটনে ক্লিক করুন।'
        : 'Revision restored into the editor. Review and click “Save Page” to publish.',
      'info',
    );
  };

  const handleDeleteRevision = async (revId: string) => {
    if (isNew) return;
    setDeletingRevId(revId);
    try {
      const ok = await deletePageRevision(draft.id, revId);
      if (ok) setRevisions((prev) => prev.filter((r) => r.id !== revId));
    } finally {
      setDeletingRevId(null);
    }
  };

  const updateField = <K extends keyof CustomPage>(key: K, value: CustomPage[K]) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  const handleTitleEnChange = (val: string) => {
    setDraft((prev) => ({
      ...prev,
      titleEn: val,
      slug: !slugTouched && val.trim() ? sanitizeSlug(val) : prev.slug,
    }));
  };

  const addBlock = (type: PageBlockType) => {
    if (blocks.length >= MAX_PAGE_BLOCKS) return;
    setBlocks((prev) => [...prev, createPageBlock(type)]);
    setShowAddPicker(false);
  };

  const updateBlock = (idx: number, next: PageBlock) => {
    setBlocks((prev) => prev.map((b, i) => (i === idx ? next : b)));
  };

  const moveBlock = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= blocks.length) return;
    setBlocks((prev) => {
      const copy = [...prev];
      const tmp = copy[idx];
      copy[idx] = copy[target];
      copy[target] = tmp;
      return copy;
    });
  };

  const duplicateBlock = (idx: number) => {
    if (blocks.length >= MAX_PAGE_BLOCKS) return;
    const src = blocks[idx];
    const cloned: PageBlock = {
      ...JSON.parse(JSON.stringify(src)),
      id: `blk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    };
    setBlocks((prev) => [...prev.slice(0, idx + 1), cloned, ...prev.slice(idx + 1)]);
  };

  const deleteBlock = (idx: number) => {
    setBlocks((prev) => prev.filter((_, i) => i !== idx));
  };

  const applyTemplate = (tpl: 'blank' | 'service' | 'pricing' | 'guide') => {
    setBlocks(createStarterTemplateBlocks(tpl));
    notify(
      lang === 'bn' ? 'টেমপ্লেট ব্লকগুলো যুক্ত হয়েছে।' : 'Starter template loaded.',
      'info',
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const serialized = serializePageBlocks(blocks);
    if (!serialized.ok) {
      notify(lang === 'bn' ? serialized.errorBn : serialized.errorEn, 'error');
      return;
    }
    const rawOg = seo.ogImageUrl.trim();
    if (rawOg && !sanitizeBlockImageSource(rawOg)) {
      notify(
        lang === 'bn'
          ? 'SEO ছবির লিংকটি অবশ্যই https:// বা / দিয়ে শুরু হতে হবে।'
          : 'OpenGraph image URL must start with https:// or /.',
        'error',
      );
      return;
    }
    const seoJson = serializePageSeo(seo);
    if (seoJson.length > 2000) {
      notify(
        lang === 'bn' ? 'SEO তথ্য নির্ধারিত সীমার চেয়ে বড়।' : 'SEO metadata exceeds maximum length.',
        'error',
      );
      return;
    }
    setSaving(true);
    try {
      const ok = await saveCustomPage(
        {
          ...draft,
          slug: sanitizeSlug(draft.slug || draft.titleEn || draft.id),
          blocksJson: serialized.json,
          seoJson,
        },
        isNew,
      );
      if (ok) onClose();
    } finally {
      setSaving(false);
    }
  };

  const previewWidthClass =
    previewDevice === 'mobile'
      ? 'max-w-[390px]'
      : previewDevice === 'tablet'
        ? 'max-w-[768px]'
        : 'max-w-full';

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-2 sm:p-4 bg-[#0B2347]/55 backdrop-blur-xs">
      <div className="bg-white w-full max-w-5xl max-h-[94vh] rounded-3xl border border-[#DCE7F2] shadow-2xl flex flex-col overflow-hidden">
        {/* Top bar */}
        <div className="px-5 py-3.5 border-b border-[#DCE7F2] flex flex-wrap items-center justify-between gap-3 shrink-0 bg-white">
          <div className="flex items-center gap-3 min-w-0">
            <h2 className="text-base sm:text-lg font-bold text-[#12366A] truncate">
              {isNew
                ? lang === 'bn'
                  ? 'নতুন পেইজ বিল্ডার'
                  : 'New Page Builder'
                : lang === 'bn'
                  ? 'পেইজ ও ব্লক এডিটর'
                  : 'Page & Block Editor'}
            </h2>
            <div className="inline-flex flex-wrap rounded-xl bg-[#EEF5FB] p-0.5 text-xs shrink-0">
              <button
                type="button"
                onClick={() => setMode('edit')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium cursor-pointer ${
                  mode === 'edit' ? 'bg-white text-[#12366A] shadow-xs' : 'text-[#5F738D]'
                }`}
              >
                <Pencil className="w-3.5 h-3.5" />
                {lang === 'bn' ? 'এডিট' : 'Edit'}
              </button>
              <button
                type="button"
                onClick={() => setMode('preview')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium cursor-pointer ${
                  mode === 'preview' ? 'bg-white text-[#12366A] shadow-xs' : 'text-[#5F738D]'
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                {lang === 'bn' ? 'লাইভ প্রিভিউ' : 'Preview'}
              </button>
              <button
                type="button"
                onClick={() => setMode('seo')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium cursor-pointer ${
                  mode === 'seo' ? 'bg-white text-[#12366A] shadow-xs' : 'text-[#5F738D]'
                }`}
              >
                <Search className="w-3.5 h-3.5" />
                SEO
              </button>
              {!isNew && (
                <button
                  type="button"
                  onClick={() => setMode('history')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium cursor-pointer ${
                    mode === 'history' ? 'bg-white text-[#12366A] shadow-xs' : 'text-[#5F738D]'
                  }`}
                >
                  <History className="w-3.5 h-3.5" />
                  {lang === 'bn' ? 'হিস্ট্রি' : 'History'}
                </button>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#5F738D] hover:bg-[#EEF5FB] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 flex flex-col min-h-0">
          {mode === 'preview' ? (
            <div className="flex-1 overflow-y-auto bg-[#F6FAFD] p-4 sm:p-6 space-y-4">
              <div className="flex items-center justify-center gap-2">
                {(
                  [
                    { id: 'desktop', Icon: Monitor, label: 'Desktop' },
                    { id: 'tablet', Icon: Tablet, label: 'Tablet' },
                    { id: 'mobile', Icon: Smartphone, label: 'Mobile' },
                  ] as const
                ).map(({ id, Icon, label }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setPreviewDevice(id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                      previewDevice === id
                        ? 'bg-[#12366A] text-white'
                        : 'bg-white border border-[#DCE7F2] text-[#334863]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {label}
                  </button>
                ))}
              </div>

              <div className={`mx-auto transition-all ${previewWidthClass} bg-[#F6FAFD] rounded-3xl border border-[#DCE7F2] p-5 sm:p-8 shadow-sm`}>
                <div className="space-y-2 mb-6">
                  <h1 className="text-2xl sm:text-4xl font-bold text-[#12366A] leading-[1.2]">
                    {lang === 'bn' ? draft.titleBn || draft.titleEn : draft.titleEn || draft.titleBn}
                  </h1>
                  {(draft.subtitleBn || draft.subtitleEn) && (
                    <p className="text-sm sm:text-base text-[#5F738D] leading-relaxed">
                      {lang === 'bn' ? draft.subtitleBn || draft.subtitleEn : draft.subtitleEn || draft.subtitleBn}
                    </p>
                  )}
                </div>
                <PageBlockListRenderer
                  blocks={blocks}
                  lang={lang}
                  pageAssets={pageAssets}
                  onNavigate={navigateTo}
                />
              </div>
            </div>
          ) : mode === 'seo' ? (
            <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6 bg-[#F6FAFD]">
              <div className="bg-white border border-[#DCE7F2] rounded-2xl p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-[#12366A]">
                      {lang === 'bn' ? 'সার্চ ও সোশ্যাল শেয়ার (SEO) সেটিংস' : 'Search & Social Share (SEO) Settings'}
                    </h3>
                    <p className="text-xs text-[#5F738D] mt-0.5">
                      {lang === 'bn'
                        ? 'Google, Facebook ও WhatsApp-এ এই পেইজ শেয়ার করলে যে শিরোনাম, বিবরণ ও ছবি দেখাবে।'
                        : 'Controls how this page appears in Google search results and Facebook/WhatsApp link previews.'}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-medium text-[#334863]">
                        {lang === 'bn' ? 'SEO শিরোনাম (বাংলা)' : 'Meta Title (BN)'}
                      </label>
                      <span className="text-[11px] text-[#5F738D] tabular-nums">
                        {seo.metaTitleBn.length}/100
                      </span>
                    </div>
                    <input
                      type="text"
                      maxLength={100}
                      value={seo.metaTitleBn}
                      onChange={(e) => updateSeo('metaTitleBn', e.target.value)}
                      placeholder={draft.titleBn || 'পেইজের শিরোনাম ব্যবহার হবে'}
                      className="w-full min-h-[42px] px-3 rounded-xl border border-[#DCE7F2] bg-white text-sm text-[#12366A]"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-medium text-[#334863]">Meta Title (English)</label>
                      <span className="text-[11px] text-[#5F738D] tabular-nums">
                        {seo.metaTitleEn.length}/100
                      </span>
                    </div>
                    <input
                      type="text"
                      maxLength={100}
                      value={seo.metaTitleEn}
                      onChange={(e) => updateSeo('metaTitleEn', e.target.value)}
                      placeholder={draft.titleEn || 'Defaults to page title'}
                      className="w-full min-h-[42px] px-3 rounded-xl border border-[#DCE7F2] bg-white text-sm text-[#12366A]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-medium text-[#334863]">
                        {lang === 'bn' ? 'SEO বিবরণ (বাংলা)' : 'Meta Description (BN)'}
                      </label>
                      <span className="text-[11px] text-[#5F738D] tabular-nums">
                        {seo.metaDescBn.length}/260
                      </span>
                    </div>
                    <textarea
                      rows={3}
                      maxLength={260}
                      value={seo.metaDescBn}
                      onChange={(e) => updateSeo('metaDescBn', e.target.value)}
                      placeholder={draft.subtitleBn || 'সংক্ষিপ্ত বর্ণনা লিখুন (১২০–১৬০ অক্ষর ভালো)...'}
                      className="w-full p-2.5 rounded-xl border border-[#DCE7F2] bg-white text-xs text-[#12366A]"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-medium text-[#334863]">Meta Description (English)</label>
                      <span className="text-[11px] text-[#5F738D] tabular-nums">
                        {seo.metaDescEn.length}/260
                      </span>
                    </div>
                    <textarea
                      rows={3}
                      maxLength={260}
                      value={seo.metaDescEn}
                      onChange={(e) => updateSeo('metaDescEn', e.target.value)}
                      placeholder={draft.subtitleEn || 'Concise summary (120–160 chars ideal)...'}
                      className="w-full p-2.5 rounded-xl border border-[#DCE7F2] bg-white text-xs text-[#12366A]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
                  <div>
                    <label className="block text-xs font-medium text-[#334863] mb-1">
                      {lang === 'bn' ? 'শেয়ার ছবির লিংক (OpenGraph Image URL)' : 'Social Share Image URL (OG Image)'}
                    </label>
                    <input
                      type="text"
                      maxLength={500}
                      value={seo.ogImageUrl}
                      onChange={(e) => updateSeo('ogImageUrl', e.target.value)}
                      placeholder="https://example.com/share-cover.jpg"
                      className="w-full min-h-[42px] px-3 rounded-xl border border-[#DCE7F2] bg-white text-sm text-[#12366A]"
                    />
                    <p className="text-[11px] text-[#5F738D] mt-1">
                      {lang === 'bn'
                        ? 'আদর্শ মাপ: 1200×630 পিক্সেল (নিরাপদ https:// লিংক ব্যবহার করুন)।'
                        : 'Recommended: 1200×630 px using a secure https:// URL.'}
                    </p>
                  </div>

                  <label className="inline-flex items-center gap-2.5 min-h-[42px] px-3.5 rounded-xl bg-[#F8FBFE] border border-[#DCE7F2] text-sm text-[#12366A] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={seo.noIndex}
                      onChange={(e) => updateSeo('noIndex', e.target.checked)}
                      className="w-4 h-4 accent-[#2563EB]"
                    />
                    {lang === 'bn'
                      ? 'সার্চ ইঞ্জিন থেকে লুকিয়ে রাখুন (noindex)'
                      : 'Hide from search engines (noindex)'}
                  </label>
                </div>
              </div>

              {/* Live Search & Social Previews */}
              {(() => {
                const previewTitle =
                  (lang === 'bn'
                    ? seo.metaTitleBn || draft.titleBn || draft.titleEn
                    : seo.metaTitleEn || draft.titleEn || draft.titleBn) ||
                  'Peace Therapy Lab';
                const previewDesc =
                  (lang === 'bn'
                    ? seo.metaDescBn || draft.subtitleBn || draft.subtitleEn
                    : seo.metaDescEn || draft.subtitleEn || draft.subtitleBn) ||
                  (lang === 'bn'
                    ? 'শিশুর স্পিচ, অকুপেশনাল ও বিকাশমূলক সহায়তার নির্ভরযোগ্য ঠিকানা।'
                    : 'Calming speech, occupational, and developmental care for children.');
                const safeOg = sanitizeBlockImageSource(seo.ogImageUrl || draft.imageUrl);
                const canRenderOg = safeOg && (safeOg.startsWith('https://') || safeOg.startsWith('http://') || safeOg.startsWith('/'));

                return (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <div className="bg-white border border-[#DCE7F2] rounded-2xl p-5 space-y-2">
                      <p className="text-[11px] font-semibold text-[#5F738D] flex items-center gap-1.5">
                        <Search className="w-3.5 h-3.5 text-[#2563EB]" />
                        {lang === 'bn' ? 'Google সার্চ প্রিভিউ' : 'Google Search Preview'}
                      </p>
                      <div className="pt-1 space-y-1">
                        <p className="text-xs text-[#15803D] truncate flex items-center gap-1.5">
                          <Globe className="w-3.5 h-3.5 shrink-0" />
                          peacetherapylab.com › #/page/{sanitizeSlug(draft.slug || 'page')}
                        </p>
                        <p className="text-base font-medium text-[#1D4ED8] leading-snug line-clamp-1">
                          {previewTitle} | Peace Therapy Lab
                        </p>
                        <p className="text-xs text-[#475569] leading-relaxed line-clamp-2">
                          {previewDesc}
                        </p>
                        {seo.noIndex && (
                          <p className="text-[11px] font-medium text-[#B45309] pt-1">
                            {lang === 'bn'
                              ? '⚠ noindex চালু আছে — সার্চ রেজাল্টে দেখানো হবে না'
                              : '⚠ noindex enabled — excluded from search results'}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="bg-white border border-[#DCE7F2] rounded-2xl overflow-hidden flex flex-col">
                      <div className="px-4 py-2.5 border-b border-[#EEF5FB] text-[11px] font-semibold text-[#5F738D]">
                        {lang === 'bn' ? 'Facebook / WhatsApp শেয়ার কার্ড' : 'Social Share Card Preview'}
                      </div>
                      {canRenderOg ? (
                        <div className="aspect-[1200/630] bg-[#EEF5FB] overflow-hidden">
                          <img
                            src={safeOg}
                            alt={previewTitle}
                            className="w-full h-full object-cover"
                            referrerPolicy="no-referrer"
                          />
                        </div>
                      ) : (
                        <div className="aspect-[1200/630] max-h-40 bg-[#EEF5FB] flex items-center justify-center text-xs text-[#5F738D]">
                          {lang === 'bn' ? 'শেয়ার ছবি যুক্ত করা হয়নি' : 'No share image set'}
                        </div>
                      )}
                      <div className="p-3.5 bg-[#F8FBFE] space-y-0.5">
                        <p className="text-[10px] uppercase tracking-wider text-[#5F738D]">peacetherapylab.com</p>
                        <p className="text-sm font-bold text-[#12366A] line-clamp-1">{previewTitle}</p>
                        <p className="text-xs text-[#5F738D] line-clamp-1">{previewDesc}</p>
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>
          ) : mode === 'history' ? (
            <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4 bg-[#F6FAFD]">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-[#12366A]">
                    {lang === 'bn' ? 'পেইজ হিস্ট্রি ও পূর্বের ভার্সন' : 'Page Revision History'}
                  </h3>
                  <p className="text-xs text-[#5F738D]">
                    {lang === 'bn'
                      ? 'প্রতিবার সেভ করার আগে আগের ভার্সন স্বয়ংক্রিয়ভাবে সংরক্ষিত হয়। যেকোনো ভার্সন এক ক্লিকে ফিরিয়ে আনতে পারবেন (শুধুমাত্র অ্যাডমিনের জন্য দৃশ্যমান)।'
                      : 'An admin-only snapshot is automatically saved before each update so you can safely restore earlier versions.'}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={loadingRevs}
                  onClick={() => void fetchRevisions()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl bg-white border border-[#DCE7F2] text-xs font-medium text-[#12366A] hover:bg-[#EEF5FB] disabled:opacity-50 cursor-pointer shrink-0"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingRevs ? 'animate-spin' : ''}`} />
                  {lang === 'bn' ? 'রিফ্রেশ' : 'Refresh'}
                </button>
              </div>

              {loadingRevs ? (
                <div className="bg-white border border-[#DCE7F2] rounded-2xl p-10 text-center text-xs text-[#5F738D]">
                  {lang === 'bn' ? 'হিস্ট্রি লোড হচ্ছে...' : 'Loading revision history...'}
                </div>
              ) : revisions.length === 0 ? (
                <div className="bg-white border border-dashed border-[#CBD5E1] rounded-2xl p-10 text-center space-y-1.5">
                  <p className="text-sm font-medium text-[#12366A]">
                    {lang === 'bn' ? 'এখনো কোনো পূর্বের ভার্সন সংরক্ষিত নেই' : 'No saved revisions yet'}
                  </p>
                  <p className="text-xs text-[#5F738D]">
                    {lang === 'bn'
                      ? 'এই পেইজটি এডিট করে সেভ করলেই আগের ভার্সনটি এখানে জমা থাকবে।'
                      : 'Updates to this page automatically keep a backup snapshot here.'}
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {revisions.map((rev) => {
                    const revBlocksCount = parsePageBlocks(rev.blocksJson).length;
                    const revTitle =
                      lang === 'bn' ? rev.titleBn || rev.titleEn : rev.titleEn || rev.titleBn;
                    return (
                      <div
                        key={rev.id}
                        className="bg-white border border-[#DCE7F2] rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="space-y-1 min-w-0">
                          <p className="text-sm font-bold text-[#12366A] truncate">
                            {revTitle || (lang === 'bn' ? 'শিরোনামহীন ভার্সন' : 'Untitled snapshot')}
                          </p>
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#5F738D]">
                            <span className="tabular-nums">{formatRevisionTime(rev.createdAt, lang)}</span>
                            <span className="tabular-nums">
                              {lang === 'bn' ? `${revBlocksCount}টি ব্লক` : `${revBlocksCount} blocks`}
                            </span>
                            {rev.createdByEmail && (
                              <span className="truncate max-w-[220px]">{rev.createdByEmail}</span>
                            )}
                          </div>
                          {rev.note && <p className="text-xs text-[#334863]">{rev.note}</p>}
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleRestoreRevision(rev)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-xs font-medium text-[#1D4ED8] hover:bg-[#DBEAFE] cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            {lang === 'bn' ? 'রিস্টোর' : 'Restore'}
                          </button>
                          <button
                            type="button"
                            disabled={deletingRevId === rev.id}
                            onClick={() => void handleDeleteRevision(rev.id)}
                            aria-label={lang === 'bn' ? 'ভার্সন মুছুন' : 'Delete revision'}
                            className="inline-flex items-center justify-center min-h-[40px] min-w-[40px] rounded-xl border border-[#DCE7F2] text-[#B91C1C] hover:bg-[#FEF2F2] disabled:opacity-40 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
              {/* Page basics */}
              <div className="p-4 rounded-2xl border border-[#DCE7F2] bg-[#F8FBFE] space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-medium text-[#334863] mb-1">
                      {lang === 'bn' ? 'পেইজের শিরোনাম (বাংলা)' : 'Page Title (Bengali)'}
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={160}
                      value={draft.titleBn}
                      onChange={(e) => updateField('titleBn', e.target.value)}
                      className="w-full min-h-[42px] px-3 rounded-xl border border-[#DCE7F2] bg-white text-sm text-[#12366A]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#334863] mb-1">
                      Page Title (English)
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={160}
                      value={draft.titleEn}
                      onChange={(e) => handleTitleEnChange(e.target.value)}
                      className="w-full min-h-[42px] px-3 rounded-xl border border-[#DCE7F2] bg-white text-sm text-[#12366A]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 items-end">
                  <div>
                    <label className="block text-xs font-medium text-[#334863] mb-1">
                      {lang === 'bn' ? 'পেইজ লিংক (Slug)' : 'URL Slug'}
                    </label>
                    <div className="flex items-center rounded-xl border border-[#DCE7F2] bg-white overflow-hidden">
                      <span className="px-3 text-xs text-[#5F738D] select-none">#/page/</span>
                      <input
                        type="text"
                        required
                        value={draft.slug}
                        onChange={(e) => {
                          setSlugTouched(true);
                          updateField('slug', e.target.value.toLowerCase().replace(/[^a-z0-9\-]/g, '-'));
                        }}
                        className="flex-1 min-h-[42px] pr-3 bg-transparent text-sm text-[#12366A] outline-none"
                      />
                    </div>
                  </div>

                  <label className="inline-flex items-center gap-2.5 min-h-[42px] px-3.5 rounded-xl bg-white border border-[#DCE7F2] text-sm text-[#12366A] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draft.published}
                      onChange={(e) => updateField('published', e.target.checked)}
                      className="w-4 h-4 accent-[#2563EB]"
                    />
                    {lang === 'bn' ? 'সবার জন্য প্রকাশ করুন (Published)' : 'Published'}
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <textarea
                    rows={2}
                    maxLength={500}
                    value={draft.subtitleBn}
                    onChange={(e) => updateField('subtitleBn', e.target.value)}
                    placeholder={lang === 'bn' ? 'উপশিরোনাম (বাংলা — ঐচ্ছিক)' : 'Subtitle (BN — Optional)'}
                    className="w-full p-2.5 rounded-xl border border-[#DCE7F2] bg-white text-xs text-[#12366A]"
                  />
                  <textarea
                    rows={2}
                    maxLength={500}
                    value={draft.subtitleEn}
                    onChange={(e) => updateField('subtitleEn', e.target.value)}
                    placeholder="Subtitle (EN — Optional)"
                    className="w-full p-2.5 rounded-xl border border-[#DCE7F2] bg-white text-xs text-[#12366A]"
                  />
                </div>
              </div>

              {/* Starter Templates */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5F738D]">
                  <LayoutTemplate className="w-3.5 h-3.5 text-[#2563EB]" />
                  {lang === 'bn' ? 'রেডি টেমপ্লেট:' : 'Quick Templates:'}
                </span>
                {(
                  [
                    { id: 'service', bn: 'সেবা বিস্তারিত', en: 'Service Page' },
                    { id: 'pricing', bn: 'প্যাকেজ ও টেবিল', en: 'Pricing Table' },
                    { id: 'guide', bn: 'অভিভাবক গাইড', en: 'Parent Guide' },
                    { id: 'blank', bn: 'খালি পেইজ', en: 'Blank' },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => applyTemplate(t.id)}
                    className="px-3 py-1.5 rounded-lg border border-[#DCE7F2] bg-white text-xs font-medium text-[#12366A] hover:border-[#2563EB] hover:text-[#2563EB] cursor-pointer"
                  >
                    {lang === 'bn' ? t.bn : t.en}
                  </button>
                ))}
              </div>

              {/* Blocks Stack */}
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-[#12366A]">
                      {lang === 'bn'
                        ? `পেইজ ব্লকসমূহ (${blocks.length}/${MAX_PAGE_BLOCKS})`
                        : `Page Blocks (${blocks.length}/${MAX_PAGE_BLOCKS})`}
                    </h3>
                    <p className="text-xs text-[#5F738D]">
                      {lang === 'bn'
                        ? 'ইচ্ছামতো টেক্সট, ছবি, টেবিল, FAQ বা বাটন ব্লক যোগ করে সাজান।'
                        : 'Add, reorder, style, and customize rich text, images, tables, FAQs, and CTAs.'}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={blocks.length >= MAX_PAGE_BLOCKS}
                    onClick={() => setShowAddPicker((s) => !s)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[42px] rounded-xl bg-[#2563EB] text-white text-xs font-medium hover:bg-[#1D4ED8] disabled:opacity-40 cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-4 h-4" />
                    {lang === 'bn' ? 'নতুন ব্লক যোগ' : 'Add Block'}
                  </button>
                </div>

                {/* Add Block Picker */}
                {showAddPicker && (
                  <div className="p-4 rounded-2xl border border-[#BFDBFE] bg-[#EFF6FF] grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {BLOCK_TYPES_LIST.map((type) => {
                      const info = BLOCK_TYPE_META[type];
                      return (
                        <button
                          key={type}
                          type="button"
                          onClick={() => addBlock(type)}
                          className="text-left p-3 rounded-xl bg-white border border-[#DCE7F2] hover:border-[#2563EB] hover:shadow-xs transition-all cursor-pointer"
                        >
                          <p className="text-xs font-bold text-[#12366A]">
                            {lang === 'bn' ? info.labelBn : info.labelEn}
                          </p>
                          <p className="text-[11px] text-[#5F738D] mt-0.5 leading-snug">
                            {lang === 'bn' ? info.descBn : info.descEn}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                )}

                {blocks.length === 0 ? (
                  <div className="p-10 rounded-2xl border border-dashed border-[#CBD5E1] text-center space-y-2 bg-[#F8FBFE]">
                    <p className="text-sm font-medium text-[#12366A]">
                      {lang === 'bn' ? 'এখনো কোনো ব্লক যোগ করা হয়নি' : 'No modular blocks yet'}
                    </p>
                    <p className="text-xs text-[#5F738D]">
                      {lang === 'bn'
                        ? 'উপরের “নতুন ব্লক যোগ” বা রেডি টেমপ্লেটে ক্লিক করে শুরু করুন।'
                        : 'Click “Add Block” or pick a quick template above to start building.'}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3.5">
                    {blocks.map((block, idx) => (
                      <PageBlockEditorCard
                        key={block.id}
                        pageId={draft.id}
                        block={block}
                        index={idx}
                        total={blocks.length}
                        onChange={(next) => updateBlock(idx, next)}
                        onMove={(dir) => moveBlock(idx, dir)}
                        onDuplicate={() => duplicateBlock(idx)}
                        onDelete={() => deleteBlock(idx)}
                        pageAssets={pageAssets}
                        onAssetUploaded={(aid, url) =>
                          setPageAssets((prev) => ({ ...prev, [aid]: url }))
                        }
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Footer Save Bar */}
          <div className="px-5 py-3.5 border-t border-[#DCE7F2] bg-white flex items-center justify-between gap-3 shrink-0">
            <span className="text-xs text-[#5F738D] hidden sm:inline">
              {lang === 'bn'
                ? `${blocks.length}টি ব্লক · সেভ করলে সাথে সাথে পেইজে আপডেট হবে`
                : `${blocks.length} blocks · Updates live on save`}
            </span>
            <div className="flex items-center gap-2.5 ml-auto">
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 min-h-[44px] rounded-xl border border-[#DCE7F2] text-sm font-medium text-[#334863] hover:bg-[#F8FBFE] cursor-pointer"
              >
                {lang === 'bn' ? 'বাতিল' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-6 py-2.5 min-h-[44px] rounded-xl bg-[#2563EB] text-white text-sm font-medium hover:bg-[#1D4ED8] disabled:opacity-60 cursor-pointer"
              >
                {saving
                  ? lang === 'bn'
                    ? 'সংরক্ষণ হচ্ছে...'
                    : 'Saving...'
                  : lang === 'bn'
                    ? 'পেইজ সেভ করুন'
                    : 'Save Page'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
