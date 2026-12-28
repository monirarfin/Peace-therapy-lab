import React, { useEffect, useState } from 'react';
import {
  Check,
  RotateCcw,
  Trash2,
  Type,
  Upload,
  Loader2,
  Info,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  BENGALI_FONT_PRESETS,
  DEFAULT_BN_BODY_FONT,
  DEFAULT_BN_DISPLAY_FONT,
  formatBytes,
  getCustomFontFamilyName,
  isCustomFontRegistered,
  loadAllPresetFontsForPreview,
  resolveFontLabel,
} from '../../lib/fontLoader';

type ApplyScope = 'both' | 'display' | 'body';
type UploadScope = 'both' | 'display' | 'body' | 'all';

export function FontManagerPanel() {
  const {
    lang,
    settings,
    uploadedFonts,
    fontsLoading,
    updateTypography,
    uploadCustomFont,
    deleteCustomFont,
  } = useApp();

  const [applyScope, setApplyScope] = useState<ApplyScope>('both');
  const [busyKey, setBusyKey] = useState<string | null>(null);

  // Upload form state
  const [fontName, setFontName] = useState('');
  const [uploadScope, setUploadScope] = useState<UploadScope>('both');
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const activeDisplay = settings.bnDisplayFont || DEFAULT_BN_DISPLAY_FONT;
  const activeBody = settings.bnBodyFont || DEFAULT_BN_BODY_FONT;
  const applyToEnglish = Boolean(settings.applyCustomToEnglish);

  // Lazily load Google preset fonts only when admin opens this tab for crisp previews
  useEffect(() => {
    loadAllPresetFontsForPreview();
  }, []);

  const applyPreset = async (key: string, scope: ApplyScope = applyScope) => {
    setBusyKey(key);
    try {
      if (scope === 'display') {
        await updateTypography({ bnDisplayFont: key });
      } else if (scope === 'body') {
        await updateTypography({ bnBodyFont: key });
      } else {
        await updateTypography({ bnDisplayFont: key, bnBodyFont: key });
      }
    } finally {
      setBusyKey(null);
    }
  };

  const handleToggleEnglish = async () => {
    setBusyKey('toggle-en');
    try {
      await updateTypography({ applyCustomToEnglish: !applyToEnglish });
    } finally {
      setBusyKey(null);
    }
  };

  const handleResetDefaults = async () => {
    setBusyKey('reset');
    try {
      await updateTypography({
        bnDisplayFont: DEFAULT_BN_DISPLAY_FONT,
        bnBodyFont: DEFAULT_BN_BODY_FONT,
        applyCustomToEnglish: false,
      });
    } finally {
      setBusyKey(null);
    }
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setUploadError('');
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploading(true);
    try {
      const result = await uploadCustomFont(file, fontName, uploadScope);
      if (!result.ok) {
        setUploadError(result.error || (lang === 'bn' ? 'আপলোড ব্যর্থ হয়েছে।' : 'Upload failed.'));
      } else {
        setFontName('');
      }
    } finally {
      setUploading(false);
    }
  };

  const displayLabel = resolveFontLabel(activeDisplay, uploadedFonts);
  const bodyLabel = resolveFontLabel(activeBody, uploadedFonts);
  const isDefault =
    activeDisplay === DEFAULT_BN_DISPLAY_FONT &&
    activeBody === DEFAULT_BN_BODY_FONT &&
    !applyToEnglish;

  return (
    <div className="space-y-6">
      {/* ---------- Live Preview ---------- */}
      <div className="p-5 rounded-2xl bg-[#F0F7FD] border border-[#BFDBFE] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#12366A]">
            <Type className="w-4 h-4 text-[#2563EB]" />
            <span>{lang === 'bn' ? 'লাইভ প্রিভিউ (বর্তমান ফন্ট)' : 'Live Preview'}</span>
          </div>
          {!isDefault && (
            <button
              type="button"
              disabled={busyKey === 'reset'}
              onClick={() => void handleResetDefaults()}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#2563EB] hover:text-[#1D4ED8] disabled:opacity-50 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {lang === 'bn' ? 'ডিফল্ট ফন্টে ফিরুন' : 'Reset Defaults'}
            </button>
          )}
        </div>

        <div className="p-4 rounded-xl bg-white border border-[#DCE7F2] space-y-2.5">
          <p
            className="text-xl sm:text-2xl font-bold text-[#12366A] leading-[1.35]"
            style={{ fontFamily: 'var(--font-bn-display)' }}
          >
            প্রতিটি শিশুর একটি নিজস্ব কণ্ঠস্বর আছে।
          </p>
          <p
            className="text-sm text-[#334863] leading-relaxed"
            style={{ fontFamily: 'var(--font-bn)' }}
          >
            পিস থেরাপি ল্যাব — বিশেষ চাহিদা সম্পন্ন শিশু ও তাদের অভিভাবকদের জন্য মানসিক শান্তি, সহানুভূতিশীল স্পিচ থেরাপি এবং বিকাশমূলক সহায়তার নিরাপদ আশ্রয়।
          </p>
          <div className="pt-1 flex flex-wrap items-center justify-between gap-3">
            <span
              className="inline-flex items-center px-3.5 py-1.5 rounded-lg bg-[#2563EB] text-white text-xs font-semibold"
              style={{ fontFamily: 'var(--font-bn-display)' }}
            >
              অ্যাপয়েন্টমেন্ট নিন
            </span>
            <div className="text-[11px] text-[#5F738D] space-x-2">
              <span>
                {lang === 'bn' ? 'শিরোনাম:' : 'Heading:'}{' '}
                <strong className="text-[#12366A]">{displayLabel}</strong>
              </span>
              <span>·</span>
              <span>
                {lang === 'bn' ? 'লেখা:' : 'Body:'}{' '}
                <strong className="text-[#12366A]">{bodyLabel}</strong>
              </span>
            </div>
          </div>
        </div>

        <label className="flex items-center gap-2.5 text-xs text-[#334863] pt-1 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={applyToEnglish}
            disabled={busyKey === 'toggle-en'}
            onChange={() => void handleToggleEnglish()}
            className="w-4 h-4 accent-[#2563EB] rounded cursor-pointer"
          />
          <span>
            {lang === 'bn'
              ? 'ইংরেজি লেখাতেও নির্বাচিত ফন্টটি ব্যবহার করুন (লোগোর Peace Therapy Lab লেখা অপরিবর্তিত থাকবে)'
              : 'Also apply active font to English copy (keeps brand logo wordmark unchanged)'}
          </span>
        </label>
      </div>

      {/* ---------- Custom Font Upload (Amar Bangla / .woff2 / .ttf / .otf) ---------- */}
      <div className="p-5 rounded-2xl border border-[#DCE7F2] bg-white space-y-4">
        <div className="space-y-1">
          <h3 className="text-sm font-bold text-[#12366A]">
            {lang === 'bn'
              ? 'কাস্টম ফন্ট আপলোড করুন (Amar Bangla সহ যেকোনো ফন্ট)'
              : 'Upload Custom Font (Amar Bangla or any Webfont)'}
          </h3>
          <div className="flex items-start gap-2 text-xs text-[#334863] bg-[#FFFBEB] border border-[#FDE68A] p-3 rounded-xl leading-relaxed">
            <Info className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5" />
            <span>
              {lang === 'bn'
                ? 'Amar Bangla গুগল ফন্টে সরাসরি নেই। তাই আপনার কাছে থাকা Amar Bangla (অথবা যেকোনো বাংলা/ইংরেজি) .woff2, .ttf বা .otf ফাইল আপলোড করলেই সেটি ক্লাউডে সেভ হয়ে সব ভিজিটরের জন্য পুরো ওয়েবসাইটে চালু হয়ে যাবে।'
                : 'Amar Bangla is not hosted on Google Fonts CDN. Upload its .woff2, .ttf, or .otf file once (max 2 MB) to apply it site-wide across all visitors and devices.'}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-[#334863] mb-1">
              {lang === 'bn' ? 'ফন্টের নাম (ঐচ্ছিক)' : 'Display Name (optional)'}
            </label>
            <input
              type="text"
              value={fontName}
              onChange={(e) => setFontName(e.target.value)}
              placeholder="Amar Bangla"
              maxLength={80}
              className="w-full min-h-[44px] px-3 rounded-xl border border-[#DCE7F2] bg-[#F8FBFE] text-sm text-[#12366A]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#334863] mb-1">
              {lang === 'bn' ? 'আপলোড করেই কোথায় চালু হবে?' : 'Apply automatically to'}
            </label>
            <select
              value={uploadScope}
              onChange={(e) => setUploadScope(e.target.value as UploadScope)}
              className="w-full min-h-[44px] px-3 rounded-xl border border-[#DCE7F2] bg-[#F8FBFE] text-sm text-[#12366A]"
            >
              <option value="both">
                {lang === 'bn' ? 'পুরো বাংলা ওয়েবসাইটে (শিরোনাম ও লেখা)' : 'All Bengali text (Headings & Body)'}
              </option>
              <option value="all">
                {lang === 'bn' ? 'বাংলা ও ইংরেজি সব লেখায়' : 'Entire site (Bengali & English)'}
              </option>
              <option value="display">
                {lang === 'bn' ? 'শুধু শিরোনাম ও বাটনে' : 'Headings & Buttons only'}
              </option>
              <option value="body">
                {lang === 'bn' ? 'শুধু প্যারাগ্রাফ/বডি লেখায়' : 'Body text only'}
              </option>
            </select>
          </div>
        </div>

        <label
          className={`flex items-center justify-center gap-2.5 w-full min-h-[52px] px-4 rounded-xl border-2 border-dashed transition-colors ${
            uploading
              ? 'border-[#93C5FD] bg-[#F0F7FD] text-[#2563EB] cursor-wait'
              : 'border-[#93C5FD] bg-[#F8FBFE] hover:border-[#2563EB] hover:bg-[#EFF6FF] text-[#12366A] cursor-pointer'
          }`}
        >
          {uploading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span className="text-sm font-medium">
                {lang === 'bn' ? 'ফন্ট আপলোড ও চালু হচ্ছে...' : 'Uploading & applying font...'}
              </span>
            </>
          ) : (
            <>
              <Upload className="w-4 h-4 text-[#2563EB]" />
              <span className="text-sm font-medium">
                {lang === 'bn'
                  ? 'ফন্ট ফাইল নির্বাচন করুন (.woff2, .ttf, .otf · সর্বোচ্চ ২ MB)'
                  : 'Choose font file (.woff2, .ttf, .otf · max 2 MB)'}
              </span>
            </>
          )}
          <input
            type="file"
            accept=".woff2,.ttf,.otf,font/woff2,font/ttf,font/otf,application/x-font-ttf,application/font-woff2"
            disabled={uploading}
            onChange={handleFileSelected}
            className="hidden"
          />
        </label>

        {uploadError && (
          <p className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] px-3 py-2 rounded-lg">
            {uploadError}
          </p>
        )}

        {/* Uploaded custom fonts list */}
        <div className="space-y-2 pt-1">
          <p className="text-xs font-semibold text-[#5F738D]">
            {lang === 'bn'
              ? `আপলোড করা ফন্টসমূহ (${uploadedFonts.length})`
              : `Uploaded Fonts (${uploadedFonts.length})`}
          </p>

          {fontsLoading ? (
            <p className="text-xs text-[#5F738D]">
              {lang === 'bn' ? 'লোড হচ্ছে...' : 'Loading uploaded fonts...'}
            </p>
          ) : uploadedFonts.length === 0 ? (
            <p className="text-xs text-[#94A3B8] border border-dashed border-[#DCE7F2] rounded-xl px-3 py-4 text-center">
              {lang === 'bn'
                ? 'এখনো কোনো কাস্টম ফন্ট আপলোড করা হয়নি।'
                : 'No custom fonts uploaded yet.'}
            </p>
          ) : (
            <div className="space-y-2.5">
              {uploadedFonts.map((font) => {
                const key = `custom:${font.id}`;
                const activeOnDisplay = activeDisplay === key;
                const activeOnBody = activeBody === key;
                const activeBoth = activeOnDisplay && activeOnBody;
                const confirming = confirmDeleteId === font.id;
                const registered = isCustomFontRegistered(font.id);

                return (
                  <div
                    key={font.id}
                    className={`p-3.5 rounded-xl border transition-colors ${
                      activeOnDisplay || activeOnBody
                        ? 'border-[#2563EB] bg-[#F8FBFF]'
                        : 'border-[#DCE7F2] bg-[#FCFEFF]'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p
                          className="text-sm font-bold text-[#12366A] truncate"
                          style={
                            registered
                              ? { fontFamily: `"${getCustomFontFamilyName(font.id)}", var(--font-bn)` }
                              : undefined
                          }
                        >
                          {font.name}
                        </p>
                        <p className="text-[11px] text-[#5F738D] tabular-nums mt-0.5 uppercase">
                          {font.format} · {formatBytes(font.byteSize)}
                          {activeBoth
                            ? lang === 'bn'
                              ? ' · পুরো সাইটে চালু'
                              : ' · Active (All)'
                            : activeOnDisplay
                              ? lang === 'bn'
                                ? ' · শিরোনামে চালু'
                                : ' · Active (Heading)'
                              : activeOnBody
                                ? lang === 'bn'
                                  ? ' · লেখায় চালু'
                                  : ' · Active (Body)'
                                : ''}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(confirming ? null : font.id)}
                        aria-label="Delete custom font"
                        className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#DC2626] hover:bg-[#FEE2E2] cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        disabled={busyKey === key}
                        onClick={() => void applyPreset(key, 'both')}
                        className={`px-3 py-1.5 min-h-[36px] rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                          activeBoth
                            ? 'bg-[#2563EB] text-white border-[#2563EB]'
                            : 'bg-white text-[#12366A] border-[#DCE7F2] hover:border-[#2563EB]'
                        }`}
                      >
                        {lang === 'bn' ? 'পুরো সাইটে' : 'Apply Both'}
                      </button>
                      <button
                        type="button"
                        disabled={busyKey === key}
                        onClick={() => void applyPreset(key, 'display')}
                        className={`px-3 py-1.5 min-h-[36px] rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                          activeOnDisplay && !activeOnBody
                            ? 'bg-[#2563EB] text-white border-[#2563EB]'
                            : 'bg-white text-[#334863] border-[#DCE7F2] hover:border-[#2563EB]'
                        }`}
                      >
                        {lang === 'bn' ? 'শুধু শিরোনাম' : 'Heading'}
                      </button>
                      <button
                        type="button"
                        disabled={busyKey === key}
                        onClick={() => void applyPreset(key, 'body')}
                        className={`px-3 py-1.5 min-h-[36px] rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                          activeOnBody && !activeOnDisplay
                            ? 'bg-[#2563EB] text-white border-[#2563EB]'
                            : 'bg-white text-[#334863] border-[#DCE7F2] hover:border-[#2563EB]'
                        }`}
                      >
                        {lang === 'bn' ? 'শুধু লেখা' : 'Body'}
                      </button>
                    </div>

                    {confirming && (
                      <div className="mt-3 pt-3 border-t border-[#FEE2E2] flex items-center justify-between gap-2">
                        <span className="text-xs text-[#991B1B]">
                          {lang === 'bn'
                            ? 'এই ফন্টটি স্থায়ীভাবে মুছে ফেলবেন?'
                            : 'Permanently delete this custom font?'}
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-3 py-1.5 rounded-lg border border-[#DCE7F2] text-xs font-medium text-[#334863] cursor-pointer"
                          >
                            {lang === 'bn' ? 'না' : 'Cancel'}
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await deleteCustomFont(font.id);
                              setConfirmDeleteId(null);
                            }}
                            className="px-3 py-1.5 rounded-lg bg-[#DC2626] text-white text-xs font-medium hover:bg-[#B91C1C] cursor-pointer"
                          >
                            {lang === 'bn' ? 'মুছুন' : 'Delete'}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* ---------- One-Click Built-in Bengali Google Fonts ---------- */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-[#12366A]">
            {lang === 'bn'
              ? 'এক ক্লিকে বাংলা ফন্ট পরিবর্তন করুন'
              : 'One-Click Bengali Google Fonts'}
          </h3>
          <div className="inline-flex p-1 rounded-lg bg-[#EEF5FB] text-xs self-start">
            {(
              [
                { id: 'both', bn: 'পুরো সাইট', en: 'Both' },
                { id: 'display', bn: 'শিরোনাম', en: 'Heading' },
                { id: 'body', bn: 'লেখা', en: 'Body' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setApplyScope(opt.id)}
                className={`px-3 py-1.5 rounded-md font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  applyScope === opt.id
                    ? 'bg-white text-[#12366A] shadow-xs'
                    : 'text-[#5F738D]'
                }`}
              >
                {lang === 'bn' ? opt.bn : opt.en}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {BENGALI_FONT_PRESETS.map((preset) => {
            const isSelected =
              applyScope === 'both'
                ? activeDisplay === preset.key && activeBody === preset.key
                : applyScope === 'display'
                  ? activeDisplay === preset.key
                  : activeBody === preset.key;
            const isUsedSomewhere =
              activeDisplay === preset.key || activeBody === preset.key;
            const busy = busyKey === preset.key;

            return (
              <button
                key={preset.key}
                type="button"
                disabled={busy}
                onClick={() => void applyPreset(preset.key)}
                className={`text-left p-4 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between gap-2 ${
                  isSelected
                    ? 'border-[#2563EB] bg-[#EFF6FF] ring-1 ring-[#2563EB]/20'
                    : isUsedSomewhere
                      ? 'border-[#93C5FD] bg-[#F8FBFF] hover:border-[#2563EB]'
                      : 'border-[#DCE7F2] bg-white hover:border-[#2563EB]'
                }`}
              >
                <div className="flex items-start justify-between gap-2 w-full">
                  <div className="min-w-0">
                    <p
                      className="text-base font-bold text-[#12366A] truncate"
                      style={{ fontFamily: `"${preset.family}", "Mina", sans-serif` }}
                    >
                      পিস থেরাপি ল্যাব
                    </p>
                    <p className="text-xs font-semibold text-[#2563EB] mt-0.5">
                      {preset.label}
                    </p>
                  </div>
                  <div className="shrink-0">
                    {busy ? (
                      <Loader2 className="w-4 h-4 text-[#2563EB] animate-spin" />
                    ) : isSelected ? (
                      <span className="w-5 h-5 rounded-full bg-[#2563EB] text-white flex items-center justify-center">
                        <Check className="w-3 h-3" />
                      </span>
                    ) : null}
                  </div>
                </div>
                <p
                  className="text-xs text-[#5F738D] leading-snug"
                  style={{ fontFamily: `"${preset.family}", "Mina", sans-serif` }}
                >
                  {lang === 'bn' ? preset.descBn : preset.descEn}
                </p>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
