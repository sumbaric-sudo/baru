import React from 'react';
import {
  CloudOff,
  RefreshCw,
  CheckCircle2,
  Plus,
  Lock,
  ShieldCheck,
  LogIn,
  LogOut,
  CloudUpload,
  UserCog,
} from 'lucide-react';
import type {
  ActiveTab,
  BlockProfile,
  FarmerViewMode,
  UserRole,
} from '../types/agronomy';

interface HeaderBarProps {
  role: UserRole;
  farmerMode: FarmerViewMode;
  activeTab: ActiveTab;
  blocks: BlockProfile[];
  selectedBlockId: string;
  isOffline: boolean;
  pendingOutboxCount: number;
  isResearcherAuthenticated: boolean;
  firebaseUserName: string | null;
  firebaseAuthReady: boolean;
  isActiveBlockInCloud: boolean;
  cloudSyncing: boolean;
  onChangeRole: (role: UserRole) => void;
  onLockResearcher: () => void;
  onChangeFarmerMode: (mode: FarmerViewMode) => void;
  onChangeTab: (tab: ActiveTab) => void;
  onSelectBlock: (blockId: string) => void;
  onToggleOffline: () => void;
  onSyncNow: () => void;
  onBackupBlockToCloud: () => void;
  onSignInGoogle: () => void;
  onSignOutGoogle: () => void;
  onOpenProfile: () => void;
  onOpenQuickHarvest: () => void;
}

export const HeaderBar: React.FC<HeaderBarProps> = ({
  role,
  farmerMode,
  activeTab,
  blocks,
  selectedBlockId,
  isOffline,
  pendingOutboxCount,
  isResearcherAuthenticated,
  firebaseUserName,
  firebaseAuthReady,
  isActiveBlockInCloud,
  cloudSyncing,
  onChangeRole,
  onLockResearcher,
  onChangeFarmerMode,
  onChangeTab,
  onSelectBlock,
  onToggleOffline,
  onSyncNow,
  onBackupBlockToCloud,
  onSignInGoogle,
  onSignOutGoogle,
  onOpenProfile,
  onOpenQuickHarvest,
}) => {
  const navItems: Array<{ id: ActiveTab; label: string }> =
    role === 'researcher_admin'
      ? [
          { id: 'peneliti', label: 'Monitoring Riset' },
          { id: 'beranda', label: 'Beranda Blok' },
          { id: 'kebun', label: 'Kebun & Pupuk' },
          { id: 'dokter', label: 'Dokter Sawit' },
          { id: 'panen', label: 'Panen & Kas' },
        ]
      : [
          { id: 'beranda', label: 'Beranda' },
          { id: 'kebun', label: 'Kebun & Pupuk' },
          { id: 'dokter', label: 'Dokter Sawit' },
          { id: 'panen', label: 'Panen & Kas' },
        ];

  return (
    <div className="bg-white border-b border-slate-200">
      {/* Strict 3-zone Top Bar Contract */}
      <header className="max-w-7xl mx-auto px-4 md:px-6 h-14 md:h-16 flex items-center justify-between gap-3 md:gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => onChangeTab(role === 'researcher_admin' ? 'peneliti' : 'beranda')}
          className="text-base sm:text-lg md:text-xl font-extrabold tracking-tight text-[#1B4332] whitespace-nowrap shrink-0 min-h-[44px] md:min-h-[48px] flex items-center"
        >
          Buku Pintar Sawit
        </button>

        {/* Zone 2: Clean single-line text nav links (Desktop) */}
        <nav aria-label="Navigasi Utama" className="hidden md:flex items-center gap-6">
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onChangeTab(item.id)}
                className={`min-h-[48px] text-sm font-semibold whitespace-nowrap shrink-0 border-b-2 transition-colors px-1 ${
                  isActive
                    ? 'border-[#1B4332] text-[#1B4332]'
                    : 'border-transparent text-slate-600 hover:text-[#0F172A]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 Primary CTA */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onOpenQuickHarvest}
            disabled={blocks.length === 0}
            className="min-h-[44px] md:min-h-[48px] px-3.5 md:px-4 py-2 bg-[#1B4332] hover:bg-[#2D6A4F] disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs sm:text-sm font-semibold rounded-xl flex items-center gap-1.5 sm:gap-2 whitespace-nowrap shrink-0 transition-colors"
          >
            <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Catat Panen</span>
          </button>
        </div>
      </header>

      {/* Workspace Control Strip (Compact 2-row on mobile, 1-row on desktop) */}
      <div className="bg-[#F8FAFC] border-t border-slate-200">
        <div className="max-w-7xl mx-auto px-4 md:px-6 py-2 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2">
          {/* Group A: Role + Adaptive Mode */}
          <div className="flex flex-wrap items-center justify-between sm:justify-start gap-2">
            {/* Role Selector */}
            <div
              role="group"
              aria-label="Pilih Peran Pengguna"
              className="inline-flex bg-white border border-slate-300 rounded-xl p-0.5 sm:p-1"
            >
              <button
                type="button"
                onClick={() => onChangeRole('farmer_binaan')}
                className={`min-h-[40px] px-2.5 sm:px-3 py-1 text-xs md:text-sm font-semibold rounded-lg whitespace-nowrap shrink-0 transition-colors ${
                  role === 'farmer_binaan'
                    ? 'bg-[#1B4332] text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                Petani<span className="hidden sm:inline"> Binaan</span>
              </button>
              <button
                type="button"
                onClick={() => onChangeRole('researcher_admin')}
                className={`min-h-[40px] px-2.5 sm:px-3 py-1 text-xs md:text-sm font-semibold rounded-lg whitespace-nowrap shrink-0 flex items-center gap-1.5 transition-colors ${
                  role === 'researcher_admin'
                    ? 'bg-[#1B4332] text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                {isResearcherAuthenticated ? (
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                ) : (
                  <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                )}
                <span>
                  Peneliti<span className="hidden sm:inline"> / Owner</span>
                </span>
              </button>
            </div>

            {role === 'researcher_admin' && isResearcherAuthenticated && (
              <button
                type="button"
                onClick={onLockResearcher}
                className="min-h-[40px] px-2.5 sm:px-3 py-1 rounded-xl border border-[#9B2226]/40 bg-[#FDECEC] hover:bg-red-100 text-xs font-bold text-[#9B2226] flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Kunci Akses</span>
              </button>
            )}

            {/* Adaptive Farmer Mode Selector (Sederhana vs Profesional) */}
            {role === 'farmer_binaan' && (
              <div
                role="group"
                aria-label="Mode Tampilan Petani"
                className="inline-flex bg-white border border-slate-300 rounded-xl p-0.5 sm:p-1"
              >
                <button
                  type="button"
                  onClick={() => onChangeFarmerMode('sederhana')}
                  className={`min-h-[40px] px-2.5 sm:px-3 py-1 text-xs md:text-sm font-semibold rounded-lg whitespace-nowrap shrink-0 transition-colors ${
                    farmerMode === 'sederhana'
                      ? 'bg-[#2D6A4F] text-white'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <span className="hidden sm:inline">Mode </span>Sederhana
                </button>
                <button
                  type="button"
                  onClick={() => onChangeFarmerMode('profesional')}
                  className={`min-h-[40px] px-2.5 sm:px-3 py-1 text-xs md:text-sm font-semibold rounded-lg whitespace-nowrap shrink-0 transition-colors ${
                    farmerMode === 'profesional'
                      ? 'bg-[#2D6A4F] text-white'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <span className="hidden sm:inline">Mode </span>Profesional
                </button>
              </div>
            )}
          </div>

          {/* Group B: Active Block Select + Offline Sync + Google Account */}
          <div className="flex flex-wrap items-center justify-between lg:justify-end gap-2 w-full lg:w-auto min-w-0">
            {activeTab !== 'peneliti' && blocks.length > 0 && (
              <div className="w-full sm:w-auto sm:flex-1 min-w-0 lg:flex-none">
                <label htmlFor="active-block-select" className="sr-only">
                  Pilih Blok Kebun Aktif
                </label>
                <select
                  id="active-block-select"
                  value={selectedBlockId}
                  onChange={(e) => onSelectBlock(e.target.value)}
                  className="min-h-[44px] w-full lg:w-64 bg-white border border-slate-300 rounded-xl px-3 py-1.5 text-xs md:text-sm font-semibold text-[#0F172A] truncate"
                >
                  {blocks.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.farmer_name} — {b.block_name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-1.5 w-full sm:w-auto min-w-0">
              <button
                type="button"
                onClick={onToggleOffline}
                aria-pressed={isOffline}
                className={`min-h-[44px] px-3 py-1.5 rounded-xl border text-xs md:text-sm font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                  isOffline
                    ? 'bg-[#FDF6E7] border-[#B58328] text-[#7A5512]'
                    : 'bg-white border-slate-300 text-[#1B4332]'
                }`}
              >
                {isOffline ? (
                  <>
                    <CloudOff className="w-4 h-4 text-[#B58328] shrink-0" aria-hidden="true" />
                    <span className="tabular-nums">
                      Offline ({pendingOutboxCount})
                    </span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-[#2D6A4F] shrink-0" aria-hidden="true" />
                    <span className="tabular-nums">
                      {cloudSyncing
                        ? 'Menyinkron...'
                        : pendingOutboxCount > 0
                        ? `Antrean (${pendingOutboxCount})`
                        : 'Tersinkron'}
                    </span>
                  </>
                )}
              </button>

              {pendingOutboxCount > 0 && (
                <button
                  type="button"
                  onClick={onSyncNow}
                  className="min-h-[44px] px-3 py-1.5 rounded-xl bg-[#2D6A4F] hover:bg-[#1B4332] text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <RefreshCw className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="hidden sm:inline">Sinkronkan</span>
                </button>
              )}

              {firebaseUserName && selectedBlockId && !isActiveBlockInCloud && !isOffline && (
                <button
                  type="button"
                  onClick={onBackupBlockToCloud}
                  disabled={cloudSyncing}
                  className="min-h-[44px] px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-[#2D6A4F]/40 text-[#1B4332] text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-60"
                >
                  <CloudUpload className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Simpan ke Cloud</span>
                </button>
              )}

              {blocks.length > 0 && (
                <button
                  type="button"
                  onClick={onOpenProfile}
                  className="min-h-[44px] px-3 py-1.5 rounded-xl bg-white hover:bg-emerald-50 border border-slate-300 text-xs md:text-sm font-semibold text-[#1B4332] flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <UserCog className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Profil</span>
                </button>
              )}

              {firebaseAuthReady && (
                firebaseUserName ? (
                  <button
                    type="button"
                    onClick={onSignOutGoogle}
                    title={`Keluar akun ${firebaseUserName}`}
                    className="min-h-[44px] px-3 py-1.5 rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-xs font-semibold text-slate-700 flex items-center gap-1.5 max-w-full sm:max-w-[200px] min-w-0"
                  >
                    <span className="break-words text-left leading-tight sm:truncate">{firebaseUserName}</span>
                    <LogOut className="w-3.5 h-3.5 shrink-0 text-slate-500" aria-hidden="true" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onSignInGoogle}
                    className="min-h-[44px] px-3 py-1.5 rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-xs md:text-sm font-semibold text-[#1B4332] flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <LogIn className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Masuk Google</span>
                  </button>
                )
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
