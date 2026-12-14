import React from 'react';
import { BarChart3, Home, Package, ShoppingCart, Users } from 'lucide-react';
import { NavTab } from '../types/pos';

interface BottomNavProps {
  activeTab: NavTab;
  onChangeTab: (tab: NavTab) => void;
}

const NAV_ITEMS: { id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'home', label: 'الرئيسية', icon: Home },
  { id: 'customers', label: 'العملاء', icon: Users },
  { id: 'sales', label: 'المبيعات', icon: ShoppingCart },
  { id: 'inventory', label: 'المخزون', icon: Package },
  { id: 'reports', label: 'التقارير', icon: BarChart3 },
];

export const BottomNav: React.FC<BottomNavProps> = ({ activeTab, onChangeTab }) => {
  return (
    <nav
      aria-label="التنقل الرئيسي"
      className="sticky bottom-0 z-30 mt-auto w-full bg-[#F7F7FF]/95 backdrop-blur-md border-t border-[#E1E4FC] pos-nav-shadow px-2 pt-2 pb-[max(env(safe-area-inset-bottom),10px)]"
    >
      <div className="grid grid-cols-5 items-center gap-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onChangeTab(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className="group flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-2xl transition-all active:scale-95"
            >
              <div
                className={`flex items-center justify-center transition-all ${
                  isActive
                    ? 'pos-gradient-primary pos-pill-shadow h-9 w-14 rounded-full text-white'
                    : 'h-7 w-10 text-[#211C50]/85 group-hover:text-[#633BFA]'
                }`}
              >
                <Icon className={isActive ? 'h-5 w-5 stroke-[2.1]' : 'h-[21px] w-[21px] stroke-[2]'} />
              </div>
              <span
                className={`text-[11px] leading-none whitespace-nowrap ${
                  isActive
                    ? 'font-bold text-[#633BFA]'
                    : 'font-semibold text-[#211C50]/80 group-hover:text-[#633BFA]'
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
