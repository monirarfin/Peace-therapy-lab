import React, { useState } from 'react';
import { X, Plus, Trash2, Save } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { SECTION_TYPE_LABELS, type AccentTone, type SectionItem, type SiteSection } from '../../types';

const ACCENT_OPTIONS: AccentTone[] = ['blue', 'sky', 'green', 'orange', 'purple', 'yellow', 'navy'];

export function SectionEditorModal({
  initial,
  isNew,
  onClose,
}: {
  initial: SiteSection;
  isNew: boolean;
  onClose: () => void;
}) {
  const { lang, saveSection } = useApp();
  const [draft, setDraft] = useState<SiteSection>(() => ({
    ...initial,
    items: (initial.items || []).map((i) => ({ ...i })),
  }));
  const [activeLang, setActiveLang] = useState<'bn' | 'en'>(lang);
  const [saving, setSaving] = useState(false);

  const updateField = <K extends keyof SiteSection>(key: K, value: SiteSection[K]) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  const updateItem = (idx: number, patch: Partial<SectionItem>) => {
    setDraft((prev) => {
      const next = [...prev.items];
      next[idx] = { ...next[idx], ...patch };
      return { ...prev, items: next };
    });
  };

  const addItem = () => {
    if (draft.items.length >= 24) return;
    setDraft((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        {
          id: `item-${Date.now()}-${prev.items.length}`,
          titleBn: '',
          titleEn: '',
          descBn: '',
          descEn: '',
          category:
            prev.type === 'therapy_guide'
              ? 'pediatric'
              : prev.type === 'checklist'
                ? '2-3'
                : undefined,
          accent: 'blue',
        },
      ],
    }));
  };

  const removeItem = (idx: number) => {
    setDraft((prev) => ({
      ...prev,
      items: prev.items.filter((_, i) => i !== idx),
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const safeDraft: SiteSection = {
      ...draft,
      titleBn: draft.titleBn.trim() || draft.titleEn.trim() || 'নতুন সেকশন',
      titleEn: draft.titleEn.trim() || draft.titleBn.trim() || 'New Section',
    };
    const ok = await saveSection(safeDraft, isNew);
    setSaving(false);
    if (ok) onClose();
  };

  const typeInfo = SECTION_TYPE_LABELS[draft.type];

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-[#0B2347]/50 backdrop-blur-xs p-3 sm:p-6">
      <div className="bg-white w-full max-w-3xl max-h-[92vh] rounded-3xl border border-[#DCE7F2] flex flex-col overflow-hidden shadow-xl">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#DCE7F2] flex items-center justify-between gap-4 shrink-0">
          <div>
            <h3 className="text-lg font-bold text-[#12366A]">
              {isNew
                ? lang === 'bn'
                  ? 'নতুন সেকশন তৈরি করুন'
                  : 'Add New Section'
                : lang === 'bn'
                  ? 'সেকশন এডিট করুন'
                  : 'Edit Section'}
            </h3>
            <p className="text-xs text-[#5F738D]">
              {lang === 'bn' ? typeInfo.bn : typeInfo.en}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close editor"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#5F738D] hover:bg-[#EEF5FB] hover:text-[#12366A] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form body */}
        <form onSubmit={handleSave} className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {/* Language tabs inside editor */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#EEF5FB]">
            <div className="inline-flex p-1 rounded-lg bg-[#EEF5FB]">
              <button
                type="button"
                onClick={() => setActiveLang('bn')}
                className={`px-4 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  activeLang === 'bn' ? 'bg-white text-[#12366A] shadow-xs' : 'text-[#5F738D]'
                }`}
              >
                বাংলা কনটেন্ট
              </button>
              <button
                type="button"
                onClick={() => setActiveLang('en')}
                className={`px-4 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  activeLang === 'en' ? 'bg-white text-[#12366A] shadow-xs' : 'text-[#5F738D]'
                }`}
              >
                English Content
              </button>
            </div>

            <div className="flex items-center gap-3 text-xs">
              <label className="inline-flex items-center gap-2 text-[#334863] cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.visible}
                  onChange={(e) => updateField('visible', e.target.checked)}
                  className="rounded border-[#CBD5E1] text-[#2563EB]"
                />
                {lang === 'bn' ? 'সাইটে দৃশ্যমান' : 'Visible'}
              </label>

              <select
                value={draft.accent}
                onChange={(e) => updateField('accent', e.target.value as AccentTone)}
                className="px-2.5 py-1.5 rounded-lg border border-[#DCE7F2] bg-[#F8FBFE] text-[#12366A]"
              >
                {ACCENT_OPTIONS.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Core fields */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#334863] mb-1">
                {activeLang === 'bn' ? 'শিরোনাম (বাংলা) *' : 'Heading (English) *'}
              </label>
              <input
                type="text"
                maxLength={160}
                value={activeLang === 'bn' ? draft.titleBn : draft.titleEn}
                onChange={(e) =>
                  updateField(activeLang === 'bn' ? 'titleBn' : 'titleEn', e.target.value)
                }
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#DCE7F2] bg-[#F8FBFE] text-sm text-[#12366A] focus:outline-none focus:border-[#2563EB]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#334863] mb-1">
                {activeLang === 'bn' ? 'উপ-শিরোনাম (বাংলা)' : 'Subtitle (English)'}
              </label>
              <textarea
                rows={2}
                maxLength={500}
                value={activeLang === 'bn' ? draft.subtitleBn : draft.subtitleEn}
                onChange={(e) =>
                  updateField(activeLang === 'bn' ? 'subtitleBn' : 'subtitleEn', e.target.value)
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE7F2] bg-[#F8FBFE] text-sm text-[#12366A] focus:outline-none focus:border-[#2563EB]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#334863] mb-1">
                {activeLang === 'bn' ? 'বিস্তারিত লেখা (বাংলা)' : 'Body Copy (English)'}
              </label>
              <textarea
                rows={3}
                maxLength={3000}
                value={activeLang === 'bn' ? draft.bodyBn : draft.bodyEn}
                onChange={(e) =>
                  updateField(activeLang === 'bn' ? 'bodyBn' : 'bodyEn', e.target.value)
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE7F2] bg-[#F8FBFE] text-sm text-[#12366A] focus:outline-none focus:border-[#2563EB]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#334863] mb-1">
                {activeLang === 'bn' ? 'মেনু লেবেল (বাংলা, ঐচ্ছিক)' : 'Nav Label (English, optional)'}
              </label>
              <input
                type="text"
                maxLength={40}
                value={activeLang === 'bn' ? draft.navLabelBn || '' : draft.navLabelEn || ''}
                onChange={(e) =>
                  updateField(activeLang === 'bn' ? 'navLabelBn' : 'navLabelEn', e.target.value)
                }
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#DCE7F2] bg-[#F8FBFE] text-sm text-[#12366A] focus:outline-none focus:border-[#2563EB]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#334863] mb-1">
                {activeLang === 'bn' ? 'বাটন লেখা (বাংলা, ঐচ্ছিক)' : 'CTA Button Label (optional)'}
              </label>
              <input
                type="text"
                maxLength={60}
                value={activeLang === 'bn' ? draft.ctaLabelBn : draft.ctaLabelEn}
                onChange={(e) =>
                  updateField(activeLang === 'bn' ? 'ctaLabelBn' : 'ctaLabelEn', e.target.value)
                }
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#DCE7F2] bg-[#F8FBFE] text-sm text-[#12366A] focus:outline-none focus:border-[#2563EB]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#334863] mb-1">
                {lang === 'bn' ? 'ছবির লিংক (ঐচ্ছিক URL বা /assets/...)' : 'Image Path or URL (optional)'}
              </label>
              <input
                type="text"
                maxLength={500}
                value={draft.imageUrl}
                onChange={(e) => updateField('imageUrl', e.target.value)}
                placeholder="/assets/aistudio/..."
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#DCE7F2] bg-[#F8FBFE] text-sm text-[#12366A] focus:outline-none focus:border-[#2563EB]"
              />
            </div>
          </div>

          {/* Items list for structured sections */}
          <div className="pt-4 border-t border-[#DCE7F2]">
            <div className="flex items-center justify-between gap-4 mb-3">
              <h4 className="text-sm font-semibold text-[#12366A]">
                {lang === 'bn'
                  ? `তালিকা আইটেম (${draft.items.length}/24)`
                  : `Section Items (${draft.items.length}/24)`}
              </h4>
              <button
                type="button"
                disabled={draft.items.length >= 24}
                onClick={addItem}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#EFF6FF] text-[#2563EB] text-xs font-medium hover:bg-[#DBEAFE] disabled:opacity-50 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                {lang === 'bn' ? 'আইটেম যোগ' : 'Add Item'}
              </button>
            </div>

            {draft.items.length === 0 ? (
              <p className="text-xs text-[#5F738D] py-3">
                {lang === 'bn'
                  ? 'প্রয়োজনে কার্ড, প্রশ্ন বা সেবা আইটেম যোগ করুন।'
                  : 'Add structured items (services, FAQ rows, stories, or conditions) if needed.'}
              </p>
            ) : (
              <div className="space-y-3">
                {draft.items.map((item, idx) => (
                  <div
                    key={item.id}
                    className="p-3.5 rounded-xl bg-[#F8FBFE] border border-[#DCE7F2] space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-[#5F738D] tabular-nums">
                        #{idx + 1}
                      </span>
                      <div className="flex items-center gap-2">
                        {draft.type === 'therapy_guide' && (
                          <select
                            value={item.category || 'pediatric'}
                            onChange={(e) => updateItem(idx, { category: e.target.value })}
                            className="text-xs px-2 py-1 rounded border border-[#DCE7F2] bg-white text-[#12366A]"
                          >
                            <option value="pediatric">Pediatric</option>
                            <option value="adult-neuro">Adult Neuro</option>
                            <option value="adult-mental">Adult Mental</option>
                          </select>
                        )}
                        {draft.type === 'checklist' && (
                          <select
                            value={item.category || '2-3'}
                            onChange={(e) => updateItem(idx, { category: e.target.value })}
                            className="text-xs px-2 py-1 rounded border border-[#DCE7F2] bg-white text-[#12366A]"
                          >
                            <option value="1-2">1–2 yrs</option>
                            <option value="2-3">2–3 yrs</option>
                            <option value="3-5">3–5 yrs</option>
                          </select>
                        )}
                        <button
                          type="button"
                          onClick={() => removeItem(idx)}
                          aria-label="Remove item"
                          className="p-1.5 rounded-lg text-[#DC2626] hover:bg-[#FEE2E2] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <input
                      type="text"
                      maxLength={160}
                      value={activeLang === 'bn' ? item.titleBn : item.titleEn}
                      onChange={(e) =>
                        updateItem(idx, activeLang === 'bn' ? { titleBn: e.target.value } : { titleEn: e.target.value })
                      }
                      placeholder={activeLang === 'bn' ? 'আইটেম শিরোনাম (বাংলা)' : 'Item title (English)'}
                      className="w-full px-3 py-2 rounded-lg border border-[#DCE7F2] bg-white text-sm text-[#12366A] focus:outline-none focus:border-[#2563EB]"
                    />
                    <textarea
                      rows={2}
                      maxLength={600}
                      value={activeLang === 'bn' ? item.descBn : item.descEn}
                      onChange={(e) =>
                        updateItem(idx, activeLang === 'bn' ? { descBn: e.target.value } : { descEn: e.target.value })
                      }
                      placeholder={activeLang === 'bn' ? 'বিবরণ (বাংলা, ঐচ্ছিক)' : 'Description (English, optional)'}
                      className="w-full px-3 py-2 rounded-lg border border-[#DCE7F2] bg-white text-xs sm:text-sm text-[#12366A] focus:outline-none focus:border-[#2563EB]"
                    />
                    {draft.type === 'services' && (
                      <input
                        type="text"
                        maxLength={500}
                        value={item.imageUrl || ''}
                        onChange={(e) => updateItem(idx, { imageUrl: e.target.value })}
                        placeholder={
                          lang === 'bn'
                            ? 'সেবার ছবির URL (ঐচ্ছিক, খালি রাখলে ডিফল্ট ছবি দেখাবে)'
                            : 'Card photo URL (optional)'
                        }
                        className="w-full px-3 py-2 rounded-lg border border-[#DCE7F2] bg-white text-xs text-[#12366A] focus:outline-none focus:border-[#2563EB]"
                      />
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Footer actions */}
          <div className="pt-4 border-t border-[#DCE7F2] flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 min-h-[44px] rounded-xl border border-[#DCE7F2] text-sm font-medium text-[#334863] hover:bg-[#F8FBFE] cursor-pointer"
            >
              {lang === 'bn' ? 'বাতিল' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] rounded-xl bg-[#2563EB] text-white text-sm font-medium hover:bg-[#1D4ED8] disabled:opacity-60 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              {saving
                ? lang === 'bn'
                  ? 'সংরক্ষণ হচ্ছে...'
                  : 'Saving...'
                : lang === 'bn'
                  ? 'ক্লাউডে সেভ করুন'
                  : 'Save to Cloud'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
