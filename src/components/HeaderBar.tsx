import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  CheckCircle2,
  ChevronDown,
  CloudOff,
  CloudUpload,
  Lock,
  LogIn,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Sprout,
  UserCog,
} from 'lucide-react';
import type {
  ActiveTab,
  BlockProfile,
  FarmerViewMode,
  UserRole,
} from '../types/agronomy';
import { PWAInstallButton } from './PWAInstallButton';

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
  firebaseUserEmail?: string | null;
  firebaseAuthReady: boolean;
  isActiveBlockInCloud: boolean;
  cloudSyncing: boolean;
  accountActionBusy?: boolean;
  onChangeRole: (role: UserRole) => void;
  onLockResearcher: () => void;
  onChangeFarmerMode: (mode: FarmerViewMode) => void;
  onChangeTab: (tab: ActiveTab) => void;
  onSelectBlock: (blockId: string) => void;
  onToggleOffline: () => void;
  onSyncNow: () => void;
  onRefreshCloud: () => void;
  onBackupBlockToCloud: () => void;
  onSignInGoogle: () => void;
  onSwitchAccountGoogle: () => void;
  onSignOutGoogle: () => void;
  onOpenProfile: () => void;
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
  firebaseUserEmail,
  firebaseAuthReady,
  isActiveBlockInCloud,
  cloudSyncing,
  accountActionBusy = false,
  onChangeRole,
  onLockResearcher,
  onChangeFarmerMode,
  onChangeTab,
  onSelectBlock,
  onToggleOffline,
  onSyncNow,
  onRefreshCloud,
  onBackupBlockToCloud,
  onSignInGoogle,
  onSwitchAccountGoogle,
  onSignOutGoogle,
  onOpenProfile,
}) => {
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const accountMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!accountMenuOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (accountMenuRef.current && !accountMenuRef.current.contains(e.target as Node)) {
        setAccountMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setAccountMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [accountMenuOpen]);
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
    <div className="relative z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
      {/* Strict 3-zone Top Bar Contract */}
      <header className="max-w-7xl mx-auto px-4 md:px-6 h-16 flex items-center justify-between gap-3 md:gap-8">
        {/* Zone 1: Brand Wordmark */}
        <button
          type="button"
          onClick={() => onChangeTab(role === 'researcher_admin' ? 'peneliti' : 'beranda')}
          className="text-base sm:text-lg md:text-xl font-extrabold tracking-tight text-[#1B4332] whitespace-nowrap shrink-0 min-h-[44px] md:min-h-[48px] flex items-center gap-2.5 group"
        >
          <span className="w-8 h-8 rounded-xl bg-[#1B4332] group-hover:bg-[#2D6A4F] text-white flex items-center justify-center shadow-xs transition-colors shrink-0">
            <Sprout className="w-4 h-4" aria-hidden="true" />
          </span>
          <span>Buku Pintar Sawit</span>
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
                    : 'border-transparent text-slate-500 hover:text-[#0F172A]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Top-right Profile Action Only */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onOpenProfile}
            aria-label="Buka Profil dan Data Kebun"
            className="min-h-[42px] md:min-h-[44px] px-3.5 md:px-4 py-2 rounded-xl border border-slate-200/90 bg-slate-50/80 hover:bg-emerald-50 hover:border-[#2D6A4F]/40 text-[#1B4332] text-xs sm:text-sm font-semibold shadow-2xs flex items-center gap-2 whitespace-nowrap shrink-0 transition-all duration-150"
          >
            <span className="w-6 h-6 rounded-lg bg-[#1B4332]/10 text-[#1B4332] flex items-center justify-center shrink-0">
              <UserCog className="w-3.5 h-3.5" aria-hidden="true" />
            </span>
            <span>Profil</span>
          </button>
        </div>
      </header>

      {/* Workspace Control Strip */}
      <div className="bg-[#F8FAFC]/90 border-t border-slate-200/70">
        <div className="max-w-7xl mx-auto px-3 sm:px-4 md:px-6 py-2.5 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-2.5">
          {/* Group A: Role (Left) & Adaptive Mode (Right) aligned horizontally on one row */}
          <div className="flex items-center justify-between gap-1.5 sm:gap-2 flex-nowrap w-full xl:contents">
            {/* Role Selector (Left) */}
            <div
              role="group"
              aria-label="Pilih Peran Pengguna"
              className="inline-flex bg-slate-100/90 border border-slate-200/90 rounded-xl p-0.5 sm:p-1 gap-0.5 shrink-0 xl:order-1"
            >
              <button
                type="button"
                onClick={() => onChangeRole('farmer_binaan')}
                className={`min-h-[38px] px-2.5 sm:px-3 py-1 text-[11px] sm:text-xs md:text-sm font-semibold rounded-lg whitespace-nowrap shrink-0 transition-all duration-150 ${
                  role === 'farmer_binaan'
                    ? 'bg-[#1B4332] text-white shadow-xs'
                    : 'text-slate-600 hover:text-[#0F172A] hover:bg-white/70'
                }`}
              >
                Petani<span className="hidden sm:inline"> Binaan</span>
              </button>
              <button
                type="button"
                onClick={() => onChangeRole('researcher_admin')}
                className={`min-h-[38px] px-2.5 sm:px-3 py-1 text-[11px] sm:text-xs md:text-sm font-semibold rounded-lg whitespace-nowrap shrink-0 flex items-center gap-1 sm:gap-1.5 transition-all duration-150 ${
                  role === 'researcher_admin'
                    ? 'bg-[#1B4332] text-white shadow-xs'
                    : 'text-slate-600 hover:text-[#0F172A] hover:bg-white/70'
                }`}
              >
                {isResearcherAuthenticated ? (
                  <ShieldCheck className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" aria-hidden="true" />
                ) : (
                  <Lock className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" aria-hidden="true" />
                )}
                <span>
                  Peneliti<span className="hidden sm:inline"> / Owner</span>
                </span>
              </button>
            </div>

            {/* Right Slot: Adaptive Farmer Mode Selector (Sederhana vs Profesional) OR Researcher Lock */}
            <div className="flex items-center justify-end shrink-0 xl:order-3">
              {role === 'farmer_binaan' ? (
                <div
                  role="group"
                  aria-label="Mode Tampilan Petani"
                  className="inline-flex bg-slate-100/90 border border-slate-200/90 rounded-xl p-0.5 sm:p-1 gap-0.5 shrink-0"
                >
                  <button
                    type="button"
                    onClick={() => onChangeFarmerMode('sederhana')}
                    className={`min-h-[38px] px-2.5 sm:px-3 py-1 text-[11px] sm:text-xs md:text-sm font-semibold rounded-lg whitespace-nowrap shrink-0 transition-all duration-150 ${
                      farmerMode === 'sederhana'
                        ? 'bg-[#2D6A4F] text-white shadow-xs'
                        : 'text-slate-600 hover:text-[#0F172A] hover:bg-white/70'
                    }`}
                  >
                    <span className="hidden sm:inline">Mode </span>Sederhana
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeFarmerMode('profesional')}
                    className={`min-h-[38px] px-2.5 sm:px-3 py-1 text-[11px] sm:text-xs md:text-sm font-semibold rounded-lg whitespace-nowrap shrink-0 transition-all duration-150 ${
                      farmerMode === 'profesional'
                        ? 'bg-[#2D6A4F] text-white shadow-xs'
                        : 'text-slate-600 hover:text-[#0F172A] hover:bg-white/70'
                    }`}
                  >
                    <span className="hidden sm:inline">Mode </span>Profesional
                  </button>
                </div>
              ) : (
                isResearcherAuthenticated && (
                  <button
                    type="button"
                    onClick={onLockResearcher}
                    className="min-h-[40px] px-3 py-1 rounded-xl border border-[#9B2226]/30 bg-[#FDECEC] hover:bg-red-100 text-xs font-bold text-[#9B2226] flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
                  >
                    <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Kunci Akses</span>
                  </button>
                )
              )}
            </div>
          </div>

          {/* Group B: Active Block Select + Offline Sync + Google Account */}
          <div className="flex flex-wrap xl:flex-nowrap items-center justify-between xl:justify-center gap-2 w-full xl:w-auto xl:order-2 min-w-0">
            {activeTab !== 'peneliti' && blocks.length > 0 && (
              <div className="w-full sm:w-auto sm:flex-1 min-w-0 lg:flex-none">
                <label htmlFor="active-block-select" className="sr-only">
                  Pilih Blok Kebun Aktif
                </label>
                <select
                  id="active-block-select"
                  value={selectedBlockId}
                  onChange={(e) => onSelectBlock(e.target.value)}
                  className="min-h-[42px] w-full lg:w-60 xl:w-52 2xl:w-60 bg-white border border-slate-200/90 hover:border-slate-300 rounded-xl px-3 py-1.5 text-xs md:text-sm font-semibold text-[#0F172A] shadow-2xs truncate transition-colors"
                >
                  {blocks.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.farmer_name} — {b.block_name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="flex flex-wrap sm:flex-nowrap items-center justify-between sm:justify-start gap-1.5 w-full sm:w-auto min-w-0">
              <button
                type="button"
                onClick={onToggleOffline}
                aria-pressed={isOffline}
                title={
                  isOffline
                    ? 'Mode offline aktif. Klik untuk kembali online dan menyinkronkan antrean data ke cloud.'
                    : pendingOutboxCount > 0
                    ? 'Ada data yang baru tersimpan lokal dan menunggu dikirim ke cloud. Klik untuk sinkronkan sekarang.'
                    : 'Semua data sudah tersinkron dengan cloud. Klik untuk simulasi mode offline.'
                }
                className={`min-h-[42px] px-3 py-1.5 rounded-xl border text-xs md:text-sm font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 shadow-2xs transition-colors ${
                  isOffline
                    ? 'bg-[#FDF6E7] border-[#B58328]/70 text-[#7A5512]'
                    : pendingOutboxCount > 0
                    ? 'bg-amber-50/80 border-[#B58328]/60 text-[#7A5512] hover:bg-[#FDF6E7]'
                    : 'bg-white border-slate-200/90 hover:border-slate-300 text-[#1B4332]'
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
                    <CheckCircle2
                      className={`w-4 h-4 shrink-0 ${
                        pendingOutboxCount > 0 ? 'text-[#B58328]' : 'text-[#2D6A4F]'
                      }`}
                      aria-hidden="true"
                    />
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
                  className="min-h-[42px] px-3 py-1.5 rounded-xl bg-[#2D6A4F] hover:bg-[#1B4332] text-white text-xs font-semibold shadow-2xs flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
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
                  className="min-h-[42px] px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-[#2D6A4F]/30 text-[#1B4332] text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-60 transition-colors"
                >
                  <CloudUpload className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Simpan ke Cloud</span>
                </button>
              )}

              <PWAInstallButton variant="compact" />

              {firebaseAuthReady && (
                firebaseUserName ? (
                  <div ref={accountMenuRef} className="relative shrink-0">
                    <button
                      type="button"
                      onClick={() => setAccountMenuOpen((open) => !open)}
                      aria-expanded={accountMenuOpen}
                      aria-haspopup="menu"
                      title={`Menu akun ${firebaseUserName}`}
                      className="min-h-[42px] px-3 py-1.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-200/90 hover:border-slate-300 text-xs font-semibold text-slate-700 shadow-2xs flex items-center gap-1.5 max-w-full sm:max-w-[190px] 2xl:max-w-[220px] min-w-0 transition-colors"
                    >
                      {(isOffline || pendingOutboxCount > 0) && (
                        <span
                          className="w-2 h-2 rounded-full bg-[#B58328] shrink-0"
                          aria-hidden="true"
                        />
                      )}
                      <span className="break-words text-left leading-tight sm:truncate">
                        {firebaseUserName}
                      </span>
                      <ChevronDown
                        className={`w-3.5 h-3.5 shrink-0 text-slate-400 transition-transform ${
                          accountMenuOpen ? 'rotate-180' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>

                    {accountMenuOpen && (
                      <div
                        role="menu"
                        aria-label="Menu Akun Google"
                        className="absolute right-0 mt-1.5 w-72 max-w-[calc(100vw-1.5rem)] rounded-2xl bg-white border border-slate-200 shadow-xl py-2 z-50"
                      >
                        <div className="px-3.5 py-2 border-b border-slate-100 space-y-1">
                          <div className="text-xs font-extrabold text-[#0F172A] truncate">
                            {firebaseUserName}
                          </div>
                          {firebaseUserEmail && (
                            <div className="text-[11px] text-slate-500 break-all">
                              {firebaseUserEmail}
                            </div>
                          )}
                          <div
                            className={`text-[11px] font-semibold ${
                              isOffline || pendingOutboxCount > 0
                                ? 'text-[#7A5512]'
                                : 'text-[#2D6A4F]'
                            }`}
                          >
                            {isOffline
                              ? `Mode Offline (${pendingOutboxCount} antrean lokal)`
                              : pendingOutboxCount > 0
                              ? `${pendingOutboxCount} perubahan menunggu sinkron`
                              : 'Semua data tersinkron ke cloud'}
                          </div>
                        </div>

                        <div className="p-1.5 space-y-0.5">
                          <button
                            type="button"
                            role="menuitem"
                            disabled={cloudSyncing || accountActionBusy}
                            onClick={() => {
                              setAccountMenuOpen(false);
                              if (isOffline || pendingOutboxCount > 0) {
                                onSyncNow();
                              } else {
                                onRefreshCloud();
                              }
                            }}
                            className="w-full min-h-[40px] px-3 py-2 rounded-xl text-left text-xs font-semibold text-[#1B4332] hover:bg-emerald-50 disabled:opacity-50 flex items-center gap-2 transition-colors"
                          >
                            <RefreshCw
                              className={`w-3.5 h-3.5 shrink-0 ${cloudSyncing ? 'animate-spin' : ''}`}
                              aria-hidden="true"
                            />
                            <span>
                              {isOffline || pendingOutboxCount > 0
                                ? 'Sinkronkan Data Sekarang'
                                : 'Segarkan Data Cloud'}
                            </span>
                          </button>

                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setAccountMenuOpen(false);
                              onOpenProfile();
                            }}
                            className="w-full min-h-[40px] px-3 py-2 rounded-xl text-left text-xs font-semibold text-slate-700 hover:bg-slate-100 flex items-center gap-2 transition-colors"
                          >
                            <UserCog className="w-3.5 h-3.5 shrink-0 text-slate-500" aria-hidden="true" />
                            <span>Profil &amp; Pengaturan Kebun</span>
                          </button>
                        </div>

                        <div className="border-t border-slate-100 mt-1 pt-1.5 px-1.5 space-y-0.5">
                          <button
                            type="button"
                            role="menuitem"
                            disabled={cloudSyncing || accountActionBusy}
                            onClick={() => {
                              setAccountMenuOpen(false);
                              onSwitchAccountGoogle();
                            }}
                            className="w-full min-h-[40px] px-3 py-2 rounded-xl text-left text-xs font-bold text-[#1B4332] hover:bg-emerald-50 disabled:opacity-50 flex items-center gap-2 transition-colors"
                          >
                            <ArrowLeftRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>Ganti Akun Google</span>
                          </button>

                          <button
                            type="button"
                            role="menuitem"
                            disabled={cloudSyncing || accountActionBusy}
                            onClick={() => {
                              setAccountMenuOpen(false);
                              onSignOutGoogle();
                            }}
                            className="w-full min-h-[40px] px-3 py-2 rounded-xl text-left text-xs font-bold text-[#9B2226] hover:bg-[#FDECEC] disabled:opacity-50 flex items-center gap-2 transition-colors"
                          >
                            <LogOut className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>Keluar Akun</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={onSignInGoogle}
                    className="min-h-[42px] px-3 py-1.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-200/90 text-xs md:text-sm font-semibold text-[#1B4332] shadow-2xs flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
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
