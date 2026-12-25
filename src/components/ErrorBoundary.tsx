import React from 'react';
import { RefreshCw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message };
  }

  componentDidCatch(error: Error) {
    console.error('Peace Therapy Lab runtime error:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#F6FAFD] px-6 py-12">
          <div className="max-w-md w-full bg-white border border-[#DCE7F2] rounded-2xl p-8 text-center">
            <h2 className="text-xl font-semibold text-[#12366A] mb-3">
              একটি সাময়িক সমস্যা হয়েছে
            </h2>
            <p className="text-sm text-[#5F738D] leading-relaxed mb-6">
              দুঃখিত, পৃষ্ঠাটি লোড করতে সমস্যা হয়েছে। অনুগ্রহ করে রিলোড করে আবার চেষ্টা করুন।
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#2563EB] text-white text-sm font-medium hover:bg-[#1D4ED8] transition-colors whitespace-nowrap"
            >
              <RefreshCw className="w-4 h-4" />
              রিলোড করুন
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
