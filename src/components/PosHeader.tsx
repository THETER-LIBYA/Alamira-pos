import React from 'react';
import { Bell, Menu, UserCheck } from 'lucide-react';
import { AppSection, CashierSettings } from '../types/pos';

const SECTION_TITLES: Record<AppSection, string> = {
  home: 'الرئيسية والأرباح',
  sales_invoice: 'نقطة البيع',
  sales_shortcuts: 'اختصارات الأصناف',
  sales_returns: 'مرتجعات المبيعات',
  sales_proforma: 'فواتير مبدئية',
  purchases_invoice: 'فواتير المشتريات والموردين',
  inventory_cards: 'بطاقة الأصناف والمخزون',
  inventory_stocktaking: 'الجرد الفعلي للمخزون',
  inventory_initial: 'البيانات والأرصدة الأولية',
  inventory_damaged: 'سجل التالف',
  inventory_prices: 'تعديل الأسعار',
  customers: 'العملاء والذمم',
  accounts_eod: 'إقفال اليومية والوردية',
  accounts_statement: 'كشف الحسابات',
  accounts_payment: 'إيصالات الدفع',
  accounts_receipt: 'إيصالات القبض',
  accounts_expenses: 'المصاريف التشغيلية',
  accounts_withdrawals: 'المسحوبات',
  accounts_bank: 'الحساب المصرفي',
  users: 'المستخدمين والصلاحيات',
  reports: 'التقارير والتحليلات',
  online_products: 'إدارة منتجات المتجر',
  online_orders: 'طلبات المتجر الإلكتروني',
  settings: 'الإعدادات والمزامنة',
};

interface PosHeaderProps {
  activeSection?: AppSection;
  unreadCount: number;
  criticalAlertsCount?: number;
  isOnline?: boolean;
  installSlot?: React.ReactNode;
  settings: CashierSettings;
  onOpenNotifications: () => void;
  onOpenMenu: () => void;
  onOpenSidebar: () => void;
}

export const PosHeader: React.FC<PosHeaderProps> = ({
  activeSection = 'sales_invoice',
  unreadCount,
  criticalAlertsCount = 0,
  isOnline,
  installSlot,
  settings,
  onOpenNotifications,
  onOpenMenu,
  onOpenSidebar,
}) => {
  const effectiveOnline = (isOnline ?? true) && settings.isOnline;
  const totalBadge = unreadCount > 0 ? unreadCount : criticalAlertsCount;
  const sectionLabel = SECTION_TITLES[activeSection] ?? settings.storeSubtitle;

  return (
    <header className="pos-gradient-header relative overflow-hidden px-3 sm:px-5 pt-[max(env(safe-area-inset-top),8px)] pb-2.5 text-white shrink-0 border-b border-white/10 lg:rounded-none rounded-b-[20px]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-12 -right-12 h-36 w-36 rounded-full bg-[#633BFA]/20 blur-2xl"
      />

      <div className="relative z-10 flex items-center justify-between gap-2 min-w-0 max-w-[1360px] mx-auto">
        {/* Right (RTL start): Drawer trigger (mobile/tablet) + Brand Lockup & Active Page */}
        <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 flex-1">
          <button
            type="button"
            onClick={onOpenSidebar}
            aria-label="القائمة الجانبية"
            className="flex lg:hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10 border border-white/10 text-white hover:bg-white/15 active:scale-95 transition-all"
          >
            <Menu className="h-5 w-5 stroke-[2.1]" />
          </button>

          <div className="h-9 w-9 sm:h-10 sm:w-10 shrink-0 rounded-full bg-white ring-2 ring-[#E8C468]/80 shadow-sm overflow-hidden">
            <img
              src="/logo.png"
              alt={settings.storeName}
              referrerPolicy="no-referrer"
              className="h-full w-full rounded-full object-contain scale-[1.1]"
            />
          </div>

          <div className="min-w-0 flex-1">
            <h1 className="text-[14px] sm:text-[15.5px] font-extrabold leading-tight tracking-tight text-white truncate">
              {settings.storeName}
            </h1>
            <p className="text-[10.5px] sm:text-[11px] font-medium text-[#C5CAF6] truncate mt-0.5">
              {sectionLabel}
            </p>
          </div>
        </div>

        {/* Left (RTL end): Cashier Shift Chip + Optional PWA Install + Notifications */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenMenu}
            title={`${settings.cashierName} (${effectiveOnline ? 'متصل' : 'وضع عدم الاتصال'})`}
            aria-label="ملف الموظف وإدارة الوردية"
            className="flex h-9 sm:h-10 min-w-0 items-center gap-1.5 rounded-full bg-white/10 border border-white/15 px-2.5 sm:px-3 text-white hover:bg-white/15 active:scale-95 transition-all max-w-[118px] sm:max-w-[180px]"
          >
            <span className="relative flex h-4 w-4 shrink-0 items-center justify-center">
              <UserCheck className="h-3.5 w-3.5 text-[#D6D9FF]" />
              <span
                className={`absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full border border-[#1D1C4A] ${
                  effectiveOnline ? 'bg-[#22C55E]' : 'bg-[#F59A27]'
                }`}
              />
            </span>
            <span className="text-[11px] sm:text-[11.5px] font-semibold text-[#EEF0FF] truncate">
              {settings.cashierName}
            </span>
          </button>

          {installSlot}

          <button
            type="button"
            onClick={onOpenNotifications}
            aria-label="الإشعارات"
            className="relative flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-xl bg-white/10 border border-white/10 text-white/95 hover:bg-white/15 active:scale-95 transition-all"
          >
            <Bell className="h-[18px] w-[18px] sm:h-5 sm:w-5 stroke-[2]" />
            {totalBadge > 0 && (
              <span className="absolute -top-1 -left-1 flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-[#ED4545] px-1 text-[10px] font-bold leading-none text-white tabular-nums shadow-sm">
                {unreadCount > 0 ? unreadCount : `${criticalAlertsCount}!`}
              </span>
            )}
          </button>
        </div>
      </div>
    </header>
  );
};
