import React, { useEffect, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Send,
  ShieldCheck,
  Trash2,
  Save,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { validateTrackingConfigDraft } from '../../lib/tracking';
import type { TrackingConfig } from '../../types';

function ToggleRow({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <label className="flex items-start justify-between gap-4 py-2.5 cursor-pointer select-none">
      <div className="min-w-0">
        <p className="text-sm font-medium text-[#12366A]">{label}</p>
        {hint && <p className="text-xs text-[#5F738D] mt-0.5 leading-relaxed">{hint}</p>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative shrink-0 mt-0.5 w-11 h-6 rounded-full transition-colors cursor-pointer ${
          checked ? 'bg-[#2563EB]' : 'bg-[#CBD5E1]'
        }`}
      >
        <span
          className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
            checked ? 'translate-x-5' : 'translate-x-0'
          }`}
        />
      </button>
    </label>
  );
}

export function TrackingPanel() {
  const {
    lang,
    trackingConfig,
    trackingHealth,
    refreshTrackingHealth,
    saveTrackingConfig,
    sendTestTrackingEvent,
    recentTrackEvents,
    clearRecentTrackEvents,
  } = useApp();

  const [draft, setDraft] = useState<TrackingConfig>(trackingConfig);
  const [saving, setSaving] = useState(false);
  const [checkingHealth, setCheckingHealth] = useState(false);
  const [testing, setTesting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  useEffect(() => {
    setDraft(trackingConfig);
  }, [trackingConfig]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const check = validateTrackingConfigDraft(draft);
    if (!check.ok) {
      setErrorMsg(
        lang === 'bn' ? check.errorBn || 'তথ্য সঠিক নয়।' : check.errorEn || 'Invalid values.',
      );
      return;
    }
    setSaving(true);
    await saveTrackingConfig({
      pixelEnabled: draft.pixelEnabled,
      pixelId: draft.pixelId.trim(),
      capiEnabled: draft.capiEnabled,
      advancedMatching: draft.advancedMatching,
      ga4Enabled: draft.ga4Enabled,
      ga4MeasurementId: draft.ga4MeasurementId.trim().toUpperCase(),
      gtmEnabled: draft.gtmEnabled,
      gtmContainerId: draft.gtmContainerId.trim().toUpperCase(),
      domainVerificationCode: draft.domainVerificationCode.trim(),
      serverGtmUrl: draft.serverGtmUrl.trim(),
      consentBannerEnabled: draft.consentBannerEnabled,
      testModeEnabled: draft.testModeEnabled,
      testEventCode: draft.testEventCode.trim(),
      trackPageView: draft.trackPageView,
      trackViewContent: draft.trackViewContent,
      trackContact: draft.trackContact,
      trackLead: draft.trackLead,
      trackChecklist: draft.trackChecklist,
      trackScrollDepth: draft.trackScrollDepth,
    });
    setSaving(false);
  };

  const handleRefreshHealth = async () => {
    setCheckingHealth(true);
    await refreshTrackingHealth();
    setCheckingHealth(false);
  };

  const handleTestEvent = async () => {
    setTestResult(null);
    setTesting(true);
    const res = await sendTestTrackingEvent({
      pixelId: draft.pixelId.trim(),
      testEventCode: draft.testEventCode.trim(),
      serverGtmUrl: draft.serverGtmUrl.trim(),
    });
    setTesting(false);

    if (res.sentToMeta || res.sentToServerGtm) {
      setTestResult({
        ok: true,
        message:
          lang === 'bn'
            ? `টেস্ট ইভেন্ট সফলভাবে পাঠানো হয়েছে।${res.sentToMeta ? ' (Meta CAPI: গৃহীত)' : ''}${res.sentToServerGtm ? ' (Server GTM: গৃহীত)' : ''}`
            : `Test event delivered successfully.${res.sentToMeta ? ' (Meta CAPI: received)' : ''}${res.sentToServerGtm ? ' (Server GTM: received)' : ''}`,
      });
    } else if (res.skippedReason === 'missing_server_token') {
      setTestResult({
        ok: false,
        message:
          lang === 'bn'
            ? 'সার্ভারে META_CAPI_ACCESS_TOKEN এখনো সেট করা হয়নি। Secrets / .env-এ টোকেনটি যুক্ত করে আবার চেষ্টা করুন।'
            : 'META_CAPI_ACCESS_TOKEN is not set on the server yet. Add it to Secrets / .env and retry.',
      });
    } else if (res.skippedReason === 'missing_pixel_id') {
      setTestResult({
        ok: false,
        message:
          lang === 'bn'
            ? 'অনুগ্রহ করে আগে একটি সঠিক Meta Pixel ID লিখুন।'
            : 'Please enter a valid Meta Pixel ID first.',
      });
    } else {
      setTestResult({
        ok: false,
        message:
          lang === 'bn'
            ? `টেস্ট ইভেন্ট পাঠানো যায়নি (${res.skippedReason || res.error || 'unknown'})। Pixel ID ও টোকেন যাচাই করুন।`
            : `Test event failed (${res.skippedReason || res.error || 'unknown'}). Please verify Pixel ID and server token.`,
      });
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-5">
      {/* Server-Side CAPI Health Card */}
      <div className="p-4 rounded-2xl border border-[#DCE7F2] bg-[#F8FBFE] space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <ShieldCheck className="w-5 h-5 text-[#2563EB] shrink-0 mt-0.5" />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[#12366A]">
                {lang === 'bn'
                  ? 'সার্ভার-সাইড ট্র্যাকিং (Meta CAPI) স্ট্যাটাস'
                  : 'Server-Side Tracking (Meta CAPI) Status'}
              </p>
              <p className="text-xs text-[#5F738D] mt-0.5 leading-relaxed">
                {trackingHealth.capiConfigured
                  ? lang === 'bn'
                    ? `সার্ভার টোকেন যুক্ত আছে — Meta Graph ${trackingHealth.graphVersion} দিয়ে ইভেন্ট নিরাপদে পাঠানো হচ্ছে।`
                    : `Server token configured — forwarding safely via Meta Graph ${trackingHealth.graphVersion}.`
                  : lang === 'bn'
                    ? 'নিরাপত্তার জন্য CAPI Access Token ডাটাবেসে রাখা হয় না। আপনার প্রজেক্টের Secrets / .env ফাইলে META_CAPI_ACCESS_TOKEN যুক্ত করুন।'
                    : 'For security, your CAPI Access Token is never stored in the database. Add META_CAPI_ACCESS_TOKEN in Secrets / .env.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void handleRefreshHealth()}
            className="shrink-0 inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-lg border border-[#DCE7F2] bg-white text-xs font-medium text-[#334863] hover:bg-[#EEF5FB] cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${checkingHealth ? 'animate-spin' : ''}`} />
            {lang === 'bn' ? 'চেক' : 'Check'}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-medium ${
              trackingHealth.capiConfigured
                ? 'bg-[#F0FDF4] text-[#15803D]'
                : 'bg-[#FFF7ED] text-[#C2410C]'
            }`}
          >
            {trackingHealth.capiConfigured ? (
              <CheckCircle2 className="w-3.5 h-3.5" />
            ) : (
              <AlertCircle className="w-3.5 h-3.5" />
            )}
            {trackingHealth.capiConfigured
              ? lang === 'bn'
                ? 'CAPI টোকেন প্রস্তুত'
                : 'CAPI Token Ready'
              : lang === 'bn'
                ? 'CAPI টোকেন অপেক্ষমাণ'
                : 'CAPI Token Needed'}
          </span>

          {trackingHealth.hasEnvPixelId && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#EFF6FF] text-[#1D4ED8] font-medium">
              {lang === 'bn' ? 'Env Pixel ID সক্রিয়' : 'Env Pixel ID Set'}
            </span>
          )}
          {trackingHealth.hasServerGtmEnv && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#EFF6FF] text-[#1D4ED8] font-medium">
              {lang === 'bn' ? 'Env Server GTM সক্রিয়' : 'Env Server GTM Set'}
            </span>
          )}
        </div>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] text-xs text-[#B91C1C]">
          {errorMsg}
        </div>
      )}

      {/* Meta Pixel + CAPI Settings */}
      <div className="p-4 rounded-2xl border border-[#DCE7F2] bg-white space-y-3">
        <p className="text-sm font-semibold text-[#12366A]">
          {lang === 'bn' ? 'Meta (Facebook) Pixel ও CAPI' : 'Meta (Facebook) Pixel & CAPI'}
        </p>

        <div className="divide-y divide-[#EEF5FB]">
          <ToggleRow
            label={lang === 'bn' ? 'Facebook Pixel চালু করুন' : 'Enable Browser Meta Pixel'}
            hint={
              lang === 'bn'
                ? 'ভিজিটরের ব্রাউজার থেকে ইভেন্ট পাঠাবে এবং একই event_id দিয়ে ডুপ্লিকেট রোধ করবে।'
                : 'Fires browser events with shared event_id for automatic deduplication with CAPI.'
            }
            checked={draft.pixelEnabled}
            onChange={(v) => setDraft({ ...draft, pixelEnabled: v })}
          />
          <ToggleRow
            label={lang === 'bn' ? 'Server-Side CAPI চালু করুন' : 'Enable Server-Side CAPI'}
            hint={
              lang === 'bn'
                ? 'অ্যাড-ব্লকার বা iOS প্রাইভেসি থাকা সত্ত্বেও সার্ভার থেকে সরাসরি Meta-তে ইভেন্ট পাঠাবে।'
                : 'Sends validated events directly from the server to Meta Graph API.'
            }
            checked={draft.capiEnabled}
            onChange={(v) => setDraft({ ...draft, capiEnabled: v })}
          />
          <ToggleRow
            label={
              lang === 'bn'
                ? 'Advanced Matching (SHA-256 হ্যাশিং)'
                : 'Advanced Matching (SHA-256 Hashing)'
            }
            hint={
              lang === 'bn'
                ? 'বুকিংয়ের ফোন ও নাম এনক্রিপ্টেড হ্যাশ করে ম্যাচ কোয়ালিটি (EMQ) বাড়ায়।'
                : 'Hashes booking phone & name with SHA-256 before sending to boost Event Match Quality.'
            }
            checked={draft.advancedMatching}
            onChange={(v) => setDraft({ ...draft, advancedMatching: v })}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <div>
            <label className="block text-xs font-medium text-[#334863] mb-1">
              Meta Pixel ID
            </label>
            <input
              type="text"
              inputMode="numeric"
              value={draft.pixelId}
              onChange={(e) => setDraft({ ...draft, pixelId: e.target.value.replace(/\D/g, '').slice(0, 20) })}
              placeholder="123456789012345"
              className="w-full min-h-[44px] px-3 rounded-xl border border-[#DCE7F2] bg-[#F8FBFE] text-sm text-[#12366A] tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#334863] mb-1">
              {lang === 'bn' ? 'Meta Domain Verification কোড' : 'Meta Domain Verification Code'}
            </label>
            <input
              type="text"
              value={draft.domainVerificationCode}
              onChange={(e) => setDraft({ ...draft, domainVerificationCode: e.target.value })}
              placeholder="abc123def456..."
              className="w-full min-h-[44px] px-3 rounded-xl border border-[#DCE7F2] bg-[#F8FBFE] text-sm text-[#12366A]"
            />
          </div>
        </div>

        {/* Test Event Code & Diagnostic Send */}
        <div className="pt-2 border-t border-[#EEF5FB] space-y-3">
          <ToggleRow
            label={lang === 'bn' ? 'Test Mode চালু করুন' : 'Enable Test Event Mode'}
            hint={
              lang === 'bn'
                ? 'Meta Events Manager-এর “Test Events” ট্যাবে লাইভ চেক করতে কোডটি ব্যবহার করুন।'
                : 'Attach test_event_code to server requests for live verification in Meta Events Manager.'
            }
            checked={draft.testModeEnabled}
            onChange={(v) => setDraft({ ...draft, testModeEnabled: v })}
          />
          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              value={draft.testEventCode}
              onChange={(e) => setDraft({ ...draft, testEventCode: e.target.value })}
              placeholder="TEST12345"
              className="flex-1 min-h-[44px] px-3 rounded-xl border border-[#DCE7F2] bg-[#F8FBFE] text-sm text-[#12366A]"
            />
            <button
              type="button"
              disabled={testing}
              onClick={() => void handleTestEvent()}
              className="shrink-0 inline-flex items-center justify-center gap-2 px-4 min-h-[44px] rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8] text-xs font-medium hover:bg-[#DBEAFE] disabled:opacity-60 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              {testing
                ? lang === 'bn'
                  ? 'পাঠানো হচ্ছে...'
                  : 'Sending...'
                : lang === 'bn'
                  ? 'টেস্ট ইভেন্ট পাঠান'
                  : 'Send Test Event'}
            </button>
          </div>
          {testResult && (
            <div
              className={`p-3 rounded-xl text-xs leading-relaxed ${
                testResult.ok
                  ? 'bg-[#F0FDF4] text-[#15803D] border border-[#BBF7D0]'
                  : 'bg-[#FFF7ED] text-[#C2410C] border border-[#FED7AA]'
              }`}
            >
              {testResult.message}
            </div>
          )}
        </div>
      </div>

      {/* Events Matrix */}
      <div className="p-4 rounded-2xl border border-[#DCE7F2] bg-white space-y-1">
        <p className="text-sm font-semibold text-[#12366A] mb-2">
          {lang === 'bn' ? 'কোন কোন ইভেন্ট ট্র্যাক হবে' : 'Tracked Events'}
        </p>
        <div className="divide-y divide-[#EEF5FB]">
          <ToggleRow
            label="PageView"
            hint={lang === 'bn' ? 'হোমপেজ ও প্রতিটি কাস্টম পেইজ ভিজিট' : 'Home and custom page visits'}
            checked={draft.trackPageView}
            onChange={(v) => setDraft({ ...draft, trackPageView: v })}
          />
          <ToggleRow
            label="ViewContent"
            hint={lang === 'bn' ? 'কাস্টম সেবা বা তথ্যের পেইজ দেখা' : 'Viewing dedicated custom pages'}
            checked={draft.trackViewContent}
            onChange={(v) => setDraft({ ...draft, trackViewContent: v })}
          />
          <ToggleRow
            label="Contact"
            hint={
              lang === 'bn'
                ? 'সব কল (tel:) ও হোয়াটসঅ্যাপ বাটন ক্লিক'
                : 'Every phone call and WhatsApp click across the site'
            }
            checked={draft.trackContact}
            onChange={(v) => setDraft({ ...draft, trackContact: v })}
          />
          <ToggleRow
            label="Lead"
            hint={
              lang === 'bn'
                ? 'সফল অ্যাপয়েন্টমেন্ট বুকিং ফর্ম সাবমিশন'
                : 'Successful appointment booking submission'
            }
            checked={draft.trackLead}
            onChange={(v) => setDraft({ ...draft, trackLead: v })}
          />
          <ToggleRow
            label="CompleteRegistration"
            hint={
              lang === 'bn'
                ? 'অভিভাবক বিকাশ চেকলিস্ট সম্পন্ন করলে'
                : 'Parent completes a developmental checklist group'
            }
            checked={draft.trackChecklist}
            onChange={(v) => setDraft({ ...draft, trackChecklist: v })}
          />
          <ToggleRow
            label="ScrollDepth (50% / 90%)"
            hint={
              lang === 'bn'
                ? 'সেশনে একবার গভীর পাঠের এনগেজমেন্ট মাপবে'
                : 'Fires once per session at 50% and 90% scroll'
            }
            checked={draft.trackScrollDepth}
            onChange={(v) => setDraft({ ...draft, trackScrollDepth: v })}
          />
        </div>
      </div>

      {/* GA4, GTM & Optional Server-Side GTM */}
      <div className="p-4 rounded-2xl border border-[#DCE7F2] bg-white space-y-3">
        <p className="text-sm font-semibold text-[#12366A]">
          {lang === 'bn'
            ? 'Google Analytics (GA4) ও Tag Manager'
            : 'Google Analytics (GA4) & Tag Manager'}
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-2">
            <ToggleRow
              label={lang === 'bn' ? 'GA4 চালু করুন' : 'Enable GA4'}
              checked={draft.ga4Enabled}
              onChange={(v) => setDraft({ ...draft, ga4Enabled: v })}
            />
            <input
              type="text"
              value={draft.ga4MeasurementId}
              onChange={(e) => setDraft({ ...draft, ga4MeasurementId: e.target.value.toUpperCase() })}
              placeholder="G-XXXXXXXXXX"
              className="w-full min-h-[44px] px-3 rounded-xl border border-[#DCE7F2] bg-[#F8FBFE] text-sm text-[#12366A]"
            />
          </div>

          <div className="space-y-2">
            <ToggleRow
              label={lang === 'bn' ? 'GTM চালু করুন' : 'Enable GTM'}
              checked={draft.gtmEnabled}
              onChange={(v) => setDraft({ ...draft, gtmEnabled: v })}
            />
            <input
              type="text"
              value={draft.gtmContainerId}
              onChange={(e) => setDraft({ ...draft, gtmContainerId: e.target.value.toUpperCase() })}
              placeholder="GTM-XXXXXXX"
              className="w-full min-h-[44px] px-3 rounded-xl border border-[#DCE7F2] bg-[#F8FBFE] text-sm text-[#12366A]"
            />
          </div>
        </div>

        <div className="pt-2 border-t border-[#EEF5FB]">
          <label className="block text-xs font-medium text-[#334863] mb-1">
            {lang === 'bn'
              ? 'ঐচ্ছিক Server-Side GTM / Stape Endpoint (শুধু HTTPS)'
              : 'Optional Server-Side GTM / Stape Endpoint (HTTPS only)'}
          </label>
          <input
            type="url"
            value={draft.serverGtmUrl}
            onChange={(e) => setDraft({ ...draft, serverGtmUrl: e.target.value })}
            placeholder="https://metrics.yourdomain.com/collect"
            className="w-full min-h-[44px] px-3 rounded-xl border border-[#DCE7F2] bg-[#F8FBFE] text-sm text-[#12366A]"
          />
          <p className="text-xs text-[#5F738D] mt-1">
            {lang === 'bn'
              ? 'নিজস্ব Stape বা Cloud Run sGTM থাকলে সার্ভার থেকে সরাসরি সেখানেও ইভেন্ট ফরোয়ার্ড হবে।'
              : 'If you run Stape or Cloud Run sGTM, events are safely forwarded over HTTPS.'}
          </p>
        </div>
      </div>

      {/* Privacy / Consent */}
      <div className="p-4 rounded-2xl border border-[#DCE7F2] bg-white">
        <ToggleRow
          label={lang === 'bn' ? 'কুকি সম্মতি ব্যানার দেখান' : 'Show Cookie Consent Banner'}
          hint={
            lang === 'bn'
              ? 'চালু করলে ভিজিটর “সম্মতি দিন” চাপার আগে কোনো ট্র্যাকিং ইভেন্ট চলবে না।'
              : 'When enabled, tracking waits until the visitor clicks Accept.'
          }
          checked={draft.consentBannerEnabled}
          onChange={(v) => setDraft({ ...draft, consentBannerEnabled: v })}
        />
      </div>

      {/* Save Button */}
      <button
        type="submit"
        disabled={saving}
        className="w-full min-h-[48px] rounded-xl bg-[#2563EB] text-white text-sm font-medium inline-flex items-center justify-center gap-2 hover:bg-[#1D4ED8] disabled:opacity-60 cursor-pointer"
      >
        <Save className="w-4 h-4" />
        {saving
          ? lang === 'bn'
            ? 'সংরক্ষণ হচ্ছে...'
            : 'Saving...'
          : lang === 'bn'
            ? 'ট্র্যাকিং সেটিংস সেভ করুন'
            : 'Save Tracking Settings'}
      </button>

      {/* Live In-Session Event Log */}
      <div className="p-4 rounded-2xl border border-[#DCE7F2] bg-[#F8FBFE] space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-2 text-sm font-semibold text-[#12366A]">
            <Activity className="w-4 h-4 text-[#2563EB]" />
            <span>
              {lang === 'bn' ? 'লাইভ ইভেন্ট লগ (এই সেশন)' : 'Live Event Log (This Session)'}
            </span>
          </div>
          {recentTrackEvents.length > 0 && (
            <button
              type="button"
              onClick={clearRecentTrackEvents}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#5F738D] hover:text-[#DC2626] cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              {lang === 'bn' ? 'মুছুন' : 'Clear'}
            </button>
          )}
        </div>

        {recentTrackEvents.length === 0 ? (
          <p className="text-xs text-[#5F738D] leading-relaxed">
            {lang === 'bn'
              ? 'এখনো কোনো ট্র্যাকড ইভেন্ট রেকর্ড হয়নি। ট্র্যাকিং চালু করে কল, হোয়াটসঅ্যাপ বা পেইজ ভিজিট করলে এখানে event_id সহ দেখা যাবে।'
              : 'No events captured in this session yet. Once enabled, clicks and visits will appear here with their shared event_id.'}
          </p>
        ) : (
          <div className="divide-y divide-[#DCE7F2] rounded-xl border border-[#DCE7F2] bg-white overflow-hidden">
            {recentTrackEvents.map((ev) => (
              <div key={ev.id} className="p-3 text-xs space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[#12366A]">
                    {ev.eventName}
                    {ev.label ? ` · ${ev.label}` : ''}
                  </span>
                  <span className="text-[#5F738D] tabular-nums shrink-0">
                    {new Date(ev.timestamp).toLocaleTimeString()}
                  </span>
                </div>
                <p className="text-[11px] text-[#5F738D] font-mono truncate">
                  ID: {ev.eventId}
                </p>
                <div className="flex flex-wrap items-center gap-1.5 pt-0.5 text-[11px]">
                  <span
                    className={`px-2 py-0.5 rounded font-medium ${
                      ev.browserSent ? 'bg-[#F0FDF4] text-[#15803D]' : 'bg-[#F1F5F9] text-[#64748B]'
                    }`}
                  >
                    Pixel: {ev.browserSent ? 'OK' : 'Off'}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded font-medium ${
                      ev.serverSent
                        ? 'bg-[#F0FDF4] text-[#15803D]'
                        : ev.serverNote === 'missing_server_token'
                          ? 'bg-[#FFF7ED] text-[#C2410C]'
                          : 'bg-[#F1F5F9] text-[#64748B]'
                    }`}
                  >
                    CAPI: {ev.serverSent ? 'OK' : ev.serverNote || 'Off'}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded font-medium ${
                      ev.ga4Sent ? 'bg-[#EFF6FF] text-[#1D4ED8]' : 'bg-[#F1F5F9] text-[#64748B]'
                    }`}
                  >
                    GA4: {ev.ga4Sent ? 'OK' : 'Off'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </form>
  );
}
