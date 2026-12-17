import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowDownToLine,
  ArrowLeftRight,
  ArrowUpFromLine,
  BadgeDollarSign,
  BarChart3,
  Boxes,
  Calculator,
  ChevronDown,
  ChevronLeft,
  ClipboardCheck,
  ClipboardList,
  CloudOff,
  Database,
  FileCheck2,
  FilePlus2,
  Globe,
  Home,
  Landmark,
  Layers,
  LayoutGrid,
  Lock,
  LogOut,
  PackageX,
  Receipt,
  Scale,
  Settings,
  ShoppingBag,
  ShoppingCart,
  Store,
  Tag,
  Undo2,
  UserCog,
  Users,
  Wallet,
  Wifi,
  X,
} from 'lucide-react';
import { canAccessSection } from '../hooks/usePosStore';
import { AppSection, CashierSettings } from '../types/pos';
import { PWAInstallButton } from './PWAInstallBanner';

interface ErpSidebarProps {
  activeSection: AppSection;
  settings: CashierSettings;
  isOnline?: boolean;
  pendingOfflineSync?: boolean;
  onSelectSection: (section: AppSection) => void;
  onOpenShop?: () => void;
  onEndShift?: () => void;
  onSwitchUserSession?: () => void;
  onLogoutSession?: () => void;
}

interface ErpSidebarDrawerProps extends ErpSidebarProps {
  open: boolean;
  onClose: () => void;
}

interface SubMenuItem {
  id: AppSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  iconColor: string;
}

interface MenuGroup {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  iconBg: string;
  iconColor: string;
  directSection?: AppSection;
  children?: SubMenuItem[];
}

const MENU_GROUPS: MenuGroup[] = [
  {
    id: 'home',
    label: 'الرئيسية (المبيعات والأرباح)',
    icon: Home,
    iconBg: 'bg-[#EDE9FE]',
    iconColor: 'text-[#633BFA]',
    directSection: 'home',
  },
  {
    id: 'sales',
    label: 'المبيعات',
    icon: ShoppingCart,
    iconBg: 'bg-[#E9F7EE]',
    iconColor: 'text-[#159447]',
    children: [
      { id: 'sales_invoice', label: 'فاتورة مبيعات', icon: FileCheck2, iconColor: 'text-[#159447]' },
      { id: 'sales_shortcuts', label: 'شاشة إعداد الاختصارات', icon: LayoutGrid, iconColor: 'text-[#3155F5]' },
      { id: 'sales_returns', label: 'فاتورة إرجاع مبيعات', icon: Undo2, iconColor: 'text-[#F59A27]' },
      { id: 'sales_proforma', label: 'فاتورة مبدئية', icon: ClipboardList, iconColor: 'text-[#633BFA]' },
    ],
  },
  {
    id: 'ecommerce',
    label: 'المتجر الإلكتروني',
    icon: Globe,
    iconBg: 'bg-[#E9F7EE]',
    iconColor: 'text-[#159447]',
    children: [
      { id: 'online_products', label: 'إدارة منتجات المتجر', icon: Layers, iconColor: 'text-[#633BFA]' },
      { id: 'online_orders', label: 'طلبات المتجر الإلكتروني', icon: ShoppingBag, iconColor: 'text-[#159447]' },
    ],
  },
  {
    id: 'purchases',
    label: 'مشتريات',
    icon: ShoppingBag,
    iconBg: 'bg-[#EEF2FF]',
    iconColor: 'text-[#3155F5]',
    children: [
      { id: 'purchases_invoice', label: 'فاتورة مشتريات وموردين', icon: FilePlus2, iconColor: 'text-[#3155F5]' },
    ],
  },
  {
    id: 'inventory',
    label: 'المخزون',
    icon: Boxes,
    iconBg: 'bg-[#FFF5E8]',
    iconColor: 'text-[#D97706]',
    children: [
      { id: 'inventory_cards', label: 'بطاقة صنف', icon: ClipboardList, iconColor: 'text-[#D97706]' },
      { id: 'inventory_stocktaking', label: 'الجرد الفعلي للمخزون', icon: ClipboardCheck, iconColor: 'text-[#633BFA]' },
      { id: 'inventory_initial', label: 'بيانات أولية', icon: Database, iconColor: 'text-[#3155F5]' },
      { id: 'inventory_damaged', label: 'فاتورة تالف', icon: PackageX, iconColor: 'text-[#ED4545]' },
      { id: 'inventory_prices', label: 'تغيير الأسعار', icon: Tag, iconColor: 'text-[#159447]' },
    ],
  },
  {
    id: 'customers',
    label: 'العملاء',
    icon: Users,
    iconBg: 'bg-[#E0F2FE]',
    iconColor: 'text-[#0284C7]',
    directSection: 'customers',
  },
  {
    id: 'accounts',
    label: 'الحسابات',
    icon: Calculator,
    iconBg: 'bg-[#ECFDF5]',
    iconColor: 'text-[#159447]',
    children: [
      { id: 'accounts_eod', label: 'إنهاء الوردية / آخر اليوم', icon: Wallet, iconColor: 'text-[#D97706]' },
      { id: 'accounts_statement', label: 'كشف الحساب', icon: Scale, iconColor: 'text-[#3155F5]' },
      { id: 'accounts_payment', label: 'إيصال دفع', icon: ArrowUpFromLine, iconColor: 'text-[#ED4545]' },
      { id: 'accounts_receipt', label: 'إيصال قبض', icon: ArrowDownToLine, iconColor: 'text-[#159447]' },
      { id: 'accounts_expenses', label: 'مصاريف', icon: Receipt, iconColor: 'text-[#F59A27]' },
      { id: 'accounts_withdrawals', label: 'مسحوبات', icon: ArrowLeftRight, iconColor: 'text-[#633BFA]' },
      { id: 'accounts_bank', label: 'سحب مصرفي', icon: Landmark, iconColor: 'text-[#0284C7]' },
    ],
  },
  {
    id: 'users',
    label: 'إدارة المستخدمين',
    icon: UserCog,
    iconBg: 'bg-[#EEF0FF]',
    iconColor: 'text-[#3155F5]',
    directSection: 'users',
  },
  {
    id: 'reports',
    label: 'التقارير',
    icon: BarChart3,
    iconBg: 'bg-[#F3E8FF]',
    iconColor: 'text-[#633BFA]',
    directSection: 'reports',
  },
  {
    id: 'settings',
    label: 'إعدادات و خيارات',
    icon: Settings,
    iconBg: 'bg-[#F1F5F9]',
    iconColor: 'text-[#475569]',
    directSection: 'settings',
  },
];

const SidebarContent: React.FC<
  ErpSidebarProps & { onClose?: () => void; isDesktop?: boolean }
> = ({
  activeSection,
  settings,
  isOnline = true,
  pendingOfflineSync = false,
  onSelectSection,
  onOpenShop,
  onEndShift,
  onSwitchUserSession,
  onLogoutSession,
  onClose,
  isDesktop = false,
}) => {
  const [expandedGroup, setExpandedGroup] = useState<string>('sales');

  // Keep the group containing the active section expanded
  useEffect(() => {
    const matched = MENU_GROUPS.find((g) =>
      g.children?.some((c) => c.id === activeSection)
    );
    if (matched) {
      setExpandedGroup(matched.id);
    }
  }, [activeSection]);

  return (
    <div className="flex h-full flex-col overflow-hidden bg-[#F7F8FF]">
      {/* Top Profile Header */}
      <div className="pos-gradient-header px-4 pt-[max(env(safe-area-inset-top),14px)] pb-3.5 text-white shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white shadow-md ring-2 ring-[#E8C468]/80 overflow-hidden">
              <img
                src="/logo.png"
                alt={settings.storeName}
                referrerPolicy="no-referrer"
                className="h-full w-full rounded-full object-contain scale-[1.1]"
              />
            </div>
            <div className="min-w-0">
              <div className="text-[14.5px] font-extrabold truncate">{settings.storeName}</div>
              <div className="text-[11px] text-[#B9BDEB] truncate">
                {settings.cashierName} · {settings.cashierRole}
              </div>
            </div>
          </div>

          {!isDesktop && onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق القائمة"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/10 text-white hover:bg-white/20"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        <div className="mt-2.5 flex items-center justify-between gap-2 rounded-xl bg-white/10 px-2.5 py-1.5 text-[10.5px]">
          <span className="flex items-center gap-1.5 font-bold min-w-0 truncate">
            {isOnline ? (
              <>
                <Wifi className="h-3.5 w-3.5 text-[#4ADE80] shrink-0" />
                <span className="truncate">متصل · جاهز للعمل دون إنترنت</span>
              </>
            ) : (
              <>
                <CloudOff className="h-3.5 w-3.5 text-[#FCD34D] shrink-0" />
                <span className="truncate">وضع عدم الاتصال (حفظ محلي)</span>
              </>
            )}
          </span>
          {pendingOfflineSync && (
            <span className="rounded-md bg-[#F59A27] px-1.5 py-0.5 text-[9.5px] font-extrabold text-white shrink-0">
              مزامنة معلقة
            </span>
          )}
        </div>
      </div>

      {/* Hierarchical Navigation Menu */}
      <div className="flex-1 overflow-y-auto p-3 pos-scroll flex flex-col gap-1.5 overscroll-y-contain">
        {MENU_GROUPS.map((group) => {
          const Icon = group.icon;
          const hasChildren = Boolean(group.children && group.children.length > 0);
          const isExpanded = expandedGroup === group.id;

          const directAllowed = group.directSection
            ? canAccessSection(settings, group.directSection)
            : true;

          const groupChildren = group.children ?? [];
          const anyChildAllowed =
            !hasChildren || groupChildren.some((c) => canAccessSection(settings, c.id));

          if (!directAllowed || !anyChildAllowed) {
            return (
              <div
                key={group.id}
                className="rounded-2xl border border-[#ECEEFF] bg-white/50 opacity-60 p-2.5 flex items-center justify-between"
                title="مقيد بصلاحيات المستخدم الحالي"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F1F5F9] text-[#94A3B8]">
                    <Icon className="h-[18px] w-[18px]" />
                  </div>
                  <span className="text-[13px] font-bold text-[#64748B] truncate">
                    {group.id === 'home' ? 'الرئيسية' : group.label}
                  </span>
                </div>
                <Lock className="h-4 w-4 text-[#94A3B8] shrink-0" />
              </div>
            );
          }

          const isGroupActive =
            group.directSection === activeSection ||
            group.children?.some((c) => c.id === activeSection);

          const displayLabel =
            group.id === 'home' && settings.canViewProfits === false
              ? 'الرئيسية (ملخص التشغيل)'
              : group.label;

          return (
            <div
              key={group.id}
              className={`rounded-2xl border transition-colors ${
                isGroupActive
                  ? 'bg-white border-[#D0C8FF] shadow-[0_3px_12px_rgba(99,59,250,0.08)]'
                  : 'bg-white/90 border-[#E6E8FC]'
              }`}
            >
              <button
                type="button"
                onClick={() => {
                  if (group.directSection) {
                    onSelectSection(group.directSection);
                    onClose?.();
                  } else {
                    setExpandedGroup(isExpanded ? '' : group.id);
                  }
                }}
                className="w-full flex items-center justify-between gap-2.5 p-2.5 text-right"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${group.iconBg} ${group.iconColor}`}
                  >
                    <Icon className="h-[18px] w-[18px]" />
                  </div>
                  <span
                    className={`text-[13px] font-bold truncate ${
                      isGroupActive ? 'text-[#633BFA]' : 'text-[#17182D]'
                    }`}
                  >
                    {displayLabel}
                  </span>
                </div>

                {hasChildren ? (
                  <ChevronDown
                    className={`h-4 w-4 text-[#8589B5] transition-transform duration-150 shrink-0 ${
                      isExpanded ? 'rotate-180 text-[#633BFA]' : ''
                    }`}
                  />
                ) : (
                  <ChevronLeft className="h-4 w-4 text-[#B1B5D8] shrink-0" />
                )}
              </button>

              {hasChildren && isExpanded && group.children && (
                <div className="border-t border-[#F1F2FF] px-2 py-1.5 flex flex-col gap-1">
                  {group.children.map((sub) => {
                    const SubIcon = sub.icon;
                    const isSubActive = activeSection === sub.id;
                    const subAllowed = canAccessSection(settings, sub.id);
                    return (
                      <button
                        key={sub.id}
                        type="button"
                        disabled={!subAllowed}
                        onClick={() => {
                          onSelectSection(sub.id);
                          onClose?.();
                        }}
                        className={`w-full flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-right transition-colors ${
                          !subAllowed
                            ? 'opacity-50 cursor-not-allowed text-[#94A3B8]'
                            : isSubActive
                            ? 'pos-gradient-primary text-white shadow-sm'
                            : 'text-[#211C50] hover:bg-[#F1F2FF]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <SubIcon
                            className={`h-4 w-4 shrink-0 ${
                              !subAllowed
                                ? 'text-[#94A3B8]'
                                : isSubActive
                                ? 'text-white'
                                : sub.iconColor
                            }`}
                          />
                          <span className="text-[12.5px] font-semibold truncate">
                            {sub.label}
                          </span>
                        </div>
                        {!subAllowed ? (
                          <Lock className="h-3.5 w-3.5 shrink-0" />
                        ) : (
                          <ChevronLeft
                            className={`h-3.5 w-3.5 shrink-0 ${
                              isSubActive ? 'text-white/90' : 'text-[#B1B5D8]'
                            }`}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Footer Shift Controls & Quick POS CTA */}
      <div className="border-t border-[#E2E5F8] bg-white p-3 flex flex-col gap-2 shrink-0">
        {(onEndShift || onSwitchUserSession || onLogoutSession) && (
          <div className="grid grid-cols-3 gap-1.5">
            {onEndShift && (
              <button
                type="button"
                onClick={() => {
                  onClose?.();
                  onEndShift();
                }}
                className="h-10 min-w-0 px-1 rounded-xl bg-[#FFFBF2] border border-[#FDE1B6] text-[#B45309] text-[10px] font-extrabold flex items-center justify-center gap-1 hover:bg-[#FEF3C7]"
              >
                <Wallet className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">إنهاء الوردية</span>
              </button>
            )}

            {onSwitchUserSession && (
              <button
                type="button"
                onClick={() => {
                  onClose?.();
                  onSwitchUserSession();
                }}
                className="h-10 min-w-0 px-1 rounded-xl bg-[#F4F6FF] border border-[#D5DCFF] text-[#3155F5] text-[10px] font-extrabold flex items-center justify-center gap-1 hover:bg-[#E8ECFF]"
              >
                <ArrowLeftRight className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">تبديل حساب</span>
              </button>
            )}

            {onLogoutSession && (
              <button
                type="button"
                onClick={() => {
                  onClose?.();
                  onLogoutSession();
                }}
                className="h-10 min-w-0 px-1 rounded-xl bg-[#FFF5F5] border border-[#F7C6C6] text-[#D92D20] text-[10px] font-extrabold flex items-center justify-center gap-1 hover:bg-[#FEECEC]"
              >
                <LogOut className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">تسجيل خروج</span>
              </button>
            )}
          </div>
        )}

        <PWAInstallButton variant="card" />

        {onOpenShop && (
          <button
            type="button"
            onClick={() => {
              onClose?.();
              onOpenShop();
            }}
            className="w-full h-10 rounded-xl bg-[#E9F7EE] border border-[#BDE5CC] text-[#159447] text-[12.5px] font-extrabold flex items-center justify-center gap-2 hover:bg-[#DCF4E5] transition-colors"
          >
            <Store className="h-4 w-4 shrink-0" />
            <span className="truncate">فتح المتجر الإلكتروني (/shop)</span>
          </button>
        )}

        {activeSection !== 'sales_invoice' && (
          <button
            type="button"
            onClick={() => {
              onSelectSection('sales_invoice');
              onClose?.();
            }}
            className="w-full h-10 rounded-xl pos-gradient-primary pos-purple-shadow text-white text-[13px] font-bold flex items-center justify-center gap-2"
          >
            <BadgeDollarSign className="h-4 w-4" />
            <span>الانتقال إلى نقطة البيع</span>
          </button>
        )}
      </div>
    </div>
  );
};

export const ErpDesktopRail: React.FC<ErpSidebarProps> = (props) => (
  <aside
    aria-label="قائمة النظام الرئيسية"
    className="hidden lg:flex w-[272px] xl:w-[290px] shrink-0 h-full border-l border-[#DDE0F5] bg-[#F7F8FF] shadow-[4px_0_24px_rgba(23,27,70,0.04)] z-20 flex-col overflow-hidden"
  >
    <SidebarContent {...props} isDesktop />
  </aside>
);

export const ErpSidebarDrawer: React.FC<ErpSidebarDrawerProps> = ({
  open,
  onClose,
  ...rest
}) => (
  <AnimatePresence>
    {open && (
      <motion.div
        key="erp-drawer-backdrop"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.16 }}
        className="fixed inset-0 z-50 flex justify-start bg-[#17182D]/50 backdrop-blur-[2px] lg:hidden"
        onClick={onClose}
      >
        <motion.aside
          key="erp-drawer-panel"
          initial={{ x: '100%' }}
          animate={{ x: 0 }}
          exit={{ x: '100%' }}
          transition={{ type: 'spring', stiffness: 420, damping: 38 }}
          onClick={(e) => e.stopPropagation()}
          aria-label="القائمة الجانبية"
          className="w-[88%] max-w-[340px] min-w-0 h-full shadow-[0_12px_40px_rgba(23,27,70,0.28)] overflow-hidden"
        >
          <SidebarContent {...rest} onClose={onClose} />
        </motion.aside>
      </motion.div>
    )}
  </AnimatePresence>
);
