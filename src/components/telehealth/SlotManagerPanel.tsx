import React, { useEffect, useMemo, useState } from 'react';
import {
  CalendarPlus,
  Clock,
  Lock,
  Plus,
  Trash2,
  Unlock,
  CheckCircle2,
  Wand2,
} from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useApp } from '../../context/AppContext';
import type { TherapistProfile, TherapistSlot } from '../../types';

function todayDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function addMinutes(timeStr: string, mins: number): string {
  const [h, m] = timeStr.split(':').map((n) => Number(n) || 0);
  const total = h * 60 + m + mins;
  if (total >= 24 * 60) return '';
  const hh = String(Math.floor(total / 60)).padStart(2, '0');
  const mm = String(total % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function SlotManagerPanel({
  therapist,
}: {
  therapist: TherapistProfile;
}) {
  const { lang, user, notify } = useApp();
  const [slots, setSlots] = useState<TherapistSlot[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);

  // Single slot form
  const [singleDate, setSingleDate] = useState(todayDate());
  const [singleTime, setSingleTime] = useState('16:00');
  const [durationMin, setDurationMin] = useState(therapist.durationMin || 40);

  // Bulk generator form
  const [bulkDate, setBulkDate] = useState(todayDate());
  const [bulkStart, setBulkStart] = useState('16:00');
  const [bulkEnd, setBulkEnd] = useState('20:00');
  const [bulkGap, setBulkGap] = useState(10);

  const loadSlots = async () => {
    setLoading(true);
    try {
      const snap = await getDocs(
        query(collection(db, 'therapistSlots'), where('therapistId', '==', therapist.id)),
      );
      const list = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<TherapistSlot, 'id'>) }))
        .sort((a, b) => a.isoSlot.localeCompare(b.isoSlot));
      setSlots(list);
    } catch {
      notify(lang === 'bn' ? 'স্লট লোড করা যায়নি।' : 'Could not load slots.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setDurationMin(therapist.durationMin || 40);
    void loadSlots();
  }, [therapist.id]);

  const makeSlotId = (dateStr: string, timeStr: string) =>
    `slot-${therapist.id.slice(0, 20)}-${dateStr.replace(/-/g, '')}-${timeStr.replace(':', '')}`.replace(
      /[^a-zA-Z0-9_\-]/g,
      '-',
    );

  const createSlotDoc = async (dateStr: string, timeStr: string, dur: number) => {
    const slotId = makeSlotId(dateStr, timeStr);
    const exists = slots.some((s) => s.id === slotId);
    if (exists) return false;
    await setDoc(doc(db, 'therapistSlots', slotId), {
      therapistId: therapist.id,
      therapistUid: therapist.therapistUid || user?.uid || '',
      therapistEmail: (therapist.email || user?.email || '').toLowerCase(),
      dateStr,
      timeStr,
      isoSlot: `${dateStr}T${timeStr}`,
      durationMin: Math.min(120, Math.max(15, Math.round(dur))),
      status: 'open',
      bookedSessionId: '',
      bookedByUid: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return true;
  };

  const handleAddSingle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!singleDate || !singleTime) return;
    setCreating(true);
    try {
      const added = await createSlotDoc(singleDate, singleTime, durationMin);
      if (!added) {
        notify(
          lang === 'bn' ? 'এই সময় স্লট ইতিমধ্যেই তৈরি আছে।' : 'That slot already exists.',
          'info',
        );
      } else {
        notify(lang === 'bn' ? 'নতুন স্লট যোগ হয়েছে।' : 'Slot added.', 'success');
        await loadSlots();
      }
    } catch {
      notify(lang === 'bn' ? 'স্লট যোগ করা যায়নি।' : 'Could not add slot.', 'error');
    } finally {
      setCreating(false);
    }
  };

  const handleBulkGenerate = async () => {
    if (!bulkDate || !bulkStart || !bulkEnd) return;
    const step = Math.max(15, Math.min(120, Number(durationMin) || 40)) + Math.max(0, Number(bulkGap) || 0);
    let cursor = bulkStart;
    const times: string[] = [];
    while (cursor && cursor < bulkEnd && times.length < 16) {
      times.push(cursor);
      cursor = addMinutes(cursor, step);
    }
    if (times.length === 0) {
      notify(
        lang === 'bn' ? 'শুরু ও শেষের সময় সঠিকভাবে দিন।' : 'Check start and end times.',
        'error',
      );
      return;
    }
    setCreating(true);
    try {
      let count = 0;
      for (const t of times) {
        const added = await createSlotDoc(bulkDate, t, durationMin);
        if (added) count += 1;
      }
      await loadSlots();
      notify(
        lang === 'bn'
          ? `${count}টি নতুন স্লট তৈরি হয়েছে (ডাবল-বুকিং সুরক্ষিত)।`
          : `Created ${count} open slots.`,
        'success',
      );
    } catch {
      notify(lang === 'bn' ? 'বাল্ক স্লট তৈরি করা যায়নি।' : 'Bulk slot generation failed.', 'error');
    } finally {
      setCreating(false);
    }
  };

  const toggleBlock = async (slot: TherapistSlot) => {
    if (slot.status === 'booked') return;
    const next = slot.status === 'open' ? 'blocked' : 'open';
    try {
      await updateDoc(doc(db, 'therapistSlots', slot.id), {
        status: next,
        updatedAt: serverTimestamp(),
      });
      setSlots((prev) => prev.map((s) => (s.id === slot.id ? { ...s, status: next } : s)));
      notify(
        next === 'blocked'
          ? lang === 'bn'
            ? 'স্লট সাময়িকভাবে বন্ধ রাখা হয়েছে।'
            : 'Slot blocked.'
          : lang === 'bn'
            ? 'স্লট বুকিংয়ের জন্য খোলা হয়েছে।'
            : 'Slot reopened.',
        'info',
      );
    } catch {
      notify(lang === 'bn' ? 'আপডেট করা যায়নি।' : 'Could not update slot.', 'error');
    }
  };

  const handleDelete = async (slot: TherapistSlot) => {
    if (slot.status === 'booked') return;
    try {
      await deleteDoc(doc(db, 'therapistSlots', slot.id));
      setSlots((prev) => prev.filter((s) => s.id !== slot.id));
    } catch {
      notify(lang === 'bn' ? 'স্লট মুছা যায়নি।' : 'Could not delete slot.', 'error');
    }
  };

  const grouped = useMemo(() => {
    const map = new Map<string, TherapistSlot[]>();
    for (const s of slots) {
      const list = map.get(s.dateStr) || [];
      list.push(s);
      map.set(s.dateStr, list);
    }
    return Array.from(map.entries());
  }, [slots]);

  return (
    <div className="space-y-5">
      {/* Add Single Slot */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <form
          onSubmit={handleAddSingle}
          className="p-4 rounded-2xl bg-white border border-[#DCE7F2] space-y-3"
        >
          <h4 className="text-sm font-bold text-[#12366A] flex items-center gap-2">
            <CalendarPlus className="w-4 h-4 text-[#2563EB]" />
            {lang === 'bn' ? 'একটি স্লট যোগ করুন' : 'Add Single Slot'}
          </h4>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            <input
              type="date"
              required
              min={todayDate()}
              value={singleDate}
              onChange={(e) => setSingleDate(e.target.value)}
              className="min-h-[42px] px-3 rounded-xl border border-[#DCE7F2] text-xs text-[#12366A]"
            />
            <input
              type="time"
              required
              value={singleTime}
              onChange={(e) => setSingleTime(e.target.value)}
              className="min-h-[42px] px-3 rounded-xl border border-[#DCE7F2] text-xs text-[#12366A]"
            />
            <input
              type="number"
              min={15}
              max={120}
              value={durationMin}
              onChange={(e) => setDurationMin(Number(e.target.value) || 40)}
              aria-label="Duration minutes"
              className="min-h-[42px] px-3 rounded-xl border border-[#DCE7F2] text-xs text-[#12366A] tabular-nums col-span-2 sm:col-span-1"
            />
          </div>
          <button
            type="submit"
            disabled={creating}
            className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-medium disabled:opacity-60 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {lang === 'bn' ? 'স্লট যোগ করুন' : 'Add Slot'}
          </button>
        </form>

        {/* Bulk Slot Generator */}
        <div className="p-4 rounded-2xl bg-[#EFF6FF] border border-[#BFDBFE] space-y-3">
          <h4 className="text-sm font-bold text-[#12366A] flex items-center gap-2">
            <Wand2 className="w-4 h-4 text-[#2563EB]" />
            {lang === 'bn' ? 'এক ক্লিকে দিনের সব স্লট তৈরি করুন' : 'Quick Day Slot Generator'}
          </h4>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <input
              type="date"
              min={todayDate()}
              value={bulkDate}
              onChange={(e) => setBulkDate(e.target.value)}
              className="min-h-[40px] px-2.5 rounded-xl border border-[#DCE7F2] bg-white text-xs text-[#12366A] col-span-2 sm:col-span-1"
            />
            <input
              type="time"
              value={bulkStart}
              onChange={(e) => setBulkStart(e.target.value)}
              className="min-h-[40px] px-2.5 rounded-xl border border-[#DCE7F2] bg-white text-xs text-[#12366A]"
            />
            <input
              type="time"
              value={bulkEnd}
              onChange={(e) => setBulkEnd(e.target.value)}
              className="min-h-[40px] px-2.5 rounded-xl border border-[#DCE7F2] bg-white text-xs text-[#12366A]"
            />
            <input
              type="number"
              min={0}
              max={60}
              value={bulkGap}
              onChange={(e) => setBulkGap(Number(e.target.value) || 0)}
              placeholder="Gap min"
              title={lang === 'bn' ? 'দুই সেশনের মাঝে বিরতি (মিনিট)' : 'Break between sessions (min)'}
              className="min-h-[40px] px-2.5 rounded-xl border border-[#DCE7F2] bg-white text-xs text-[#12366A] tabular-nums"
            />
          </div>
          <button
            type="button"
            disabled={creating}
            onClick={() => void handleBulkGenerate()}
            className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-xl bg-[#12366A] hover:bg-[#0B2347] text-white text-xs font-medium disabled:opacity-60 cursor-pointer"
          >
            <Wand2 className="w-3.5 h-3.5" />
            {lang === 'bn'
              ? `স্লট তৈরি করুন (${durationMin}m + ${bulkGap}m বিরতি)`
              : `Generate Slots (${durationMin}m + ${bulkGap}m gap)`}
          </button>
        </div>
      </div>

      {/* Slot List */}
      {loading ? (
        <div className="p-8 text-center text-xs text-[#5F738D]">
          {lang === 'bn' ? 'স্লট লোড হচ্ছে...' : 'Loading availability...'}
        </div>
      ) : grouped.length === 0 ? (
        <div className="p-8 rounded-2xl bg-white border border-dashed border-[#DCE7F2] text-center text-xs text-[#5F738D]">
          {lang === 'bn'
            ? 'এখনো কোনো ফ্রি স্লট যোগ করা হয়নি। স্লট যোগ করলে অভিভাবকরা শুধু ফ্রি সময়ই বুক করতে পারবেন (ডাবল বুকিং বন্ধ থাকবে)।'
            : 'No availability slots added yet. Publish slots so parents can only book open times.'}
        </div>
      ) : (
        <div className="space-y-4">
          {grouped.map(([dateStr, items]) => (
            <div key={dateStr} className="p-4 rounded-2xl bg-white border border-[#DCE7F2] space-y-2.5">
              <p className="text-xs font-bold text-[#12366A] tabular-nums flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#2563EB]" />
                {dateStr} ({items.length})
              </p>
              <div className="flex flex-wrap gap-2">
                {items.map((slot) => (
                  <div
                    key={slot.id}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs tabular-nums ${
                      slot.status === 'booked'
                        ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#15803D]'
                        : slot.status === 'blocked'
                          ? 'bg-[#F8FAFC] border-[#CBD5E1] text-[#64748B]'
                          : 'bg-[#EFF6FF] border-[#BFDBFE] text-[#1D4ED8]'
                    }`}
                  >
                    {slot.status === 'booked' && <CheckCircle2 className="w-3.5 h-3.5" />}
                    <span className="font-semibold">{slot.timeStr}</span>
                    <span className="opacity-75">{slot.durationMin}m</span>
                    {slot.status === 'booked' ? (
                      <span className="text-[10px] font-bold">
                        {lang === 'bn' ? 'বুকড' : 'Booked'}
                      </span>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => void toggleBlock(slot)}
                          className="p-0.5 rounded hover:bg-white/70 cursor-pointer"
                          title={slot.status === 'open' ? 'Block slot' : 'Reopen slot'}
                        >
                          {slot.status === 'open' ? (
                            <Lock className="w-3 h-3" />
                          ) : (
                            <Unlock className="w-3 h-3" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(slot)}
                          className="p-0.5 rounded text-[#DC2626] hover:bg-white/70 cursor-pointer"
                          title="Delete slot"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
