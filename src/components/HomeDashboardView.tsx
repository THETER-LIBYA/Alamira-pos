import React from 'react';
import {
  ArrowDownLeft,
  ArrowUpLeft,
  ArrowUpRight,
  Boxes,
  ClipboardCheck,
  ClipboardList,
  CreditCard,
  FilePlus2,
  FileText,
  Globe,
  Lock,
  PackageX,
  Printer,
  Receipt,
  ShoppingCart,
  Tag,
  TrendingDown,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import {
  calculateInvoiceTotals,
  canAccessSection,
  FinancialSummary,
  formatMoney,
} from '../hooks/usePosStore';
import { AppSection, CashierSettings, Invoice, Product } from '../types/pos';

interface HomeDashboardViewProps {
  activeInvoice: Invoice;
  savedDrafts: Invoice[];
  completedInvoices: Invoice[];
  products: Product[];
  financialSummary: FinancialSummary;
  settings?: CashierSettings;
  taxEnabled: boolean;
  taxRate?: number;
  onNavigate: (section: AppSection) => void;
  onLoadDraft: (id: string) => void;
  onViewReceipt: (inv: Invoice) => void;
}

export const HomeDashboardView: React.FC<HomeDashboardViewProps> = ({
  activeInvoice,
  savedDrafts,
  completedInvoices,
  products,
  financialSummary,
  settings,
  taxEnabled,
  taxRate = 0.15,
  onNavigate,
  onLoadDraft,
  onViewReceipt,
}) => {
  const canViewHome = settings?.canViewHomeDashboard !== false;
  const canViewProfits = settings?.canViewProfits !== false;
  const canViewFinancials = settings?.canViewFinancials !== false;
  const canManageInventory = settings?.canManageInventory !== false;
  const canManagePurchases = settings?.canManagePurchases !== false;

  if (!canViewHome) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 px-5 py-14 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#F5F3FF] text-[#633BFA] border border-[#DCD4FF]">
          <Lock className="h-7 w-7" />
        </div>
        <h2 className="text-[16px] font-extrabold text-[#17182D]">
          الشاشة الرئيسية مقيدة بصلاحيات الحساب
        </h2>
        <p className="text-[12.5px] text-[#565A85] max-w-[300px] leading-relaxed">
          تم تقييد عرض لوحة المعلومات والأرباح لهذا المستخدم من قِبل الإدارة. يمكنك المتابعة مباشرة لشاشة المبيعات.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('sales_invoice')}
          className="h-11 px-6 rounded-2xl pos-gradient-primary pos-purple-shadow text-white text-[13px] font-bold flex items-center gap-2"
        >
          <ShoppingCart className="h-4 w-4" />
          <span>الانتقال لفاتورة المبيعات</span>
        </button>
      </div>
    );
  }

  const lowStockCount = products.filter((p) => p.stock <= 10).length;
  const isProfit = financialSummary.netProfit >= 0;

  const revenueBase = Math.max(financialSummary.netSalesExTax, 1);
  const cogsPct = Math.min(100, Math.round((financialSummary.netCogs / revenueBase) * 100));
  const expensesPct = Math.min(
    100 - cogsPct,
    Math.round(
      ((financialSummary.totalExpenses + financialSummary.totalDamagedLoss) / revenueBase) * 100
    )
  );
  const profitPct = Math.max(0, 100 - cogsPct - expensesPct);

  const quickActions = [
    {
      id: 'sales_invoice' as AppSection,
      label: 'فاتورة مبيعات',
      icon: ShoppingCart,
      color: 'text-[#633BFA] bg-[#F3EFFF]',
    },
    {
      id: 'online_orders' as AppSection,
      label: 'طلبات المتجر',
      icon: Globe,
      color: 'text-[#159447] bg-[#E9F7EE]',
    },
    {
      id: 'inventory_stocktaking' as AppSection,
      label: 'جرد المخزون',
      icon: ClipboardCheck,
      color: 'text-[#633BFA] bg-[#EEF0FF]',
    },
    {
      id: 'inventory_cards' as AppSection,
      label: 'بطاقة صنف',
      icon: ClipboardList,
      color: 'text-[#D97706] bg-[#FFF5E8]',
    },
    {
      id: 'purchases_invoice' as AppSection,
      label: 'فاتورة مشتريات',
      icon: FilePlus2,
      color: 'text-[#3155F5] bg-[#EEF2FF]',
    },
    {
      id: 'inventory_prices' as AppSection,
      label: 'تغيير الأسعار',
      icon: Tag,
      color: 'text-[#159447] bg-[#E9F7EE]',
    },
    {
      id: 'inventory_damaged' as AppSection,
      label: 'فاتورة تالف',
      icon: PackageX,
      color: 'text-[#ED4545] bg-[#FEECEC]',
    },
    {
      id: 'accounts_expenses' as AppSection,
      label: 'تسجيل مصاريف',
      icon: Receipt,
      color: 'text-[#F59A27] bg-[#FFF5E8]',
    },
    {
      id: 'accounts_receipt' as AppSection,
      label: 'إيصال قبض',
      icon: ArrowDownLeft,
      color: 'text-[#159447] bg-[#E9F7EE]',
    },
    {
      id: 'accounts_payment' as AppSection,
      label: 'إيصال دفع',
      icon: ArrowUpRight,
      color: 'text-[#ED4545] bg-[#FEECEC]',
    },
  ].filter((item) => !settings || canAccessSection(settings, item.id));

  return (
    <div className="flex flex-col gap-3.5 px-3 sm:px-5 pt-3.5 pb-6 min-w-0 w-full">
      {/* 1. Executive Profit & Loss Hero + Detailed P&L Statement */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-stretch min-w-0">
        {canViewProfits ? (
          <section aria-label="ملخص المبيعات والأرباح والخسائر" className="lg:col-span-7 min-w-0 flex">
            <div className="pos-gradient-invoice pos-purple-shadow rounded-2xl p-4 text-white min-w-0 w-full flex flex-col justify-between">
              <div className="flex items-start justify-between gap-2 min-w-0">
                <div className="min-w-0 flex-1">
                  <span className="text-[11.5px] font-medium text-[#DCD7FF] block truncate">
                    ملخص الأرباح والخسائر (الصافي الفعلي)
                  </span>
                  <div className="mt-1.5 flex items-baseline gap-1.5 flex-wrap">
                    <span className="text-[26px] sm:text-[28px] font-extrabold tabular-nums leading-none">
                      {formatMoney(Math.abs(financialSummary.netProfit))}
                    </span>
                    <span className="text-[13px] font-semibold text-[#DCD7FF]">د.ل</span>
                    <span
                      className={`mr-1 inline-flex items-center gap-1 rounded-xl px-2 py-0.5 text-[11px] font-bold ${
                        isProfit
                          ? 'bg-[#159447]/30 text-[#9AF5BD]'
                          : 'bg-[#ED4545]/35 text-[#FFC4C4]'
                      }`}
                    >
                      {isProfit ? (
                        <>
                          <TrendingUp className="h-3 w-3" />
                          ربح {financialSummary.profitMargin.toFixed(1)}%
                        </>
                      ) : (
                        <>
                          <TrendingDown className="h-3 w-3" />
                          خسارة
                        </>
                      )}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onNavigate('sales_invoice')}
                  className="rounded-xl bg-white px-3 py-2 text-[#633BFA] text-[12px] font-bold flex items-center gap-1.5 shadow-sm active:scale-95 transition-transform shrink-0"
                >
                  <ShoppingCart className="h-4 w-4" />
                  <span>نقطة البيع</span>
                </button>
              </div>

              <div className="mt-4">
                <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-white/15">
                  <div
                    style={{ width: `${cogsPct}%` }}
                    className="bg-[#60A5FA]"
                    title="تكلفة المبيعات"
                  />
                  <div
                    style={{ width: `${expensesPct}%` }}
                    className="bg-[#F59A27]"
                    title="المصاريف والتالف"
                  />
                  <div
                    style={{ width: `${profitPct}%` }}
                    className="bg-[#4ADE80]"
                    title="صافي الربح"
                  />
                </div>

                <div className="mt-2.5 grid grid-cols-3 gap-1.5 sm:gap-2 text-[11px] min-w-0">
                  <div className="rounded-xl bg-white/10 p-2 min-w-0">
                    <div className="text-[#D4CEFF] truncate">صافي المبيعات</div>
                    <div className="mt-0.5 text-[12px] sm:text-[13px] font-extrabold tabular-nums truncate">
                      {formatMoney(financialSummary.netSales)} د.ل
                    </div>
                  </div>
                  <div className="rounded-xl bg-white/10 p-2 min-w-0">
                    <div className="text-[#D4CEFF] truncate">تكلفة البضاعة</div>
                    <div className="mt-0.5 text-[12px] sm:text-[13px] font-extrabold tabular-nums text-[#93C5FD] truncate">
                      {formatMoney(financialSummary.netCogs)} د.ل
                    </div>
                  </div>
                  <div className="rounded-xl bg-white/10 p-2 min-w-0">
                    <div className="text-[#D4CEFF] truncate">مصاريف وتالف</div>
                    <div className="mt-0.5 text-[12px] sm:text-[13px] font-extrabold tabular-nums text-[#FCD34D] truncate">
                      {formatMoney(
                        financialSummary.totalExpenses + financialSummary.totalDamagedLoss
                      )}{' '}
                      د.ل
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>
        ) : (
          <section aria-label="ملخص التشغيل اليومي" className="lg:col-span-12 min-w-0">
            <div className="pos-gradient-invoice pos-purple-shadow rounded-2xl p-4 text-white">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[11.5px] font-medium text-[#DCD7FF]">
                    ملخص حركة المبيعات اليومية
                  </span>
                  <div className="mt-1 flex items-baseline gap-1.5">
                    <span className="text-[26px] font-extrabold tabular-nums leading-none">
                      {completedInvoices.length}
                    </span>
                    <span className="text-[13px] font-semibold text-[#DCD7FF]">فاتورة معتمدة</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onNavigate('sales_invoice')}
                  className="rounded-xl bg-white px-3 py-2 text-[#633BFA] text-[12px] font-bold flex items-center gap-1.5 shadow-sm active:scale-95 transition-transform shrink-0"
                >
                  <ShoppingCart className="h-4 w-4" />
                  <span>نقطة البيع</span>
                </button>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2 text-[11px]">
                <div className="rounded-xl bg-white/10 p-2">
                  <div className="text-[#D4CEFF]">إجمالي المبيعات</div>
                  <div className="mt-0.5 text-[13px] font-extrabold tabular-nums">
                    {formatMoney(financialSummary.netSales)} د.ل
                  </div>
                </div>
                <div className="rounded-xl bg-white/10 p-2">
                  <div className="text-[#D4CEFF]">المسودات المعلقة</div>
                  <div className="mt-0.5 text-[13px] font-extrabold tabular-nums">
                    {savedDrafts.length} مسودات
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        {canViewProfits && (
          <section aria-label="قائمة الدخل التفصيلية" className="lg:col-span-5 min-w-0 flex">
            <div className="bg-white rounded-2xl p-3.5 border border-[#E2E5F8] pos-card-shadow w-full">
              <div className="flex items-center justify-between mb-2">
                <h2 className="text-[14px] font-bold text-[#17182D]">قائمة الأرباح والخسائر</h2>
                <button
                  type="button"
                  onClick={() => onNavigate('reports')}
                  className="text-[11.5px] font-bold text-[#633BFA] flex items-center gap-0.5 hover:underline"
                >
                  <span>التفاصيل</span>
                  <ArrowUpLeft className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="divide-y divide-[#F1F2FF] text-[12px] sm:text-[12.5px]">
                <div className="flex items-center justify-between gap-2 py-1.5">
                  <span className="text-[#565A85] font-medium min-w-0">إجمالي المبيعات (شامل الضريبة)</span>
                  <span className="font-bold text-[#17182D] tabular-nums shrink-0">
                    {formatMoney(financialSummary.grossSales)} د.ل
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 py-1.5">
                  <span className="text-[#565A85] font-medium min-w-0">مرتجعات المبيعات</span>
                  <span className="font-bold text-[#ED4545] tabular-nums shrink-0">
                    -{formatMoney(financialSummary.totalReturns)} د.ل
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 py-1.5">
                  <span className="text-[#565A85] font-medium min-w-0">
                    صافي الضريبة المحصلة ({taxEnabled ? Math.round(taxRate * 100) : 0}%)
                  </span>
                  <span className="font-bold text-[#F59A27] tabular-nums shrink-0">
                    {formatMoney(financialSummary.totalTax)} د.ل
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 py-1.5">
                  <span className="text-[#565A85] font-medium min-w-0">مجمل ربح المبيعات (قبل المصاريف)</span>
                  <span className="font-bold text-[#3155F5] tabular-nums shrink-0">
                    {formatMoney(financialSummary.grossProfit)} د.ل
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 py-1.5">
                  <span className="text-[#565A85] font-medium min-w-0">المصاريف التشغيلية</span>
                  <span className="font-bold text-[#ED4545] tabular-nums shrink-0">
                    -{formatMoney(financialSummary.totalExpenses)} د.ل
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 py-1.5">
                  <span className="text-[#565A85] font-medium min-w-0">خسائر التالف المخزني</span>
                  <span className="font-bold text-[#ED4545] tabular-nums shrink-0">
                    -{formatMoney(financialSummary.totalDamagedLoss)} د.ل
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 pt-2 text-[13px] sm:text-[13.5px]">
                  <span className="font-extrabold text-[#17182D] min-w-0">
                    {isProfit ? 'صافي الربح النهائي' : 'صافي الخسارة النهائية'}
                  </span>
                  <span
                    className={`font-extrabold tabular-nums shrink-0 ${
                      isProfit ? 'text-[#159447]' : 'text-[#ED4545]'
                    }`}
                  >
                    {formatMoney(financialSummary.netProfit)} د.ل
                  </span>
                </div>
              </div>
            </div>
          </section>
        )}
      </div>

      {/* 2. Key Operational KPIs Grid */}
      {(canViewFinancials || canManageInventory || canManagePurchases) && (
        <section
          aria-label="المؤشرات المالية والتشغيلية"
          className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 min-w-0"
        >
          {canViewFinancials && (
            <button
              type="button"
              onClick={() => onNavigate('accounts_eod')}
              className="min-w-0 bg-white rounded-2xl p-3 border border-[#E2E5F8] pos-card-shadow text-right hover:border-[#633BFA]/45 transition-colors"
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px] font-semibold text-[#7C81AC] truncate">رصيد درج النقدية</span>
                <Wallet className="h-4 w-4 text-[#159447] shrink-0" />
              </div>
              <div className="mt-1.5 text-[17px] font-extrabold text-[#17182D] tabular-nums truncate">
                {formatMoney(financialSummary.cashDrawerBalance)} د.ل
              </div>
              <div className="mt-0.5 text-[10.5px] font-semibold text-[#159447]">
                حساب آخر اليوم
              </div>
            </button>
          )}

          {canViewFinancials && (
            <button
              type="button"
              onClick={() => onNavigate('customers')}
              className="min-w-0 bg-white rounded-2xl p-3 border border-[#E2E5F8] pos-card-shadow text-right hover:border-[#633BFA]/45 transition-colors"
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px] font-semibold text-[#7C81AC] truncate">ذمم العملاء (آجل)</span>
                <Users className="h-4 w-4 text-[#F59A27] shrink-0" />
              </div>
              <div className="mt-1.5 text-[17px] font-extrabold text-[#17182D] tabular-nums truncate">
                {formatMoney(financialSummary.totalReceivables)} د.ل
              </div>
              <div className="mt-0.5 text-[10.5px] font-semibold text-[#F59A27]">
                مستحق التحصيل
              </div>
            </button>
          )}

          {canManageInventory && (
            <button
              type="button"
              onClick={() => onNavigate('inventory_cards')}
              className="min-w-0 bg-white rounded-2xl p-3 border border-[#E2E5F8] pos-card-shadow text-right hover:border-[#633BFA]/45 transition-colors"
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px] font-semibold text-[#7C81AC] truncate">
                  {canViewFinancials ? 'قيمة المخزون' : 'حالة المخزون'}
                </span>
                <Boxes className="h-4 w-4 text-[#3155F5] shrink-0" />
              </div>
              <div className="mt-1.5 text-[17px] font-extrabold text-[#17182D] tabular-nums truncate">
                {canViewFinancials
                  ? `${formatMoney(financialSummary.inventoryValuation)} د.ل`
                  : `${products.length} صنف`}
              </div>
              <div className="mt-0.5 text-[10.5px] font-semibold text-[#3155F5]">
                {lowStockCount > 0 ? `${lowStockCount} أصناف منخفضة` : 'المخزون مستقر'}
              </div>
            </button>
          )}

          {canViewFinancials && canManagePurchases && (
            <button
              type="button"
              onClick={() => onNavigate('purchases_invoice')}
              className="min-w-0 bg-white rounded-2xl p-3 border border-[#E2E5F8] pos-card-shadow text-right hover:border-[#633BFA]/45 transition-colors"
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px] font-semibold text-[#7C81AC] truncate">إجمالي المشتريات</span>
                <CreditCard className="h-4 w-4 text-[#633BFA] shrink-0" />
              </div>
              <div className="mt-1.5 text-[17px] font-extrabold text-[#17182D] tabular-nums truncate">
                {formatMoney(financialSummary.totalPurchasesCost)} د.ل
              </div>
              <div className="mt-0.5 text-[10.5px] font-semibold text-[#633BFA]">
                فواتير التوريد
              </div>
            </button>
          )}
        </section>
      )}

      {/* 3. Quick ERP Actions + Recent Invoices Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-start min-w-0">
        {quickActions.length > 0 && (
          <section aria-label="إجراءات سريعة" className="lg:col-span-5 min-w-0">
            <div className="bg-white rounded-2xl p-3.5 border border-[#E2E5F8] pos-card-shadow min-w-0">
              <h3 className="text-[13.5px] font-bold text-[#17182D] mb-2.5">وصول سريع للأقسام</h3>
              <div className="grid grid-cols-3 gap-2 min-w-0">
                {quickActions.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onNavigate(item.id)}
                      className="min-w-0 flex flex-col items-center justify-center gap-1.5 rounded-xl border border-[#ECEEFF] p-2.5 hover:bg-[#F8F9FF] hover:border-[#D4CBFF] active:scale-95 transition-all"
                    >
                      <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${item.color}`}>
                        <Icon className="h-4 w-4" />
                      </div>
                      <span className="text-[10.5px] sm:text-[11px] font-bold text-[#17182D] text-center leading-tight truncate w-full">
                        {item.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        <section
          className={`bg-white rounded-2xl p-3.5 border border-[#E2E5F8] pos-card-shadow min-w-0 ${
            quickActions.length > 0 ? 'lg:col-span-7' : 'lg:col-span-12'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-1.5 mb-2.5">
            <h3 className="text-[13.5px] font-bold text-[#17182D]">الفاتورة المفتوحة وأحدث الفواتير</h3>
            <span className="text-[11px] font-bold text-[#633BFA] tabular-nums shrink-0">
              نشطة: {activeInvoice.number} ({activeInvoice.items.length} أصناف)
            </span>
          </div>

          {savedDrafts.length > 0 && (
            <div className="mb-2.5 flex flex-col gap-1.5">
              {savedDrafts.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => {
                    onLoadDraft(d.id);
                    onNavigate('sales_invoice');
                  }}
                  className="flex items-center justify-between rounded-xl bg-[#F5F3FF] px-3 py-2 text-right hover:bg-[#ECE8FF] transition-colors"
                >
                  <span className="text-[12px] font-bold text-[#633BFA] tabular-nums truncate">
                    مسودة مبدئية {d.number} · {d.items.length} أصناف
                  </span>
                  <span className="text-[11.5px] font-bold text-[#211C50] shrink-0">فتح</span>
                </button>
              ))}
            </div>
          )}

          <div className="flex flex-col gap-2">
            {completedInvoices.length === 0 ? (
              <div className="rounded-xl border border-[#ECEEFF] p-4 text-center text-[12px] text-[#7C81AC]">
                لا توجد فواتير مبيعات معتمدة بعد
              </div>
            ) : (
              completedInvoices.slice(0, 5).map((inv) => {
                const t = calculateInvoiceTotals(inv, taxEnabled);
                return (
                  <div
                    key={inv.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[#ECEEFF] p-2.5 min-w-0 hover:bg-[#F9FAFF] transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EEF0FF] text-[#633BFA]">
                        <FileText className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-[12.5px] font-bold text-[#17182D] tabular-nums truncate">
                          {inv.number} · {inv.customerName ?? 'عميل نقدي'}
                        </div>
                        <div className="text-[11px] text-[#7C81AC] truncate">
                          {inv.date} · {inv.time}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[12.5px] font-bold text-[#159447] tabular-nums">
                        {formatMoney(t.grandTotal)} د.ل
                      </span>
                      <button
                        type="button"
                        onClick={() => onViewReceipt(inv)}
                        aria-label="معاينة الفاتورة"
                        className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#F1F2FF] text-[#211C50] hover:bg-[#E1E4FC]"
                      >
                        <Printer className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
