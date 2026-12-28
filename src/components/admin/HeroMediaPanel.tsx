import React, { useEffect, useState } from 'react';
import {
  Image as ImageIcon,
  Info,
  Loader2,
  Monitor,
  RotateCcw,
  Save,
  Smartphone,
  Tablet,
  Trash2,
  Upload,
  Video,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  DEFAULT_HERO_MEDIA_CONFIG,
  extractYouTubeVideoId,
  hasCustomHeroImages,
  HERO_DEVICE_SPECS,
  normalizeHeroMediaConfig,
} from '../../lib/heroMedia';
import { formatBytes } from '../../lib/fontLoader';
import type {
  HeroDeviceKey,
  HeroMediaConfig,
  HeroObjectFit,
  HeroObjectPosition,
} from '../../types';
import { HeroMediaStage } from '../sections/HeroMediaStage';

const DEVICES: HeroDeviceKey[] = ['desktop', 'tablet', 'mobile'];

export function HeroMediaPanel() {
  const {
    lang,
    heroMedia,
    resolveHeroImage,
    saveHeroMedia,
    uploadHeroDeviceImage,
    clearHeroDeviceImage,
  } = useApp();

  const [draft, setDraft] = useState<HeroMediaConfig>(() =>
    normalizeHeroMediaConfig(heroMedia),
  );
  const [activeDevice, setActiveDevice] = useState<HeroDeviceKey>('desktop');
  const [ytInput, setYtInput] = useState(() => heroMedia.youtubeVideoId || '');
  const [saving, setSaving] = useState(false);
  const [uploadingSlot, setUploadingSlot] = useState<HeroDeviceKey | null>(null);
  const [uploadError, setUploadError] = useState('');
  const [uploadSummary, setUploadSummary] = useState<
    Partial<Record<HeroDeviceKey, string>>
  >({});
  const [confirmResetAll, setConfirmResetAll] = useState(false);

  useEffect(() => {
    const normalized = normalizeHeroMediaConfig(heroMedia);
    setDraft(normalized);
    setYtInput(normalized.youtubeVideoId || '');
  }, [heroMedia]);

  const parsedYtId = extractYouTubeVideoId(ytInput);
  const ytHasError = ytInput.trim().length > 0 && !parsedYtId;

  const updateSlot = (
    slot: HeroDeviceKey,
    patch: Partial<HeroMediaConfig['desktop']>,
  ) => {
    setDraft((prev) => ({
      ...prev,
      [slot]: {
        ...prev[slot],
        ...patch,
      },
    }));
  };

  const handleYouTubeInput = (val: string) => {
    setYtInput(val);
    const id = extractYouTubeVideoId(val);
    setDraft((prev) => ({ ...prev, youtubeVideoId: id }));
  };

  const handleFileUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    slot: HeroDeviceKey,
  ) => {
    setUploadError('');
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploadingSlot(slot);
    try {
      const res = await uploadHeroDeviceImage(file, slot);
      if (!res.ok || !res.imageSource) {
        setUploadError(
          res.error || (lang === 'bn' ? 'আপলোড ব্যর্থ হয়েছে।' : 'Upload failed.'),
        );
        return;
      }
      updateSlot(slot, { imageSource: res.imageSource });
      if (res.width && res.height && res.approxBytes) {
        setUploadSummary((prev) => ({
          ...prev,
          [slot]: `${res.width}×${res.height} px · ${formatBytes(res.approxBytes || 0)}`,
        }));
      }
    } finally {
      setUploadingSlot(null);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (draft.mode === 'youtube' && !draft.youtubeVideoId) {
      setUploadError(
        lang === 'bn'
          ? 'ভিডিও মোডের জন্য একটি সঠিক ইউটিউব লিংক বা ভিডিও ID দিন।'
          : 'Please enter a valid YouTube URL or 11-character video ID.',
      );
      return;
    }
    setUploadError('');
    setSaving(true);
    try {
      await saveHeroMedia(draft);
    } finally {
      setSaving(false);
    }
  };

  const handleResetToDefault = async () => {
    setSaving(true);
    try {
      await saveHeroMedia(DEFAULT_HERO_MEDIA_CONFIG);
      setUploadSummary({});
      setConfirmResetAll(false);
    } finally {
      setSaving(false);
    }
  };

  const slotSpec = HERO_DEVICE_SPECS[activeDevice];
  const slotData = draft[activeDevice];
  const usingDefaultGallery =
    draft.mode === 'images' && !hasCustomHeroImages(draft);

  const previewWidthClass =
    activeDevice === 'mobile'
      ? 'max-w-[300px]'
      : activeDevice === 'tablet'
        ? 'max-w-[460px]'
        : 'max-w-full';

  const DeviceIcon =
    activeDevice === 'mobile'
      ? Smartphone
      : activeDevice === 'tablet'
        ? Tablet
        : Monitor;

  return (
    <form onSubmit={handleSave} className="space-y-6">
      {/* ---------- Mode Switcher ---------- */}
      <div className="space-y-2">
        <label className="block text-xs font-semibold text-[#12366A]">
          {lang === 'bn' ? 'হিরো মিডিয়ার ধরন' : 'Hero Media Type'}
        </label>
        <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#EEF5FB]">
          <button
            type="button"
            onClick={() => setDraft((prev) => ({ ...prev, mode: 'images' }))}
            className={`inline-flex items-center justify-center gap-2 min-h-[42px] px-3 rounded-lg text-xs sm:text-sm font-medium transition-all cursor-pointer whitespace-nowrap ${
              draft.mode === 'images'
                ? 'bg-white text-[#12366A] shadow-xs'
                : 'text-[#5F738D] hover:text-[#12366A]'
            }`}
          >
            <ImageIcon className="w-4 h-4 text-[#2563EB] shrink-0" />
            {lang === 'bn' ? 'ডিভাইস ছবি ও সাইজ' : 'Responsive Images'}
          </button>
          <button
            type="button"
            onClick={() => setDraft((prev) => ({ ...prev, mode: 'youtube' }))}
            className={`inline-flex items-center justify-center gap-2 min-h-[42px] px-3 rounded-lg text-xs sm:text-sm font-medium transition-all cursor-pointer whitespace-nowrap ${
              draft.mode === 'youtube'
                ? 'bg-white text-[#12366A] shadow-xs'
                : 'text-[#5F738D] hover:text-[#12366A]'
            }`}
          >
            <Video className="w-4 h-4 text-[#2563EB] shrink-0" />
            {lang === 'bn' ? 'ইউটিউব ভিডিও' : 'YouTube Video'}
          </button>
        </div>
      </div>

      {/* ---------- Device Breakpoint Selector & Live Preview ---------- */}
      <div className="p-4 rounded-2xl bg-[#F0F7FD] border border-[#BFDBFE] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-semibold text-[#12366A] inline-flex items-center gap-1.5">
            <DeviceIcon className="w-4 h-4 text-[#2563EB]" />
            {lang === 'bn' ? 'ডিভাইস অনুযায়ী লাইভ প্রিভিউ' : 'Live Device Preview'}
          </p>
          <div className="inline-flex p-0.5 rounded-lg bg-white border border-[#DCE7F2] text-xs">
            {DEVICES.map((dev) => {
              const Icon =
                dev === 'mobile' ? Smartphone : dev === 'tablet' ? Tablet : Monitor;
              return (
                <button
                  key={dev}
                  type="button"
                  onClick={() => setActiveDevice(dev)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    activeDevice === dev
                      ? 'bg-[#2563EB] text-white'
                      : 'text-[#5F738D] hover:text-[#12366A]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {dev === 'desktop'
                      ? lang === 'bn'
                        ? 'ডেস্কটপ'
                        : 'Desktop'
                      : dev === 'tablet'
                        ? lang === 'bn'
                          ? 'ট্যাব'
                          : 'Tablet'
                        : lang === 'bn'
                          ? 'মোবাইল'
                          : 'Mobile'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex justify-center overflow-hidden">
          <div className={`w-full ${previewWidthClass} transition-all duration-300`}>
            <HeroMediaStage
              config={draft}
              resolveImage={resolveHeroImage}
              lang={lang}
              forcedDevice={activeDevice}
              isPreview
            />
          </div>
        </div>

        <p className="text-[11px] text-[#5F738D] text-center tabular-nums">
          {lang === 'bn' ? slotSpec.labelBn : slotSpec.labelEn} ({slotSpec.rangeBn}) ·{' '}
          {lang === 'bn' ? 'হাইট:' : 'Height:'}{' '}
          <strong className="text-[#12366A]">{slotData.heightPx} px</strong>
          {usingDefaultGallery &&
            (lang === 'bn'
              ? ' · ছবি না দিলে ডিফল্ট ৩-স্লাইড গ্যালারি দেখাবে'
              : ' · Defaults to 3-slide gallery until custom images are set')}
        </p>
      </div>

      {/* ---------- YouTube Video Settings ---------- */}
      {draft.mode === 'youtube' && (
        <div className="p-4 sm:p-5 rounded-2xl border border-[#DCE7F2] bg-white space-y-4">
          <h3 className="text-sm font-bold text-[#12366A]">
            {lang === 'bn'
              ? 'ইউটিউব অটোপ্লে ভিডিও সেটিংস'
              : 'YouTube Autoplay Video Settings'}
          </h3>

          <div className="flex items-start gap-2 text-xs text-[#334863] bg-[#FFFBEB] border border-[#FDE68A] p-3 rounded-xl leading-relaxed">
            <Info className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5" />
            <span>
              {lang === 'bn'
                ? 'ক্লিন প্রিমিয়াম ভিউয়ের জন্য privacy-enhanced embed (controls=0, pointer-events বন্ধ, safe edge zoom) ব্যবহার করা হয়েছে এবং সাউন্ড/বিরতির জন্য নিচে কাস্টম বাটন থাকবে। YouTube-এর নীতিমালার কারণে পজ/হোভারে মাঝে মাঝে সূক্ষ্ম ব্র্যান্ডিং দেখাতে পারে।'
                : 'Uses privacy-enhanced YouTube embed with controls hidden, subtle overscan framing, and custom Mute/Play buttons. Due to YouTube policies, minimal attribution may still appear on pause/load.'}
            </span>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#334863] mb-1">
              {lang === 'bn'
                ? 'ইউটিউব ভিডিও লিংক অথবা ১১-অক্ষরের Video ID'
                : 'YouTube Video URL or 11-Character ID'}
            </label>
            <input
              type="text"
              value={ytInput}
              onChange={(e) => handleYouTubeInput(e.target.value)}
              placeholder="https://www.youtube.com/watch?v=..."
              className="w-full min-h-[44px] px-3 rounded-xl border border-[#DCE7F2] bg-[#F8FBFE] text-sm text-[#12366A]"
            />
            {ytHasError && (
              <p className="text-xs text-[#B91C1C] mt-1">
                {lang === 'bn'
                  ? 'সঠিক YouTube URL দিন (যেমন: youtu.be/... বা youtube.com/watch?v=...)।'
                  : 'Enter a valid YouTube link (watch?v=, youtu.be/, or shorts/).'}
              </p>
            )}
            {parsedYtId && (
              <p className="text-xs text-[#15803D] mt-1 tabular-nums">
                {lang === 'bn' ? `ভিডিও ID শনাক্ত হয়েছে: ${parsedYtId}` : `Detected Video ID: ${parsedYtId}`}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-[#334863]">
            <label className="flex items-center gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={draft.youtubeAutoplay}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, youtubeAutoplay: e.target.checked }))
                }
                className="w-4 h-4 accent-[#2563EB]"
              />
              <span>
                {lang === 'bn'
                  ? 'মিউট অবস্থায় অটো চলবে (Autoplay)'
                  : 'Autoplay muted on load'}
              </span>
            </label>
            <label className="flex items-center gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={draft.youtubeLoop}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, youtubeLoop: e.target.checked }))
                }
                className="w-4 h-4 accent-[#2563EB]"
              />
              <span>
                {lang === 'bn' ? 'বারবার লুপ হবে (Loop)' : 'Loop continuously'}
              </span>
            </label>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[#334863]">
                {lang === 'bn'
                  ? 'কিনারা ক্রপ জুম (YouTube লোগো আড়াল করতে)'
                  : 'Edge Crop Zoom (helps hide resting chrome)'}
              </span>
              <span className="font-semibold text-[#12366A] tabular-nums">
                {draft.youtubeOverscan.toFixed(2)}×
              </span>
            </div>
            <input
              type="range"
              min={1.0}
              max={1.35}
              step={0.01}
              value={draft.youtubeOverscan}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  youtubeOverscan: Number(e.target.value),
                }))
              }
              className="w-full accent-[#2563EB]"
            />
          </div>
        </div>
      )}

      {/* ---------- Active Device Image & Pixel Height Editor ---------- */}
      <div className="p-4 sm:p-5 rounded-2xl border border-[#DCE7F2] bg-white space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[#12366A]">
              {lang === 'bn'
                ? `${slotSpec.labelBn} — ছবি ও পিক্সেল সাইজ`
                : `${slotSpec.labelEn} — Image & Height`}
            </h3>
            <p className="text-xs text-[#5F738D] mt-0.5 tabular-nums">
              {slotSpec.rangeBn} · {lang === 'bn' ? 'প্রস্তাবিত সাইজ:' : 'Recommended:'}{' '}
              {slotSpec.recPx}
              {draft.mode === 'youtube' &&
                (lang === 'bn'
                  ? ' (ভিডিও লোডের সময় পোস্টার হিসেবে দেখাবে)'
                  : ' (used as fast video poster)')}
            </p>
          </div>
        </div>

        {/* Upload or paste HTTPS URL */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-xs sm:text-sm font-medium text-[#1D4ED8] hover:bg-[#DBEAFE] cursor-pointer">
              {uploadingSlot === activeDevice ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  {lang === 'bn' ? 'অপ্টিমাইজ হচ্ছে...' : 'Optimizing...'}
                </>
              ) : (
                <>
                  <Upload className="w-4 h-4" />
                  {lang === 'bn'
                    ? `${slotSpec.labelBn} ছবি আপলোড করুন`
                    : `Upload ${slotSpec.labelEn} Image`}
                </>
              )}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                disabled={uploadingSlot !== null}
                onChange={(e) => void handleFileUpload(e, activeDevice)}
                className="hidden"
              />
            </label>

            {slotData.imageSource && (
              <button
                type="button"
                onClick={async () => {
                  if (slotData.imageSource.startsWith('asset:')) {
                    await clearHeroDeviceImage(activeDevice);
                  } else {
                    updateSlot(activeDevice, { imageSource: '' });
                  }
                  setUploadSummary((prev) => ({ ...prev, [activeDevice]: undefined }));
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[44px] rounded-xl border border-[#FEE2E2] text-xs font-medium text-[#B91C1C] hover:bg-[#FEF2F2] cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                {lang === 'bn' ? 'ছবি সরান' : 'Remove'}
              </button>
            )}
          </div>

          {uploadSummary[activeDevice] && (
            <p className="text-xs text-[#15803D] tabular-nums">
              {lang === 'bn' ? 'আপলোড সম্পন্ন:' : 'Ready:'} {uploadSummary[activeDevice]}
            </p>
          )}

          <input
            type="text"
            value={slotData.imageSource.startsWith('asset:') ? '' : slotData.imageSource}
            onChange={(e) => updateSlot(activeDevice, { imageSource: e.target.value })}
            placeholder={
              slotData.imageSource.startsWith('asset:')
                ? lang === 'bn'
                  ? 'আপলোড করা ছবি সংরক্ষিত আছে (URL দিতে চাইলে এখানে পেস্ট করুন)'
                  : 'Uploaded image active (paste URL to replace)'
                : lang === 'bn'
                  ? 'অথবা সরাসরি ছবির URL পেস্ট করুন (https://...)'
                  : 'Or paste direct image URL (https://...)'
            }
            className="w-full min-h-[42px] px-3 rounded-xl border border-[#DCE7F2] bg-[#F8FBFE] text-xs text-[#12366A]"
          />
        </div>

        {/* Pixel height + Fit + Focal position */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
          <div className="sm:col-span-3 space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <label className="font-medium text-[#334863]">
                {lang === 'bn' ? 'ফ্রেম হাইট (পিক্সেল)' : 'Frame Height (px)'}
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  min={slotSpec.minH}
                  max={slotSpec.maxH}
                  value={slotData.heightPx}
                  onChange={(e) =>
                    updateSlot(activeDevice, {
                      heightPx: Math.max(
                        slotSpec.minH,
                        Math.min(slotSpec.maxH, Number(e.target.value) || slotSpec.defaultH),
                      ),
                    })
                  }
                  className="w-20 min-h-[34px] px-2 rounded-lg border border-[#DCE7F2] bg-[#F8FBFE] text-xs font-semibold text-[#12366A] text-right tabular-nums"
                />
                <span className="text-[#5F738D]">px</span>
              </div>
            </div>
            <input
              type="range"
              min={slotSpec.minH}
              max={slotSpec.maxH}
              step={5}
              value={slotData.heightPx}
              onChange={(e) =>
                updateSlot(activeDevice, { heightPx: Number(e.target.value) })
              }
              className="w-full accent-[#2563EB]"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-[#334863] mb-1">
              {lang === 'bn' ? 'ছবি ফিট ধরন' : 'Image Fit'}
            </label>
            <select
              value={slotData.objectFit}
              onChange={(e) =>
                updateSlot(activeDevice, {
                  objectFit: e.target.value as HeroObjectFit,
                })
              }
              className="w-full min-h-[42px] px-3 rounded-xl border border-[#DCE7F2] bg-[#F8FBFE] text-xs text-[#12366A]"
            >
              <option value="cover">
                {lang === 'bn' ? 'Cover (পুরো ফ্রেম ভরাট)' : 'Cover (Fill frame)'}
              </option>
              <option value="contain">
                {lang === 'bn'
                  ? 'Contain (পোস্টার/লোগো না কেটে পুরোটা)'
                  : 'Contain (Show full poster)'}
              </option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#334863] mb-1">
              {lang === 'bn' ? 'ফোকাস অবস্থান' : 'Focal Area'}
            </label>
            <select
              value={slotData.objectPosition}
              onChange={(e) =>
                updateSlot(activeDevice, {
                  objectPosition: e.target.value as HeroObjectPosition,
                })
              }
              className="w-full min-h-[42px] px-3 rounded-xl border border-[#DCE7F2] bg-[#F8FBFE] text-xs text-[#12366A]"
            >
              <option value="center">{lang === 'bn' ? 'মাঝখানে' : 'Center'}</option>
              <option value="top">{lang === 'bn' ? 'উপরে (মুখ)' : 'Top'}</option>
              <option value="bottom">{lang === 'bn' ? 'নিচে' : 'Bottom'}</option>
            </select>
          </div>
        </div>
      </div>

      {/* ---------- Optional Caption Overlay ---------- */}
      <div className="p-4 rounded-2xl border border-[#DCE7F2] bg-white space-y-3">
        <label className="flex items-center gap-2.5 text-xs font-semibold text-[#12366A] cursor-pointer select-none">
          <input
            type="checkbox"
            checked={draft.showCaptionOverlay}
            onChange={(e) =>
              setDraft((prev) => ({
                ...prev,
                showCaptionOverlay: e.target.checked,
              }))
            }
            className="w-4 h-4 accent-[#2563EB]"
          />
          <span>
            {lang === 'bn'
              ? 'ছবি/ভিডিওর নিচে শিরোনাম ও ক্যাপশন দেখান'
              : 'Show subtle caption overlay on hero media'}
          </span>
        </label>

        {draft.showCaptionOverlay && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <input
              type="text"
              value={draft.captionTitleBn}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, captionTitleBn: e.target.value }))
              }
              placeholder="শিরোনাম (বাংলা)"
              maxLength={120}
              className="w-full min-h-[40px] px-3 rounded-lg border border-[#DCE7F2] bg-[#F8FBFE] text-xs text-[#12366A]"
            />
            <input
              type="text"
              value={draft.captionTitleEn}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, captionTitleEn: e.target.value }))
              }
              placeholder="Caption Title (English)"
              maxLength={120}
              className="w-full min-h-[40px] px-3 rounded-lg border border-[#DCE7F2] bg-[#F8FBFE] text-xs text-[#12366A]"
            />
            <input
              type="text"
              value={draft.captionSubtitleBn}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, captionSubtitleBn: e.target.value }))
              }
              placeholder="সংক্ষিপ্ত বিবরণ (বাংলা)"
              maxLength={240}
              className="w-full min-h-[40px] px-3 rounded-lg border border-[#DCE7F2] bg-[#F8FBFE] text-xs text-[#12366A]"
            />
            <input
              type="text"
              value={draft.captionSubtitleEn}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, captionSubtitleEn: e.target.value }))
              }
              placeholder="Short Subtitle (English)"
              maxLength={240}
              className="w-full min-h-[40px] px-3 rounded-lg border border-[#DCE7F2] bg-[#F8FBFE] text-xs text-[#12366A]"
            />
          </div>
        )}
      </div>

      {uploadError && (
        <p className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] px-3.5 py-2.5 rounded-xl">
          {uploadError}
        </p>
      )}

      {/* ---------- Save / Reset Actions ---------- */}
      <div className="space-y-3">
        <button
          type="submit"
          disabled={saving || uploadingSlot !== null}
          className="w-full inline-flex items-center justify-center gap-2 min-h-[48px] rounded-xl bg-[#2563EB] text-white text-sm font-semibold hover:bg-[#1D4ED8] disabled:opacity-60 cursor-pointer"
        >
          {saving ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Save className="w-4 h-4" />
          )}
          {saving
            ? lang === 'bn'
              ? 'সংরক্ষণ হচ্ছে...'
              : 'Saving...'
            : lang === 'bn'
              ? 'হিরো মিডিয়া সংরক্ষণ ও প্রকাশ করুন'
              : 'Save & Publish Hero Media'}
        </button>

        {!confirmResetAll ? (
          <button
            type="button"
            onClick={() => setConfirmResetAll(true)}
            className="w-full inline-flex items-center justify-center gap-1.5 min-h-[40px] rounded-xl border border-[#DCE7F2] text-xs font-medium text-[#5F738D] hover:text-[#12366A] hover:bg-[#F8FBFE] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            {lang === 'bn'
              ? 'ডিফল্ট ৩-স্লাইড গ্যালারিতে ফিরুন'
              : 'Reset to Default 3-Slide Gallery'}
          </button>
        ) : (
          <div className="p-3 rounded-xl border border-[#FEE2E2] bg-[#FEF2F2] flex items-center justify-between gap-2">
            <span className="text-xs text-[#991B1B]">
              {lang === 'bn'
                ? 'ডিফল্ট গ্যালারিতে ফিরতে চান?'
                : 'Reset hero back to default gallery?'}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmResetAll(false)}
                className="px-3 py-1.5 rounded-lg border border-[#DCE7F2] bg-white text-xs text-[#334863] cursor-pointer"
              >
                {lang === 'bn' ? 'না' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={() => void handleResetToDefault()}
                className="px-3 py-1.5 rounded-lg bg-[#DC2626] text-white text-xs font-medium cursor-pointer"
              >
                {lang === 'bn' ? 'রিসেট করুন' : 'Reset'}
              </button>
            </div>
          </div>
        )}
      </div>
    </form>
  );
}
