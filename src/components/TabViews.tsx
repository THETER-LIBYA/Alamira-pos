import React, { useMemo, useState } from 'react';
import { ItemCardPanel } from './ItemCardPanel';
import {
  ArrowDownLeft,
  Banknote,
  BarChart3,
  CheckCircle2,
  CreditCard,
  Download,
  Edit3,
  FileText,
  Layers,
  Phone,
  Printer,
  RotateCcw,
  Scale,
  Search,
  Trash2,
  TrendingUp,
  User,
  UserPlus,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import {
  calculateInvoiceTotals,
  calculateProductProfitAnalytics,
  FinancialSummary,
  formatMoney,
} from '../hooks/usePosStore';
import {
  AccountVoucher,
  Customer,
  DamagedRecord,
  Invoice,
  PaymentMethod,
  Product,
  PurchaseRecord,
  ReturnRecord,
  Supplier,
} from '../types/pos';
import { PersistedState } from '../utils/posEngine';

const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  cash: 'نقدي',
  bank: 'مصرفي',
  card: 'بطاقة',
  credit: 'آجل',
};

/* 1. Customers Tab (KPI Summary + Statement + Quick Receipt Collection + Full CRUD) */
export const CustomersTabView: React.FC<{
  customers: Customer[];
  completedInvoices: Invoice[];
  returns: ReturnRecord[];
  vouchers: AccountVoucher[];
  taxEnabled: boolean;
  selectedCustomerId: string | null;
  onAddCustomer: (name: string, phone: string, city?: string) => Customer;
  onUpdateCustomer: (id: string, patch: Partial<Customer>) => void;
  onDeleteCustomer: (id: string) => void;
  onCollectPayment: (customer: Customer, amount: number, note: string) => void;
  onSelectForSale: (customer: Customer) => void;
  onViewReceipt: (inv: Invoice) => void;
}> = ({
  customers,
  completedInvoices,
  returns,
  vouchers,
  taxEnabled,
  selectedCustomerId,
  onAddCustomer,
  onUpdateCustomer,
  onDeleteCustomer,
  onCollectPayment,
  onSelectForSale,
  onViewReceipt,
}) => {
  const [query, setQuery] = useState('');
  const [balanceFilter, setBalanceFilter] = useState<'all' | 'debt' | 'clear'>('all');
  const [showAdd, setShowAdd] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editCity, setEditCity] = useState('');
  const [editBalance, setEditBalance] = useState('');

  // Quick Payment Collection & Account Statement Modal
  const [collectTarget, setCollectTarget] = useState<Customer | null>(null);
  const [collectAmt, setCollectAmt] = useState('');
  const [collectNote, setCollectNote] = useState('سداد دفعة من الحساب الآجل');
  const [statementCustomer, setStatementCustomer] = useState<Customer | null>(null);

  const summary = useMemo(() => {
    const totalReceivables = customers.reduce((s, c) => s + c.balance, 0);
    const totalSales = customers.reduce((s, c) => s + c.totalPurchases, 0);
    const debtorsCount = customers.filter((c) => c.balance > 0).length;
    return { totalReceivables, totalSales, debtorsCount };
  }, [customers]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return customers.filter((c) => {
      const fOk =
        balanceFilter === 'all' ||
        (balanceFilter === 'debt' ? c.balance > 0 : c.balance === 0);
      const qOk =
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        (c.city ?? '').toLowerCase().includes(q);
      return fOk && qOk;
    });
  }, [customers, query, balanceFilter]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim()) return;
    onAddCustomer(name, phone, city);
    setName('');
    setPhone('');
    setCity('');
    setShowAdd(false);
  };

  const startEdit = (c: Customer) => {
    setEditingId(c.id);
    setEditName(c.name);
    setEditPhone(c.phone);
    setEditCity(c.city ?? '');
    setEditBalance(String(c.balance));
  };

  const handleSaveEdit = (e: React.FormEvent, id: string) => {
    e.preventDefault();
    if (!editName.trim() || !editPhone.trim()) return;
    onUpdateCustomer(id, {
      name: editName.trim(),
      phone: editPhone.trim(),
      city: editCity.trim() || 'طرابلس',
      balance: Math.max(0, parseFloat(editBalance) || 0),
    });
    setEditingId(null);
  };

  const statementData = useMemo(() => {
    if (!statementCustomer) return null;
    const custInvoices = completedInvoices.filter((i) => i.customerId === statementCustomer.id);
    const custReceipts = vouchers.filter(
      (v) => v.type === 'receipt' && v.customerId === statementCustomer.id
    );
    const custReturns = returns.filter((r) => r.customerId === statementCustomer.id);
    const paidAtSale = custInvoices.reduce(
      (s, inv) => s + calculateInvoiceTotals(inv, taxEnabled).paidAmount,
      0
    );
    const receiptsTotal = custReceipts.reduce((s, r) => s + r.amount, 0);
    const creditReturnsTotal = custReturns.reduce((s, r) => s + (r.creditReduced ?? 0), 0);
    return { custInvoices, custReceipts, custReturns, paidAtSale, receiptsTotal, creditReturnsTotal };
  }, [statementCustomer, completedInvoices, vouchers, returns, taxEnabled]);

  return (
    <div className="flex flex-col gap-3 px-3 sm:px-5 pt-3.5 pb-6 min-w-0 w-full">
      {/* Executive Customer Receivables Card */}
      <div className="pos-gradient-total rounded-2xl p-4 text-white pos-purple-shadow min-w-0">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[11.5px] text-[#DCD7FF] truncate">إجمالي ذمم العملاء (المستحق)</div>
            <div className="mt-0.5 text-[22px] sm:text-[23px] font-extrabold tabular-nums">
              {formatMoney(summary.totalReceivables)} د.ل
            </div>
          </div>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white/15">
            <Users className="h-5 w-5 text-white" />
          </div>
        </div>
        <div className="mt-2.5 grid grid-cols-3 gap-1.5 sm:gap-2 text-[11px] min-w-0">
          <div className="rounded-xl bg-white/10 px-2 py-1.5 min-w-0">
            <div className="text-[#D4CEFF] truncate">إجمالي العملاء</div>
            <div className="font-extrabold tabular-nums text-[12.5px] sm:text-[13px] truncate">{customers.length}</div>
          </div>
          <div className="rounded-xl bg-white/10 px-2 py-1.5 min-w-0">
            <div className="text-[#D4CEFF] truncate">عملاء آجل</div>
            <div className="font-extrabold tabular-nums text-[12.5px] sm:text-[13px] text-[#FCD34D] truncate">
              {summary.debtorsCount}
            </div>
          </div>
          <div className="rounded-xl bg-white/10 px-2 py-1.5 min-w-0">
            <div className="text-[#D4CEFF] truncate">حجم المشتريات</div>
            <div className="font-extrabold tabular-nums text-[12.5px] sm:text-[13px] text-[#9AF5BD] truncate">
              {formatMoney(summary.totalSales)}
            </div>
          </div>
        </div>
      </div>

      {/* Search + Add Customer */}
      <div className="flex items-center gap-2 min-w-0">
        <div className="flex-1 min-w-0 bg-white rounded-[18px] h-11 px-3 border border-[#E1E4FC] pos-card-shadow flex items-center gap-2">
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
          onClick={() => setShowAdd((v) => !v)}
          className="pos-gradient-primary pos-purple-shadow h-11 px-3 sm:px-3.5 rounded-[16px] text-white text-[12px] sm:text-[12.5px] font-bold flex items-center gap-1.5 shrink-0 whitespace-nowrap"
        >
          <UserPlus className="h-4 w-4 shrink-0" />
          <span>إضافة عميل</span>
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="grid grid-cols-3 gap-1.5 rounded-2xl bg-white p-1 border border-[#E1E4FC]">
        {[
          { id: 'all' as const, label: `الكل (${customers.length})` },
          { id: 'debt' as const, label: `مدين (${summary.debtorsCount})` },
          { id: 'clear' as const, label: `خالص (${customers.length - summary.debtorsCount})` },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setBalanceFilter(tab.id)}
            className={`h-8 rounded-xl text-[11.5px] font-bold transition-colors ${
              balanceFilter === tab.id
                ? 'pos-gradient-primary text-white shadow-xs'
                : 'text-[#565A85] hover:bg-[#F8F9FF]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {showAdd && (
        <form
          onSubmit={handleCreate}
          className="bg-white rounded-[20px] p-3.5 border border-[#E1E4FC] pos-card-shadow flex flex-col gap-2.5"
        >
          <div className="text-[13.5px] font-bold text-[#17182D]">بيانات العميل الجديد</div>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="الاسم الكامل"
            className="h-10 rounded-xl border border-[#E1E4FC] bg-[#F8F9FF] px-3 text-[13px] outline-none"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="رقم الهاتف"
              className="h-10 rounded-xl border border-[#E1E4FC] bg-[#F8F9FF] px-3 text-[13px] tabular-nums outline-none"
            />
            <input
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="المدينة"
              className="h-10 rounded-xl border border-[#E1E4FC] bg-[#F8F9FF] px-3 text-[13px] outline-none"
            />
          </div>
          <button
            type="submit"
            className="h-10 rounded-xl pos-gradient-primary text-white text-[13px] font-bold"
          >
            حفظ العميل
          </button>
        </form>
      )}

      {/* Customer Cards List */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
        {filtered.length === 0 ? (
          <div className="md:col-span-2 bg-white rounded-2xl p-6 border border-[#E2E5F8] text-center text-[13px] text-[#7C81AC]">
            {customers.length === 0
              ? 'لا يوجد عملاء مسجلون بعد — أضف عميلك الأول من زر "إضافة عميل"'
              : 'لا يوجد عملاء مطابقون للبحث'}
          </div>
        ) : (
          filtered.map((c) =>
            editingId === c.id ? (
              <form
                key={c.id}
                onSubmit={(e) => handleSaveEdit(e, c.id)}
                className="bg-white rounded-[20px] p-3.5 border border-[#633BFA] pos-card-shadow flex flex-col gap-2"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[13px] font-bold text-[#633BFA]">تعديل بيانات العميل</span>
                  <button
                    type="button"
                    onClick={() => setEditingId(null)}
                    className="h-7 w-7 rounded-full bg-[#F1F2FF] flex items-center justify-center text-[#565A85]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  placeholder="الاسم"
                  className="h-9 rounded-xl border border-[#E1E4FC] bg-[#F8F9FF] px-3 text-[13px] outline-none"
                />
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                  <input
                    type="tel"
                    required
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                    placeholder="الهاتف"
                    className="h-9 min-w-0 w-full rounded-xl border border-[#E1E4FC] bg-[#F8F9FF] px-2.5 text-[12px] tabular-nums outline-none"
                  />
                  <input
                    type="text"
                    value={editCity}
                    onChange={(e) => setEditCity(e.target.value)}
                    placeholder="المدينة"
                    className="h-9 min-w-0 w-full rounded-xl border border-[#E1E4FC] bg-[#F8F9FF] px-2.5 text-[12px] outline-none"
                  />
                  <input
                    type="number"
                    step="0.01"
                    value={editBalance}
                    onChange={(e) => setEditBalance(e.target.value)}
                    placeholder="الرصيد"
                    className="h-9 min-w-0 w-full rounded-xl border border-[#E1E4FC] bg-[#F8F9FF] px-2.5 text-[12px] font-bold tabular-nums outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="h-9 rounded-xl pos-gradient-primary text-white text-[12.5px] font-bold"
                >
                  حفظ التعديلات
                </button>
              </form>
            ) : (
              <div
                key={c.id}
                className={`bg-white rounded-[20px] p-3 border pos-card-shadow flex flex-col gap-2.5 ${
                  c.id === selectedCustomerId ? 'border-[#633BFA]' : 'border-[#E1E4FC]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#EEF0FF] text-[#633BFA]">
                      <User className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[13.5px] font-bold text-[#17182D] truncate">
                        {c.name}
                      </div>
                      <div className="text-[11px] text-[#8589B5] flex items-center gap-1.5 tabular-nums flex-wrap">
                        <span className="inline-flex items-center gap-1">
                          <Phone className="h-3 w-3" />
                          {c.phone}
                        </span>
                        {c.city && (
                          <>
                            <span>·</span>
                            <span>{c.city}</span>
                          </>
                        )}
                        <span>·</span>
                        <span>مشتريات {formatMoney(c.totalPurchases)} د.ل</span>
                      </div>
                    </div>
                  </div>
                  <div className="text-left shrink-0">
                    {c.balance > 0 ? (
                      <span className="inline-block rounded-xl bg-[#FFF5E8] px-2.5 py-1 text-[11px] font-extrabold text-[#D97706] tabular-nums">
                        آجل: {formatMoney(c.balance)} د.ل
                      </span>
                    ) : (
                      <span className="inline-block rounded-xl bg-[#E9F7EE] px-2.5 py-1 text-[11px] font-bold text-[#159447]">
                        خالص
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-1.5 border-t border-[#F1F2FF] pt-2">
                  <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                    <button
                      type="button"
                      onClick={() => onSelectForSale(c)}
                      className="rounded-xl bg-[#EEF0FF] px-2.5 py-1.5 text-[11px] sm:text-[11.5px] font-bold text-[#3155F5] hover:bg-[#E1E5FF] whitespace-nowrap"
                    >
                      تحديد للبيع
                    </button>
                    <button
                      type="button"
                      onClick={() => setStatementCustomer(c)}
                      className="rounded-xl bg-[#F5F3FF] px-2.5 py-1.5 text-[11px] sm:text-[11.5px] font-bold text-[#633BFA] flex items-center gap-1 whitespace-nowrap"
                    >
                      <Scale className="h-3.5 w-3.5 shrink-0" />
                      <span>كشف حساب</span>
                    </button>
                    {c.balance > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setCollectTarget(c);
                          setCollectAmt(formatMoney(c.balance));
                        }}
                        className="rounded-xl bg-[#E9F7EE] px-2.5 py-1.5 text-[11px] sm:text-[11.5px] font-bold text-[#159447] flex items-center gap-1 whitespace-nowrap"
                      >
                        <ArrowDownLeft className="h-3.5 w-3.5 shrink-0" />
                        <span>تحصيل</span>
                      </button>
                    )}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => startEdit(c)}
                      aria-label={`تعديل ${c.name}`}
                      className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#F4F5FF] text-[#633BFA]"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteCustomer(c.id)}
                      aria-label={`حذف ${c.name}`}
                      className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#FFF5F5] text-[#ED4545]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            )
          )
        )}
      </div>

      {/* Quick Payment Collection Sheet */}
      {collectTarget && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#17182D]/45 backdrop-blur-[2px] p-0 sm:p-4"
          onClick={() => setCollectTarget(null)}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => {
              e.preventDefault();
              const amt = Math.max(0.01, parseFloat(collectAmt) || 0);
              onCollectPayment(collectTarget, amt, collectNote);
              setCollectTarget(null);
            }}
            className="w-full max-w-[430px] max-h-[90dvh] overflow-y-auto overflow-x-hidden min-w-0 rounded-t-[26px] sm:rounded-[26px] bg-white border border-[#E1E4FC] p-4 flex flex-col gap-3 shadow-2xl"
          >
            <div className="mx-auto h-1 w-10 rounded-full bg-[#D5D8F0] sm:hidden" aria-hidden="true" />
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[15px] font-extrabold text-[#17182D] truncate min-w-0">
                تحصيل دفعة نقدية — {collectTarget.name}
              </h3>
              <button
                type="button"
                onClick={() => setCollectTarget(null)}
                className="h-8 w-8 rounded-full bg-[#F1F2FF] flex items-center justify-center"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="rounded-2xl bg-[#FFF5E8] p-3 flex justify-between text-[12.5px]">
              <span className="text-[#565A85] font-semibold">الرصيد المستحق حالياً</span>
              <span className="font-extrabold text-[#D97706] tabular-nums">
                {formatMoney(collectTarget.balance)} د.ل
              </span>
            </div>
            <div>
              <label className="block text-[11.5px] font-semibold text-[#565A85] mb-1">
                المبلغ المحصل (د.ل) — يُرحل تلقائياً لدرج النقدية
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={collectAmt}
                onChange={(e) => setCollectAmt(e.target.value)}
                className="w-full h-11 rounded-2xl border border-[#E1E4FC] bg-[#F8F9FF] px-3 text-[16px] font-bold tabular-nums outline-none"
              />
            </div>
            <input
              type="text"
              value={collectNote}
              onChange={(e) => setCollectNote(e.target.value)}
              placeholder="ملاحظة السند..."
              className="h-10 rounded-2xl border border-[#E1E4FC] bg-[#F8F9FF] px-3 text-[13px] outline-none"
            />
            <button
              type="submit"
              className="h-11 rounded-2xl pos-gradient-primary text-white text-[13.5px] font-bold"
            >
              اعتماد إيصال القبض وتسوية الرصيد
            </button>
          </form>
        </div>
      )}

      {/* Customer Account Statement Modal */}
      {statementCustomer && statementData && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#17182D]/45 backdrop-blur-[2px] p-0 sm:p-4"
          onClick={() => setStatementCustomer(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[430px] max-h-[88dvh] min-w-0 rounded-t-[26px] sm:rounded-[26px] bg-white border border-[#E1E4FC] flex flex-col overflow-hidden shadow-2xl"
          >
            <div className="pt-2.5 sm:hidden" aria-hidden="true">
              <div className="mx-auto h-1 w-10 rounded-full bg-[#D5D8F0]" />
            </div>
            <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-[#ECEEFF]">
              <div className="min-w-0 flex-1">
                <h3 className="text-[15px] font-extrabold text-[#17182D] truncate">
                  كشف حساب: {statementCustomer.name}
                </h3>
                <div className="text-[11px] text-[#8589B5] tabular-nums truncate">
                  {statementCustomer.phone} · {statementCustomer.city ?? 'ليبيا'}
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="h-8 px-2.5 rounded-xl bg-[#EEF0FF] text-[#3155F5] text-[11px] font-bold flex items-center gap-1"
                >
                  <Printer className="h-3.5 w-3.5" /> طباعة
                </button>
                <button
                  type="button"
                  onClick={() => setStatementCustomer(null)}
                  className="h-8 w-8 rounded-full bg-[#F1F2FF] flex items-center justify-center"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="p-4 overflow-y-auto pos-scroll flex flex-col gap-3">
              <div className="grid grid-cols-2 gap-2 text-center">
                <div className="rounded-2xl bg-[#F8F9FF] border border-[#ECEEFF] p-2">
                  <div className="text-[10.5px] text-[#8589B5]">إجمالي المشتريات</div>
                  <div className="text-[13px] font-extrabold text-[#17182D] tabular-nums">
                    {formatMoney(statementCustomer.totalPurchases)}
                  </div>
                </div>
                <div className="rounded-2xl bg-[#EEF2FF] p-2">
                  <div className="text-[10.5px] text-[#3155F5]">المدفوع بالفواتير</div>
                  <div className="text-[13px] font-extrabold text-[#3155F5] tabular-nums">
                    {formatMoney(statementData.paidAtSale)}
                  </div>
                </div>
                <div className="rounded-2xl bg-[#E9F7EE] p-2">
                  <div className="text-[10.5px] text-[#159447]">سندات القبض والمرتجع</div>
                  <div className="text-[13px] font-extrabold text-[#159447] tabular-nums">
                    {formatMoney(statementData.receiptsTotal + statementData.creditReturnsTotal)}
                  </div>
                </div>
                <div className="rounded-2xl bg-[#FFF5E8] p-2">
                  <div className="text-[10.5px] text-[#D97706]">الرصيد المتبقي</div>
                  <div className="text-[13px] font-extrabold text-[#D97706] tabular-nums">
                    {formatMoney(statementCustomer.balance)}
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <div className="text-[12px] font-bold text-[#565A85]">
                  حركات العميل ({statementData.custInvoices.length + statementData.custReceipts.length + statementData.custReturns.length})
                </div>
                {statementData.custInvoices.length === 0 &&
                  statementData.custReceipts.length === 0 &&
                  statementData.custReturns.length === 0 && (
                    <div className="rounded-2xl border border-[#ECEEFF] p-4 text-center text-[12px] text-[#8589B5]">
                      لا توجد حركات مسجلة لهذا العميل حتى الآن
                    </div>
                  )}
                {statementData.custInvoices.map((inv) => {
                  const t = calculateInvoiceTotals(inv, taxEnabled);
                  return (
                    <button
                      key={inv.id}
                      type="button"
                      onClick={() => {
                        setStatementCustomer(null);
                        onViewReceipt(inv);
                      }}
                      className="flex items-center justify-between rounded-2xl border border-[#ECEEFF] p-2.5 text-right hover:bg-[#F8F9FF]"
                    >
                      <div>
                        <div className="text-[12.5px] font-bold text-[#17182D] tabular-nums">
                          فاتورة {inv.number} ({PAYMENT_LABELS[inv.paymentMethod]})
                        </div>
                        <div className="text-[10.5px] text-[#8589B5]">
                          {inv.date} · مدفوع {formatMoney(t.paidAmount)} · متبقي {formatMoney(t.remainingAmount)}
                        </div>
                      </div>
                      <span className="text-[12.5px] font-extrabold text-[#3155F5] tabular-nums">
                        {formatMoney(t.grandTotal)} د.ل
                      </span>
                    </button>
                  );
                })}
                {statementData.custReceipts.map((v) => (
                  <div
                    key={v.id}
                    className="flex items-center justify-between rounded-2xl border border-[#E9F7EE] bg-[#F8FEFA] p-2.5"
                  >
                    <div>
                      <div className="text-[12.5px] font-bold text-[#159447] tabular-nums">
                        إيصال قبض {v.number}
                      </div>
                      <div className="text-[10.5px] text-[#8589B5]">
                        {v.date} · {v.note || 'تحصيل نقدي'}
                      </div>
                    </div>
                    <span className="text-[12.5px] font-extrabold text-[#159447] tabular-nums">
                      -{formatMoney(v.amount)} د.ل
                    </span>
                  </div>
                ))}
                {statementData.custReturns.map((r) => (
                  <div
                    key={r.id}
                    className="flex items-center justify-between rounded-2xl border border-[#FEECEC] bg-[#FFF8F8] p-2.5"
                  >
                    <div>
                      <div className="text-[12.5px] font-bold text-[#ED4545] tabular-nums">
                        مرتجع لفاتورة {r.invoiceNumber}
                      </div>
                      <div className="text-[10.5px] text-[#8589B5]">
                        {r.date} · {r.reason}
                      </div>
                    </div>
                    <span className="text-[12.5px] font-extrabold text-[#ED4545] tabular-nums">
                      -{formatMoney(r.refundTotal)} د.ل
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

/* 2. Inventory Tab (Full ERP Item Card + Stocktaking + Barcode + Reports) */
export const InventoryTabView: React.FC<{
  products: Product[];
  damagedRecords: DamagedRecord[];
  completedInvoices: Invoice[];
  purchases: PurchaseRecord[];
  storeName?: string;
  printerConnected?: boolean;
  onAdjustStock: (id: string, delta: number) => void;
  onApplyStocktaking: (counts: Record<string, number>) => void;
  onAddProduct: (data: Omit<Product, 'id'>) => Product;
  onUpdateProduct: (id: string, patch: Partial<Product>) => void;
  onDeleteProduct: (id: string) => void;
  onSelectForSale: (product: Product) => void;
  onGenerateMissingBarcodes?: () => number;
  onPrintBarcodeThermal?: (name: string, barcode: string, price: number) => void;
  onOpenStocktaking?: () => void;
}> = ({
  products,
  damagedRecords,
  completedInvoices,
  purchases,
  storeName,
  printerConnected,
  onAdjustStock,
  onApplyStocktaking,
  onAddProduct,
  onUpdateProduct,
  onDeleteProduct,
  onSelectForSale,
  onGenerateMissingBarcodes,
  onPrintBarcodeThermal,
  onOpenStocktaking,
}) => {
  return (
    <ItemCardPanel
      products={products}
      damagedRecords={damagedRecords}
      completedInvoices={completedInvoices}
      purchases={purchases}
      storeName={storeName}
      printerConnected={printerConnected}
      onAdjustStock={onAdjustStock}
      onApplyStocktaking={onApplyStocktaking}
      onAddProduct={onAddProduct}
      onUpdateProduct={onUpdateProduct}
      onDeleteProduct={onDeleteProduct}
      onSelectForSale={onSelectForSale}
      onGenerateMissingBarcodes={onGenerateMissingBarcodes}
      onPrintBarcodeThermal={onPrintBarcodeThermal}
      onOpenStocktaking={onOpenStocktaking}
    />
  );
};

/* 3. Reports & Deep Profit Analytics Tab */
export const ReportsTabView: React.FC<{
  fullState: PersistedState;
  financialSummary: FinancialSummary;
  onViewReceipt: (invoice: Invoice) => void;
  onDeleteInvoice: (invoiceId: string) => void;
}> = ({ fullState, financialSummary, onViewReceipt, onDeleteInvoice }) => {
  const { completedInvoices, returns, purchases, suppliers, settings } = fullState;
  const taxEnabled = settings.taxEnabled;
  const canViewProfits = settings.canViewProfits !== false;
  const canViewFinancials = settings.canViewFinancials !== false;

  const [reportTab, setReportTab] = useState<'sales' | 'products' | 'purchases'>('sales');
  const [methodFilter, setMethodFilter] = useState<PaymentMethod | 'all'>('all');
  const [searchText, setSearchText] = useState('');

  const effectiveTab =
    (reportTab === 'products' && !canViewProfits) ||
    (reportTab === 'purchases' && !canViewFinancials)
      ? 'sales'
      : reportTab;

  const stats = useMemo(() => {
    const byMethod: Record<PaymentMethod, number> = {
      cash: 0,
      bank: 0,
      card: 0,
      credit: 0,
    };

    for (const inv of completedInvoices) {
      const t = calculateInvoiceTotals(inv, taxEnabled);
      if (inv.paymentMethod === 'credit') {
        byMethod.credit += t.grandTotal;
      } else {
        byMethod[inv.paymentMethod] += t.paidAmount;
        if (t.remainingAmount > 0) {
          byMethod.credit += t.remainingAmount;
        }
      }
    }

    return { byMethod };
  }, [completedInvoices, taxEnabled]);

  const profitAnalytics = useMemo(
    () => calculateProductProfitAnalytics(fullState),
    [fullState]
  );

  const filteredInvoices = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return completedInvoices.filter((inv) => {
      const mOk = methodFilter === 'all' || inv.paymentMethod === methodFilter;
      const qOk =
        !q ||
        inv.number.toLowerCase().includes(q) ||
        (inv.customerName ?? 'عميل نقدي').toLowerCase().includes(q);
      return mOk && qOk;
    });
  }, [completedInvoices, methodFilter, searchText]);

  const exportCsv = () => {
    const header = ['رقم الفاتورة', 'التاريخ', 'الوقت', 'العميل', 'طريقة الدفع', 'الإجمالي', 'الحالة'];
    const rows = filteredInvoices.map((inv) => {
      const t = calculateInvoiceTotals(inv, taxEnabled);
      return [
        inv.number,
        inv.date,
        inv.time,
        inv.customerName ?? 'عميل نقدي',
        PAYMENT_LABELS[inv.paymentMethod],
        formatMoney(t.grandTotal),
        inv.status === 'returned' ? 'مرتجع' : 'معتمدة',
      ];
    });
    const csv = '\uFEFF' + [header, ...rows].map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sales-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const visibleTabsCount = 1 + (canViewProfits ? 1 : 0) + (canViewFinancials ? 1 : 0);

  return (
    <div className="flex flex-col gap-3.5 px-3 sm:px-5 pt-3.5 pb-6 min-w-0 w-full">
      {/* Executive Financial Summary Hero */}
      <div className="pos-gradient-total rounded-2xl p-4 text-white pos-purple-shadow min-w-0">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="text-[12px] text-[#DFDBFF]">صافي المبيعات المعتمدة</div>
            <div className="mt-1 text-[24px] font-extrabold tabular-nums">
              {formatMoney(financialSummary.netSales)} د.ل
            </div>
            <div className="mt-1.5 flex items-center gap-2.5 text-[11px] text-[#D7D9FA] tabular-nums flex-wrap">
              {canViewProfits && (
                <>
                  <span>صافي الربح: {formatMoney(financialSummary.netProfit)} د.ل</span>
                  <span>·</span>
                </>
              )}
              <span>صافي الضريبة: {formatMoney(financialSummary.totalTax)} د.ل</span>
              <span>·</span>
              <span>الخصومات: {formatMoney(financialSummary.totalDiscounts)} د.ل</span>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => window.print()}
              aria-label="طباعة التقرير"
              className="rounded-xl bg-white/15 p-2 text-white hover:bg-white/25"
            >
              <Printer className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={exportCsv}
              className="rounded-xl bg-white/15 px-3 py-2 text-[11.5px] font-bold text-white flex items-center gap-1.5 hover:bg-white/25"
            >
              <Download className="h-3.5 w-3.5" />
              <span>CSV</span>
            </button>
          </div>
        </div>
      </div>

      {/* Sub-Tabs Filtered by Permissions */}
      <div
        className={`grid gap-1.5 rounded-2xl bg-white p-1 border border-[#E1E4FC] pos-card-shadow min-w-0 ${
          visibleTabsCount === 3
            ? 'grid-cols-3'
            : visibleTabsCount === 2
            ? 'grid-cols-2'
            : 'grid-cols-1'
        }`}
      >
        <button
          type="button"
          onClick={() => setReportTab('sales')}
          className={`h-9 min-w-0 px-1.5 rounded-xl text-[11px] sm:text-[11.5px] font-bold flex items-center justify-center gap-1 ${
            effectiveTab === 'sales' ? 'pos-gradient-primary text-white' : 'text-[#565A85]'
          }`}
        >
          <FileText className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">المبيعات</span>
        </button>
        {canViewProfits && (
          <button
            type="button"
            onClick={() => setReportTab('products')}
            className={`h-9 min-w-0 px-1.5 rounded-xl text-[11px] sm:text-[11.5px] font-bold flex items-center justify-center gap-1 ${
              effectiveTab === 'products' ? 'pos-gradient-primary text-white' : 'text-[#565A85]'
            }`}
          >
            <TrendingUp className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">أرباح الأصناف</span>
          </button>
        )}
        {canViewFinancials && (
          <button
            type="button"
            onClick={() => setReportTab('purchases')}
            className={`h-9 min-w-0 px-1.5 rounded-xl text-[11px] sm:text-[11.5px] font-bold flex items-center justify-center gap-1 ${
              effectiveTab === 'purchases' ? 'pos-gradient-primary text-white' : 'text-[#565A85]'
            }`}
          >
            <BarChart3 className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">المشتريات والمالية</span>
          </button>
        )}
      </div>

      {effectiveTab === 'sales' && (
        <>
          {/* Payment Method Breakdown */}
          <div className="bg-white rounded-2xl p-3.5 border border-[#E2E5F8] pos-card-shadow">
            <h3 className="text-[14px] font-bold text-[#17182D] mb-2.5">توزيع طرق الدفع</h3>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
              {(Object.keys(PAYMENT_LABELS) as PaymentMethod[]).map((method) => (
                <button
                  key={method}
                  type="button"
                  onClick={() => setMethodFilter((cur) => (cur === method ? 'all' : method))}
                  className={`rounded-2xl border p-2.5 flex items-center justify-between transition-colors ${
                    methodFilter === method
                      ? 'border-[#633BFA] bg-[#F5F3FF]'
                      : 'border-[#ECEEFF] bg-[#F8F9FF]'
                  }`}
                >
                  <span className="flex items-center gap-1.5 text-[12px] font-semibold text-[#565A85]">
                    {method === 'cash' ? (
                      <Banknote className="h-4 w-4 text-[#159447]" />
                    ) : (
                      <CreditCard className="h-4 w-4 text-[#633BFA]" />
                    )}
                    {PAYMENT_LABELS[method]}
                  </span>
                  <span className="text-[12.5px] font-extrabold text-[#17182D] tabular-nums">
                    {formatMoney(stats.byMethod[method])} د.ل
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Returns History */}
          {returns.length > 0 && (
            <div className="bg-white rounded-[20px] p-3.5 border border-[#E1E4FC] pos-card-shadow">
              <h3 className="text-[14px] font-bold text-[#17182D] mb-2.5">
                سجل المرتجعات ({returns.length})
              </h3>
              <div className="flex flex-col gap-2">
                {returns.map((r) => (
                  <div
                    key={r.id}
                    className="rounded-2xl border border-[#FEECEC] bg-[#FFF9F9] p-2.5 flex items-center justify-between"
                  >
                    <div className="flex items-center gap-2">
                      <RotateCcw className="h-4 w-4 text-[#ED4545]" />
                      <div>
                        <div className="text-[12.5px] font-bold text-[#17182D] tabular-nums">
                          فاتورة {r.invoiceNumber}
                        </div>
                        <div className="text-[11px] text-[#8589B5]">{r.reason}</div>
                      </div>
                    </div>
                    <span className="text-[12.5px] font-bold text-[#ED4545] tabular-nums">
                      -{formatMoney(r.refundTotal)} د.ل
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Invoice Ledger with Search & Void */}
          <div className="bg-white rounded-[20px] p-3.5 border border-[#E1E4FC] pos-card-shadow">
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <h3 className="text-[14px] font-bold text-[#17182D]">
                سجل الفواتير ({filteredInvoices.length})
              </h3>
              {methodFilter !== 'all' && (
                <button
                  type="button"
                  onClick={() => setMethodFilter('all')}
                  className="text-[11px] font-bold text-[#633BFA]"
                >
                  إظهار الكل
                </button>
              )}
            </div>

            <div className="mb-2.5 flex items-center gap-2 h-10 rounded-xl border border-[#E1E4FC] bg-[#F8F9FF] px-3">
              <Search className="h-4 w-4 text-[#8589B5]" />
              <input
                type="text"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="بحث برقم الفاتورة أو اسم العميل..."
                className="w-full bg-transparent text-[12.5px] outline-none"
              />
            </div>

            <div className="flex flex-col gap-2">
              {filteredInvoices.length === 0 ? (
                <div className="py-5 text-center text-[12px] text-[#8589B5]">
                  {completedInvoices.length === 0
                    ? 'لا توجد فواتير مبيعات معتمدة حتى الآن'
                    : 'لا توجد فواتير مطابقة للبحث أو طريقة الدفع'}
                </div>
              ) : (
                filteredInvoices.map((inv) => {
                  const t = calculateInvoiceTotals(inv, taxEnabled);
                  return (
                    <div
                      key={inv.id}
                      className="flex items-center justify-between rounded-2xl border border-[#ECEEFF] p-2.5 gap-2"
                    >
                      <button
                        type="button"
                        onClick={() => onViewReceipt(inv)}
                        className="flex-1 text-right min-w-0"
                      >
                        <div className="text-[13px] font-bold text-[#17182D] tabular-nums truncate">
                          {inv.number} · {inv.customerName ?? 'عميل نقدي'}{' '}
                          {inv.status === 'returned' && (
                            <span className="text-[#ED4545] text-[11px]">(مرتجع)</span>
                          )}
                        </div>
                        <div className="text-[11px] text-[#8589B5]">
                          {inv.date} · {inv.time} · {PAYMENT_LABELS[inv.paymentMethod]}
                        </div>
                      </button>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="text-[13px] font-bold text-[#633BFA] tabular-nums">
                          {formatMoney(t.grandTotal)} د.ل
                        </span>
                        <button
                          type="button"
                          onClick={() => onDeleteInvoice(inv.id)}
                          aria-label={`إلغاء وحذف الفاتورة ${inv.number}`}
                          className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#FFF5F5] text-[#ED4545] hover:bg-[#FEECEC]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </>
      )}

      {effectiveTab === 'products' && canViewProfits && (
        <>
          <div className="bg-white rounded-[20px] p-3.5 border border-[#E1E4FC] pos-card-shadow">
            <h3 className="text-[14px] font-bold text-[#17182D] mb-2.5 flex items-center gap-1.5">
              <Layers className="h-4 w-4 text-[#633BFA]" />
              <span>أرباح الأقسام والتصنيفات</span>
            </h3>
            {profitAnalytics.byCategory.length === 0 ? (
              <div className="py-4 text-center text-[12px] text-[#8589B5]">
                لا توجد مبيعات مسجلة لعرض التحليل
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                {profitAnalytics.byCategory.map((cat) => (
                  <div
                    key={cat.category}
                    className="rounded-2xl border border-[#ECEEFF] bg-[#F8F9FF] p-2.5 flex items-center justify-between"
                  >
                    <div>
                      <div className="text-[13px] font-bold text-[#17182D]">{cat.category}</div>
                      <div className="text-[11px] text-[#8589B5] tabular-nums">
                        {cat.unitsSold} قطعة · إيراد {formatMoney(cat.revenue)} د.ل
                      </div>
                    </div>
                    <span className="text-[13px] font-extrabold text-[#159447] tabular-nums">
                      +{formatMoney(cat.profit)} د.ل
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white rounded-[20px] p-3.5 border border-[#E1E4FC] pos-card-shadow">
            <h3 className="text-[14px] font-bold text-[#17182D] mb-2.5">
              الأصناف الأكثر ربحية ({profitAnalytics.byProduct.length})
            </h3>
            <div className="flex flex-col gap-2">
              {profitAnalytics.byProduct.length === 0 ? (
                <div className="py-4 text-center text-[12px] text-[#8589B5]">
                  لا توجد أصناف مباعة لعرض الأرباح بعد
                </div>
              ) : (
                profitAnalytics.byProduct.map((p, idx) => (
                  <div
                    key={p.productId}
                    className="rounded-2xl border border-[#ECEEFF] p-2.5 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="h-7 w-7 rounded-xl bg-[#EEF0FF] text-[#633BFA] text-[12px] font-extrabold flex items-center justify-center shrink-0 tabular-nums">
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="text-[13px] font-bold text-[#17182D] truncate">{p.name}</div>
                        <div className="text-[11px] text-[#8589B5] tabular-nums">
                          مباع: {p.unitsSold} · تكلفة: {formatMoney(p.cogs)} · هامش {p.marginPct}%
                        </div>
                      </div>
                    </div>
                    <div className="text-left shrink-0">
                      <div className="text-[12.5px] font-extrabold text-[#159447] tabular-nums">
                        +{formatMoney(p.profit)} د.ل
                      </div>
                      <div className="text-[10.5px] text-[#8589B5] tabular-nums">
                        من {formatMoney(p.revenue)}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </>
      )}

      {effectiveTab === 'purchases' && canViewFinancials && (
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
            <div className="bg-white rounded-[20px] p-3 border border-[#E1E4FC] pos-card-shadow">
              <div className="text-[11px] text-[#8589B5] font-semibold">إجمالي المشتريات</div>
              <div className="mt-1 text-[17px] font-extrabold text-[#3155F5] tabular-nums">
                {formatMoney(financialSummary.totalPurchasesCost)} د.ل
              </div>
            </div>
            <div className="bg-white rounded-[20px] p-3 border border-[#E1E4FC] pos-card-shadow">
              <div className="text-[11px] text-[#8589B5] font-semibold">مستحقات الموردين</div>
              <div className="mt-1 text-[17px] font-extrabold text-[#ED4545] tabular-nums">
                {formatMoney(financialSummary.totalPayables)} د.ل
              </div>
            </div>
            <div className="bg-white rounded-[20px] p-3 border border-[#E1E4FC] pos-card-shadow">
              <div className="text-[11px] text-[#8589B5] font-semibold">قيمة المخزون الحالية</div>
              <div className="mt-1 text-[17px] font-extrabold text-[#159447] tabular-nums">
                {formatMoney(financialSummary.inventoryValuation)} د.ل
              </div>
            </div>
            <div className="bg-white rounded-[20px] p-3 border border-[#E1E4FC] pos-card-shadow">
              <div className="text-[11px] text-[#8589B5] font-semibold">رصيد الخزينة النقدي</div>
              <div className="mt-1 text-[17px] font-extrabold text-[#17182D] tabular-nums">
                {formatMoney(financialSummary.cashDrawerBalance)} د.ل
              </div>
            </div>
          </div>

          <div className="bg-white rounded-[20px] p-3.5 border border-[#E1E4FC] pos-card-shadow">
            <h3 className="text-[13.5px] font-bold text-[#17182D] mb-2 flex items-center gap-1.5">
              <Wallet className="h-4 w-4 text-[#633BFA]" />
              <span>أرصدة الموردين ({suppliers.length})</span>
            </h3>
            <div className="flex flex-col gap-2">
              {suppliers.length === 0 ? (
                <div className="py-4 text-center text-[12px] text-[#8589B5]">
                  لا يوجد موردون مسجلون حالياً
                </div>
              ) : (
                suppliers.map((s: Supplier) => (
                  <div
                    key={s.id}
                    className="flex items-center justify-between rounded-2xl border border-[#ECEEFF] p-2.5"
                  >
                    <div>
                      <div className="text-[13px] font-bold text-[#17182D]">{s.name}</div>
                      <div className="text-[11px] text-[#8589B5] tabular-nums">{s.phone}</div>
                    </div>
                    <span
                      className={`text-[12.5px] font-extrabold tabular-nums ${
                        s.balance > 0 ? 'text-[#ED4545]' : 'text-[#159447]'
                      }`}
                    >
                      {s.balance > 0 ? `${formatMoney(s.balance)} د.ل` : (
                        <span className="inline-flex items-center gap-1">
                          <CheckCircle2 className="h-3.5 w-3.5" /> خالص
                        </span>
                      )}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="bg-white rounded-[20px] p-3.5 border border-[#E1E4FC] pos-card-shadow">
            <h3 className="text-[13.5px] font-bold text-[#17182D] mb-2">
              أحدث فواتير التوريد ({purchases.length})
            </h3>
            <div className="flex flex-col gap-2">
              {purchases.length === 0 ? (
                <div className="py-4 text-center text-[12px] text-[#8589B5]">
                  لا توجد فواتير مشتريات مسجلة بعد
                </div>
              ) : (
                purchases.slice(0, 6).map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between rounded-2xl border border-[#ECEEFF] p-2.5"
                  >
                    <div>
                      <div className="text-[12.5px] font-bold text-[#17182D] tabular-nums">
                        {p.number} · {p.supplierName} {p.isReturn ? '(مرتجع)' : ''}
                      </div>
                      <div className="text-[11px] text-[#8589B5]">
                        {p.date} · {p.items.length} أصناف · مسدد {formatMoney(p.paidAmount)} د.ل
                      </div>
                    </div>
                    <span className="text-[12.5px] font-extrabold text-[#3155F5] tabular-nums">
                      {formatMoney(p.totalCost)} د.ل
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
