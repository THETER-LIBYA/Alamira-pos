import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowLeftRight,
  BadgePercent,
  Bell,
  BellRing,
  Bluetooth,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  DollarSign,
  ExternalLink,
  FileText,
  Info,
  KeyRound,
  Layers,
  LogOut,
  Phone,
  Plus,
  Printer,
  RotateCcw,
  ScanBarcode,
  Search,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Trash2,
  Usb,
  User,
  UserPlus,
  Volume2,
  VolumeX,
  Wallet,
  X,
} from 'lucide-react';
import { BarcodeSvg, InvoiceQrImage } from './BarcodeGraphic';
import { CameraBarcodeModal } from './CameraBarcodeModal';
import type { ScanLogEntry } from '../hooks/useHardwareBridge';
import { calculateInvoiceTotals, formatMoney } from '../hooks/usePosStore';
import {
  AppSection,
  CashierSettings,
  Customer,
  DiscountType,
  Invoice,
  InvoiceItem,
  InvoicePrintLayout,
  NotificationItem,
  NotificationPriority,
  NotificationType,
  PaymentMethod,
  Product,
  SmartAlert,
  ThermalPaperWidth,
} from '../types/pos';
import type {
  ConnectedPrinterTransport,
  HardwareCapabilities,
} from '../utils/hardwareBridge';
import {
  getBrowserNotificationPermission,
  requestBrowserNotificationPermission,
} from '../utils/pwaNotifications';

const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  cash: 'نقدي',
  bank: 'مصرفي',
  card: 'بطاقة',
  credit: 'آجل',
};

interface SheetProps {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}

const ModalSheet: React.FC<SheetProps> = ({ title, onClose, children }) => (
  <motion.div
    initial={{ opacity: 0 }}
    animate={{ opacity: 1 }}
    exit={{ opacity: 0 }}
    transition={{ duration: 0.16 }}
    className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#17182D]/48 backdrop-blur-[3px] pt-2 px-0 sm:px-4"
    onClick={onClose}
  >
    <motion.div
      initial={{ opacity: 0, y: 24, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      onClick={(e) => e.stopPropagation()}
      className="w-full max-w-[460px] sm:max-w-[480px] max-h-[calc(100dvh-10px)] min-w-0 rounded-t-[26px] sm:rounded-[26px] bg-white border border-[#E1E4FC] shadow-[0_20px_54px_rgba(23,27,70,0.24)] flex flex-col overflow-hidden"
    >
      <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-[#D5D8F0] sm:hidden shrink-0" />
      <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-[#ECEEFF] shrink-0 min-w-0">
        <h3 className="text-[15.5px] font-bold text-[#17182D] min-w-0 truncate">{title}</h3>
        <button
          type="button"
          onClick={onClose}
          aria-label="إغلاق"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F1F2FF] text-[#211C50] hover:bg-[#E1E4FC] active:scale-95 transition-all"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="overflow-y-auto overflow-x-hidden min-w-0 p-4 pb-[max(env(safe-area-inset-bottom),16px)] sm:pb-4 pos-scroll overscroll-y-contain">
        {children}
      </div>
    </motion.div>
  </motion.div>
);

/* 1. Customer Picker & Add Modal */
export const CustomerModal: React.FC<{
  customers: Customer[];
  selectedCustomerId: string | null;
  onSelect: (c: Customer | null) => void;
  onAddCustomer: (name: string, phone: string, city?: string) => Customer;
  onClose: () => void;
}> = ({ customers, selectedCustomerId, onSelect, onAddCustomer, onClose }) => {
  const [query, setQuery] = useState('');
  const [onlyDebtors, setOnlyDebtors] = useState(false);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return customers.filter((c) => {
      if (onlyDebtors && c.balance <= 0) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        (c.city ?? '').toLowerCase().includes(q)
      );
    });
  }, [customers, query, onlyDebtors]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim()) return;
    const created = onAddCustomer(name, phone, city);
    onSelect(created);
    onClose();
  };

  return (
    <ModalSheet title="اختيار أو إضافة عميل" onClose={onClose}>
      {creating ? (
        <form onSubmit={handleCreate} className="flex flex-col gap-3">
          <div>
            <label className="block text-[12px] font-semibold text-[#565A85] mb-1">
              اسم العميل
            </label>
            <input
              type="text"
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="مثال: محمد علي التاجوري"
              className="w-full h-11 rounded-2xl border border-[#E1E4FC] bg-[#F8F9FF] px-3 text-[13.5px] outline-none focus:border-[#633BFA]"
            />
          </div>
          <div>
            <label className="block text-[12px] font-semibold text-[#565A85] mb-1">
              رقم الهاتف
            </label>
            <input
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="0912345678"
              className="w-full h-11 rounded-2xl border border-[#E1E4FC] bg-[#F8F9FF] px-3 text-[13.5px] tabular-nums outline-none focus:border-[#633BFA]"
            />
          </div>
          <div>
            <label className="block text-[12px] font-semibold text-[#565A85] mb-1">
              المدينة (اختياري)
            </label>
            <input
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="طرابلس"
              className="w-full h-11 rounded-2xl border border-[#E1E4FC] bg-[#F8F9FF] px-3 text-[13.5px] outline-none focus:border-[#633BFA]"
            />
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 pt-2">
            <button
              type="submit"
              className="flex-1 min-w-[140px] h-11 rounded-2xl pos-gradient-primary text-white text-[13.5px] font-bold"
            >
              حفظ واختيار العميل
            </button>
            <button
              type="button"
              onClick={() => setCreating(false)}
              className="h-11 px-4 rounded-2xl bg-[#F1F2FF] text-[#211C50] text-[13px] font-semibold shrink-0"
            >
              رجوع
            </button>
          </div>
        </form>
      ) : (
        <div className="flex flex-col gap-3 min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <div className="flex-1 min-w-0 flex items-center gap-2 h-11 rounded-2xl border border-[#E1E4FC] bg-[#F8F9FF] px-3">
              <Search className="h-4 w-4 text-[#8589B5] shrink-0" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="ابحث بالاسم أو الهاتف أو المدينة..."
                className="w-full min-w-0 bg-transparent text-[13px] outline-none"
              />
            </div>
            <button
              type="button"
              onClick={() => setCreating(true)}
              className="h-11 px-3.5 rounded-2xl pos-gradient-primary text-white text-[12.5px] font-bold flex items-center gap-1.5 shrink-0"
            >
              <UserPlus className="h-4 w-4" />
              <span>جديد</span>
            </button>
          </div>

          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setOnlyDebtors((v) => !v)}
              className={`rounded-xl px-3 py-1.5 text-[11.5px] font-bold ${
                onlyDebtors
                  ? 'bg-[#FFF5E8] text-[#D97706] border border-[#F59A27]/40'
                  : 'bg-[#F8F9FF] text-[#565A85] border border-[#E1E4FC]'
              }`}
            >
              عملاء برصيد آجل فقط
            </button>
            {selectedCustomerId && (
              <button
                type="button"
                onClick={() => {
                  onSelect(null);
                  onClose();
                }}
                className="rounded-xl border border-dashed border-[#CBD0F7] px-3 py-1.5 text-[11.5px] font-semibold text-[#565A85] hover:bg-[#F8F9FF]"
              >
                إلغاء التحديد (نقدي عام)
              </button>
            )}
          </div>

          <div className="flex flex-col gap-2">
            {filtered.map((c) => {
              const active = c.id === selectedCustomerId;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    onSelect(c);
                    onClose();
                  }}
                  className={`flex items-center justify-between gap-3 rounded-2xl p-3 border text-right transition-colors ${
                    active
                      ? 'border-[#633BFA] bg-[#F5F3FF]'
                      : 'border-[#ECEEFF] bg-white hover:bg-[#F9FAFF]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#ECEEFF] text-[#633BFA]">
                      <User className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[13.5px] font-bold text-[#17182D] truncate">
                        {c.name}
                      </div>
                      <div className="text-[11px] text-[#8589B5] flex items-center gap-1.5 tabular-nums flex-wrap">
                        <Phone className="h-3 w-3" />
                        <span>{c.phone}</span>
                        {c.city && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{c.city}</span>
                          </>
                        )}
                        <span>·</span>
                        <span>مشتريات {formatMoney(c.totalPurchases)}</span>
                      </div>
                    </div>
                  </div>
                  <div className="text-left shrink-0">
                    {c.balance > 0 && (
                      <div className="text-[11px] font-bold text-[#F59A27] tabular-nums">
                        آجل: {formatMoney(c.balance)} د.ل
                      </div>
                    )}
                    {active && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#633BFA]">
                        <Check className="h-3.5 w-3.5" /> محدد
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </ModalSheet>
  );
};

/* 2. Barcode Scanner Modal (with Live Instant Preview & External Hardware Status) */
export const BarcodeModal: React.FC<{
  products: Product[];
  externalScannerName?: string | null;
  onScanCode: (code: string) => boolean;
  onStageProduct?: (product: Product) => void;
  onOpenHardware?: () => void;
  onClose: () => void;
}> = ({ products, externalScannerName, onScanCode, onStageProduct, onOpenHardware, onClose }) => {
  const [code, setCode] = useState('');
  const [cameraOpen, setCameraOpen] = useState(false);
  const inputRef = React.useRef<HTMLInputElement | null>(null);

  React.useEffect(() => {
    if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
      inputRef.current?.focus();
    }
  }, []);

  const liveMatch = useMemo(() => {
    const q = code.trim().toLowerCase();
    if (!q) return null;
    return (
      products.find(
        (p) =>
          p.barcode.toLowerCase() === q ||
          p.sku.toLowerCase() === q ||
          (p.extraBarcodes ?? []).some((b) => b.toLowerCase() === q)
      ) ?? null
    );
  }, [code, products]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;
    if (onScanCode(code)) {
      onClose();
    }
  };

  return (
    <ModalSheet title="ماسح الباركود السريع" onClose={onClose}>
      <div className="flex flex-col gap-3.5">
        <div className="rounded-2xl bg-[#1D1B4B] p-4 text-white flex flex-col items-center text-center gap-2.5">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10">
            <ScanBarcode className="h-7 w-7 text-[#A5B4FC]" />
          </div>
          <p className="text-[12.5px] text-[#D7D9FA]">
            امسح بكاميرا الهاتف مباشرة أو عبر قارئ الباركود الخارجي (HID / Bluetooth / USB)
          </p>
          <button
            type="button"
            onClick={() => setCameraOpen(true)}
            className="w-full h-11 rounded-2xl pos-gradient-primary pos-purple-shadow text-white text-[13px] font-bold flex items-center justify-center gap-2 active:scale-[0.98] transition-all"
          >
            <Camera className="h-4.5 w-4.5" />
            <span>فتح الكاميرا وتصوير الباركود</span>
          </button>
          <div className="flex flex-wrap items-center justify-center gap-1.5 pt-0.5">
            <span className="rounded-xl bg-[#159447]/30 border border-[#4ADE80]/40 px-2.5 py-0.5 text-[10.5px] font-bold text-[#9AF5BD]">
              HID جاهز دائماً
            </span>
            {externalScannerName && (
              <span className="rounded-xl bg-[#3155F5]/40 border border-[#93C5FD]/40 px-2.5 py-0.5 text-[10.5px] font-bold text-[#DBEAFE]">
                متصل: {externalScannerName}
              </span>
            )}
            {onOpenHardware && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenHardware();
                }}
                className="rounded-xl bg-white/15 hover:bg-white/25 px-2.5 py-0.5 text-[10.5px] font-bold text-white flex items-center gap-1"
              >
                <Bluetooth className="h-3 w-3" />
                <span>ربط الماسح والطابعة</span>
              </button>
            )}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="flex items-center gap-2 min-w-0">
          <input
            ref={inputRef}
            type="text"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="أدخل الباركود أو رمز SKU..."
            className="flex-1 min-w-0 h-11 rounded-2xl border border-[#E1E4FC] bg-[#F8F9FF] px-3 text-[13.5px] tabular-nums outline-none focus:border-[#633BFA]"
          />
          <button
            type="button"
            onClick={() => setCameraOpen(true)}
            aria-label="تصوير باركود بالكاميرا"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#EEF0FF] text-[#633BFA] hover:bg-[#E2E6FF] active:scale-95 transition-all"
          >
            <Camera className="h-5 w-5" />
          </button>
          <button
            type="submit"
            className="h-11 px-4 rounded-2xl pos-gradient-primary text-white text-[13px] font-bold shrink-0"
          >
            إضافة
          </button>
        </form>

        {liveMatch && (
          <div className="rounded-2xl border border-[#159447]/35 bg-[#E9F7EE] p-3 flex items-center justify-between gap-2 min-w-0">
            <div className="min-w-0 flex-1">
              <div className="text-[13px] font-extrabold text-[#17182D] truncate">{liveMatch.name}</div>
              <div className="text-[11px] text-[#159447] font-semibold tabular-nums truncate">
                متاح: {liveMatch.stock} · السعر: {formatMoney(liveMatch.price)} د.ل
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {onStageProduct && (
                <button
                  type="button"
                  onClick={() => {
                    onStageProduct(liveMatch);
                    onClose();
                  }}
                  className="rounded-xl bg-white border border-[#159447]/35 px-2.5 py-1.5 text-[11.5px] font-bold text-[#159447]"
                >
                  تجهيز
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  onScanCode(code);
                  onClose();
                }}
                className="rounded-xl bg-[#159447] px-3 py-1.5 text-[12px] font-bold text-white"
              >
                إدراج الآن
              </button>
            </div>
          </div>
        )}

        <div className="min-w-0">
          <div className="text-[12px] font-bold text-[#565A85] mb-2">
            مسح سريع للأصناف الشائعة:
          </div>
          <div className="grid grid-cols-1 gap-1.5">
            {products.filter((p) => !p.hidden).slice(0, 6).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  onScanCode(p.barcode || p.sku);
                  onClose();
                }}
                className="flex items-center justify-between gap-2 min-w-0 rounded-xl border border-[#ECEEFF] px-3 py-2 text-right hover:bg-[#F4F5FF] transition-colors"
              >
                <div className="min-w-0 flex-1">
                  <div className="text-[12.5px] font-bold text-[#17182D] truncate">{p.name}</div>
                  <div className="text-[10.5px] text-[#8589B5] tabular-nums truncate">
                    المخزون: {p.stock} · {formatMoney(p.price)} د.ل
                  </div>
                </div>
                <span className="text-[11.5px] font-medium text-[#633BFA] tabular-nums shrink-0">
                  {p.barcode || p.sku}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {cameraOpen && (
        <CameraBarcodeModal
          title="تصوير باركود المنتج للبيع"
          onDetected={(scanned) => {
            setCode(scanned);
            const cleaned = scanned.trim().toLowerCase();
            const matched = products.find(
              (p) =>
                !p.hidden &&
                (p.barcode.toLowerCase() === cleaned ||
                  p.sku.toLowerCase() === cleaned ||
                  (p.extraBarcodes ?? []).some((eb) => eb.toLowerCase() === cleaned))
            );
            if (matched && onStageProduct) {
              onStageProduct(matched);
              setCameraOpen(false);
              onClose();
              return;
            }
            if (onScanCode(scanned)) {
              setCameraOpen(false);
              onClose();
            }
          }}
          onClose={() => setCameraOpen(false)}
        />
      )}
    </ModalSheet>
  );
};

/* 3. Invoice Details & Saved Drafts Modal */
export const InvoiceDetailsModal: React.FC<{
  activeInvoice: Invoice;
  savedDrafts: Invoice[];
  completedInvoices: Invoice[];
  taxEnabled: boolean;
  onLoadDraft: (id: string) => void;
  onDeleteDraft: (id: string) => void;
  onNewInvoice: () => void;
  onViewReceipt: (inv: Invoice) => void;
  onClose: () => void;
}> = ({
  activeInvoice,
  savedDrafts,
  completedInvoices,
  taxEnabled,
  onLoadDraft,
  onDeleteDraft,
  onNewInvoice,
  onViewReceipt,
  onClose,
}) => {
  const [search, setSearch] = useState('');
  const activeTotals = calculateInvoiceTotals(activeInvoice, taxEnabled);

  const filteredCompleted = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return completedInvoices.slice(0, 8);
    return completedInvoices.filter(
      (i) =>
        i.number.toLowerCase().includes(q) ||
        (i.customerName ?? 'عميل نقدي').toLowerCase().includes(q)
    );
  }, [completedInvoices, search]);

  return (
    <ModalSheet title={`إدارة الفواتير (${activeInvoice.number})`} onClose={onClose}>
      <div className="flex flex-col gap-3.5 min-w-0">
        {/* Current Active Invoice Snapshot */}
        <div className="rounded-2xl bg-[#F5F3FF] border border-[#DCD4FF] p-3 flex items-center justify-between gap-2 min-w-0">
          <div className="min-w-0 flex-1">
            <div className="text-[12px] font-bold text-[#633BFA] tabular-nums truncate">
              الفاتورة المفتوحة: {activeInvoice.number}
            </div>
            <div className="text-[11px] text-[#565A85] tabular-nums truncate">
              {activeInvoice.items.length} أصناف · الإجمالي {formatMoney(activeTotals.grandTotal)} د.ل
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              onNewInvoice();
              onClose();
            }}
            className="h-9 px-3 rounded-xl pos-gradient-primary text-white text-[12px] font-bold flex items-center gap-1 shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>جديدة</span>
          </button>
        </div>

        <div>
          <h4 className="text-[12.5px] font-bold text-[#565A85] mb-2">
            المسودات المحفوظة ({savedDrafts.length})
          </h4>
          {savedDrafts.length === 0 ? (
            <p className="text-[12px] text-[#8589B5] bg-[#F8F9FF] rounded-2xl p-3 text-center">
              لا توجد فواتير محفوظة كمسودة حالياً
            </p>
          ) : (
            <div className="flex flex-col gap-2">
              {savedDrafts.map((d) => {
                const t = calculateInvoiceTotals(d, taxEnabled);
                return (
                  <div
                    key={d.id}
                    className="flex items-center justify-between gap-2 rounded-2xl border border-[#E1E4FC] p-2.5 hover:bg-[#F5F6FF] min-w-0"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onLoadDraft(d.id);
                        onClose();
                      }}
                      className="flex-1 text-right min-w-0"
                    >
                      <div className="text-[13px] font-bold text-[#17182D] tabular-nums truncate">
                        {d.number} · {d.customerName ?? 'عميل نقدي'}
                      </div>
                      <div className="text-[11px] text-[#8589B5] truncate">
                        {d.date} · {d.items.length} أصناف · {formatMoney(t.grandTotal)} د.ل
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteDraft(d.id)}
                      aria-label={`حذف المسودة ${d.number}`}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#FFF5F5] text-[#ED4545] hover:bg-[#FEECEC]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="min-w-0">
          <div className="flex items-center justify-between gap-2 mb-2">
            <h4 className="text-[12.5px] font-bold text-[#565A85]">
              الفواتير المعتمدة ({completedInvoices.length})
            </h4>
          </div>
          <div className="mb-2 flex items-center gap-2 h-9 rounded-xl border border-[#E1E4FC] bg-[#F8F9FF] px-3 min-w-0">
            <Search className="h-3.5 w-3.5 text-[#8589B5] shrink-0" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="بحث برقم الفاتورة أو العميل..."
              className="w-full min-w-0 bg-transparent text-[12px] outline-none"
            />
          </div>
          <div className="flex flex-col gap-2">
            {filteredCompleted.map((inv) => {
              const t = calculateInvoiceTotals(inv, taxEnabled);
              return (
                <button
                  key={inv.id}
                  type="button"
                  onClick={() => onViewReceipt(inv)}
                  className="flex items-center justify-between gap-2 min-w-0 rounded-2xl border border-[#ECEEFF] p-3 text-right hover:bg-[#F8F9FF]"
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EEF0FF] text-[#633BFA]">
                      <FileText className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-[13px] font-bold text-[#17182D] tabular-nums truncate">
                        {inv.number}{' '}
                        {inv.status === 'returned' && (
                          <span className="text-[#ED4545] text-[11px]">(مرتجع)</span>
                        )}
                      </div>
                      <div className="text-[11px] text-[#8589B5] truncate">
                        {inv.customerName ?? 'عميل نقدي'} · {inv.time}
                      </div>
                    </div>
                  </div>
                  <span className="text-[13px] font-bold text-[#159447] tabular-nums shrink-0">
                    {formatMoney(t.grandTotal)} د.ل
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </ModalSheet>
  );
};

/* 4. Discount Modal (with Live Subtotal -> Discount -> Tax -> Grand Total Preview) */
export const DiscountModal: React.FC<{
  discountType: DiscountType;
  discountValue: number;
  subtotal: number;
  taxEnabled?: boolean;
  taxRate?: number;
  onApply: (type: DiscountType, value: number) => void;
  onClose: () => void;
}> = ({
  discountType,
  discountValue,
  subtotal,
  taxEnabled = true,
  taxRate = 0.15,
  onApply,
  onClose,
}) => {
  const [type, setType] = useState<DiscountType>(discountType);
  const [val, setVal] = useState<string>(discountValue > 0 ? String(discountValue) : '');

  const numVal = Math.max(0, parseFloat(val) || 0);
  const effectiveDiscount =
    type === 'percent'
      ? Math.min(subtotal, (subtotal * Math.min(100, numVal)) / 100)
      : Math.min(subtotal, numVal);
  const afterDiscount = Math.max(0, subtotal - effectiveDiscount);
  const estTax = taxEnabled ? afterDiscount * taxRate : 0;
  const estGrand = afterDiscount + estTax;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const clamped = type === 'percent' ? Math.min(100, numVal) : Math.min(subtotal, numVal);
    onApply(type, clamped);
    onClose();
  };

  return (
    <ModalSheet title="خصم الفاتورة" onClose={onClose}>
      <form onSubmit={handleSave} className="flex flex-col gap-3.5">
        <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-[#F1F2FF]">
          <button
            type="button"
            onClick={() => setType('fixed')}
            className={`h-10 rounded-xl text-[13px] font-bold transition-colors ${
              type === 'fixed' ? 'bg-white text-[#633BFA] shadow-xs' : 'text-[#565A85]'
            }`}
          >
            مبلغ ثابت (د.ل)
          </button>
          <button
            type="button"
            onClick={() => setType('percent')}
            className={`h-10 rounded-xl text-[13px] font-bold transition-colors ${
              type === 'percent' ? 'bg-white text-[#633BFA] shadow-xs' : 'text-[#565A85]'
            }`}
          >
            نسبة مئوية (%)
          </button>
        </div>

        <div>
          <label className="block text-[12px] font-semibold text-[#565A85] mb-1">
            قيمة الخصم (المجموع الفرعي: {formatMoney(subtotal)} د.ل)
          </label>
          <input
            type="number"
            step="0.01"
            min="0"
            max={type === 'percent' ? 100 : subtotal}
            value={val}
            onChange={(e) => setVal(e.target.value)}
            placeholder={type === 'percent' ? 'مثال: 10' : 'مثال: 15.00'}
            className="w-full h-11 rounded-2xl border border-[#E1E4FC] bg-[#F8F9FF] px-3 text-[15px] font-bold tabular-nums outline-none focus:border-[#633BFA]"
          />
        </div>

        <div className="flex items-center gap-2">
          {(type === 'percent' ? [5, 10, 15, 25] : [5, 10, 20, 50]).map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => setVal(String(preset))}
              className="flex-1 h-9 rounded-xl border border-[#E1E4FC] bg-[#F8F9FF] text-[12px] font-bold text-[#3155F5] tabular-nums"
            >
              {preset}
              {type === 'percent' ? '%' : ' د.ل'}
            </button>
          ))}
        </div>

        <div className="rounded-2xl bg-[#F8F9FF] border border-[#E1E4FC] p-3 text-[12px] space-y-1">
          <div className="flex justify-between">
            <span className="text-[#8589B5]">قيمة الخصم المحتسبة</span>
            <span className="font-bold text-[#159447] tabular-nums">
              -{formatMoney(effectiveDiscount)} د.ل
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#8589B5]">الإجمالي التقديري (بعد الضريبة)</span>
            <span className="font-extrabold text-[#211C50] tabular-nums">
              {formatMoney(estGrand)} د.ل
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 pt-1">
          <button
            type="submit"
            className="flex-1 h-11 rounded-2xl pos-gradient-primary text-white text-[13.5px] font-bold"
          >
            تطبيق الخصم
          </button>
          <button
            type="button"
            onClick={() => {
              onApply('fixed', 0);
              onClose();
            }}
            className="h-11 px-4 rounded-2xl bg-[#FEECEC] text-[#ED4545] text-[13px] font-bold"
          >
            إزالة
          </button>
        </div>
      </form>
    </ModalSheet>
  );
};

/* 5. Price Edit Modal (with Cost, MinPrice, Wholesale & Live Margin Preview) */
export const PriceEditModal: React.FC<{
  target: { type: 'product'; product: Product } | { type: 'row'; row: InvoiceItem };
  products?: Product[];
  onUpdateProductPrice: (productId: string, price: number) => void;
  onUpdateRowPrice: (rowId: string, price: number) => void;
  onClose: () => void;
}> = ({ target, products = [], onUpdateProductPrice, onUpdateRowPrice, onClose }) => {
  const initialPrice = target.type === 'product' ? target.product.price : target.row.unitPrice;
  const itemName = target.type === 'product' ? target.product.name : target.row.name;
  const linkedProduct =
    target.type === 'product'
      ? target.product
      : products.find((p) => p.id === target.row.productId);

  const [priceStr, setPriceStr] = useState(String(initialPrice));
  const numPrice = parseFloat(priceStr) || 0;
  const cost = linkedProduct?.costPrice ?? (target.type === 'row' ? target.row.costPrice ?? 0 : 0);
  const minAllowed = linkedProduct?.minPrice ?? 0;
  const wholesale = linkedProduct?.wholesalePrice ?? 0;
  const belowMin = minAllowed > 0 && numPrice < minAllowed;
  const estProfit = numPrice - cost;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const num = parseFloat(priceStr);
    if (Number.isNaN(num) || num < 0) return;
    if (target.type === 'product') {
      onUpdateProductPrice(target.product.id, num);
    } else {
      onUpdateRowPrice(target.row.id, num);
    }
    onClose();
  };

  return (
    <ModalSheet title={`تعديل السعر: ${itemName}`} onClose={onClose}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        <div className="grid grid-cols-3 gap-2 text-center text-[11px]">
          <div className="rounded-xl bg-[#F8F9FF] border border-[#ECEEFF] p-2">
            <div className="text-[#8589B5]">التكلفة</div>
            <div className="font-extrabold text-[#17182D] tabular-nums">{formatMoney(cost)}</div>
          </div>
          <div className="rounded-xl bg-[#F8F9FF] border border-[#ECEEFF] p-2">
            <div className="text-[#8589B5]">أقل سعر</div>
            <div className="font-extrabold text-[#F59A27] tabular-nums">
              {minAllowed > 0 ? formatMoney(minAllowed) : '-'}
            </div>
          </div>
          <div className="rounded-xl bg-[#F8F9FF] border border-[#ECEEFF] p-2">
            <div className="text-[#8589B5]">الجملة</div>
            <div className="font-extrabold text-[#3155F5] tabular-nums">
              {wholesale > 0 ? formatMoney(wholesale) : '-'}
            </div>
          </div>
        </div>

        {target.type === 'product' && (
          <div className="rounded-xl bg-[#F4F5FF] border border-[#E2E5F8] px-3 py-2 text-[11px] font-medium text-[#565A85]">
            يُطبَّق هذا السعر على الفاتورة الحالية فقط دون تغيير سعر الصنف الأساسي في المخزون.
          </div>
        )}

        <div>
          <label className="block text-[12px] font-semibold text-[#565A85] mb-1">
            السعر الجديد (د.ل)
          </label>
          <input
            type="number"
            step="0.01"
            min="0"
            autoFocus
            value={priceStr}
            onChange={(e) => setPriceStr(e.target.value)}
            className="w-full h-11 rounded-2xl border border-[#E1E4FC] bg-[#F8F9FF] px-3 text-[16px] font-bold tabular-nums outline-none focus:border-[#633BFA]"
          />
        </div>

        {wholesale > 0 && (
          <button
            type="button"
            onClick={() => setPriceStr(String(wholesale))}
            className="h-9 rounded-xl bg-[#EEF0FF] text-[#3155F5] text-[12px] font-bold"
          >
            تطبيق سعر الجملة ({formatMoney(wholesale)} د.ل)
          </button>
        )}

        <div
          className={`rounded-2xl p-2.5 flex items-center justify-between text-[12px] ${
            belowMin ? 'bg-[#FEECEC] text-[#ED4545]' : 'bg-[#E9F7EE] text-[#159447]'
          }`}
        >
          <span className="font-semibold">
            {belowMin ? `تنبيه: السعر أقل من الحد الأدنى (${formatMoney(minAllowed)} د.ل)` : 'ربح القطعة المتوقع'}
          </span>
          {!belowMin && (
            <span className="font-extrabold tabular-nums">{formatMoney(estProfit)} د.ل</span>
          )}
        </div>

        <button
          type="submit"
          className="h-11 rounded-2xl pos-gradient-primary text-white text-[13.5px] font-bold"
        >
          حفظ السعر
        </button>
      </form>
    </ModalSheet>
  );
};

/* 6. Payment Amount / Partial Payment / Cash Change Calculator Modal */
export const PaymentModal: React.FC<{
  grandTotal: number;
  paidAmount: number;
  paymentMethod: PaymentMethod;
  hasCustomer?: boolean;
  onSetPaidAmount: (amount: number) => void;
  onResetFull: () => void;
  onClose: () => void;
}> = ({
  grandTotal,
  paidAmount,
  paymentMethod,
  hasCustomer = true,
  onSetPaidAmount,
  onResetFull,
  onClose,
}) => {
  const [amountStr, setAmountStr] = useState(formatMoney(paidAmount));
  const [tenderedStr, setTenderedStr] = useState(formatMoney(paidAmount));

  const parsed = Math.max(0, Math.min(grandTotal, parseFloat(amountStr) || 0));
  const remaining = Math.max(0, grandTotal - parsed);
  const tendered = Math.max(0, parseFloat(tenderedStr) || 0);
  const changeBack = Math.max(0, tendered - parsed);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSetPaidAmount(parsed);
    onClose();
  };

  return (
    <ModalSheet title={`تحصيل الدفع (${PAYMENT_LABELS[paymentMethod]})`} onClose={onClose}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        <div className="rounded-2xl bg-[#F8F9FF] border border-[#E1E4FC] p-3 flex items-center justify-between">
          <span className="text-[12.5px] font-semibold text-[#565A85]">إجمالي الفاتورة</span>
          <span className="text-[16px] font-extrabold text-[#17182D] tabular-nums">
            {formatMoney(grandTotal)} د.ل
          </span>
        </div>

        <div>
          <label className="block text-[12px] font-semibold text-[#565A85] mb-1">
            المبلغ المدفوع في الفاتورة (د.ل)
          </label>
          <input
            type="number"
            step="0.01"
            min="0"
            max={grandTotal}
            value={amountStr}
            onChange={(e) => {
              setAmountStr(e.target.value);
              setTenderedStr(e.target.value);
            }}
            className="w-full h-11 rounded-2xl border border-[#E1E4FC] bg-[#F8F9FF] px-3 text-[16px] font-bold tabular-nums outline-none focus:border-[#633BFA]"
          />
        </div>

        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => {
              onResetFull();
              onClose();
            }}
            className="h-9 rounded-xl bg-[#E9F7EE] text-[#159447] text-[12px] font-bold"
          >
            سداد كامل
          </button>
          <button
            type="button"
            onClick={() => {
              const half = formatMoney(grandTotal / 2);
              setAmountStr(half);
              setTenderedStr(half);
            }}
            className="h-9 rounded-xl bg-[#EEF0FF] text-[#3155F5] text-[12px] font-bold"
          >
            نصف المبلغ
          </button>
          <button
            type="button"
            onClick={() => {
              setAmountStr('0.00');
              setTenderedStr('0.00');
            }}
            className="h-9 rounded-xl bg-[#FFF5E8] text-[#F59A27] text-[12px] font-bold"
          >
            آجل بالكامل
          </button>
        </div>

        {paymentMethod === 'cash' && parsed > 0 && (
          <div className="rounded-2xl border border-[#ECEEFF] bg-[#FCFCFF] p-3 flex flex-col gap-2">
            <div className="flex items-center justify-between text-[11.5px] font-semibold text-[#565A85]">
              <span>حاسبة الباقي للعميل (المستلم نقداً)</span>
              <span className="font-extrabold text-[#159447] tabular-nums">
                يرد للعميل: {formatMoney(changeBack)} د.ل
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
              {[50, 100, 200, 500].map((bill) => (
                <button
                  key={bill}
                  type="button"
                  onClick={() => setTenderedStr(String(bill))}
                  className="flex-1 min-w-[46px] h-8 rounded-lg bg-[#F1F2FF] text-[#211C50] text-[11.5px] font-bold tabular-nums"
                >
                  {bill}
                </button>
              ))}
              <input
                type="number"
                step="0.01"
                value={tenderedStr}
                onChange={(e) => setTenderedStr(e.target.value)}
                className="w-20 shrink-0 h-8 rounded-lg border border-[#E1E4FC] bg-white px-2 text-center text-[12px] font-bold tabular-nums outline-none"
              />
            </div>
          </div>
        )}

        <div className="rounded-2xl bg-[#F1F2FF] p-3 flex items-center justify-between">
          <span className="text-[12.5px] font-semibold text-[#565A85]">المتبقي على الفاتورة</span>
          <span
            className={`text-[15px] font-extrabold tabular-nums ${
              remaining > 0 ? 'text-[#F59A27]' : 'text-[#159447]'
            }`}
          >
            {formatMoney(remaining)} د.ل
          </span>
        </div>

        {remaining > 0 && !hasCustomer && (
          <div className="rounded-xl bg-[#FFF5E8] px-3 py-2 text-[11.5px] font-bold text-[#D97706]">
            تنبيه: يجب تحديد اسم العميل لتسجيل المتبقي ({formatMoney(remaining)} د.ل) كرصيد آجل.
          </div>
        )}

        <button
          type="submit"
          className="h-11 rounded-2xl pos-gradient-primary text-white text-[13.5px] font-bold"
        >
          تأكيد المبلغ المدفوع
        </button>
      </form>
    </ModalSheet>
  );
};

/* 7. Ultra-Professional Receipt & A4/Thermal Invoice Print Modal */
export const ReceiptModal: React.FC<{
  invoice: Invoice;
  taxEnabled: boolean;
  storeName?: string;
  storeSubtitle?: string;
  storePhone?: string;
  storeAddress?: string;
  invoiceFooterNote?: string;
  cashierName?: string;
  defaultPaperWidth?: ThermalPaperWidth;
  printerConnected?: boolean;
  printerName?: string;
  printingThermal?: boolean;
  onPrintThermal?: (invoice: Invoice) => Promise<boolean>;
  onOpenHardware?: () => void;
  onClose: () => void;
}> = ({
  invoice,
  taxEnabled,
  storeName = 'الأميرة للهاتف النقال',
  storeSubtitle = 'نظام نقاط بيع وإدارة الأعمال',
  storePhone = '091-0000000',
  storeAddress = 'طرابلس - ليبيا',
  invoiceFooterNote = 'الضمان حسب سياسة الشركة · البضاعة المباعة ترد خلال 3 أيام بالفاتورة',
  cashierName = 'أحمد السالم',
  defaultPaperWidth = '80mm',
  printerConnected = false,
  printerName,
  printingThermal = false,
  onPrintThermal,
  onOpenHardware,
  onClose,
}) => {
  const [layout, setLayout] = useState<InvoicePrintLayout>(defaultPaperWidth);
  const totals = calculateInvoiceTotals(invoice, taxEnabled);
  const invoiceBarcode = useMemo(
    () => `INV${invoice.number.replace(/[^0-9A-Za-z]/g, '') || '000000'}`,
    [invoice.number]
  );
  const qrPayload = useMemo(
    () =>
      `AMIRA-POS|${storeName}|${invoice.number}|${invoice.date} ${invoice.time}|TOTAL:${formatMoney(
        totals.grandTotal
      )}|PAID:${formatMoney(totals.paidAmount)}`,
    [storeName, invoice.number, invoice.date, invoice.time, totals.grandTotal, totals.paidAmount]
  );

  return (
    <ModalSheet title={`طباعة الفاتورة الاحترافية ${invoice.number}`} onClose={onClose}>
      <div className="flex flex-col gap-3 min-w-0">
        {/* Paper Format Switcher */}
        <div className="grid grid-cols-3 gap-1.5 rounded-2xl bg-[#F1F2FF] p-1">
          {(
            [
              { id: '80mm', label: 'حراري 80mm' },
              { id: '58mm', label: 'حراري 58mm' },
              { id: 'a4', label: 'مكتبي A4' },
            ] as const
          ).map((fmt) => (
            <button
              key={fmt.id}
              type="button"
              onClick={() => setLayout(fmt.id)}
              className={`h-8 min-w-0 px-1 truncate rounded-xl text-[11px] sm:text-[11.5px] font-bold transition-colors ${
                layout === fmt.id
                  ? 'bg-white text-[#633BFA] shadow-xs'
                  : 'text-[#565A85] hover:text-[#211C50]'
              }`}
            >
              {fmt.label}
            </button>
          ))}
        </div>

        {/* Receipt Paper Preview */}
        <div
          id="pos-printable-receipt"
          data-print-size={layout}
          className={`mx-auto w-full max-w-full overflow-x-auto pos-scroll rounded-2xl border border-[#CBD0F7] bg-white p-3.5 sm:p-4 text-[#17182D] shadow-xs ${
            layout === '58mm' ? 'max-w-[290px] text-[11px]' : 'text-[12px]'
          }`}
        >
          {/* Store Identity Header with Round Brand Logo */}
          <div className="flex flex-col items-center text-center border-b-2 border-dashed border-[#D6DAF5] pb-3 mb-3">
            <div className="h-16 w-16 rounded-full border-2 border-[#C89D28] bg-white shadow-sm overflow-hidden mb-1.5">
              <img
                src="/logo.png"
                alt={storeName}
                referrerPolicy="no-referrer"
                className="h-full w-full rounded-full object-contain scale-[1.1]"
              />
            </div>
            <div className="text-[16px] font-extrabold text-[#171B46]">{storeName}</div>
            <div className="text-[10.5px] font-medium text-[#565A85]">{storeSubtitle}</div>
            {(storeAddress || storePhone) && (
              <div className="mt-0.5 text-[10px] text-[#8589B5] tabular-nums">
                {storeAddress} {storeAddress && storePhone ? '·' : ''} {storePhone}
              </div>
            )}

            {/* Invoice Meta Box */}
            <div className="mt-2.5 w-full rounded-xl bg-[#F8F9FF] border border-[#E1E4FC] px-2.5 py-2 grid grid-cols-2 gap-y-1 text-[10.5px] text-right">
              <div>
                <span className="text-[#8589B5]">رقم الفاتورة: </span>
                <span className="font-extrabold text-[#17182D] tabular-nums">{invoice.number}</span>
              </div>
              <div className="text-left">
                <span className="text-[#8589B5]">الحالة: </span>
                <span className="font-bold text-[#633BFA]">
                  {invoice.status === 'completed'
                    ? 'معتمدة'
                    : invoice.status === 'returned'
                    ? 'مرتجع'
                    : 'مسودة'}
                </span>
              </div>
              <div className="tabular-nums">
                <span className="text-[#8589B5]">التاريخ: </span>
                <span className="font-semibold">{invoice.date}</span>
              </div>
              <div className="text-left tabular-nums">
                <span className="text-[#8589B5]">الوقت: </span>
                <span className="font-semibold">{invoice.time}</span>
              </div>
              <div>
                <span className="text-[#8589B5]">الكاشير: </span>
                <span className="font-semibold">{cashierName}</span>
              </div>
              <div className="text-left">
                <span className="text-[#8589B5]">العميل: </span>
                <span className="font-bold text-[#3155F5]">
                  {invoice.customerName || 'عميل نقدي'}
                </span>
              </div>
            </div>
          </div>

          {/* Items Table */}
          <table className="w-full text-right border-collapse mb-3">
            <thead>
              <tr className="border-b-2 border-[#211C50] text-[10.5px] text-[#565A85] bg-[#F8F9FF]">
                <th className="py-1.5 px-1">#</th>
                <th className="py-1.5 px-1">الصنف</th>
                <th className="py-1.5 px-1 text-center">الكمية</th>
                <th className="py-1.5 px-1 text-center">السعر</th>
                <th className="py-1.5 px-1 text-left">الإجمالي</th>
              </tr>
            </thead>
            <tbody>
              {invoice.items.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-4 text-center text-[#8589B5]">
                    لا توجد أصناف في الفاتورة الحالية
                  </td>
                </tr>
              ) : (
                invoice.items.map((item, idx) => (
                  <tr key={item.id} className="border-b border-[#ECEEFF]">
                    <td className="py-1.5 px-1 text-[10px] text-[#8589B5] tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="py-1.5 px-1 font-semibold">
                      <div className="text-[#17182D]">{item.name}</div>
                      <div className="text-[9.5px] text-[#8589B5] tabular-nums">{item.sku}</div>
                    </td>
                    <td className="py-1.5 px-1 text-center font-bold tabular-nums">
                      {item.quantity}
                    </td>
                    <td className="py-1.5 px-1 text-center tabular-nums">
                      {formatMoney(item.unitPrice)}
                    </td>
                    <td className="py-1.5 px-1 text-left font-extrabold tabular-nums">
                      {formatMoney(item.unitPrice * item.quantity)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>

          {/* Totals Summary */}
          <div className="space-y-1 border-t-2 border-dashed border-[#D6DAF5] pt-2.5 text-[11.5px]">
            <div className="flex justify-between">
              <span className="text-[#565A85]">المجموع الفرعي ({invoice.items.reduce((s, i) => s + i.quantity, 0)} قطع)</span>
              <span className="font-bold tabular-nums">{formatMoney(totals.subtotal)} د.ل</span>
            </div>
            {totals.discountAmount > 0 && (
              <div className="flex justify-between text-[#159447]">
                <span>الخصم الممنوح</span>
                <span className="font-bold tabular-nums">
                  -{formatMoney(totals.discountAmount)} د.ل
                </span>
              </div>
            )}
            <div className="flex justify-between text-[#D97706]">
              <span>ضريبة القيمة المضافة ({taxEnabled ? Math.round(invoice.taxRate * 100) : 0}%)</span>
              <span className="font-bold tabular-nums">{formatMoney(totals.taxAmount)} د.ل</span>
            </div>
            <div className="flex justify-between items-center rounded-xl bg-[#171B46] text-white px-2.5 py-2 my-1.5 text-[14px] font-extrabold">
              <span>الإجمالي المستحق</span>
              <span className="tabular-nums">{formatMoney(totals.grandTotal)} د.ل</span>
            </div>
            <div className="flex justify-between text-[11px]">
              <span className="text-[#565A85]">
                المدفوع ({PAYMENT_LABELS[invoice.paymentMethod]})
              </span>
              <span className="font-bold text-[#159447] tabular-nums">
                {formatMoney(totals.paidAmount)} د.ل
              </span>
            </div>
            {totals.remainingAmount > 0 && (
              <div className="flex justify-between text-[11px]">
                <span className="text-[#ED4545] font-semibold">المتبقي (ذمة آجل)</span>
                <span className="font-extrabold text-[#ED4545] tabular-nums">
                  {formatMoney(totals.remainingAmount)} د.ل
                </span>
              </div>
            )}
          </div>

          {/* Real Barcode + QR Verification Section */}
          <div className="mt-3 pt-3 border-t-2 border-dashed border-[#D6DAF5] flex items-center justify-between gap-2">
            <div className="flex-1 flex flex-col items-center">
              <BarcodeSvg code={invoiceBarcode} height={38} />
            </div>
            <InvoiceQrImage value={qrPayload} size={layout === '58mm' ? 62 : 74} />
          </div>

          <div className="mt-2.5 text-center text-[10px] leading-relaxed text-[#565A85]">
            {invoiceFooterNote}
          </div>
          <div className="mt-1 text-center text-[10.5px] font-extrabold text-[#211C50]">
            شكراً لتعاملكم مع {storeName}
          </div>
        </div>

        {/* Thermal Bluetooth/USB Print + System/PDF Print */}
        <div className="grid grid-cols-2 gap-2">
          {onPrintThermal && (
            <button
              type="button"
              disabled={printingThermal}
              onClick={() => void onPrintThermal(invoice)}
              className="h-11 min-w-0 px-2 rounded-2xl bg-[#171B46] text-white text-[11px] sm:text-[12px] font-bold flex items-center justify-center gap-1.5 disabled:opacity-60"
            >
              <Bluetooth className="h-4 w-4 text-[#A5B4FC] shrink-0" />
              <span className="truncate">
                {printingThermal
                  ? 'جاري الطباعة...'
                  : printerConnected
                  ? `حراري (${printerName || 'متصلة'})`
                  : 'طباعة حرارية مباشر'}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={() => window.print()}
            className={`h-11 min-w-0 px-2 rounded-2xl pos-gradient-primary text-white text-[11.5px] sm:text-[12.5px] font-bold flex items-center justify-center gap-1.5 ${
              onPrintThermal ? '' : 'col-span-2'
            }`}
          >
            <Printer className="h-4 w-4 shrink-0" />
            <span className="truncate">طباعة نظامية / PDF</span>
          </button>
        </div>

        {onOpenHardware && !printerConnected && (
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenHardware();
            }}
            className="h-9 rounded-xl bg-[#F5F3FF] border border-[#DCD4FF] text-[#633BFA] text-[11.5px] font-bold flex items-center justify-center gap-1.5"
          >
            <Bluetooth className="h-3.5 w-3.5" />
            <span>ربط طابعة بلوتوث أو USB حرارية الآن</span>
          </button>
        )}
      </div>
    </ModalSheet>
  );
};

/* 8. Returns Modal (with Live Discount/Tax/Credit Refund Preview) */
export const ReturnsModal: React.FC<{
  completedInvoices: Invoice[];
  taxEnabled?: boolean;
  onProcessReturn: (
    invoiceId: string,
    items: { productId: string; name: string; quantity: number; unitPrice: number }[],
    reason: string
  ) => boolean;
  onClose: () => void;
}> = ({ completedInvoices, taxEnabled = true, onProcessReturn, onClose }) => {
  const eligible = completedInvoices.filter((inv) => inv.status !== 'returned');
  const [selectedId, setSelectedId] = useState<string>(eligible[0]?.id ?? '');
  const selectedInv = eligible.find((i) => i.id === selectedId);
  const [qtys, setQtys] = useState<Record<string, number>>({});
  const [reason, setReason] = useState('استبدال أو عدم ملاءمة الصنف');

  const refundPreview = useMemo(() => {
    if (!selectedInv) return { total: 0, tax: 0 };
    const invT = calculateInvoiceTotals(selectedInv, taxEnabled);
    const discRatio = invT.subtotal > 0 ? invT.discountAmount / invT.subtotal : 0;
    const rawSub = selectedInv.items.reduce(
      (s, it) => s + (qtys[it.id] ?? 0) * it.unitPrice,
      0
    );
    const netExTax = rawSub * (1 - discRatio);
    const tax = netExTax * (taxEnabled ? selectedInv.taxRate : 0);
    return { total: netExTax + tax, tax };
  }, [selectedInv, qtys, taxEnabled]);

  const handleConfirm = () => {
    if (!selectedInv) return;
    const returnItems = selectedInv.items
      .map((item) => ({
        productId: item.productId,
        name: item.name,
        quantity: qtys[item.id] ?? 0,
        unitPrice: item.unitPrice,
      }))
      .filter((i) => i.quantity > 0);

    if (onProcessReturn(selectedInv.id, returnItems, reason)) {
      onClose();
    }
  };

  return (
    <ModalSheet title="معالجة مرتجع مبيعات" onClose={onClose}>
      {eligible.length === 0 ? (
        <div className="py-6 text-center text-[13px] text-[#8589B5]">
          لا توجد فواتير مكتملة متاحة للإرجاع حالياً
        </div>
      ) : (
        <div className="flex flex-col gap-3.5">
          <div>
            <label className="block text-[12px] font-semibold text-[#565A85] mb-1">
              اختر الفاتورة المعتمدة
            </label>
            <select
              value={selectedId}
              onChange={(e) => {
                setSelectedId(e.target.value);
                setQtys({});
              }}
              className="w-full h-11 rounded-2xl border border-[#E1E4FC] bg-[#F8F9FF] px-3 text-[13px] font-bold outline-none focus:border-[#633BFA]"
            >
              {eligible.map((inv) => (
                <option key={inv.id} value={inv.id}>
                  {inv.number} — {inv.customerName ?? 'عميل نقدي'} ({inv.date})
                </option>
              ))}
            </select>
          </div>

          {selectedInv && (
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-bold text-[#565A85]">حدد الكميات المرتجعة:</span>
                <button
                  type="button"
                  onClick={() => {
                    const all: Record<string, number> = {};
                    for (const it of selectedInv.items) all[it.id] = it.quantity;
                    setQtys(all);
                  }}
                  className="text-[11px] font-bold text-[#633BFA] hover:underline"
                >
                  تحديد كامل الفاتورة
                </button>
              </div>
              {selectedInv.items.map((item) => {
                const retQty = qtys[item.id] ?? 0;
                return (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 min-w-0 rounded-2xl border border-[#ECEEFF] p-2.5"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-[13px] font-bold text-[#17182D] truncate">{item.name}</div>
                      <div className="text-[11px] text-[#8589B5] tabular-nums truncate">
                        الكمية المباعة: {item.quantity} · {formatMoney(item.unitPrice)} د.ل
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setQtys((prev) => ({
                            ...prev,
                            [item.id]: Math.min(item.quantity, (prev[item.id] ?? 0) + 1),
                          }))
                        }
                        className="h-8 w-8 rounded-full bg-[#EEF0FF] text-[#3155F5] font-bold"
                      >
                        +
                      </button>
                      <span className="min-w-[20px] text-center text-[13.5px] font-bold tabular-nums">
                        {retQty}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setQtys((prev) => ({
                            ...prev,
                            [item.id]: Math.max(0, (prev[item.id] ?? 0) - 1),
                          }))
                        }
                        className="h-8 w-8 rounded-full bg-[#F1F2FF] text-[#ED4545] font-bold"
                      >
                        -
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {refundPreview.total > 0 && (
            <div className="rounded-2xl bg-[#FFF5F5] border border-[#FEECEC] p-3 flex items-center justify-between text-[12.5px]">
              <span className="font-bold text-[#565A85]">صافي قيمة المرتجع (شامل الضريبة والخصم)</span>
              <span className="font-extrabold text-[#ED4545] tabular-nums">
                {formatMoney(refundPreview.total)} د.ل
              </span>
            </div>
          )}

          <div>
            <label className="block text-[12px] font-semibold text-[#565A85] mb-1">
              سبب الإرجاع
            </label>
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full h-10 rounded-2xl border border-[#E1E4FC] bg-[#F8F9FF] px-3 text-[13px] outline-none"
            />
          </div>

          <button
            type="button"
            onClick={handleConfirm}
            className="h-11 rounded-2xl pos-gradient-primary text-white text-[13.5px] font-bold flex items-center justify-center gap-2"
          >
            <RotateCcw className="h-4 w-4" />
            <span>اعتماد المرتجع وإعادة للمخزون</span>
          </button>
        </div>
      )}
    </ModalSheet>
  );
};

/* 9. More Actions Sheet */
export const MoreActionsModal: React.FC<{
  onOpenDiscount: () => void;
  onNewInvoice: () => void;
  onClearInvoice: () => void;
  onOpenSettings: () => void;
  onClose: () => void;
}> = ({ onOpenDiscount, onNewInvoice, onClearInvoice, onOpenSettings, onClose }) => (
  <ModalSheet title="خيارات إضافية" onClose={onClose}>
    <div className="flex flex-col gap-2">
      <button
        type="button"
        onClick={() => {
          onClose();
          onOpenDiscount();
        }}
        className="flex items-center justify-between rounded-2xl border border-[#ECEEFF] p-3.5 hover:bg-[#F8F9FF]"
      >
        <span className="flex items-center gap-2.5 text-[13.5px] font-bold text-[#17182D]">
          <BadgePercent className="h-5 w-5 text-[#159447]" />
          إضافة أو تعديل خصم الفاتورة
        </span>
      </button>

      <button
        type="button"
        onClick={() => {
          onNewInvoice();
          onClose();
        }}
        className="flex items-center justify-between rounded-2xl border border-[#ECEEFF] p-3.5 hover:bg-[#F8F9FF]"
      >
        <span className="flex items-center gap-2.5 text-[13.5px] font-bold text-[#17182D]">
          <Layers className="h-5 w-5 text-[#633BFA]" />
          بدء فاتورة جديدة
        </span>
      </button>

      <button
        type="button"
        onClick={() => {
          onClose();
          onOpenSettings();
        }}
        className="flex items-center justify-between rounded-2xl border border-[#ECEEFF] p-3.5 hover:bg-[#F8F9FF]"
      >
        <span className="flex items-center gap-2.5 text-[13.5px] font-bold text-[#17182D]">
          <Settings className="h-5 w-5 text-[#3155F5]" />
          إعدادات الصلاحيات والضريبة
        </span>
      </button>

      <button
        type="button"
        onClick={() => {
          onClearInvoice();
          onClose();
        }}
        className="flex items-center justify-between rounded-2xl border border-[#FEECEC] bg-[#FFF8F8] p-3.5 hover:bg-[#FEECEC]"
      >
        <span className="flex items-center gap-2.5 text-[13.5px] font-bold text-[#ED4545]">
          <Trash2 className="h-5 w-5" />
          تفريغ بنود الفاتورة الحالية
        </span>
      </button>
    </div>
  </ModalSheet>
);

/* 10. Professional Smart Notification & Alert Center Modal */
const PRIORITY_STYLES: Record<
  NotificationPriority,
  { border: string; bg: string; badge: string; iconColor: string; label: string }
> = {
  critical: {
    border: 'border-[#F7C6C6]',
    bg: 'bg-[#FFF5F5]',
    badge: 'bg-[#ED4545] text-white',
    iconColor: 'text-[#ED4545]',
    label: 'حرج',
  },
  warning: {
    border: 'border-[#FDE1B6]',
    bg: 'bg-[#FFFBF2]',
    badge: 'bg-[#F59A27] text-white',
    iconColor: 'text-[#F59A27]',
    label: 'تنبيه',
  },
  success: {
    border: 'border-[#BCEAD0]',
    bg: 'bg-[#F3FCF6]',
    badge: 'bg-[#159447] text-white',
    iconColor: 'text-[#159447]',
    label: 'منجز',
  },
  info: {
    border: 'border-[#D5DCFF]',
    bg: 'bg-[#F7F9FF]',
    badge: 'bg-[#3155F5] text-white',
    iconColor: 'text-[#3155F5]',
    label: 'معلومة',
  },
};

export const NotificationsModal: React.FC<{
  notifications: NotificationItem[];
  smartAlerts?: SmartAlert[];
  products?: Product[];
  settings?: CashierSettings;
  onUpdateSettings?: (patch: Partial<CashierSettings>) => void;
  onNavigate?: (section: AppSection) => void;
  onMarkRead?: (id: string) => void;
  onMarkAllRead: () => void;
  onClearRead?: () => void;
  onDeleteNotification: (id: string) => void;
  onClearAll: () => void;
  onTriggerTest?: () => void;
  onClose: () => void;
}> = ({
  notifications,
  smartAlerts = [],
  products = [],
  settings,
  onUpdateSettings,
  onNavigate,
  onMarkRead,
  onMarkAllRead,
  onClearRead,
  onDeleteNotification,
  onClearAll,
  onTriggerTest,
  onClose,
}) => {
  const [tab, setTab] = useState<'log' | 'stock_expiry' | 'finance' | 'settings'>('log');
  const [typeFilter, setTypeFilter] = useState<'all' | NotificationType>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [permissionState, setPermissionState] = useState(() => getBrowserNotificationPermission());

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const stockExpiryAlerts = useMemo(
    () => smartAlerts.filter((a) => a.category === 'stock' || a.category === 'expiry'),
    [smartAlerts]
  );

  const financeAlerts = useMemo(
    () => smartAlerts.filter((a) => a.category === 'debt' || a.category === 'supplier'),
    [smartAlerts]
  );

  const criticalCount = useMemo(() => {
    const fromSmart = smartAlerts.filter((a) => a.severity === 'critical').length;
    const fromUnread = notifications.filter((n) => !n.read && n.priority === 'critical').length;
    return fromSmart + fromUnread;
  }, [smartAlerts, notifications]);

  const lowStockFallbackCount = useMemo(
    () => products.filter((p) => !p.hidden && p.itemType !== 'service' && p.stock <= 10).length,
    [products]
  );

  const filteredNotifications = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return notifications.filter((n) => {
      if (typeFilter !== 'all') {
        if (typeFilter === 'stock' && n.type !== 'stock' && n.type !== 'expiry') return false;
        if (typeFilter === 'finance' && n.type !== 'finance' && n.type !== 'debt') return false;
        if (typeFilter !== 'stock' && typeFilter !== 'finance' && n.type !== typeFilter) {
          return false;
        }
      }
      if (!q) return true;
      return (
        n.title.toLowerCase().includes(q) ||
        n.message.toLowerCase().includes(q)
      );
    });
  }, [notifications, typeFilter, searchQuery]);

  const handleRequestPushPermission = async () => {
    const result = await requestBrowserNotificationPermission();
    setPermissionState(result);
    if (onUpdateSettings) {
      onUpdateSettings({ pushNotifications: result === 'granted' });
    }
  };

  const renderPriorityIcon = (priority: NotificationPriority) => {
    if (priority === 'critical') {
      return <AlertTriangle className="h-4 w-4 text-[#ED4545] shrink-0" />;
    }
    if (priority === 'warning') {
      return <AlertTriangle className="h-4 w-4 text-[#F59A27] shrink-0" />;
    }
    if (priority === 'success') {
      return <CheckCircle2 className="h-4 w-4 text-[#159447] shrink-0" />;
    }
    return <Info className="h-4 w-4 text-[#3155F5] shrink-0" />;
  };

  return (
    <ModalSheet title="مركز الإشعارات والتنبيهات الذكية" onClose={onClose}>
      <div className="flex flex-col gap-3 min-w-0">
        {/* Executive Alert Summary Strip */}
        <div className="grid grid-cols-3 gap-2">
          <div className="min-w-0 rounded-2xl border border-[#ECEEFF] bg-[#F8F9FF] px-2 py-2 text-center">
            <div className="text-[15px] font-extrabold text-[#633BFA] tabular-nums">
              {unreadCount}
            </div>
            <div className="text-[10.5px] font-bold text-[#565A85] truncate">غير مقروء</div>
          </div>
          <div className="min-w-0 rounded-2xl border border-[#FEE2E2] bg-[#FFF5F5] px-2 py-2 text-center">
            <div className="text-[15px] font-extrabold text-[#ED4545] tabular-nums">
              {criticalCount}
            </div>
            <div className="text-[10.5px] font-bold text-[#B91C1C] truncate">تنبيهات حرجة</div>
          </div>
          <div className="min-w-0 rounded-2xl border border-[#FDE6C4] bg-[#FFFBF2] px-2 py-2 text-center">
            <div className="text-[15px] font-extrabold text-[#D97706] tabular-nums">
              {smartAlerts.length || lowStockFallbackCount}
            </div>
            <div className="text-[10.5px] font-bold text-[#9A5B13] truncate">تنبيهات ذكية</div>
          </div>
        </div>

        {/* 4 Category Tabs */}
        <div className="grid grid-cols-4 gap-1 rounded-2xl bg-[#F1F2FF] p-1">
          <button
            type="button"
            onClick={() => setTab('log')}
            className={`h-8 min-w-0 px-1 truncate rounded-xl text-[10px] sm:text-[11px] font-bold transition-colors ${
              tab === 'log' ? 'bg-white text-[#633BFA] shadow-xs' : 'text-[#565A85]'
            }`}
          >
            السجل ({notifications.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('stock_expiry')}
            className={`h-8 min-w-0 px-1 truncate rounded-xl text-[10px] sm:text-[11px] font-bold transition-colors ${
              tab === 'stock_expiry' ? 'bg-white text-[#D97706] shadow-xs' : 'text-[#565A85]'
            }`}
          >
            المخزون ({stockExpiryAlerts.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('finance')}
            className={`h-8 min-w-0 px-1 truncate rounded-xl text-[10px] sm:text-[11px] font-bold transition-colors ${
              tab === 'finance' ? 'bg-white text-[#3155F5] shadow-xs' : 'text-[#565A85]'
            }`}
          >
            الذمم ({financeAlerts.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('settings')}
            className={`h-8 min-w-0 px-1 truncate rounded-xl text-[10px] sm:text-[11px] font-bold transition-colors ${
              tab === 'settings' ? 'bg-white text-[#211C50] shadow-xs' : 'text-[#565A85]'
            }`}
          >
            الإعدادات
          </button>
        </div>

        {tab === 'log' && (
          <>
            {/* Search & Filter */}
            <div className="relative">
              <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8589B5]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ابحث في الإشعارات..."
                className="w-full h-9 rounded-xl border border-[#E1E4FC] bg-[#F8F9FF] pr-9 pl-3 text-[12px] outline-none focus:border-[#633BFA]"
              />
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 pos-scroll">
              {(
                [
                  { id: 'all', label: 'الكل' },
                  { id: 'sale', label: 'مبيعات' },
                  { id: 'stock', label: 'مخزون' },
                  { id: 'finance', label: 'مالية' },
                  { id: 'system', label: 'النظام' },
                ] as const
              ).map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setTypeFilter(chip.id)}
                  className={`shrink-0 rounded-xl px-2.5 py-1 text-[11px] font-bold transition-colors ${
                    typeFilter === chip.id
                      ? 'bg-[#633BFA] text-white'
                      : 'bg-[#F1F2FF] text-[#565A85] hover:bg-[#E5E7FF]'
                  }`}
                >
                  {chip.label}
                </button>
              ))}
            </div>

            {notifications.length > 0 && (
              <div className="flex items-center justify-between gap-2 text-[11.5px] font-bold">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={onMarkAllRead}
                    className="text-[#633BFA] hover:underline"
                  >
                    تحديد الكل كمقروء
                  </button>
                  {onClearRead && notifications.some((n) => n.read) && (
                    <button
                      type="button"
                      onClick={onClearRead}
                      className="text-[#565A85] hover:underline"
                    >
                      مسح المقروء
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  onClick={onClearAll}
                  className="text-[#ED4545] hover:underline"
                >
                  مسح الكل
                </button>
              </div>
            )}

            {filteredNotifications.length === 0 ? (
              <div className="py-7 text-center text-[12.5px] text-[#8589B5] bg-[#F8F9FF] rounded-2xl">
                لا توجد إشعارات مطابقة حالياً
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                {filteredNotifications.map((n) => {
                  const pKey: NotificationPriority =
                    n.priority ?? (n.type === 'stock' ? 'warning' : n.type === 'sale' ? 'success' : 'info');
                  const style = PRIORITY_STYLES[pKey];
                  return (
                    <div
                      key={n.id}
                      className={`rounded-2xl border p-3 transition-colors ${
                        n.read ? 'border-[#ECEEFF] bg-white' : `${style.border} ${style.bg}`
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          {!n.read && (
                            <span className="h-2 w-2 rounded-full bg-[#633BFA] shrink-0" />
                          )}
                          {renderPriorityIcon(pKey)}
                          <span className="text-[12.5px] font-extrabold text-[#17182D] truncate">
                            {n.title}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className={`rounded-lg px-1.5 py-0.5 text-[9.5px] font-bold ${style.badge}`}>
                            {style.label}
                          </span>
                          <span className="text-[10px] text-[#8589B5] flex items-center gap-0.5">
                            <Clock className="h-3 w-3" />
                            {n.time}
                          </span>
                          <button
                            type="button"
                            onClick={() => onDeleteNotification(n.id)}
                            aria-label="حذف الإشعار"
                            className="text-[#8589B5] hover:text-[#ED4545] p-0.5"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      <p className="mt-1 text-[11.5px] text-[#565A85] leading-relaxed">
                        {n.message}
                      </p>

                      {(n.actionSection || !n.read) && (
                        <div className="mt-2 flex items-center justify-end gap-2">
                          {!n.read && onMarkRead && (
                            <button
                              type="button"
                              onClick={() => onMarkRead(n.id)}
                              className="rounded-lg bg-[#F1F2FF] px-2 py-1 text-[10.5px] font-bold text-[#565A85] hover:text-[#633BFA]"
                            >
                              تمت القراءة
                            </button>
                          )}
                          {n.actionSection && onNavigate && (
                            <button
                              type="button"
                              onClick={() => {
                                if (!n.read && onMarkRead) onMarkRead(n.id);
                                onClose();
                                onNavigate(n.actionSection!);
                              }}
                              className="rounded-lg bg-[#EEF0FF] px-2.5 py-1 text-[10.5px] font-bold text-[#3155F5] flex items-center gap-1"
                            >
                              <span>{n.actionLabel || 'عرض / تنفيذ'}</span>
                              <ExternalLink className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}

        {tab === 'stock_expiry' && (
          <div className="flex flex-col gap-2">
            {stockExpiryAlerts.length === 0 ? (
              <div className="py-7 text-center text-[12.5px] text-[#159447] bg-[#E9F7EE] rounded-2xl font-bold">
                جميع الأصناف فوق حد الأمان وصلاحيتها سارية
              </div>
            ) : (
              stockExpiryAlerts.map((alert) => {
                const isCrit = alert.severity === 'critical';
                return (
                  <div
                    key={alert.id}
                    className={`rounded-2xl border p-3 flex items-center justify-between gap-2 min-w-0 ${
                      isCrit
                        ? 'border-[#F7C6C6] bg-[#FFF5F5]'
                        : 'border-[#FEE6C2] bg-[#FFFBF4]'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span
                          className={`rounded-lg px-1.5 py-0.5 text-[10px] font-extrabold text-white shrink-0 ${
                            isCrit ? 'bg-[#ED4545]' : 'bg-[#F59A27]'
                          }`}
                        >
                          {alert.badge}
                        </span>
                        <span className="text-[12.5px] font-bold text-[#17182D] truncate">
                          {alert.title}
                        </span>
                      </div>
                      <div
                        className={`mt-1 text-[11px] font-semibold break-words ${
                          isCrit ? 'text-[#B91C1C]' : 'text-[#9A5B13]'
                        }`}
                      >
                        {alert.message}
                      </div>
                    </div>
                    {onNavigate && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onNavigate(alert.actionSection);
                        }}
                        className="rounded-xl bg-[#EEF0FF] px-2.5 py-1.5 text-[11px] font-bold text-[#3155F5] flex items-center gap-1 shrink-0"
                      >
                        <ShoppingBag className="h-3.5 w-3.5" />
                        <span>{alert.actionLabel}</span>
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}

        {tab === 'finance' && (
          <div className="flex flex-col gap-2">
            {financeAlerts.length === 0 ? (
              <div className="py-7 text-center text-[12.5px] text-[#159447] bg-[#E9F7EE] rounded-2xl font-bold">
                لا توجد ذمم آجلة أو مستحقات معلقة حالياً
              </div>
            ) : (
              financeAlerts.map((alert) => (
                <div
                  key={alert.id}
                  className="rounded-2xl border border-[#D5DCFF] bg-[#F8F9FF] p-3 flex items-center justify-between gap-2 min-w-0"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <Wallet className="h-4 w-4 text-[#3155F5] shrink-0" />
                      <span className="text-[12.5px] font-bold text-[#17182D] truncate">
                        {alert.title}
                      </span>
                    </div>
                    <div className="mt-0.5 text-[11px] font-semibold text-[#565A85] tabular-nums break-words">
                      {alert.message}
                    </div>
                  </div>
                  {onNavigate && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onNavigate(alert.actionSection);
                      }}
                      className="rounded-xl pos-gradient-primary px-3 py-1.5 text-[11px] font-bold text-white shrink-0"
                    >
                      {alert.actionLabel}
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'settings' && (
          <div className="flex flex-col gap-2.5">
            {settings && onUpdateSettings && (
              <label className="flex items-center justify-between rounded-2xl border border-[#ECEEFF] p-3 cursor-pointer">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F1F2FF] text-[#633BFA]">
                    {settings.soundAlerts !== false ? (
                      <Volume2 className="h-4 w-4" />
                    ) : (
                      <VolumeX className="h-4 w-4" />
                    )}
                  </div>
                  <div>
                    <div className="text-[12.5px] font-bold text-[#17182D]">
                      التنبيهات الصوتية الفورية
                    </div>
                    <div className="text-[10.5px] text-[#8589B5]">
                      تشغيل نغمة هادئة عند صدور تنبيه أو فاتورة جديدة
                    </div>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={settings.soundAlerts !== false}
                  onChange={(e) => onUpdateSettings({ soundAlerts: e.target.checked })}
                  className="h-5 w-5 accent-[#633BFA]"
                />
              </label>
            )}

            <div className="rounded-2xl border border-[#ECEEFF] bg-[#F8F9FF] p-3 flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <BellRing className="h-4 w-4 text-[#3155F5]" />
                  <span className="text-[12.5px] font-bold text-[#17182D]">
                    إشعارات النظام والمتصفح (PWA Push)
                  </span>
                </div>
                <span
                  className={`rounded-lg px-2 py-0.5 text-[10px] font-extrabold ${
                    permissionState === 'granted'
                      ? 'bg-[#E9F7EE] text-[#159447]'
                      : permissionState === 'denied'
                      ? 'bg-[#FFF5F5] text-[#ED4545]'
                      : 'bg-[#EEF0FF] text-[#3155F5]'
                  }`}
                >
                  {permissionState === 'granted'
                    ? 'مفعّلة'
                    : permissionState === 'denied'
                    ? 'محظورة'
                    : permissionState === 'unsupported'
                    ? 'غير مدعومة'
                    : 'تنتظر الإذن'}
                </span>
              </div>

              {permissionState !== 'granted' && permissionState !== 'unsupported' && (
                <button
                  type="button"
                  onClick={() => void handleRequestPushPermission()}
                  className="h-9 rounded-xl pos-gradient-primary text-white text-[12px] font-bold flex items-center justify-center gap-1.5"
                >
                  <Bell className="h-4 w-4" />
                  <span>تفعيل إشعارات الجهاز والمتصفح</span>
                </button>
              )}

              {settings && onUpdateSettings && permissionState === 'granted' && (
                <label className="flex items-center justify-between pt-1 cursor-pointer">
                  <span className="text-[11.5px] font-semibold text-[#565A85]">
                    إرسال الإشعارات التلقائية في الخلفية
                  </span>
                  <input
                    type="checkbox"
                    checked={Boolean(settings.pushNotifications)}
                    onChange={(e) => onUpdateSettings({ pushNotifications: e.target.checked })}
                    className="h-4 w-4 accent-[#633BFA]"
                  />
                </label>
              )}
            </div>

            {onTriggerTest && (
              <button
                type="button"
                onClick={onTriggerTest}
                className="h-10 rounded-xl bg-[#EEF0FF] text-[#3155F5] text-[12.5px] font-bold flex items-center justify-center gap-1.5 hover:bg-[#E1E4FC]"
              >
                <Sparkles className="h-4 w-4" />
                <span>إرسال إشعار تجريبي الآن</span>
              </button>
            )}
          </div>
        )}
      </div>
    </ModalSheet>
  );
};

/* 11. Store & Cashier Permissions Drawer */
export const StoreMenuModal: React.FC<{
  settings: CashierSettings;
  onUpdateSettings: (patch: Partial<CashierSettings>) => void;
  onNavigate?: (section: AppSection) => void;
  onEndShift?: () => void;
  onSwitchUserSession?: () => void;
  onLogoutSession?: () => void;
  onChangeOwnPin?: (
    currentPin: string,
    newPin: string
  ) =>
    | Promise<{ ok: true } | { ok: false; error: string }>
    | { ok: true }
    | { ok: false; error: string };
  onClose: () => void;
}> = ({
  settings,
  onUpdateSettings,
  onNavigate,
  onEndShift,
  onSwitchUserSession,
  onLogoutSession,
  onChangeOwnPin,
  onClose,
}) => {
  const [showPinForm, setShowPinForm] = useState(false);
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [pinFeedback, setPinFeedback] = useState<string | null>(null);

  return (
    <ModalSheet title="حساب الموظف وإدارة الوردية" onClose={onClose}>
      <div className="flex flex-col gap-3.5 min-w-0">
        <div className="rounded-2xl bg-[#1D1B4B] p-3.5 text-white flex items-center justify-between gap-2 min-w-0">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div className="h-11 w-11 rounded-full bg-white border border-[#C89D28] overflow-hidden shrink-0">
              <img
                src="/logo.png"
                alt={settings.storeName}
                referrerPolicy="no-referrer"
                className="h-full w-full rounded-full object-contain scale-[1.1]"
              />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[14px] font-bold truncate">{settings.cashierName}</div>
              <div className="text-[11.5px] text-[#B9BDEB] truncate">{settings.cashierRole}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onUpdateSettings({ isOnline: !settings.isOnline })}
            className={`rounded-xl px-2.5 py-1 text-[11px] font-bold shrink-0 ${
              settings.isOnline
                ? 'bg-[#159447] text-white'
                : 'bg-white/15 text-[#D7D9FA]'
            }`}
          >
            {settings.isOnline ? 'متصل' : 'غير متصل'}
          </button>
        </div>

        {/* Session & Shift Quick Actions: End Shift, Switch User, Logout */}
        {(onEndShift || onSwitchUserSession || onLogoutSession) && (
          <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
            {onEndShift && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEndShift();
                }}
                className="min-h-[46px] min-w-0 rounded-2xl border border-[#FDE1B6] bg-[#FFFBF2] px-1.5 py-2 text-[#B45309] flex flex-col items-center justify-center gap-1 hover:bg-[#FEF3C7] active:scale-[0.98] transition-all"
              >
                <Wallet className="h-4 w-4 shrink-0" />
                <span className="text-[10px] sm:text-[11px] font-extrabold truncate max-w-full">إنهاء الوردية</span>
              </button>
            )}

            {onSwitchUserSession && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onSwitchUserSession();
                }}
                className="min-h-[46px] min-w-0 rounded-2xl border border-[#D5DCFF] bg-[#F4F6FF] px-1.5 py-2 text-[#3155F5] flex flex-col items-center justify-center gap-1 hover:bg-[#E8ECFF] active:scale-[0.98] transition-all"
              >
                <ArrowLeftRight className="h-4 w-4 shrink-0" />
                <span className="text-[10px] sm:text-[11px] font-extrabold truncate max-w-full">تبديل المستخدم</span>
              </button>
            )}

            {onLogoutSession && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onLogoutSession();
                }}
                className="min-h-[46px] min-w-0 rounded-2xl border border-[#F7C6C6] bg-[#FFF5F5] px-1.5 py-2 text-[#D92D20] flex flex-col items-center justify-center gap-1 hover:bg-[#FEECEC] active:scale-[0.98] transition-all"
              >
                <LogOut className="h-4 w-4 shrink-0" />
                <span className="text-[10px] sm:text-[11px] font-extrabold truncate max-w-full">تسجيل خروج</span>
              </button>
            )}
          </div>
        )}

        {/* Visibility Status Summary */}
        <div className="grid grid-cols-3 gap-1.5 text-center text-[10px] sm:text-[10.5px]">
          <div
            className={`min-w-0 truncate rounded-xl px-1.5 py-1.5 font-bold ${
              settings.canViewHomeDashboard
                ? 'bg-[#E9F7EE] text-[#159447]'
                : 'bg-[#FFF5F5] text-[#ED4545]'
            }`}
          >
            الرئيسية: {settings.canViewHomeDashboard ? 'ظاهرة' : 'مخفية'}
          </div>
          <div
            className={`min-w-0 truncate rounded-xl px-1.5 py-1.5 font-bold ${
              settings.canViewProfits
                ? 'bg-[#E9F7EE] text-[#159447]'
                : 'bg-[#FFF5F5] text-[#ED4545]'
            }`}
          >
            الأرباح: {settings.canViewProfits ? 'ظاهرة' : 'مخفية'}
          </div>
          <div
            className={`min-w-0 truncate rounded-xl px-1.5 py-1.5 font-bold ${
              settings.canViewFinancials
                ? 'bg-[#E9F7EE] text-[#159447]'
                : 'bg-[#FFF5F5] text-[#ED4545]'
            }`}
          >
            المالية: {settings.canViewFinancials ? 'ظاهرة' : 'مخفية'}
          </div>
        </div>

        {/* Change Own PIN Toggle */}
        {onChangeOwnPin && (
          <div className="rounded-2xl border border-[#ECEEFF] bg-[#F8F9FF] p-3">
            <button
              type="button"
              onClick={() => {
                setShowPinForm((v) => !v);
                setPinFeedback(null);
              }}
              className="w-full flex items-center justify-between gap-2 text-[12.5px] font-bold text-[#211C50]"
            >
              <span className="flex items-center gap-2 min-w-0">
                <KeyRound className="h-4 w-4 text-[#633BFA] shrink-0" />
                <span className="truncate">تغيير رمز الدخول السري (PIN)</span>
              </span>
              <span className="text-[11px] text-[#633BFA] shrink-0">
                {showPinForm ? 'إخفاء' : 'تعديل'}
              </span>
            </button>

            {showPinForm && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const res = await onChangeOwnPin(currentPin, newPin);
                  if (res.ok) {
                    setCurrentPin('');
                    setNewPin('');
                    setShowPinForm(false);
                    setPinFeedback(null);
                  } else {
                    setPinFeedback(res.error);
                  }
                }}
                className="mt-2.5 flex flex-col gap-2"
              >
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="password"
                    inputMode="numeric"
                    value={currentPin}
                    onChange={(e) => setCurrentPin(e.target.value)}
                    placeholder="الرمز الحالي"
                    required
                    className="min-w-0 w-full h-10 rounded-xl border border-[#E1E4FC] bg-white px-3 text-[12.5px] tabular-nums outline-none focus:border-[#633BFA]"
                  />
                  <input
                    type="password"
                    inputMode="numeric"
                    value={newPin}
                    onChange={(e) => setNewPin(e.target.value)}
                    placeholder="الرمز الجديد (4-8 أرقام)"
                    required
                    className="min-w-0 w-full h-10 rounded-xl border border-[#E1E4FC] bg-white px-3 text-[12.5px] tabular-nums outline-none focus:border-[#633BFA]"
                  />
                </div>
                {pinFeedback && (
                  <div className="text-[11px] font-bold text-[#D92D20]">{pinFeedback}</div>
                )}
                <button
                  type="submit"
                  className="h-9 rounded-xl pos-gradient-primary text-white text-[12px] font-bold"
                >
                  حفظ الرمز الجديد
                </button>
              </form>
            )}
          </div>
        )}

        <div className="flex flex-col gap-2">
          <label className="flex items-center justify-between gap-2 rounded-2xl border border-[#ECEEFF] p-3 cursor-pointer">
            <div className="min-w-0 flex-1">
              <div className="text-[13px] font-bold text-[#17182D]">تعديل أسعار البيع</div>
              <div className="text-[11px] text-[#8589B5]">
                السماح بتغيير سعر الوحدة من الفاتورة أو البطاقة
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.allowPriceOverride}
              onChange={(e) => onUpdateSettings({ allowPriceOverride: e.target.checked })}
              className="h-5 w-5 accent-[#633BFA] shrink-0"
            />
          </label>

          <label className="flex items-center justify-between gap-2 rounded-2xl border border-[#ECEEFF] p-3 cursor-pointer">
            <div className="min-w-0 flex-1">
              <div className="text-[13px] font-bold text-[#17182D]">البيع من مخزون سالب</div>
              <div className="text-[11px] text-[#8589B5]">
                السماح باعتماد الفاتورة عند نفاد الرصيد في المخزون
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.allowNegativeStock}
              onChange={(e) => onUpdateSettings({ allowNegativeStock: e.target.checked })}
              className="h-5 w-5 accent-[#633BFA] shrink-0"
            />
          </label>

          <label className="flex items-center justify-between gap-2 rounded-2xl border border-[#ECEEFF] p-3 cursor-pointer">
            <div className="min-w-0 flex-1">
              <div className="text-[13px] font-bold text-[#17182D]">منح الخصومات</div>
              <div className="text-[11px] text-[#8589B5]">
                السماح بإضافة خصم نسبة أو مبلغ على الفاتورة
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.allowDiscount}
              onChange={(e) => onUpdateSettings({ allowDiscount: e.target.checked })}
              className="h-5 w-5 accent-[#633BFA] shrink-0"
            />
          </label>

          <label className="flex items-center justify-between gap-2 rounded-2xl border border-[#ECEEFF] p-3 cursor-pointer">
            <div className="min-w-0 flex-1">
              <div className="text-[13px] font-bold text-[#17182D]">معالجة المرتجعات</div>
              <div className="text-[11px] text-[#8589B5]">
                السماح بإرجاع أصناف الفواتير المعتمدة للمخزون
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.allowReturns}
              onChange={(e) => onUpdateSettings({ allowReturns: e.target.checked })}
              className="h-5 w-5 accent-[#633BFA] shrink-0"
            />
          </label>

          <label className="flex items-center justify-between gap-2 rounded-2xl border border-[#ECEEFF] p-3 cursor-pointer">
            <div className="min-w-0 flex-1">
              <div className="text-[13px] font-bold text-[#17182D]">
                احتساب الضريبة ({Math.round(settings.taxRate * 100)}%)
              </div>
              <div className="text-[11px] text-[#8589B5]">
                تطبيق ضريبة القيمة المضافة تلقائياً على الفواتير
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.taxEnabled}
              onChange={(e) => onUpdateSettings({ taxEnabled: e.target.checked })}
              className="h-5 w-5 accent-[#633BFA] shrink-0"
            />
          </label>
        </div>

        {onNavigate && (
          <div className="grid grid-cols-2 gap-2 pt-1">
            {settings.canManageUsers && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onNavigate('users');
                }}
                className="h-10 min-w-0 px-2 truncate rounded-xl bg-[#EEF0FF] text-[#3155F5] text-[11.5px] sm:text-[12px] font-bold"
              >
                إدارة المستخدمين
              </button>
            )}
            {settings.canManageSettings && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onNavigate('settings');
                }}
                className={`h-10 min-w-0 px-2 truncate rounded-xl bg-[#F5F3FF] text-[#633BFA] text-[11.5px] sm:text-[12px] font-bold ${
                  !settings.canManageUsers ? 'col-span-2' : ''
                }`}
              >
                إعدادات النظام والبلوتوث
              </button>
            )}
          </div>
        )}
      </div>
    </ModalSheet>
  );
};

/* 12. Bluetooth, Thermal Printer & External Barcode Scanner Hardware Center */
export const HardwareCenterModal: React.FC<{
  capabilities: HardwareCapabilities;
  settings: CashierSettings;
  printerTransport: ConnectedPrinterTransport | null;
  connectingPrinter: boolean;
  printingNow: boolean;
  externalScannerName: string | null;
  scanLogs: ScanLogEntry[];
  onPairBluetoothPrinter: () => Promise<boolean>;
  onPairSerialPrinter: () => Promise<boolean>;
  onDisconnectPrinter: () => Promise<void>;
  onPrintTestPage: () => Promise<boolean>;
  onKickCashDrawer: () => Promise<boolean>;
  onPairBleScanner: () => Promise<boolean>;
  onPairSerialScanner: () => Promise<boolean>;
  onDisconnectScanner: () => Promise<void>;
  onSimulateScan: (code: string) => void;
  onUpdateSettings: (patch: Partial<CashierSettings>) => void;
  onClose: () => void;
}> = ({
  capabilities,
  settings,
  printerTransport,
  connectingPrinter,
  printingNow,
  externalScannerName,
  scanLogs,
  onPairBluetoothPrinter,
  onPairSerialPrinter,
  onDisconnectPrinter,
  onPrintTestPage,
  onKickCashDrawer,
  onPairBleScanner,
  onPairSerialScanner,
  onDisconnectScanner,
  onSimulateScan,
  onUpdateSettings,
  onClose,
}) => {
  const [testCode, setTestCode] = useState('');
  const paperWidth = settings.printerPaperWidth ?? '80mm';

  return (
    <ModalSheet title="مركز البلوتوث والطابعات والباركود" onClose={onClose}>
      <div className="flex flex-col gap-3.5 min-w-0">
        {/* Thermal Printer Pairing Card */}
        <div className="rounded-2xl border border-[#D5DCFF] bg-[#F8F9FF] p-3.5 flex flex-col gap-2.5 min-w-0">
          <div className="flex items-center justify-between gap-2 min-w-0">
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#171B46] text-[#A5B4FC]">
                <Printer className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[13px] font-extrabold text-[#17182D] truncate">
                  الطابعة الحرارية (ESC/POS)
                </div>
                <div className="text-[11px] text-[#565A85] truncate">
                  {printerTransport
                    ? `متصل: ${printerTransport.name}`
                    : 'غير متصلة — يدعم طباعة الفواتير والباركود بالعربية'}
                </div>
              </div>
            </div>
            <span
              className={`rounded-xl px-2 py-0.5 text-[10px] font-extrabold shrink-0 ${
                printerTransport ? 'bg-[#E9F7EE] text-[#159447]' : 'bg-[#FFF5E8] text-[#D97706]'
              }`}
            >
              {printerTransport ? 'متصلة' : 'جاهزة للربط'}
            </span>
          </div>

          {/* Paper Size Toggle */}
          <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-white p-1 border border-[#E1E4FC]">
            {(['80mm', '58mm'] as const).map((w) => (
              <button
                key={w}
                type="button"
                onClick={() => onUpdateSettings({ printerPaperWidth: w })}
                className={`h-8 min-w-0 px-1 truncate rounded-lg text-[11px] sm:text-[11.5px] font-bold ${
                  paperWidth === w ? 'pos-gradient-primary text-white' : 'text-[#565A85]'
                }`}
              >
                ورق حراري {w}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={!capabilities.webBluetoothSupported || connectingPrinter}
              onClick={() => void onPairBluetoothPrinter()}
              className="h-10 min-w-0 px-2 rounded-xl bg-[#171B46] text-white text-[11px] sm:text-[12px] font-bold flex items-center justify-center gap-1.5 disabled:opacity-45"
            >
              <Bluetooth className="h-4 w-4 text-[#A5B4FC] shrink-0" />
              <span className="truncate">{connectingPrinter ? 'جاري الربط...' : 'ربط بلوتوث BLE'}</span>
            </button>
            <button
              type="button"
              disabled={!capabilities.webSerialSupported || connectingPrinter}
              onClick={() => void onPairSerialPrinter()}
              className="h-10 min-w-0 px-2 rounded-xl bg-[#EEF0FF] text-[#3155F5] text-[11px] sm:text-[12px] font-bold flex items-center justify-center gap-1.5 disabled:opacity-45"
            >
              <Usb className="h-4 w-4 shrink-0" />
              <span className="truncate">ربط USB / Serial</span>
            </button>
          </div>

          {!capabilities.webBluetoothSupported && !capabilities.webSerialSupported && (
            <div className="rounded-xl bg-[#FFF5E8] px-3 py-2 text-[10.5px] font-semibold text-[#9A5B13]">
              ملاحظة: متصفح Chrome أو Edge على Android/Windows مطلوب للربط المباشر عبر Web Bluetooth أو USB Serial، بينما الطباعة النظامية متاحة دائماً.
            </div>
          )}

          {printerTransport && (
            <div className="grid grid-cols-3 gap-1.5 pt-0.5">
              <button
                type="button"
                disabled={printingNow}
                onClick={() => void onPrintTestPage()}
                className="h-9 min-w-0 px-1 rounded-xl bg-[#E9F7EE] text-[#159447] text-[10.5px] sm:text-[11px] font-bold flex items-center justify-center gap-1"
              >
                <Printer className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">اختبار طباعة</span>
              </button>
              <button
                type="button"
                onClick={() => void onKickCashDrawer()}
                className="h-9 min-w-0 px-1 rounded-xl bg-[#EEF0FF] text-[#3155F5] text-[10.5px] sm:text-[11px] font-bold flex items-center justify-center gap-1"
              >
                <DollarSign className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">فتح الدرج</span>
              </button>
              <button
                type="button"
                onClick={() => void onDisconnectPrinter()}
                className="h-9 min-w-0 px-1 rounded-xl bg-[#FFF5F5] text-[#ED4545] text-[10.5px] sm:text-[11px] font-bold truncate"
              >
                قطع الاتصال
              </button>
            </div>
          )}

          {/* Auto print & cash drawer options */}
          <div className="flex flex-col gap-1.5 pt-1 border-t border-[#E1E4FC]">
            <label className="flex items-center justify-between gap-2 text-[11.5px] font-semibold text-[#565A85] cursor-pointer">
              <span className="min-w-0 flex-1">طباعة تلقائية عند إتمام البيع (إن كانت الطابعة متصلة)</span>
              <input
                type="checkbox"
                checked={Boolean(settings.autoPrintOnSale)}
                onChange={(e) => onUpdateSettings({ autoPrintOnSale: e.target.checked })}
                className="h-4 w-4 accent-[#633BFA] shrink-0"
              />
            </label>
            <label className="flex items-center justify-between gap-2 text-[11.5px] font-semibold text-[#565A85] cursor-pointer">
              <span className="min-w-0 flex-1">إرسال أمر فتح درج النقدية مع الطباعة</span>
              <input
                type="checkbox"
                checked={Boolean(settings.openCashDrawerOnPrint)}
                onChange={(e) => onUpdateSettings({ openCashDrawerOnPrint: e.target.checked })}
                className="h-4 w-4 accent-[#633BFA] shrink-0"
              />
            </label>
          </div>
        </div>

        {/* External Barcode Scanner Card (HID + BLE + Serial) */}
        <div className="rounded-2xl border border-[#ECEEFF] bg-white p-3.5 flex flex-col gap-2.5 min-w-0">
          <div className="flex items-center justify-between gap-2 min-w-0">
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F5F3FF] text-[#633BFA]">
                <ScanBarcode className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[13px] font-extrabold text-[#17182D] truncate">
                  قارئ الباركود الخارجي
                </div>
                <div className="text-[11px] text-[#565A85] truncate">
                  {externalScannerName
                    ? `متصل: ${externalScannerName} + وضع HID`
                    : 'وضع HID اللاسلكي / USB نشط تلقائياً على مستوى النظام'}
                </div>
              </div>
            </div>
            <span className="rounded-xl bg-[#E9F7EE] px-2 py-0.5 text-[10px] font-extrabold text-[#159447] shrink-0">
              HID نشط
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={!capabilities.webBluetoothSupported}
              onClick={() => void onPairBleScanner()}
              className="h-9 min-w-0 px-2 rounded-xl bg-[#F5F3FF] text-[#633BFA] text-[11px] sm:text-[11.5px] font-bold flex items-center justify-center gap-1 disabled:opacity-45"
            >
              <Bluetooth className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">ماسح بلوتوث BLE</span>
            </button>
            <button
              type="button"
              disabled={!capabilities.webSerialSupported}
              onClick={() => void onPairSerialScanner()}
              className="h-9 min-w-0 px-2 rounded-xl bg-[#EEF0FF] text-[#3155F5] text-[11px] sm:text-[11.5px] font-bold flex items-center justify-center gap-1 disabled:opacity-45"
            >
              <Usb className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">ماسح Serial / COM</span>
            </button>
          </div>

          {externalScannerName && (
            <button
              type="button"
              onClick={() => void onDisconnectScanner()}
              className="h-8 min-w-0 px-2 truncate rounded-xl bg-[#FFF5F5] text-[#ED4545] text-[11px] font-bold"
            >
              فصل الماسح الخارجي ({externalScannerName})
            </button>
          )}

          <label className="flex items-center justify-between gap-2 text-[11.5px] font-semibold text-[#565A85] cursor-pointer">
            <span className="min-w-0 flex-1">صوت تأكيد عند مسح الباركود</span>
            <input
              type="checkbox"
              checked={settings.scannerBeepEnabled !== false}
              onChange={(e) => onUpdateSettings({ scannerBeepEnabled: e.target.checked })}
              className="h-4 w-4 accent-[#633BFA] shrink-0"
            />
          </label>

          {/* Scanner Live Test Box */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!testCode.trim()) return;
              onSimulateScan(testCode);
              setTestCode('');
            }}
            className="flex items-center gap-1.5 pt-1 min-w-0"
          >
            <input
              type="text"
              value={testCode}
              onChange={(e) => setTestCode(e.target.value)}
              placeholder="امسح باركود بالماسح أو أدخل رمزاً للاختبار..."
              className="flex-1 min-w-0 h-9 rounded-xl border border-[#E1E4FC] bg-[#F8F9FF] px-3 text-[12px] tabular-nums outline-none"
            />
            <button
              type="submit"
              className="h-9 px-3 rounded-xl pos-gradient-primary text-white text-[11.5px] font-bold shrink-0"
            >
              اختبار
            </button>
          </form>

          {scanLogs.length > 0 && (
            <div className="rounded-xl bg-[#F8F9FF] border border-[#ECEEFF] p-2 flex flex-col gap-1 max-h-32 overflow-y-auto pos-scroll min-w-0">
              <div className="text-[10px] font-bold text-[#8589B5]">آخر عمليات المسح</div>
              {scanLogs.slice(0, 6).map((log) => (
                <div
                  key={log.id}
                  className="flex items-center justify-between gap-2 text-[11px] tabular-nums min-w-0"
                >
                  <span className="font-bold text-[#17182D] truncate min-w-0">
                    {log.code}{' '}
                    <span className="text-[9.5px] font-normal text-[#8589B5]">({log.source})</span>
                  </span>
                  <span
                    className={`font-bold shrink-0 ${
                      log.matched ? 'text-[#159447]' : 'text-[#ED4545]'
                    }`}
                  >
                    {log.matched ? 'مطابق' : 'غير مسجل'} · {log.time}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </ModalSheet>
  );
};
