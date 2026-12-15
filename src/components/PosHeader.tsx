import React from 'react';
import { Bell, Menu, UserCheck } from 'lucide-react';
import { CashierSettings } from '../types/pos';

interface PosHeaderProps {
  unreadCount: number;
  criticalAlertsCount?: number;
  isOnline?: boolean;
  installSlot?: React.ReactNode;
  settings: CashierSettings;
  compact?: boolean;
  onOpenNotifications: () => void;
  onOpenMenu: () => void;
  onOpenSidebar: () => void;
}

export const PosHeader: React.FC<PosHeaderProps> = ({
  unreadCount,
  criticalAlertsCount = 0,
  isOnline,
  installSlot,
  settings,
  compact = false,
  onOpenNotifications,
  onOpenMenu,
  onOpenSidebar,
}) => {
  const effectiveOnline = (isOnline ?? true) && settings.isOnline;
  const totalBadge = unreadCount > 0 ? unreadCount : criticalAlertsCount;

  return (
    <header
      className={`pos-gradient-header relative overflow-hidden px-3.5 text-white shrink-0 transition-all duration-150 ${
        compact
          ? 'rounded-b-[18px] pt-[max(env(safe-area-inset-top),8px)] pb-2.5'
          : 'rounded-b-[26px] pt-[max(env(safe-area-inset-top),10px)] pb-3.5'
      }`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-10 -right-12 h-40 w-40 rounded-full bg-[#633BFA]/20 blur-2xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-12 -left-8 h-36 w-36 rounded-full bg-[#3155F5]/20 blur-2xl"
      />

      {compact ? (
        <div className="relative z-10 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <button
              type="button"
              onClick={onOpenSidebar}
              aria-label="القائمة الجانبية"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/10 text-white hover:bg-white/15 active:scale-95 transition-all"
            >
              <Menu className="h-5 w-5 stroke-[2.1]" />
            </button>

            <div className="h-8 w-8 shrink-0 rounded-full bg-white ring-1 ring-[#E8C468]/75 overflow-hidden">
              <img
                src="/logo.png"
                alt={settings.storeName}
                referrerPolicy="no-referrer"
                className="h-full w-full rounded-full object-contain scale-[1.1]"
              />
            </div>

            <h1 className="text-[14.5px] font-bold leading-tight text-white truncate">
              {settings.storeName}
            </h1>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onOpenMenu}
              title={`${settings.cashierName} (${effectiveOnline ? 'متصل' : 'وضع عدم الاتصال'})`}
              aria-label="ملف الموظف وحالة الاتصال"
              className="relative flex h-8 w-8 items-center justify-center rounded-full bg-white/10 border border-white/15 text-white hover:bg-white/15 active:scale-95 transition-all"
            >
              <UserCheck className="h-4 w-4 text-[#D6D9FF]" />
              <span
                className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#1D1C4A] ${
                  effectiveOnline ? 'bg-[#22C55E]' : 'bg-[#F59A27]'
                }`}
              />
            </button>

            <button
              type="button"
              onClick={onOpenNotifications}
              aria-label="الإشعارات"
              className="relative flex h-9 w-9 items-center justify-center rounded-xl text-white/95 hover:bg-white/10 active:scale-95 transition-all"
            >
              <Bell className="h-5 w-5 stroke-[1.9]" />
              {totalBadge > 0 && (
                <span
                  className={`absolute top-1 left-1 flex h-[16px] min-w-[16px] items-center justify-center rounded-full px-1 text-[9.5px] font-bold leading-none text-white tabular-nums shadow-sm ${
                    criticalAlertsCount > 0 ? 'bg-[#ED4545] animate-pulse' : 'bg-[#ED4545]'
                  }`}
                >
                  {unreadCount > 0 ? unreadCount : `${criticalAlertsCount}!`}
                </span>
              )}
            </button>
          </div>
        </div>
      ) : (
        <div className="relative z-10 flex flex-col gap-2">
          {/* Top Utility Controls Row */}
          <div className="flex items-center justify-between gap-2 min-w-0">
            {/* Right (RTL start): Sidebar Menu + Active Cashier Status */}
            <div className="flex items-center gap-1.5 min-w-0 flex-1">
              <button
                type="button"
                onClick={onOpenSidebar}
                aria-label="القائمة الجانبية"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/10 border border-white/10 text-white hover:bg-white/15 active:scale-95 transition-all"
              >
                <Menu className="h-5 w-5 stroke-[2.1]" />
              </button>

              <button
                type="button"
                onClick={onOpenMenu}
                title={`${settings.cashierName} (${effectiveOnline ? 'متصل' : 'وضع عدم الاتصال'})`}
                aria-label="ملف الموظف وحالة الاتصال"
                className="flex h-9 min-w-0 items-center gap-1.5 rounded-full bg-white/10 border border-white/15 px-2.5 text-white hover:bg-white/15 active:scale-95 transition-all max-w-[148px] sm:max-w-[180px]"
              >
                <span className="relative flex h-4 w-4 shrink-0 items-center justify-center">
                  <UserCheck className="h-3.5 w-3.5 text-[#D6D9FF]" />
                  <span
                    className={`absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full border border-[#1D1C4A] ${
                      effectiveOnline ? 'bg-[#22C55E]' : 'bg-[#F59A27]'
                    }`}
                  />
                </span>
                <span className="text-[11px] font-semibold text-[#E8EAFF] truncate">
                  {settings.cashierName}
                </span>
              </button>
            </div>

            {/* Left (RTL end): Optional PWA Install + Notifications Bell */}
            <div className="flex items-center gap-1.5 shrink-0">
              {installSlot}

              <button
                type="button"
                onClick={onOpenNotifications}
                aria-label="الإشعارات"
                className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 border border-white/10 text-white/95 hover:bg-white/15 active:scale-95 transition-all"
              >
                <Bell className="h-5 w-5 stroke-[1.9]" />
                {totalBadge > 0 && (
                  <span
                    className={`absolute -top-1 -left-1 flex h-[17px] min-w-[17px] items-center justify-center rounded-full px-1 text-[10px] font-bold leading-none text-white tabular-nums shadow-sm ${
                      criticalAlertsCount > 0
                        ? 'bg-[#ED4545] ring-2 ring-[#ED4545]/45 animate-pulse'
                        : 'bg-[#ED4545]'
                    }`}
                  >
                    {unreadCount > 0 ? unreadCount : `${criticalAlertsCount}!`}
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* Balanced Brand Identity Showcase Row (Zero Overlap, Full Name) */}
          <div className="flex items-center justify-center gap-3 px-1">
            <div className="h-12 w-12 shrink-0 rounded-full bg-white shadow-[0_6px_18px_rgba(232,196,104,0.32)] ring-2 ring-[#E8C468]/80 overflow-hidden">
              <img
                src="/logo.png"
                alt={settings.storeName}
                referrerPolicy="no-referrer"
                className="h-full w-full rounded-full object-contain scale-[1.1]"
              />
            </div>

            <div className="min-w-0 text-right">
              <h1 className="text-[18px] sm:text-[19px] font-extrabold leading-tight tracking-tight text-white">
                {settings.storeName}
              </h1>
              <p className="mt-0.5 text-[11px] font-medium text-[#C2C7F2] truncate">
                {settings.storeSubtitle}
              </p>
            </div>
          </div>
        </div>
      )}
    </header>
  );
};
