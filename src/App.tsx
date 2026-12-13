import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Loader2, Lock, RefreshCw, Sprout, X } from 'lucide-react';
import { HeaderBar } from './components/HeaderBar';
import { AuthGateView } from './components/AuthGateView';
import { BottomNav } from './components/BottomNav';
import { QuickActionModal, type QuickModalMode } from './components/QuickActionModal';
import { ProfileSettingsModal } from './components/ProfileSettingsModal';
import { OutboxQueueModal } from './components/OutboxQueueModal';
import { RestoreBackupModal } from './components/RestoreBackupModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import { useFirebase } from './firebase/FirebaseContext';
import { useCoopSync } from './hooks/useCoopSync';
import {
  approveUserByAdmin,
  deleteUserAccountPermanentlyByAdmin,
  fetchAllUsersForAdmin,
  grantAdminRoleByAdmin,
  rejectUserByAdmin,
  revokeAdminRoleByAdmin,
  revokeUserApprovalByAdmin,
  suspendUserByAdmin,
} from './firebase/adminUsersSync';
import { useFarmStore } from './store/useFarmStore';
import type { ManagedUserRecord } from './utils/approvalUtils';
import {
  resetCustomKioskSackPrices,
  saveCustomKioskSackPrices,
} from './utils/customFertilizerPrices';
import { getLocalIsoDate } from './utils/formHelpers';
import {
  buildLocalBackupPayload,
  checkLocalBackupExportBounds,
  serializeLocalBackupJson,
  type BackupRestoreMode,
  type ValidatedLocalBackupResult,
} from './utils/localBackup';
import { getAllCompressedPhotos } from './utils/photoStorage';
import type {
  ActiveTab,
  FarmerViewMode,
  UserRole,
} from './types/agronomy';

const OnboardingSetupView = lazy(() =>
  import('./components/OnboardingSetupView').then((m) => ({ default: m.OnboardingSetupView }))
);
const BerandaView = lazy(() =>
  import('./components/BerandaView').then((m) => ({ default: m.BerandaView }))
);
const KebunPupukView = lazy(() =>
  import('./components/KebunPupukView').then((m) => ({ default: m.KebunPupukView }))
);
const DokterSawitView = lazy(() =>
  import('./components/DokterSawitView').then((m) => ({ default: m.DokterSawitView }))
);
const PanenKasView = lazy(() =>
  import('./components/PanenKasView').then((m) => ({ default: m.PanenKasView }))
);
const ResearcherDashboardView = lazy(() =>
  import('./components/ResearcherDashboardView').then((m) => ({
    default: m.ResearcherDashboardView,
  }))
);

function ViewChunkFallback() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="bg-white rounded-2xl border border-slate-200/80 p-10 flex flex-col items-center justify-center gap-3 text-slate-600"
    >
      <Loader2 className="w-6 h-6 animate-spin text-[#1B4332]" aria-hidden="true" />
      <span className="text-sm font-semibold">Memuat tampilan...</span>
    </div>
  );
}

const GMP_QUOTA_DOCS_URL =
  'https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors';

function formatSingleError(raw: string): string {
  if (!raw) return '';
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

function formatReadableError(err: Error | null, authErrText: string): string {
  const parts = [
    err?.message ? formatSingleError(err.message) : '',
    authErrText ? formatSingleError(authErrText) : '',
  ].filter(Boolean);
  return Array.from(new Set(parts)).join(' · ');
}

export default function App() {
  const {
    user,
    authReady,
    signingIn,
    isFirebaseAdmin,
    approvalStatus,
    approvalChecked,
    isApproved,
    applicantProfile,
    approvalGateNotice,
    authError,
    clearAuthError,
    clearApprovalGateNotice,
    signInWithGoogle,
    switchGoogleAccount,
    signOutFirebase,
    updateApplicantProfile,
    refreshApprovalStatus,
  } = useFirebase();
  const {
    state,
    pendingOutboxCount,
    locationConfigured,
    cloudBlockIds,
    cloudSyncing,
    initialCloudLoaded,
    cloudSyncError,
    weatherSyncing,
    weatherSyncNotice,
    clearCloudSyncError,
    completeLocationOnboarding,
    resetLocationOnboarding,
    refreshFromCloud,
    syncPendingForAccountChange,
    setRole,
    setFarmerMode,
    setActiveTab,
    setSelectedBlockId,
    setWeatherCondition,
    syncWeatherFromGps,
    toggleOfflineMode,
    syncOutboxNow,
    backupBlockToCloud,
    addBlock,
    deleteBlock,
    updateBlockProfile,
    updateBlockLabCorrection,
    addHarvest,
    updateHarvest,
    deleteHarvest,
    addFertilization,
    updateFertilization,
    deleteFertilization,
    addCashbookEntry,
    updateCashbookEntry,
    deleteCashbookEntry,
    addDiagnosticReport,
    addBatchDiagnosticReports,
    updateDiagnosticFollowUp,
    updateDiagnosticHotspotStatus,
    deleteDiagnosticReport,
    restoreLocalBackup,
  } = useFarmStore();

  const [quickModalOpen, setQuickModalOpen] = useState(false);
  const [quickModalMode, setQuickModalMode] = useState<QuickModalMode>('menu');
  const [fertFormSignal, setFertFormSignal] = useState(0);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [outboxModalOpen, setOutboxModalOpen] = useState(false);
  const [restoreModalOpen, setRestoreModalOpen] = useState(false);
  const [profileSavedNotice, setProfileSavedNotice] = useState('');
  const [accountActionBusy, setAccountActionBusy] = useState(false);
  const [pendingAccountPrompt, setPendingAccountPrompt] = useState<{
    action: 'sign_out' | 'switch_account';
    remainingPending: number;
    errorMessage: string;
  } | null>(null);

  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);
  const [managedUsers, setManagedUsers] = useState<ManagedUserRecord[]>([]);
  const [managedUsersLoading, setManagedUsersLoading] = useState(false);
  const [managedUsersError, setManagedUsersError] = useState('');
  const [mutatingUserUid, setMutatingUserUid] = useState<string | null>(null);

  const {
    duesYear,
    setDuesYear,
    duesLoading,
    duesError,
    memberDuesYear,
    setMemberDuesYear,
    memberDuesLoading,
    coopSettings,
    coopFeedLoading,
    coopFeedError,
    kioskPrices,
    coopOutbox,
    pendingCoopOutboxCount,
    effectiveCoopAnnouncements,
    effectiveDuesRecords,
    effectiveMemberDuesRecords,
    flushCoopOutboxNow,
    refreshCoopFeed,
    refreshCoopDues,
    handleSaveKioskPrices,
    handleResetKioskPrices,
    handleSaveDuesRecord,
    handleSaveCoopSettings,
    handleSaveAnnouncement,
    handleDeleteAnnouncement,
  } = useCoopSync({
    userUid: user?.uid ?? null,
    emailVerified: Boolean(user?.emailVerified),
    authReady,
    isApproved,
    isFirebaseAdmin,
    isOffline: state.isOffline,
  });

  useEffect(() => {
    const handler = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handler);
    return () => window.removeEventListener('gmp-quota-exceeded', handler);
  }, []);

  useEffect(() => {
    if (!profileSavedNotice) return;
    const timer = window.setTimeout(() => setProfileSavedNotice(''), 7000);
    return () => window.clearTimeout(timer);
  }, [profileSavedNotice]);

  const isResearcherAuthenticated = isFirebaseAdmin;
  const canAccessExpertMode = isFirebaseAdmin;
  const effectiveFarmerMode: FarmerViewMode = canAccessExpertMode
    ? state.farmerMode
    : 'sederhana';
  const effectiveRole: UserRole =
    state.role === 'researcher_admin' && isFirebaseAdmin
      ? 'researcher_admin'
      : 'farmer_binaan';

  useEffect(() => {
    if (!canAccessExpertMode && state.farmerMode !== 'sederhana') {
      setFarmerMode('sederhana');
    }
  }, [canAccessExpertMode, state.farmerMode, setFarmerMode]);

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

  const handleChangeFarmerMode = useCallback(
    (mode: FarmerViewMode) => {
      if (!canAccessExpertMode) {
        setFarmerMode('sederhana');
        return;
      }
      setFarmerMode(mode);
    },
    [canAccessExpertMode, setFarmerMode]
  );

  const handleDownloadLocalBackup = useCallback(async () => {
    const visibleBlockIdSet = new Set(visibleBlocks.map((b) => b.id));
    const scopedBlocks =
      effectiveRole === 'researcher_admin' ? state.blocks : visibleBlocks;
    const scopedHarvests =
      effectiveRole === 'researcher_admin'
        ? state.harvests
        : state.harvests.filter((h) => visibleBlockIdSet.has(h.block_id));
    const scopedFertilizations =
      effectiveRole === 'researcher_admin'
        ? state.fertilizations
        : state.fertilizations.filter((f) => visibleBlockIdSet.has(f.block_id));
    const scopedCashbook =
      effectiveRole === 'researcher_admin'
        ? state.cashbook
        : state.cashbook.filter((c) => visibleBlockIdSet.has(c.block_id));
    const scopedDiagnostics =
      effectiveRole === 'researcher_admin'
        ? state.diagnostics
        : state.diagnostics.filter((d) => visibleBlockIdSet.has(d.block_id));
    const scopedOutbox =
      effectiveRole === 'researcher_admin'
        ? state.outbox
        : state.outbox.filter((o) => !o.block_id || visibleBlockIdSet.has(o.block_id));

    let allPhotos: Awaited<ReturnType<typeof getAllCompressedPhotos>> = {};
    try {
      allPhotos = await getAllCompressedPhotos();
    } catch {
      allPhotos = {};
    }

    const allowedPhotoIds = new Set(
      scopedDiagnostics.map((d) => d.photo_id).filter((id): id is string => Boolean(id))
    );
    const scopedPhotos =
      effectiveRole === 'researcher_admin'
        ? allPhotos
        : Object.fromEntries(
            Object.entries(allPhotos).filter(([id]) => allowedPhotoIds.has(id))
          );

    const payload = buildLocalBackupPayload({
      blocks: scopedBlocks,
      harvests: scopedHarvests,
      fertilizations: scopedFertilizations,
      cashbook: scopedCashbook,
      diagnostics: scopedDiagnostics,
      outbox: scopedOutbox,
      customKioskPrices: kioskPrices,
      fieldPhotos: scopedPhotos,
      accountLabel: firebaseUserName ?? user?.email ?? undefined,
    });
    const jsonText = serializeLocalBackupJson(payload);
    const bounds = checkLocalBackupExportBounds(payload, jsonText);
    if (!bounds.withinLimits) {
      setProfileSavedNotice(
        bounds.error || 'Cadangan lokal melebihi batas pemulihan dan belum diunduh.'
      );
      return;
    }

    const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `buku-pakar-sawit-cadangan-${getLocalIsoDate()}.json`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);

    setProfileSavedNotice(
      `Cadangan data lokal (.json) berhasil diunduh (${payload.counts.blocks} blok, ${payload.counts.harvests} panen, ${payload.counts.fertilizations} pemupukan, ${payload.counts.photos} foto).`
    );
  }, [
    effectiveRole,
    firebaseUserName,
    kioskPrices,
    state.blocks,
    state.cashbook,
    state.diagnostics,
    state.fertilizations,
    state.harvests,
    state.outbox,
    user?.email,
    visibleBlocks,
  ]);

  const openQuickModal = (mode: QuickModalMode) => {
    if (!activeBlock) return;
    setQuickModalMode(mode);
    setQuickModalOpen(true);
  };

  const stateRoleRef = useRef<UserRole>(state.role);
  stateRoleRef.current = state.role;


  const handleSyncAllOutbox = useCallback(() => {
    syncOutboxNow();
    void flushCoopOutboxNow();
  }, [syncOutboxNow, flushCoopOutboxNow]);

  const handleConfirmRestoreBackup = useCallback(
    async (result: ValidatedLocalBackupResult, mode: BackupRestoreMode) => {
      if (!result.payload) return;
      let priceNote = '';
      if (result.payload.data.custom_kiosk_prices) {
        const restoredPrices = saveCustomKioskSackPrices(
          result.payload.data.custom_kiosk_prices,
          user?.uid
        );
        handleSaveKioskPrices(restoredPrices);
      } else if (mode === 'replace') {
        const defaults = resetCustomKioskSackPrices(user?.uid);
        handleSaveKioskPrices(defaults);
        priceNote = ' Harga pupuk kios kustom direset ke nilai bawaan.';
      }
      const summary = await restoreLocalBackup(result.payload.data, mode);
      const modeLabel = mode === 'replace' ? 'diganti dengan' : 'digabung dari';
      const cloudHint =
        summary.queuedCount > 0
          ? ` ${summary.queuedCount} catatan dijadwalkan untuk sinkronisasi cloud.`
          : '';
      setProfileSavedNotice(
        `Cadangan berhasil ${modeLabel} file JSON (${summary.blocks} blok, ${summary.harvests} panen, ${summary.fertilizations} pupuk, ${summary.cashbook} kas, ${summary.diagnostics} diagnosis, ${summary.photosRestored} foto).${priceNote}${cloudHint}`
      );
    },
    [restoreLocalBackup, handleSaveKioskPrices, user?.uid]
  );

  const lockResearcherSession = useCallback(() => {
    if (stateRoleRef.current !== 'researcher_admin') {
      return;
    }
    setRole('farmer_binaan');
  }, [setRole]);

  const handleRequestRoleChange = (targetRole: UserRole) => {
    if (targetRole === 'researcher_admin') {
      if (isFirebaseAdmin) {
        setRole('researcher_admin');
        void refreshFromCloud();
      }
      return;
    }
    lockResearcherSession();
  };

  const handleTabChange = (tab: ActiveTab) => {
    if (tab === 'peneliti' && !isFirebaseAdmin) {
      return;
    }
    setActiveTab(tab);
  };

  const refreshManagedUsers = useCallback(async () => {
    if (!authReady || !user || !user.emailVerified || !isFirebaseAdmin) {
      setManagedUsers([]);
      setManagedUsersError('');
      return;
    }
    setManagedUsersLoading(true);
    setManagedUsersError('');
    try {
      const list = await fetchAllUsersForAdmin();
      setManagedUsers(list);
    } catch (err) {
      setManagedUsersError(
        err instanceof Error ? err.message : 'Gagal memuat daftar pengguna.'
      );
    } finally {
      setManagedUsersLoading(false);
    }
  }, [authReady, user, isFirebaseAdmin]);

  useEffect(() => {
    if (!authReady || !user || !user.emailVerified || !isFirebaseAdmin) {
      setManagedUsers([]);
      setManagedUsersError('');
      return;
    }
    void refreshManagedUsers();
  }, [authReady, user, isFirebaseAdmin, refreshManagedUsers]);


  const pendingUsersCount = useMemo(
    () => managedUsers.filter((u) => u.approvalStatus === 'pending').length,
    [managedUsers]
  );

  const handleApproveUser = useCallback(
    async (targetUid: string): Promise<boolean> => {
      if (!user || !isFirebaseAdmin) return false;
      setMutatingUserUid(targetUid);
      setManagedUsersError('');
      const targetRecord = managedUsers.find((u) => u.uid === targetUid);
      try {
        await approveUserByAdmin(targetUid, user.uid, targetRecord);
        await refreshManagedUsers();
        void refreshFromCloud();
        return true;
      } catch (err) {
        setManagedUsersError(
          err instanceof Error ? err.message : 'Gagal menyetujui pengguna.'
        );
        return false;
      } finally {
        setMutatingUserUid(null);
      }
    },
    [user, isFirebaseAdmin, managedUsers, refreshManagedUsers, refreshFromCloud]
  );

  const handleRejectUser = useCallback(
    async (targetUid: string, reason: string) => {
      if (!user || !isFirebaseAdmin) return;
      setMutatingUserUid(targetUid);
      setManagedUsersError('');
      const targetRecord = managedUsers.find((u) => u.uid === targetUid);
      try {
        await rejectUserByAdmin(targetUid, user.uid, reason, targetRecord);
        await refreshManagedUsers();
      } catch (err) {
        setManagedUsersError(
          err instanceof Error ? err.message : 'Gagal menolak pengguna.'
        );
      } finally {
        setMutatingUserUid(null);
      }
    },
    [user, isFirebaseAdmin, managedUsers, refreshManagedUsers]
  );

  const handleSuspendUser = useCallback(
    async (targetUid: string, reason: string): Promise<boolean> => {
      if (!user || !isFirebaseAdmin) return false;
      setMutatingUserUid(targetUid);
      setManagedUsersError('');
      const targetRecord = managedUsers.find((u) => u.uid === targetUid);
      try {
        await suspendUserByAdmin(targetUid, user.uid, reason, targetRecord);
        await refreshManagedUsers();
        return true;
      } catch (err) {
        setManagedUsersError(
          err instanceof Error
            ? err.message
            : 'Gagal membekukan sementara akses pengguna.'
        );
        return false;
      } finally {
        setMutatingUserUid(null);
      }
    },
    [user, isFirebaseAdmin, managedUsers, refreshManagedUsers]
  );

  const handleRevokeUser = useCallback(
    async (targetUid: string) => {
      if (!user || !isFirebaseAdmin) return;
      setMutatingUserUid(targetUid);
      setManagedUsersError('');
      try {
        await revokeUserApprovalByAdmin(targetUid);
        await refreshManagedUsers();
      } catch (err) {
        setManagedUsersError(
          err instanceof Error ? err.message : 'Gagal mencabut akses pengguna.'
        );
      } finally {
        setMutatingUserUid(null);
      }
    },
    [user, isFirebaseAdmin, refreshManagedUsers]
  );

  const handleGrantAdmin = useCallback(
    async (targetUid: string, targetEmail: string): Promise<boolean> => {
      if (!user || !isFirebaseAdmin) return false;
      setMutatingUserUid(targetUid);
      setManagedUsersError('');
      try {
        await grantAdminRoleByAdmin(targetUid, targetEmail, user.uid);
        await refreshManagedUsers();
        setProfileSavedNotice('Hak Admin berhasil diberikan kepada akun terpilih.');
        return true;
      } catch (err) {
        setManagedUsersError(
          err instanceof Error ? err.message : 'Gagal mengangkat Admin baru.'
        );
        return false;
      } finally {
        setMutatingUserUid(null);
      }
    },
    [user, isFirebaseAdmin, refreshManagedUsers]
  );

  const handleRevokeAdmin = useCallback(
    async (targetUid: string): Promise<boolean> => {
      if (!user || !isFirebaseAdmin) return false;
      setMutatingUserUid(targetUid);
      setManagedUsersError('');
      try {
        await revokeAdminRoleByAdmin(targetUid, user.uid);
        await refreshManagedUsers();
        setProfileSavedNotice('Hak Admin berhasil dicabut. Akun kembali menjadi petani biasa.');
        return true;
      } catch (err) {
        setManagedUsersError(
          err instanceof Error ? err.message : 'Gagal mencabut hak Admin.'
        );
        return false;
      } finally {
        setMutatingUserUid(null);
      }
    },
    [user, isFirebaseAdmin, refreshManagedUsers]
  );

  const handleDeleteUser = useCallback(
    async (targetUid: string): Promise<boolean> => {
      if (!user || !isFirebaseAdmin) return false;
      setMutatingUserUid(targetUid);
      setManagedUsersError('');
      try {
        const result = await deleteUserAccountPermanentlyByAdmin(targetUid, user.uid);
        await Promise.allSettled([refreshManagedUsers(), refreshFromCloud()]);
        setProfileSavedNotice(
          `Akun berhasil dihapus permanen (${result.deletedBlocksCount} blok kebun & ${result.deletedDuesCount} catatan iuran dibersihkan). Pengguna harus mendaftar ulang jika ingin mengakses aplikasi lagi.`
        );
        return true;
      } catch (err) {
        setManagedUsersError(
          err instanceof Error
            ? err.message
            : 'Gagal menghapus permanen akun pengguna.'
        );
        return false;
      } finally {
        setMutatingUserUid(null);
      }
    },
    [user, isFirebaseAdmin, refreshManagedUsers, refreshFromCloud]
  );

  // Reset modal & researcher privilege state cleanly whenever Google account UID changes
  const prevUidRef = useRef<string | null>(user?.uid ?? null);
  useEffect(() => {
    const nextUid = user?.uid ?? null;
    if (prevUidRef.current !== nextUid) {
      const hadPreviousUser = Boolean(prevUidRef.current);
      prevUidRef.current = nextUid;
      lockResearcherSession();
      setProfileModalOpen(false);
      setOutboxModalOpen(false);
      setQuickModalOpen(false);
      setPendingAccountPrompt(null);
      setAccountActionBusy(false);
      if (hadPreviousUser && nextUid) {
        const nextLabel = user?.displayName || user?.email || 'akun baru';
        setProfileSavedNotice(
          `Berhasil beralih ke akun Google ${nextLabel}. Data kebun akun ini sedang disinkronkan.`
        );
      } else if (!nextUid) {
        setProfileSavedNotice('');
      }
    }
  }, [user?.uid, user?.displayName, user?.email, lockResearcherSession]);

  const executeAccountAction = useCallback(
    async (action: 'sign_out' | 'switch_account', options?: { skipSync?: boolean }) => {
      if (accountActionBusy) return;
      setAccountActionBusy(true);
      try {
        if (!options?.skipSync) {
          const syncRes = await syncPendingForAccountChange();
          if (!syncRes.ok) {
            setPendingAccountPrompt({
              action,
              remainingPending: syncRes.remainingPending,
              errorMessage:
                syncRes.errorMessage ||
                'Sebagian data lokal belum berhasil disinkronkan ke cloud.',
            });
            return;
          }
        }

        setPendingAccountPrompt(null);
        if (action === 'sign_out') {
          lockResearcherSession();
          setProfileSavedNotice('');
          await signOutFirebase();
        } else {
          const res = await switchGoogleAccount();
          if (res.status === 'same_account') {
            await refreshFromCloud();
            setProfileSavedNotice(
              `Akun aktif tetap ${res.displayName || res.email || 'akun ini'}. Data cloud telah disegarkan.`
            );
          }
        }
      } finally {
        setAccountActionBusy(false);
      }
    },
    [
      accountActionBusy,
      syncPendingForAccountChange,
      lockResearcherSession,
      signOutFirebase,
      switchGoogleAccount,
      refreshFromCloud,
    ]
  );

  // Ensure any researcher token or open modals close immediately if user approval is revoked
  useEffect(() => {
    if (!isApproved) {
      lockResearcherSession();
      setProfileModalOpen(false);
      setOutboxModalOpen(false);
      setQuickModalOpen(false);
    }
  }, [isApproved, lockResearcherSession]);

  // Step 0: Enforce mandatory Google Account sign-in + Admin Approval Gate
  // Verified pending/rejected users remain signed in while locked here so Admin approval auto-advances into Step 2 without re-login
  if (!authReady || !user || !user.emailVerified || !approvalChecked || !isApproved) {
    const isCheckingSession = !authReady || (Boolean(user) && !approvalChecked);
    const waitingUser =
      user && user.emailVerified && approvalChecked && !isApproved
        ? {
            uid: user.uid,
            email: user.email || '',
            displayName: user.displayName || user.email || 'Pengguna Google',
            status: (approvalStatus === 'rejected'
              ? 'rejected'
              : approvalStatus === 'suspended'
              ? 'suspended'
              : 'pending') as 'pending' | 'rejected' | 'suspended',
          }
        : null;
    return (
      <>
        <OfflineIndicator respectTopSafeArea isAuthenticated={false} />
        <AuthGateView
          isCheckingSession={isCheckingSession}
          signingIn={signingIn}
          authError={authError}
          approvalGateNotice={approvalGateNotice}
          waitingUser={waitingUser}
          applicantProfile={applicantProfile}
          onClearError={clearAuthError}
          onClearApprovalNotice={clearApprovalGateNotice}
          onSignInWithGoogle={(recognitionInput) => {
            void signInWithGoogle(recognitionInput);
          }}
          onSwitchAccount={() => {
            void switchGoogleAccount();
          }}
          onSignOut={() => {
            void signOutFirebase();
          }}
          onRefreshStatus={refreshApprovalStatus}
          onUpdateIdentity={updateApplicantProfile}
        />
      </>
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

  const readableSyncOrAuthError = formatReadableError(cloudSyncError, authError);

  const accountSyncPromptModal = pendingAccountPrompt ? (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget && !accountActionBusy) {
          setPendingAccountPrompt(null);
        }
      }}
      className="fixed inset-0 z-[60] bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="account-sync-prompt-title"
    >
      <div className="bg-white w-full max-w-md rounded-2xl border border-slate-200 shadow-xl p-5 sm:p-6 space-y-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#FDF6E7] border border-[#B58328]/50 text-[#B58328] flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="space-y-1 min-w-0">
            <h2 id="account-sync-prompt-title" className="text-base font-extrabold text-[#0F172A]">
              Sinkronisasi Data Belum Selesai
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              Masih ada{' '}
              <strong>
                {pendingAccountPrompt.remainingPending > 0
                  ? `${pendingAccountPrompt.remainingPending} data`
                  : 'perubahan lokal'}
              </strong>{' '}
              yang belum berhasil dikirim ke cloud ({pendingAccountPrompt.errorMessage}).
            </p>
            <p className="text-xs text-slate-500">
              Jika tetap melanjutkan tanpa sinkron, data lokal tetap aman tersimpan di perangkat ini untuk akun saat ini.
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-2 pt-1">
          <button
            type="button"
            disabled={accountActionBusy}
            onClick={() => {
              void executeAccountAction(pendingAccountPrompt.action);
            }}
            className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-[#1B4332] hover:bg-[#2D6A4F] disabled:opacity-60 text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2"
          >
            {accountActionBusy ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
            )}
            <span>Coba Sinkronkan Lagi &amp; Lanjutkan</span>
          </button>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              disabled={accountActionBusy}
              onClick={() => setPendingAccountPrompt(null)}
              className="min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={accountActionBusy}
              onClick={() => {
                void executeAccountAction(pendingAccountPrompt.action, { skipSync: true });
              }}
              className="min-h-[42px] px-3 py-2 rounded-xl border border-[#B58328] bg-[#FDF6E7] hover:bg-amber-100 text-xs font-bold text-[#7A5512]"
            >
              {pendingAccountPrompt.action === 'sign_out'
                ? 'Tetap Keluar Akun'
                : 'Tetap Ganti Akun'}
            </button>
          </div>
        </div>
      </div>
    </div>
  ) : null;

  if (needsOnboarding) {
    return (
      <>
        <OfflineIndicator respectTopSafeArea />
        {mapsQuotaBanner}
        <Suspense fallback={<ViewChunkFallback />}>
        <OnboardingSetupView
          key={user.uid}
          initialCloudLoaded={initialCloudLoaded}
          locationConfigured={locationConfigured}
          hasBlocks={visibleBlocks.length > 0}
          userDisplayName={user.displayName || ''}
          userEmail={user.email || ''}
          initialFullName={applicantProfile.fullName}
          initialVillageName={applicantProfile.villageName}
          initialFarmerGroup={applicantProfile.farmerGroup}
          isFirebaseAdmin={isFirebaseAdmin}
          initialCoords={state.userCoords}
          syncErrorMessage={readableSyncOrAuthError}
          onClearSyncError={() => {
            clearCloudSyncError();
            clearAuthError();
          }}
          onCompleteLocation={completeLocationOnboarding}
          onCreateBlock={(blockInput) => {
            addBlock(blockInput);
          }}
          onBackToLocation={resetLocationOnboarding}
          onOpenResearcherAuth={() => {
            if (!isFirebaseAdmin) return;
            setRole('researcher_admin');
            setActiveTab('peneliti');
            void refreshFromCloud();
            void refreshManagedUsers();
          }}
          onSwitchAccount={() => {
            void executeAccountAction('switch_account');
          }}
          onSignOut={() => {
            void executeAccountAction('sign_out');
          }}
          accountActionBusy={accountActionBusy || signingIn}
        />
        </Suspense>

        {accountSyncPromptModal}
      </>
    );
  }

  return (
    <div key={user.uid} className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex flex-col pb-24 md:pb-10">
      <HeaderBar
        role={effectiveRole}
        farmerMode={effectiveFarmerMode}
        activeTab={state.activeTab}
        blocks={visibleBlocks}
        selectedBlockId={activeBlock?.id ?? ''}
        isOffline={state.isOffline}
        pendingOutboxCount={pendingOutboxCount + pendingCoopOutboxCount}
        isResearcherAuthenticated={isResearcherAuthenticated}
        firebaseUserName={firebaseUserName}
        firebaseUserEmail={user.email}
        firebaseAuthReady={authReady}
        isActiveBlockInCloud={isActiveBlockInCloud}
        cloudSyncing={cloudSyncing}
        accountActionBusy={accountActionBusy || signingIn}
        pendingApprovalCount={isFirebaseAdmin ? pendingUsersCount : 0}
        canAccessExpertMode={canAccessExpertMode}
        onChangeRole={handleRequestRoleChange}
        onLockResearcher={lockResearcherSession}
        onChangeFarmerMode={handleChangeFarmerMode}
        onChangeTab={handleTabChange}
        onSelectBlock={setSelectedBlockId}
        onToggleOffline={toggleOfflineMode}
        onSyncNow={handleSyncAllOutbox}
        onRefreshCloud={() => {
          void refreshFromCloud();
        }}
        onBackupBlockToCloud={() => {
          if (activeBlock) {
            void backupBlockToCloud(activeBlock.id).then((notice) => {
              if (notice?.message) {
                setProfileSavedNotice(notice.message);
              }
            });
          }
        }}
        onOpenOutboxQueue={() => setOutboxModalOpen(true)}
        onDownloadLocalBackup={() => {
          void handleDownloadLocalBackup();
        }}
        onSignInGoogle={() => {
          void signInWithGoogle();
        }}
        onSwitchAccountGoogle={() => {
          void executeAccountAction('switch_account');
        }}
        onSignOutGoogle={() => {
          void executeAccountAction('sign_out');
        }}
        onOpenProfile={() => {
          setProfileSavedNotice('');
          setProfileModalOpen(true);
        }}
      />
      <OfflineIndicator
        simulatedOffline={state.isOffline}
        pendingOutboxCount={pendingOutboxCount + pendingCoopOutboxCount}
        onOpenOutboxQueue={() => setOutboxModalOpen(true)}
      />
      {mapsQuotaBanner}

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
        <Suspense fallback={<ViewChunkFallback />}>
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
              isFirebaseAdmin={isFirebaseAdmin}
              currentAdminUid={user.uid}
              currentAdminName={firebaseUserName || user.email || 'Owner / Ketua Kelompok'}
              users={managedUsers}
              usersLoading={managedUsersLoading}
              usersError={managedUsersError}
              mutatingUserUid={mutatingUserUid}
              pendingUsersCount={pendingUsersCount}
              onRefreshUsers={() => {
                void refreshManagedUsers();
              }}
              onApproveUser={handleApproveUser}
              onSuspendUser={handleSuspendUser}
              onRejectUser={handleRejectUser}
              onRevokeUser={handleRevokeUser}
              onGrantAdmin={handleGrantAdmin}
              onRevokeAdmin={handleRevokeAdmin}
              onDeleteUser={handleDeleteUser}
              onDownloadLocalBackup={() => {
                void handleDownloadLocalBackup();
              }}
              duesRecords={effectiveDuesRecords}
              duesYear={duesYear}
              coopSettings={coopSettings}
              duesLoading={duesLoading}
              duesError={duesError}
              onChangeDuesYear={setDuesYear}
              onRefreshDues={() => {
                void refreshCoopDues();
              }}
              onSaveDuesRecord={handleSaveDuesRecord}
              onSaveCoopSettings={handleSaveCoopSettings}
              announcements={effectiveCoopAnnouncements}
              announcementsLoading={coopFeedLoading}
              announcementsError={coopFeedError}
              onRefreshAnnouncements={() => {
                void refreshCoopFeed();
              }}
              onSaveAnnouncement={handleSaveAnnouncement}
              onDeleteAnnouncement={handleDeleteAnnouncement}
            />
          ) : (
            <section className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-8 text-center max-w-lg mx-auto space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-[#2D6A4F]/30 text-[#1B4332] flex items-center justify-center mx-auto">
                <Lock className="w-6 h-6" aria-hidden="true" />
              </div>
              <h1 className="text-xl font-extrabold text-[#0F172A]">
                Akses Khusus Admin Google
              </h1>
              <p className="text-sm text-slate-600">
                Demi kerahasiaan data antarpetani, dasbor Monitoring Riset hanya dapat dibuka oleh akun Google Admin / Owner yang terdaftar.
              </p>
              <button
                type="button"
                onClick={() => setActiveTab('beranda')}
                className="min-h-[48px] px-5 py-2.5 rounded-xl bg-[#1B4332] hover:bg-[#2D6A4F] text-white text-sm font-bold"
              >
                Kembali ke Beranda
              </button>
            </section>
          )
        )}

        {state.activeTab !== 'peneliti' && !activeBlock && (
          <section className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-8 text-center max-w-lg mx-auto space-y-4">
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
            farmerMode={effectiveFarmerMode}
            canAccessExpertMode={canAccessExpertMode}
            weather={state.weather}
            weatherSyncing={weatherSyncing}
            weatherSyncNotice={weatherSyncNotice}
            harvests={state.harvests}
            fertilizations={state.fertilizations}
            cashbook={state.cashbook}
            diagnostics={state.diagnostics}
            announcements={effectiveCoopAnnouncements}
            coopSettings={coopSettings}
            currentUserUid={user.uid}
            memberDuesRecords={effectiveMemberDuesRecords}
            memberDuesYear={memberDuesYear}
            memberDuesLoading={memberDuesLoading}
            onChangeMemberDuesYear={setMemberDuesYear}
            onChangeWeather={setWeatherCondition}
            onRefreshWeather={() => {
              void syncWeatherFromGps({ manual: true });
            }}
            onOpenQuickHarvest={() => openQuickModal('harvest')}
            onGoToTab={(tab) => handleTabChange(tab)}
          />
        )}

        {state.activeTab === 'kebun' && activeBlock && (
          <KebunPupukView
            block={activeBlock}
            role={effectiveRole}
            farmerMode={effectiveFarmerMode}
            canAccessExpertMode={canAccessExpertMode}
            fertilizations={state.fertilizations}
            harvests={state.harvests}
            openFertFormSignal={fertFormSignal}
            onConsumeFertFormSignal={() => setFertFormSignal(0)}
            onAddBlock={addBlock}
            onOpenProfile={() => {
              setProfileSavedNotice('');
              setProfileModalOpen(true);
            }}
            onUpdateLab={updateBlockLabCorrection}
            onAddFertilization={addFertilization}
            onUpdateFertilization={updateFertilization}
            onDeleteFertilization={deleteFertilization}
            kioskPrices={kioskPrices}
            isOffline={state.isOffline}
            onSaveKioskPrices={handleSaveKioskPrices}
            onResetKioskPrices={handleResetKioskPrices}
          />
        )}

        {state.activeTab === 'dokter' && activeBlock && (
          <DokterSawitView
            block={activeBlock}
            farmerMode={effectiveFarmerMode}
            canAccessExpertMode={canAccessExpertMode}
            fertilizations={state.fertilizations}
            diagnostics={state.diagnostics}
            onChangeFarmerMode={handleChangeFarmerMode}
            onSaveDiagnosticReport={addDiagnosticReport}
            onAddBatchDiagnosticReports={addBatchDiagnosticReports}
            onAddCashEntry={addCashbookEntry}
            onUpdateFollowUp={updateDiagnosticFollowUp}
            onUpdateHotspotStatus={updateDiagnosticHotspotStatus}
            onDeleteDiagnosticReport={deleteDiagnosticReport}
          />
        )}

        {state.activeTab === 'panen' && activeBlock && (
          <PanenKasView
            block={activeBlock}
            role={effectiveRole}
            farmerMode={effectiveFarmerMode}
            canAccessExpertMode={canAccessExpertMode}
            harvests={state.harvests}
            fertilizations={state.fertilizations}
            cashbook={state.cashbook}
            diagnostics={state.diagnostics}
            onOpenQuickHarvest={() => openQuickModal('harvest')}
            onUpdateHarvest={updateHarvest}
            onDeleteHarvest={deleteHarvest}
            onAddCashEntry={addCashbookEntry}
            onUpdateCashEntry={updateCashbookEntry}
            onDeleteCashEntry={deleteCashbookEntry}
            onRequestResearcherAccess={
              isFirebaseAdmin ? () => handleRequestRoleChange('researcher_admin') : undefined
            }
          />
        )}
        </Suspense>
      </main>

      <footer className="max-w-7xl w-full mx-auto px-4 md:px-6 pt-4 pb-6 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-600">
        <div className="text-center sm:text-left space-y-0.5">
          <div>
            Buku Pakar Sawit · Program Penelitian Agronomi &amp; Pengabdian Masyarakat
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
          onSaveHarvest={(harvest) => {
            addHarvest(harvest);
            setProfileSavedNotice(
              `Panen TBS ${harvest.total_weight_kg.toLocaleString('id-ID')} kg (${harvest.bunches_count} janjang) tersimpan & masuk Buku Kas.`
            );
          }}
          onGoToFertilization={() => {
            handleTabChange('kebun');
            setFertFormSignal((n) => n + 1);
          }}
          onGoToDoctor={() => handleTabChange('dokter')}
        />
      )}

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
        pendingOutboxCount={pendingOutboxCount + pendingCoopOutboxCount}
        isOffline={state.isOffline}
        lastSyncedAt={state.lastSyncedAt}
        cloudSyncing={cloudSyncing}
        accountActionBusy={accountActionBusy || signingIn}
        onSaveBlockProfile={(blockId, updates) => {
          updateBlockProfile(blockId, updates);
          setProfileSavedNotice(
            `Profil & data kebun "${updates.block_name}" (${updates.farmer_name}) berhasil diperbarui.`
          );
        }}
        onDeleteBlock={(blockId) => {
          const targetName = visibleBlocks.find((b) => b.id === blockId)?.block_name ?? 'blok';
          deleteBlock(blockId);
          setProfileSavedNotice(
            `Blok "${targetName}" telah dihapus${state.isOffline ? ' (menunggu sinkronisasi offline)' : ''}.`
          );
        }}
        onUpdateWeather={setWeatherCondition}
        onResetLocationOnboarding={resetLocationOnboarding}
        onSyncNow={handleSyncAllOutbox}
        onSwitchAccount={() => {
          void executeAccountAction('switch_account');
        }}
        onSignOutAccount={() => {
          void executeAccountAction('sign_out');
        }}
        onDownloadLocalBackup={() => {
          void handleDownloadLocalBackup();
        }}
        onOpenRestoreBackup={() => {
          setProfileModalOpen(false);
          setRestoreModalOpen(true);
        }}
      />

      <OutboxQueueModal
        isOpen={outboxModalOpen}
        outbox={
          effectiveRole === 'researcher_admin'
            ? state.outbox
            : state.outbox.filter(
                (o) => !o.block_id || visibleBlocks.some((b) => b.id === o.block_id)
              )
        }
        coopOutboxItems={coopOutbox}
        blocks={visibleBlocks}
        isOffline={state.isOffline}
        cloudSyncing={cloudSyncing}
        onClose={() => setOutboxModalOpen(false)}
        onSyncNow={handleSyncAllOutbox}
        onDownloadLocalBackup={() => {
          void handleDownloadLocalBackup();
        }}
        onOpenRestoreBackup={() => {
          setOutboxModalOpen(false);
          setRestoreModalOpen(true);
        }}
      />

      <RestoreBackupModal
        isOpen={restoreModalOpen}
        onClose={() => setRestoreModalOpen(false)}
        onConfirmRestore={handleConfirmRestoreBackup}
      />
      {accountSyncPromptModal}
    </div>
  );
}
