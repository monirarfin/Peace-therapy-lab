import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  Check,
  ArrowRight,
  Wind,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { SiteSection } from '../../types';

type BreathingPatternKey = 'box' | 'relax';

interface BreathPhase {
  key: 'inhale' | 'hold1' | 'exhale' | 'hold2';
  labelBn: string;
  labelEn: string;
  seconds: number;
  scale: number;
}

const PATTERNS: Record<
  BreathingPatternKey,
  { nameBn: string; nameEn: string; descBn: string; descEn: string; phases: BreathPhase[] }
> = {
  box: {
    nameBn: 'বক্স শ্বাস (৪-৪-৪-৪)',
    nameEn: 'Box Breathing (4-4-4-4)',
    descBn: 'তাৎক্ষণিক প্রশান্তি ও মনোযোগ ফিরিয়ে আনার জন্য',
    descEn: 'Balanced rhythm to settle overwhelm quickly',
    phases: [
      { key: 'inhale', labelBn: 'নাক দিয়ে ধীরে শ্বাস নিন', labelEn: 'Breathe in gently', seconds: 4, scale: 1.24 },
      { key: 'hold1', labelBn: 'শান্তভাবে ধরে রাখুন', labelEn: 'Hold softly', seconds: 4, scale: 1.24 },
      { key: 'exhale', labelBn: 'মুখ দিয়ে ধীরে ছেড়ে দিন', labelEn: 'Exhale slowly', seconds: 4, scale: 0.9 },
      { key: 'hold2', labelBn: 'বিরাম নিন', labelEn: 'Rest calmly', seconds: 4, scale: 0.9 },
    ],
  },
  relax: {
    nameBn: 'গভীর আরাম (৪-৭-৮)',
    nameEn: 'Deep Calm (4-7-8)',
    descBn: 'ক্লান্ত সন্ধ্যা বা মানসিক চাপ কমানোর জন্য',
    descEn: 'Longer exhale to release evening tension',
    phases: [
      { key: 'inhale', labelBn: 'নাক দিয়ে শ্বাস নিন', labelEn: 'Inhale deeply', seconds: 4, scale: 1.26 },
      { key: 'hold1', labelBn: 'ধীরে ধরে রাখুন', labelEn: 'Hold gently', seconds: 7, scale: 1.26 },
      { key: 'exhale', labelBn: 'লম্বা করে ছেড়ে দিন', labelEn: 'Release slowly', seconds: 8, scale: 0.88 },
    ],
  },
};

export function BreathingSection({ section }: { section: SiteSection }) {
  const { lang } = useApp();
  const [pattern, setPattern] = useState<BreathingPatternKey>('box');
  const [running, setRunning] = useState(false);
  const [phaseIdx, setPhaseIdx] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(PATTERNS.box.phases[0].seconds);
  const [cycles, setCycles] = useState(0);

  const activePattern = PATTERNS[pattern];
  const currentPhase = activePattern.phases[phaseIdx] || activePattern.phases[0];

  const handleSelectPattern = (next: BreathingPatternKey) => {
    setRunning(false);
    setPattern(next);
    setPhaseIdx(0);
    setSecondsLeft(PATTERNS[next].phases[0].seconds);
    setCycles(0);
  };

  const handleReset = () => {
    setRunning(false);
    setPhaseIdx(0);
    setSecondsLeft(activePattern.phases[0].seconds);
    setCycles(0);
  };

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev > 1) return prev - 1;
        const nextIdx = (phaseIdx + 1) % activePattern.phases.length;
        setPhaseIdx(nextIdx);
        if (nextIdx === 0) {
          setCycles((c) => c + 1);
        }
        return activePattern.phases[nextIdx].seconds;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [running, phaseIdx, activePattern.phases]);

  const orbScale = running ? currentPhase.scale : 1;

  return (
    <section id={section.id} className="py-16 sm:py-24 bg-[#F0F7FD] border-b border-[#DCE7F2]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Copy & pattern picker */}
          <div className="lg:col-span-6">
            <h2 className="text-2xl sm:text-3xl font-bold text-[#12366A] text-balance mb-4">
              {lang === 'bn' ? section.titleBn : section.titleEn}
            </h2>
            <p className="text-sm sm:text-base text-[#334863] leading-[1.7] mb-4">
              {lang === 'bn' ? section.subtitleBn : section.subtitleEn}
            </p>
            {(section.bodyBn || section.bodyEn) && (
              <p className="text-sm text-[#5F738D] leading-[1.7] mb-8">
                {lang === 'bn' ? section.bodyBn : section.bodyEn}
              </p>
            )}

            <div className="flex flex-col sm:flex-row gap-3 mb-7">
              {(['box', 'relax'] as BreathingPatternKey[]).map((key) => {
                const p = PATTERNS[key];
                const selected = pattern === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => handleSelectPattern(key)}
                    className={`flex-1 text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                      selected
                        ? 'bg-white border-[#2563EB]'
                        : 'bg-white/60 border-[#DCE7F2] hover:bg-white'
                    }`}
                  >
                    <p className="text-sm font-semibold text-[#12366A]">
                      {lang === 'bn' ? p.nameBn : p.nameEn}
                    </p>
                    <p className="text-xs text-[#5F738D] mt-1">
                      {lang === 'bn' ? p.descBn : p.descEn}
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setRunning((v) => !v)}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 min-h-[48px] rounded-xl bg-[#0284C7] text-white text-sm font-medium hover:bg-[#0369A1] transition-colors cursor-pointer whitespace-nowrap"
              >
                {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                {running
                  ? lang === 'bn'
                    ? 'বিরতি দিন'
                    : 'Pause'
                  : lang === 'bn'
                    ? 'শ্বাস অনুশীলন শুরু করুন'
                    : 'Start Breathing'}
              </button>

              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center justify-center gap-2 px-4 py-3 min-h-[48px] rounded-xl bg-white border border-[#DCE7F2] text-sm font-medium text-[#334863] hover:bg-[#F8FBFE] transition-colors cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-4 h-4" />
                {lang === 'bn' ? 'রিসেট' : 'Reset'}
              </button>
            </div>
          </div>

          {/* Interactive breathing orb */}
          <div className="lg:col-span-6 flex flex-col items-center justify-center py-6">
            <div className="relative w-64 h-64 sm:w-72 sm:h-72 flex items-center justify-center">
              <div
                className="breathing-orb absolute inset-4 rounded-full bg-[#0EA5E9]/12 transition-transform ease-in-out"
                style={{
                  transform: `scale(${orbScale})`,
                  transitionDuration: running ? `${currentPhase.seconds * 900}ms` : '600ms',
                }}
              />
              <div
                className="breathing-orb absolute inset-10 rounded-full bg-[#0EA5E9]/20 transition-transform ease-in-out"
                style={{
                  transform: `scale(${orbScale})`,
                  transitionDuration: running ? `${currentPhase.seconds * 900}ms` : '600ms',
                }}
              />
              <div className="relative z-10 w-36 h-36 sm:w-40 sm:h-40 rounded-full bg-white border border-[#BAE6FD] flex flex-col items-center justify-center text-center px-4">
                <Wind className="w-5 h-5 text-[#0284C7] mb-1.5" />
                <span className="text-3xl font-bold text-[#12366A] tabular-nums leading-none">
                  {secondsLeft}
                </span>
                <span className="text-xs font-medium text-[#0369A1] mt-2 leading-snug">
                  {running
                    ? lang === 'bn'
                      ? currentPhase.labelBn
                      : currentPhase.labelEn
                    : lang === 'bn'
                      ? 'প্রস্তুত'
                      : 'Ready'}
                </span>
              </div>
            </div>

            <p className="text-xs sm:text-sm text-[#5F738D] mt-4 tabular-nums">
              {lang === 'bn'
                ? `সম্পন্ন রাউন্ড: ${cycles} · প্রতিদিন ৩–৫ রাউন্ড যথেষ্ট`
                : `Completed cycles: ${cycles} · Even 3 calm rounds help`}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

export function ChecklistSection({
  section,
  onBook,
}: {
  section: SiteSection;
  onBook: (service?: string, note?: string) => void;
}) {
  const { lang, trackEvent } = useApp();
  const [ageGroup, setAgeGroup] = useState<'1-2' | '2-3' | '3-5'>('2-3');
  const [answers, setAnswers] = useState<Record<string, 'yes' | 'no'>>({});
  const completedGroupsRef = useRef<Set<string>>(new Set());

  const visibleItems = useMemo(
    () => section.items.filter((i) => (i.category || '2-3') === ageGroup),
    [section.items, ageGroup],
  );

  const yesCount = visibleItems.filter((i) => answers[i.id] === 'yes').length;
  const noCount = visibleItems.filter((i) => answers[i.id] === 'no').length;
  const answeredCount = yesCount + noCount;

  useEffect(() => {
    if (
      visibleItems.length > 0 &&
      answeredCount === visibleItems.length &&
      !completedGroupsRef.current.has(ageGroup)
    ) {
      completedGroupsRef.current.add(ageGroup);
      trackEvent('CompleteRegistration', {
        content_name: `Checklist ${ageGroup}y`,
        content_category: 'checklist',
        status: noCount >= 2 ? 'recommended_consult' : 'steady',
      });
    }
  }, [answeredCount, visibleItems.length, ageGroup, noCount, trackEvent]);

  const setChoice = (id: string, val: 'yes' | 'no') => {
    setAnswers((prev) => ({ ...prev, [id]: val }));
  };

  const ageTabs: Array<{ id: '1-2' | '2-3' | '3-5'; bn: string; en: string }> = [
    { id: '1-2', bn: '১–২ বছর', en: '1–2 Years' },
    { id: '2-3', bn: '২–৩ বছর', en: '2–3 Years' },
    { id: '3-5', bn: '৩–৫ বছর', en: '3–5 Years' },
  ];

  const summaryText = useMemo(() => {
    if (answeredCount === 0) return null;
    if (noCount >= 2) {
      return {
        title:
          lang === 'bn'
            ? 'একজন স্পিচ বিশেষজ্ঞের সাথে কথা বলা উপকারী হতে পারে'
            : 'A gentle check-in with a speech specialist may help',
        desc:
          lang === 'bn'
            ? 'প্রত্যেক শিশুর বিকাশের গতি আলাদা, তবে কয়েকটি মাইলস্টোনে এখনো সহায়তার প্রয়োজন দেখা যাচ্ছে। চিন্তিত না হয়ে একটি বন্ধুত্বপূর্ণ অ্যাসেসমেন্ট বুক করুন।'
            : 'Every child develops at their own pace. Since a few milestones are still emerging, a relaxed consultation can give you clarity and peace of mind.',
      };
    }
    if (noCount === 1) {
      return {
        title:
          lang === 'bn'
            ? 'নিয়মিত পর্যবেক্ষণ ও খেলাচ্ছলে অনুশীলন চালিয়ে যান'
            : 'Keep encouraging playful daily communication',
        desc:
          lang === 'bn'
            ? 'বেশিরভাগ মাইলস্টোন ইতিবাচক। কোনো বিষয়ে দ্বিধা থাকলে আমাদের সাথে সহজেই কথা বলতে পারেন।'
            : 'Most milestones look steady. If you have any lingering question, our team is happy to talk through simple home activities.',
      };
    }
    return {
      title:
        lang === 'bn'
          ? 'চমৎকার যোগাযোগ অগ্রগতি দেখা যাচ্ছে'
          : 'Encouraging communication progress',
      desc:
        lang === 'bn'
          ? 'আপনার উত্তর অনুযায়ী যোগাযোগের সাধারণ ধাপগুলো সুন্দরভাবে এগোচ্ছে। যেকোনো নতুন প্রশ্নে আমরা সবসময় পাশে আছি।'
          : 'Based on your answers, everyday communication skills are coming along warmly. Reach out anytime if questions arise.',
    };
  }, [answeredCount, noCount, lang]);

  return (
    <section id={section.id} className="py-16 sm:py-24 bg-white border-b border-[#DCE7F2]">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mb-8">
          <h2 className="text-2xl sm:text-3xl font-bold text-[#12366A] text-balance">
            {lang === 'bn' ? section.titleBn : section.titleEn}
          </h2>
          <p className="text-sm sm:text-base text-[#5F738D] leading-relaxed mt-3">
            {lang === 'bn' ? section.subtitleBn : section.subtitleEn}
          </p>
        </div>

        {/* Age tabs */}
        <div className="inline-flex p-1 rounded-xl bg-[#EEF5FB] mb-6 w-full sm:w-auto">
          {ageTabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setAgeGroup(t.id)}
              className={`flex-1 sm:flex-none px-4 sm:px-5 py-2.5 min-h-[42px] text-sm font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                ageGroup === t.id
                  ? 'bg-white text-[#12366A] shadow-xs'
                  : 'text-[#5F738D] hover:text-[#12366A]'
              }`}
            >
              {lang === 'bn' ? t.bn : t.en}
            </button>
          ))}
        </div>

        {/* Checklist rows */}
        <div className="border border-[#DCE7F2] rounded-2xl divide-y divide-[#DCE7F2] overflow-hidden bg-white">
          {visibleItems.map((item) => {
            const val = answers[item.id];
            return (
              <div
                key={item.id}
                className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <p className="text-sm sm:text-base text-[#12366A] leading-relaxed pr-2">
                  {lang === 'bn' ? item.titleBn : item.titleEn}
                </p>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setChoice(item.id, 'yes')}
                    className={`min-h-[44px] min-w-[76px] px-4 rounded-lg border text-sm font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                      val === 'yes'
                        ? 'bg-[#16A34A] border-[#16A34A] text-white'
                        : 'bg-[#F8FBFE] border-[#DCE7F2] text-[#334863] hover:border-[#86EFAC]'
                    }`}
                  >
                    {val === 'yes' && <Check className="w-4 h-4" />}
                    {lang === 'bn' ? 'হ্যাঁ' : 'Yes'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setChoice(item.id, 'no')}
                    className={`min-h-[44px] min-w-[92px] px-4 rounded-lg border text-sm font-medium inline-flex items-center justify-center transition-colors cursor-pointer whitespace-nowrap ${
                      val === 'no'
                        ? 'bg-[#EA580C] border-[#EA580C] text-white'
                        : 'bg-[#F8FBFE] border-[#DCE7F2] text-[#334863] hover:border-[#FDBA74]'
                    }`}
                  >
                    {lang === 'bn' ? 'এখনো নয়' : 'Not yet'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Calm encouraging reflection */}
        {summaryText && (
          <div className="mt-6 p-6 rounded-2xl bg-[#F0F7FD] border border-[#BFDBFE] flex flex-col md:flex-row md:items-center justify-between gap-5">
            <div>
              <p className="text-base font-semibold text-[#12366A] mb-1">
                {summaryText.title}
              </p>
              <p className="text-sm text-[#334863] leading-relaxed max-w-2xl">
                {summaryText.desc}
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                onBook(
                  lang === 'bn'
                    ? 'স্পিচ অ্যান্ড ল্যাংগুয়েজ থেরাপি'
                    : 'Speech & Language Therapy',
                  lang === 'bn'
                    ? `চেকলিস্ট (${ageGroup} বছর): হ্যাঁ ${yesCount}, এখনো নয় ${noCount}`
                    : `Checklist (${ageGroup} yrs): Yes ${yesCount}, Not yet ${noCount}`,
                )
              }
              className="shrink-0 inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[46px] rounded-xl bg-[#2563EB] text-white text-sm font-medium hover:bg-[#1D4ED8] transition-colors cursor-pointer whitespace-nowrap"
            >
              {lang === 'bn'
                ? section.ctaLabelBn || 'ফলাফল নিয়ে কথা বলুন'
                : section.ctaLabelEn || 'Discuss with Specialist'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
