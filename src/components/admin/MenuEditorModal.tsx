import React, { useState } from 'react';
import { X, Plus, Trash2, ArrowUp, ArrowDown } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { NavLinkType, NavMenu, SubMenuItem } from '../../types';

export function MenuEditorModal({
  initial,
  isNew,
  onClose,
}: {
  initial: NavMenu;
  isNew: boolean;
  onClose: () => void;
}) {
  const { lang, sections, customPages, saveNavMenu } = useApp();
  const [draft, setDraft] = useState<NavMenu>(() => ({
    ...initial,
    children: (initial.children || []).map((c) => ({ ...c })),
  }));
  const [saving, setSaving] = useState(false);

  const sectionOptions = sections.map((s) => ({
    id: s.id,
    label: lang === 'bn' ? s.navLabelBn || s.titleBn : s.navLabelEn || s.titleEn,
  }));

  const pageOptions = customPages.map((p) => ({
    slug: p.slug,
    label:
      (lang === 'bn' ? p.titleBn : p.titleEn) +
      (p.published ? '' : lang === 'bn' ? ' (ড্রাফট)' : ' (Draft)'),
  }));

  const updateField = <K extends keyof NavMenu>(key: K, value: NavMenu[K]) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  const handleLinkTypeChange = (nextType: NavLinkType) => {
    let nextTarget = draft.target;
    if (nextType === 'home' || nextType === 'none') {
      nextTarget = '';
    } else if (nextType === 'section') {
      nextTarget = sectionOptions[0]?.id || 'therapy-services';
    } else if (nextType === 'page') {
      nextTarget = pageOptions[0]?.slug || '';
    } else if (nextType === 'url' && !nextTarget.startsWith('http')) {
      nextTarget = 'https://';
    }
    setDraft((prev) => ({ ...prev, linkType: nextType, target: nextTarget }));
  };

  const addSubmenu = () => {
    if (draft.children.length >= 12) return;
    const defaultTarget = pageOptions[0]?.slug || sectionOptions[0]?.id || 'therapy-services';
    const defaultType: SubMenuItem['linkType'] = pageOptions.length > 0 ? 'page' : 'section';
    const next: SubMenuItem = {
      id: `sub-${Date.now()}`,
      labelBn: 'নতুন সাবমেনু',
      labelEn: 'New Submenu',
      linkType: defaultType,
      target: defaultTarget,
    };
    setDraft((prev) => ({ ...prev, children: [...prev.children, next] }));
  };

  const updateSubmenu = (idx: number, patch: Partial<SubMenuItem>) => {
    setDraft((prev) => ({
      ...prev,
      children: prev.children.map((item, i) => (i === idx ? { ...item, ...patch } : item)),
    }));
  };

  const removeSubmenu = (idx: number) => {
    setDraft((prev) => ({
      ...prev,
      children: prev.children.filter((_, i) => i !== idx),
    }));
  };

  const moveSubmenu = (idx: number, dir: 'up' | 'down') => {
    const swapIdx = dir === 'up' ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= draft.children.length) return;
    setDraft((prev) => {
      const next = [...prev.children];
      const [moved] = next.splice(idx, 1);
      next.splice(swapIdx, 0, moved);
      return { ...prev, children: next };
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const ok = await saveNavMenu(draft, isNew);
      if (ok) onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-[#0B2347]/50 backdrop-blur-xs">
      <div className="bg-white w-full max-w-2xl max-h-[92vh] rounded-3xl border border-[#DCE7F2] shadow-2xl flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-[#DCE7F2] flex items-center justify-between shrink-0">
          <h2 className="text-lg font-bold text-[#12366A]">
            {isNew
              ? lang === 'bn'
                ? 'নতুন মেনু যোগ করুন'
                : 'Add Navigation Menu'
              : lang === 'bn'
                ? 'মেনু ও সাবমেনু এডিট করুন'
                : 'Edit Menu & Submenus'}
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

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Primary Menu Labels */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#334863] mb-1">
                {lang === 'bn' ? 'মেনুর নাম (বাংলা)' : 'Menu Label (Bengali)'}
              </label>
              <input
                type="text"
                required
                maxLength={40}
                value={draft.labelBn}
                onChange={(e) => updateField('labelBn', e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#DCE7F2] bg-[#F8FBFE] text-sm text-[#12366A]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334863] mb-1">
                {lang === 'bn' ? 'Menu Label (English)' : 'Menu Label (English)'}
              </label>
              <input
                type="text"
                required
                maxLength={40}
                value={draft.labelEn}
                onChange={(e) => updateField('labelEn', e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#DCE7F2] bg-[#F8FBFE] text-sm text-[#12366A]"
              />
            </div>
          </div>

          {/* Primary Menu Target */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#334863] mb-1">
                {lang === 'bn' ? 'ক্লিক করলে কোথায় যাবে?' : 'Link Type'}
              </label>
              <select
                value={draft.linkType}
                onChange={(e) => handleLinkTypeChange(e.target.value as NavLinkType)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#DCE7F2] bg-[#F8FBFE] text-sm text-[#12366A]"
              >
                <option value="home">{lang === 'bn' ? 'হোম পেইজ' : 'Home Page'}</option>
                <option value="section">{lang === 'bn' ? 'হোম সেকশন' : 'Home Section'}</option>
                <option value="page">{lang === 'bn' ? 'কাস্টম পেইজ' : 'Custom Page'}</option>
                <option value="url">{lang === 'bn' ? 'বাইরের লিংক (URL)' : 'External URL'}</option>
                <option value="none">
                  {lang === 'bn' ? 'শুধু ড্রপডাউন (সাবমেনু খুলবে)' : 'Dropdown Only (No Link)'}
                </option>
              </select>
            </div>

            {draft.linkType === 'section' && (
              <div>
                <label className="block text-xs font-medium text-[#334863] mb-1">
                  {lang === 'bn' ? 'সেকশন নির্বাচন করুন' : 'Choose Section'}
                </label>
                <select
                  value={draft.target}
                  onChange={(e) => updateField('target', e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-[#DCE7F2] bg-[#F8FBFE] text-sm text-[#12366A]"
                >
                  {sectionOptions.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {draft.linkType === 'page' && (
              <div>
                <label className="block text-xs font-medium text-[#334863] mb-1">
                  {lang === 'bn' ? 'কাস্টম পেইজ নির্বাচন করুন' : 'Choose Custom Page'}
                </label>
                {pageOptions.length === 0 ? (
                  <p className="text-xs text-[#C2410C] bg-[#FFF7ED] border border-[#FED7AA] rounded-xl p-2.5">
                    {lang === 'bn'
                      ? 'এখনো কোনো পেইজ নেই। আগে "পেইজসমূহ" ট্যাব থেকে নতুন পেইজ তৈরি করুন।'
                      : 'No custom pages yet. Create one in the Pages tab first.'}
                  </p>
                ) : (
                  <select
                    value={draft.target}
                    onChange={(e) => updateField('target', e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-[#DCE7F2] bg-[#F8FBFE] text-sm text-[#12366A]"
                  >
                    {pageOptions.map((opt) => (
                      <option key={opt.slug} value={opt.slug}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            )}

            {draft.linkType === 'url' && (
              <div>
                <label className="block text-xs font-medium text-[#334863] mb-1">
                  {lang === 'bn' ? 'লিংক URL' : 'Target URL'}
                </label>
                <input
                  type="text"
                  required
                  value={draft.target}
                  onChange={(e) => updateField('target', e.target.value)}
                  placeholder="https://example.com"
                  className="w-full min-h-[44px] px-3 rounded-xl border border-[#DCE7F2] bg-[#F8FBFE] text-sm text-[#12366A]"
                />
              </div>
            )}
          </div>

          <label className="inline-flex items-center gap-2.5 text-sm text-[#12366A] cursor-pointer">
            <input
              type="checkbox"
              checked={draft.visible}
              onChange={(e) => updateField('visible', e.target.checked)}
              className="w-4 h-4 accent-[#2563EB]"
            />
            {lang === 'bn' ? 'হেডার মেনুতে দৃশ্যমান রাখুন' : 'Show in header navigation'}
          </label>

          {/* Submenus Section */}
          <div className="pt-4 border-t border-[#DCE7F2] space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-[#12366A]">
                  {lang === 'bn'
                    ? `সাবমেনুসমূহ (${draft.children.length}/১২)`
                    : `Submenus (${draft.children.length}/12)`}
                </h3>
                <p className="text-xs text-[#5F738D]">
                  {lang === 'bn'
                    ? 'এই মেনুর নিচে ড্রপডাউনে দেখানোর জন্য সাবমেনু যোগ করুন।'
                    : 'Add dropdown items under this menu linking to sections, pages, or URLs.'}
                </p>
              </div>
              <button
                type="button"
                disabled={draft.children.length >= 12}
                onClick={addSubmenu}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl bg-[#EEF5FB] text-[#2563EB] text-xs font-medium hover:bg-[#DBEAFE] disabled:opacity-40 cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                {lang === 'bn' ? 'সাবমেনু যোগ' : 'Add Submenu'}
              </button>
            </div>

            {draft.children.length === 0 ? (
              <div className="p-4 rounded-2xl border border-dashed border-[#DCE7F2] text-xs text-[#5F738D] text-center">
                {lang === 'bn'
                  ? 'কোনো সাবমেনু নেই। চাইলে উপরের বাটন থেকে যোগ করুন।'
                  : 'No submenus yet. Click Add Submenu above to create one.'}
              </div>
            ) : (
              <div className="space-y-3">
                {draft.children.map((sub, idx) => (
                  <div
                    key={sub.id}
                    className="p-4 rounded-2xl bg-[#F8FBFE] border border-[#DCE7F2] space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#5F738D] tabular-nums">
                        {lang === 'bn' ? `সাবমেনু ${idx + 1}` : `Submenu ${idx + 1}`}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveSubmenu(idx, 'up')}
                          className="p-1.5 rounded-lg text-[#5F738D] hover:bg-white disabled:opacity-30 cursor-pointer"
                          aria-label="Move submenu up"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === draft.children.length - 1}
                          onClick={() => moveSubmenu(idx, 'down')}
                          className="p-1.5 rounded-lg text-[#5F738D] hover:bg-white disabled:opacity-30 cursor-pointer"
                          aria-label="Move submenu down"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeSubmenu(idx)}
                          className="p-1.5 rounded-lg text-[#DC2626] hover:bg-[#FEE2E2] cursor-pointer"
                          aria-label="Remove submenu"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        type="text"
                        required
                        maxLength={40}
                        value={sub.labelBn}
                        onChange={(e) => updateSubmenu(idx, { labelBn: e.target.value })}
                        placeholder={lang === 'bn' ? 'সাবমেনুর নাম (বাংলা)' : 'Label (Bengali)'}
                        className="w-full min-h-[40px] px-3 rounded-lg border border-[#DCE7F2] bg-white text-sm text-[#12366A]"
                      />
                      <input
                        type="text"
                        required
                        maxLength={40}
                        value={sub.labelEn}
                        onChange={(e) => updateSubmenu(idx, { labelEn: e.target.value })}
                        placeholder="Label (English)"
                        className="w-full min-h-[40px] px-3 rounded-lg border border-[#DCE7F2] bg-white text-sm text-[#12366A]"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <select
                        value={sub.linkType}
                        onChange={(e) => {
                          const lt = e.target.value as SubMenuItem['linkType'];
                          let target = '';
                          if (lt === 'section') target = sectionOptions[0]?.id || 'therapy-services';
                          else if (lt === 'page') target = pageOptions[0]?.slug || '';
                          else if (lt === 'url') target = 'https://';
                          updateSubmenu(idx, { linkType: lt, target });
                        }}
                        className="w-full min-h-[40px] px-3 rounded-lg border border-[#DCE7F2] bg-white text-xs text-[#12366A]"
                      >
                        <option value="home">{lang === 'bn' ? 'হোম পেইজ' : 'Home Page'}</option>
                        <option value="section">{lang === 'bn' ? 'হোম সেকশন' : 'Home Section'}</option>
                        <option value="page">{lang === 'bn' ? 'কাস্টম পেইজ' : 'Custom Page'}</option>
                        <option value="url">{lang === 'bn' ? 'বাইরের লিংক (URL)' : 'External URL'}</option>
                      </select>

                      {sub.linkType === 'section' && (
                        <select
                          value={sub.target}
                          onChange={(e) => updateSubmenu(idx, { target: e.target.value })}
                          className="w-full min-h-[40px] px-3 rounded-lg border border-[#DCE7F2] bg-white text-xs text-[#12366A]"
                        >
                          {sectionOptions.map((opt) => (
                            <option key={opt.id} value={opt.id}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      )}

                      {sub.linkType === 'page' && (
                        <select
                          value={sub.target}
                          onChange={(e) => updateSubmenu(idx, { target: e.target.value })}
                          className="w-full min-h-[40px] px-3 rounded-lg border border-[#DCE7F2] bg-white text-xs text-[#12366A]"
                        >
                          {pageOptions.length === 0 ? (
                            <option value="">
                              {lang === 'bn' ? 'আগে একটি পেইজ তৈরি করুন' : 'Create a page first'}
                            </option>
                          ) : (
                            pageOptions.map((opt) => (
                              <option key={opt.slug} value={opt.slug}>
                                {opt.label}
                              </option>
                            ))
                          )}
                        </select>
                      )}

                      {sub.linkType === 'url' && (
                        <input
                          type="text"
                          required
                          value={sub.target}
                          onChange={(e) => updateSubmenu(idx, { target: e.target.value })}
                          placeholder="https://..."
                          className="w-full min-h-[40px] px-3 rounded-lg border border-[#DCE7F2] bg-white text-xs text-[#12366A]"
                        />
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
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
                  ? 'মেনু সেভ করুন'
                  : 'Save Menu'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
