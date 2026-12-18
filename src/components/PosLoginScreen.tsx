import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Cloud,
  CloudOff,
  Delete,
  Eye,
  EyeOff,
  Lock,
  LogIn,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { CashierSettings, StoreUser } from '../types/pos';

interface PosLoginScreenProps {
  users: StoreUser[];
  settings: CashierSettings;
  isOnline: boolean;
  cloudStatus: 'connected' | 'syncing' | 'offline' | 'unconfigured' | 'error';
  supabaseConfigured: boolean;
  onAttemptLogin: (
    userId: string,
    pin: string
  ) =>
    | Promise<{ ok: true } | { ok: false; error: string }>
    | { ok: true }
    | { ok: false; error: string };
}

export const PosLoginScreen: React.FC<PosLoginScreenProps> = ({
  users,
  settings,
  isOnline,
  cloudStatus,
  supabaseConfigured,
  onAttemptLogin,
}) => {
  const defaultSelectedId = useMemo(() => {
    const active = users.find((u) => u.active);
    return active?.id ?? users[0]?.id ?? '';
  }, [users]);

  const [selectedUserId, setSelectedUserId] = useState<string>(defaultSelectedId);
  const [pin, setPin] = useState<string>('');
  const [showPin, setShowPin] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [failedAttempts, setFailedAttempts] = useState<number>(0);
  const [lockUntilMs, setLockUntilMs] = useState<number>(0);
  const [remainingSecs, setRemainingSecs] = useState<number>(0);
  const [submitting, setSubmitting] = useState<boolean>(false);

  // Keep selected user valid if cloud users hydrate asynchronously
  useEffect(() => {
    if (!users.some((u) => u.id === selectedUserId)) {
      setSelectedUserId(defaultSelectedId);
    }
  }, [users, selectedUserId, defaultSelectedId]);

  useEffect(() => {
    if (lockUntilMs <= Date.now()) {
      setRemainingSecs(0);
      return;
    }
    const tick = () => {
      const diff = Math.max(0, Math.ceil((lockUntilMs - Date.now()) / 1000));
      setRemainingSecs(diff);
      if (diff === 0) {
        setFailedAttempts(0);
      }
    };
    tick();
    const timer = window.setInterval(tick, 500);
    return () => window.clearInterval(timer);
  }, [lockUntilMs]);

  const selectedUser = users.find((u) => u.id === selectedUserId) ?? users[0];
  const isLockedOut = remainingSecs > 0;

  const submitPin = async (candidatePin: string) => {
    if (!selectedUser || isLockedOut || submitting) return;
    setSubmitting(true);
    try {
      const res = await onAttemptLogin(selectedUser.id, candidatePin);
      if (res.ok) {
        setPin('');
        setErrorMsg(null);
        setFailedAttempts(0);
        return;
      }

      const nextAttempts = failedAttempts + 1;
      setFailedAttempts(nextAttempts);
      setPin('');
      if (nextAttempts >= 5 || /قفل الدخول|تجاوز عدد المحاولات/i.test(res.error)) {
        setLockUntilMs(Date.now() + 30_000);
        setErrorMsg('تم تجاوز عدد المحاولات المسموحة — يرجى الانتظار 30 ثانية');
      } else {
        setErrorMsg(res.error);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleDigit = (digit: string) => {
    if (isLockedOut) return;
    setErrorMsg(null);
    setPin((prev) => (prev.length < 8 ? prev + digit : prev));
  };

  const handleBackspace = () => {
    setErrorMsg(null);
    setPin((prev) => prev.slice(0, -1));
  };

  const handleClear = () => {
    setErrorMsg(null);
    setPin('');
  };

  // Physical keyboard support for desktop/POS keyboards
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        handleDigit(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handleBackspace();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        handleClear();
      } else if (e.key === 'Enter' && pin.length > 0) {
        e.preventDefault();
        void submitPin(pin);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  return (
    <div
      dir="rtl"
      className="min-h-[100dvh] w-full overflow-x-clip bg-[#ECEEFF] bg-[radial-gradient(circle_at_top_right,rgba(99,59,250,0.12),transparent_48%),radial-gradient(circle_at_bottom_left,rgba(49,85,245,0.1),transparent_46%)] flex items-stretch lg:items-center justify-center lg:p-6"
    >
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
        className="flex min-h-[100dvh] lg:min-h-0 w-full max-w-[480px] md:max-w-[540px] lg:max-w-[920px] min-w-0 flex-col lg:grid lg:grid-cols-12 bg-[#F4F5FF] lg:bg-white lg:rounded-[32px] lg:border lg:border-[#E1E4FC] shadow-[0_18px_56px_rgba(33,28,80,0.14)] overflow-hidden"
      >
        {/* Left/Top Column on Desktop/Mobile: Brand Identity Header */}
        <header className="pos-gradient-header relative overflow-hidden rounded-b-[28px] lg:rounded-b-none lg:rounded-r-[32px] lg:col-span-5 px-5 pt-[max(env(safe-area-inset-top),20px)] pb-5 lg:p-7 text-white shrink-0 flex flex-col justify-between">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-12 -right-12 h-44 w-44 rounded-full bg-[#633BFA]/25 blur-2xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-12 -left-10 h-44 w-44 rounded-full bg-[#3155F5]/25 blur-2xl"
          />

          <div className="relative z-10 flex flex-col items-center lg:items-start text-center lg:text-right">
            <div className="h-16 w-16 lg:h-20 lg:w-20 rounded-full bg-white shadow-[0_10px_28px_rgba(232,196,104,0.38)] ring-2 ring-[#E8C468]/85 overflow-hidden">
              <img
                src="/logo.png"
                alt={settings.storeName}
                referrerPolicy="no-referrer"
                className="h-full w-full rounded-full object-contain scale-[1.1]"
              />
            </div>

            <h1 className="mt-3 lg:mt-5 text-[20px] lg:text-[24px] font-extrabold tracking-tight text-white">
              {settings.storeName}
            </h1>
            <p className="mt-0.5 text-[12px] lg:text-[13px] font-medium text-[#C5CAF6]">
              {settings.storeSubtitle}
            </p>

            <div className="mt-3 flex flex-wrap items-center justify-center lg:justify-start gap-x-2 gap-y-1 text-[11px] font-semibold text-[#D6DAFF]">
              <Lock className="h-3.5 w-3.5 text-[#E8C468] shrink-0" />
              <span>بوابة تسجيل الدخول وإدارة الوردية</span>
              {supabaseConfigured && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1">
                    {cloudStatus === 'connected' || cloudStatus === 'syncing' ? (
                      <Cloud className="h-3.5 w-3.5 text-[#4ADE80]" />
                    ) : (
                      <CloudOff className="h-3.5 w-3.5 text-[#FCD34D]" />
                    )}
                    {isOnline ? 'السحابة جاهزة' : 'وضع محلي'}
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="relative z-10 hidden lg:flex flex-col gap-2 mt-8 rounded-2xl bg-white/8 border border-white/12 p-4 backdrop-blur-sm">
            <div className="text-[12px] font-bold text-[#E8C468]">دخول سريع وآمن للوردية</div>
            <div className="text-[11.5px] text-[#C5CAF6] leading-relaxed">
              اختر حساب الموظف ثم أدخل رمز الـ PIN عبر الشاشة أو لوحة المفاتيح لفتح شاشة المبيعات والصندوق.
            </div>
          </div>
        </header>

        {/* Main Login & PIN Pad Card */}
        <main className="flex-1 lg:col-span-7 min-w-0 flex flex-col justify-between lg:justify-center px-3.5 sm:px-5 lg:px-7 py-4 lg:py-6 gap-3.5 overflow-y-auto overscroll-y-contain pos-scroll pb-[max(env(safe-area-inset-bottom),16px)] lg:pb-6">
          {/* Step 1: Employee Account Selector */}
          <section aria-label="اختيار الحساب" className="min-w-0">
            <div className="flex items-center justify-between gap-2 mb-2">
              <h2 className="text-[12.5px] font-bold text-[#211C50]">1. اختر حساب الموظف</h2>
              <span className="text-[11px] font-medium text-[#565A85] shrink-0">
                {users.length} حسابات متاحة
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {users.map((u) => {
                const isSelected = selectedUser?.id === u.id;
                const isAdmin = u.canManageUsers || u.role.includes('مدير');
                return (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => {
                      setSelectedUserId(u.id);
                      setPin('');
                      setErrorMsg(null);
                    }}
                    className={`min-h-[58px] rounded-2xl border p-2.5 text-right flex items-center gap-2.5 transition-all active:scale-[0.98] ${
                      isSelected
                        ? 'bg-white border-[#633BFA] ring-2 ring-[#633BFA]/20 shadow-[0_6px_18px_rgba(99,59,250,0.12)]'
                        : 'bg-white/75 border-[#E1E4FC] hover:bg-white'
                    }`}
                  >
                    <div
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                        isSelected
                          ? 'pos-gradient-primary text-white'
                          : 'bg-[#EEF0FF] text-[#633BFA]'
                      }`}
                    >
                      {isAdmin ? (
                        <ShieldCheck className="h-4.5 w-4.5" />
                      ) : (
                        <UserCheck className="h-4.5 w-4.5" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-[12.5px] font-extrabold text-[#17182D] truncate">
                        {u.name}
                      </div>
                      <div className="text-[10.5px] font-semibold text-[#565A85] truncate">
                        {u.role}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Step 2: Secret PIN Display + Error Banner */}
          <section
            aria-label="إدخال رمز الدخول"
            className="bg-white rounded-[24px] border border-[#E1E4FC] p-3.5 pos-card-shadow flex flex-col gap-3"
          >
            <div className="flex items-center justify-between">
              <span className="text-[12px] font-bold text-[#211C50]">
                2. رمز الدخول السري ({selectedUser?.name ?? 'المستخدم'})
              </span>
              <button
                type="button"
                onClick={() => setShowPin((v) => !v)}
                aria-label={showPin ? 'إخفاء الرمز' : 'إظهار الرمز'}
                className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#F4F5FF] text-[#565A85] hover:text-[#633BFA]"
              >
                {showPin ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>

            <div className="h-12 rounded-2xl border border-[#DCE0FA] bg-[#F8F9FF] px-4 flex items-center justify-center tracking-[0.35em] text-[20px] font-extrabold text-[#17182D] tabular-nums">
              {pin.length === 0 ? (
                <span className="text-[12.5px] tracking-normal font-semibold text-[#8589B5]">
                  أدخل رمز الـ PIN ثم اضغط دخول
                </span>
              ) : showPin ? (
                <span>{pin}</span>
              ) : (
                <div className="flex items-center gap-2.5">
                  {Array.from({ length: pin.length }).map((_, i) => (
                    <span
                      key={i}
                      className="h-3 w-3 rounded-full bg-[#633BFA] inline-block"
                    />
                  ))}
                </div>
              )}
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="rounded-xl bg-[#FFF5F5] border border-[#F7C6C6] px-3 py-2 text-center text-[11.5px] font-bold text-[#D92D20]"
              >
                {isLockedOut
                  ? `تم إيقاف المحاولات مؤقتاً — انتظر ${remainingSecs} ثانية`
                  : errorMsg}
              </div>
            )}

            {/* Touch Numeric Keypad */}
            <div className="grid grid-cols-3 gap-2" dir="ltr">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
                <button
                  key={digit}
                  type="button"
                  disabled={isLockedOut}
                  onClick={() => handleDigit(digit)}
                  className="h-12 rounded-2xl bg-[#F5F6FF] border border-[#E6E8FC] text-[18px] font-extrabold text-[#17182D] tabular-nums hover:bg-[#ECEEFF] active:scale-95 transition-all disabled:opacity-50"
                >
                  {digit}
                </button>
              ))}

              <button
                type="button"
                onClick={handleClear}
                className="h-12 rounded-2xl bg-[#FFF5F5] border border-[#FEE2E2] text-[12.5px] font-bold text-[#D92D20] hover:bg-[#FEECEC] active:scale-95 transition-all"
              >
                مسح
              </button>

              <button
                type="button"
                disabled={isLockedOut}
                onClick={() => handleDigit('0')}
                className="h-12 rounded-2xl bg-[#F5F6FF] border border-[#E6E8FC] text-[18px] font-extrabold text-[#17182D] tabular-nums hover:bg-[#ECEEFF] active:scale-95 transition-all disabled:opacity-50"
              >
                0
              </button>

              <button
                type="button"
                onClick={handleBackspace}
                aria-label="حذف رقم"
                className="h-12 rounded-2xl bg-[#F5F6FF] border border-[#E6E8FC] text-[#211C50] flex items-center justify-center hover:bg-[#ECEEFF] active:scale-95 transition-all"
              >
                <Delete className="h-5 w-5" />
              </button>
            </div>

            <button
              type="button"
              disabled={!pin || isLockedOut || submitting}
              onClick={() => void submitPin(pin)}
              className="h-12 rounded-2xl pos-gradient-primary pos-purple-shadow text-white text-[14px] font-extrabold flex items-center justify-center gap-2 active:scale-[0.99] transition-all disabled:opacity-50"
            >
              <LogIn className="h-4.5 w-4.5" />
              <span>{submitting ? 'جاري التحقق...' : 'دخول وبدء الوردية'}</span>
            </button>
          </section>
        </main>
      </motion.div>
    </div>
  );
};
