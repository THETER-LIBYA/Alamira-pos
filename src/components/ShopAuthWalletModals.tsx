import React, { useEffect, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Heart,
  Lock,
  LogOut,
  MapPin,
  MessageSquare,
  PackageCheck,
  Phone,
  Plus,
  RefreshCw,
  ShoppingBag,
  ShieldCheck,
  User,
  Wallet,
  X,
} from 'lucide-react';
import { formatMoney } from '../hooks/usePosStore';
import type {
  MyPayGatewayAlias,
  ShopCustomerProfile,
  ShopOrder,
  ShopOrderFulfillmentStatus,
  ShopProductDTO,
  WalletTransaction,
} from '../types/pos';

export interface ShopGatewayOption {
  alias: MyPayGatewayAlias;
  label: string;
}

const LIBYAN_CITIES = [
  'طرابلس',
  'بنغازي',
  'مصراتة',
  'الزاوية',
  'زليتن',
  'الخمس',
  'سبها',
  'البيضاء',
  'درنة',
  'صبراتة',
  'غريان',
];

const ORDER_STATUS_META: Record<ShopOrderFulfillmentStatus, { label: string; cls: string }> = {
  awaiting_payment: { label: 'بانتظار الدفع', cls: 'bg-[#FFF5E8] text-[#B45309] border-[#FDE1B6]' },
  pending: { label: 'تم استلام الطلب', cls: 'bg-[#EDF5F1] text-[#003D26] border-[#C5DED1]' },
  preparing: { label: 'قيد التجهيز', cls: 'bg-[#FAF5E8] text-[#9A7421] border-[#E8D5A7]' },
  shipped: { label: 'في الطريق للتوصيل', cls: 'bg-[#E0F2FE] text-[#0369A1] border-[#BAE6FD]' },
  delivered: { label: 'تم التسليم', cls: 'bg-[#E9F7EE] text-[#087A43] border-[#BDE5CC]' },
  cancelled: { label: 'ملغي', cls: 'bg-[#FFF5F5] text-[#D92D20] border-[#F7C6C6]' },
};

/* ============================================================================
 * 1. Resala SMS/OTP Customer Authentication Modal
 * ============================================================================ */
export const ShopAuthModal: React.FC<{
  initialMode?: 'login' | 'register';
  cities?: string[];
  storeName?: string;
  logoUrl?: string;
  primaryColor?: string;
  deepColor?: string;
  goldColor?: string;
  onAuthenticated: (payload: {
    sessionToken: string;
    customer: ShopCustomerProfile;
    walletTransactions: WalletTransaction[];
    orders: ShopOrder[];
    isNew: boolean;
  }) => void;
  onClose: () => void;
}> = ({
  initialMode = 'login',
  cities,
  storeName,
  logoUrl,
  primaryColor,
  deepColor,
  goldColor,
  onAuthenticated,
  onClose,
}) => {
  const cityOptions = cities && cities.length > 0 ? cities : LIBYAN_CITIES;
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  const [phone, setPhone] = useState('');
  const [fullName, setFullName] = useState('');
  const [city, setCity] = useState(cityOptions[0] || 'طرابلس');
  const [otpCode, setOtpCode] = useState('');
  const [needsProfileInfo, setNeedsProfileInfo] = useState(initialMode === 'register');
  const [senderName, setSenderName] = useState<string | null>(null);
  const [cooldownSec, setCooldownSec] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (cooldownSec <= 0) return;
    const t = window.setInterval(() => {
      setCooldownSec((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(t);
  }, [cooldownSec]);

  const handleSendOtp = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setError(null);
    if (mode === 'register' && !fullName.trim()) {
      setError('يرجى إدخال الاسم الكامل لإنشاء الحساب الجديد.');
      return;
    }
    setLoading(true);
    try {
      const res = await fetch('/api/shop/auth/send-otp', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'AlamiraShop',
        },
        body: JSON.stringify({ phone: phone.trim() }),
      });
      const raw = await res.text();
      let data: {
        ok?: boolean;
        message?: string;
        isExistingCustomer?: boolean;
        senderName?: string;
      } = {};
      try {
        data = raw ? (JSON.parse(raw) as typeof data) : {};
      } catch {
        data = {};
      }
      if (!res.ok || !data.ok) {
        setError(data.message || `تعذر إرسال رمز التحقق (${res.status}). يرجى المحاولة مرة أخرى.`);
        return;
      }
      setNeedsProfileInfo(mode === 'register' || !data.isExistingCustomer);
      setSenderName(data.senderName || null);
      setStep('otp');
      setCooldownSec(45);
    } catch {
      setError('تعذر الاتصال بالخادم، يرجى المحاولة مرة أخرى.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (needsProfileInfo && !fullName.trim()) {
      setError('يرجى كتابة اسمك الكامل لإتمام تسجيل الحساب.');
      return;
    }
    setLoading(true);
    try {
      const res = await fetch('/api/shop/auth/verify-otp', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'AlamiraShop',
        },
        body: JSON.stringify({
          phone: phone.trim(),
          code: otpCode.trim(),
          fullName: fullName.trim() || undefined,
          city,
          isRegistration: needsProfileInfo,
        }),
      });
      const raw = await res.text();
      let data: {
        ok?: boolean;
        message?: string;
        sessionToken?: string;
        customer?: ShopCustomerProfile;
        walletTransactions?: WalletTransaction[];
        orders?: ShopOrder[];
        isNew?: boolean;
      } = {};
      try {
        data = raw ? (JSON.parse(raw) as typeof data) : {};
      } catch {
        data = {};
      }
      if (!res.ok || !data.ok || !data.customer || !data.sessionToken) {
        setError(data.message || 'رمز التحقق غير صحيح أو منتهي الصلاحية.');
        return;
      }
      onAuthenticated({
        sessionToken: data.sessionToken,
        customer: data.customer,
        walletTransactions: data.walletTransactions ?? [],
        orders: data.orders ?? [],
        isNew: Boolean(data.isNew),
      });
    } catch {
      setError('تعذر التحقق من الرمز، حاول مجدداً.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#001D12]/60 backdrop-blur-xs p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[440px] rounded-t-[24px] sm:rounded-[24px] bg-white border border-[#E6ECE9] shadow-2xl overflow-hidden"
      >
        <div
          style={
            primaryColor || deepColor
              ? {
                  background: `linear-gradient(to left, ${deepColor || '#002A1B'}, ${primaryColor || '#003D26'})`,
                }
              : undefined
          }
          className="bg-gradient-to-l from-[#002A1B] to-[#003D26] px-5 pt-4 pb-5 text-white"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div
                style={goldColor ? { borderColor: goldColor } : undefined}
                className="h-10 w-10 rounded-full bg-white p-1 shrink-0 ring-2 ring-[#D6B66D]/50"
              >
                <img
                  src={logoUrl || '/logo.png'}
                  alt={storeName || 'الأميرة للهاتف النقال'}
                  referrerPolicy="no-referrer"
                  className="h-full w-full rounded-full object-contain"
                />
              </div>
              <div>
                <h3 className="text-[15.5px] font-extrabold tracking-tight">
                  {storeName ? `متجر ${storeName}` : 'متجر الأميرة للهاتف النقال'}
                </h3>
                <p className="text-[11.5px] text-white/75 flex items-center gap-1.5 mt-0.5">
                  <MessageSquare
                    style={goldColor ? { color: goldColor } : undefined}
                    className="h-3.5 w-3.5 text-[#D6B66D]"
                  />
                  <span>التسجيل والدخول الآمن عبر رسالة نصية SMS</span>
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق"
              className="h-8 w-8 rounded-full bg-white/10 flex items-center justify-center text-white hover:bg-white/20 transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="p-5 flex flex-col gap-3.5">
          {step === 'phone' && (
            <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-[#F5F7F8] p-1">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                }}
                className={`h-9 rounded-xl text-[12.5px] font-bold transition-all ${
                  mode === 'login'
                    ? 'bg-white text-[#003D26] shadow-xs'
                    : 'text-[#858B91]'
                }`}
              >
                تسجيل الدخول
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError(null);
                }}
                className={`h-9 rounded-xl text-[12.5px] font-bold transition-all ${
                  mode === 'register'
                    ? 'bg-white text-[#003D26] shadow-xs'
                    : 'text-[#858B91]'
                }`}
              >
                إنشاء حساب جديد
              </button>
            </div>
          )}

          {error && (
            <div className="rounded-xl bg-[#FFF5F5] border border-[#F7C6C6] px-3 py-2 text-[12px] font-bold text-[#D92D20]">
              {error}
            </div>
          )}

          {step === 'phone' ? (
            <form onSubmit={handleSendOtp} className="flex flex-col gap-3">
              {mode === 'register' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="text-[11.5px] font-bold text-[#475569] block mb-1">
                      الاسم الكامل
                    </label>
                    <div className="relative">
                      <User className="h-4 w-4 text-[#94A3B8] absolute right-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="أحمد علي"
                        className="w-full h-10 rounded-xl border border-[#CBD5E1] pr-9 pl-3 text-[13px] focus:outline-none focus:border-[#159447]"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="text-[11.5px] font-bold text-[#475569] block mb-1">
                      المدينة
                    </label>
                    <select
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="w-full h-10 rounded-xl border border-[#CBD5E1] px-3 text-[13px] font-semibold bg-white focus:outline-none focus:border-[#159447]"
                    >
                      {cityOptions.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              <div>
                <label className="text-[11.5px] font-bold text-[#475569] block mb-1">
                  رقم الهاتف الليبي (ليبيانا أو المدار)
                </label>
                <div className="relative">
                  <Phone className="h-4 w-4 text-[#94A3B8] absolute right-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0912345678"
                    dir="ltr"
                    className="w-full h-11 rounded-xl border border-[#CBD5E1] pr-9 pl-3 text-[14px] font-bold text-left tabular-nums tracking-wider focus:outline-none focus:border-[#159447]"
                  />
                </div>
                <p className="text-[11px] text-[#64748B] mt-1">
                  يبدأ بـ 091 أو 092 أو 093 أو 094 (سيصلك رمز تحقق عبر رسالة Resala SMS)
                </p>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="h-11 rounded-full bg-gradient-to-b from-[#075D3A] to-[#003D26] hover:from-[#087A43] hover:to-[#004A2E] text-white text-[13.5px] font-extrabold flex items-center justify-center gap-2 shadow-sm disabled:opacity-60 transition-all"
              >
                <MessageSquare className="h-4 w-4 text-[#D6B66D]" />
                <span>{loading ? 'جاري إرسال رمز التحقق...' : 'إرسال رمز التحقق SMS'}</span>
              </button>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp} className="flex flex-col gap-3">
              <div className="rounded-xl bg-[#F0FDF4] border border-[#BBF7D0] px-3.5 py-2.5 text-[12px] text-[#166534]">
                تم إرسال رمز التحقق إلى{' '}
                <span className="font-extrabold tabular-nums" dir="ltr">
                  {phone}
                </span>
                {senderName ? ` (المرسل: ${senderName})` : ''}
              </div>

              {needsProfileInfo && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="text-[11px] font-bold text-[#475569] block mb-1">
                      الاسم الكامل
                    </label>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="أدخل اسمك لإكمال التسجيل"
                      className="w-full h-10 rounded-xl border border-[#CBD5E1] px-3 text-[12.5px] focus:outline-none focus:border-[#159447]"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-[#475569] block mb-1">
                      المدينة
                    </label>
                    <select
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="w-full h-10 rounded-xl border border-[#CBD5E1] px-2.5 text-[12.5px] bg-white"
                    >
                      {cityOptions.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              <div>
                <label className="text-[11.5px] font-bold text-[#475569] block mb-1">
                  أدخل رمز التحقق (6 أرقام)
                </label>
                <div className="relative">
                  <Lock className="h-4 w-4 text-[#94A3B8] absolute right-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    autoFocus
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="••••••"
                    dir="ltr"
                    className="w-full h-12 rounded-xl border-2 border-[#159447]/60 pr-9 pl-3 text-[20px] font-extrabold text-center tracking-[0.4em] tabular-nums focus:outline-none focus:border-[#159447]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading || otpCode.length < 4}
                className="h-11 rounded-full bg-gradient-to-b from-[#075D3A] to-[#003D26] hover:from-[#087A43] hover:to-[#004A2E] text-white text-[13.5px] font-extrabold flex items-center justify-center gap-2 disabled:opacity-60 transition-all"
              >
                <ShieldCheck className="h-4 w-4 text-[#D6B66D]" />
                <span>{loading ? 'جاري التحقق...' : 'تأكيد الدخول للمتجر'}</span>
              </button>

              <div className="flex items-center justify-between text-[12px] pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setStep('phone');
                    setOtpCode('');
                    setError(null);
                  }}
                  className="text-[#64748B] font-bold hover:text-[#17182D]"
                >
                  تغيير رقم الهاتف
                </button>
                <button
                  type="button"
                  disabled={cooldownSec > 0 || loading}
                  onClick={() => void handleSendOtp()}
                  className="text-[#159447] font-bold disabled:text-[#94A3B8]"
                >
                  {cooldownSec > 0 ? `إعادة الإرسال (${cooldownSec}ث)` : 'إعادة إرسال الرمز'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 2. Customer Store Wallet & MyPay Top-Up Modal
 * ============================================================================ */
export const ShopWalletModal: React.FC<{
  customer: ShopCustomerProfile;
  transactions: WalletTransaction[];
  gateways: ShopGatewayOption[];
  sessionToken: string | null;
  primaryColor?: string;
  deepColor?: string;
  goldColor?: string;
  onLogout: () => void;
  onClose: () => void;
}> = ({
  customer,
  transactions,
  gateways,
  sessionToken,
  primaryColor,
  deepColor,
  goldColor,
  onLogout,
  onClose,
}) => {
  const [amount, setAmount] = useState<string>('100');
  const [gateway, setGateway] = useState<MyPayGatewayAlias>(gateways[0]?.alias ?? 'moamalat');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleTopup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount < 5) {
      setError('أقل قيمة لشحن المحفظة هي 5 د.ل.');
      return;
    }

    setSubmitting(true);
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'X-Requested-With': 'AlamiraShop',
      };
      if (sessionToken) {
        headers.Authorization = `Bearer ${sessionToken}`;
      }

      const res = await fetch('/api/shop/wallet/topup', {
        method: 'POST',
        credentials: 'include',
        headers,
        body: JSON.stringify({ amount: numericAmount, gateway }),
      });

      const data = (await res.json()) as {
        ok?: boolean;
        paymentUrl?: string;
        message?: string;
      };
      if (!res.ok || !data.ok || !data.paymentUrl) {
        setError(data.message || 'تعذر بدء عملية الدفع عبر MyPay.');
        return;
      }

      window.location.assign(data.paymentUrl);
    } catch {
      setError('تعذر الاتصال بخدمة الدفع، حاول مرة أخرى.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#001D12]/60 backdrop-blur-xs p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[500px] max-h-[90dvh] overflow-y-auto rounded-t-[24px] sm:rounded-[24px] bg-white border border-[#E6ECE9] shadow-2xl pos-scroll"
      >
        <div
          style={
            primaryColor || deepColor
              ? {
                  background: `linear-gradient(to left, ${deepColor || '#002A1B'}, ${primaryColor || '#003D26'})`,
                }
              : undefined
          }
          className="bg-gradient-to-l from-[#002A1B] to-[#003D26] px-5 pt-4 pb-5 text-white"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-[12.5px] text-white/90 font-semibold">
                {customer.fullName} · {customer.city}
              </div>
              <div className="text-[11.5px] text-white/70 tabular-nums mt-0.5" dir="ltr">
                0{customer.phone.slice(3)}
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onLogout}
                className="h-8 px-2.5 rounded-xl bg-white/10 text-[11px] font-bold flex items-center gap-1 hover:bg-white/20 transition-colors"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>خروج</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="إغلاق"
                className="h-8 w-8 rounded-full bg-white/10 flex items-center justify-center hover:bg-white/20 transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="mt-4 rounded-2xl bg-white/10 border border-[#D6B66D]/30 p-4 flex items-center justify-between">
            <div>
              <div className="text-[11.5px] text-white/75 flex items-center gap-1.5">
                <Wallet
                  style={goldColor ? { color: goldColor } : undefined}
                  className="h-4 w-4 text-[#D6B66D]"
                />
                <span>رصيد محفظة المتجر</span>
              </div>
              <div className="mt-1 text-[26px] font-extrabold tabular-nums tracking-tight">
                {formatMoney(customer.walletBalance)}{' '}
                <span
                  style={goldColor ? { color: goldColor } : undefined}
                  className="text-[13px] font-semibold text-[#E4C57A]"
                >
                  د.ل
                </span>
              </div>
            </div>
            <div
              style={goldColor ? { color: goldColor, borderColor: goldColor } : undefined}
              className="h-10 w-10 rounded-xl bg-[#D6B66D]/20 border border-[#D6B66D]/40 flex items-center justify-center text-[#D6B66D]"
            >
              <ShieldCheck className="h-5 w-5" />
            </div>
          </div>
        </div>

        <div className="p-4 sm:p-5 flex flex-col gap-4">
          <form
            onSubmit={handleTopup}
            className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 flex flex-col gap-3"
          >
            <div className="flex items-center justify-between">
              <h4 className="text-[13.5px] font-extrabold text-[#17182D] flex items-center gap-1.5">
                <CreditCard className="h-4 w-4 text-[#159447]" />
                <span>شحن المحفظة إلكترونياً عبر MyPay</span>
              </h4>
            </div>

            {error && (
              <div className="rounded-xl bg-[#FFF5F5] border border-[#F7C6C6] px-3 py-2 text-[11.5px] font-bold text-[#D92D20]">
                {error}
              </div>
            )}

            <div className="grid grid-cols-4 gap-1.5">
              {['50', '100', '250', '500'].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setAmount(preset)}
                  className={`h-9 rounded-xl text-[12px] font-bold border transition-all tabular-nums ${
                    amount === preset
                      ? 'bg-[#003D26] border-[#003D26] text-white'
                      : 'bg-white border-[#CBD5E1] text-[#101820]'
                  }`}
                >
                  {preset} د.ل
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="text-[11px] font-bold text-[#475569] block mb-1">
                  المبلغ المطلوب (د.ل)
                </label>
                <input
                  type="number"
                  min={5}
                  step="1"
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  dir="ltr"
                  className="w-full h-10 rounded-xl border border-[#CBD5E1] bg-white px-3 text-[13.5px] font-bold tabular-nums text-left focus:outline-none focus:border-[#087A43]"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-[#475569] block mb-1">
                  وسيلة الدفع (ليبيا)
                </label>
                <select
                  value={gateway}
                  onChange={(e) => setGateway(e.target.value as MyPayGatewayAlias)}
                  className="w-full h-10 rounded-xl border border-[#CBD5E1] bg-white px-2.5 text-[12.5px] font-bold text-[#101820] focus:outline-none focus:border-[#087A43]"
                >
                  {gateways.map((g) => (
                    <option key={g.alias} value={g.alias}>
                      {g.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="h-10.5 rounded-full bg-gradient-to-b from-[#075D3A] to-[#003D26] hover:from-[#087A43] hover:to-[#004A2E] text-white text-[13px] font-extrabold flex items-center justify-center gap-2 disabled:opacity-60 transition-all"
            >
              <Plus className="h-4 w-4 text-[#D6B66D]" />
              <span>{submitting ? 'جاري التحويل لبوابة الدفع...' : 'شحن الآن عبر MyPay'}</span>
            </button>
          </form>

          <div>
            <h4 className="text-[13px] font-extrabold text-[#17182D] mb-2">
              سجل حركات المحفظة ({transactions.length})
            </h4>
            {transactions.length === 0 ? (
              <div className="rounded-xl border border-[#E2E8F0] p-4 text-center text-[12px] text-[#64748B]">
                لا توجد حركات شحن أو شراء بالمحفظة حتى الآن
              </div>
            ) : (
              <div className="flex flex-col gap-2 max-h-[240px] overflow-y-auto pos-scroll">
                {transactions.map((tx) => {
                  const isCredit = tx.amount >= 0;
                  return (
                    <div
                      key={tx.id}
                      className="rounded-xl border border-[#E2E8F0] p-2.5 flex items-center justify-between gap-2 text-[12px]"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={`h-8 w-8 rounded-lg flex items-center justify-center shrink-0 ${
                            isCredit
                              ? 'bg-[#E9F7EE] text-[#159447]'
                              : 'bg-[#FFF5F5] text-[#D92D20]'
                          }`}
                        >
                          {isCredit ? (
                            <ArrowDownLeft className="h-4 w-4" />
                          ) : (
                            <ArrowUpRight className="h-4 w-4" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="font-bold text-[#17182D] truncate">{tx.note}</div>
                          <div className="text-[10.5px] text-[#64748B] truncate">
                            {new Date(tx.createdAt).toLocaleString('ar-LY')}
                          </div>
                        </div>
                      </div>
                      <div className="text-left shrink-0">
                        <div
                          className={`font-extrabold tabular-nums ${
                            isCredit ? 'text-[#159447]' : 'text-[#D92D20]'
                          }`}
                        >
                          {isCredit ? '+' : ''}
                          {formatMoney(tx.amount)} د.ل
                        </div>
                        <div className="text-[10px] text-[#64748B] tabular-nums">
                          الرصيد: {formatMoney(tx.balanceAfter)}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 3. Contiguous Product Detail Quick View Modal (PDP)
 * ============================================================================ */
export const ShopProductModal: React.FC<{
  product: ShopProductDTO;
  isWished?: boolean;
  onToggleWishlist?: (productId: string) => void;
  onAddToCart: (product: ShopProductDTO, qty: number) => void;
  onClose: () => void;
}> = ({ product, isWished = false, onToggleWishlist, onAddToCart, onClose }) => {
  const [qty, setQty] = useState(1);
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const outOfStock = product.stock <= 0;
  const gallery =
    product.images && product.images.length > 0
      ? product.images
      : product.image
      ? [product.image]
      : [];
  const activeImg = gallery[activeImageIdx] ?? gallery[0] ?? '';
  const matchedTier =
    product.priceTiers && product.priceTiers.length > 0
      ? [...product.priceTiers]
          .sort((a, b) => b.minQty - a.minQty)
          .find((t) => qty >= t.minQty)
      : undefined;
  const activeUnitPrice = matchedTier ? matchedTier.price : product.price;
  const strikeUnitPrice =
    product.compareAtPrice && product.compareAtPrice > activeUnitPrice
      ? product.compareAtPrice
      : activeUnitPrice < product.price
      ? product.price
      : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#11131A]/60 backdrop-blur-xs p-0 sm:p-5"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[820px] max-h-[92dvh] overflow-y-auto rounded-t-[24px] sm:rounded-[24px] bg-white border border-[#E6E8EC] shadow-2xl pos-scroll"
      >
        <div className="grid grid-cols-1 md:grid-cols-12">
          {/* Right: Studio Gallery Stage */}
          <div className="md:col-span-6 bg-[#F4F5F7] p-4 sm:p-6 flex flex-col justify-between gap-3 border-b md:border-b-0 md:border-l border-[#E6E8EC]">
            <div className="relative aspect-[4/3] w-full flex items-center justify-center rounded-2xl bg-white/80 overflow-hidden p-4">
              <button
                type="button"
                onClick={onClose}
                aria-label="إغلاق"
                className="md:hidden absolute top-3 left-3 z-10 h-9 w-9 rounded-full bg-white shadow-sm flex items-center justify-center text-[#11131A]"
              >
                <X className="h-4 w-4" />
              </button>

              {gallery.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="الصورة السابقة"
                    onClick={() =>
                      setActiveImageIdx((idx) => (idx - 1 + gallery.length) % gallery.length)
                    }
                    className="absolute right-3 top-1/2 -translate-y-1/2 z-10 h-9 w-9 rounded-full bg-white/95 shadow-sm flex items-center justify-center text-[#11131A] hover:bg-white transition-colors"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="الصورة التالية"
                    onClick={() => setActiveImageIdx((idx) => (idx + 1) % gallery.length)}
                    className="absolute left-3 top-1/2 -translate-y-1/2 z-10 h-9 w-9 rounded-full bg-white/95 shadow-sm flex items-center justify-center text-[#11131A] hover:bg-white transition-colors"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                </>
              )}

              {activeImg ? (
                <img
                  src={activeImg}
                  alt={product.name}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-contain"
                />
              ) : (
                <ShoppingBag className="h-14 w-14 text-[#9CA3AF]" />
              )}
            </div>

              {gallery.length > 1 && (
                <div className="flex items-center gap-2 overflow-x-auto pos-scroll pb-0.5">
                  {gallery.map((url, idx) => (
                    <button
                      key={`${url}-${idx}`}
                      type="button"
                      onClick={() => setActiveImageIdx(idx)}
                      className={`h-14 w-14 rounded-xl border p-1 bg-white shrink-0 overflow-hidden transition-all ${
                        idx === activeImageIdx
                          ? 'border-[#003D26] ring-2 ring-[#087A43]/25'
                          : 'border-[#E6E8EC] opacity-70 hover:opacity-100'
                      }`}
                    >
                      <img
                        src={url}
                        alt={`${product.name} ${idx + 1}`}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-contain"
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Left: Contiguous Purchase Column */}
            <div className="md:col-span-6 p-5 sm:p-6 flex flex-col justify-between gap-4">
              <div className="flex flex-col gap-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="text-[12px] font-medium text-[#858B91] tabular-nums">
                    {product.category} <span aria-hidden="true">·</span> {product.sku}
                  </div>
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="إغلاق"
                    className="hidden md:flex h-8 w-8 rounded-full bg-[#F5F7F8] hover:bg-[#E5E7EB] items-center justify-center text-[#101820] shrink-0 transition-colors"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <h3 className="text-[20px] sm:text-[22px] font-extrabold text-[#101820] leading-snug">
                  {product.name}
                </h3>

                <div className="flex items-baseline justify-between border-y border-[#F0F1F4] py-3">
                  <div className="flex items-baseline gap-2">
                    <div className="text-[24px] font-extrabold text-[#087A43] tabular-nums">
                      {formatMoney(activeUnitPrice)}{' '}
                      <span className="text-[13px] font-semibold text-[#858B91]">د.ل</span>
                    </div>
                    {strikeUnitPrice && (
                      <span className="text-[12px] text-[#858B91] line-through tabular-nums">
                        {formatMoney(strikeUnitPrice)} د.ل
                      </span>
                    )}
                    {product.badgeText && (
                      <span className="text-[10.5px] font-extrabold px-2 py-0.5 rounded-full bg-[#003D26] text-[#E4C57A]">
                        {product.badgeText}
                      </span>
                    )}
                  </div>
                  <div className="text-[12px] font-semibold tabular-nums">
                    {outOfStock ? (
                      <span className="text-[#DC2626]">غير متوفر حالياً</span>
                    ) : (
                      <span className="text-[#003D26]">متاح ({product.stock} قطعة)</span>
                    )}
                  </div>
                </div>

              {product.description && (
                <div className="text-[13.5px] text-[#374151] leading-relaxed whitespace-pre-line">
                  {product.description}
                </div>
              )}

              <div className="text-[11.5px] text-[#6B7280] tabular-nums">
                رمز المنتج (باركود): {product.barcode || '—'}
              </div>

              {product.priceTiers && product.priceTiers.length > 0 && (
                <div className="rounded-xl bg-[#F8F9FB] border border-[#E6E8EC] p-3 text-[12px]">
                  <div className="font-bold text-[#11131A] mb-1.5">أسعار الجملة والكميات:</div>
                  <div className="flex flex-wrap gap-x-4 gap-y-1">
                    {product.priceTiers.map((tier, idx) => (
                      <span key={idx} className="text-[#0F7A43] font-bold tabular-nums">
                        {tier.minQty}+ قطع: {formatMoney(tier.price)} د.ل
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-col gap-2.5 pt-2 border-t border-[#F0F1F4]">
              <div className="flex items-center gap-2.5">
                <div className="flex items-center rounded-xl border border-[#D1D5DB] h-11 px-1 shrink-0">
                  <button
                    type="button"
                    disabled={outOfStock || qty <= 1}
                    onClick={() => setQty((q) => Math.max(1, q - 1))}
                    className="h-9 w-9 rounded-lg text-[16px] font-bold text-[#11131A] hover:bg-[#F3F4F6] disabled:opacity-40"
                  >
                    -
                  </button>
                  <span className="w-9 text-center text-[14px] font-extrabold tabular-nums">
                    {qty}
                  </span>
                  <button
                    type="button"
                    disabled={outOfStock || qty >= product.stock}
                    onClick={() => setQty((q) => Math.min(product.stock, q + 1))}
                    className="h-9 w-9 rounded-lg text-[16px] font-bold text-[#11131A] hover:bg-[#F3F4F6] disabled:opacity-40"
                  >
                    +
                  </button>
                </div>

                <button
                  type="button"
                  disabled={outOfStock}
                  onClick={() => {
                    onAddToCart(product, qty);
                    onClose();
                  }}
                  className="flex-1 h-11 rounded-full bg-gradient-to-b from-[#075D3A] to-[#003D26] hover:from-[#087A43] hover:to-[#004A2E] text-white text-[13.5px] font-extrabold flex items-center justify-center gap-2 disabled:opacity-50 transition-all shadow-sm"
                >
                  <ShoppingBag className="h-4 w-4" />
                  <span>{outOfStock ? 'نفذت الكمية' : 'أضف إلى السلة'}</span>
                </button>

                {onToggleWishlist && (
                  <button
                    type="button"
                    onClick={() => onToggleWishlist(product.id)}
                    aria-label="إضافة للمفضلة"
                    className={`h-11 w-11 rounded-xl border flex items-center justify-center shrink-0 transition-colors ${
                      isWished
                        ? 'border-[#FCA5A5] bg-[#FEF2F2] text-[#DC2626]'
                        : 'border-[#D1D5DB] bg-white text-[#4B5563] hover:text-[#11131A]'
                    }`}
                  >
                    <Heart className={`h-4.5 w-4.5 ${isWished ? 'fill-[#DC2626]' : ''}`} />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 4. Customer Orders Tracking Modal
 * ============================================================================ */
export const ShopOrdersModal: React.FC<{
  orders: ShopOrder[];
  sessionToken: string | null;
  onRefreshOrder: (order: ShopOrder) => void;
  onClose: () => void;
}> = ({ orders, sessionToken, onRefreshOrder, onClose }) => {
  const [checkingId, setCheckingId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const handleReconcileOrder = async (order: ShopOrder) => {
    if (!order.mypayCustom && !order.mypayToken) return;
    setCheckingId(order.id);
    setStatusMessage(null);
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'X-Requested-With': 'AlamiraShop',
      };
      if (sessionToken) headers.Authorization = `Bearer ${sessionToken}`;
      const res = await fetch('/api/shop/orders/reconcile', {
        method: 'POST',
        credentials: 'include',
        headers,
        body: JSON.stringify({ custom: order.mypayCustom, token: order.mypayToken }),
      });
      const data = (await res.json()) as { ok?: boolean; order?: ShopOrder; message?: string };
      if (data.ok && data.order) {
        onRefreshOrder(data.order);
        setStatusMessage(`تم تحديث حالة الطلب ${data.order.orderNumber}`);
      } else {
        setStatusMessage(data.message || 'لم يكتمل السداد بعد.');
      }
    } catch {
      setStatusMessage('تعذر التحقق من حالة الدفع.');
    } finally {
      setCheckingId(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#001D12]/60 backdrop-blur-xs p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[540px] max-h-[88dvh] overflow-y-auto rounded-t-[28px] sm:rounded-[28px] bg-white border border-[#E6ECE9] shadow-2xl p-5 pos-scroll"
      >
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#F1F5F9]">
          <h3 className="text-[16px] font-extrabold text-[#101820] flex items-center gap-2">
            <PackageCheck className="h-5 w-5 text-[#003D26]" />
            <span>طلباتي ومتابعة التوصيل ({orders.length})</span>
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="h-8 w-8 rounded-full bg-[#F1F5F9] flex items-center justify-center text-[#334155]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {statusMessage && (
          <div className="mt-3 rounded-xl bg-[#F0FDF4] border border-[#BBF7D0] px-3 py-2 text-[12px] font-bold text-[#159447]">
            {statusMessage}
          </div>
        )}

        <div className="mt-3 flex flex-col gap-3">
          {orders.length === 0 ? (
            <div className="rounded-2xl border border-[#E2E8F0] p-8 text-center text-[13px] text-[#64748B]">
              لم تقم بأي طلبات بعد من المتجر الإلكتروني.
            </div>
          ) : (
            orders.map((ord) => {
              const badge = ORDER_STATUS_META[ord.fulfillmentStatus];
              return (
                <div
                  key={ord.id}
                  className="rounded-2xl border border-[#E2E8F0] p-3.5 flex flex-col gap-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-[14px] font-extrabold text-[#17182D] tabular-nums">
                          {ord.orderNumber}
                        </span>
                        <span
                          className={`text-[11px] font-bold px-2 py-0.5 rounded-lg border ${badge.cls}`}
                        >
                          {badge.label}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#64748B] mt-0.5">
                        {new Date(ord.createdAt).toLocaleString('ar-LY')}
                      </div>
                    </div>
                    <div className="text-left">
                      <div className="text-[14.5px] font-extrabold text-[#159447] tabular-nums">
                        {formatMoney(ord.grandTotal)} د.ل
                      </div>
                      <div className="text-[11px] font-semibold text-[#64748B]">
                        {ord.paymentStatus === 'paid' ? (
                          <span className="text-[#159447] flex items-center justify-end gap-1">
                            <CheckCircle2 className="h-3 w-3" /> مدفوع
                          </span>
                        ) : ord.paymentStatus === 'awaiting_payment' ? (
                          'بانتظار إتمام الدفع'
                        ) : ord.paymentStatus === 'refunded' ? (
                          'مسترد للمحفظة'
                        ) : (
                          'عند الاستلام'
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="text-[11.5px] text-[#475569] flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-[#159447] shrink-0" />
                    <span className="truncate">
                      {ord.city} — {ord.shippingAddress}
                    </span>
                  </div>

                  <div className="border-t border-[#F1F5F9] pt-2 text-[12px] flex flex-col gap-1">
                    {ord.items.map((item, idx) => (
                      <div key={idx} className="flex items-center justify-between gap-2">
                        <span className="truncate text-[#334155]">
                          {item.name} × {item.quantity}
                        </span>
                        <span className="font-bold text-[#17182D] tabular-nums shrink-0">
                          {formatMoney(item.lineTotal)} د.ل
                        </span>
                      </div>
                    ))}
                    {typeof ord.deliveryFee === 'number' && ord.deliveryFee > 0 && (
                      <div className="flex items-center justify-between gap-2 text-[#64748B] pt-1 border-t border-dashed border-[#E2E8F0]">
                        <span>رسوم التوصيل</span>
                        <span className="font-bold tabular-nums">{formatMoney(ord.deliveryFee)} د.ل</span>
                      </div>
                    )}
                  </div>

                  {ord.paymentStatus === 'awaiting_payment' && (
                    <button
                      type="button"
                      disabled={checkingId === ord.id}
                      onClick={() => void handleReconcileOrder(ord)}
                      className="h-9 rounded-xl bg-[#EDF5F1] hover:bg-[#DCEBE3] text-[#003D26] border border-[#C5DED1] text-[12px] font-bold flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <RefreshCw
                        className={`h-3.5 w-3.5 ${checkingId === ord.id ? 'animate-spin' : ''}`}
                      />
                      <span>التحقق من حالة الدفع عبر MyPay</span>
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
