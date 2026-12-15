import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

interface BoundaryState {
  hasError: boolean;
}

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  BoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): BoundaryState {
    return { hasError: true };
  }

  override render() {
    if (this.state.hasError) {
      return (
        <div
          dir="rtl"
          className="min-h-[100dvh] w-full bg-[#F3F4FE] flex items-center justify-center p-5"
        >
          <div className="w-full max-w-[380px] rounded-[24px] bg-white border border-[#E1E4FC] p-5 text-center shadow-lg flex flex-col gap-3">
            <h1 className="text-[16px] font-extrabold text-[#17182D]">
              حدث تحديث مفاجئ في الشاشة
            </h1>
            <p className="text-[12.5px] text-[#565A85] leading-relaxed">
              تم الحفاظ على بياناتك المحفوظة. اضغط على إعادة تحميل للمتابعة بشكل طبيعي.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="h-11 rounded-2xl pos-gradient-primary text-white text-[13px] font-bold"
            >
              إعادة تحميل التطبيق
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

createRoot(document.getElementById('root')!).render(
  <AppErrorBoundary>
    <App />
  </AppErrorBoundary>
);
