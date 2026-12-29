import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Edit3,
  ExternalLink,
  Plus,
  Send,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useApp } from '../../context/AppContext';
import { getYouTubeEmbedUrl, isSafeHttpsUrl } from '../../lib/telehealth';
import type {
  HomeExercise,
  HomeExerciseCategory,
  TelehealthSession,
  TherapistProfile,
} from '../../types';

const CATEGORIES: { value: HomeExerciseCategory; bn: string; en: string }[] = [
  { value: 'speech', bn: 'স্পিচ ও ভাষা', en: 'Speech' },
  { value: 'sensory', bn: 'সেন্সরি', en: 'Sensory' },
  { value: 'motor', bn: 'ফাইন মোটর', en: 'Fine Motor' },
  { value: 'behavior', bn: 'বিহেভিয়ার', en: 'Behavior' },
  { value: 'social', bn: 'সোশ্যাল স্কিল', en: 'Social' },
];

export function ExerciseLibraryPanel({
  therapist,
  sessions,
}: {
  therapist: TherapistProfile | null;
  sessions: TelehealthSession[];
}) {
  const { lang, user, notify } = useApp();
  const [exercises, setExercises] = useState<HomeExercise[]>([]);
  const [loading, setLoading] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState<'all' | HomeExerciseCategory>('all');

  const [editing, setEditing] = useState<HomeExercise | null>(null);
  const [saving, setSaving] = useState(false);

  // Send-to-patient modal
  const [assigning, setAssigning] = useState<HomeExercise | null>(null);
  const [targetSessionId, setTargetSessionId] = useState('');
  const [frequencyNote, setFrequencyNote] = useState('');
  const [sendingAssign, setSendingAssign] = useState(false);

  const loadExercises = async () => {
    setLoading(true);
    try {
      const snap = await getDocs(
        query(collection(db, 'homeExercises'), orderBy('updatedAt', 'desc')),
      );
      setExercises(
        snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<HomeExercise, 'id'>) })),
      );
    } catch {
      notify(lang === 'bn' ? 'লাইব্রেরি লোড করা যায়নি।' : 'Could not load exercise library.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadExercises();
  }, []);

  const createEmpty = (): HomeExercise => ({
    id: `ex-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    therapistId: therapist?.id || '',
    titleBn: '',
    titleEn: '',
    category: 'speech',
    targetAge: '২–৬ বছর',
    durationMin: 10,
    instructionsBn: '',
    instructionsEn: '',
    mediaUrl: '',
    createdByUid: user?.uid || '',
    createdByEmail: (user?.email || '').toLowerCase(),
  });

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !editing) return;
    if (!editing.titleBn.trim() && !editing.titleEn.trim()) return;
    if (editing.mediaUrl.trim() && !isSafeHttpsUrl(editing.mediaUrl.trim())) {
      notify(
        lang === 'bn'
          ? 'ছবি বা ভিডিওর লিংক অবশ্যই https:// দিয়ে শুরু হতে হবে।'
          : 'Media URL must start with https://',
        'error',
      );
      return;
    }

    setSaving(true);
    try {
      const isExisting = exercises.some((x) => x.id === editing.id);
      await setDoc(doc(db, 'homeExercises', editing.id), {
        therapistId: editing.therapistId || therapist?.id || '',
        titleBn: (editing.titleBn || editing.titleEn).trim().slice(0, 140),
        titleEn: (editing.titleEn || editing.titleBn).trim().slice(0, 140),
        category: editing.category,
        targetAge: editing.targetAge.trim().slice(0, 60),
        durationMin: Math.min(120, Math.max(1, Number(editing.durationMin) || 10)),
        instructionsBn: editing.instructionsBn.trim().slice(0, 3000),
        instructionsEn: editing.instructionsEn.trim().slice(0, 3000),
        mediaUrl: editing.mediaUrl.trim().slice(0, 500),
        createdByUid: isExisting ? editing.createdByUid : user.uid,
        createdByEmail: isExisting ? editing.createdByEmail : (user.email || '').toLowerCase(),
        createdAt: isExisting ? editing.createdAt || serverTimestamp() : serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setEditing(null);
      await loadExercises();
      notify(lang === 'bn' ? 'এক্সারসাইজ সংরক্ষিত হয়েছে।' : 'Exercise saved.', 'success');
    } catch {
      notify(lang === 'bn' ? 'সেভ করা যায়নি।' : 'Could not save exercise.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'homeExercises', id));
      setExercises((prev) => prev.filter((x) => x.id !== id));
      notify(lang === 'bn' ? 'এক্সারসাইজ মুছে ফেলা হয়েছে।' : 'Exercise deleted.', 'info');
    } catch {
      notify(lang === 'bn' ? 'মুছা যায়নি।' : 'Could not delete exercise.', 'error');
    }
  };

  const handleAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !assigning || !targetSessionId) return;
    setSendingAssign(true);
    try {
      const assignmentId = `asg-${assigning.id.slice(0, 24)}-${Date.now().toString(36)}`;
      await setDoc(
        doc(db, 'telehealthSessions', targetSessionId, 'exercises', assignmentId),
        {
          exerciseId: assigning.id,
          titleBn: assigning.titleBn,
          titleEn: assigning.titleEn,
          category: assigning.category,
          instructionsBn: assigning.instructionsBn,
          instructionsEn: assigning.instructionsEn,
          mediaUrl: assigning.mediaUrl,
          frequencyNote: (
            frequencyNote.trim() ||
            (lang === 'bn' ? `প্রতিদিন ${assigning.durationMin} মিনিট` : `${assigning.durationMin} min daily`)
          ).slice(0, 300),
          assignedByUid: user.uid,
          assignedByName: (user.displayName || therapist?.nameEn || 'Therapist').slice(0, 100),
          assignedAt: serverTimestamp(),
        },
      );
      setAssigning(null);
      setTargetSessionId('');
      setFrequencyNote('');
      notify(
        lang === 'bn'
          ? 'হোম এক্সারসাইজ অভিভাবকের সেশনে পাঠানো হয়েছে!'
          : 'Home exercise assigned to patient session!',
        'success',
      );
    } catch {
      notify(lang === 'bn' ? 'পাঠানো যায়নি।' : 'Could not assign exercise.', 'error');
    } finally {
      setSendingAssign(false);
    }
  };

  const visible =
    categoryFilter === 'all'
      ? exercises
      : exercises.filter((x) => x.category === categoryFilter);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setCategoryFilter('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-medium cursor-pointer ${
              categoryFilter === 'all'
                ? 'bg-[#12366A] text-white'
                : 'bg-white border border-[#DCE7F2] text-[#334863]'
            }`}
          >
            {lang === 'bn' ? 'সবগুলো' : 'All'}
          </button>
          {CATEGORIES.map((c) => (
            <button
              key={c.value}
              type="button"
              onClick={() => setCategoryFilter(c.value)}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium cursor-pointer ${
                categoryFilter === c.value
                  ? 'bg-[#2563EB] text-white'
                  : 'bg-white border border-[#DCE7F2] text-[#334863]'
              }`}
            >
              {lang === 'bn' ? c.bn : c.en}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setEditing(createEmpty())}
          className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-medium cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          {lang === 'bn' ? 'নতুন অনুশীলন যোগ করুন' : 'New Exercise'}
        </button>
      </div>

      {/* Add/Edit Form */}
      {editing && (
        <form
          onSubmit={handleSave}
          className="p-5 rounded-3xl bg-[#EFF6FF] border border-[#BFDBFE] space-y-3"
        >
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-bold text-[#12366A] flex items-center gap-1.5">
              <BookOpen className="w-4 h-4 text-[#2563EB]" />
              {lang === 'bn' ? 'হোম এক্সারসাইজ বিবরণ' : 'Home Exercise Details'}
            </h4>
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="p-1 text-[#5F738D] hover:bg-white rounded-lg cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              required
              placeholder={lang === 'bn' ? 'অনুশীলনের নাম (বাংলা)' : 'Title (Bangla)'}
              value={editing.titleBn}
              onChange={(e) => setEditing({ ...editing, titleBn: e.target.value })}
              className="min-h-[40px] px-3 rounded-xl border border-[#DCE7F2] bg-white text-xs text-[#12366A]"
            />
            <input
              type="text"
              placeholder={lang === 'bn' ? 'Title (English)' : 'Title (English)'}
              value={editing.titleEn}
              onChange={(e) => setEditing({ ...editing, titleEn: e.target.value })}
              className="min-h-[40px] px-3 rounded-xl border border-[#DCE7F2] bg-white text-xs text-[#12366A]"
            />
            <select
              value={editing.category}
              onChange={(e) =>
                setEditing({ ...editing, category: e.target.value as HomeExerciseCategory })
              }
              className="min-h-[40px] px-3 rounded-xl border border-[#DCE7F2] bg-white text-xs text-[#12366A]"
            >
              {CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {lang === 'bn' ? c.bn : c.en}
                </option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                placeholder={lang === 'bn' ? 'বয়স (যেমন ২–৫)' : 'Age range'}
                value={editing.targetAge}
                onChange={(e) => setEditing({ ...editing, targetAge: e.target.value })}
                className="min-h-[40px] px-3 rounded-xl border border-[#DCE7F2] bg-white text-xs text-[#12366A]"
              />
              <input
                type="number"
                min={1}
                max={120}
                placeholder="Min"
                value={editing.durationMin}
                onChange={(e) =>
                  setEditing({ ...editing, durationMin: Number(e.target.value) || 10 })
                }
                className="min-h-[40px] px-3 rounded-xl border border-[#DCE7F2] bg-white text-xs text-[#12366A] tabular-nums"
              />
            </div>
          </div>
          <input
            type="url"
            placeholder={
              lang === 'bn'
                ? 'ছবি বা YouTube ভিডিও লিংক (https://...) — ঐচ্ছিক'
                : 'Image or YouTube URL (https://...) — optional'
            }
            value={editing.mediaUrl}
            onChange={(e) => setEditing({ ...editing, mediaUrl: e.target.value })}
            className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE7F2] bg-white text-xs text-[#12366A]"
          />
          <textarea
            rows={3}
            placeholder={lang === 'bn' ? 'ধাপে ধাপে নির্দেশনা (বাংলা)...' : 'Instructions (Bangla)...'}
            value={editing.instructionsBn}
            onChange={(e) => setEditing({ ...editing, instructionsBn: e.target.value })}
            className="w-full p-3 rounded-xl border border-[#DCE7F2] bg-white text-xs text-[#12366A]"
          />
          <textarea
            rows={2}
            placeholder="Instructions (English) — optional"
            value={editing.instructionsEn}
            onChange={(e) => setEditing({ ...editing, instructionsEn: e.target.value })}
            className="w-full p-3 rounded-xl border border-[#DCE7F2] bg-white text-xs text-[#12366A]"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="px-4 py-2 rounded-xl bg-white border border-[#DCE7F2] text-xs text-[#334863] cursor-pointer"
            >
              {lang === 'bn' ? 'বাতিল' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-[#2563EB] text-white text-xs font-medium hover:bg-[#1D4ED8] cursor-pointer"
            >
              {saving ? '...' : lang === 'bn' ? 'সংরক্ষণ করুন' : 'Save Exercise'}
            </button>
          </div>
        </form>
      )}

      {/* Cards */}
      {loading ? (
        <div className="p-8 text-center text-xs text-[#5F738D]">
          {lang === 'bn' ? 'লোড হচ্ছে...' : 'Loading exercises...'}
        </div>
      ) : visible.length === 0 ? (
        <div className="p-8 rounded-2xl bg-white border border-dashed border-[#DCE7F2] text-center text-xs text-[#5F738D]">
          {lang === 'bn'
            ? 'এখনো কোনো হোম অনুশীলন নেই। রেডি ছবিসহ বা ভিডিওসহ অনুশীলন তৈরি করে অভিভাবকদের পাঠান।'
            : 'No exercises yet. Create illustrated or video activities to share with parents.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {visible.map((ex) => {
            const ytEmbed = getYouTubeEmbedUrl(ex.mediaUrl);
            const hasImage = !ytEmbed && isSafeHttpsUrl(ex.mediaUrl);
            return (
              <div
                key={ex.id}
                className="p-4 rounded-2xl bg-white border border-[#DCE7F2] flex flex-col justify-between gap-3"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="inline-block text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#EFF6FF] text-[#1D4ED8] mb-1">
                        {lang === 'bn'
                          ? CATEGORIES.find((c) => c.value === ex.category)?.bn
                          : CATEGORIES.find((c) => c.value === ex.category)?.en}{' '}
                        · {ex.durationMin}m
                      </span>
                      <h4 className="text-sm font-bold text-[#12366A]">
                        {lang === 'bn' ? ex.titleBn : ex.titleEn}
                      </h4>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => setEditing(ex)}
                        className="p-1.5 rounded-lg text-[#2563EB] hover:bg-[#EFF6FF] cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDelete(ex.id)}
                        className="p-1.5 rounded-lg text-[#DC2626] hover:bg-[#FEE2E2] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {ytEmbed && (
                    <div className="aspect-video w-full rounded-xl overflow-hidden border border-[#DCE7F2] bg-black">
                      <iframe
                        src={ytEmbed}
                        title={ex.titleEn || ex.titleBn}
                        className="w-full h-full"
                        allow="accelerometer; encrypted-media; picture-in-picture"
                        allowFullScreen
                        loading="lazy"
                      />
                    </div>
                  )}
                  {hasImage && (
                    <img
                      src={ex.mediaUrl}
                      alt={ex.titleBn || ex.titleEn}
                      className="w-full h-40 object-cover rounded-xl border border-[#DCE7F2]"
                      loading="lazy"
                    />
                  )}

                  <p className="text-xs text-[#334863] whitespace-pre-line leading-relaxed">
                    {lang === 'bn' ? ex.instructionsBn : ex.instructionsEn || ex.instructionsBn}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#EEF5FB]">
                  {ex.mediaUrl && isSafeHttpsUrl(ex.mediaUrl) ? (
                    <a
                      href={ex.mediaUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[#2563EB] hover:underline"
                    >
                      {ytEmbed ? <Video className="w-3.5 h-3.5" /> : <ExternalLink className="w-3.5 h-3.5" />}
                      {lang === 'bn' ? 'মিডিয়া খুলুন' : 'Open media'}
                    </a>
                  ) : (
                    <span className="text-[11px] text-[#5F738D]">{ex.targetAge}</span>
                  )}

                  <button
                    type="button"
                    disabled={sessions.length === 0}
                    onClick={() => {
                      setAssigning(ex);
                      setTargetSessionId(sessions[0]?.id || '');
                      setFrequencyNote(
                        lang === 'bn'
                          ? `প্রতিদিন ${ex.durationMin} মিনিট`
                          : `${ex.durationMin} min daily`,
                      );
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-xs font-medium disabled:opacity-50 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    {lang === 'bn' ? 'পেশেন্টকে পাঠান' : 'Send to Patient'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Assign Modal */}
      {assigning && (
        <div className="fixed inset-0 z-[78] flex items-center justify-center p-4 bg-[#0B2347]/55 backdrop-blur-xs">
          <form
            onSubmit={handleAssign}
            className="bg-white w-full max-w-md rounded-3xl border border-[#DCE7F2] shadow-2xl p-6 space-y-4"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-[#12366A]">
                  {lang === 'bn' ? 'অভিভাবককে অনুশীলন পাঠান' : 'Assign Exercise'}
                </h3>
                <p className="text-xs text-[#2563EB] mt-0.5">
                  {lang === 'bn' ? assigning.titleBn : assigning.titleEn}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAssigning(null)}
                className="p-1 text-[#5F738D] hover:bg-[#EEF5FB] rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#334863] mb-1">
                {lang === 'bn' ? 'সেশন নির্বাচন করুন' : 'Select Patient Session'}
              </label>
              <select
                required
                value={targetSessionId}
                onChange={(e) => setTargetSessionId(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#DCE7F2] text-xs text-[#12366A]"
              >
                {sessions.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.childName} ({s.childAge}) — {s.scheduledAt}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#334863] mb-1">
                {lang === 'bn' ? 'কতদিন/কতক্ষণ করবেন' : 'Frequency Note'}
              </label>
              <input
                type="text"
                maxLength={300}
                value={frequencyNote}
                onChange={(e) => setFrequencyNote(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#DCE7F2] text-xs text-[#12366A]"
              />
            </div>

            <button
              type="submit"
              disabled={sendingAssign}
              className="w-full min-h-[44px] rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-sm font-medium disabled:opacity-60 cursor-pointer"
            >
              {sendingAssign
                ? '...'
                : lang === 'bn'
                  ? 'অনুশীলন পাঠান'
                  : 'Send Exercise'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
