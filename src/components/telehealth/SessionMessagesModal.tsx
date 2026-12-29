import React, { useEffect, useRef, useState } from 'react';
import { Send, X, ShieldCheck } from 'lucide-react';
import {
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useApp } from '../../context/AppContext';
import type { SessionFollowUpMessage, TelehealthSession } from '../../types';

export function SessionMessagesModal({
  session,
  senderRole,
  onClose,
}: {
  session: TelehealthSession;
  senderRole: 'patient' | 'therapist' | 'admin';
  onClose: () => void;
}) {
  const { lang, user, notify } = useApp();
  const [messages, setMessages] = useState<SessionFollowUpMessage[]>([]);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const q = query(
      collection(db, 'telehealthSessions', session.id, 'messages'),
      orderBy('createdAt', 'asc'),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setMessages(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<SessionFollowUpMessage, 'id'>),
          })),
        );
      },
      () => {
        notify(
          lang === 'bn' ? 'মেসেজ লোড করা যায়নি।' : 'Unable to load follow-up messages.',
          'error',
        );
      },
    );
    return () => unsub();
  }, [session.id, lang, notify]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const clean = text.trim().slice(0, 1500);
    if (!clean) return;
    setSending(true);
    try {
      const msgId = `msg-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
      await setDoc(doc(db, 'telehealthSessions', session.id, 'messages', msgId), {
        senderUid: user.uid,
        senderRole,
        senderName: (user.displayName || user.email?.split('@')[0] || senderRole).slice(0, 80),
        text: clean,
        createdAt: serverTimestamp(),
      });
      setText('');
    } catch {
      notify(lang === 'bn' ? 'মেসেজ পাঠানো যায়নি।' : 'Could not send message.', 'error');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[78] flex items-center justify-center p-4 bg-[#0B2347]/55 backdrop-blur-xs">
      <div className="bg-white w-full max-w-lg h-[78vh] max-h-[640px] rounded-3xl border border-[#DCE7F2] shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-[#DCE7F2] flex items-center justify-between gap-3 bg-[#F8FBFE] shrink-0">
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-[#12366A] flex items-center gap-1.5 truncate">
              <ShieldCheck className="w-4 h-4 text-[#15803D] shrink-0" />
              {lang === 'bn' ? 'নিরাপদ ফলো-আপ মেসেজ' : 'Secure Follow-Up Chat'}
            </h3>
            <p className="text-[11px] text-[#5F738D] truncate">
              {session.childName} ·{' '}
              {lang === 'bn' ? session.therapistNameBn : session.therapistNameEn}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close chat"
            className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-[#5F738D] hover:bg-[#EEF5FB] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Message List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#F6FAFD]">
          {messages.length === 0 ? (
            <div className="h-full flex items-center justify-center text-center p-6 text-xs text-[#5F738D]">
              {lang === 'bn'
                ? 'সেশনের পর কোনো প্রশ্ন বা আপডেট থাকলে এখানে নিরাপদে লিখুন। শুধু আপনার নির্ধারিত থেরাপিস্টই এটি দেখতে পাবেন।'
                : 'Send follow-up questions safely here. Only your assigned therapist and you can read this thread.'}
            </div>
          ) : (
            messages.map((m) => {
              const isMine = user && m.senderUid === user.uid;
              return (
                <div
                  key={m.id}
                  className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                >
                  <span className="text-[10px] text-[#5F738D] mb-0.5 px-1">
                    {m.senderName} ({m.senderRole})
                  </span>
                  <div
                    className={`max-w-[82%] px-3.5 py-2.5 rounded-2xl text-sm leading-relaxed whitespace-pre-wrap break-words ${
                      isMine
                        ? 'bg-[#2563EB] text-white rounded-br-sm'
                        : 'bg-white border border-[#DCE7F2] text-[#12366A] rounded-bl-sm'
                    }`}
                  >
                    {m.text}
                  </div>
                </div>
              );
            })
          )}
          <div ref={endRef} />
        </div>

        {/* Composer */}
        <form
          onSubmit={handleSend}
          className="p-3 border-t border-[#DCE7F2] bg-white flex items-center gap-2 shrink-0"
        >
          <input
            type="text"
            maxLength={1500}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={
              lang === 'bn' ? 'আপনার প্রশ্ন লিখুন...' : 'Type your follow-up question...'
            }
            className="flex-1 min-h-[44px] px-3.5 rounded-xl border border-[#DCE7F2] text-sm text-[#12366A]"
          />
          <button
            type="submit"
            disabled={sending || !text.trim()}
            aria-label="Send message"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white disabled:opacity-40 cursor-pointer"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
