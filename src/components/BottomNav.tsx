import React from 'react';
import { Home, Sprout, Stethoscope, Wallet, BarChart3, Plus } from 'lucide-react';
import type { ActiveTab, UserRole } from '../types/agronomy';

interface BottomNavProps {
  role: UserRole;
  activeTab: ActiveTab;
  onChangeTab: (tab: ActiveTab) => void;
  onOpenFabMenu: () => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  role,
  activeTab,
  onChangeTab,
  onOpenFabMenu,
}) => {
  const leftTabs: Array<{ id: ActiveTab; label: string; icon: React.ReactNode }> =
    role === 'researcher_admin'
      ? [
          { id: 'peneliti', label: 'Riset', icon: <BarChart3 className="w-5 h-5" /> },
          { id: 'kebun', label: 'Kebun', icon: <Sprout className="w-5 h-5" /> },
        ]
      : [
          { id: 'beranda', label: 'Beranda', icon: <Home className="w-5 h-5" /> },
          { id: 'kebun', label: 'Kebun', icon: <Sprout className="w-5 h-5" /> },
        ];

  const rightTabs: Array<{ id: ActiveTab; label: string; icon: React.ReactNode }> = [
    { id: 'dokter', label: 'Dokter', icon: <Stethoscope className="w-5 h-5" /> },
    { id: 'panen', label: 'Panen/Kas', icon: <Wallet className="w-5 h-5" /> },
  ];

  return (
    <nav
      aria-label="Navigasi Bawah Lapangan"
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 min-h-16 px-2 pl-[max(0.5rem,env(safe-area-inset-left))] pr-[max(0.5rem,env(safe-area-inset-right))] pb-[env(safe-area-inset-bottom)]"
    >
      <div className="grid grid-cols-5 items-center h-16 max-w-md mx-auto">
        {leftTabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onChangeTab(tab.id)}
              className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 rounded-xl transition-colors ${
                isActive ? 'text-[#1B4332] font-bold bg-emerald-50/70' : 'text-slate-600 font-medium'
              }`}
            >
              {tab.icon}
              <span className="text-[11px] leading-tight whitespace-nowrap">{tab.label}</span>
            </button>
          );
        })}

        {/* Central Floating Action Button (+) */}
        <div className="flex items-center justify-center">
          <button
            type="button"
            onClick={onOpenFabMenu}
            aria-label="Menu Aksi Cepat Lapangan"
            className="-mt-6 w-14 h-14 rounded-full bg-[#1B4332] hover:bg-[#2D6A4F] text-white border-4 border-[#F8FAFC] shadow-md flex items-center justify-center active:scale-95 transition-transform"
          >
            <Plus className="w-6 h-6" />
          </button>
        </div>

        {rightTabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onChangeTab(tab.id)}
              className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 rounded-xl transition-colors ${
                isActive ? 'text-[#1B4332] font-bold bg-emerald-50/70' : 'text-slate-600 font-medium'
              }`}
            >
              {tab.icon}
              <span className="text-[11px] leading-tight whitespace-nowrap">{tab.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
