import type {
  ClinicalActionPlan,
  Language,
  ResearchCitation,
  TelehealthSession,
} from '../types';

function escapeHtml(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function printHtmlDocument(title: string, bodyHtml: string): void {
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.setAttribute('aria-hidden', 'true');
  document.body.appendChild(iframe);

  const doc = iframe.contentDocument || iframe.contentWindow?.document;
  if (!doc) {
    iframe.remove();
    return;
  }

  doc.open();
  doc.write(`<!doctype html>
<html lang="bn">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(title)}</title>
  <style>
    * { box-sizing: border-box; }
    body {
      font-family: "Noto Sans Bengali", "Segoe UI", system-ui, -apple-system, sans-serif;
      color: #12366A;
      margin: 0;
      padding: 28px 34px;
      line-height: 1.65;
      font-size: 13px;
    }
    .header {
      border-bottom: 2px solid #2563EB;
      padding-bottom: 14px;
      margin-bottom: 20px;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      gap: 16px;
    }
    .brand { font-size: 20px; font-weight: 800; color: #0B4DA2; margin: 0; }
    .sub { font-size: 11px; color: #5F738D; margin: 2px 0 0; }
    .badge {
      display: inline-block;
      background: #EFF6FF;
      color: #1D4ED8;
      border: 1px solid #BFDBFE;
      padding: 4px 10px;
      border-radius: 999px;
      font-size: 11px;
      font-weight: 600;
    }
    .meta-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 8px 20px;
      background: #F6FAFD;
      border: 1px solid #DCE7F2;
      border-radius: 12px;
      padding: 14px 16px;
      margin-bottom: 20px;
      font-size: 12px;
    }
    h2 { font-size: 14px; color: #12366A; margin: 18px 0 6px; border-left: 3px solid #2563EB; padding-left: 8px; }
    .box {
      border: 1px solid #DCE7F2;
      border-radius: 10px;
      padding: 12px 14px;
      margin-bottom: 10px;
      background: #FFFFFF;
    }
    .highlight { background: #F0FDF4; border-color: #BBF7D0; color: #14532D; }
    .timeline { background: #EFF6FF; border-color: #BFDBFE; color: #1E3A8A; }
    table { width: 100%; border-collapse: collapse; margin-top: 8px; }
    th, td { border: 1px solid #DCE7F2; padding: 9px 12px; text-align: left; font-size: 12px; }
    th { background: #F0F7FD; color: #12366A; font-weight: 700; }
    .footer {
      margin-top: 32px;
      padding-top: 12px;
      border-top: 1px solid #DCE7F2;
      font-size: 10.5px;
      color: #5F738D;
      display: flex;
      justify-content: space-between;
    }
    ul { margin: 4px 0; padding-left: 18px; }
    li { margin-bottom: 3px; }
    a { color: #2563EB; text-decoration: none; word-break: break-all; }
    @media print {
      body { padding: 12px 18px; }
    }
  </style>
</head>
<body>${bodyHtml}</body>
</html>`);
  doc.close();

  window.setTimeout(() => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } finally {
      window.setTimeout(() => iframe.remove(), 1200);
    }
  }, 250);
}

export function printApprovedPrescriptionPdf(params: {
  session: TelehealthSession;
  plan: ClinicalActionPlan | null;
  citations: ResearchCitation[];
  finalNote: string;
  lang: Language;
  clinicName: string;
  clinicPhone: string;
}): void {
  const { session, plan, citations, finalNote, lang, clinicName, clinicPhone } = params;
  const therapistName = lang === 'bn' ? session.therapistNameBn : session.therapistNameEn;

  const interventionsHtml = plan?.recommendedInterventions?.length
    ? `<h2>${lang === 'bn' ? 'প্রস্তাবিত থেরাপি ও হোম অ্যাক্টিভিটি' : 'Recommended Interventions & Home Practice'}</h2>
       ${plan.recommendedInterventions
         .map(
           (it) => `<div class="box">
             <strong>${escapeHtml(it.title)}</strong>
             <div style="color:#2563EB;font-size:11.5px;margin:2px 0;">${escapeHtml(it.frequency)}</div>
             <div>${escapeHtml(it.homeActivity)}</div>
             ${it.evidenceNote ? `<div style="color:#5F738D;font-style:italic;font-size:11px;margin-top:4px;">${escapeHtml(it.evidenceNote)}</div>` : ''}
           </div>`,
         )
         .join('')}`
    : '';

  const checkpointsHtml = plan?.milestoneCheckpoints?.length
    ? `<h2>${lang === 'bn' ? 'পরবর্তী মাইলস্টোন চেকপয়েন্ট' : 'Milestone Checkpoints'}</h2>
       <ul>${plan.milestoneCheckpoints.map((m) => `<li>${escapeHtml(m)}</li>`).join('')}</ul>`
    : '';

  const citationsHtml = citations.length
    ? `<h2>${lang === 'bn' ? 'রিসার্চ রেফারেন্স' : 'Peer-Reviewed References'}</h2>
       <ul>${citations
         .filter((c) => /^https?:\/\//i.test(c.url))
         .map(
           (c) =>
             `<li><a href="${escapeHtml(c.url)}">${escapeHtml(c.title)}</a>${c.source ? ` (${escapeHtml(c.source)})` : ''}</li>`,
         )
         .join('')}</ul>`
    : '';

  const body = `
    <div class="header">
      <div>
        <p class="brand">${escapeHtml(clinicName)}</p>
        <p class="sub">${escapeHtml(clinicPhone)}</p>
      </div>
      <span class="badge">${lang === 'bn' ? 'অনুমোদিত কেয়ার প্ল্যান / প্রেসক্রিপশন' : 'Approved Care Plan'}</span>
    </div>
    <div class="meta-grid">
      <div><strong>${lang === 'bn' ? 'শিশুর নাম:' : 'Child:'}</strong> ${escapeHtml(session.childName)} (${escapeHtml(session.childAge)})</div>
      <div><strong>${lang === 'bn' ? 'থেরাপিস্ট:' : 'Therapist:'}</strong> ${escapeHtml(therapistName)}</div>
      <div><strong>${lang === 'bn' ? 'অভিভাবক:' : 'Parent:'}</strong> ${escapeHtml(session.patientName)}</div>
      <div><strong>${lang === 'bn' ? 'সেশন তারিখ:' : 'Session Date:'}</strong> ${escapeHtml(session.scheduledAt)}</div>
      <div><strong>${lang === 'bn' ? 'রেফারেন্স আইডি:' : 'Session ID:'}</strong> ${escapeHtml(session.id)}</div>
      <div><strong>${lang === 'bn' ? 'ফোন:' : 'Phone:'}</strong> ${escapeHtml(session.phone)}</div>
    </div>
    ${
      finalNote
        ? `<div class="box highlight">
             <div style="font-weight:700;margin-bottom:4px;">${lang === 'bn' ? 'থেরাপিস্টের চূড়ান্ত নির্দেশনা' : 'Therapist Clinical Recommendation'}</div>
             <div style="white-space:pre-line;">${escapeHtml(finalNote)}</div>
           </div>`
        : ''
    }
    ${
      plan?.clinicalImpression
        ? `<h2>${lang === 'bn' ? 'প্রাথমিক মূল্যায়ন সারাংশ' : 'Assessment Summary'}</h2><div class="box">${escapeHtml(plan.clinicalImpression)}</div>`
        : ''
    }
    ${
      plan?.expectedTimelineRange
        ? `<div class="box timeline"><strong>${lang === 'bn' ? 'গবেষণাভিত্তিক সম্ভাব্য উন্নতির সময়সীমা:' : 'Evidence-Based Progress Timeline:'}</strong><br/>${escapeHtml(plan.expectedTimelineRange)}</div>`
        : ''
    }
    ${interventionsHtml}
    ${checkpointsHtml}
    ${citationsHtml}
    <div class="footer">
      <span>${lang === 'bn' ? 'পিস থেরাপি ল্যাব — ডিজিটাল কেয়ার প্ল্যান' : 'Peace Therapy Lab — Digital Care Plan'}</span>
      <span>${escapeHtml(new Date().toLocaleDateString())}</span>
    </div>
  `;

  printHtmlDocument(`CarePlan-${session.childName}`, body);
}

export function printPaymentReceiptPdf(params: {
  session: TelehealthSession;
  lang: Language;
  clinicName: string;
  clinicPhone: string;
  paidLabel: string;
}): void {
  const { session, lang, clinicName, clinicPhone, paidLabel } = params;
  const therapistName = lang === 'bn' ? session.therapistNameBn : session.therapistNameEn;

  const body = `
    <div class="header">
      <div>
        <p class="brand">${escapeHtml(clinicName)}</p>
        <p class="sub">${escapeHtml(clinicPhone)}</p>
      </div>
      <span class="badge">${lang === 'bn' ? 'পেমেন্ট রিসিপ্ট' : 'Payment Receipt'}</span>
    </div>
    <div class="meta-grid">
      <div><strong>${lang === 'bn' ? 'অভিভাবক:' : 'Parent:'}</strong> ${escapeHtml(session.patientName)}</div>
      <div><strong>${lang === 'bn' ? 'শিশু:' : 'Child:'}</strong> ${escapeHtml(session.childName)} (${escapeHtml(session.childAge)})</div>
      <div><strong>${lang === 'bn' ? 'থেরাপিস্ট:' : 'Specialist:'}</strong> ${escapeHtml(therapistName)}</div>
      <div><strong>${lang === 'bn' ? 'সেশন সময়:' : 'Scheduled:'}</strong> ${escapeHtml(session.scheduledAt)}</div>
      <div><strong>${lang === 'bn' ? 'ট্রানজেকশন আইডি:' : 'Transaction ID:'}</strong> ${escapeHtml(session.tranId || session.id)}</div>
      <div><strong>${lang === 'bn' ? 'অবস্থা:' : 'Status:'}</strong> ${escapeHtml(paidLabel)}</div>
    </div>
    <table>
      <thead>
        <tr>
          <th>${lang === 'bn' ? 'সেবার বিবরণ' : 'Description'}</th>
          <th>${lang === 'bn' ? 'সময়সীমা' : 'Duration'}</th>
          <th>${lang === 'bn' ? 'পরিমাণ' : 'Amount'}</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>${escapeHtml(lang === 'bn' ? `অনলাইন ভিডিও থেরাপি সেশন — ${therapistName}` : `Online Video Therapy Session — ${therapistName}`)}</td>
          <td>${escapeHtml(String(session.durationMin))} min</td>
          <td><strong>${escapeHtml(session.currency)} ${escapeHtml(String(session.feeBdt))}</strong></td>
        </tr>
      </tbody>
    </table>
    <div class="footer">
      <span>${lang === 'bn' ? 'ধন্যবাদ পিস থেরাপি ল্যাবের সাথে থাকার জন্য।' : 'Thank you for trusting Peace Therapy Lab.'}</span>
      <span>${escapeHtml(new Date().toLocaleDateString())}</span>
    </div>
  `;

  printHtmlDocument(`Receipt-${session.id}`, body);
}

export function downloadSessionIcsReminder(session: TelehealthSession, clinicName: string): void {
  const parsed = new Date(session.scheduledAt);
  const start = Number.isNaN(parsed.getTime()) ? new Date(Date.now() + 86_400_000) : parsed;
  const end = new Date(start.getTime() + (session.durationMin || 40) * 60_000);
  const fmt = (d: Date) => d.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Peace Therapy Lab//Telehealth//EN',
    'BEGIN:VEVENT',
    `UID:${session.id}@peacetherapylab.com`,
    `DTSTAMP:${fmt(new Date())}`,
    `DTSTART:${fmt(start)}`,
    `DTEND:${fmt(end)}`,
    `SUMMARY:${clinicName} — Video Therapy (${session.childName})`,
    `DESCRIPTION:Specialist: ${session.therapistNameEn}. Join 5 minutes early from #/telehealth.`,
    'BEGIN:VALARM',
    'TRIGGER:-PT30M',
    'ACTION:DISPLAY',
    'DESCRIPTION:Video therapy session starts in 30 minutes',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([lines], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `therapy-session-${session.id}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
