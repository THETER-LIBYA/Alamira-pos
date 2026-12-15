import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  CloudOff,
  Download,
  RefreshCw,
  Share,
  Smartphone,
  Sparkles,
  Wifi,
  X,
} from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'header' | 'card';
  className?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'card',
  className = '',
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [showBrowserGuide, setShowBrowserGuide] = useState(false);

  if (isInstalled) {
    if (variant === 'header') return null;
    return (
      <div
        className={`rounded-2xl border border-[#CBEFD8] bg-[#E9F7EE] px-3 py-2.5 flex items-center justify-between gap-2 ${className}`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <CheckCircle2 className="h-4 w-4 text-[#159447] shrink-0" />
          <span className="text-[12px] font-bold text-[#159447] truncate">
            التطبيق مثبّت ويعمل كبرنامج مستقل (PWA)
          </span>
        </div>
        <span className="rounded-lg bg-white px-2 py-0.5 text-[10px] font-extrabold text-[#159447] shrink-0">
          مثبت
        </span>
      </div>
    );
  }

  // In compact header, only display button when browser triggers installability or iOS Safari
  if (variant === 'header' && !isInstallable && !isIOS) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    if (isIOS) {
      setShowIOSGuide(true);
      return;
    }
    setShowBrowserGuide(true);
  };

  return (
    <>
      {variant === 'header' ? (
        <button
          type="button"
          onClick={handleClick}
          title="تثبيت تطبيق الأميرة للهاتف النقال"
          aria-label="تثبيت التطبيق"
          className={`flex h-9 items-center gap-1 rounded-xl bg-white/15 border border-white/20 px-2.5 text-[11px] font-bold text-white hover:bg-white/25 active:scale-95 transition-all shrink-0 ${className}`}
        >
          <Download className="h-3.5 w-3.5 shrink-0" />
          <span className="hidden sm:inline">تثبيت</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={handleClick}
          className={`w-full rounded-2xl border border-[#D4CBFF] bg-gradient-to-l from-[#F6F3FF] to-[#EEF2FF] p-3 flex items-center justify-between gap-2.5 text-right hover:border-[#633BFA]/50 active:scale-[0.99] transition-all ${className}`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl pos-gradient-primary text-white shadow-sm">
              <Smartphone className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="text-[12.5px] font-extrabold text-[#211C50] truncate">
                تثبيت تطبيق الأميرة للهاتف النقال
              </div>
              <div className="text-[10.5px] font-semibold text-[#565A85] truncate">
                {isInstallable
                  ? 'جاهز للتثبيت المباشر على الشاشة الرئيسية'
                  : isIOS
                  ? 'اضغط لعرض خطوات التثبيت على iPhone / iPad'
                  : 'يعمل كتطبيق مستقل ويدعم التشغيل دون اتصال'}
              </div>
            </div>
          </div>
          <span className="shrink-0 rounded-xl pos-gradient-primary px-3 py-1.5 text-[11px] font-bold text-white flex items-center gap-1 shadow-xs">
            <Download className="h-3.5 w-3.5" />
            <span>{isInstallable ? 'تثبيت الآن' : 'الطريقة'}</span>
          </span>
        </button>
      )}

      {showIOSGuide && (
        <div
          className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-[#17182D]/55 backdrop-blur-[2px] p-3"
          onClick={() => setShowIOSGuide(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[390px] max-h-[90dvh] overflow-y-auto overflow-x-hidden rounded-[24px] bg-white border border-[#E1E4FC] p-4 shadow-2xl flex flex-col gap-3"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl pos-gradient-primary text-white">
                  <Smartphone className="h-4 w-4" />
                </div>
                <h4 className="text-[14.5px] font-extrabold text-[#17182D] truncate">
                  تثبيت التطبيق على iOS
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                aria-label="إغلاق"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F1F2FF] text-[#211C50]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="rounded-2xl bg-[#F8F9FF] border border-[#ECEEFF] p-3 flex flex-col gap-2 text-[12px] text-[#211C50]">
              <div className="flex items-center gap-2 font-bold">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#633BFA] text-white text-[11px]">
                  1
                </span>
                <span className="flex items-center gap-1 flex-wrap">
                  اضغط على زر المشاركة
                  <Share className="h-4 w-4 text-[#3155F5] inline" />
                  في شريط Safari
                </span>
              </div>
              <div className="flex items-center gap-2 font-bold">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#633BFA] text-white text-[11px]">
                  2
                </span>
                <span>اختر «إضافة إلى الشاشة الرئيسية» (Add to Home Screen)</span>
              </div>
              <div className="flex items-center gap-2 font-bold">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#633BFA] text-white text-[11px]">
                  3
                </span>
                <span>اضغط «إضافة» ليظهر تطبيق الأميرة كبرنامج مستقل</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="h-10 rounded-xl pos-gradient-primary text-white text-[13px] font-bold"
            >
              فهمت، إغلاق
            </button>
          </div>
        </div>
      )}

      {showBrowserGuide && (
        <div
          className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-[#17182D]/55 backdrop-blur-[2px] p-3"
          onClick={() => setShowBrowserGuide(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[390px] max-h-[90dvh] overflow-y-auto overflow-x-hidden rounded-[24px] bg-white border border-[#E1E4FC] p-4 shadow-2xl flex flex-col gap-3"
          >
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-[14.5px] font-extrabold text-[#17182D] truncate">
                تثبيت التطبيق على جهازك
              </h4>
              <button
                type="button"
                onClick={() => setShowBrowserGuide(false)}
                aria-label="إغلاق"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F1F2FF] text-[#211C50]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-[12px] text-[#565A85] leading-relaxed">
              من قائمة المتصفح (⋮) في Chrome أو Edge اختر{' '}
              <strong className="text-[#211C50]">«تثبيت التطبيق / Install App»</strong> أو{' '}
              <strong className="text-[#211C50]">«إضافة إلى الشاشة الرئيسية»</strong> لفتح نظام
              الأميرة للهاتف النقال في نافذة مستقلة والعمل دون إنترنت.
            </p>
            <button
              type="button"
              onClick={() => setShowBrowserGuide(false)}
              className="h-10 rounded-xl pos-gradient-primary text-white text-[13px] font-bold"
            >
              حسناً
            </button>
          </div>
        </div>
      )}
    </>
  );
};

interface PWAUpdateAndOfflineBarProps {
  pendingOfflineSync?: boolean;
}

export const PWAUpdateAndOfflineBar: React.FC<PWAUpdateAndOfflineBarProps> = ({
  pendingOfflineSync = false,
}) => {
  const isOnline = useOnlineStatus();
  const { offlineReady, needRefresh, applyUpdate, dismissOfflineReady } = usePWAInstall();

  // Auto-dismiss offline-ready toast banner after 3.5s so it doesn't crowd the POS viewport
  useEffect(() => {
    if (!offlineReady) return;
    const timer = window.setTimeout(() => {
      dismissOfflineReady();
    }, 3500);
    return () => window.clearTimeout(timer);
  }, [offlineReady, dismissOfflineReady]);

  if (isOnline && !pendingOfflineSync && !needRefresh && !offlineReady) {
    return null;
  }

  return (
    <div className="px-3 sm:px-5 pt-2 flex flex-col gap-1.5 shrink-0 min-w-0 w-full max-w-[1360px] mx-auto">
      {!isOnline && (
        <div className="rounded-2xl border border-[#FCD39D] bg-[#FFF6E8] px-3 py-1.5 flex items-center justify-between gap-2 text-[#9A5B13] min-w-0">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <CloudOff className="h-4 w-4 text-[#F59A27] shrink-0" />
            <span className="text-[11.5px] font-bold truncate">
              وضع عدم الاتصال — الفواتير تُحفظ محلياً وستُزامن تلقائياً
            </span>
          </div>
          {pendingOfflineSync && (
            <span className="rounded-lg bg-[#F59A27] px-2 py-0.5 text-[10px] font-extrabold text-white shrink-0">
              بانتظار المزامنة
            </span>
          )}
        </div>
      )}

      {isOnline && pendingOfflineSync && (
        <div className="rounded-2xl border border-[#C7D2FE] bg-[#EEF2FF] px-3 py-1.5 flex items-center gap-2 text-[#3155F5] min-w-0">
          <Wifi className="h-3.5 w-3.5 shrink-0" />
          <span className="text-[11px] font-bold truncate">
            جاري مزامنة العمليات المحفوظة محلياً مع السحابة...
          </span>
        </div>
      )}

      {needRefresh && (
        <div className="rounded-2xl border border-[#D4CBFF] bg-[#211C50] px-3 py-1.5 flex items-center justify-between gap-2 text-white shadow-sm min-w-0">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <Sparkles className="h-4 w-4 text-[#A5B4FC] shrink-0" />
            <span className="text-[11.5px] font-bold truncate">
              يتوفر تحديث جديد لنظام الأميرة للهاتف النقال
            </span>
          </div>
          <button
            type="button"
            onClick={() => void applyUpdate()}
            className="shrink-0 rounded-xl bg-[#633BFA] hover:bg-[#7445FF] px-2.5 py-1 text-[11px] font-bold text-white flex items-center gap-1"
          >
            <RefreshCw className="h-3 w-3" />
            <span>تحديث الآن</span>
          </button>
        </div>
      )}

      {offlineReady && isOnline && !needRefresh && (
        <div className="rounded-2xl border border-[#CBEFD8] bg-[#E9F7EE] px-3 py-1.5 flex items-center justify-between gap-2 text-[#159447] min-w-0">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
            <span className="text-[11px] font-bold truncate">
              التطبيق جاهز للعمل دون اتصال بالإنترنت
            </span>
          </div>
          <button
            type="button"
            onClick={dismissOfflineReady}
            aria-label="إخفاء"
            className="p-0.5 text-[#159447] hover:opacity-75 shrink-0"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};
