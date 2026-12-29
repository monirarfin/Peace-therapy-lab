import React, { useEffect, useState } from 'react';
import {
  ClipboardList,
  History,
  Save,
  ShieldCheck,
  X,
} from 'lucide-react';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useApp } from '../../context/AppContext';
import type { SessionClinicalNote, TelehealthSession } from '../../types';

interface HistoryItem {
  session: TelehealthSession;
  soap: Partial<SessionClinicalNote> | null;
}

export function SoapHistoryModal({
  session,
  allSessions,
  onClose,
}: {
  session: TelehealthSession;
  allSessions: TelehealthSession[];
  onClose: () => void;
}) {
  const { lang, user, notify } = useApp();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [soap, setSoap] = useState({
    subjective: '',
    objective: '',
    assessment: '',
    plan: '',
  });
  const [history, setHistory] = useState<HistoryItem[]>([]);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const curSnap = await getDoc(doc(db, 'telehealthSessions', session.id, 'notes', 'soap_note'));
        if (active && curSnap.exists()) {
          const d = curSnap.data() as SessionClinicalNote;
          setSoap({
            subjective: d.soapSubjective || '',
            objective: d.soapObjective || '',
            assessment: d.soapAssessment || '',
            plan: d.soapPlan || '',
          });
        }

        // Load previous sessions for the same patientUid (private clinical history)
        const prior = allSessions
          .filter(
            (s) =>
              s.id !== session.id &&
              (s.patientUid === session.patientUid ||
                (s.childName.trim().toLowerCase() === session.childName.trim().toLowerCase() &&
                  s.phone === session.phone)),
          )
          .sort((a, b) => b.scheduledAt.localeCompare(a.scheduledAt))
          .slice(0, 6);

        const loadedHistory: HistoryItem[] = [];
        for (const p of prior) {
          const sSnap = await getDoc(doc(db, 'telehealthSessions', p.id, 'notes', 'soap_note')).catch(
            () => null,
          );
          loadedHistory.push({
            session: p,
            soap: sSnap?.exists() ? (sSnap.data() as SessionClinicalNote) : null,
          });
        }
        if (active) setHistory(loadedHistory);
      } catch {
        // Non-fatal
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [session.id, session.patientUid, session.childName, session.phone, allSessions]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    try {
      await setDoc(doc(db, 'telehealthSessions', session.id, 'notes', 'soap_note'), {
        soapSubjective: soap.subjective.trim().slice(0, 4000),
        soapObjective: soap.objective.trim().slice(0, 4000),
        soapAssessment: soap.assessment.trim().slice(0, 4000),
        soapPlan: soap.plan.trim().slice(0, 4000),
        approved: false,
        updatedAt: serverTimestamp(),
        updatedBy: user.uid,
      });
      notify(
        lang === 'bn'
          ? 'SOAP ক্লিনিক্যাল নোট গোপনে সংরক্ষিত হয়েছে (অভিভাবক দেখতে পারবেন না)।'
          : 'SOAP note saved securely (clinician-only).',
        'success',
      );
    } catch {
      notify(lang === 'bn' ? 'SOAP নোট সেভ করা যায়নি।' : 'Could not save SOAP note.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[78] flex items-center justify-center p-4 bg-[#0B2347]/60 backdrop-blur-xs">
      <div className="bg-white w-full max-w-4xl max-h-[92vh] flex flex-col rounded-3xl border border-[#DCE7F2] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-6 py-4 border-b border-[#EEF5FB]">
          <div>
            <h2 className="text-lg font-bold text-[#12366A] flex items-center gap-2">
              <ClipboardList className="w-5 h-5 text-[#2563EB]" />
              {lang === 'bn' ? 'SOAP নোট ও পেশেন্ট হিস্ট্রি' : 'SOAP Note & Patient History'}
            </h2>
            <p className="text-xs text-[#5F738D] mt-0.5 tabular-nums">
              {session.childName} ({session.childAge}) · {session.scheduledAt}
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

        <div className="flex items-center gap-2 px-6 py-2 bg-[#EFF6FF] border-b border-[#BFDBFE] text-[11px] text-[#1E3A8A]">
          <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
          {lang === 'bn'
            ? 'এই SOAP নোট সম্পূর্ণ গোপন — কেবল থেরাপিস্ট ও অ্যাডমিন দেখবেন এবং পরবর্তী AI পরামর্শে এটি ব্যবহৃত হবে।'
            : 'Private clinician-only note. Used automatically as context for future AI care-plan drafts.'}
        </div>

        <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 lg:grid-cols-5 gap-6">
          {/* Current Session SOAP Editor */}
          <form onSubmit={handleSave} className="lg:col-span-3 space-y-3.5">
            {loading ? (
              <p className="text-xs text-[#5F738D]">
                {lang === 'bn' ? 'লোড হচ্ছে...' : 'Loading notes...'}
              </p>
            ) : (
              <>
                <div>
                  <label className="block text-xs font-bold text-[#12366A] mb-1">
                    S — {lang === 'bn' ? 'Subjective (অভিভাবকের পর্যবেক্ষণ)' : 'Subjective (Parent Report)'}
                  </label>
                  <textarea
                    rows={3}
                    maxLength={4000}
                    value={soap.subjective}
                    onChange={(e) => setSoap((p) => ({ ...p, subjective: e.target.value }))}
                    placeholder={
                      lang === 'bn'
                        ? 'গত সপ্তাহে বাড়িতে প্র্যাকটিস কেমন হয়েছে, কী পরিবর্তন দেখা গেছে...'
                        : 'Home practice consistency, parent concerns, observed changes...'
                    }
                    className="w-full p-3 rounded-xl border border-[#DCE7F2] text-xs text-[#12366A]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#12366A] mb-1">
                    O — {lang === 'bn' ? 'Objective (সেশনে সরাসরি পর্যবেক্ষণ)' : 'Objective (Session Observation)'}
                  </label>
                  <textarea
                    rows={3}
                    maxLength={4000}
                    value={soap.objective}
                    onChange={(e) => setSoap((p) => ({ ...p, objective: e.target.value }))}
                    placeholder={
                      lang === 'bn'
                        ? 'আই-কন্টাক্ট, জয়েন্ট অ্যাটেনশন, শব্দের সংখ্যা, নির্দেশ মানার ক্ষমতা...'
                        : 'Eye contact, joint attention, vocalizations, response to prompts...'
                    }
                    className="w-full p-3 rounded-xl border border-[#DCE7F2] text-xs text-[#12366A]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#12366A] mb-1">
                    A — {lang === 'bn' ? 'Assessment (ক্লিনিক্যাল মূল্যায়ন)' : 'Assessment (Progress Evaluation)'}
                  </label>
                  <textarea
                    rows={2}
                    maxLength={4000}
                    value={soap.assessment}
                    onChange={(e) => setSoap((p) => ({ ...p, assessment: e.target.value }))}
                    placeholder={
                      lang === 'bn'
                        ? 'আগের সেশনের তুলনায় উন্নতির হার ও প্রধান চ্যালেঞ্জ...'
                        : 'Comparison with baseline, progress trajectory, barriers...'
                    }
                    className="w-full p-3 rounded-xl border border-[#DCE7F2] text-xs text-[#12366A]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#12366A] mb-1">
                    P — {lang === 'bn' ? 'Plan (পরবর্তী সেশন ও লক্ষ্য)' : 'Plan (Next Goals & Follow-Up)'}
                  </label>
                  <textarea
                    rows={2}
                    maxLength={4000}
                    value={soap.plan}
                    onChange={(e) => setSoap((p) => ({ ...p, plan: e.target.value }))}
                    placeholder={
                      lang === 'bn'
                        ? 'পরবর্তী সেশনে যে অনুশীলনগুলো করবেন ও হোম টাস্ক...'
                        : 'Next session targets, assigned home exercises, follow-up interval...'
                    }
                    className="w-full p-3 rounded-xl border border-[#DCE7F2] text-xs text-[#12366A]"
                  />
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
                      ? 'SOAP নোট সংরক্ষণ করুন'
                      : 'Save SOAP Note'}
                </button>
              </>
            )}
          </form>

          {/* Past Session History Sidebar */}
          <div className="lg:col-span-2 space-y-3 border-t lg:border-t-0 lg:border-l border-[#EEF5FB] pt-4 lg:pt-0 lg:pl-5">
            <h3 className="text-xs font-bold text-[#12366A] flex items-center gap-1.5">
              <History className="w-4 h-4 text-[#2563EB]" />
              {lang === 'bn'
                ? `পূর্ববর্তী সেশন হিস্ট্রি (${history.length})`
                : `Previous Sessions (${history.length})`}
            </h3>

            {history.length === 0 ? (
              <p className="text-xs text-[#5F738D] p-4 rounded-2xl bg-[#F8FBFE] border border-dashed border-[#DCE7F2]">
                {lang === 'bn'
                  ? 'এই শিশুর আর কোনো পূর্ববর্তী সেশন পাওয়া যায়নি।'
                  : 'No prior sessions recorded for this child yet.'}
              </p>
            ) : (
              <div className="space-y-2.5">
                {history.map(({ session: past, soap: pastSoap }) => (
                  <div
                    key={past.id}
                    className="p-3.5 rounded-2xl bg-[#F8FBFE] border border-[#DCE7F2] space-y-1.5 text-xs"
                  >
                    <p className="font-bold text-[#12366A] tabular-nums">
                      {past.scheduledAt}{' '}
                      <span className="font-normal text-[#5F738D]">({past.status})</span>
                    </p>
                    {pastSoap ? (
                      <div className="space-y-1 text-[#334863] leading-relaxed">
                        {pastSoap.soapSubjective && (
                          <p>
                            <strong>S:</strong> {pastSoap.soapSubjective}
                          </p>
                        )}
                        {pastSoap.soapObjective && (
                          <p>
                            <strong>O:</strong> {pastSoap.soapObjective}
                          </p>
                        )}
                        {pastSoap.soapAssessment && (
                          <p>
                            <strong>A:</strong> {pastSoap.soapAssessment}
                          </p>
                        )}
                        {pastSoap.soapPlan && (
                          <p>
                            <strong>P:</strong> {pastSoap.soapPlan}
                          </p>
                        )}
                      </div>
                    ) : (
                      <p className="text-[#5F738D] italic">
                        {lang === 'bn'
                          ? 'এই সেশনের জন্য SOAP নোট লেখা হয়নি।'
                          : 'No SOAP note saved for this session.'}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
