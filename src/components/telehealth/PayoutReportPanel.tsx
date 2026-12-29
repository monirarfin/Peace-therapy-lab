import React, { useMemo, useState } from 'react';
import { Download, Wallet } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { safeCsvCell } from '../../lib/telehealth';
import type { TelehealthSession } from '../../types';

function monthOf(scheduledAt: string): string {
  const m = (scheduledAt || '').match(/^(\d{4}-\d{2})/);
  return m ? m[1] : 'other';
}

export function PayoutReportPanel({
  sessions,
  platformFeePercent = 15,
  mode,
}: {
  sessions: TelehealthSession[];
  platformFeePercent?: number;
  mode: 'therapist' | 'admin';
}) {
  const { lang } = useApp();
  const [selectedMonth, setSelectedMonth] = useState<string>('all');

  const months = useMemo(() => {
    const set = new Set<string>();
    for (const s of sessions) {
      const m = monthOf(s.scheduledAt);
      if (m !== 'other') set.add(m);
    }
    return Array.from(set).sort().reverse();
  }, [sessions]);

  const filtered = useMemo(
    () =>
      selectedMonth === 'all'
        ? sessions
        : sessions.filter((s) => monthOf(s.scheduledAt) === selectedMonth),
    [sessions, selectedMonth],
  );

  const feeRate = Math.min(80, Math.max(0, Number(platformFeePercent) || 0)) / 100;

  const summary = useMemo(() => {
    const total = filtered.length;
    const completed = filtered.filter((s) => s.status === 'completed').length;
    const paidList = filtered.filter((s) => s.paymentStatus === 'paid');
    const gross = paidList.reduce((sum, s) => sum + (Number(s.feeBdt) || 0), 0);
    const clinicFee = Math.round(gross * feeRate);
    const netPayout = gross - clinicFee;
    return { total, completed, paidCount: paidList.length, gross, clinicFee, netPayout };
  }, [filtered, feeRate]);

  const therapistBreakdown = useMemo(() => {
    if (mode !== 'admin') return [];
    const map = new Map<
      string,
      { name: string; sessions: number; paid: number; gross: number; net: number }
    >();
    for (const s of filtered) {
      const key = s.therapistId || s.therapistNameEn;
      const cur = map.get(key) || {
        name: lang === 'bn' ? s.therapistNameBn : s.therapistNameEn,
        sessions: 0,
        paid: 0,
        gross: 0,
        net: 0,
      };
      cur.sessions += 1;
      if (s.paymentStatus === 'paid') {
        cur.paid += 1;
        cur.gross += Number(s.feeBdt) || 0;
        cur.net += Math.round((Number(s.feeBdt) || 0) * (1 - feeRate));
      }
      map.set(key, cur);
    }
    return Array.from(map.values()).sort((a, b) => b.gross - a.gross);
  }, [filtered, mode, lang, feeRate]);

  const exportCsv = () => {
    const header = [
      'Session ID',
      'Date',
      'Child',
      'Therapist',
      'Payment Status',
      'Session Status',
      'Fee (BDT)',
      'Clinic Fee (BDT)',
      'Net Payout (BDT)',
    ];
    const rows = filtered.map((s) => {
      const fee = s.paymentStatus === 'paid' ? Number(s.feeBdt) || 0 : 0;
      const cf = Math.round(fee * feeRate);
      return [
        safeCsvCell(s.id),
        safeCsvCell(s.scheduledAt),
        safeCsvCell(s.childName),
        safeCsvCell(s.therapistNameEn),
        safeCsvCell(s.paymentStatus),
        safeCsvCell(s.status),
        safeCsvCell(fee),
        safeCsvCell(cf),
        safeCsvCell(fee - cf),
      ].join(',');
    });
    const csv = [header.map(safeCsvCell).join(','), ...rows].join('\r\n');
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `payout-report-${selectedMonth}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Wallet className="w-4 h-4 text-[#2563EB]" />
          <h4 className="text-sm font-bold text-[#12366A]">
            {lang === 'bn' ? 'সেশন ও পে-আউট হিসাব' : 'Session & Payout Report'}
          </h4>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="min-h-[38px] px-3 rounded-xl border border-[#DCE7F2] bg-white text-xs text-[#12366A] tabular-nums"
          >
            <option value="all">{lang === 'bn' ? 'সব মাস' : 'All Months'}</option>
            {months.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={filtered.length === 0}
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-xl bg-white border border-[#DCE7F2] text-xs font-medium text-[#12366A] hover:bg-[#EEF5FB] disabled:opacity-50 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-[#2563EB]" />
            CSV
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-4 rounded-2xl bg-white border border-[#DCE7F2]">
          <p className="text-[11px] text-[#5F738D]">
            {lang === 'bn' ? 'মোট সেশন' : 'Total Sessions'}
          </p>
          <p className="text-2xl font-bold text-[#12366A] tabular-nums mt-0.5">{summary.total}</p>
          <p className="text-[10px] text-[#15803D] mt-0.5 tabular-nums">
            {summary.completed} {lang === 'bn' ? 'সম্পন্ন' : 'completed'}
          </p>
        </div>
        <div className="p-4 rounded-2xl bg-white border border-[#DCE7F2]">
          <p className="text-[11px] text-[#5F738D]">
            {lang === 'bn' ? 'পেমেন্ট সম্পন্ন' : 'Paid Sessions'}
          </p>
          <p className="text-2xl font-bold text-[#2563EB] tabular-nums mt-0.5">
            {summary.paidCount}
          </p>
        </div>
        <div className="p-4 rounded-2xl bg-white border border-[#DCE7F2]">
          <p className="text-[11px] text-[#5F738D]">
            {lang === 'bn' ? 'মোট সংগ্রহ' : 'Gross Collected'}
          </p>
          <p className="text-2xl font-bold text-[#12366A] tabular-nums mt-0.5">
            ৳{summary.gross.toLocaleString()}
          </p>
          <p className="text-[10px] text-[#5F738D] mt-0.5 tabular-nums">
            {lang === 'bn' ? `ক্লিনিক ফি (${platformFeePercent}%): ` : `Clinic (${platformFeePercent}%): `}
            ৳{summary.clinicFee.toLocaleString()}
          </p>
        </div>
        <div className="p-4 rounded-2xl bg-[#F0FDF4] border border-[#BBF7D0]">
          <p className="text-[11px] text-[#166534]">
            {lang === 'bn' ? 'থেরাপিস্ট নেট পে-আউট' : 'Net Payout'}
          </p>
          <p className="text-2xl font-bold text-[#15803D] tabular-nums mt-0.5">
            ৳{summary.netPayout.toLocaleString()}
          </p>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto rounded-2xl border border-[#DCE7F2] bg-white">
        {mode === 'admin' ? (
          <table className="w-full text-xs text-left">
            <thead className="bg-[#F0F7FD] text-[#12366A]">
              <tr>
                <th className="px-4 py-2.5 font-semibold">
                  {lang === 'bn' ? 'থেরাপিস্ট' : 'Therapist'}
                </th>
                <th className="px-4 py-2.5 font-semibold text-right">
                  {lang === 'bn' ? 'সেশন' : 'Sessions'}
                </th>
                <th className="px-4 py-2.5 font-semibold text-right">
                  {lang === 'bn' ? 'পেইড' : 'Paid'}
                </th>
                <th className="px-4 py-2.5 font-semibold text-right">
                  {lang === 'bn' ? 'মোট ফি' : 'Gross'}
                </th>
                <th className="px-4 py-2.5 font-semibold text-right">
                  {lang === 'bn' ? 'নেট পে-আউট' : 'Net Payout'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF5FB]">
              {therapistBreakdown.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-[#5F738D]">
                    {lang === 'bn' ? 'কোনো হিসাব পাওয়া যায়নি।' : 'No sessions in this range.'}
                  </td>
                </tr>
              ) : (
                therapistBreakdown.map((row) => (
                  <tr key={row.name}>
                    <td className="px-4 py-2.5 font-medium text-[#12366A]">{row.name}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{row.sessions}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{row.paid}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">
                      ৳{row.gross.toLocaleString()}
                    </td>
                    <td className="px-4 py-2.5 text-right font-bold text-[#15803D] tabular-nums">
                      ৳{row.net.toLocaleString()}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        ) : (
          <table className="w-full text-xs text-left">
            <thead className="bg-[#F0F7FD] text-[#12366A]">
              <tr>
                <th className="px-4 py-2.5 font-semibold">{lang === 'bn' ? 'তারিখ' : 'Date'}</th>
                <th className="px-4 py-2.5 font-semibold">{lang === 'bn' ? 'শিশু' : 'Child'}</th>
                <th className="px-4 py-2.5 font-semibold">
                  {lang === 'bn' ? 'পেমেন্ট' : 'Payment'}
                </th>
                <th className="px-4 py-2.5 font-semibold text-right">
                  {lang === 'bn' ? 'সেশন ফি' : 'Fee'}
                </th>
                <th className="px-4 py-2.5 font-semibold text-right">
                  {lang === 'bn' ? 'আপনার প্রাপ্য' : 'Your Net'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF5FB]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-[#5F738D]">
                    {lang === 'bn' ? 'কোনো সেশন পাওয়া যায়নি।' : 'No sessions in this range.'}
                  </td>
                </tr>
              ) : (
                filtered.map((s) => {
                  const fee = s.paymentStatus === 'paid' ? Number(s.feeBdt) || 0 : 0;
                  const net = Math.round(fee * (1 - feeRate));
                  return (
                    <tr key={s.id}>
                      <td className="px-4 py-2.5 tabular-nums text-[#334863]">{s.scheduledAt}</td>
                      <td className="px-4 py-2.5 font-medium text-[#12366A]">{s.childName}</td>
                      <td className="px-4 py-2.5">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${
                            s.paymentStatus === 'paid'
                              ? 'bg-[#F0FDF4] text-[#15803D]'
                              : 'bg-[#FFF7ED] text-[#C2410C]'
                          }`}
                        >
                          {s.paymentStatus}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums">
                        ৳{Number(s.feeBdt || 0).toLocaleString()}
                      </td>
                      <td className="px-4 py-2.5 text-right font-bold text-[#15803D] tabular-nums">
                        {fee > 0 ? `৳${net.toLocaleString()}` : '—'}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
