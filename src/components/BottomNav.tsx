import React from 'react';
import { motion } from 'motion/react';
import { BarChart3, Home, Package, ShoppingCart, Users } from 'lucide-react';
import { NavTab } from '../types/pos';

interface BottomNavProps {
  activeTab: NavTab;
  cartCount?: number;
  onChangeTab: (tab: NavTab) => void;
}

const NAV_ITEMS: { id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'home', label: 'الرئيسية', icon: Home },
  { id: 'customers', label: 'العملاء', icon: Users },
  { id: 'sales', label: 'المبيعات', icon: ShoppingCart },
  { id: 'inventory', label: 'المخزون', icon: Package },
  { id: 'reports', label: 'التقارير', icon: BarChart3 },
];

export const BottomNav: React.FC<BottomNavProps> = ({
  activeTab,
  cartCount = 0,
  onChangeTab,
}) => {
  return (
    <nav
      aria-label="التنقل الرئيسي"
      className="lg:hidden shrink-0 z-30 w-full bg-white/95 backdrop-blur-md border-t border-[#E2E5F8] pos-nav-shadow px-1.5 pt-1 pb-[max(env(safe-area-inset-bottom),6px)]"
    >
      <div className="grid grid-cols-5 items-stretch gap-0.5 max-w-[600px] mx-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          const showCartBadge = item.id === 'sales' && cartCount > 0;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onChangeTab(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className="relative group flex min-h-[50px] min-w-0 flex-col items-center justify-center gap-0.5 rounded-2xl px-1 py-1 transition-transform active:scale-95"
            >
              {isActive && (
                <motion.span
                  layoutId="pos-bottom-nav-indicator"
                  transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                  className="absolute top-0 h-[3px] w-7 rounded-full bg-[#633BFA]"
                />
              )}

              <div
                className={`relative flex h-8 w-12 items-center justify-center rounded-xl transition-colors ${
                  isActive
                    ? 'bg-[#F0ECFF] text-[#633BFA]'
                    : 'text-[#525680] group-hover:text-[#633BFA] group-hover:bg-[#F7F8FF]'
                }`}
              >
                <Icon className={isActive ? 'h-[20px] w-[20px] stroke-[2.25]' : 'h-[20px] w-[20px] stroke-[1.85]'} />
                {showCartBadge && (
                  <span className="absolute -top-1 -left-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#633BFA] px-1 text-[9.5px] font-extrabold leading-none text-white tabular-nums shadow-xs">
                    {cartCount > 99 ? '99+' : cartCount}
                  </span>
                )}
              </div>

              <span
                className={`text-[10.5px] leading-none whitespace-nowrap truncate max-w-full ${
                  isActive
                    ? 'font-extrabold text-[#633BFA]'
                    : 'font-semibold text-[#525680] group-hover:text-[#633BFA]'
                }`}
              >
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
