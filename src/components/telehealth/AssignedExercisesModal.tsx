import { useEffect, useState } from 'react';
import { BookOpen, Check, ExternalLink, Plus, Video, X } from 'lucide-react';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useApp } from '../../context/AppContext';
import { getYouTubeEmbedUrl, isSafeHttpsUrl } from '../../lib/telehealth';
import type { AssignedExercise, ChildProfile, TelehealthSession } from '../../types';

export function AssignedExercisesModal({
  session,
  onClose,
}: {
  session: TelehealthSession;
  onClose: () => void;
}) {
  const { lang, user, notify } = useApp();
  const [items, setItems] = useState<AssignedExercise[]>([]);
  const [loading, setLoading] = useState(true);
  const [addedIds, setAddedIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const snap = await getDocs(
          query(
            collection(db, 'telehealthSessions', session.id, 'exercises'),
            orderBy('assignedAt', 'desc'),
          ),
        );
        if (active) {
          setItems(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AssignedExercise, 'id'>) })),
          );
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
  }, [session.id]);

  const addToDailyChecklist = async (ex: AssignedExercise) => {
    if (!user) return;
    try {
      const ref = doc(db, 'childProfiles', user.uid);
      const snap = await getDoc(ref);
      const cur = snap.exists() ? (snap.data() as Partial<ChildProfile>) : {};
      const list = Array.isArray(cur.dailyChecklist) ? cur.dailyChecklist : [];
      if (list.length >= 20) {
        notify(
          lang === 'bn'
            ? 'দৈনিক চেকলিস্টে সর্বোচ্চ ২০টি কাজ রাখা যায়।'
            : 'Daily checklist holds up to 20 items.',
          'info',
        );
        return;
      }
      const label = (lang === 'bn' ? ex.titleBn : ex.titleEn).slice(0, 120);
      await setDoc(ref, {
        patientUid: user.uid,
        childName: cur.childName || session.childName || 'Child',
        ageText: cur.ageText || session.childAge || '',
        primaryGoals: cur.primaryGoals || '',
        communicationNotes: cur.communicationNotes || '',
        progressNotes: Array.isArray(cur.progressNotes) ? cur.progressNotes : [],
        dailyChecklist: [
          ...list,
          { id: `chk-${Date.now().toString(36)}`, label, doneToday: false, streak: 0 },
        ],
        updatedAt: serverTimestamp(),
      });
      setAddedIds((prev) => ({ ...prev, [ex.id]: true }));
      notify(
        lang === 'bn'
          ? 'দৈনিক হোম প্র্যাকটিস চেকলিস্টে যোগ হয়েছে!'
          : 'Added to your daily home practice checklist!',
        'success',
      );
    } catch {
      notify(lang === 'bn' ? 'চেকলিস্টে যোগ করা যায়নি।' : 'Could not add to checklist.', 'error');
    }
  };

  return (
    <div className="fixed inset-0 z-[76] flex items-center justify-center p-4 bg-[#0B2347]/55 backdrop-blur-xs">
      <div className="bg-white w-full max-w-2xl max-h-[88vh] flex flex-col rounded-3xl border border-[#DCE7F2] shadow-2xl overflow-hidden">
        <div className="flex items-start justify-between gap-3 px-6 py-4 border-b border-[#EEF5FB]">
          <div>
            <h2 className="text-lg font-bold text-[#12366A] flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-[#2563EB]" />
              {lang === 'bn' ? 'থেরাপিস্টের দেওয়া হোম এক্সারসাইজ' : 'Assigned Home Exercises'}
            </h2>
            <p className="text-xs text-[#5F738D]">
              {session.childName} ·{' '}
              {lang === 'bn' ? session.therapistNameBn : session.therapistNameEn}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-[#5F738D] hover:bg-[#EEF5FB] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {loading ? (
            <p className="text-center text-xs text-[#5F738D] py-8">
              {lang === 'bn' ? 'লোড হচ্ছে...' : 'Loading exercises...'}
            </p>
          ) : items.length === 0 ? (
            <p className="text-center text-sm text-[#5F738D] p-8 rounded-2xl border border-dashed border-[#DCE7F2]">
              {lang === 'bn'
                ? 'এই সেশনের জন্য এখনো কোনো আলাদা হোম অনুশীলন পাঠানো হয়নি।'
                : 'No home exercises have been assigned for this session yet.'}
            </p>
          ) : (
            items.map((ex) => {
              const yt = getYouTubeEmbedUrl(ex.mediaUrl);
              const img = !yt && isSafeHttpsUrl(ex.mediaUrl);
              return (
                <div
                  key={ex.id}
                  className="p-4 rounded-2xl bg-[#F8FBFE] border border-[#DCE7F2] space-y-2.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h4 className="text-sm font-bold text-[#12366A]">
                        {lang === 'bn' ? ex.titleBn : ex.titleEn}
                      </h4>
                      <p className="text-xs text-[#2563EB] font-medium">{ex.frequencyNote}</p>
                    </div>
                    <button
                      type="button"
                      disabled={addedIds[ex.id]}
                      onClick={() => void addToDailyChecklist(ex)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 min-h-[34px] rounded-xl bg-[#15803D] text-white text-[11px] font-medium disabled:opacity-60 cursor-pointer"
                    >
                      {addedIds[ex.id] ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          {lang === 'bn' ? 'যোগ হয়েছে' : 'Added'}
                        </>
                      ) : (
                        <>
                          <Plus className="w-3.5 h-3.5" />
                          {lang === 'bn' ? 'চেকলিস্টে যোগ' : 'Add to Checklist'}
                        </>
                      )}
                    </button>
                  </div>

                  {yt && (
                    <div className="aspect-video w-full rounded-xl overflow-hidden border border-[#DCE7F2] bg-black">
                      <iframe
                        src={yt}
                        title={ex.titleEn || ex.titleBn}
                        className="w-full h-full"
                        allow="accelerometer; encrypted-media; picture-in-picture"
                        allowFullScreen
                        loading="lazy"
                      />
                    </div>
                  )}
                  {img && (
                    <img
                      src={ex.mediaUrl}
                      alt={ex.titleBn || ex.titleEn}
                      className="w-full max-h-56 object-cover rounded-xl border border-[#DCE7F2]"
                      loading="lazy"
                    />
                  )}

                  <p className="text-xs text-[#334863] whitespace-pre-line leading-relaxed">
                    {lang === 'bn' ? ex.instructionsBn : ex.instructionsEn || ex.instructionsBn}
                  </p>
                  {ex.mediaUrl && isSafeHttpsUrl(ex.mediaUrl) && (
                    <a
                      href={ex.mediaUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs text-[#2563EB] hover:underline"
                    >
                      {yt ? <Video className="w-3.5 h-3.5" /> : <ExternalLink className="w-3.5 h-3.5" />}
                      {lang === 'bn' ? 'বড় পর্দায় দেখুন' : 'Open link'}
                    </a>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
