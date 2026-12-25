import React, { useState } from 'react';
import { X, Plus, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { sanitizeSlug } from '../../lib/validation';
import type { CustomPage, SectionItem } from '../../types';

export function PageEditorModal({
  initial,
  isNew,
  onClose,
}: {
  initial: CustomPage;
  isNew: boolean;
  onClose: () => void;
}) {
  const { lang, saveCustomPage } = useApp();
  const [draft, setDraft] = useState<CustomPage>(() => ({
    ...initial,
    items: (initial.items || []).map((i) => ({ ...i })),
  }));
  const [slugTouched, setSlugTouched] = useState(!isNew);
  const [saving, setSaving] = useState(false);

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

  const addBlock = () => {
    if (draft.items.length >= 24) return;
    const next: SectionItem = {
      id: `block-${Date.now()}`,
      titleBn: 'নতুন কার্ড শিরোনাম',
      titleEn: 'New Card Title',
      descBn: 'বিস্তারিত বিবরণ এখানে লিখুন।',
      descEn: 'Write card details here.',
      imageUrl: '',
    };
    setDraft((prev) => ({ ...prev, items: [...prev.items, next] }));
  };

  const updateBlock = (idx: number, patch: Partial<SectionItem>) => {
    setDraft((prev) => ({
      ...prev,
      items: prev.items.map((item, i) => (i === idx ? { ...item, ...patch } : item)),
    }));
  };

  const removeBlock = (idx: number) => {
    setDraft((prev) => ({
      ...prev,
      items: prev.items.filter((_, i) => i !== idx),
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const ok = await saveCustomPage(
        { ...draft, slug: sanitizeSlug(draft.slug || draft.titleEn || draft.id) },
        isNew,
      );
      if (ok) onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-[#0B2347]/50 backdrop-blur-xs">
      <div className="bg-white w-full max-w-3xl max-h-[92vh] rounded-3xl border border-[#DCE7F2] shadow-2xl flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-[#DCE7F2] flex items-center justify-between shrink-0">
          <h2 className="text-lg font-bold text-[#12366A]">
            {isNew
              ? lang === 'bn'
                ? 'নতুন পেইজ তৈরি করুন'
                : 'Create New Page'
              : lang === 'bn'
                ? 'পেইজ এডিট করুন'
                : 'Edit Custom Page'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#5F738D] hover:bg-[#EEF5FB] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Titles */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#DCE7F2] bg-[#F8FBFE] text-sm text-[#12366A]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334863] mb-1">
                {lang === 'bn' ? 'Page Title (English)' : 'Page Title (English)'}
              </label>
              <input
                type="text"
                required
                maxLength={160}
                value={draft.titleEn}
                onChange={(e) => handleTitleEnChange(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#DCE7F2] bg-[#F8FBFE] text-sm text-[#12366A]"
              />
            </div>
          </div>

          {/* Slug & Publish */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
            <div>
              <label className="block text-xs font-medium text-[#334863] mb-1">
                {lang === 'bn' ? 'পেইজ লিংক (Slug — ইংরেজি অক্ষর)' : 'Page URL Slug'}
              </label>
              <div className="flex items-center rounded-xl border border-[#DCE7F2] bg-[#F8FBFE] overflow-hidden">
                <span className="px-3 text-xs text-[#5F738D] select-none">#/page/</span>
                <input
                  type="text"
                  required
                  value={draft.slug}
                  onChange={(e) => {
                    setSlugTouched(true);
                    updateField('slug', e.target.value.toLowerCase().replace(/[^a-z0-9\-]/g, '-'));
                  }}
                  className="flex-1 min-h-[44px] pr-3 bg-transparent text-sm text-[#12366A] outline-none"
                />
              </div>
            </div>

            <label className="inline-flex items-center gap-2.5 min-h-[44px] px-3 rounded-xl bg-[#F8FBFE] border border-[#DCE7F2] text-sm text-[#12366A] cursor-pointer">
              <input
                type="checkbox"
                checked={draft.published}
                onChange={(e) => updateField('published', e.target.checked)}
                className="w-4 h-4 accent-[#2563EB]"
              />
              {lang === 'bn' ? 'সবার জন্য প্রকাশ করুন (Published)' : 'Published (Visible to visitors)'}
            </label>
          </div>

          {/* Subtitles */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#334863] mb-1">
                {lang === 'bn' ? 'উপশিরোনাম (বাংলা)' : 'Subtitle (Bengali)'}
              </label>
              <textarea
                rows={2}
                maxLength={500}
                value={draft.subtitleBn}
                onChange={(e) => updateField('subtitleBn', e.target.value)}
                className="w-full p-3 rounded-xl border border-[#DCE7F2] bg-[#F8FBFE] text-sm text-[#12366A]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334863] mb-1">
                {lang === 'bn' ? 'Subtitle (English)' : 'Subtitle (English)'}
              </label>
              <textarea
                rows={2}
                maxLength={500}
                value={draft.subtitleEn}
                onChange={(e) => updateField('subtitleEn', e.target.value)}
                className="w-full p-3 rounded-xl border border-[#DCE7F2] bg-[#F8FBFE] text-sm text-[#12366A]"
              />
            </div>
          </div>

          {/* Cover image */}
          <div>
            <label className="block text-xs font-medium text-[#334863] mb-1">
              {lang === 'bn' ? 'কভার ছবির URL (ঐচ্ছিক)' : 'Cover Image URL (Optional)'}
            </label>
            <input
              type="text"
              maxLength={500}
              value={draft.imageUrl}
              onChange={(e) => updateField('imageUrl', e.target.value)}
              placeholder="https://..."
              className="w-full min-h-[44px] px-3 rounded-xl border border-[#DCE7F2] bg-[#F8FBFE] text-sm text-[#12366A]"
            />
          </div>

          {/* Body text */}
          <div className="grid grid-cols-1 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#334863] mb-1">
                {lang === 'bn' ? 'মূল লেখা (বাংলা)' : 'Page Content (Bengali)'}
              </label>
              <textarea
                rows={5}
                maxLength={8000}
                value={draft.bodyBn}
                onChange={(e) => updateField('bodyBn', e.target.value)}
                placeholder={lang === 'bn' ? 'পেইজের বিস্তারিত তথ্য এখানে লিখুন...' : 'Full page copy in Bengali...'}
                className="w-full p-3 rounded-xl border border-[#DCE7F2] bg-[#F8FBFE] text-sm text-[#12366A]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334863] mb-1">
                {lang === 'bn' ? 'Page Content (English)' : 'Page Content (English)'}
              </label>
              <textarea
                rows={4}
                maxLength={8000}
                value={draft.bodyEn}
                onChange={(e) => updateField('bodyEn', e.target.value)}
                placeholder="Full page copy in English..."
                className="w-full p-3 rounded-xl border border-[#DCE7F2] bg-[#F8FBFE] text-sm text-[#12366A]"
              />
            </div>
          </div>

          {/* CTA button */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#334863] mb-1">
                {lang === 'bn' ? 'বাটনের লেখা (বাংলা)' : 'CTA Label (BN)'}
              </label>
              <input
                type="text"
                maxLength={60}
                value={draft.ctaLabelBn}
                onChange={(e) => updateField('ctaLabelBn', e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#DCE7F2] bg-[#F8FBFE] text-sm text-[#12366A]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334863] mb-1">
                {lang === 'bn' ? 'CTA Label (EN)' : 'CTA Label (EN)'}
              </label>
              <input
                type="text"
                maxLength={60}
                value={draft.ctaLabelEn}
                onChange={(e) => updateField('ctaLabelEn', e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#DCE7F2] bg-[#F8FBFE] text-sm text-[#12366A]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334863] mb-1">
                {lang === 'bn' ? 'বাটন লিংক' : 'CTA Target'}
              </label>
              <input
                type="text"
                maxLength={300}
                value={draft.ctaTarget}
                onChange={(e) => updateField('ctaTarget', e.target.value)}
                placeholder="#booking"
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#DCE7F2] bg-[#F8FBFE] text-sm text-[#12366A]"
              />
            </div>
          </div>

          {/* Content Blocks */}
          <div className="pt-4 border-t border-[#DCE7F2] space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-[#12366A]">
                  {lang === 'bn'
                    ? `কার্ড / ব্লকসমূহ (${draft.items.length}/২৪)`
                    : `Content Cards (${draft.items.length}/24)`}
                </h3>
                <p className="text-xs text-[#5F738D]">
                  {lang === 'bn'
                    ? 'ছবিসহ অতিরিক্ত সেকশন কার্ড যোগ করতে পারেন।'
                    : 'Optional cards with title, description, and image URL.'}
                </p>
              </div>
              <button
                type="button"
                disabled={draft.items.length >= 24}
                onClick={addBlock}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl bg-[#EEF5FB] text-[#2563EB] text-xs font-medium hover:bg-[#DBEAFE] disabled:opacity-40 cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                {lang === 'bn' ? 'ব্লক যোগ' : 'Add Block'}
              </button>
            </div>

            {draft.items.map((item, idx) => (
              <div
                key={item.id}
                className="p-4 rounded-2xl bg-[#F8FBFE] border border-[#DCE7F2] space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#5F738D] tabular-nums">
                    {lang === 'bn' ? `ব্লক ${idx + 1}` : `Block ${idx + 1}`}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeBlock(idx)}
                    className="p-1.5 rounded-lg text-[#DC2626] hover:bg-[#FEE2E2] cursor-pointer"
                    aria-label="Delete block"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    maxLength={160}
                    value={item.titleBn}
                    onChange={(e) => updateBlock(idx, { titleBn: e.target.value })}
                    placeholder={lang === 'bn' ? 'শিরোনাম (বাংলা)' : 'Title (BN)'}
                    className="w-full min-h-[40px] px-3 rounded-lg border border-[#DCE7F2] bg-white text-sm text-[#12366A]"
                  />
                  <input
                    type="text"
                    maxLength={160}
                    value={item.titleEn}
                    onChange={(e) => updateBlock(idx, { titleEn: e.target.value })}
                    placeholder="Title (EN)"
                    className="w-full min-h-[40px] px-3 rounded-lg border border-[#DCE7F2] bg-white text-sm text-[#12366A]"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <textarea
                    rows={2}
                    maxLength={1200}
                    value={item.descBn}
                    onChange={(e) => updateBlock(idx, { descBn: e.target.value })}
                    placeholder={lang === 'bn' ? 'বিবরণ (বাংলা)' : 'Description (BN)'}
                    className="w-full p-2.5 rounded-lg border border-[#DCE7F2] bg-white text-xs text-[#12366A]"
                  />
                  <textarea
                    rows={2}
                    maxLength={1200}
                    value={item.descEn}
                    onChange={(e) => updateBlock(idx, { descEn: e.target.value })}
                    placeholder="Description (EN)"
                    className="w-full p-2.5 rounded-lg border border-[#DCE7F2] bg-white text-xs text-[#12366A]"
                  />
                </div>
                <input
                  type="text"
                  maxLength={500}
                  value={item.imageUrl || ''}
                  onChange={(e) => updateBlock(idx, { imageUrl: e.target.value })}
                  placeholder={lang === 'bn' ? 'ছবির URL (ঐচ্ছিক)' : 'Image URL (Optional)'}
                  className="w-full min-h-[38px] px-3 rounded-lg border border-[#DCE7F2] bg-white text-xs text-[#12366A]"
                />
              </div>
            ))}
          </div>

          <div className="pt-4 border-t border-[#DCE7F2] flex items-center justify-end gap-3">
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
        </form>
      </div>
    </div>
  );
}
