import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Lock, RefreshCw, Sprout, X } from 'lucide-react';
import { HeaderBar } from './components/HeaderBar';
import { AuthGateView } from './components/AuthGateView';
import { OnboardingSetupView } from './components/OnboardingSetupView';
import { BottomNav } from './components/BottomNav';
import { BerandaView } from './components/BerandaView';
import { KebunPupukView } from './components/KebunPupukView';
import { DokterSawitView } from './components/DokterSawitView';
import { PanenKasView } from './components/PanenKasView';
import { ResearcherDashboardView } from './components/ResearcherDashboardView';
import { ResearcherAuthModal } from './components/ResearcherAuthModal';
import { QuickActionModal, type QuickModalMode } from './components/QuickActionModal';
import { ProfileSettingsModal } from './components/ProfileSettingsModal';
import { useFirebase } from './firebase/FirebaseContext';
import { useFarmStore } from './store/useFarmStore';
import type { ActiveTab, UserRole } from './types/agronomy';

const GMP_QUOTA_DOCS_URL =
  'https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors';

function formatReadableError(err: Error | null, fallbackText: string): string {
  if (!err && !fallbackText) return '';
  const raw = err?.message ?? fallbackText;
  try {
    const parsed = JSON.parse(raw);
    if (parsed?.error) {
      return `Operasi ${parsed.operationType ?? 'database'} ditolak (${parsed.path ?? 'Firestore'}): ${parsed.error}`;
    }
  } catch {
    // plain message
  }
  return raw;
}

export default function App() {
  const {
    user,
    authReady,
    signingIn,
    isFirebaseAdmin,
    authError,
    clearAuthError,
    signInWithGoogle,
    signOutFirebase,
  } = useFirebase();
  const {
    state,
    pendingOutboxCount,
    locationConfigured,
    cloudBlockIds,
    cloudSyncing,
    initialCloudLoaded,
    cloudSyncError,
    clearCloudSyncError,
    completeLocationOnboarding,
    resetLocationOnboarding,
    refreshFromCloud,
    setRole,
    setFarmerMode,
    setActiveTab,
    setSelectedBlockId,
    setWeatherCondition,
    toggleOfflineMode,
    syncOutboxNow,
    backupBlockToCloud,
    addBlock,
    updateBlockProfile,
    updateBlockLabCorrection,
    addHarvest,
    addFertilization,
    addCashbookEntry,
    addDiagnosticReport,
  } = useFarmStore();

  const [quickModalOpen, setQuickModalOpen] = useState(false);
  const [quickModalMode, setQuickModalMode] = useState<QuickModalMode>('menu');
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [profileSavedNotice, setProfileSavedNotice] = useState('');

  // Server-issued Bearer token held strictly in React memory (never localStorage/sessionStorage)
  const [researcherToken, setResearcherToken] = useState<string | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  useEffect(() => {
    const handler = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handler);
    return () => window.removeEventListener('gmp-quota-exceeded', handler);
  }, []);

  const isResearcherAuthenticated = Boolean(researcherToken);
  const effectiveRole: UserRole =
    state.role === 'researcher_admin' && isResearcherAuthenticated
      ? 'researcher_admin'
      : 'farmer_binaan';

  // Strict privacy isolation: farmers ONLY see their own block(s); only verified Researcher/Owner sees all
  const visibleBlocks = useMemo(() => {
    if (effectiveRole === 'researcher_admin') {
      return state.blocks;
    }
    return state.blocks.filter(
      (b) => state.ownedBlockIds.includes(b.id) || (user?.uid ? b.ownerUid === user.uid : false)
    );
  }, [effectiveRole, state.blocks, state.ownedBlockIds, user?.uid]);

  const activeBlock =
    visibleBlocks.find((b) => b.id === state.selectedBlockId) ?? visibleBlocks[0];

  const isActiveBlockInCloud = activeBlock ? cloudBlockIds.includes(activeBlock.id) : false;
  const firebaseUserName = user
    ? user.displayName || user.email || 'Akun Google'
    : null;

  const openQuickModal = (mode: QuickModalMode) => {
    if (!activeBlock) return;
    setQuickModalMode(mode);
    setQuickModalOpen(true);
  };

  const lockResearcherSession = useCallback(() => {
    if (researcherToken) {
      fetch('/api/researcher-auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${researcherToken}` },
      }).catch(() => {});
    }
    setResearcherToken(null);
    setRole('farmer_binaan');
  }, [researcherToken, setRole]);

  const handleRequestRoleChange = (targetRole: UserRole) => {
    if (targetRole === 'researcher_admin') {
      if (isResearcherAuthenticated) {
        setRole('researcher_admin');
      } else {
        setAuthModalOpen(true);
      }
      return;
    }
    // Switching back to Petani Binaan locks researcher mode for confidentiality
    lockResearcherSession();
  };

  const handleTabChange = (tab: ActiveTab) => {
    if (tab === 'peneliti' && !isResearcherAuthenticated) {
      setAuthModalOpen(true);
      return;
    }
    setActiveTab(tab);
  };

  const handleAuthenticated = (token: string) => {
    setResearcherToken(token);
    setRole('researcher_admin');
    void refreshFromCloud();
  };

  const handleSignOut = () => {
    lockResearcherSession();
    void signOutFirebase();
  };

  // Step 0: Enforce mandatory Google Account registration / sign-in before using the app
  if (!authReady || !user || !user.emailVerified) {
    return (
      <AuthGateView
        isCheckingSession={!authReady}
        signingIn={signingIn}
        needsVerification={Boolean(authReady && user && !user.emailVerified)}
        userEmail={user?.email}
        authError={authError}
        onClearError={clearAuthError}
        onSignInWithGoogle={() => {
          void signInWithGoogle();
        }}
        onSignOut={handleSignOut}
      />
    );
  }

  // Step 1 & 2: Location/Weather detection + Garden Info setup (bypassed when Researcher/Owner logs into Monitoring)
  const needsOnboarding =
    !initialCloudLoaded ||
    (!isResearcherAuthenticated && (!locationConfigured || visibleBlocks.length === 0));

  const mapsQuotaBanner = mapsQuotaExceeded ? (
    <div
      role="alert"
      className="sticky top-0 z-50 bg-amber-50 border-b border-amber-300 px-4 py-2.5 text-xs sm:text-sm text-amber-900 flex flex-wrap items-center justify-between gap-2"
    >
      <div className="flex items-start sm:items-center gap-2 min-w-0 flex-1">
        <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
        <span className="break-words">
          Kuota gratis Google Maps tercapai atau kunci peta terkendala. Silakan gunakan input koordinat/GPS atau cek{' '}
          <a
            href={GMP_QUOTA_DOCS_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="font-bold underline text-amber-950"
          >
            panduan kuota Google Maps Platform
          </a>
          .
        </span>
      </div>
      <button
        type="button"
        onClick={() => setMapsQuotaExceeded(false)}
        aria-label="Tutup pemberitahuan kuota Google Maps"
        className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-lg hover:bg-amber-200/70 shrink-0"
      >
        <X className="w-4 h-4" aria-hidden="true" />
      </button>
    </div>
  ) : null;

  if (needsOnboarding) {
    return (
      <>
        {mapsQuotaBanner}
        <OnboardingSetupView
          initialCloudLoaded={initialCloudLoaded}
          locationConfigured={locationConfigured}
          hasBlocks={visibleBlocks.length > 0}
          userDisplayName={user.displayName || ''}
          userEmail={user.email || ''}
          isFirebaseAdmin={isFirebaseAdmin}
          initialCoords={state.userCoords}
          onCompleteLocation={completeLocationOnboarding}
          onCreateBlock={(blockInput) => {
            addBlock(blockInput);
          }}
          onBackToLocation={resetLocationOnboarding}
          onOpenResearcherAuth={() => setAuthModalOpen(true)}
          onSignOut={handleSignOut}
        />

        <ResearcherAuthModal
          isOpen={authModalOpen}
          onClose={() => setAuthModalOpen(false)}
          onAuthenticated={handleAuthenticated}
        />
      </>
    );
  }

  const readableSyncOrAuthError = formatReadableError(cloudSyncError, authError);

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex flex-col pb-24 md:pb-10">
      {mapsQuotaBanner}
      <HeaderBar
        role={effectiveRole}
        farmerMode={state.farmerMode}
        activeTab={state.activeTab}
        blocks={visibleBlocks}
        selectedBlockId={activeBlock?.id ?? ''}
        isOffline={state.isOffline}
        pendingOutboxCount={pendingOutboxCount}
        isResearcherAuthenticated={isResearcherAuthenticated}
        firebaseUserName={firebaseUserName}
        firebaseAuthReady={authReady}
        isActiveBlockInCloud={isActiveBlockInCloud}
        cloudSyncing={cloudSyncing}
        onChangeRole={handleRequestRoleChange}
        onLockResearcher={lockResearcherSession}
        onChangeFarmerMode={setFarmerMode}
        onChangeTab={handleTabChange}
        onSelectBlock={setSelectedBlockId}
        onToggleOffline={toggleOfflineMode}
        onSyncNow={syncOutboxNow}
        onBackupBlockToCloud={() => {
          if (activeBlock) {
            void backupBlockToCloud(activeBlock.id);
          }
        }}
        onSignInGoogle={() => {
          void signInWithGoogle();
        }}
        onSignOutGoogle={handleSignOut}
        onOpenProfile={() => {
          setProfileSavedNotice('');
          setProfileModalOpen(true);
        }}
        onOpenQuickHarvest={() => openQuickModal('harvest')}
      />

      {profileSavedNotice && (
        <div className="max-w-7xl w-full mx-auto px-4 md:px-6 pt-3">
          <div
            role="status"
            className="rounded-xl bg-emerald-50 border border-[#2D6A4F]/40 px-4 py-3 flex items-center justify-between gap-3 text-xs sm:text-sm font-semibold text-[#1B4332]"
          >
            <div className="flex items-start sm:items-center gap-2 min-w-0">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
              <span className="break-words whitespace-normal">{profileSavedNotice}</span>
            </div>
            <button
              type="button"
              onClick={() => setProfileSavedNotice('')}
              aria-label="Tutup pemberitahuan profil"
              className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg hover:bg-emerald-100 shrink-0"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {readableSyncOrAuthError && (
        <div className="max-w-7xl w-full mx-auto px-4 md:px-6 pt-3">
          <div
            role="alert"
            className="rounded-xl bg-[#FDECEC] border border-[#9B2226] px-4 py-3 flex items-center justify-between gap-3 text-xs sm:text-sm font-semibold text-[#9B2226]"
          >
            <div className="flex items-start sm:items-center gap-2 min-w-0">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
              <span className="break-words whitespace-normal">{readableSyncOrAuthError}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                clearCloudSyncError();
                clearAuthError();
              }}
              aria-label="Tutup pemberitahuan galat"
              className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg hover:bg-red-100 shrink-0"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 md:px-6 py-6">
        {state.activeTab === 'peneliti' && (
          effectiveRole === 'researcher_admin' ? (
            <ResearcherDashboardView
              blocks={state.blocks}
              harvests={state.harvests}
              fertilizations={state.fertilizations}
              cashbook={state.cashbook}
              diagnostics={state.diagnostics}
              refreshing={cloudSyncing}
              onRefreshData={() => {
                void refreshFromCloud();
              }}
              onInspectBlock={(blockId) => {
                setSelectedBlockId(blockId);
                setActiveTab('beranda');
              }}
              onLockResearcher={lockResearcherSession}
            />
          ) : (
            <section className="bg-white rounded-2xl border-[1.5px] border-[#CBD5E1] p-8 text-center max-w-lg mx-auto space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-[#2D6A4F]/30 text-[#1B4332] flex items-center justify-center mx-auto">
                <Lock className="w-6 h-6" aria-hidden="true" />
              </div>
              <h1 className="text-xl font-extrabold text-[#0F172A]">
                Dasbor Peneliti Dilindungi Password
              </h1>
              <p className="text-sm text-slate-600">
                Demi kerahasiaan data antar-petani, hanya Peneliti / Owner yang dapat memantau seluruh kebun binaan.
              </p>
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="min-h-[48px] px-5 py-2.5 rounded-xl bg-[#1B4332] hover:bg-[#2D6A4F] text-white text-sm font-bold"
              >
                Masukkan Password Peneliti
              </button>
            </section>
          )
        )}

        {state.activeTab !== 'peneliti' && !activeBlock && (
          <section className="bg-white rounded-2xl border-[1.5px] border-[#CBD5E1] p-8 text-center max-w-lg mx-auto space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-[#2D6A4F]/30 text-[#1B4332] flex items-center justify-center mx-auto">
              <Sprout className="w-6 h-6" aria-hidden="true" />
            </div>
            <h1 className="text-xl font-extrabold text-[#0F172A]">
              Belum Ada Blok Kebun Terdaftar
            </h1>
            <p className="text-sm text-slate-600">
              Belum ada blok kebun petani binaan yang dapat ditampilkan pada tab ini. Anda dapat memantau seluruh petani melalui dasbor Monitoring Riset.
            </p>
            <button
              type="button"
              onClick={() => setActiveTab('peneliti')}
              className="min-h-[48px] px-5 py-2.5 rounded-xl bg-[#1B4332] hover:bg-[#2D6A4F] text-white text-sm font-bold"
            >
              Kembali ke Monitoring Riset
            </button>
          </section>
        )}

        {state.activeTab === 'beranda' && activeBlock && (
          <BerandaView
            block={activeBlock}
            farmerMode={state.farmerMode}
            weather={state.weather}
            harvests={state.harvests}
            fertilizations={state.fertilizations}
            cashbook={state.cashbook}
            diagnostics={state.diagnostics}
            onChangeWeather={setWeatherCondition}
            onOpenQuickHarvest={() => openQuickModal('harvest')}
            onOpenProfile={() => {
              setProfileSavedNotice('');
              setProfileModalOpen(true);
            }}
            onGoToTab={(tab) => handleTabChange(tab)}
          />
        )}

        {state.activeTab === 'kebun' && activeBlock && (
          <KebunPupukView
            block={activeBlock}
            farmerMode={state.farmerMode}
            fertilizations={state.fertilizations}
            onAddBlock={addBlock}
            onOpenProfile={() => {
              setProfileSavedNotice('');
              setProfileModalOpen(true);
            }}
            onUpdateLab={updateBlockLabCorrection}
            onAddFertilization={addFertilization}
          />
        )}

        {state.activeTab === 'dokter' && activeBlock && (
          <DokterSawitView
            block={activeBlock}
            farmerMode={state.farmerMode}
            fertilizations={state.fertilizations}
            diagnostics={state.diagnostics}
            onChangeFarmerMode={setFarmerMode}
            onSaveDiagnosticReport={addDiagnosticReport}
          />
        )}

        {state.activeTab === 'panen' && activeBlock && (
          <PanenKasView
            block={activeBlock}
            role={effectiveRole}
            farmerMode={state.farmerMode}
            harvests={state.harvests}
            fertilizations={state.fertilizations}
            cashbook={state.cashbook}
            diagnostics={state.diagnostics}
            onOpenQuickHarvest={() => openQuickModal('harvest')}
            onAddCashEntry={addCashbookEntry}
            onRequestResearcherAccess={() => handleRequestRoleChange('researcher_admin')}
          />
        )}
      </main>

      <footer className="max-w-7xl w-full mx-auto px-4 md:px-6 pt-4 pb-6 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-600">
        <div className="text-center sm:text-left space-y-0.5">
          <div>
            Buku Pintar Sawit · Program Penelitian Agronomi &amp; Pengabdian Masyarakat
          </div>
          <div className="font-semibold text-slate-700">
            Created and developed by Pebri Adrianto Prasetia
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            void refreshFromCloud();
          }}
          disabled={cloudSyncing}
          className="min-h-[40px] px-3 py-1.5 rounded-lg border border-[#CBD5E1] bg-white hover:bg-slate-50 font-semibold text-slate-700 flex items-center gap-1.5 disabled:opacity-60"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${cloudSyncing ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>{cloudSyncing ? 'Menyinkronkan...' : 'Muat Ulang Data Cloud'}</span>
        </button>
      </footer>

      <BottomNav
        role={effectiveRole}
        activeTab={state.activeTab}
        onChangeTab={handleTabChange}
        onOpenFabMenu={() => openQuickModal('menu')}
      />

      {activeBlock && (
        <QuickActionModal
          isOpen={quickModalOpen}
          initialMode={quickModalMode}
          blocks={visibleBlocks}
          selectedBlockId={activeBlock.id}
          harvests={state.harvests}
          onClose={() => setQuickModalOpen(false)}
          onSaveHarvest={addHarvest}
          onGoToFertilization={() => handleTabChange('kebun')}
          onGoToDoctor={() => handleTabChange('dokter')}
        />
      )}

      <ResearcherAuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={handleAuthenticated}
      />

      <ProfileSettingsModal
        isOpen={profileModalOpen}
        onClose={() => setProfileModalOpen(false)}
        blocks={visibleBlocks}
        activeBlockId={activeBlock?.id ?? ''}
        userDisplayName={user.displayName || ''}
        userEmail={user.email || ''}
        role={effectiveRole}
        weather={state.weather}
        userCoords={state.userCoords}
        onSaveBlockProfile={(blockId, updates) => {
          updateBlockProfile(blockId, updates);
          setProfileSavedNotice(
            `Profil & data kebun "${updates.block_name}" (${updates.farmer_name}) berhasil diperbarui.`
          );
        }}
        onUpdateWeather={setWeatherCondition}
        onResetLocationOnboarding={resetLocationOnboarding}
      />
    </div>
  );
}
