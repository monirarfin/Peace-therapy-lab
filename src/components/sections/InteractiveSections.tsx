import React, { useEffect, useMemo, useState } from 'react';
import {
  Phone,
  MessageCircle,
  MapPin,
  Clock,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ArrowRight,
  Lock,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { buildWhatsAppUrl } from '../../lib/validation';
import { SafeImage } from './CoreSections';
import type { SiteSection } from '../../types';

export function BookingSection({
  section,
  prefilledService,
  prefilledNote,
}: {
  section: SiteSection;
  prefilledService: string;
  prefilledNote: string;
}) {
  const { lang, settings, sections, submitAppointment } = useApp();

  const serviceOptions = useMemo(() => {
    const svcSec = sections.find((s) => s.type === 'services');
    if (svcSec && svcSec.items.length > 0) {
      return svcSec.items.map((item) => (lang === 'bn' ? item.titleBn : item.titleEn));
    }
    return [
      lang === 'bn' ? 'স্পিচ অ্যান্ড ল্যাংগুয়েজ থেরাপি' : 'Speech & Language Therapy',
      lang === 'bn' ? 'অকুপেশনাল থেরাপি' : 'Occupational Therapy',
      lang === 'bn' ? 'এবিএ থেরাপি' : 'ABA Therapy',
      lang === 'bn' ? 'প্যারেন্ট ট্রেনিং' : 'Parent Training',
    ];
  }, [sections, lang]);

  const [parentName, setParentName] = useState('');
  const [childName, setChildName] = useState('');
  const [childAge, setChildAge] = useState('');
  const [phone, setPhone] = useState('');
  const [serviceName, setServiceName] = useState(serviceOptions[0] || '');
  const [preferredDate, setPreferredDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().split('T')[0];
  });
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (prefilledService) setServiceName(prefilledService);
  }, [prefilledService]);

  useEffect(() => {
    if (prefilledNote) setNotes(prefilledNote);
  }, [prefilledNote]);

  const waHref = buildWhatsAppUrl(
    settings.whatsapp,
    lang === 'bn'
      ? `আসসালামু আলাইকুম, আমি ${parentName || 'একজন অভিভাবক'}। সেবা: ${serviceName || 'স্পিচ থেরাপি'}।`
      : `Hello, I am ${parentName || 'a parent'} inquiring about ${serviceName || 'therapy'}.`,
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    const result = await submitAppointment({
      parentName,
      childName,
      childAge,
      phone,
      serviceName: serviceName || serviceOptions[0] || 'Consultation',
      preferredDate,
      notes,
    });
    setSubmitting(false);

    if (result.ok) {
      setSubmitted(true);
    } else {
      setErrorMsg(result.error || '');
    }
  };

  const resetForm = () => {
    setSubmitted(false);
    setParentName('');
    setChildName('');
    setChildAge('');
    setPhone('');
    setNotes('');
  };

  return (
    <section id={section.id} className="py-16 sm:py-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          {/* Contact column */}
          <div className="lg:col-span-5 space-y-6">
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#12366A] text-balance">
                {lang === 'bn' ? section.titleBn : section.titleEn}
              </h2>
              <p className="text-sm sm:text-base text-[#5F738D] leading-[1.7] mt-3">
                {lang === 'bn' ? section.subtitleBn : section.subtitleEn}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3">
              <a
                href={`tel:${settings.phone.replace(/\s+/g, '')}`}
                className="flex items-center gap-3.5 p-4 rounded-2xl bg-white border border-[#DCE7F2] hover:border-[#93C5FD] transition-colors min-h-[60px]"
              >
                <div className="w-10 h-10 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center shrink-0">
                  <Phone className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-xs text-[#5F738D]">
                    {lang === 'bn' ? 'সরাসরি ফোন কল' : 'Direct Phone Call'}
                  </p>
                  <p className="text-sm font-semibold text-[#12366A] tabular-nums">
                    {settings.phone}
                  </p>
                </div>
              </a>

              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-3.5 p-4 rounded-2xl bg-white border border-[#DCE7F2] hover:border-[#86EFAC] transition-colors min-h-[60px]"
              >
                <div className="w-10 h-10 rounded-xl bg-[#F0FDF4] text-[#16A34A] flex items-center justify-center shrink-0">
                  <MessageCircle className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-xs text-[#5F738D]">
                    {lang === 'bn' ? 'হোয়াটসঅ্যাপ মেসেজ' : 'WhatsApp Message'}
                  </p>
                  <p className="text-sm font-semibold text-[#12366A]">
                    {lang === 'bn' ? 'দ্রুত উত্তর পেতে চ্যাট করুন' : 'Start a calm chat'}
                  </p>
                </div>
              </a>
            </div>

            <div className="pt-4 border-t border-[#DCE7F2] space-y-3 text-sm text-[#5F738D]">
              <div className="flex items-start gap-2.5">
                <Clock className="w-4 h-4 text-[#0284C7] mt-0.5 shrink-0" />
                <span>{lang === 'bn' ? settings.hoursBn : settings.hoursEn}</span>
              </div>
              <div className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-[#EA580C] mt-0.5 shrink-0" />
                <span>{lang === 'bn' ? settings.addressBn : settings.addressEn}</span>
              </div>
              <div className="flex items-start gap-2.5 text-xs">
                <Lock className="w-3.5 h-3.5 text-[#16A34A] mt-0.5 shrink-0" />
                <span>
                  {lang === 'bn'
                    ? 'আপনার ফোন নম্বর ও শিশুর তথ্য সম্পূর্ণ গোপনীয় রাখা হয়।'
                    : 'Your phone number and child’s details are strictly visible only to our admin care team.'}
                </span>
              </div>
            </div>
          </div>

          {/* Form column */}
          <div className="lg:col-span-7 bg-white border border-[#DCE7F2] rounded-3xl p-6 sm:p-8">
            {submitted ? (
              <div className="py-8 text-center">
                <div className="w-14 h-14 rounded-full bg-[#F0FDF4] text-[#16A34A] flex items-center justify-center mx-auto mb-4">
                  <CheckCircle2 className="w-7 h-7" />
                </div>
                <h3 className="text-xl font-bold text-[#12366A] mb-2">
                  {lang === 'bn'
                    ? 'আপনার অ্যাপয়েন্টমেন্ট অনুরোধ গৃহীত হয়েছে'
                    : 'Appointment Request Received'}
                </h3>
                <p className="text-sm text-[#5F738D] max-w-md mx-auto leading-relaxed mb-6">
                  {lang === 'bn'
                    ? 'ধন্যবাদ। আমাদের টিম শীঘ্রই আপনার দেওয়া নম্বরে যোগাযোগ করে সময় নিশ্চিত করবে।'
                    : 'Thank you for trusting Peace Therapy Lab. Our care team will reach out shortly to confirm your slot.'}
                </p>
                <div className="flex flex-wrap items-center justify-center gap-3">
                  <a
                    href={waHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] rounded-xl bg-[#16A34A] text-white text-sm font-medium hover:bg-[#15803D] transition-colors"
                  >
                    <MessageCircle className="w-4 h-4" />
                    {lang === 'bn' ? 'হোয়াটসঅ্যাপে নিশ্চিত করুন' : 'Confirm on WhatsApp'}
                  </a>
                  <button
                    type="button"
                    onClick={resetForm}
                    className="px-5 py-2.5 min-h-[44px] rounded-xl border border-[#DCE7F2] text-sm font-medium text-[#12366A] hover:bg-[#F6FAFD] transition-colors cursor-pointer"
                  >
                    {lang === 'bn' ? 'নতুন অনুরোধ করুন' : 'Submit Another'}
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#334863] mb-1.5">
                      {lang === 'bn' ? 'অভিভাবকের নাম *' : 'Parent / Guardian Name *'}
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={100}
                      value={parentName}
                      onChange={(e) => setParentName(e.target.value)}
                      placeholder={lang === 'bn' ? 'যেমন: রফিকুল ইসলাম' : 'e.g. Rafiqul Islam'}
                      className="w-full min-h-[46px] px-3.5 rounded-xl border border-[#DCE7F2] bg-[#F8FBFE] text-sm text-[#12366A] focus:outline-none focus:border-[#2563EB] focus:bg-white transition-colors"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#334863] mb-1.5">
                      {lang === 'bn' ? 'মোবাইল নম্বর *' : 'Phone Number *'}
                    </label>
                    <input
                      type="tel"
                      required
                      maxLength={25}
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="017XX-XXXXXX"
                      className="w-full min-h-[46px] px-3.5 rounded-xl border border-[#DCE7F2] bg-[#F8FBFE] text-sm text-[#12366A] tabular-nums focus:outline-none focus:border-[#2563EB] focus:bg-white transition-colors"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#334863] mb-1.5">
                      {lang === 'bn' ? 'শিশুর / ব্যক্তির নাম *' : 'Child / Client Name *'}
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={100}
                      value={childName}
                      onChange={(e) => setChildName(e.target.value)}
                      placeholder={lang === 'bn' ? 'নাম লিখুন' : 'Full name'}
                      className="w-full min-h-[46px] px-3.5 rounded-xl border border-[#DCE7F2] bg-[#F8FBFE] text-sm text-[#12366A] focus:outline-none focus:border-[#2563EB] focus:bg-white transition-colors"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#334863] mb-1.5">
                      {lang === 'bn' ? 'বয়স *' : 'Age *'}
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={40}
                      value={childAge}
                      onChange={(e) => setChildAge(e.target.value)}
                      placeholder={lang === 'bn' ? 'যেমন: ৩.৫ বছর' : 'e.g. 3.5 years'}
                      className="w-full min-h-[46px] px-3.5 rounded-xl border border-[#DCE7F2] bg-[#F8FBFE] text-sm text-[#12366A] tabular-nums focus:outline-none focus:border-[#2563EB] focus:bg-white transition-colors"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#334863] mb-1.5">
                      {lang === 'bn' ? 'প্রয়োজনীয় সেবা *' : 'Service Needed *'}
                    </label>
                    <select
                      value={serviceName}
                      onChange={(e) => setServiceName(e.target.value)}
                      className="w-full min-h-[46px] px-3.5 rounded-xl border border-[#DCE7F2] bg-[#F8FBFE] text-sm text-[#12366A] focus:outline-none focus:border-[#2563EB] focus:bg-white transition-colors"
                    >
                      {serviceOptions.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                      <option value={lang === 'bn' ? 'সাধারণ পরামর্শ' : 'General Consultation'}>
                        {lang === 'bn' ? 'সাধারণ পরামর্শ' : 'General Consultation'}
                      </option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#334863] mb-1.5">
                      {lang === 'bn' ? 'পছন্দের তারিখ *' : 'Preferred Date *'}
                    </label>
                    <input
                      type="date"
                      required
                      value={preferredDate}
                      onChange={(e) => setPreferredDate(e.target.value)}
                      className="w-full min-h-[46px] px-3.5 rounded-xl border border-[#DCE7F2] bg-[#F8FBFE] text-sm text-[#12366A] tabular-nums focus:outline-none focus:border-[#2563EB] focus:bg-white transition-colors"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#334863] mb-1.5">
                    {lang === 'bn' ? 'সংক্ষিপ্ত নোট (ঐচ্ছিক)' : 'Brief Notes (Optional)'}
                  </label>
                  <textarea
                    rows={3}
                    maxLength={1000}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder={
                      lang === 'bn'
                        ? 'আপনার শিশুর কথা বলা, বোঝা বা আচরণের যেকোনো বিষয় সংক্ষেপে লিখতে পারেন...'
                        : 'Share anything that will help us prepare calmly for your visit...'
                    }
                    className="w-full px-3.5 py-3 rounded-xl border border-[#DCE7F2] bg-[#F8FBFE] text-sm text-[#12366A] focus:outline-none focus:border-[#2563EB] focus:bg-white transition-colors resize-y"
                  />
                </div>

                {errorMsg && (
                  <p className="text-sm text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-xl px-4 py-2.5">
                    {errorMsg}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#2563EB] text-white text-sm sm:text-base font-medium hover:bg-[#1D4ED8] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {submitting
                    ? lang === 'bn'
                      ? 'পাঠানো হচ্ছে...'
                      : 'Submitting...'
                    : lang === 'bn'
                      ? section.ctaLabelBn || 'বুকিং অনুরোধ পাঠান'
                      : section.ctaLabelEn || 'Send Appointment Request'}
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

export function CustomTextSection({
  section,
  onBook,
}: {
  section: SiteSection;
  onBook: (service?: string) => void;
}) {
  const { lang } = useApp();
  const hasImage = Boolean(section.imageUrl);

  return (
    <section id={section.id} className="py-14 sm:py-20 bg-white border-b border-[#DCE7F2]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div
          className={`grid grid-cols-1 gap-8 lg:gap-12 items-center ${
            hasImage ? 'lg:grid-cols-12' : 'max-w-3xl'
          }`}
        >
          <div className={hasImage ? 'lg:col-span-7' : ''}>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#12366A] text-balance mb-3">
              {lang === 'bn' ? section.titleBn : section.titleEn}
            </h2>
            {(section.subtitleBn || section.subtitleEn) && (
              <p className="text-base text-[#334863] leading-relaxed mb-4">
                {lang === 'bn' ? section.subtitleBn : section.subtitleEn}
              </p>
            )}
            {(section.bodyBn || section.bodyEn) && (
              <p className="text-sm sm:text-base text-[#5F738D] leading-[1.75] whitespace-pre-line mb-6">
                {lang === 'bn' ? section.bodyBn : section.bodyEn}
              </p>
            )}
            {(section.ctaLabelBn || section.ctaLabelEn) && (
              <button
                type="button"
                onClick={() => onBook()}
                className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] rounded-xl bg-[#2563EB] text-white text-sm font-medium hover:bg-[#1D4ED8] transition-colors cursor-pointer"
              >
                {lang === 'bn' ? section.ctaLabelBn : section.ctaLabelEn}
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>

          {hasImage && (
            <div className="lg:col-span-5">
              <div className="rounded-2xl overflow-hidden border border-[#DCE7F2] bg-[#F6FAFD]">
                <SafeImage
                  src={section.imageUrl}
                  alt={lang === 'bn' ? section.titleBn : section.titleEn}
                  fallbackTitle={lang === 'bn' ? section.titleBn : section.titleEn}
                  className="w-full h-72 object-cover"
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

export function FaqSection({ section }: { section: SiteSection }) {
  const { lang } = useApp();
  const [openId, setOpenId] = useState<string>(section.items[0]?.id || '');

  return (
    <section id={section.id} className="py-16 sm:py-24 bg-[#F6FAFD] border-b border-[#DCE7F2]">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-10">
          <h2 className="text-2xl sm:text-3xl font-bold text-[#12366A] text-balance">
            {lang === 'bn' ? section.titleBn : section.titleEn}
          </h2>
          {(section.subtitleBn || section.subtitleEn) && (
            <p className="text-sm sm:text-base text-[#5F738D] mt-3 leading-relaxed">
              {lang === 'bn' ? section.subtitleBn : section.subtitleEn}
            </p>
          )}
        </div>

        <div className="divide-y divide-[#DCE7F2] border-y border-[#DCE7F2] bg-white rounded-2xl overflow-hidden">
          {section.items.map((item) => {
            const open = openId === item.id;
            return (
              <div key={item.id}>
                <button
                  type="button"
                  onClick={() => setOpenId(open ? '' : item.id)}
                  className="w-full px-6 py-5 min-h-[56px] flex items-center justify-between gap-4 text-left hover:bg-[#F8FBFE] transition-colors cursor-pointer"
                >
                  <span className="text-sm sm:text-base font-semibold text-[#12366A]">
                    {lang === 'bn' ? item.titleBn : item.titleEn}
                  </span>
                  {open ? (
                    <ChevronUp className="w-5 h-5 text-[#2563EB] shrink-0" />
                  ) : (
                    <ChevronDown className="w-5 h-5 text-[#5F738D] shrink-0" />
                  )}
                </button>
                {open && (
                  <div className="px-6 pb-5 text-sm sm:text-base text-[#5F738D] leading-[1.75]">
                    {lang === 'bn' ? item.descBn : item.descEn}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export function TestimonialsSection({ section }: { section: SiteSection }) {
  const { lang } = useApp();

  return (
    <section id={section.id} className="py-16 sm:py-24 bg-white border-b border-[#DCE7F2]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mb-10">
          <h2 className="text-2xl sm:text-3xl font-bold text-[#12366A] text-balance">
            {lang === 'bn' ? section.titleBn : section.titleEn}
          </h2>
          {(section.subtitleBn || section.subtitleEn) && (
            <p className="text-sm sm:text-base text-[#5F738D] mt-3 leading-relaxed">
              {lang === 'bn' ? section.subtitleBn : section.subtitleEn}
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {section.items.map((item) => (
            <article
              key={item.id}
              className="p-6 rounded-2xl bg-[#F6FAFD] border border-[#DCE7F2] flex flex-col justify-between"
            >
              <p className="text-sm sm:text-base text-[#334863] leading-[1.75] mb-6">
                “{lang === 'bn' ? item.descBn : item.descEn}”
              </p>
              <div className="pt-4 border-t border-[#DCE7F2]">
                <p className="text-sm font-semibold text-[#12366A]">
                  {lang === 'bn' ? item.titleBn : item.titleEn}
                </p>
                {(item.extraBn || item.extraEn) && (
                  <p className="text-xs text-[#5F738D] mt-0.5">
                    {lang === 'bn' ? item.extraBn : item.extraEn}
                  </p>
                )}
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

export function CtaBannerSection({
  section,
  onBook,
}: {
  section: SiteSection;
  onBook: (service?: string) => void;
}) {
  const { lang, settings } = useApp();
  const waHref = buildWhatsAppUrl(
    settings.whatsapp,
    lang === 'bn'
      ? 'আসসালামু আলাইকুম, আমি পিস থেরাপি ল্যাবে পরামর্শ নিতে চাই।'
      : 'Hello Peace Therapy Lab, I would like to schedule a calm first conversation.',
  );

  return (
    <section id={section.id} className="py-12 sm:py-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="rounded-3xl bg-[#12366A] text-white px-6 sm:px-10 py-10 sm:py-14 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="max-w-2xl">
            <h2 className="text-2xl sm:text-3xl font-bold text-balance">
              {lang === 'bn' ? section.titleBn : section.titleEn}
            </h2>
            {(section.subtitleBn || section.subtitleEn) && (
              <p className="text-sm sm:text-base text-white/80 mt-3 leading-relaxed">
                {lang === 'bn' ? section.subtitleBn : section.subtitleEn}
              </p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onBook()}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 min-h-[48px] rounded-xl bg-white text-[#12366A] text-sm font-semibold hover:bg-[#EFF6FF] transition-colors cursor-pointer whitespace-nowrap"
            >
              {lang === 'bn'
                ? section.ctaLabelBn || 'অ্যাপয়েন্টমেন্ট নিন'
                : section.ctaLabelEn || 'Book Appointment'}
              <ArrowRight className="w-4 h-4" />
            </button>
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[48px] rounded-xl border border-white/25 text-white text-sm font-medium hover:bg-white/10 transition-colors whitespace-nowrap"
            >
              <MessageCircle className="w-4 h-4" />
              {lang === 'bn' ? 'হোয়াটসঅ্যাপ' : 'WhatsApp'}
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
