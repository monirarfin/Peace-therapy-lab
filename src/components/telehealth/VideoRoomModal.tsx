import { useCallback, useEffect, useRef, useState } from 'react';
import AgoraRTC, {
  type IAgoraRTCClient,
  type ICameraVideoTrack,
  type IMicrophoneAudioTrack,
  type IAgoraRTCRemoteUser,
} from 'agora-rtc-sdk-ng';
import {
  X,
  Mic,
  MicOff,
  Video,
  VideoOff,
  PhoneOff,
  Sparkles,
  FileText,
  CheckCircle2,
  ExternalLink,
  AlertCircle,
  Save,
  ShieldCheck,
  Radio,
} from 'lucide-react';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useApp } from '../../context/AppContext';
import { parseActionPlan, parseCitations } from '../../lib/telehealth';
import type {
  ClinicalActionPlan,
  ResearchCitation,
  SessionClinicalNote,
  TelehealthSession,
} from '../../types';

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((ev: { results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function VideoRoomModal({
  session,
  role,
  paymentReceipt,
  aiEnabled,
  onClose,
}: {
  session: TelehealthSession;
  role: 'patient' | 'therapist' | 'admin';
  paymentReceipt?: string;
  aiEnabled: boolean;
  onClose: () => void;
}) {
  const { lang, user, notify } = useApp();
  const isClinician = role === 'therapist' || role === 'admin';

  const localVideoRef = useRef<HTMLDivElement | null>(null);
  const remoteVideoRef = useRef<HTMLDivElement | null>(null);
  const clientRef = useRef<IAgoraRTCClient | null>(null);
  const localAudioRef = useRef<IMicrophoneAudioTrack | null>(null);
  const localVideoTrackRef = useRef<ICameraVideoTrack | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  const [callState, setCallState] = useState<'connecting' | 'connected' | 'error'>('connecting');
  const [callError, setCallError] = useState('');
  const [tokenMode, setTokenMode] = useState<'token' | 'testing_app_id' | ''>('');
  const [micMuted, setMicMuted] = useState(false);
  const [camOff, setCamOff] = useState(false);
  const [remoteJoined, setRemoteJoined] = useState(false);

  // Clinician transcript & AI draft state
  const [listening, setListening] = useState(false);
  const [speechLang, setSpeechLang] = useState<'bn-BD' | 'en-US'>(lang === 'bn' ? 'bn-BD' : 'en-US');
  const [transcript, setTranscript] = useState('');
  const [plan, setPlan] = useState<ClinicalActionPlan | null>(null);
  const [citations, setCitations] = useState<ResearchCitation[]>([]);
  const [therapistFinalNote, setTherapistFinalNote] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [savingNote, setSavingNote] = useState(false);
  const [approving, setApproving] = useState(false);
  const [approvedAlready, setApprovedAlready] = useState(session.prescriptionApproved);
  const [aiError, setAiError] = useState('');

  // Load existing clinician draft note if authorized
  useEffect(() => {
    if (!isClinician) return;
    let active = true;
    void (async () => {
      try {
        const snap = await getDoc(doc(db, 'telehealthSessions', session.id, 'notes', 'draft'));
        if (!active || !snap.exists()) return;
        const data = snap.data() as SessionClinicalNote;
        if (data.transcriptText) setTranscript(data.transcriptText);
        if (data.actionPlanJson) setPlan(parseActionPlan(data.actionPlanJson));
        if (data.citationsJson) setCitations(parseCitations(data.citationsJson));
        if (data.therapistFinalNote) setTherapistFinalNote(data.therapistFinalNote);
      } catch {
        // Non-fatal
      }
    })();
    return () => {
      active = false;
    };
  }, [isClinician, session.id]);

  // Tear down Agora tracks cleanly
  const cleanupAgora = useCallback(async () => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // Ignore
    }
    try {
      localAudioRef.current?.stop();
      localAudioRef.current?.close();
      localAudioRef.current = null;
    } catch {
      // Ignore
    }
    try {
      localVideoTrackRef.current?.stop();
      localVideoTrackRef.current?.close();
      localVideoTrackRef.current = null;
    } catch {
      // Ignore
    }
    try {
      if (clientRef.current) {
        await clientRef.current.leave();
        clientRef.current = null;
      }
    } catch {
      // Ignore
    }
  }, []);

  // Join Agora RTC Room using backend-verified RBAC token
  useEffect(() => {
    let cancelled = false;

    const joinRoom = async () => {
      if (!user) {
        setCallState('error');
        setCallError(lang === 'bn' ? 'অনুগ্রহ করে প্রথমে লগইন করুন।' : 'Please sign in first.');
        return;
      }
      setCallState('connecting');
      setCallError('');

      try {
        const idToken = await user.getIdToken();
        const res = await fetch('/api/telehealth/agora-token', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({
            sessionId: session.id,
            ...(paymentReceipt ? { paymentReceipt } : {}),
          }),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          error?: string;
          appId?: string;
          channelName?: string;
          uid?: number;
          token?: string | null;
          mode?: 'token' | 'testing_app_id';
        };
        if (cancelled) return;

        if (!res.ok || !data.ok || !data.appId || !data.channelName) {
          setCallState('error');
          setCallError(
            data.error ||
              (lang === 'bn'
                ? 'ভিডিও রুমে যুক্ত হওয়া যায়নি। অ্যাডমিন প্যানেলে Agora App ID সেট করা আছে কিনা দেখুন।'
                : 'Unable to join video room. Verify Agora App ID in Admin → Telehealth.'),
          );
          return;
        }

        setTokenMode(data.mode || 'testing_app_id');

        const client = AgoraRTC.createClient({ mode: 'rtc', codec: 'vp8' });
        clientRef.current = client;

        client.on('user-published', async (remoteUser: IAgoraRTCRemoteUser, mediaType) => {
          await client.subscribe(remoteUser, mediaType);
          if (mediaType === 'video') {
            setRemoteJoined(true);
            window.setTimeout(() => {
              if (remoteVideoRef.current) {
                remoteUser.videoTrack?.play(remoteVideoRef.current);
              }
            }, 60);
          }
          if (mediaType === 'audio') {
            remoteUser.audioTrack?.play();
          }
        });

        client.on('user-unpublished', (_remoteUser, mediaType) => {
          if (mediaType === 'video') {
            setRemoteJoined(false);
          }
        });

        client.on('user-left', () => {
          setRemoteJoined(false);
        });

        await client.join(data.appId, data.channelName, data.token ?? null, data.uid ?? null);
        if (cancelled) {
          await cleanupAgora();
          return;
        }

        const [audioTrack, videoTrack] = await AgoraRTC.createMicrophoneAndCameraTracks();
        if (cancelled) {
          audioTrack.close();
          videoTrack.close();
          await cleanupAgora();
          return;
        }

        localAudioRef.current = audioTrack;
        localVideoTrackRef.current = videoTrack;
        if (localVideoRef.current) {
          videoTrack.play(localVideoRef.current);
        }
        await client.publish([audioTrack, videoTrack]);
        setCallState('connected');

        if (isClinician && session.status === 'confirmed') {
          void updateDoc(doc(db, 'telehealthSessions', session.id), {
            status: 'in_progress',
            updatedAt: serverTimestamp(),
          }).catch(() => undefined);
        }
      } catch (err) {
        if (cancelled) return;
        setCallState('error');
        const msg = err instanceof Error ? err.message : '';
        setCallError(
          msg.includes('PERMISSION_DENIED') || msg.includes('NotAllowed')
            ? lang === 'bn'
              ? 'ক্যামেরা বা মাইক্রোফোনের অনুমতি দেওয়া হয়নি। ব্রাউজার সেটিংস থেকে Allow করে আবার চেষ্টা করুন।'
              : 'Camera or microphone permission was denied. Please allow access in your browser.'
            : msg ||
              (lang === 'bn'
                ? 'ভিডিও কল শুরু করা যায়নি। ইন্টারনেট সংযোগ ও Agora সেটিংস যাচাই করুন।'
                : 'Could not start the video call. Check internet and Agora settings.'),
        );
      }
    };

    void joinRoom();
    return () => {
      cancelled = true;
      void cleanupAgora();
    };
  }, [user, session.id, session.status, paymentReceipt, isClinician, lang, cleanupAgora]);

  const toggleMic = async () => {
    const track = localAudioRef.current;
    if (!track) return;
    const next = !micMuted;
    await track.setEnabled(!next);
    setMicMuted(next);
  };

  const toggleCam = async () => {
    const track = localVideoTrackRef.current;
    if (!track) return;
    const next = !camOff;
    await track.setEnabled(!next);
    setCamOff(next);
  };

  // Live bilingual speech-to-text transcript helper (clinician only)
  const toggleListening = () => {
    if (listening) {
      try {
        recognitionRef.current?.stop();
      } catch {
        // Ignore
      }
      setListening(false);
      return;
    }

    const SpeechCtor =
      (window as unknown as {
        SpeechRecognition?: new () => SpeechRecognitionInstance;
        webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
      }).SpeechRecognition ||
      (window as unknown as {
        webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
      }).webkitSpeechRecognition;

    if (!SpeechCtor) {
      notify(
        lang === 'bn'
          ? 'এই ব্রাউজারে লাইভ ভয়েস ট্রান্সক্রিপশন নেই। নিচের ঘরে সরাসরি নোট লিখুন বা পেস্ট করুন।'
          : 'Live speech recognition is unavailable in this browser. Type or paste notes below.',
        'info',
      );
      return;
    }

    const rec = new SpeechCtor();
    rec.continuous = true;
    rec.interimResults = false;
    rec.lang = speechLang;
    rec.onresult = (ev) => {
      let appended = '';
      for (let i = 0; i < ev.results.length; i += 1) {
        const res = ev.results[i];
        if (res.isFinal && res[0]?.transcript) {
          appended += `${res[0].transcript.trim()} `;
        }
      }
      if (appended.trim()) {
        const stamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        setTranscript((prev) => `${prev}${prev ? '\n' : ''}[${stamp}] ${appended.trim()}`);
      }
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    rec.start();
    setListening(true);
  };

  const handleAnalyzeWithAI = async () => {
    if (!user) return;
    setAiError('');
    setAnalyzing(true);
    try {
      const idToken = await user.getIdToken();
      const res = await fetch('/api/telehealth/analyze', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          sessionId: session.id,
          transcript,
          lang,
          childAge: session.childAge,
          concernNotes: session.concernNotes,
          priorContext: await (async () => {
            try {
              const soapSnap = await getDoc(
                doc(db, 'telehealthSessions', session.id, 'notes', 'soap_note'),
              );
              if (!soapSnap.exists()) return '';
              const d = soapSnap.data() as SessionClinicalNote;
              return [
                d.soapSubjective ? `S: ${d.soapSubjective}` : '',
                d.soapObjective ? `O: ${d.soapObjective}` : '',
                d.soapAssessment ? `A: ${d.soapAssessment}` : '',
                d.soapPlan ? `P: ${d.soapPlan}` : '',
              ]
                .filter(Boolean)
                .join('\n')
                .slice(0, 2800);
            } catch {
              return '';
            }
          })(),
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        plan?: ClinicalActionPlan;
        citations?: ResearchCitation[];
      };
      if (!res.ok || !data.ok || !data.plan) {
        setAiError(
          data.error ||
            (lang === 'bn'
              ? 'AI বিশ্লেষণ তৈরি করা যায়নি। আবার চেষ্টা করুন।'
              : 'Could not generate AI clinical draft.'),
        );
        return;
      }
      setPlan(data.plan);
      setCitations(data.citations || []);
      notify(
        lang === 'bn'
          ? 'রিসার্চ-ভিত্তিক প্রেসক্রিপশন ড্রাফট তৈরি হয়েছে। যাচাই করে অনুমোদন দিন।'
          : 'Evidence-informed draft ready for your clinical review.',
        'success',
      );
    } catch {
      setAiError(lang === 'bn' ? 'সার্ভারের সাথে সংযোগ হয়নি।' : 'Network error reaching AI route.');
    } finally {
      setAnalyzing(false);
    }
  };

  const saveDraftNote = async () => {
    if (!user || !isClinician) return;
    setSavingNote(true);
    try {
      await setDoc(doc(db, 'telehealthSessions', session.id, 'notes', 'draft'), {
        transcriptText: transcript.slice(0, 30000),
        actionPlanJson: plan ? JSON.stringify(plan).slice(0, 25000) : '',
        citationsJson: citations.length ? JSON.stringify(citations).slice(0, 15000) : '',
        therapistFinalNote: therapistFinalNote.slice(0, 8000),
        approved: false,
        updatedAt: serverTimestamp(),
        updatedBy: user.uid,
      });
      notify(lang === 'bn' ? 'ক্লিনিক্যাল ড্রাফট সংরক্ষিত হয়েছে।' : 'Clinical draft saved.', 'success');
    } catch {
      notify(lang === 'bn' ? 'ড্রাফট সেভ করা যায়নি।' : 'Could not save draft.', 'error');
    } finally {
      setSavingNote(false);
    }
  };

  const approvePrescription = async () => {
    if (!user || !isClinician) return;
    if (!plan && !therapistFinalNote.trim()) {
      notify(
        lang === 'bn'
          ? 'প্রথমে AI ড্রাফট তৈরি করুন অথবা থেরাপিস্ট নোট লিখুন।'
          : 'Generate a draft or write a therapist recommendation first.',
        'error',
      );
      return;
    }
    setApproving(true);
    try {
      await setDoc(doc(db, 'telehealthSessions', session.id, 'notes', 'approved_prescription'), {
        actionPlanJson: plan ? JSON.stringify(plan).slice(0, 25000) : '',
        citationsJson: citations.length ? JSON.stringify(citations).slice(0, 15000) : '',
        therapistFinalNote: therapistFinalNote.slice(0, 8000),
        approved: true,
        approvedAt: serverTimestamp(),
        approvedBy: user.uid,
        updatedAt: serverTimestamp(),
        updatedBy: user.uid,
      });
      await updateDoc(doc(db, 'telehealthSessions', session.id), {
        prescriptionApproved: true,
        status: 'completed',
        updatedAt: serverTimestamp(),
      });
      setApprovedAlready(true);
      notify(
        lang === 'bn'
          ? 'প্রেসক্রিপশন ও কেয়ার প্ল্যান অনুমোদন করে অভিভাবকের সাথে শেয়ার করা হয়েছে।'
          : 'Prescription approved and shared securely with the parent.',
        'success',
      );
    } catch {
      notify(lang === 'bn' ? 'অনুমোদন সংরক্ষণ করা যায়নি।' : 'Could not approve prescription.', 'error');
    } finally {
      setApproving(false);
    }
  };

  const handleLeave = async () => {
    await cleanupAgora();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[80] bg-[#0B1E38]/95 flex flex-col">
      {/* Top Bar */}
      <div className="px-4 sm:px-6 py-3 bg-[#0E2747] border-b border-white/10 flex items-center justify-between gap-3 text-white shrink-0">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#4ADE80] shrink-0" />
            <h2 className="text-sm sm:text-base font-bold truncate">
              {lang === 'bn' ? session.therapistNameBn : session.therapistNameEn} ·{' '}
              <span className="font-normal text-white/80">{session.childName}</span>
            </h2>
          </div>
          <p className="text-[11px] text-[#93C5FD] mt-0.5 flex items-center gap-2">
            <span>{session.scheduledAt}</span>
            {tokenMode === 'testing_app_id' && (
              <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-200">
                {lang === 'bn' ? 'টেস্টিং মোড (App ID)' : 'Testing Mode'}
              </span>
            )}
            {tokenMode === 'token' && (
              <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-200">
                {lang === 'bn' ? 'টোকেন সুরক্ষিত' : 'Signed Token'}
              </span>
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleLeave()}
          className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-xl bg-white/10 hover:bg-white/20 text-xs font-medium cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" />
          {lang === 'bn' ? 'বন্ধ করুন' : 'Close'}
        </button>
      </div>

      {/* Body: Video Stage + Optional Clinician AI Panel */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        {/* Video Area */}
        <div className="flex-1 relative bg-[#08172B] flex flex-col min-h-[260px]">
          <div className="flex-1 relative overflow-hidden">
            {callState === 'error' ? (
              <div className="h-full flex flex-col items-center justify-center p-6 text-center text-white space-y-3">
                <AlertCircle className="w-10 h-10 text-amber-300" />
                <p className="text-base font-semibold max-w-md">{callError}</p>
                <p className="text-xs text-white/60 max-w-sm">
                  {lang === 'bn'
                    ? 'অ্যাডমিন প্যানেল → টেলিহেলথ ট্যাব থেকে Agora App ID সংরক্ষণ করলে ভিডিও কল চালু হবে।'
                    : 'Enter your Agora App ID in Admin → Telehealth to activate live video calls.'}
                </p>
              </div>
            ) : (
              <>
                <div ref={remoteVideoRef} className="w-full h-full bg-[#08172B]" />
                {!remoteJoined && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-white/80 p-6 text-center pointer-events-none">
                    <div className="w-14 h-14 rounded-full bg-white/10 flex items-center justify-center mb-3">
                      <Video className="w-7 h-7 text-[#93C5FD]" />
                    </div>
                    <p className="text-sm font-medium">
                      {callState === 'connecting'
                        ? lang === 'bn'
                          ? 'ভিডিও রুমে সংযুক্ত হচ্ছে...'
                          : 'Connecting to encrypted room...'
                        : lang === 'bn'
                          ? 'অন্য পক্ষের যুক্ত হওয়ার অপেক্ষা করা হচ্ছে...'
                          : 'Waiting for the other participant to join...'}
                    </p>
                  </div>
                )}

                {/* Local Preview PiP */}
                <div className="absolute bottom-4 right-4 w-32 sm:w-44 aspect-[4/3] rounded-2xl overflow-hidden border-2 border-white/25 bg-[#0F2744] shadow-xl">
                  <div ref={localVideoRef} className="w-full h-full" />
                  {camOff && (
                    <div className="absolute inset-0 bg-[#0F2744] flex items-center justify-center text-xs text-white/70">
                      {lang === 'bn' ? 'ক্যামেরা বন্ধ' : 'Camera Off'}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>

          {/* Call Controls Bar */}
          <div className="py-3.5 px-4 bg-[#0B1E38] border-t border-white/10 flex items-center justify-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => void toggleMic()}
              className={`min-h-[48px] min-w-[48px] rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                micMuted ? 'bg-red-500 text-white' : 'bg-white/15 text-white hover:bg-white/25'
              }`}
              aria-label={micMuted ? 'Unmute microphone' : 'Mute microphone'}
            >
              {micMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
            </button>
            <button
              type="button"
              onClick={() => void toggleCam()}
              className={`min-h-[48px] min-w-[48px] rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                camOff ? 'bg-red-500 text-white' : 'bg-white/15 text-white hover:bg-white/25'
              }`}
              aria-label={camOff ? 'Turn camera on' : 'Turn camera off'}
            >
              {camOff ? <VideoOff className="w-5 h-5" /> : <Video className="w-5 h-5" />}
            </button>
            <button
              type="button"
              onClick={() => void handleLeave()}
              className="inline-flex items-center gap-2 px-5 min-h-[48px] rounded-full bg-[#DC2626] hover:bg-[#B91C1C] text-white text-sm font-medium cursor-pointer"
            >
              <PhoneOff className="w-4 h-4" />
              {lang === 'bn' ? 'কল শেষ করুন' : 'Leave Call'}
            </button>
          </div>
        </div>

        {/* RBAC Clinician Side Panel: Transcript + AI Research Prescription Assistant */}
        {isClinician && (
          <aside className="w-full lg:w-[440px] xl:w-[480px] bg-[#F6FAFD] border-l border-[#DCE7F2] flex flex-col overflow-y-auto p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#2563EB]" />
                <h3 className="text-sm font-bold text-[#12366A]">
                  {lang === 'bn' ? 'AI ক্লিনিক্যাল ট্রান্সক্রিপ্ট ও ড্রাফট' : 'AI Transcript & Care Plan Draft'}
                </h3>
              </div>
              {approvedAlready && (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#15803D] bg-[#F0FDF4] px-2.5 py-1 rounded-full border border-[#BBF7D0]">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {lang === 'bn' ? 'শেয়ার করা হয়েছে' : 'Approved'}
                </span>
              )}
            </div>

            <div className="p-3 rounded-xl bg-[#FFF7ED] border border-[#FED7AA] text-[11px] text-[#9A3412] leading-relaxed">
              {lang === 'bn'
                ? 'নিরাপত্তা নোট: AI রিসার্চ-ভিত্তিক খসড়া পরামর্শ তৈরি করে। শুধুমাত্র থেরাপিস্ট যাচাই ও অনুমোদন দিলেই অভিভাবক প্রেসক্রিপশন দেখতে পাবেন।'
                : 'Clinical safety: AI prepares an evidence-informed draft strictly for therapist review. Parents only see it after you approve.'}
            </div>

            {/* Transcript Capture */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-semibold text-[#12366A] flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-[#2563EB]" />
                  {lang === 'bn' ? 'কথোপকথন ট্রান্সক্রিপ্ট / সেশন নোট' : 'Session Transcript / Notes'}
                </label>
                <div className="flex items-center gap-1.5">
                  <select
                    value={speechLang}
                    onChange={(e) => setSpeechLang(e.target.value as 'bn-BD' | 'en-US')}
                    className="h-8 px-2 rounded-lg border border-[#DCE7F2] bg-white text-[11px] text-[#12366A]"
                  >
                    <option value="bn-BD">বাংলা (BN)</option>
                    <option value="en-US">English (EN)</option>
                  </select>
                  <button
                    type="button"
                    onClick={toggleListening}
                    className={`inline-flex items-center gap-1 px-2.5 h-8 rounded-lg text-[11px] font-medium cursor-pointer ${
                      listening
                        ? 'bg-[#DC2626] text-white'
                        : 'bg-white border border-[#DCE7F2] text-[#12366A] hover:bg-[#EEF5FB]'
                    }`}
                  >
                    <Radio className={`w-3.5 h-3.5 ${listening ? 'animate-pulse' : ''}`} />
                    {listening
                      ? lang === 'bn'
                        ? 'শোনা বন্ধ'
                        : 'Stop'
                      : lang === 'bn'
                        ? 'লাইভ ভয়েস'
                        : 'Live Capture'}
                  </button>
                </div>
              </div>
              <textarea
                rows={5}
                value={transcript}
                onChange={(e) => setTranscript(e.target.value)}
                placeholder={
                  lang === 'bn'
                    ? 'লাইভ ভয়েস চালু করুন অথবা শিশুর বয়স, লক্ষণ, কথোপকথন ও মূল্যায়ন নোট এখানে লিখুন...'
                    : 'Start live voice capture or type key observations, goals, and parent feedback...'
                }
                className="w-full p-3 rounded-xl border border-[#DCE7F2] bg-white text-xs text-[#12366A] leading-relaxed"
              />
            </div>

            {/* Generate AI Draft */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={analyzing || !aiEnabled}
                onClick={() => void handleAnalyzeWithAI()}
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-medium disabled:opacity-50 cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                {analyzing
                  ? lang === 'bn'
                    ? 'রিসার্চ বিশ্লেষণ চলছে...'
                    : 'Analyzing research...'
                  : lang === 'bn'
                    ? 'AI রিসার্চ ড্রাফট তৈরি করুন'
                    : 'Generate Evidence-Based Draft'}
              </button>
              <button
                type="button"
                disabled={savingNote}
                onClick={() => void saveDraftNote()}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 min-h-[44px] rounded-xl border border-[#DCE7F2] bg-white text-xs font-medium text-[#12366A] hover:bg-[#EEF5FB] cursor-pointer"
                title={lang === 'bn' ? 'ড্রাফট সেভ করুন' : 'Save Draft'}
              >
                <Save className="w-4 h-4" />
              </button>
            </div>

            {aiError && (
              <div className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B]">
                {aiError}
              </div>
            )}

            {/* Structured AI Research Draft */}
            {plan && (
              <div className="bg-white border border-[#DCE7F2] rounded-2xl p-4 space-y-3 text-xs text-[#334863]">
                <div>
                  <p className="font-bold text-[#12366A]">
                    {lang === 'bn' ? 'প্রাথমিক মূল্যায়ন সারাংশ' : 'Clinical Impression'}
                  </p>
                  <p className="mt-1 leading-relaxed">{plan.clinicalImpression}</p>
                </div>

                <div className="p-3 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE]">
                  <p className="font-bold text-[#1E40AF]">
                    {lang === 'bn' ? 'গবেষণাভিত্তিক সম্ভাব্য উন্নতির সময়সীমা' : 'Evidence-Based Progress Timeline'}
                  </p>
                  <p className="mt-1 text-[#1E3A8A] leading-relaxed">{plan.expectedTimelineRange}</p>
                </div>

                {plan.recommendedInterventions.length > 0 && (
                  <div className="space-y-2">
                    <p className="font-bold text-[#12366A]">
                      {lang === 'bn' ? 'প্রস্তাবিত থেরাপি ও হোম অ্যাক্টিভিটি' : 'Recommended Interventions'}
                    </p>
                    {plan.recommendedInterventions.map((item, idx) => (
                      <div key={idx} className="p-2.5 rounded-xl bg-[#F8FBFE] border border-[#DCE7F2] space-y-1">
                        <p className="font-semibold text-[#12366A]">{item.title}</p>
                        <p className="text-[11px] text-[#2563EB]">{item.frequency}</p>
                        <p className="leading-relaxed">{item.homeActivity}</p>
                        <p className="text-[11px] text-[#5F738D] italic">{item.evidenceNote}</p>
                      </div>
                    ))}
                  </div>
                )}

                {plan.milestoneCheckpoints.length > 0 && (
                  <div>
                    <p className="font-bold text-[#12366A] mb-1">
                      {lang === 'bn' ? 'পরবর্তী মাইলস্টোন চেকপয়েন্ট' : 'Milestone Checkpoints'}
                    </p>
                    <ul className="list-disc pl-4 space-y-0.5">
                      {plan.milestoneCheckpoints.map((m, i) => (
                        <li key={i}>{m}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {plan.redFlagsToEscalate.length > 0 && (
                  <div className="p-2.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B]">
                    <p className="font-bold mb-1">
                      {lang === 'bn' ? 'কখন দ্রুত বিশেষজ্ঞের পরামর্শ নেবেন' : 'When to Escalate'}
                    </p>
                    <ul className="list-disc pl-4 space-y-0.5">
                      {plan.redFlagsToEscalate.map((r, i) => (
                        <li key={i}>{r}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {citations.length > 0 && (
                  <div className="pt-2 border-t border-[#EEF5FB] space-y-1.5">
                    <p className="font-bold text-[#12366A]">
                      {lang === 'bn' ? 'রিসার্চ রেফারেন্স (Google Search যাচাইকৃত)' : 'Peer-Reviewed References'}
                    </p>
                    <div className="space-y-1">
                      {citations.map((c, idx) => (
                        <a
                          key={idx}
                          href={c.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-start gap-1.5 text-[11px] text-[#2563EB] hover:underline"
                        >
                          <ExternalLink className="w-3 h-3 mt-0.5 shrink-0" />
                          <span>
                            {c.title}
                            {c.source ? ` (${c.source})` : ''}
                          </span>
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Therapist Final Note & Sign-Off */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-[#12366A]">
                {lang === 'bn' ? 'থেরাপিস্টের চূড়ান্ত প্রেসক্রিপশন / নির্দেশনা' : 'Final Therapist Note'}
              </label>
              <textarea
                rows={3}
                value={therapistFinalNote}
                onChange={(e) => setTherapistFinalNote(e.target.value)}
                placeholder={
                  lang === 'bn'
                    ? 'AI ড্রাফটের সাথে আপনার নিজস্ব নির্দেশনা বা ফলো-আপ তারিখ যোগ করুন...'
                    : 'Add your clinical sign-off, personalized adjustments, and next review date...'
                }
                className="w-full p-3 rounded-xl border border-[#DCE7F2] bg-white text-xs text-[#12366A]"
              />
              <button
                type="button"
                disabled={approving}
                onClick={() => void approvePrescription()}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 min-h-[46px] rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-sm font-medium disabled:opacity-60 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                {approving
                  ? lang === 'bn'
                    ? 'অনুমোদন হচ্ছে...'
                    : 'Approving...'
                  : lang === 'bn'
                    ? 'অনুমোদন করে অভিভাবককে পাঠান'
                    : 'Approve & Share Care Plan'}
              </button>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
