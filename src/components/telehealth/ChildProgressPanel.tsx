import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Plus,
  Save,
  Trash2,
  TrendingUp,
  Baby,
  Flame,
} from 'lucide-react';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useApp } from '../../context/AppContext';
import type {
  ChildProfile,
  ChildProgressEntry,
  PracticeChecklistItem,
} from '../../types';

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function ChildProgressPanel({
  defaultChildName = '',
  defaultChildAge = '',
}: {
  defaultChildName?: string;
  defaultChildAge?: string;
}) {
  const { lang, user, notify } = useApp();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [childName, setChildName] = useState(defaultChildName);
  const [ageText, setAgeText] = useState(defaultChildAge);
  const [primaryGoals, setPrimaryGoals] = useState('');
  const [communicationNotes, setCommunicationNotes] = useState('');
  const [checklist, setChecklist] = useState<PracticeChecklistItem[]>([]);
  const [progressNotes, setProgressNotes] = useState<ChildProgressEntry[]>([]);

  const [newTaskLabel, setNewTaskLabel] = useState('');
  const [newProgressRating, setNewProgressRating] = useState(4);
  const [newProgressNote, setNewProgressNote] = useState('');

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    let active = true;
    void (async () => {
      try {
        const snap = await getDoc(doc(db, 'childProfiles', user.uid));
        if (!active) return;
        if (snap.exists()) {
          const data = snap.data() as Partial<ChildProfile>;
          setChildName(data.childName || defaultChildName);
          setAgeText(data.ageText || defaultChildAge);
          setPrimaryGoals(data.primaryGoals || '');
          setCommunicationNotes(data.communicationNotes || '');
          const today = todayIso();
          const items = Array.isArray(data.dailyChecklist) ? data.dailyChecklist : [];
          setChecklist(
            items.map((item) => ({
              ...item,
              doneToday: item.lastCheckedDate === today && Boolean(item.doneToday),
            })),
          );
          setProgressNotes(Array.isArray(data.progressNotes) ? data.progressNotes : []);
        } else {
          // Starter bilingual home practice routine
          setChecklist([
            {
              id: 'chk-eye',
              label:
                lang === 'bn'
                  ? 'খেলার সময় ৫ মিনিট চোখে চোখ রেখে কথা বলা'
                  : '5 min eye-contact play turn-taking',
              doneToday: false,
              streak: 0,
            },
            {
              id: 'chk-read',
              label:
                lang === 'bn'
                  ? 'ছবির বই দেখে ১০টি সহজ শব্দ অনুশীলন'
                  : '10 simple words using picture cards/book',
              doneToday: false,
              streak: 0,
            },
          ]);
        }
      } catch {
        // Non-fatal
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [user, defaultChildName, defaultChildAge, lang]);

  const persistProfile = async (overrides?: {
    checklist?: PracticeChecklistItem[];
    progressNotes?: ChildProgressEntry[];
  }) => {
    if (!user) return;
    const safeName = (childName || defaultChildName || (lang === 'bn' ? 'আমার সন্তান' : 'My Child'))
      .trim()
      .slice(0, 100);
    setSaving(true);
    try {
      await setDoc(doc(db, 'childProfiles', user.uid), {
        patientUid: user.uid,
        childName: safeName,
        ageText: ageText.trim().slice(0, 40),
        primaryGoals: primaryGoals.trim().slice(0, 600),
        communicationNotes: communicationNotes.trim().slice(0, 800),
        dailyChecklist: (overrides?.checklist ?? checklist).slice(0, 20),
        progressNotes: (overrides?.progressNotes ?? progressNotes).slice(0, 40),
        updatedAt: serverTimestamp(),
      });
      notify(
        lang === 'bn'
          ? 'সন্তানের প্রোফাইল ও প্রোগ্রেস সেভ হয়েছে।'
          : 'Child profile and progress saved.',
        'success',
      );
    } catch {
      notify(lang === 'bn' ? 'সংরক্ষণ করা যায়নি।' : 'Could not save profile.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const toggleChecklistItem = (id: string) => {
    const today = todayIso();
    const next = checklist.map((item) => {
      if (item.id !== id) return item;
      const nextDone = !item.doneToday;
      const streak = nextDone
        ? item.lastCheckedDate === today
          ? Math.max(1, item.streak)
          : item.streak + 1
        : Math.max(0, item.streak - 1);
      return {
        ...item,
        doneToday: nextDone,
        lastCheckedDate: nextDone ? today : item.lastCheckedDate,
        streak,
      };
    });
    setChecklist(next);
    void persistProfile({ checklist: next });
  };

  const addChecklistItem = () => {
    const label = newTaskLabel.trim().slice(0, 140);
    if (!label || checklist.length >= 20) return;
    const next: PracticeChecklistItem[] = [
      ...checklist,
      { id: `chk-${Date.now().toString(36)}`, label, doneToday: false, streak: 0 },
    ];
    setChecklist(next);
    setNewTaskLabel('');
    void persistProfile({ checklist: next });
  };

  const removeChecklistItem = (id: string) => {
    const next = checklist.filter((i) => i.id !== id);
    setChecklist(next);
    void persistProfile({ checklist: next });
  };

  const addProgressEntry = () => {
    const note = newProgressNote.trim().slice(0, 300);
    if (!note) return;
    const entry: ChildProgressEntry = {
      id: `prog-${Date.now().toString(36)}`,
      date: todayIso(),
      rating: Math.min(5, Math.max(1, newProgressRating)),
      note,
    };
    const next = [entry, ...progressNotes].slice(0, 40);
    setProgressNotes(next);
    setNewProgressNote('');
    void persistProfile({ progressNotes: next });
  };

  const removeProgressEntry = (id: string) => {
    const next = progressNotes.filter((p) => p.id !== id);
    setProgressNotes(next);
    void persistProfile({ progressNotes: next });
  };

  if (loading) {
    return (
      <div className="p-8 text-center text-xs text-[#5F738D]">
        {lang === 'bn' ? 'প্রোফাইল লোড হচ্ছে...' : 'Loading child profile...'}
      </div>
    );
  }

  const doneCount = checklist.filter((i) => i.doneToday).length;
  const pct = checklist.length > 0 ? Math.round((doneCount / checklist.length) * 100) : 0;
  const chartItems = [...progressNotes].slice(0, 8).reverse();

  return (
    <div className="space-y-6">
      {/* Child Profile Info */}
      <div className="bg-white border border-[#DCE7F2] rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Baby className="w-5 h-5 text-[#2563EB]" />
            <h3 className="text-base font-bold text-[#12366A]">
              {lang === 'bn' ? 'সন্তানের প্রোফাইল ও লক্ষ্য' : 'Child Profile & Goals'}
            </h3>
          </div>
          <span className="text-[11px] text-[#5F738D]">
            {lang === 'bn' ? 'শুধু আপনার অ্যাকাউন্টের জন্য ব্যক্তিগত' : 'Private to your account'}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-medium text-[#334863] mb-1">
              {lang === 'bn' ? 'সন্তানের নাম' : 'Child Name'}
            </label>
            <input
              type="text"
              maxLength={100}
              value={childName}
              onChange={(e) => setChildName(e.target.value)}
              placeholder={lang === 'bn' ? 'যেমন: আরিয়ান' : 'e.g. Arian'}
              className="w-full min-h-[42px] px-3 rounded-xl border border-[#DCE7F2] text-sm text-[#12366A]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#334863] mb-1">
              {lang === 'bn' ? 'বয়স' : 'Age'}
            </label>
            <input
              type="text"
              maxLength={40}
              value={ageText}
              onChange={(e) => setAgeText(e.target.value)}
              placeholder={lang === 'bn' ? 'যেমন: ৩.৫ বছর' : 'e.g. 3.5 years'}
              className="w-full min-h-[42px] px-3 rounded-xl border border-[#DCE7F2] text-sm text-[#12366A]"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-[#334863] mb-1">
              {lang === 'bn' ? 'প্রধান থেরাপি লক্ষ্যসমূহ' : 'Primary Therapy Goals'}
            </label>
            <textarea
              rows={2}
              maxLength={600}
              value={primaryGoals}
              onChange={(e) => setPrimaryGoals(e.target.value)}
              placeholder={
                lang === 'bn'
                  ? 'যেমন: ২ শব্দের বাক্য বলা, নির্দেশনা শোনা, চোখে চোখ রাখা...'
                  : 'e.g. 2-word phrases, following simple cues, joint attention...'
              }
              className="w-full p-2.5 rounded-xl border border-[#DCE7F2] text-sm text-[#12366A]"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-[#334863] mb-1">
              {lang === 'bn' ? 'পছন্দ / সেন্সরি / যোগাযোগ নোট' : 'Interests, Sensory & Communication Notes'}
            </label>
            <textarea
              rows={2}
              maxLength={800}
              value={communicationNotes}
              onChange={(e) => setCommunicationNotes(e.target.value)}
              placeholder={
                lang === 'bn'
                  ? 'কিসে শিশু খুশি হয়, কোন শব্দে অস্বস্তি হয় ইত্যাদি...'
                  : 'Favorite toys, calming routines, or sensory sensitivities...'
              }
              className="w-full p-2.5 rounded-xl border border-[#DCE7F2] text-sm text-[#12366A]"
            />
          </div>
        </div>

        <button
          type="button"
          disabled={saving}
          onClick={() => void persistProfile()}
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
      </div>

      {/* Daily Home Practice Checklist */}
      <div className="bg-white border border-[#DCE7F2] rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-[#12366A]">
              {lang === 'bn' ? 'প্রতিদিনের হোম প্র্যাকটিস চেকলিস্ট' : 'Daily Home Practice Checklist'}
            </h3>
            <p className="text-xs text-[#5F738D] mt-0.5 tabular-nums">
              {lang === 'bn'
                ? `আজ সম্পন্ন: ${doneCount}/${checklist.length} (${pct}%)`
                : `Completed today: ${doneCount}/${checklist.length} (${pct}%)`}
            </p>
          </div>
          <div className="w-32 h-2.5 rounded-full bg-[#EEF5FB] overflow-hidden">
            <div
              className="h-full bg-[#15803D] transition-all duration-300"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        <div className="space-y-2">
          {checklist.map((item) => (
            <div
              key={item.id}
              className={`p-3 rounded-2xl border flex items-center justify-between gap-3 transition-colors ${
                item.doneToday
                  ? 'bg-[#F0FDF4] border-[#BBF7D0]'
                  : 'bg-[#F8FBFE] border-[#DCE7F2]'
              }`}
            >
              <button
                type="button"
                onClick={() => toggleChecklistItem(item.id)}
                className="flex-1 flex items-center gap-2.5 text-left min-h-[36px] cursor-pointer"
              >
                {item.doneToday ? (
                  <CheckCircle2 className="w-5 h-5 text-[#15803D] shrink-0" />
                ) : (
                  <Circle className="w-5 h-5 text-[#94A3B8] shrink-0" />
                )}
                <span
                  className={`text-sm ${
                    item.doneToday ? 'line-through text-[#166534]' : 'text-[#12366A]'
                  }`}
                >
                  {item.label}
                </span>
              </button>

              <div className="flex items-center gap-2 shrink-0">
                {item.streak > 0 && (
                  <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[#C2410C] bg-[#FFF7ED] px-2 py-0.5 rounded-full tabular-nums">
                    <Flame className="w-3 h-3" />
                    {item.streak}d
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => removeChecklistItem(item.id)}
                  aria-label="Remove practice task"
                  className="min-h-[32px] min-w-[32px] inline-flex items-center justify-center rounded-lg text-[#94A3B8] hover:text-[#DC2626] hover:bg-[#FEE2E2] cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="flex gap-2 pt-1">
          <input
            type="text"
            maxLength={140}
            value={newTaskLabel}
            onChange={(e) => setNewTaskLabel(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addChecklistItem();
              }
            }}
            placeholder={
              lang === 'bn'
                ? 'নতুন প্রতিদিনের অনুশীলন যোগ করুন...'
                : 'Add a daily home exercise...'
            }
            className="flex-1 min-h-[42px] px-3 rounded-xl border border-[#DCE7F2] text-sm text-[#12366A]"
          />
          <button
            type="button"
            onClick={addChecklistItem}
            disabled={!newTaskLabel.trim() || checklist.length >= 20}
            className="inline-flex items-center gap-1.5 px-4 min-h-[42px] rounded-xl bg-[#12366A] text-white text-xs font-medium hover:bg-[#1B4A8E] disabled:opacity-40 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {lang === 'bn' ? 'যোগ' : 'Add'}
          </button>
        </div>
      </div>

      {/* Progress Tracker Log & Mini Chart */}
      <div className="bg-white border border-[#DCE7F2] rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2">
          <TrendingUp className="w-5 h-5 text-[#2563EB]" />
          <h3 className="text-base font-bold text-[#12366A]">
            {lang === 'bn' ? 'সেশনভিত্তিক উন্নতি ট্র্যাকার' : 'Progress Tracker & Reflections'}
          </h3>
        </div>

        {chartItems.length > 0 && (
          <div className="p-4 rounded-2xl bg-[#F8FBFE] border border-[#DCE7F2]">
            <p className="text-[11px] text-[#5F738D] mb-3">
              {lang === 'bn'
                ? 'সাম্প্রতিক উন্নতি স্কোর (১ = শুরু, ৫ = দারুণ অগ্রগতি)'
                : 'Recent progress trend (1 = early step, 5 = strong gain)'}
            </p>
            <div className="flex items-end gap-2 h-24">
              {chartItems.map((entry) => (
                <div key={entry.id} className="flex-1 flex flex-col items-center gap-1 min-w-0">
                  <div className="w-full flex items-end justify-center h-16">
                    <div
                      className="w-full max-w-[34px] rounded-t-lg bg-[#2563EB] transition-all"
                      style={{ height: `${Math.max(20, entry.rating * 20)}%` }}
                      title={`${entry.date}: ${entry.rating}/5`}
                    />
                  </div>
                  <span className="text-[10px] text-[#5F738D] truncate tabular-nums">
                    {entry.date.slice(5)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <div className="sm:col-span-3">
            <select
              value={newProgressRating}
              onChange={(e) => setNewProgressRating(Number(e.target.value))}
              className="w-full min-h-[42px] px-3 rounded-xl border border-[#DCE7F2] bg-white text-sm text-[#12366A]"
            >
              <option value={5}>{lang === 'bn' ? '৫ / ৫ — দারুণ উন্নতি' : '5/5 — Great gain'}</option>
              <option value={4}>{lang === 'bn' ? '৪ / ৫ — ভালো অগ্রগতি' : '4/5 — Good progress'}</option>
              <option value={3}>{lang === 'bn' ? '৩ / ৫ — মাঝারি' : '3/5 — Steady'}</option>
              <option value={2}>{lang === 'bn' ? '২ / ৫ — একটু কঠিন' : '2/5 — Mildly hard'}</option>
              <option value={1}>{lang === 'bn' ? '১ / ৫ — শুরু হচ্ছে' : '1/5 — Just starting'}</option>
            </select>
          </div>
          <div className="sm:col-span-7">
            <input
              type="text"
              maxLength={300}
              value={newProgressNote}
              onChange={(e) => setNewProgressNote(e.target.value)}
              placeholder={
                lang === 'bn'
                  ? 'আজ কী নতুন পরিবর্তন দেখলেন? (যেমন: নতুন ২টি শব্দ বলল)'
                  : 'What small win did you notice today?'
              }
              className="w-full min-h-[42px] px-3 rounded-xl border border-[#DCE7F2] text-sm text-[#12366A]"
            />
          </div>
          <div className="sm:col-span-2">
            <button
              type="button"
              onClick={addProgressEntry}
              disabled={!newProgressNote.trim()}
              className="w-full min-h-[42px] rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-xs font-medium disabled:opacity-40 cursor-pointer"
            >
              {lang === 'bn' ? 'রেকর্ড করুন' : 'Log'}
            </button>
          </div>
        </div>

        {progressNotes.length > 0 && (
          <div className="space-y-2">
            {progressNotes.map((entry) => (
              <div
                key={entry.id}
                className="p-3 rounded-2xl bg-[#F8FBFE] border border-[#DCE7F2] flex items-start justify-between gap-3 text-xs"
              >
                <div className="space-y-0.5">
                  <p className="font-semibold text-[#12366A] tabular-nums">
                    {entry.date} · {entry.rating}/5
                  </p>
                  <p className="text-[#334863] leading-relaxed">{entry.note}</p>
                </div>
                <button
                  type="button"
                  onClick={() => removeProgressEntry(entry.id)}
                  aria-label="Delete progress note"
                  className="min-h-[30px] min-w-[30px] inline-flex items-center justify-center rounded-lg text-[#94A3B8] hover:text-[#DC2626] cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
