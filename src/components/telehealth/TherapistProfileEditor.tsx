import React, { useRef, useState } from 'react';
import { Camera, Save, Trash2, Upload } from 'lucide-react';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useApp } from '../../context/AppContext';
import { compressProfileImage, isSafeAvatarUrl } from '../../lib/telehealth';
import type { TherapistProfile } from '../../types';

export function TherapistProfileEditor({
  therapist,
  onUpdated,
}: {
  therapist: TherapistProfile;
  onUpdated: (next: TherapistProfile) => void;
}) {
  const { lang, user, notify } = useApp();
  const fileRef = useRef<HTMLInputElement | null>(null);

  const [photoUrl, setPhotoUrl] = useState(therapist.photoUrl || '');
  const [bioBn, setBioBn] = useState(therapist.bioBn || '');
  const [bioEn, setBioEn] = useState(therapist.bioEn || '');
  const [availabilityBn, setAvailabilityBn] = useState(therapist.availabilityBn || '');
  const [availabilityEn, setAvailabilityEn] = useState(therapist.availabilityEn || '');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    try {
      const compressed = await compressProfileImage(file);
      setPhotoUrl(compressed);
      notify(
        lang === 'bn'
          ? 'ছবি প্রস্তুত হয়েছে। নিচে “প্রোফাইল সেভ করুন” বাটনে ক্লিক করুন।'
          : 'Photo ready. Click “Save Profile” below to publish.',
        'info',
      );
    } catch (err) {
      const code = err instanceof Error ? err.message : '';
      notify(
        code === 'FILE_TOO_LARGE'
          ? lang === 'bn'
            ? 'ছবি সর্বোচ্চ ৫ MB হতে পারে।'
            : 'Image must be under 5 MB.'
          : lang === 'bn'
            ? 'ছবিটি প্রসেস করা যায়নি। JPG/PNG/WebP দিন।'
            : 'Could not process image. Use JPG, PNG, or WebP.',
        'error',
      );
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const cleanPhoto = photoUrl.trim();
    if (cleanPhoto && !isSafeAvatarUrl(cleanPhoto)) {
      notify(
        lang === 'bn'
          ? 'সঠিক https:// ছবির লিংক দিন অথবা ফোন/কম্পিউটার থেকে আপলোড করুন।'
          : 'Use a valid https:// image URL or upload an image file.',
        'error',
      );
      return;
    }

    setSaving(true);
    try {
      const payload = {
        photoUrl: cleanPhoto,
        bioBn: bioBn.trim().slice(0, 800),
        bioEn: bioEn.trim().slice(0, 800),
        availabilityBn: availabilityBn.trim().slice(0, 160),
        availabilityEn: availabilityEn.trim().slice(0, 160),
        therapistUid: therapist.therapistUid || user.uid,
        updatedAt: serverTimestamp(),
        updatedBy: user.uid,
      };
      await updateDoc(doc(db, 'therapists', therapist.id), payload);
      onUpdated({
        ...therapist,
        photoUrl: payload.photoUrl,
        bioBn: payload.bioBn,
        bioEn: payload.bioEn,
        availabilityBn: payload.availabilityBn,
        availabilityEn: payload.availabilityEn,
        therapistUid: payload.therapistUid,
      });
      notify(
        lang === 'bn'
          ? 'আপনার প্রোফাইল ও প্রোফাইল ছবি সফলভাবে আপডেট হয়েছে!'
          : 'Your profile and photo have been saved!',
        'success',
      );
    } catch {
      notify(
        lang === 'bn' ? 'প্রোফাইল সেভ করা যায়নি। আবার চেষ্টা করুন।' : 'Could not save profile.',
        'error',
      );
    } finally {
      setSaving(false);
    }
  };

  const previewValid = Boolean(photoUrl && isSafeAvatarUrl(photoUrl));

  return (
    <form
      onSubmit={handleSave}
      className="bg-white border border-[#DCE7F2] rounded-3xl p-6 space-y-5 max-w-2xl"
    >
      <div className="flex flex-wrap items-center gap-5">
        <div className="relative w-24 h-24 rounded-3xl overflow-hidden bg-[#EFF6FF] border border-[#BFDBFE] flex items-center justify-center shrink-0">
          {previewValid ? (
            <img
              src={photoUrl}
              alt={therapist.nameBn || therapist.nameEn}
              className="w-full h-full object-cover"
            />
          ) : (
            <span className="text-3xl font-bold text-[#2563EB]">
              {(lang === 'bn' ? therapist.nameBn : therapist.nameEn).slice(0, 1) || 'T'}
            </span>
          )}
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={uploading}
            className="absolute bottom-1.5 right-1.5 w-8 h-8 rounded-xl bg-[#2563EB] text-white flex items-center justify-center shadow hover:bg-[#1D4ED8] cursor-pointer"
            title={lang === 'bn' ? 'ছবি পরিবর্তন' : 'Change photo'}
          >
            <Camera className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2 min-w-0 flex-1">
          <h3 className="text-base font-bold text-[#12366A]">
            {lang === 'bn' ? therapist.nameBn : therapist.nameEn}
          </h3>
          <p className="text-xs text-[#2563EB] font-medium">
            {lang === 'bn' ? therapist.specialtyBn : therapist.specialtyEn}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => void handleFileChange(e)}
              className="hidden"
            />
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-medium cursor-pointer disabled:opacity-60"
            >
              <Upload className="w-3.5 h-3.5" />
              {uploading
                ? lang === 'bn'
                  ? 'প্রসেস হচ্ছে...'
                  : 'Uploading...'
                : lang === 'bn'
                  ? 'ছবি আপলোড করুন'
                  : 'Upload Photo'}
            </button>
            {photoUrl && (
              <button
                type="button"
                onClick={() => setPhotoUrl('')}
                className="inline-flex items-center gap-1 px-3 py-2 min-h-[38px] rounded-xl bg-[#FEE2E2] text-[#DC2626] text-xs font-medium hover:bg-[#FECACA] cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                {lang === 'bn' ? 'ছবি মুছুন' : 'Remove'}
              </button>
            )}
          </div>
          <p className="text-[11px] text-[#5F738D]">
            {lang === 'bn'
              ? 'JPG, PNG বা WebP (স্বয়ংক্রিয়ভাবে ২৫৬×২৫৬ সাইজে অপ্টিমাইজ হবে)।'
              : 'JPG, PNG, or WebP (auto-cropped and compressed to 256×256).'}
          </p>
        </div>
      </div>

      <div>
        <label className="block text-xs font-medium text-[#334863] mb-1">
          {lang === 'bn'
            ? 'অথবা ছবির সরাসরি লিংক (https://...) — ঐচ্ছিক'
            : 'Or paste an https:// image URL — optional'}
        </label>
        <input
          type="text"
          value={photoUrl.startsWith('data:') ? '' : photoUrl}
          onChange={(e) => setPhotoUrl(e.target.value)}
          placeholder="https://example.com/doctor-photo.jpg"
          className="w-full min-h-[42px] px-3 rounded-xl border border-[#DCE7F2] text-xs text-[#12366A]"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-medium text-[#334863] mb-1">
            {lang === 'bn' ? 'পরিচিতি (বাংলা)' : 'Bio (Bangla)'}
          </label>
          <textarea
            rows={3}
            maxLength={800}
            value={bioBn}
            onChange={(e) => setBioBn(e.target.value)}
            className="w-full p-3 rounded-xl border border-[#DCE7F2] text-xs text-[#12366A]"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#334863] mb-1">
            {lang === 'bn' ? 'পরিচিতি (English)' : 'Bio (English)'}
          </label>
          <textarea
            rows={3}
            maxLength={800}
            value={bioEn}
            onChange={(e) => setBioEn(e.target.value)}
            className="w-full p-3 rounded-xl border border-[#DCE7F2] text-xs text-[#12366A]"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#334863] mb-1">
            {lang === 'bn' ? 'সময়সূচি (বাংলা)' : 'Availability (Bangla)'}
          </label>
          <input
            type="text"
            maxLength={160}
            value={availabilityBn}
            onChange={(e) => setAvailabilityBn(e.target.value)}
            className="w-full min-h-[42px] px-3 rounded-xl border border-[#DCE7F2] text-xs text-[#12366A]"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#334863] mb-1">
            {lang === 'bn' ? 'সময়সূচি (English)' : 'Availability (English)'}
          </label>
          <input
            type="text"
            maxLength={160}
            value={availabilityEn}
            onChange={(e) => setAvailabilityEn(e.target.value)}
            className="w-full min-h-[42px] px-3 rounded-xl border border-[#DCE7F2] text-xs text-[#12366A]"
          />
        </div>
      </div>

      <button
        type="submit"
        disabled={saving}
        className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-medium disabled:opacity-60 cursor-pointer"
      >
        <Save className="w-4 h-4" />
        {saving
          ? lang === 'bn'
            ? 'সেভ হচ্ছে...'
            : 'Saving...'
          : lang === 'bn'
            ? 'প্রোফাইল সেভ করুন'
            : 'Save Profile'}
      </button>
    </form>
  );
}
