import { useCallback, useEffect, useRef, useState } from 'react';
import { useFirebase } from '../firebase/FirebaseContext';
import {
  flushFarmOutboxItems,
} from './farmOutboxFlusher';
import {
  DEFAULT_WEATHER,
  getFreshEmptyState,
  getInitialState,
  getLocationFlagKey,
  getStorageKeyForUid,
  isBrowserOffline,
  makeUniqueId,
  mergeById,
  mergeRemoteBlocksSnapshot,
  mergeRemoteSubcollectionSnapshot,
  readLocationConfigured,
  reconcileFullCloudSnapshot,
  resolveCloudSyncError,
  shouldAttemptAutoWeatherSync,
  WEATHER_RETRY_COOLDOWN_MS,
  type AccountSyncResult,
  type AppPersistedState,
  type BlockProfileUpdates,
  type UserCoordinates,
} from './farmStoreHelpers';
export type {
  AccountSyncResult,
  AppPersistedState,
  BlockProfileUpdates,
  UserCoordinates,
};
import {
  deleteBlockFromFirestore,
  deleteCashbookFromFirestore,
  deleteDiagnosticFromFirestore,
  deleteFertilizationFromFirestore,
  deleteHarvestFromFirestore,
  fetchUserCloudFarmData,
  getRemoteBlockMeta,
  saveBlockToFirestore,
  saveCashbookToFirestore,
  saveDiagnosticToFirestore,
  saveFertilizationToFirestore,
  saveHarvestToFirestore,
  seedBlockSnapshotToFirestore,
  subscribeBlockSubcollections,
  subscribeUserBlocks,
  updateBlockLabInFirestore,
  updateBlockProfileInFirestore,
  updateCashbookInFirestore,
  updateDiagnosticInFirestore,
  updateFertilizationInFirestore,
  updateHarvestInFirestore,
} from '../firebase/firestoreSync';
import {
  deleteFieldPhotoFromFirestore,
  saveFieldPhotoToFirestore,
} from '../firebase/fieldPhotosSync';
import { FERTILIZER_LABELS } from '../utils/agronomyEngine';
import {
  applyRestoredBackupToCollections,
  type BackupRestoreMode,
  type LocalBackupPayload,
} from '../utils/localBackup';
import {
  deleteCompressedPhoto,
  getCompressedPhoto,
  listCompressedPhotoMeta,
  saveCompressedPhoto,
} from '../utils/photoStorage';
import {
  recomputeBlockHarvestRotations,
  syncCashbookDelete,
  syncCashbookEdit,
  syncFertilizationDelete,
  syncFertilizationEdit,
  syncHarvestDelete,
  syncHarvestEdit,
  type FertilizationEditPayload,
  type HarvestEditPayload,
} from '../utils/cashbookSync';
import { getLocalIsoDate, isValidIsoDate, round2 } from '../utils/formHelpers';
import {
  deriveSprayWindowStatus,
  fetchBlockWeatherAuto,
  formatCoordsLabel,
  isWeatherCacheFresh,
  loadCachedBlockWeather,
} from '../utils/weatherEngine';
import type {
  ActiveTab,
  BlockProfile,
  CashbookEntry,
  DiagnosticReport,
  FarmerViewMode,
  FertilizationLog,
  HarvestLog,
  HotspotStatus,
  LabCorrection,
  OutboxItem,
  UserRole,
  WeatherState,
  WeatherWindowStatus,
} from '../types/agronomy';


export function useFarmStore() {
  const { user, authReady, isFirebaseAdmin, isApproved } = useFirebase();
  const activeUid = user?.emailVerified ? user.uid : null;
  const canUseCloud = Boolean(user && user.emailVerified && isApproved);
  const [state, setState] = useState<AppPersistedState>(() => getInitialState(activeUid));
  const [stateOwnerUid, setStateOwnerUid] = useState<string | null>(activeUid);
  const [locationConfigured, setLocationConfigured] = useState<boolean>(() =>
    readLocationConfigured(activeUid)
  );
  const [cloudBlockIds, setCloudBlockIds] = useState<string[]>([]);
  const [cloudSyncing, setCloudSyncing] = useState(false);
  const [initialCloudLoaded, setInitialCloudLoaded] = useState(false);
  const [cloudSyncError, setCloudSyncError] = useState<Error | null>(null);
  const [weatherSyncing, setWeatherSyncing] = useState(false);
  const [weatherSyncNotice, setWeatherSyncNotice] = useState('');

  const stateRef = useRef(state);
  stateRef.current = state;

  const cloudBlockIdsRef = useRef<Set<string>>(new Set());
  cloudBlockIdsRef.current = new Set(cloudBlockIds);
  const cloudBlockOwnersRef = useRef<Map<string, string>>(new Map());

  const loadedSessionKeyRef = useRef<string | null>(null);
  const activeUidRef = useRef<string | null>(activeUid);
  const syncingOutboxRef = useRef<boolean>(false);
  const activeFlushPromiseRef = useRef<Promise<{ syncedIds: Set<string>; lastError: Error | null }> | null>(null);
  const recentlySyncedOutboxIdsRef = useRef<Set<string>>(new Set());
  const inFlightBlockOpsRef = useRef<Map<string, Promise<boolean>>>(new Map());
  const blockCloudQueueRef = useRef<Map<string, Promise<void>>>(new Map());
  const weatherManualOverrideRef = useRef<boolean>(false);
  const lastAutoWeatherBlockRef = useRef<string>('');
  const weatherRetryAfterRef = useRef<{ coordKey: string; retryAfterMs: number } | null>(null);

  const enqueueBlockCloudOp = useCallback((blockId: string, op: () => Promise<void>): Promise<void> => {
    const prev = blockCloudQueueRef.current.get(blockId) ?? Promise.resolve();
    const next = prev.catch(() => undefined).then(op);
    let tracked: Promise<void>;
    tracked = next.finally(() => {
      if (blockCloudQueueRef.current.get(blockId) === tracked) {
        blockCloudQueueRef.current.delete(blockId);
      }
    });
    blockCloudQueueRef.current.set(blockId, tracked);
    return tracked;
  }, []);

  const markCloudBlockId = useCallback((blockId: string, ownerUid?: string) => {
    cloudBlockIdsRef.current.add(blockId);
    if (ownerUid) {
      cloudBlockOwnersRef.current.set(blockId, ownerUid);
    }
    setCloudBlockIds((prev) => (prev.includes(blockId) ? prev : [blockId, ...prev]));
  }, []);

  // Switch local cache cleanly whenever signed-in UID changes
  useEffect(() => {
    if (!authReady) return;
    if (activeUidRef.current !== activeUid) {
      activeUidRef.current = activeUid;
      loadedSessionKeyRef.current = null;
      cloudBlockIdsRef.current = new Set();
      cloudBlockOwnersRef.current = new Map();
      inFlightBlockOpsRef.current.clear();
      blockCloudQueueRef.current.clear();
      syncingOutboxRef.current = false;
      activeFlushPromiseRef.current = null;
      recentlySyncedOutboxIdsRef.current.clear();
      setCloudBlockIds([]);
      setCloudSyncError(null);
      setState(getInitialState(activeUid));
      setStateOwnerUid(activeUid);
      setLocationConfigured(readLocationConfigured(activeUid));
      setInitialCloudLoaded(false);
    }
  }, [authReady, activeUid]);

  useEffect(() => {
    if (!activeUid || stateOwnerUid !== activeUid) return;
    const key = getStorageKeyForUid(activeUid);
    if (!key) return;
    try {
      const persistedSafe: AppPersistedState = {
        ...state,
        role: 'farmer_binaan',
        activeTab: state.activeTab === 'peneliti' ? 'beranda' : state.activeTab,
        selectedBlockId: state.ownedBlockIds.includes(state.selectedBlockId)
          ? state.selectedBlockId
          : (state.ownedBlockIds[0] ?? state.blocks[0]?.id ?? ''),
      };
      window.localStorage.setItem(key, JSON.stringify(persistedSafe));
    } catch {
      // Ignore quota errors
    }
  }, [state, activeUid, stateOwnerUid]);

  const applyCloudSnapshot = useCallback(
    async (uid: string, admin: boolean, options: { manual?: boolean } = {}) => {
    setCloudSyncing(true);
    setCloudSyncError(null);
    try {
      const snapshot = await fetchUserCloudFarmData(uid, admin);
      if (activeUidRef.current !== uid) return;

      const fetchedIds = snapshot.blocks.map((b) => b.id);
      cloudBlockIdsRef.current = new Set(fetchedIds);
      const nextOwners = new Map<string, string>();
      for (const b of snapshot.blocks) {
        if (b.ownerUid) {
          nextOwners.set(b.id, b.ownerUid);
        }
      }
      cloudBlockOwnersRef.current = nextOwners;
      setCloudBlockIds(fetchedIds);

      setState((prev) =>
        reconcileFullCloudSnapshot({
          prev,
          uid,
          snapshot,
        })
      );
      if (snapshot.isTruncated) {
        setCloudSyncError(
          new Error(
            'Sebagian riwayat cloud belum termuat seluruhnya karena melebihi batas baca per halaman. Data lokal yang belum tersinkron tetap dipertahankan.'
          )
        );
      }
    } catch (err) {
      if (activeUidRef.current === uid) {
        const context =
          stateRef.current.blocks.length === 0
            ? 'initial_empty'
            : options.manual
              ? 'manual'
              : 'background';
        setCloudSyncError(resolveCloudSyncError(err, context));
      }
    } finally {
      if (activeUidRef.current === uid) {
        setCloudSyncing(false);
        setInitialCloudLoaded(true);
      }
    }
  }, []);

  const refreshFromCloud = useCallback(async () => {
    if (!user || !user.emailVerified || !isApproved) return;
    await applyCloudSnapshot(user.uid, isFirebaseAdmin, { manual: true });
  }, [user, isFirebaseAdmin, isApproved, applyCloudSnapshot]);

  const markOutboxItemsSynced = useCallback((syncedIds: Set<string>, expectedUid?: string) => {
    if (syncedIds.size === 0) return;
    if (expectedUid && activeUidRef.current !== expectedUid) return;
    syncedIds.forEach((id) => recentlySyncedOutboxIdsRef.current.add(id));
    setState((prev) => {
      const updated = prev.outbox.map((item) =>
        syncedIds.has(item.id) ? { ...item, status: 'synced' as const } : item
      );
      const pending = updated.filter((item) => item.status === 'pending');
      const synced = updated.filter((item) => item.status === 'synced').slice(0, 25);
      return {
        ...prev,
        lastSyncedAt: new Date().toISOString(),
        outbox: [...pending, ...synced],
      };
    });
  }, []);

  const runDeduplicatedBlockSave = useCallback(
    async (block: BlockProfile, ownerUid: string): Promise<boolean> => {
      if (activeUidRef.current !== ownerUid) return false;
      if (cloudBlockIdsRef.current.has(block.id)) return true;

      const existingOp = inFlightBlockOpsRef.current.get(block.id);
      if (existingOp) {
        return existingOp;
      }

      const op = (async () => {
        try {
          await saveBlockToFirestore(block, ownerUid);
          if (activeUidRef.current !== ownerUid) return false;
          markCloudBlockId(block.id, ownerUid);
          setState((prev) => {
            const matchedOutbox = prev.outbox.filter(
              (o) =>
                o.status === 'pending' &&
                o.entity_type === 'block' &&
                o.action === 'create' &&
                o.payload_id === block.id
            );
            if (matchedOutbox.length === 0) return prev;
            matchedOutbox.forEach((o) => recentlySyncedOutboxIdsRef.current.add(o.id));
            const updated = prev.outbox.map((o) =>
              o.status === 'pending' && o.entity_type === 'block' && o.action === 'create' && o.payload_id === block.id
                ? { ...o, status: 'synced' as const }
                : o
            );
            const pending = updated.filter((o) => o.status === 'pending');
            const synced = updated.filter((o) => o.status === 'synced').slice(0, 25);
            return {
              ...prev,
              lastSyncedAt: new Date().toISOString(),
              outbox: [...pending, ...synced],
            };
          });
          return true;
        } finally {
          inFlightBlockOpsRef.current.delete(block.id);
        }
      })();

      inFlightBlockOpsRef.current.set(block.id, op);
      return op;
    },
    [markCloudBlockId]
  );

  const ensureParentBlockInCloud = useCallback(
    async (
      blockId: string,
      snapshotState: AppPersistedState,
      knownCloud: Set<string>
    ): Promise<{ ready: boolean; ownerUid?: string }> => {
      const resolveKnownOwner = () =>
        cloudBlockOwnersRef.current.get(blockId) ??
        stateRef.current.blocks.find((b) => b.id === blockId)?.ownerUid ??
        snapshotState.blocks.find((b) => b.id === blockId)?.ownerUid ??
        user?.uid;

      if (knownCloud.has(blockId) || cloudBlockIdsRef.current.has(blockId)) {
        knownCloud.add(blockId);
        return { ready: true, ownerUid: resolveKnownOwner() };
      }
      if (!user || !user.emailVerified || !isApproved) return { ready: false };

      const remoteMeta = await getRemoteBlockMeta(blockId);
      if (remoteMeta.exists) {
        markCloudBlockId(blockId, remoteMeta.ownerUid);
        knownCloud.add(blockId);
        return { ready: true, ownerUid: remoteMeta.ownerUid ?? resolveKnownOwner() };
      }

      const latestParent =
        stateRef.current.blocks.find((b) => b.id === blockId) ??
        snapshotState.blocks.find((b) => b.id === blockId);
      if (!latestParent) {
        throw new Error('Blok kebun tidak ditemukan.');
      }
      if (latestParent.ownerUid && latestParent.ownerUid !== user.uid) {
        throw new Error('Blok milik petani lain belum tersedia di cloud oleh pemiliknya.');
      }
      const ok = await runDeduplicatedBlockSave(latestParent, user.uid);
      if (ok) {
        knownCloud.add(blockId);
        return { ready: true, ownerUid: user.uid };
      }
      return { ready: false };
    },
    [user, isApproved, markCloudBlockId, runDeduplicatedBlockSave]
  );

  const flushPendingOutboxToCloud = useCallback(
    async (
      pendingItems: OutboxItem[],
      snapshotState: AppPersistedState
    ): Promise<{ syncedIds: Set<string>; lastError: Error | null }> => {
      if (!user || !user.emailVerified || !isApproved || pendingItems.length === 0) {
        return { syncedIds: new Set<string>(), lastError: null };
      }

      return flushFarmOutboxItems(pendingItems, snapshotState, {
        userUid: user.uid,
        initialKnownCloud: cloudBlockIdsRef.current,
        runDeduplicatedBlockSave,
        ensureParentBlockInCloud,
        onBlockDeletedFromCloud: (blockId) => {
          cloudBlockIdsRef.current.delete(blockId);
          cloudBlockOwnersRef.current.delete(blockId);
          setCloudBlockIds((prev) => prev.filter((id) => id !== blockId));
        },
      });
    },
    [user, isApproved, ensureParentBlockInCloud, runDeduplicatedBlockSave]
  );

  // Bounded one-time fetch + outbox flush gated strictly on authReady + verified + approved user
  useEffect(() => {
    if (!authReady) return;
    if (!user || !user.emailVerified || !isApproved) {
      loadedSessionKeyRef.current = null;
      cloudBlockIdsRef.current = new Set();
      cloudBlockOwnersRef.current = new Map();
      setCloudBlockIds([]);
      setInitialCloudLoaded(false);
      return;
    }

    const sessionKey = `${user.uid}:${isFirebaseAdmin}:${isApproved}`;
    if (loadedSessionKeyRef.current === sessionKey) return;
    loadedSessionKeyRef.current = sessionKey;
    const capturedUid = user.uid;

    void (async () => {
      await applyCloudSnapshot(capturedUid, isFirebaseAdmin);
      if (activeUidRef.current !== capturedUid) return;
      const current = stateRef.current;
      const pendingItems = current.outbox.filter(
        (o) => o.status === 'pending' && !recentlySyncedOutboxIdsRef.current.has(o.id)
      );
      if (!current.isOffline && !isBrowserOffline() && pendingItems.length > 0 && !syncingOutboxRef.current) {
        syncingOutboxRef.current = true;
        setCloudSyncing(true);
        const flushPromise = flushPendingOutboxToCloud(pendingItems, current);
        activeFlushPromiseRef.current = flushPromise;
        try {
          const { syncedIds, lastError } = await flushPromise;
          if (activeUidRef.current !== capturedUid) return;
          markOutboxItemsSynced(syncedIds, capturedUid);
          if (lastError) {
            const resolved = resolveCloudSyncError(lastError, 'background');
            if (resolved) setCloudSyncError(resolved);
          }
        } catch (err) {
          if (activeUidRef.current === capturedUid) {
            const resolved = resolveCloudSyncError(err, 'background');
            if (resolved) setCloudSyncError(resolved);
          }
        } finally {
          if (activeFlushPromiseRef.current === flushPromise) {
            activeFlushPromiseRef.current = null;
          }
          if (activeUidRef.current === capturedUid) {
            syncingOutboxRef.current = false;
            setCloudSyncing(false);
          }
        }
      }
    })();
  }, [authReady, user, isFirebaseAdmin, isApproved, applyCloudSnapshot, flushPendingOutboxToCloud, markOutboxItemsSynced]);

  // Real-time scoped Firestore listeners for blocks & active block subcollections
  useEffect(() => {
    if (!authReady || !canUseCloud || !user || state.isOffline || !initialCloudLoaded) return;
    const capturedUid = user.uid;
    const unsub = subscribeUserBlocks(
      capturedUid,
      isFirebaseAdmin,
      (remoteBlocks, meta) => {
        if (activeUidRef.current !== capturedUid) return;
        const prevCloudIds = new Set(cloudBlockIdsRef.current);
        const currentOutbox = stateRef.current.outbox;
        const pendingDelIds = new Set(
          currentOutbox
            .filter((o) => o.status === 'pending' && o.entity_type === 'block' && o.action === 'delete')
            .map((o) => o.payload_id)
        );
        const nextOwners = new Map(cloudBlockOwnersRef.current);
        for (const b of remoteBlocks) {
          if (b.ownerUid) nextOwners.set(b.id, b.ownerUid);
        }
        const remoteIds = new Set(remoteBlocks.map((b) => b.id));
        for (const oldId of prevCloudIds) {
          if (pendingDelIds.has(oldId) || (!meta.isTruncated && !remoteIds.has(oldId))) {
            nextOwners.delete(oldId);
          }
        }
        const nextCloudIds = new Set(remoteIds);
        if (meta.isTruncated) {
          for (const oldId of prevCloudIds) {
            if (!pendingDelIds.has(oldId)) nextCloudIds.add(oldId);
          }
        }
        cloudBlockOwnersRef.current = nextOwners;
        cloudBlockIdsRef.current = nextCloudIds;
        setCloudBlockIds(Array.from(nextCloudIds));

        setState((prev) => {
          const pendingDelBlocks = new Set(
            prev.outbox
              .filter((o) => o.status === 'pending' && o.entity_type === 'block' && o.action === 'delete')
              .map((o) => o.payload_id)
          );
          const pendingUpdBlocks = new Set(
            prev.outbox
              .filter((o) => o.status === 'pending' && o.entity_type === 'block' && o.action === 'update')
              .map((o) => o.payload_id)
          );
          const pendingCreateBlocks = new Set(
            prev.outbox
              .filter((o) => o.status === 'pending' && o.entity_type === 'block' && o.action === 'create')
              .map((o) => o.payload_id)
          );

          const { nextBlocks } = mergeRemoteBlocksSnapshot({
            existingBlocks: prev.blocks,
            prevCloudIds,
            remoteBlocks,
            isTruncated: meta.isTruncated,
            pendingDeleteIds: pendingDelBlocks,
            pendingUpdateIds: pendingUpdBlocks,
            pendingCreateIds: pendingCreateBlocks,
          });
          const nextBlockIdSet = new Set(nextBlocks.map((b) => b.id));
          const ownRemoteIds = remoteBlocks
            .filter((b) => b.ownerUid === capturedUid && !pendingDelBlocks.has(b.id))
            .map((b) => b.id);
          const nextOwned = Array.from(
            new Set([
              ...ownRemoteIds,
              ...prev.ownedBlockIds.filter((id) => nextBlockIdSet.has(id)),
            ])
          );
          const nextSelected =
            prev.selectedBlockId && nextBlockIdSet.has(prev.selectedBlockId)
              ? prev.selectedBlockId
              : (nextOwned[0] ?? nextBlocks[0]?.id ?? '');

          return {
            ...prev,
            blocks: nextBlocks,
            ownedBlockIds: nextOwned,
            selectedBlockId: nextSelected,
          };
        });
      },
      (err) => {
        if (activeUidRef.current === capturedUid) {
          const resolved = resolveCloudSyncError(err, 'background');
          if (resolved) setCloudSyncError(resolved);
        }
      }
    );
    return () => unsub();
  }, [authReady, canUseCloud, user, isFirebaseAdmin, state.isOffline, initialCloudLoaded]);

  useEffect(() => {
    if (!authReady || !canUseCloud || !user || state.isOffline || !initialCloudLoaded) return;
    const activeBid = state.selectedBlockId;
    if (!activeBid || !cloudBlockIdsRef.current.has(activeBid)) return;
    const capturedUid = user.uid;

    const unsub = subscribeBlockSubcollections(
      activeBid,
      (update) => {
        if (activeUidRef.current !== capturedUid) return;
        setState((prev) => {
          const pendingIds = (entity: OutboxItem['entity_type'], action: OutboxItem['action']) =>
            new Set(
              prev.outbox
                .filter(
                  (o) =>
                    o.status === 'pending' &&
                    o.entity_type === entity &&
                    o.action === action &&
                    (!o.block_id || o.block_id === activeBid)
                )
                .map((o) => o.payload_id)
            );

          return {
            ...prev,
            harvests: update.harvests
              ? mergeRemoteSubcollectionSnapshot({
                  activeBlockId: activeBid,
                  existingItems: prev.harvests,
                  remoteItems: update.harvests,
                  isTruncated: Boolean(update.truncated?.harvests),
                  pendingDeleteIds: pendingIds('harvest', 'delete'),
                  pendingUpdateIds: pendingIds('harvest', 'update'),
                  pendingCreateIds: pendingIds('harvest', 'create'),
                })
              : prev.harvests,
            fertilizations: update.fertilizations
              ? mergeRemoteSubcollectionSnapshot({
                  activeBlockId: activeBid,
                  existingItems: prev.fertilizations,
                  remoteItems: update.fertilizations,
                  isTruncated: Boolean(update.truncated?.fertilizations),
                  pendingDeleteIds: pendingIds('fertilization', 'delete'),
                  pendingUpdateIds: pendingIds('fertilization', 'update'),
                  pendingCreateIds: pendingIds('fertilization', 'create'),
                })
              : prev.fertilizations,
            cashbook: update.cashbook
              ? mergeRemoteSubcollectionSnapshot({
                  activeBlockId: activeBid,
                  existingItems: prev.cashbook,
                  remoteItems: update.cashbook,
                  isTruncated: Boolean(update.truncated?.cashbook),
                  pendingDeleteIds: pendingIds('cashbook', 'delete'),
                  pendingUpdateIds: pendingIds('cashbook', 'update'),
                  pendingCreateIds: pendingIds('cashbook', 'create'),
                })
              : prev.cashbook,
            diagnostics: update.diagnostics
              ? mergeRemoteSubcollectionSnapshot({
                  activeBlockId: activeBid,
                  existingItems: prev.diagnostics,
                  remoteItems: update.diagnostics,
                  isTruncated: Boolean(update.truncated?.diagnostics),
                  pendingDeleteIds: pendingIds('diagnostic', 'delete'),
                  pendingUpdateIds: pendingIds('diagnostic', 'update'),
                  pendingCreateIds: pendingIds('diagnostic', 'create'),
                })
              : prev.diagnostics,
          };
        });
      },
      (err) => {
        if (activeUidRef.current === capturedUid) {
          const resolved = resolveCloudSyncError(err, 'background');
          if (resolved) setCloudSyncError(resolved);
        }
      }
    );
    return () => unsub();
  }, [authReady, canUseCloud, user, state.isOffline, initialCloudLoaded, state.selectedBlockId, cloudBlockIds]);

  const completeLocationOnboarding = useCallback(
    (
      status: WeatherWindowStatus,
      rainfall7d: number,
      dryDays: number,
      coords: UserCoordinates | null
    ) => {
      setState((prev) => ({
        ...prev,
        weather: {
          status,
          rainfall_7d_mm: rainfall7d,
          dry_days_consecutive: dryDays,
          source: status === 'UNKNOWN' ? 'unavailable' : 'manual',
          spray_window_status: deriveSprayWindowStatus({
            fertilizationStatus: status,
          }),
        },
        userCoords: coords ?? prev.userCoords,
      }));
      const flagKey = getLocationFlagKey(activeUid);
      if (typeof window !== 'undefined' && flagKey) {
        try {
          window.localStorage.setItem(flagKey, '1');
        } catch {
          // ignore storage errors
        }
      }
      setLocationConfigured(true);
    },
    [activeUid]
  );

  const resetLocationOnboarding = useCallback(() => {
    const flagKey = getLocationFlagKey(activeUid);
    if (typeof window !== 'undefined' && flagKey) {
      try {
        window.localStorage.removeItem(flagKey);
      } catch {
        // ignore storage errors
      }
    }
    setLocationConfigured(false);
  }, [activeUid]);

  const setRole = useCallback((role: UserRole) => {
    setState((prev) => {
      const nextSelected =
        role === 'farmer_binaan' && !prev.ownedBlockIds.includes(prev.selectedBlockId)
          ? (prev.ownedBlockIds[0] ?? prev.blocks[0]?.id ?? '')
          : prev.selectedBlockId;
      const nextActiveTab =
        role === 'researcher_admin'
          ? 'peneliti'
          : prev.activeTab === 'peneliti'
          ? 'beranda'
          : prev.activeTab;
      if (
        prev.role === role &&
        prev.selectedBlockId === nextSelected &&
        prev.activeTab === nextActiveTab
      ) {
        return prev;
      }
      return {
        ...prev,
        role,
        selectedBlockId: nextSelected,
        activeTab: nextActiveTab,
      };
    });
  }, []);

  const setFarmerMode = useCallback((farmerMode: FarmerViewMode) => {
    setState((prev) => ({ ...prev, farmerMode }));
  }, []);

  const setActiveTab = useCallback((activeTab: ActiveTab) => {
    setState((prev) => ({ ...prev, activeTab }));
  }, []);

  const setSelectedBlockId = useCallback((selectedBlockId: string) => {
    setState((prev) => ({ ...prev, selectedBlockId }));
  }, []);

  const setWeatherCondition = useCallback(
    (
      status: WeatherWindowStatus,
      rainfall7d: number,
      dryDays: number,
      coords?: UserCoordinates | null
    ) => {
      weatherManualOverrideRef.current = true;
      setWeatherSyncNotice('');
      const spray_window_status = deriveSprayWindowStatus({
        fertilizationStatus: status,
        forecastTodayMm: status === 'DELAY_HEAVY_RAIN' ? 14 : 0,
        forecastNext3dMm: status === 'DELAY_HEAVY_RAIN' ? 42 : 4,
      });
      setState((prev) => ({
        ...prev,
        weather: {
          ...prev.weather,
          status,
          rainfall_7d_mm: rainfall7d,
          dry_days_consecutive: dryDays,
          source: status === 'UNKNOWN' ? 'unavailable' : 'manual',
          spray_window_status,
        },
        userCoords: coords !== undefined ? coords : prev.userCoords,
      }));
    },
    []
  );

  const syncWeatherFromGps = useCallback(
    async (options?: { manual?: boolean; coords?: UserCoordinates | null }) => {
      const current = stateRef.current;
      const activeBlock =
        current.blocks.find((b) => b.id === current.selectedBlockId) ?? current.blocks[0] ?? null;
      const targetCoords =
        options?.coords ??
        (activeBlock?.center_lat !== null &&
        activeBlock?.center_lat !== undefined &&
        activeBlock?.center_lng !== null &&
        activeBlock?.center_lng !== undefined
          ? { lat: activeBlock.center_lat, lng: activeBlock.center_lng }
          : current.userCoords);

      const blockId = activeBlock?.id ?? 'default-block';
      if (!targetCoords) {
        if (options?.manual) {
          setWeatherSyncNotice(
            'Koordinat GPS blok belum tersedia. Lengkapi melalui Profil Blok terlebih dahulu.'
          );
        }
        return;
      }

      if (options?.manual) {
        weatherManualOverrideRef.current = false;
        weatherRetryAfterRef.current = null;
      }

      const coordKey = `${blockId}:${targetCoords.lat.toFixed(4)},${targetCoords.lng.toFixed(4)}`;

      setWeatherSyncing(true);
      if (options?.manual) {
        setWeatherSyncNotice('');
      }

      try {
        const offlineActive = current.isOffline || isBrowserOffline();
        if (offlineActive) {
          const cached = loadCachedBlockWeather(blockId, targetCoords.lat, targetCoords.lng);
          if (cached) {
            setState((prev) => ({
              ...prev,
              weather: { ...cached.weather, source: 'cached_offline' },
            }));
            if (options?.manual) {
              setWeatherSyncNotice(
                'Mode offline aktif: menampilkan prakiraan cuaca tersimpan terakhir.'
              );
            }
          } else if (options?.manual) {
            setWeatherSyncNotice(
              'Perangkat offline dan belum ada cache cuaca untuk blok ini. Gunakan tombol manual di bawah.'
            );
          }
          return;
        }

        const res = await fetchBlockWeatherAuto(blockId, targetCoords.lat, targetCoords.lng, {
          forceNetwork: Boolean(options?.manual),
        });
        if (res.errorMessage || res.weather.source === 'cached_offline') {
          // Back off auto-retries when falling back to cache while online to prevent request loops
          weatherRetryAfterRef.current = {
            coordKey,
            retryAfterMs: Date.now() + WEATHER_RETRY_COOLDOWN_MS,
          };
        } else {
          weatherRetryAfterRef.current = null;
        }
        setState((prev) => ({
          ...prev,
          weather: res.weather,
          userCoords: prev.userCoords ?? targetCoords,
        }));
        setWeatherSyncNotice(res.errorMessage ?? '');
      } catch (err) {
        weatherRetryAfterRef.current = {
          coordKey,
          retryAfterMs: Date.now() + WEATHER_RETRY_COOLDOWN_MS,
        };
        if (options?.manual) {
          setWeatherSyncNotice(
            err instanceof Error
              ? err.message
              : 'Gagal mengambil prakiraan cuaca GPS. Gunakan tombol manual sementara.'
          );
        }
      } finally {
        setWeatherSyncing(false);
      }
    },
    []
  );

  const activeWeatherBlock =
    state.blocks.find((b) => b.id === state.selectedBlockId) ?? state.blocks[0] ?? null;
  const activeBlockLat = activeWeatherBlock?.center_lat ?? state.userCoords?.lat ?? null;
  const activeBlockLng = activeWeatherBlock?.center_lng ?? state.userCoords?.lng ?? null;
  const activeWeatherBlockId = activeWeatherBlock?.id ?? '';
  const hasDailyForecast = Boolean(
    state.weather.daily_forecast && state.weather.daily_forecast.length > 0
  );

  useEffect(() => {
    if (!activeWeatherBlockId || activeBlockLat === null || activeBlockLng === null) return;
    const coordKey = `${activeWeatherBlockId}:${activeBlockLat.toFixed(4)},${activeBlockLng.toFixed(4)}`;
    if (lastAutoWeatherBlockRef.current !== coordKey) {
      lastAutoWeatherBlockRef.current = coordKey;
      weatherManualOverrideRef.current = false;
      weatherRetryAfterRef.current = null;
    }

    if (weatherManualOverrideRef.current) return;

    const expectedLabel = formatCoordsLabel(activeBlockLat, activeBlockLng);
    const cached = loadCachedBlockWeather(activeWeatherBlockId, activeBlockLat, activeBlockLng);
    const offlineNow = state.isOffline || isBrowserOffline();

    if (offlineNow) {
      if (cached && state.weather.source !== 'cached_offline') {
        setState((prev) => ({
          ...prev,
          weather: { ...cached.weather, source: 'cached_offline' },
        }));
      }
      return;
    }

    const needsSync =
      state.weather.coords_label !== expectedLabel ||
      !hasDailyForecast ||
      state.weather.source === 'cached_offline' ||
      !cached ||
      !isWeatherCacheFresh(cached.fetchedAt);

    if (
      shouldAttemptAutoWeatherSync({
        coordKey,
        needsSync,
        retryState: weatherRetryAfterRef.current,
      })
    ) {
      void syncWeatherFromGps({
        manual: false,
        coords: { lat: activeBlockLat, lng: activeBlockLng },
      });
    }
  }, [
    activeWeatherBlockId,
    activeBlockLat,
    activeBlockLng,
    state.isOffline,
    state.weather.coords_label,
    hasDailyForecast,
    state.weather.source,
    syncWeatherFromGps,
  ]);

  const syncOutboxNow = useCallback(() => {
    if (syncingOutboxRef.current) return;
    if (isBrowserOffline()) {
      setCloudSyncError(resolveCloudSyncError(new Error('client is offline'), 'manual'));
      return;
    }

    const current = stateRef.current;
    const pendingItems = current.outbox.filter(
      (o) => o.status === 'pending' && !recentlySyncedOutboxIdsRef.current.has(o.id)
    );

    setCloudSyncError(null);
    setState((prev) => ({
      ...prev,
      isOffline: false,
    }));

    if (user && user.emailVerified && isApproved) {
      const capturedUid = user.uid;
      syncingOutboxRef.current = true;
      setCloudSyncing(true);
      const flushPromise =
        pendingItems.length > 0
          ? flushPendingOutboxToCloud(pendingItems, current)
          : Promise.resolve({ syncedIds: new Set<string>(), lastError: null });
      activeFlushPromiseRef.current = flushPromise;
      void (async () => {
        try {
          let flushError: Error | null = null;
          if (pendingItems.length > 0) {
            const { syncedIds, lastError } = await flushPromise;
            if (activeUidRef.current !== capturedUid) return;
            markOutboxItemsSynced(syncedIds, capturedUid);
            if (lastError) {
              flushError = resolveCloudSyncError(lastError, 'manual');
              setCloudSyncError(flushError);
            }
          }
          if (!flushError) {
            await applyCloudSnapshot(capturedUid, isFirebaseAdmin, { manual: true });
          }
        } catch (err) {
          if (activeUidRef.current === capturedUid) {
            setCloudSyncError(resolveCloudSyncError(err, 'manual'));
          }
        } finally {
          if (activeFlushPromiseRef.current === flushPromise) {
            activeFlushPromiseRef.current = null;
          }
          if (activeUidRef.current === capturedUid) {
            syncingOutboxRef.current = false;
            setCloudSyncing(false);
          }
        }
      })();
    }
  }, [user, isFirebaseAdmin, isApproved, flushPendingOutboxToCloud, markOutboxItemsSynced, applyCloudSnapshot]);

  const syncPendingForAccountChange = useCallback(async (): Promise<AccountSyncResult> => {
    if (!user || !user.emailVerified || !isApproved) {
      return { ok: true, syncedCount: 0, remainingPending: 0 };
    }

    const capturedUid = user.uid;
    setCloudSyncError(null);
    setState((prev) => (prev.isOffline ? { ...prev, isOffline: false } : prev));

    if (activeFlushPromiseRef.current) {
      try {
        await activeFlushPromiseRef.current;
      } catch {
        // Proceed to inspect remaining pending items below
      }
      if (activeUidRef.current !== capturedUid) {
        return { ok: true, syncedCount: 0, remainingPending: 0 };
      }
    }

    const current = stateRef.current;
    const pendingItems = current.outbox.filter(
      (o) => o.status === 'pending' && !recentlySyncedOutboxIdsRef.current.has(o.id)
    );

    // Ensure any owned local block missing from cloud also gets backed up before leaving the account
    const unbackedOwnedBlocks = current.blocks.filter(
      (b) =>
        (b.ownerUid === capturedUid || (!b.ownerUid && current.ownedBlockIds.includes(b.id))) &&
        !cloudBlockIdsRef.current.has(b.id) &&
        !pendingItems.some(
          (o) => o.entity_type === 'block' && o.action === 'create' && o.payload_id === b.id
        )
    );

    if (pendingItems.length === 0 && unbackedOwnedBlocks.length === 0) {
      return { ok: true, syncedCount: 0, remainingPending: 0 };
    }

    syncingOutboxRef.current = true;
    setCloudSyncing(true);
    let syncedCount = 0;
    let failedUnbackedBlocks = 0;
    let lastError: Error | null = null;

    try {
      for (const blk of unbackedOwnedBlocks) {
        try {
          const normalized: BlockProfile = { ...blk, ownerUid: capturedUid };
          const ok = await runDeduplicatedBlockSave(normalized, capturedUid);
          if (ok) {
            syncedCount++;
          } else {
            failedUnbackedBlocks++;
          }
        } catch (err) {
          failedUnbackedBlocks++;
          lastError = err instanceof Error ? err : new Error(String(err));
        }
      }

      if (pendingItems.length > 0 && activeUidRef.current === capturedUid) {
        const flushPromise = flushPendingOutboxToCloud(pendingItems, stateRef.current);
        activeFlushPromiseRef.current = flushPromise;
        try {
          const res = await flushPromise;
          if (activeUidRef.current !== capturedUid) {
            return { ok: true, syncedCount, remainingPending: 0 };
          }
          markOutboxItemsSynced(res.syncedIds, capturedUid);
          syncedCount += res.syncedIds.size;
          if (res.lastError) {
            lastError = res.lastError;
          }
        } finally {
          if (activeFlushPromiseRef.current === flushPromise) {
            activeFlushPromiseRef.current = null;
          }
        }
      }

      if (activeUidRef.current !== capturedUid) {
        return { ok: true, syncedCount, remainingPending: 0 };
      }

      const remainingPending =
        pendingItems.filter((o) => !recentlySyncedOutboxIdsRef.current.has(o.id)).length +
        failedUnbackedBlocks;

      if (lastError || remainingPending > 0) {
        const rawErr =
          lastError ??
          new Error(`Masih ada ${remainingPending} data yang belum dapat disinkronkan ke cloud.`);
        const finalErr =
          resolveCloudSyncError(rawErr, 'manual') ?? rawErr;
        setCloudSyncError(finalErr);
        return {
          ok: false,
          syncedCount,
          remainingPending,
          errorMessage: finalErr.message,
        };
      }

      setCloudSyncError(null);
      return { ok: true, syncedCount, remainingPending: 0 };
    } catch (err) {
      const finalErr = resolveCloudSyncError(err, 'manual') ?? (err instanceof Error ? err : new Error(String(err)));
      if (activeUidRef.current === capturedUid) {
        setCloudSyncError(finalErr);
      }
      return {
        ok: false,
        syncedCount,
        remainingPending:
          pendingItems.filter((o) => !recentlySyncedOutboxIdsRef.current.has(o.id)).length +
          failedUnbackedBlocks,
        errorMessage: finalErr.message,
      };
    } finally {
      if (activeUidRef.current === capturedUid) {
        syncingOutboxRef.current = false;
        setCloudSyncing(false);
      }
    }
  }, [
    user,
    isApproved,
    runDeduplicatedBlockSave,
    flushPendingOutboxToCloud,
    markOutboxItemsSynced,
  ]);

  const toggleOfflineMode = useCallback(() => {
    const current = stateRef.current;
    const hasPending = current.outbox.some((o) => o.status === 'pending');

    if (current.isOffline || hasPending) {
      syncOutboxNow();
      return;
    }

    setState((prev) => ({ ...prev, isOffline: true }));
  }, [syncOutboxNow]);

  const backupBlockToCloud = useCallback(
    async (blockId: string) => {
      if (!user || !user.emailVerified || !isApproved) return;
      const capturedUid = user.uid;
      const current = stateRef.current;
      const targetBlock = current.blocks.find((b) => b.id === blockId);
      if (!targetBlock) return;

      setCloudSyncing(true);
      setCloudSyncError(null);
      try {
        if (!targetBlock.ownerUid || targetBlock.ownerUid === capturedUid) {
          const normalizedBlock: BlockProfile = { ...targetBlock, ownerUid: capturedUid };
          await runDeduplicatedBlockSave(normalizedBlock, capturedUid);
          if (activeUidRef.current !== capturedUid) return;
          const pendingForBlock = current.outbox.filter(
            (o) =>
              o.status === 'pending' &&
              (o.entity_type === 'block' ? o.payload_id === blockId : o.block_id === blockId)
          );
          if (pendingForBlock.length > 0) {
            const { syncedIds, lastError } = await flushPendingOutboxToCloud(
              pendingForBlock,
              current
            );
            if (activeUidRef.current !== capturedUid) return;
            markOutboxItemsSynced(syncedIds, capturedUid);
            if (lastError) {
              setCloudSyncError(lastError);
            }
          }
          setState((prev) => ({
            ...prev,
            isOffline: false,
            blocks: prev.blocks.map((b) => (b.id === blockId ? normalizedBlock : b)),
            ownedBlockIds: Array.from(new Set([blockId, ...prev.ownedBlockIds])),
            lastSyncedAt: new Date().toISOString(),
          }));
          return;
        }

        const result = await seedBlockSnapshotToFirestore(
          capturedUid,
          targetBlock,
          current.harvests,
          current.fertilizations,
          current.cashbook,
          current.diagnostics
        );
        if (activeUidRef.current !== capturedUid) return;
        const {
          scopedBlock,
          seededHarvests,
          seededFertilizations,
          seededCashbook,
          seededDiagnostics,
          copiedPhotoCount,
          alreadyExisted,
          omittedCounts,
        } = result;

        markCloudBlockId(scopedBlock.id, scopedBlock.ownerUid);
        setState((prev) => ({
          ...prev,
          blocks: mergeById([scopedBlock], prev.blocks),
          harvests: mergeById(seededHarvests, prev.harvests),
          fertilizations: mergeById(seededFertilizations, prev.fertilizations),
          cashbook: mergeById(seededCashbook, prev.cashbook),
          diagnostics: mergeById(seededDiagnostics, prev.diagnostics),
          ownedBlockIds: Array.from(new Set([scopedBlock.id, ...prev.ownedBlockIds])),
          selectedBlockId: scopedBlock.id,
          lastSyncedAt: new Date().toISOString(),
        }));

        const copiedTotal =
          seededHarvests.length +
          seededFertilizations.length +
          seededCashbook.length +
          seededDiagnostics.length;
        const omittedTotal =
          omittedCounts.harvests +
          omittedCounts.fertilizations +
          omittedCounts.cashbook +
          omittedCounts.diagnostics;
        const photoNote =
          copiedPhotoCount > 0 || omittedCounts.photos > 0
            ? ` Foto diagnosis: ${copiedPhotoCount} disalin${
                omittedCounts.photos > 0 ? `, ${omittedCounts.photos} tidak tersedia/gagal diunggah` : ''
              }.`
            : '';

        if (alreadyExisted) {
          return {
            kind: 'existing_snapshot' as const,
            message: `Profil salinan blok "${scopedBlock.block_name}" di cloud sudah diperbarui (riwayat yang sudah ada tidak digandakan).`,
          };
        }
        return {
          kind: omittedCounts.photos > 0 ? ('partial_snapshot' as const) : ('full_backup' as const),
          copiedCount: copiedTotal,
          copiedPhotoCount,
          omittedCount: omittedTotal,
          photosOmitted: omittedCounts.photos,
          message: `Salinan Penuh blok "${scopedBlock.block_name}" selesai: ${copiedTotal} catatan disalin (${seededHarvests.length} panen, ${seededFertilizations.length} pupuk, ${seededCashbook.length} kas, ${seededDiagnostics.length} diagnosis).${photoNote}`,
        };
      } catch (err) {
        if (activeUidRef.current === capturedUid) {
          setCloudSyncError(resolveCloudSyncError(err, 'manual'));
        }
        return undefined;
      } finally {
        if (activeUidRef.current === capturedUid) {
          setCloudSyncing(false);
        }
      }
    },
    [user, isApproved, markCloudBlockId, runDeduplicatedBlockSave, flushPendingOutboxToCloud, markOutboxItemsSynced]
  );

  const addBlock = useCallback(
    (blockInput: Omit<BlockProfile, 'id' | 'created_at'>) => {
      const newId = makeUniqueId('blk');
      const outboxId = makeUniqueId('ob');
      const normalizedMonth =
        typeof blockInput.planting_month === 'number' &&
        Number.isFinite(blockInput.planting_month) &&
        blockInput.planting_month >= 1 &&
        blockInput.planting_month <= 12
          ? Math.round(blockInput.planting_month)
          : null;
      const newBlock: BlockProfile = {
        ...blockInput,
        area_ha: Math.min(10000, Math.max(0.01, round2(Number(blockInput.area_ha) || 1))),
        planting_year: Math.min(2100, Math.max(1970, Math.round(Number(blockInput.planting_year) || 2018))),
        planting_month: normalizedMonth,
        total_palms: Math.min(1000000, Math.max(1, Math.round(Number(blockInput.total_palms) || 136))),
        id: newId,
        ownerUid: user?.emailVerified ? user.uid : undefined,
        created_at: getLocalIsoDate(),
      };
      const wasOffline = stateRef.current.isOffline;

      setState((prev) => {
        const outboxEntry: OutboxItem = {
          id: outboxId,
          entity_type: 'block',
          action: 'create',
          payload_id: newId,
          summary: `Blok baru: ${newBlock.block_name} (${newBlock.farmer_name})`,
          created_at: new Date().toISOString(),
          status: 'pending',
        };
        return {
          ...prev,
          blocks: [newBlock, ...prev.blocks],
          ownedBlockIds: [newId, ...prev.ownedBlockIds],
          selectedBlockId: newId,
          outbox: [outboxEntry, ...prev.outbox],
        };
      });

      if (!wasOffline && !isBrowserOffline() && canUseCloud && user) {
        const capturedUid = user.uid;
        void enqueueBlockCloudOp(newId, async () => {
          const saved = await runDeduplicatedBlockSave(newBlock, capturedUid);
          if (!saved || activeUidRef.current !== capturedUid) return;
          setCloudSyncError(null);
          markOutboxItemsSynced(new Set([outboxId]), capturedUid);
        }).catch((err) => {
          if (activeUidRef.current === capturedUid) {
            const resolved = resolveCloudSyncError(err, 'background');
            if (resolved) setCloudSyncError(resolved);
          }
        });
      }

      return newId;
    },
    [user, canUseCloud, enqueueBlockCloudOp, markOutboxItemsSynced, runDeduplicatedBlockSave]
  );

  const updateBlockProfile = useCallback(
    (blockId: string, updates: BlockProfileUpdates) => {
      const snapshotBefore = stateRef.current;
      const existingBlock = snapshotBefore.blocks.find((b) => b.id === blockId);
      if (!existingBlock) return;

      const hasMonthUpdate = Object.prototype.hasOwnProperty.call(updates, 'planting_month');
      const normalizedMonth = hasMonthUpdate
        ? typeof updates.planting_month === 'number' &&
          Number.isFinite(updates.planting_month) &&
          updates.planting_month >= 1 &&
          updates.planting_month <= 12
          ? Math.round(updates.planting_month)
          : null
        : existingBlock.planting_month ?? null;
      const updatedBlock: BlockProfile = {
        ...existingBlock,
        ...updates,
        area_ha: Math.min(10000, Math.max(0.01, round2(Number(updates.area_ha) || existingBlock.area_ha))),
        planting_year: Math.min(2100, Math.max(1970, Math.round(Number(updates.planting_year) || existingBlock.planting_year))),
        planting_month: normalizedMonth,
        total_palms: Math.min(1000000, Math.max(1, Math.round(Number(updates.total_palms) || existingBlock.total_palms))),
      };
      const snapshotWithUpdate: AppPersistedState = {
        ...snapshotBefore,
        blocks: snapshotBefore.blocks.map((b) => (b.id === blockId ? updatedBlock : b)),
      };
      const outboxId = makeUniqueId('ob');
      const wasOffline = snapshotBefore.isOffline;

      setState((prev) => {
        const outboxEntry: OutboxItem = {
          id: outboxId,
          entity_type: 'block',
          action: 'update',
          payload_id: blockId,
          summary: `Pembaruan profil kebun: ${updatedBlock.block_name} (${updatedBlock.farmer_name})`,
          created_at: new Date().toISOString(),
          status: 'pending',
        };
        const nextUserCoords =
          typeof updates.center_lat === 'number' &&
          Number.isFinite(updates.center_lat) &&
          typeof updates.center_lng === 'number' &&
          Number.isFinite(updates.center_lng)
            ? { lat: updates.center_lat, lng: updates.center_lng }
            : prev.userCoords;
        return {
          ...prev,
          userCoords: nextUserCoords,
          blocks: prev.blocks.map((b) => (b.id === blockId ? updatedBlock : b)),
          outbox: [outboxEntry, ...prev.outbox],
        };
      });

      if (!wasOffline && !isBrowserOffline() && canUseCloud && user) {
        const capturedUid = user.uid;
        void enqueueBlockCloudOp(blockId, async () => {
          const knownCloud = new Set(cloudBlockIdsRef.current);
          const resolved = await ensureParentBlockInCloud(blockId, snapshotWithUpdate, knownCloud);
          if (activeUidRef.current !== capturedUid) return;
          if (!resolved.ready) {
            throw new Error('Blok kebun belum tersinkron ke cloud.');
          }
          await updateBlockProfileInFirestore(
            updatedBlock,
            resolved.ownerUid ?? updatedBlock.ownerUid ?? capturedUid
          );
          if (activeUidRef.current !== capturedUid) return;
          setCloudSyncError(null);
          markOutboxItemsSynced(new Set([outboxId]), capturedUid);
        }).catch((err) => {
          if (activeUidRef.current === capturedUid) {
            const resolvedErr = resolveCloudSyncError(err, 'background');
            if (resolvedErr) setCloudSyncError(resolvedErr);
          }
        });
      }
    },
    [user, canUseCloud, enqueueBlockCloudOp, ensureParentBlockInCloud, markOutboxItemsSynced]
  );

  const updateBlockLabCorrection = useCallback(
    (blockId: string, lab: LabCorrection) => {
      const outboxId = makeUniqueId('ob');
      const snapshotBefore = stateRef.current;
      const wasOffline = snapshotBefore.isOffline;
      const snapshotWithUpdate: AppPersistedState = {
        ...snapshotBefore,
        blocks: snapshotBefore.blocks.map((b) =>
          b.id === blockId ? { ...b, lab_correction: lab } : b
        ),
      };

      setState((prev) => {
        const outboxEntry: OutboxItem = {
          id: outboxId,
          entity_type: 'block',
          action: 'update',
          payload_id: blockId,
          summary: `Pembaruan Koreksi Lab LSU/SSU`,
          created_at: new Date().toISOString(),
          status: 'pending',
        };
        return {
          ...prev,
          blocks: prev.blocks.map((b) => (b.id === blockId ? { ...b, lab_correction: lab } : b)),
          outbox: [outboxEntry, ...prev.outbox],
        };
      });

      if (!wasOffline && !isBrowserOffline() && canUseCloud && user) {
        const capturedUid = user.uid;
        void enqueueBlockCloudOp(blockId, async () => {
          const knownCloud = new Set(cloudBlockIdsRef.current);
          const resolved = await ensureParentBlockInCloud(blockId, snapshotWithUpdate, knownCloud);
          if (activeUidRef.current !== capturedUid) return;
          if (!resolved.ready) {
            throw new Error('Blok kebun belum tersinkron ke cloud.');
          }
          await updateBlockLabInFirestore(blockId, lab);
          if (activeUidRef.current !== capturedUid) return;
          setCloudSyncError(null);
          markOutboxItemsSynced(new Set([outboxId]), capturedUid);
        }).catch((err) => {
          if (activeUidRef.current === capturedUid) {
            const resolvedErr = resolveCloudSyncError(err, 'background');
            if (resolvedErr) setCloudSyncError(resolvedErr);
          }
        });
      }
    },
    [user, canUseCloud, enqueueBlockCloudOp, ensureParentBlockInCloud, markOutboxItemsSynced]
  );

  const deleteBlock = useCallback(
    (blockId: string) => {
      const snapshotBefore = stateRef.current;
      const existing = snapshotBefore.blocks.find((b) => b.id === blockId);
      if (!existing) return;

      const hasPendingCreate = snapshotBefore.outbox.some(
        (o) =>
          o.status === 'pending' &&
          o.entity_type === 'block' &&
          o.action === 'create' &&
          o.payload_id === blockId
      );
      const delOutboxId = hasPendingCreate ? null : makeUniqueId('ob');
      const wasOffline = snapshotBefore.isOffline;

      setState((prev) => {
        const nextBlocks = prev.blocks.filter((b) => b.id !== blockId);
        const nextOwned = prev.ownedBlockIds.filter((id) => id !== blockId);
        const nextSelected =
          prev.selectedBlockId === blockId
            ? (nextOwned[0] ?? nextBlocks[0]?.id ?? '')
            : prev.selectedBlockId;

        const filteredOutbox = prev.outbox.filter((o) => {
          if (o.status !== 'pending') return true;
          if (o.entity_type === 'block' && o.payload_id === blockId) return false;
          if (o.block_id === blockId) return false;
          return true;
        });

        const addedOutbox: OutboxItem[] = delOutboxId
          ? [
              {
                id: delOutboxId,
                entity_type: 'block',
                action: 'delete',
                payload_id: blockId,
                summary: `Hapus blok: ${existing.block_name} (${existing.farmer_name})`,
                created_at: new Date().toISOString(),
                status: 'pending',
              },
            ]
          : [];

        return {
          ...prev,
          blocks: nextBlocks,
          ownedBlockIds: nextOwned,
          selectedBlockId: nextSelected,
          harvests: prev.harvests.filter((h) => h.block_id !== blockId),
          fertilizations: prev.fertilizations.filter((f) => f.block_id !== blockId),
          cashbook: prev.cashbook.filter((c) => c.block_id !== blockId),
          diagnostics: prev.diagnostics.filter((d) => d.block_id !== blockId),
          outbox: [...addedOutbox, ...filteredOutbox],
        };
      });

      if (delOutboxId && !wasOffline && !isBrowserOffline() && canUseCloud && user) {
        const capturedUid = user.uid;
        void enqueueBlockCloudOp(blockId, async () => {
          const existsRemote =
            cloudBlockIdsRef.current.has(blockId) ||
            (await getRemoteBlockMeta(blockId)).exists;
          if (activeUidRef.current !== capturedUid) return;
          if (existsRemote) {
            await deleteBlockFromFirestore(blockId);
            cloudBlockIdsRef.current.delete(blockId);
            cloudBlockOwnersRef.current.delete(blockId);
            setCloudBlockIds((prev) => prev.filter((id) => id !== blockId));
          }
          if (activeUidRef.current !== capturedUid) return;
          setCloudSyncError(null);
          markOutboxItemsSynced(new Set([delOutboxId]), capturedUid);
        }).catch((err) => {
          if (activeUidRef.current === capturedUid) {
            const resolvedErr = resolveCloudSyncError(err, 'background');
            if (resolvedErr) setCloudSyncError(resolvedErr);
          }
        });
      }
    },
    [user, canUseCloud, enqueueBlockCloudOp, markOutboxItemsSynced]
  );

  const addHarvest = useCallback(
    (harvestInput: Omit<HarvestLog, 'id'>) => {
      const harvestId = makeUniqueId('hrv');
      const outboxId = makeUniqueId('ob');
      const safeWeight = Math.min(10000000, Math.max(0.5, round2(Number(harvestInput.total_weight_kg) || 0.5)));
      const safeBunches = Math.min(1000000, Math.max(1, Math.round(Number(harvestInput.bunches_count) || 1)));
      const rawDeduction = Number(harvestInput.sorting_deduction_kg ?? 0);
      const safeDeduction =
        Number.isFinite(rawDeduction) && rawDeduction > 0
          ? Math.min(safeWeight, round2(rawDeduction))
          : 0;
      const rawLoose = harvestInput.loose_fruit_kg;
      const safeLooseFruit =
        typeof rawLoose === 'number' && Number.isFinite(rawLoose) && rawLoose >= 0
          ? Math.min(10000000, round2(rawLoose))
          : undefined;
      const safePrice = Math.min(1000000, Math.max(1, Math.round(Number(harvestInput.price_per_kg_idr) || 1)));
      const netWeight = Math.max(0, round2(safeWeight - safeDeduction));
      const safeBjr = Math.min(200, Math.max(0, round2(Number(harvestInput.bjr) || safeWeight / safeBunches)));
      const rawGross = Number(harvestInput.gross_revenue_idr);
      const safeGross = Number.isFinite(rawGross)
        ? Math.max(0, Math.round(rawGross))
        : Math.round(netWeight * safePrice);

      const newHarvest: HarvestLog = {
        ...harvestInput,
        id: harvestId,
        bunches_count: safeBunches,
        total_weight_kg: safeWeight,
        sorting_deduction_kg: safeDeduction > 0 ? safeDeduction : undefined,
        loose_fruit_kg: safeLooseFruit,
        price_per_kg_idr: safePrice,
        bjr: safeBjr,
        gross_revenue_idr: safeGross,
      };
      const deductionNote =
        safeDeduction > 0 ? ` (netto ${netWeight} kg, pot. ${safeDeduction} kg)` : '';
      const cashEntry: CashbookEntry = {
        id: `csh-${harvestId}`,
        block_id: newHarvest.block_id,
        date: newHarvest.date,
        type: 'income',
        category: 'harvest',
        description: `Penjualan TBS (${newHarvest.total_weight_kg} kg @ Rp ${newHarvest.price_per_kg_idr})${deductionNote}`.slice(0, 240),
        amount_idr: newHarvest.gross_revenue_idr,
        linked_ref_id: harvestId,
      };
      const wasOffline = stateRef.current.isOffline;
      const snapshotBefore = stateRef.current;
      const targetBlock = snapshotBefore.blocks.find((b) => b.id === newHarvest.block_id);

      const rotRes = recomputeBlockHarvestRotations(
        [newHarvest, ...snapshotBefore.harvests],
        newHarvest.block_id
      );
      const normalizedNewHarvest =
        rotRes.harvests.find((h) => h.id === harvestId) ?? newHarvest;
      const neighborRotUpdates = rotRes.changedHarvests.filter((h) => h.id !== harvestId);
      const neighborOutboxEntries: OutboxItem[] = neighborRotUpdates
        .filter(
          (nh) =>
            !snapshotBefore.outbox.some(
              (o) =>
                o.status === 'pending' &&
                o.entity_type === 'harvest' &&
                o.action === 'create' &&
                o.payload_id === nh.id
            )
        )
        .map((nh) => ({
          id: makeUniqueId('ob'),
          entity_type: 'harvest',
          action: 'update',
          payload_id: nh.id,
          block_id: nh.block_id,
          summary: `Kalibrasi rotasi panen (${nh.date})`,
          created_at: new Date().toISOString(),
          status: 'pending',
        }));

      setState((prev) => {
        const prevRot = recomputeBlockHarvestRotations(
          [newHarvest, ...prev.harvests],
          newHarvest.block_id
        );
        const outboxEntry: OutboxItem = {
          id: outboxId,
          entity_type: 'harvest',
          action: 'create',
          payload_id: harvestId,
          block_id: newHarvest.block_id,
          summary: `Panen ${newHarvest.total_weight_kg} kg (BJR ${newHarvest.bjr} kg)`,
          created_at: new Date().toISOString(),
          status: 'pending',
        };
        return {
          ...prev,
          harvests: prevRot.harvests,
          cashbook: [cashEntry, ...prev.cashbook],
          outbox: [outboxEntry, ...neighborOutboxEntries, ...prev.outbox],
        };
      });

      if (!wasOffline && !isBrowserOffline() && canUseCloud && user) {
        const capturedUid = user.uid;
        void enqueueBlockCloudOp(newHarvest.block_id, async () => {
          const knownCloud = new Set(cloudBlockIdsRef.current);
          const resolved = await ensureParentBlockInCloud(
            newHarvest.block_id,
            snapshotBefore,
            knownCloud
          );
          if (activeUidRef.current !== capturedUid) return;
          if (!resolved.ready) {
            throw new Error('Blok kebun belum siap untuk menyimpan data panen ke cloud.');
          }
          const ownerUid = resolved.ownerUid ?? targetBlock?.ownerUid ?? capturedUid;
          await saveHarvestToFirestore(normalizedNewHarvest, cashEntry, ownerUid);
          for (const nh of neighborRotUpdates) {
            await updateHarvestInFirestore(nh, ownerUid);
          }
          if (activeUidRef.current !== capturedUid) return;
          setCloudSyncError(null);
          markOutboxItemsSynced(
            new Set([outboxId, ...neighborOutboxEntries.map((o) => o.id)]),
            capturedUid
          );
        }).catch((err) => {
          if (activeUidRef.current === capturedUid) {
            const resolvedErr = resolveCloudSyncError(err, 'background');
            if (resolvedErr) setCloudSyncError(resolvedErr);
          }
        });
      }
    },
    [user, canUseCloud, enqueueBlockCloudOp, ensureParentBlockInCloud, markOutboxItemsSynced]
  );

  const addFertilization = useCallback(
    (fertInput: Omit<FertilizationLog, 'id'>) => {
      const fertId = makeUniqueId('frt');
      const outboxId = makeUniqueId('ob');
      const safeSacks = Math.min(100000, Math.max(0.01, round2(Number(fertInput.sacks_used) || 1)));
      const safeTotalKg = Math.min(1000000, Math.max(0.1, round2(Number(fertInput.total_kg) || 1)));
      const safeFertCost = Math.max(0, Math.round(Number(fertInput.fertilizer_cost_idr) || 0));
      const safeLaborCost = Math.max(0, Math.round(Number(fertInput.labor_cost_idr) || 0));
      const cleanNotes = fertInput.notes?.trim().slice(0, 500) || undefined;

      const newFert: FertilizationLog = {
        ...fertInput,
        id: fertId,
        sacks_used: safeSacks,
        total_kg: safeTotalKg,
        fertilizer_cost_idr: safeFertCost,
        labor_cost_idr: safeLaborCost,
        notes: cleanNotes,
      };
      const baseLabel = FERTILIZER_LABELS[newFert.fertilizer_type] ?? newFert.fertilizer_type;
      const fertLabel = cleanNotes ? `${baseLabel} (${cleanNotes})` : baseLabel;
      const newCashEntries: CashbookEntry[] = [];
      if (newFert.fertilizer_cost_idr > 0) {
        newCashEntries.push({
          id: `csh-f-${fertId}`,
          block_id: newFert.block_id,
          date: newFert.date,
          type: 'expense',
          category: 'fertilizer',
          description: `Pupuk ${fertLabel} (${newFert.sacks_used} sak / ${newFert.total_kg} kg)`.slice(0, 240),
          amount_idr: newFert.fertilizer_cost_idr,
          linked_ref_id: fertId,
        });
      }
      if (newFert.labor_cost_idr > 0) {
        newCashEntries.push({
          id: `csh-fl-${fertId}`,
          block_id: newFert.block_id,
          date: newFert.date,
          type: 'expense',
          category: 'fertilizer_labor',
          description: `Upah Tabur Pupuk ${fertLabel}`.slice(0, 240),
          amount_idr: newFert.labor_cost_idr,
          linked_ref_id: fertId,
        });
      }

      const wasOffline = stateRef.current.isOffline;
      const snapshotBefore = stateRef.current;
      const targetBlock = snapshotBefore.blocks.find((b) => b.id === newFert.block_id);

      setState((prev) => {
        const outboxEntry: OutboxItem = {
          id: outboxId,
          entity_type: 'fertilization',
          action: 'create',
          payload_id: fertId,
          block_id: newFert.block_id,
          summary: `Pemupukan ${fertLabel} (${newFert.sacks_used} sak)`,
          created_at: new Date().toISOString(),
          status: 'pending',
        };
        return {
          ...prev,
          fertilizations: [newFert, ...prev.fertilizations],
          cashbook: [...newCashEntries, ...prev.cashbook],
          outbox: [outboxEntry, ...prev.outbox],
        };
      });

      if (!wasOffline && !isBrowserOffline() && canUseCloud && user) {
        const capturedUid = user.uid;
        void enqueueBlockCloudOp(newFert.block_id, async () => {
          const knownCloud = new Set(cloudBlockIdsRef.current);
          const resolved = await ensureParentBlockInCloud(
            newFert.block_id,
            snapshotBefore,
            knownCloud
          );
          if (activeUidRef.current !== capturedUid) return;
          if (!resolved.ready) {
            throw new Error('Blok kebun belum siap untuk menyimpan pemupukan ke cloud.');
          }
          const ownerUid = resolved.ownerUid ?? targetBlock?.ownerUid ?? capturedUid;
          await saveFertilizationToFirestore(newFert, newCashEntries, ownerUid);
          if (activeUidRef.current !== capturedUid) return;
          setCloudSyncError(null);
          markOutboxItemsSynced(new Set([outboxId]), capturedUid);
        }).catch((err) => {
          if (activeUidRef.current === capturedUid) {
            const resolvedErr = resolveCloudSyncError(err, 'background');
            if (resolvedErr) setCloudSyncError(resolvedErr);
          }
        });
      }
    },
    [user, canUseCloud, enqueueBlockCloudOp, ensureParentBlockInCloud, markOutboxItemsSynced]
  );

  const updateHarvest = useCallback(
    (harvestId: string, updates: HarvestEditPayload) => {
      const snapshotBefore = stateRef.current;
      const existing = snapshotBefore.harvests.find((h) => h.id === harvestId);
      if (!existing) return;

      const safeDate = isValidIsoDate(updates.date) ? updates.date : existing.date;
      const syncRes = syncHarvestEdit({
        harvestId,
        updates: { ...updates, date: safeDate },
        harvests: snapshotBefore.harvests,
        cashbook: snapshotBefore.cashbook,
      });
      if (!syncRes) return;

      const harvestOutboxMap = new Map<string, { id: string; action: 'create' | 'update' }>();
      syncRes.changedHarvests.forEach((h) => {
        const hasPendingCreate = snapshotBefore.outbox.some(
          (o) =>
            o.status === 'pending' &&
            o.entity_type === 'harvest' &&
            o.action === 'create' &&
            o.payload_id === h.id
        );
        harvestOutboxMap.set(h.id, {
          id: makeUniqueId('ob'),
          action: hasPendingCreate ? 'create' : 'update',
        });
      });

      const cashOutboxInfo = syncRes.updatedCashEntry
        ? (() => {
            const cashId = syncRes.updatedCashEntry!.id;
            const hasPendingCreate = snapshotBefore.outbox.some(
              (o) =>
                o.status === 'pending' &&
                o.entity_type === 'cashbook' &&
                o.action === 'create' &&
                o.payload_id === cashId
            );
            return {
              id: makeUniqueId('ob'),
              action: (hasPendingCreate ? 'create' : 'update') as 'create' | 'update',
              entry: syncRes.updatedCashEntry!,
            };
          })()
        : null;

      const wasOffline = snapshotBefore.isOffline;
      const targetBlock = snapshotBefore.blocks.find((b) => b.id === existing.block_id);
      const snapshotWithUpdate: AppPersistedState = {
        ...snapshotBefore,
        harvests: syncRes.harvests,
        cashbook: syncRes.cashbook,
      };

      setState((prev) => {
        const prevSync = syncHarvestEdit({
          harvestId,
          updates: { ...updates, date: safeDate },
          harvests: prev.harvests,
          cashbook: prev.cashbook,
        });
        if (!prevSync) return prev;

        const changedIds = new Set(prevSync.changedHarvests.map((h) => h.id));
        const filteredOutbox = prev.outbox.filter((o) => {
          if (o.status !== 'pending') return true;
          if (o.entity_type === 'harvest' && changedIds.has(o.payload_id)) {
            const mapped = harvestOutboxMap.get(o.payload_id);
            if (mapped && (o.action === 'update' || mapped.action === 'create')) {
              return false;
            }
          }
          if (
            cashOutboxInfo &&
            o.entity_type === 'cashbook' &&
            o.payload_id === cashOutboxInfo.entry.id &&
            (o.action === 'update' || (cashOutboxInfo.action === 'create' && o.action === 'create'))
          ) {
            return false;
          }
          return true;
        });

        const addedOutbox: OutboxItem[] = [];
        prevSync.changedHarvests.forEach((h) => {
          const mapped = harvestOutboxMap.get(h.id);
          if (mapped) {
            addedOutbox.push({
              id: mapped.id,
              entity_type: 'harvest',
              action: mapped.action,
              payload_id: h.id,
              block_id: h.block_id,
              summary:
                h.id === harvestId
                  ? `Edit panen ${h.total_weight_kg} kg (${h.date})`
                  : `Kalibrasi rotasi panen (${h.date})`,
              created_at: new Date().toISOString(),
              status: 'pending',
            });
          }
        });
        if (prevSync.updatedCashEntry && cashOutboxInfo) {
          addedOutbox.push({
            id: cashOutboxInfo.id,
            entity_type: 'cashbook',
            action: cashOutboxInfo.action,
            payload_id: prevSync.updatedCashEntry.id,
            block_id: existing.block_id,
            summary: `Sinkron kas panen: ${prevSync.updatedCashEntry.description}`,
            created_at: new Date().toISOString(),
            status: 'pending',
          });
        }

        return {
          ...prev,
          harvests: prevSync.harvests,
          cashbook: prevSync.cashbook,
          outbox: [...addedOutbox, ...filteredOutbox],
        };
      });

      if (!wasOffline && !isBrowserOffline() && canUseCloud && user) {
        const capturedUid = user.uid;
        void enqueueBlockCloudOp(existing.block_id, async () => {
          const knownCloud = new Set(cloudBlockIdsRef.current);
          const resolved = await ensureParentBlockInCloud(
            existing.block_id,
            snapshotWithUpdate,
            knownCloud
          );
          if (activeUidRef.current !== capturedUid) return;
          if (!resolved.ready) {
            throw new Error('Blok kebun belum siap untuk memperbarui panen ke cloud.');
          }
          const ownerUid = resolved.ownerUid ?? targetBlock?.ownerUid ?? capturedUid;
          for (const h of syncRes.changedHarvests) {
            const mapped = harvestOutboxMap.get(h.id);
            if (!mapped) continue;
            if (mapped.action === 'create') {
              await saveHarvestToFirestore(
                h,
                syncRes.updatedCashEntry ?? {
                  id: `csh-${h.id}`,
                  block_id: h.block_id,
                  date: h.date,
                  type: 'income',
                  category: 'harvest',
                  description: `Panen TBS (${h.total_weight_kg} kg)`,
                  amount_idr: h.gross_revenue_idr,
                  linked_ref_id: h.id,
                },
                ownerUid,
                { skipIfExists: true }
              );
            } else {
              await updateHarvestInFirestore(h, ownerUid);
            }
          }
          if (cashOutboxInfo && harvestOutboxMap.get(harvestId)?.action !== 'create') {
            if (cashOutboxInfo.action === 'create') {
              await saveCashbookToFirestore(cashOutboxInfo.entry, ownerUid, { skipIfExists: true });
            } else {
              await updateCashbookInFirestore(cashOutboxInfo.entry, ownerUid);
            }
          }
          if (activeUidRef.current !== capturedUid) return;
          setCloudSyncError(null);
          const syncedSet = new Set<string>();
          harvestOutboxMap.forEach((v) => syncedSet.add(v.id));
          if (cashOutboxInfo) syncedSet.add(cashOutboxInfo.id);
          markOutboxItemsSynced(syncedSet, capturedUid);
        }).catch((err) => {
          if (activeUidRef.current === capturedUid) {
            const resolvedErr = resolveCloudSyncError(err, 'background');
            if (resolvedErr) setCloudSyncError(resolvedErr);
          }
        });
      }
    },
    [user, canUseCloud, enqueueBlockCloudOp, ensureParentBlockInCloud, markOutboxItemsSynced]
  );

  const deleteHarvest = useCallback(
    (harvestId: string) => {
      const snapshotBefore = stateRef.current;
      const existing = snapshotBefore.harvests.find((h) => h.id === harvestId);
      if (!existing) return;

      const syncRes = syncHarvestDelete({
        harvestId,
        harvests: snapshotBefore.harvests,
        cashbook: snapshotBefore.cashbook,
      });
      if (!syncRes) return;

      const hasPendingHarvestCreate = snapshotBefore.outbox.some(
        (o) =>
          o.status === 'pending' &&
          o.entity_type === 'harvest' &&
          o.action === 'create' &&
          o.payload_id === harvestId
      );
      const harvestDelOutboxId = hasPendingHarvestCreate ? null : makeUniqueId('ob');

      const cashDelOutboxMap = new Map<string, string>();
      syncRes.deletedCashIds.forEach((cId) => {
        const hasPendingCreate = snapshotBefore.outbox.some(
          (o) =>
            o.status === 'pending' &&
            o.entity_type === 'cashbook' &&
            o.action === 'create' &&
            o.payload_id === cId
        );
        if (!hasPendingCreate) {
          cashDelOutboxMap.set(cId, makeUniqueId('ob'));
        }
      });

      const harvestUpdOutboxMap = new Map<string, string>();
      syncRes.changedHarvests.forEach((h) => {
        const hasPendingCreate = snapshotBefore.outbox.some(
          (o) =>
            o.status === 'pending' &&
            o.entity_type === 'harvest' &&
            o.action === 'create' &&
            o.payload_id === h.id
        );
        if (!hasPendingCreate) {
          harvestUpdOutboxMap.set(h.id, makeUniqueId('ob'));
        }
      });

      const wasOffline = snapshotBefore.isOffline;
      const targetBlock = snapshotBefore.blocks.find((b) => b.id === existing.block_id);

      setState((prev) => {
        const prevSync = syncHarvestDelete({
          harvestId,
          harvests: prev.harvests,
          cashbook: prev.cashbook,
        });
        if (!prevSync) return prev;

        const deletedCashSet = new Set(prevSync.deletedCashIds);
        const replacedHarvestUpdIds = new Set(prevSync.changedHarvests.map((h) => h.id));
        const filteredOutbox = prev.outbox.filter((o) => {
          if (o.status !== 'pending') return true;
          if (o.entity_type === 'harvest' && o.payload_id === harvestId) return false;
          if (o.entity_type === 'cashbook' && deletedCashSet.has(o.payload_id)) return false;
          if (
            o.entity_type === 'harvest' &&
            o.action === 'update' &&
            replacedHarvestUpdIds.has(o.payload_id)
          ) {
            return false;
          }
          return true;
        });

        const addedOutbox: OutboxItem[] = [];
        if (harvestDelOutboxId) {
          addedOutbox.push({
            id: harvestDelOutboxId,
            entity_type: 'harvest',
            action: 'delete',
            payload_id: harvestId,
            block_id: existing.block_id,
            summary: `Hapus panen ${existing.total_weight_kg} kg (${existing.date})`,
            created_at: new Date().toISOString(),
            status: 'pending',
          });
        }
        prevSync.deletedCashIds.forEach((cId) => {
          const obId = cashDelOutboxMap.get(cId);
          if (obId) {
            addedOutbox.push({
              id: obId,
              entity_type: 'cashbook',
              action: 'delete',
              payload_id: cId,
              block_id: existing.block_id,
              summary: `Hapus kas panen (${existing.date})`,
              created_at: new Date().toISOString(),
              status: 'pending',
            });
          }
        });
        prevSync.changedHarvests.forEach((h) => {
          const obId = harvestUpdOutboxMap.get(h.id);
          if (obId) {
            addedOutbox.push({
              id: obId,
              entity_type: 'harvest',
              action: 'update',
              payload_id: h.id,
              block_id: h.block_id,
              summary: `Kalibrasi rotasi panen (${h.date})`,
              created_at: new Date().toISOString(),
              status: 'pending',
            });
          }
        });

        return {
          ...prev,
          harvests: prevSync.harvests,
          cashbook: prevSync.cashbook,
          outbox: [...addedOutbox, ...filteredOutbox],
        };
      });

      const needsRemote =
        Boolean(harvestDelOutboxId) ||
        cashDelOutboxMap.size > 0 ||
        harvestUpdOutboxMap.size > 0;

      if (needsRemote && !wasOffline && !isBrowserOffline() && canUseCloud && user) {
        const capturedUid = user.uid;
        void enqueueBlockCloudOp(existing.block_id, async () => {
          const blockExistsRemote =
            cloudBlockIdsRef.current.has(existing.block_id) ||
            (await getRemoteBlockMeta(existing.block_id)).exists;
          if (activeUidRef.current !== capturedUid) return;
          if (blockExistsRemote) {
            const ownerUid =
              cloudBlockOwnersRef.current.get(existing.block_id) ??
              targetBlock?.ownerUid ??
              capturedUid;
            if (harvestDelOutboxId) {
              await deleteHarvestFromFirestore(existing.block_id, harvestId);
            }
            for (const cId of cashDelOutboxMap.keys()) {
              await deleteCashbookFromFirestore(existing.block_id, cId);
            }
            for (const h of syncRes.changedHarvests) {
              if (harvestUpdOutboxMap.has(h.id)) {
                await updateHarvestInFirestore(h, ownerUid);
              }
            }
          }
          if (activeUidRef.current !== capturedUid) return;
          setCloudSyncError(null);
          const syncedSet = new Set<string>();
          if (harvestDelOutboxId) syncedSet.add(harvestDelOutboxId);
          cashDelOutboxMap.forEach((id) => syncedSet.add(id));
          harvestUpdOutboxMap.forEach((id) => syncedSet.add(id));
          markOutboxItemsSynced(syncedSet, capturedUid);
        }).catch((err) => {
          if (activeUidRef.current === capturedUid) {
            const resolvedErr = resolveCloudSyncError(err, 'background');
            if (resolvedErr) setCloudSyncError(resolvedErr);
          }
        });
      }
    },
    [user, canUseCloud, enqueueBlockCloudOp, markOutboxItemsSynced]
  );

  const updateFertilization = useCallback(
    (fertId: string, updates: FertilizationEditPayload) => {
      const snapshotBefore = stateRef.current;
      const existing = snapshotBefore.fertilizations.find((f) => f.id === fertId);
      if (!existing) return;

      const safeDate = isValidIsoDate(updates.date) ? updates.date : existing.date;
      const baseLabel = FERTILIZER_LABELS[updates.fertilizer_type] ?? updates.fertilizer_type;
      const cleanNotes = updates.notes?.trim().slice(0, 500) || undefined;
      const fertLabel = cleanNotes ? `${baseLabel} (${cleanNotes})` : baseLabel;

      const syncRes = syncFertilizationEdit({
        fertId,
        updates: { ...updates, date: safeDate, notes: cleanNotes },
        fertilizations: snapshotBefore.fertilizations,
        cashbook: snapshotBefore.cashbook,
        fertilizerLabel: fertLabel,
      });
      if (!syncRes) return;

      const hasPendingFertCreate = snapshotBefore.outbox.some(
        (o) =>
          o.status === 'pending' &&
          o.entity_type === 'fertilization' &&
          o.action === 'create' &&
          o.payload_id === fertId
      );
      const fertOutboxId = makeUniqueId('ob');
      const fertAction: 'create' | 'update' = hasPendingFertCreate ? 'create' : 'update';

      const cashOutboxIds = new Map<string, { id: string; action: 'create' | 'update' | 'delete' }>();
      syncRes.updatedCashEntries.forEach((c) => {
        const hasPendingCreate = snapshotBefore.outbox.some(
          (o) =>
            o.status === 'pending' &&
            o.entity_type === 'cashbook' &&
            o.action === 'create' &&
            o.payload_id === c.id
        );
        cashOutboxIds.set(c.id, {
          id: makeUniqueId('ob'),
          action: hasPendingCreate ? 'create' : 'update',
        });
      });
      syncRes.createdCashEntries.forEach((c) => {
        cashOutboxIds.set(c.id, {
          id: makeUniqueId('ob'),
          action: 'create',
        });
      });
      syncRes.deletedCashIds.forEach((cId) => {
        const hasPendingCreate = snapshotBefore.outbox.some(
          (o) =>
            o.status === 'pending' &&
            o.entity_type === 'cashbook' &&
            o.action === 'create' &&
            o.payload_id === cId
        );
        if (!hasPendingCreate) {
          cashOutboxIds.set(cId, {
            id: makeUniqueId('ob'),
            action: 'delete',
          });
        }
      });

      const wasOffline = snapshotBefore.isOffline;
      const targetBlock = snapshotBefore.blocks.find((b) => b.id === existing.block_id);
      const snapshotWithUpdate: AppPersistedState = {
        ...snapshotBefore,
        fertilizations: syncRes.fertilizations,
        cashbook: syncRes.cashbook,
      };

      setState((prev) => {
        const prevSync = syncFertilizationEdit({
          fertId,
          updates: { ...updates, date: safeDate, notes: cleanNotes },
          fertilizations: prev.fertilizations,
          cashbook: prev.cashbook,
          fertilizerLabel: fertLabel,
        });
        if (!prevSync) return prev;

        const touchedCashIds = new Set([
          ...prevSync.updatedCashEntries.map((c) => c.id),
          ...prevSync.createdCashEntries.map((c) => c.id),
          ...prevSync.deletedCashIds,
        ]);

        const filteredOutbox = prev.outbox.filter((o) => {
          if (o.status !== 'pending') return true;
          if (
            o.entity_type === 'fertilization' &&
            o.payload_id === fertId &&
            (o.action === 'update' || (fertAction === 'create' && o.action === 'create'))
          ) {
            return false;
          }
          if (o.entity_type === 'cashbook' && touchedCashIds.has(o.payload_id)) {
            return false;
          }
          return true;
        });

        const addedOutbox: OutboxItem[] = [
          {
            id: fertOutboxId,
            entity_type: 'fertilization',
            action: fertAction,
            payload_id: fertId,
            block_id: existing.block_id,
            summary: `Edit pemupukan ${fertLabel} (${prevSync.updatedFert.sacks_used} sak)`,
            created_at: new Date().toISOString(),
            status: 'pending',
          },
        ];

        for (const c of [...prevSync.updatedCashEntries, ...prevSync.createdCashEntries]) {
          const info = cashOutboxIds.get(c.id);
          if (info) {
            addedOutbox.push({
              id: info.id,
              entity_type: 'cashbook',
              action: info.action,
              payload_id: c.id,
              block_id: existing.block_id,
              summary: `Sinkron biaya pemupukan: ${c.description}`,
              created_at: new Date().toISOString(),
              status: 'pending',
            });
          }
        }
        for (const cId of prevSync.deletedCashIds) {
          const info = cashOutboxIds.get(cId);
          if (info && info.action === 'delete') {
            addedOutbox.push({
              id: info.id,
              entity_type: 'cashbook',
              action: 'delete',
              payload_id: cId,
              block_id: existing.block_id,
              summary: `Hapus biaya kas pemupukan terkait`,
              created_at: new Date().toISOString(),
              status: 'pending',
            });
          }
        }

        return {
          ...prev,
          fertilizations: prevSync.fertilizations,
          cashbook: prevSync.cashbook,
          outbox: [...addedOutbox, ...filteredOutbox],
        };
      });

      if (!wasOffline && !isBrowserOffline() && canUseCloud && user) {
        const capturedUid = user.uid;
        void enqueueBlockCloudOp(existing.block_id, async () => {
          const knownCloud = new Set(cloudBlockIdsRef.current);
          const resolved = await ensureParentBlockInCloud(
            existing.block_id,
            snapshotWithUpdate,
            knownCloud
          );
          if (activeUidRef.current !== capturedUid) return;
          if (!resolved.ready) {
            throw new Error('Blok kebun belum siap untuk memperbarui pemupukan ke cloud.');
          }
          const ownerUid = resolved.ownerUid ?? targetBlock?.ownerUid ?? capturedUid;
          if (fertAction === 'create') {
            await saveFertilizationToFirestore(
              syncRes.updatedFert,
              [...syncRes.updatedCashEntries, ...syncRes.createdCashEntries],
              ownerUid,
              { skipIfExists: true }
            );
          } else {
            await updateFertilizationInFirestore(syncRes.updatedFert, ownerUid);
            for (const c of syncRes.updatedCashEntries) {
              const info = cashOutboxIds.get(c.id);
              if (info?.action === 'create') {
                await saveCashbookToFirestore(c, ownerUid, { skipIfExists: true });
              } else {
                await updateCashbookInFirestore(c, ownerUid);
              }
            }
            for (const c of syncRes.createdCashEntries) {
              await saveCashbookToFirestore(c, ownerUid, { skipIfExists: true });
            }
            for (const cId of syncRes.deletedCashIds) {
              if (cashOutboxIds.has(cId)) {
                await deleteCashbookFromFirestore(existing.block_id, cId);
              }
            }
          }
          if (activeUidRef.current !== capturedUid) return;
          setCloudSyncError(null);
          const syncedSet = new Set<string>([fertOutboxId]);
          cashOutboxIds.forEach((v) => syncedSet.add(v.id));
          markOutboxItemsSynced(syncedSet, capturedUid);
        }).catch((err) => {
          if (activeUidRef.current === capturedUid) {
            const resolvedErr = resolveCloudSyncError(err, 'background');
            if (resolvedErr) setCloudSyncError(resolvedErr);
          }
        });
      }
    },
    [user, canUseCloud, enqueueBlockCloudOp, ensureParentBlockInCloud, markOutboxItemsSynced]
  );

  const deleteFertilization = useCallback(
    (fertId: string) => {
      const snapshotBefore = stateRef.current;
      const existing = snapshotBefore.fertilizations.find((f) => f.id === fertId);
      if (!existing) return;

      const syncRes = syncFertilizationDelete({
        fertId,
        fertilizations: snapshotBefore.fertilizations,
        cashbook: snapshotBefore.cashbook,
      });
      if (!syncRes) return;

      const hasPendingFertCreate = snapshotBefore.outbox.some(
        (o) =>
          o.status === 'pending' &&
          o.entity_type === 'fertilization' &&
          o.action === 'create' &&
          o.payload_id === fertId
      );
      const fertDelOutboxId = hasPendingFertCreate ? null : makeUniqueId('ob');

      const cashDelOutboxMap = new Map<string, string>();
      syncRes.deletedCashIds.forEach((cId) => {
        const hasPendingCreate = snapshotBefore.outbox.some(
          (o) =>
            o.status === 'pending' &&
            o.entity_type === 'cashbook' &&
            o.action === 'create' &&
            o.payload_id === cId
        );
        if (!hasPendingCreate) {
          cashDelOutboxMap.set(cId, makeUniqueId('ob'));
        }
      });

      const wasOffline = snapshotBefore.isOffline;
      const targetBlock = snapshotBefore.blocks.find((b) => b.id === existing.block_id);
      const fertLabel = FERTILIZER_LABELS[existing.fertilizer_type] ?? existing.fertilizer_type;

      setState((prev) => {
        const prevSync = syncFertilizationDelete({
          fertId,
          fertilizations: prev.fertilizations,
          cashbook: prev.cashbook,
        });
        if (!prevSync) return prev;

        const deletedCashSet = new Set(prevSync.deletedCashIds);
        const filteredOutbox = prev.outbox.filter((o) => {
          if (o.status !== 'pending') return true;
          if (o.entity_type === 'fertilization' && o.payload_id === fertId) return false;
          if (o.entity_type === 'cashbook' && deletedCashSet.has(o.payload_id)) return false;
          return true;
        });

        const addedOutbox: OutboxItem[] = [];
        if (fertDelOutboxId) {
          addedOutbox.push({
            id: fertDelOutboxId,
            entity_type: 'fertilization',
            action: 'delete',
            payload_id: fertId,
            block_id: existing.block_id,
            summary: `Hapus pemupukan ${fertLabel} (${existing.date})`,
            created_at: new Date().toISOString(),
            status: 'pending',
          });
        }
        prevSync.deletedCashIds.forEach((cId) => {
          const obId = cashDelOutboxMap.get(cId);
          if (obId) {
            addedOutbox.push({
              id: obId,
              entity_type: 'cashbook',
              action: 'delete',
              payload_id: cId,
              block_id: existing.block_id,
              summary: `Hapus kas pemupukan (${existing.date})`,
              created_at: new Date().toISOString(),
              status: 'pending',
            });
          }
        });

        return {
          ...prev,
          fertilizations: prevSync.fertilizations,
          cashbook: prevSync.cashbook,
          outbox: [...addedOutbox, ...filteredOutbox],
        };
      });

      const needsRemote = Boolean(fertDelOutboxId) || cashDelOutboxMap.size > 0;
      if (needsRemote && !wasOffline && !isBrowserOffline() && canUseCloud && user) {
        const capturedUid = user.uid;
        void enqueueBlockCloudOp(existing.block_id, async () => {
          const blockExistsRemote =
            cloudBlockIdsRef.current.has(existing.block_id) ||
            (await getRemoteBlockMeta(existing.block_id)).exists;
          if (activeUidRef.current !== capturedUid) return;
          if (blockExistsRemote) {
            if (fertDelOutboxId) {
              await deleteFertilizationFromFirestore(existing.block_id, fertId);
            }
            for (const cId of cashDelOutboxMap.keys()) {
              await deleteCashbookFromFirestore(existing.block_id, cId);
            }
          }
          if (activeUidRef.current !== capturedUid) return;
          setCloudSyncError(null);
          const syncedSet = new Set<string>();
          if (fertDelOutboxId) syncedSet.add(fertDelOutboxId);
          cashDelOutboxMap.forEach((id) => syncedSet.add(id));
          markOutboxItemsSynced(syncedSet, capturedUid);
        }).catch((err) => {
          if (activeUidRef.current === capturedUid) {
            const resolvedErr = resolveCloudSyncError(err, 'background');
            if (resolvedErr) setCloudSyncError(resolvedErr);
          }
        });
      }
    },
    [user, canUseCloud, enqueueBlockCloudOp, markOutboxItemsSynced]
  );

  const addCashbookEntry = useCallback(
    (entryInput: Omit<CashbookEntry, 'id'>) => {
      const entryId = makeUniqueId('csh');
      const outboxId = makeUniqueId('ob');
      const safeAmount = Math.max(0, Math.round(Number(entryInput.amount_idr) || 0));
      const newEntry: CashbookEntry = {
        ...entryInput,
        id: entryId,
        amount_idr: safeAmount,
      };
      const wasOffline = stateRef.current.isOffline;
      const snapshotBefore = stateRef.current;
      const targetBlock = snapshotBefore.blocks.find((b) => b.id === newEntry.block_id);

      setState((prev) => {
        const outboxEntry: OutboxItem = {
          id: outboxId,
          entity_type: 'cashbook',
          action: 'create',
          payload_id: entryId,
          block_id: newEntry.block_id,
          summary: `${newEntry.type === 'income' ? 'Pemasukan' : 'Pengeluaran'}: ${newEntry.description}`,
          created_at: new Date().toISOString(),
          status: 'pending',
        };
        return {
          ...prev,
          cashbook: [newEntry, ...prev.cashbook],
          outbox: [outboxEntry, ...prev.outbox],
        };
      });

      if (!wasOffline && !isBrowserOffline() && canUseCloud && user) {
        const capturedUid = user.uid;
        void enqueueBlockCloudOp(newEntry.block_id, async () => {
          const knownCloud = new Set(cloudBlockIdsRef.current);
          const resolved = await ensureParentBlockInCloud(
            newEntry.block_id,
            snapshotBefore,
            knownCloud
          );
          if (activeUidRef.current !== capturedUid) return;
          if (!resolved.ready) {
            throw new Error('Blok kebun belum siap untuk menyimpan transaksi kas ke cloud.');
          }
          const ownerUid = resolved.ownerUid ?? targetBlock?.ownerUid ?? capturedUid;
          await saveCashbookToFirestore(newEntry, ownerUid);
          if (activeUidRef.current !== capturedUid) return;
          setCloudSyncError(null);
          markOutboxItemsSynced(new Set([outboxId]), capturedUid);
        }).catch((err) => {
          if (activeUidRef.current === capturedUid) {
            const resolvedErr = resolveCloudSyncError(err, 'background');
            if (resolvedErr) setCloudSyncError(resolvedErr);
          }
        });
      }
    },
    [user, canUseCloud, enqueueBlockCloudOp, ensureParentBlockInCloud, markOutboxItemsSynced]
  );

  const updateCashbookEntry = useCallback(
    (
      entryId: string,
      updates: Pick<CashbookEntry, 'date' | 'type' | 'category' | 'description' | 'amount_idr'>
    ) => {
      const snapshotBefore = stateRef.current;
      const existing = snapshotBefore.cashbook.find((c) => c.id === entryId);
      if (!existing) return;

      const safeDate = isValidIsoDate(updates.date) ? updates.date : existing.date;
      const syncRes = syncCashbookEdit({
        entryId,
        updates: { ...updates, date: safeDate },
        harvests: snapshotBefore.harvests,
        fertilizations: snapshotBefore.fertilizations,
        cashbook: snapshotBefore.cashbook,
      });
      if (!syncRes) return;

      const outboxId = makeUniqueId('ob');
      const hasPendingCashCreate = snapshotBefore.outbox.some(
        (o) =>
          o.status === 'pending' &&
          o.entity_type === 'cashbook' &&
          o.action === 'create' &&
          o.payload_id === entryId
      );
      const hasPendingDeletedHarvestCreate = Boolean(
        syncRes.deletedHarvestId &&
          snapshotBefore.outbox.some(
            (o) =>
              o.status === 'pending' &&
              o.entity_type === 'harvest' &&
              o.action === 'create' &&
              o.payload_id === syncRes.deletedHarvestId
          )
      );
      const hasPendingDeletedFertCreate = Boolean(
        syncRes.deletedFertilizationId &&
          snapshotBefore.outbox.some(
            (o) =>
              o.status === 'pending' &&
              o.entity_type === 'fertilization' &&
              o.action === 'create' &&
              o.payload_id === syncRes.deletedFertilizationId
          )
      );
      const cashAction: 'create' | 'update' =
        hasPendingCashCreate || hasPendingDeletedHarvestCreate || hasPendingDeletedFertCreate
          ? 'create'
          : 'update';

      const siblingOutboxId = syncRes.siblingUpdatedCashEntry ? makeUniqueId('ob') : null;
      const harvestOutboxMap = new Map<string, string>();
      syncRes.changedHarvests.forEach((h) => {
        const hasPendingCreate = snapshotBefore.outbox.some(
          (o) =>
            o.status === 'pending' &&
            o.entity_type === 'harvest' &&
            o.action === 'create' &&
            o.payload_id === h.id
        );
        if (!hasPendingCreate) {
          harvestOutboxMap.set(h.id, makeUniqueId('ob'));
        }
      });

      const deletedHarvestOutboxId =
        syncRes.deletedHarvestId && !hasPendingDeletedHarvestCreate ? makeUniqueId('ob') : null;

      const deletedFertOutboxId =
        syncRes.deletedFertilizationId && !hasPendingDeletedFertCreate
          ? makeUniqueId('ob')
          : null;

      const fertOutboxId = syncRes.updatedFertilization
        ? (() => {
            const hasPendingCreate = snapshotBefore.outbox.some(
              (o) =>
                o.status === 'pending' &&
                o.entity_type === 'fertilization' &&
                o.action === 'create' &&
                o.payload_id === syncRes.updatedFertilization!.id
            );
            return hasPendingCreate ? null : makeUniqueId('ob');
          })()
        : null;

      const wasOffline = snapshotBefore.isOffline;
      const targetBlock = snapshotBefore.blocks.find((b) => b.id === existing.block_id);
      const snapshotWithUpdate: AppPersistedState = {
        ...snapshotBefore,
        cashbook: syncRes.cashbook,
        harvests: syncRes.harvests,
        fertilizations: syncRes.fertilizations,
      };

      setState((prev) => {
        const prevSync = syncCashbookEdit({
          entryId,
          updates: { ...updates, date: safeDate },
          harvests: prev.harvests,
          fertilizations: prev.fertilizations,
          cashbook: prev.cashbook,
        });
        if (!prevSync) return prev;

        const newOutboxItems: OutboxItem[] = [
          {
            id: outboxId,
            entity_type: 'cashbook',
            action: cashAction,
            payload_id: entryId,
            block_id: existing.block_id,
            summary: `Edit kas: ${prevSync.updatedEntry.description}`,
            created_at: new Date().toISOString(),
            status: 'pending',
          },
        ];

        if (prevSync.siblingUpdatedCashEntry && siblingOutboxId) {
          newOutboxItems.push({
            id: siblingOutboxId,
            entity_type: 'cashbook',
            action: 'update',
            payload_id: prevSync.siblingUpdatedCashEntry.id,
            block_id: existing.block_id,
            summary: `Sinkron tanggal kas: ${prevSync.siblingUpdatedCashEntry.description}`,
            created_at: new Date().toISOString(),
            status: 'pending',
          });
        }

        prevSync.changedHarvests.forEach((h) => {
          const obId = harvestOutboxMap.get(h.id);
          if (obId) {
            newOutboxItems.push({
              id: obId,
              entity_type: 'harvest',
              action: 'update',
              payload_id: h.id,
              block_id: h.block_id,
              summary: `Sinkron edit panen (${h.date})`,
              created_at: new Date().toISOString(),
              status: 'pending',
            });
          }
        });

        if (prevSync.deletedHarvestId && deletedHarvestOutboxId) {
          newOutboxItems.push({
            id: deletedHarvestOutboxId,
            entity_type: 'harvest',
            action: 'delete',
            payload_id: prevSync.deletedHarvestId,
            block_id: existing.block_id,
            summary: `Hapus panen terkait kas`,
            created_at: new Date().toISOString(),
            status: 'pending',
          });
        }

        if (prevSync.deletedFertilizationId && deletedFertOutboxId) {
          newOutboxItems.push({
            id: deletedFertOutboxId,
            entity_type: 'fertilization',
            action: 'delete',
            payload_id: prevSync.deletedFertilizationId,
            block_id: existing.block_id,
            summary: `Hapus pemupukan terkait kas`,
            created_at: new Date().toISOString(),
            status: 'pending',
          });
        }

        if (prevSync.updatedFertilization && fertOutboxId) {
          newOutboxItems.push({
            id: fertOutboxId,
            entity_type: 'fertilization',
            action: 'update',
            payload_id: prevSync.updatedFertilization.id,
            block_id: prevSync.updatedFertilization.block_id,
            summary: `Sinkron edit pemupukan (${prevSync.updatedFertilization.date})`,
            created_at: new Date().toISOString(),
            status: 'pending',
          });
        }

        const replacedCashIds = new Set([
          entryId,
          ...(prevSync.siblingUpdatedCashEntry ? [prevSync.siblingUpdatedCashEntry.id] : []),
        ]);
        const replacedHarvestIds = new Set(prevSync.changedHarvests.map((h) => h.id));

        const remainingOutbox = prev.outbox.filter((o) => {
          if (o.status !== 'pending') return true;
          if (
            o.entity_type === 'cashbook' &&
            o.payload_id === entryId &&
            (o.action === 'update' || (cashAction === 'create' && o.action === 'create'))
          ) {
            return false;
          }
          if (
            o.entity_type === 'cashbook' &&
            o.action === 'update' &&
            replacedCashIds.has(o.payload_id)
          ) {
            return false;
          }
          if (o.entity_type === 'harvest' && o.action === 'update' && replacedHarvestIds.has(o.payload_id)) {
            return false;
          }
          if (
            prevSync.deletedHarvestId &&
            o.entity_type === 'harvest' &&
            o.payload_id === prevSync.deletedHarvestId
          ) {
            return false;
          }
          if (
            prevSync.deletedFertilizationId &&
            o.entity_type === 'fertilization' &&
            o.payload_id === prevSync.deletedFertilizationId
          ) {
            return false;
          }
          if (
            prevSync.updatedFertilization &&
            o.entity_type === 'fertilization' &&
            o.action === 'update' &&
            o.payload_id === prevSync.updatedFertilization.id
          ) {
            return false;
          }
          return true;
        });

        return {
          ...prev,
          cashbook: prevSync.cashbook,
          harvests: prevSync.harvests,
          fertilizations: prevSync.fertilizations,
          outbox: [...newOutboxItems, ...remainingOutbox],
        };
      });

      if (!wasOffline && !isBrowserOffline() && canUseCloud && user) {
        const capturedUid = user.uid;
        void enqueueBlockCloudOp(existing.block_id, async () => {
          const knownCloud = new Set(cloudBlockIdsRef.current);
          const resolved = await ensureParentBlockInCloud(
            existing.block_id,
            snapshotWithUpdate,
            knownCloud
          );
          if (activeUidRef.current !== capturedUid) return;
          if (!resolved.ready) {
            throw new Error('Blok kebun belum siap untuk memperbarui transaksi kas ke cloud.');
          }
          const ownerUid = resolved.ownerUid ?? targetBlock?.ownerUid ?? capturedUid;
          if (cashAction === 'create') {
            await saveCashbookToFirestore(syncRes.updatedEntry, ownerUid);
          } else {
            await updateCashbookInFirestore(syncRes.updatedEntry, ownerUid);
          }
          if (syncRes.siblingUpdatedCashEntry) {
            await updateCashbookInFirestore(syncRes.siblingUpdatedCashEntry, ownerUid);
          }
          if (deletedHarvestOutboxId && syncRes.deletedHarvestId) {
            await deleteHarvestFromFirestore(existing.block_id, syncRes.deletedHarvestId);
          }
          for (const h of syncRes.changedHarvests) {
            if (harvestOutboxMap.has(h.id)) {
              await updateHarvestInFirestore(h, ownerUid);
            }
          }
          if (deletedFertOutboxId && syncRes.deletedFertilizationId) {
            await deleteFertilizationFromFirestore(
              existing.block_id,
              syncRes.deletedFertilizationId
            );
          }
          if (fertOutboxId && syncRes.updatedFertilization) {
            await updateFertilizationInFirestore(syncRes.updatedFertilization, ownerUid);
          }
          if (activeUidRef.current !== capturedUid) return;
          setCloudSyncError(null);
          const syncedSet = new Set<string>([outboxId]);
          if (siblingOutboxId) syncedSet.add(siblingOutboxId);
          harvestOutboxMap.forEach((id) => syncedSet.add(id));
          if (deletedHarvestOutboxId) syncedSet.add(deletedHarvestOutboxId);
          if (deletedFertOutboxId) syncedSet.add(deletedFertOutboxId);
          if (fertOutboxId) syncedSet.add(fertOutboxId);
          markOutboxItemsSynced(syncedSet, capturedUid);
        }).catch((err) => {
          if (activeUidRef.current === capturedUid) {
            const resolvedErr = resolveCloudSyncError(err, 'background');
            if (resolvedErr) setCloudSyncError(resolvedErr);
          }
        });
      }
    },
    [user, canUseCloud, enqueueBlockCloudOp, ensureParentBlockInCloud, markOutboxItemsSynced]
  );

  const deleteCashbookEntry = useCallback(
    (entryId: string) => {
      const snapshotBefore = stateRef.current;
      const existing = snapshotBefore.cashbook.find((c) => c.id === entryId);
      if (!existing) return;

      const syncRes = syncCashbookDelete({
        entryId,
        harvests: snapshotBefore.harvests,
        fertilizations: snapshotBefore.fertilizations,
        cashbook: snapshotBefore.cashbook,
      });
      if (!syncRes) return;

      const hasPendingCashCreate = snapshotBefore.outbox.some(
        (o) =>
          o.status === 'pending' &&
          o.entity_type === 'cashbook' &&
          o.action === 'create' &&
          o.payload_id === entryId
      );
      const cashDelOutboxId = hasPendingCashCreate ? null : makeUniqueId('ob');

      const hasPendingHarvestCreate = syncRes.deletedHarvestId
        ? snapshotBefore.outbox.some(
            (o) =>
              o.status === 'pending' &&
              o.entity_type === 'harvest' &&
              o.action === 'create' &&
              o.payload_id === syncRes.deletedHarvestId
          )
        : false;
      const harvestDelOutboxId =
        syncRes.deletedHarvestId && !hasPendingHarvestCreate ? makeUniqueId('ob') : null;

      const harvestUpdOutboxMap = new Map<string, string>();
      syncRes.changedHarvests.forEach((h) => {
        const hasCreate = snapshotBefore.outbox.some(
          (o) =>
            o.status === 'pending' &&
            o.entity_type === 'harvest' &&
            o.action === 'create' &&
            o.payload_id === h.id
        );
        if (!hasCreate) harvestUpdOutboxMap.set(h.id, makeUniqueId('ob'));
      });

      const hasPendingFertCreate = syncRes.deletedFertilizationId
        ? snapshotBefore.outbox.some(
            (o) =>
              o.status === 'pending' &&
              o.entity_type === 'fertilization' &&
              o.action === 'create' &&
              o.payload_id === syncRes.deletedFertilizationId
          )
        : false;
      const fertDelOutboxId =
        syncRes.deletedFertilizationId && !hasPendingFertCreate ? makeUniqueId('ob') : null;

      const fertUpdOutboxId = syncRes.updatedFertilization
        ? (() => {
            const hasCreate = snapshotBefore.outbox.some(
              (o) =>
                o.status === 'pending' &&
                o.entity_type === 'fertilization' &&
                o.action === 'create' &&
                o.payload_id === syncRes.updatedFertilization!.id
            );
            return hasCreate ? null : makeUniqueId('ob');
          })()
        : null;

      const wasOffline = snapshotBefore.isOffline;
      const targetBlock = snapshotBefore.blocks.find((b) => b.id === existing.block_id);

      setState((prev) => {
        const prevSync = syncCashbookDelete({
          entryId,
          harvests: prev.harvests,
          fertilizations: prev.fertilizations,
          cashbook: prev.cashbook,
        });
        if (!prevSync) return prev;

        const replacedHarvestUpdIds = new Set(prevSync.changedHarvests.map((h) => h.id));
        const filteredOutbox = prev.outbox.filter((o) => {
          if (o.status !== 'pending') return true;
          if (
            o.entity_type === 'cashbook' &&
            (o.action === 'create' || o.action === 'update') &&
            o.payload_id === entryId
          ) {
            return false;
          }
          if (
            prevSync.deletedHarvestId &&
            o.entity_type === 'harvest' &&
            o.payload_id === prevSync.deletedHarvestId
          ) {
            return false;
          }
          if (
            o.entity_type === 'harvest' &&
            o.action === 'update' &&
            replacedHarvestUpdIds.has(o.payload_id)
          ) {
            return false;
          }
          if (
            prevSync.deletedFertilizationId &&
            o.entity_type === 'fertilization' &&
            o.payload_id === prevSync.deletedFertilizationId
          ) {
            return false;
          }
          if (
            prevSync.updatedFertilization &&
            o.entity_type === 'fertilization' &&
            o.action === 'update' &&
            o.payload_id === prevSync.updatedFertilization.id
          ) {
            return false;
          }
          return true;
        });

        const addedOutbox: OutboxItem[] = [];
        if (cashDelOutboxId) {
          addedOutbox.push({
            id: cashDelOutboxId,
            entity_type: 'cashbook',
            action: 'delete',
            payload_id: entryId,
            block_id: existing.block_id,
            summary: `Hapus kas: ${existing.description}`,
            created_at: new Date().toISOString(),
            status: 'pending',
          });
        }
        if (harvestDelOutboxId && prevSync.deletedHarvestId) {
          addedOutbox.push({
            id: harvestDelOutboxId,
            entity_type: 'harvest',
            action: 'delete',
            payload_id: prevSync.deletedHarvestId,
            block_id: existing.block_id,
            summary: `Hapus panen terkait kas`,
            created_at: new Date().toISOString(),
            status: 'pending',
          });
        }
        prevSync.changedHarvests.forEach((h) => {
          const obId = harvestUpdOutboxMap.get(h.id);
          if (obId) {
            addedOutbox.push({
              id: obId,
              entity_type: 'harvest',
              action: 'update',
              payload_id: h.id,
              block_id: h.block_id,
              summary: `Kalibrasi rotasi panen (${h.date})`,
              created_at: new Date().toISOString(),
              status: 'pending',
            });
          }
        });
        if (fertDelOutboxId && prevSync.deletedFertilizationId) {
          addedOutbox.push({
            id: fertDelOutboxId,
            entity_type: 'fertilization',
            action: 'delete',
            payload_id: prevSync.deletedFertilizationId,
            block_id: existing.block_id,
            summary: `Hapus pemupukan terkait kas`,
            created_at: new Date().toISOString(),
            status: 'pending',
          });
        }
        if (fertUpdOutboxId && prevSync.updatedFertilization) {
          addedOutbox.push({
            id: fertUpdOutboxId,
            entity_type: 'fertilization',
            action: 'update',
            payload_id: prevSync.updatedFertilization.id,
            block_id: prevSync.updatedFertilization.block_id,
            summary: `Sinkron biaya pemupukan`,
            created_at: new Date().toISOString(),
            status: 'pending',
          });
        }

        return {
          ...prev,
          cashbook: prevSync.cashbook,
          harvests: prevSync.harvests,
          fertilizations: prevSync.fertilizations,
          outbox: [...addedOutbox, ...filteredOutbox],
        };
      });

      const needsRemoteSync =
        Boolean(cashDelOutboxId) ||
        Boolean(harvestDelOutboxId) ||
        harvestUpdOutboxMap.size > 0 ||
        Boolean(fertDelOutboxId) ||
        Boolean(fertUpdOutboxId);

      if (needsRemoteSync && !wasOffline && !isBrowserOffline() && canUseCloud && user) {
        const capturedUid = user.uid;
        void enqueueBlockCloudOp(existing.block_id, async () => {
          const blockExistsRemote =
            cloudBlockIdsRef.current.has(existing.block_id) ||
            (await getRemoteBlockMeta(existing.block_id)).exists;
          if (activeUidRef.current !== capturedUid) return;
          if (blockExistsRemote) {
            const ownerUid =
              cloudBlockOwnersRef.current.get(existing.block_id) ??
              targetBlock?.ownerUid ??
              capturedUid;
            if (cashDelOutboxId) {
              await deleteCashbookFromFirestore(existing.block_id, entryId);
            }
            if (harvestDelOutboxId && syncRes.deletedHarvestId) {
              await deleteHarvestFromFirestore(existing.block_id, syncRes.deletedHarvestId);
            }
            for (const h of syncRes.changedHarvests) {
              if (harvestUpdOutboxMap.has(h.id)) {
                await updateHarvestInFirestore(h, ownerUid);
              }
            }
            if (fertDelOutboxId && syncRes.deletedFertilizationId) {
              await deleteFertilizationFromFirestore(
                existing.block_id,
                syncRes.deletedFertilizationId
              );
            }
            if (fertUpdOutboxId && syncRes.updatedFertilization) {
              await updateFertilizationInFirestore(syncRes.updatedFertilization, ownerUid);
            }
          }
          if (activeUidRef.current !== capturedUid) return;
          setCloudSyncError(null);
          const syncedSet = new Set<string>();
          if (cashDelOutboxId) syncedSet.add(cashDelOutboxId);
          if (harvestDelOutboxId) syncedSet.add(harvestDelOutboxId);
          harvestUpdOutboxMap.forEach((id) => syncedSet.add(id));
          if (fertDelOutboxId) syncedSet.add(fertDelOutboxId);
          if (fertUpdOutboxId) syncedSet.add(fertUpdOutboxId);
          markOutboxItemsSynced(syncedSet, capturedUid);
        }).catch((err) => {
          if (activeUidRef.current === capturedUid) {
            const resolvedErr = resolveCloudSyncError(err, 'background');
            if (resolvedErr) setCloudSyncError(resolvedErr);
          }
        });
      }
    },
    [user, canUseCloud, enqueueBlockCloudOp, markOutboxItemsSynced]
  );

  const addDiagnosticReport = useCallback(
    (reportInput: Omit<DiagnosticReport, 'id'>) => {
      const reportId = makeUniqueId('diag');
      const outboxId = makeUniqueId('ob');
      const newReport: DiagnosticReport = {
        ...reportInput,
        id: reportId,
      };
      const wasOffline = stateRef.current.isOffline;
      const snapshotBefore = stateRef.current;
      const targetBlock = snapshotBefore.blocks.find((b) => b.id === newReport.block_id);

      setState((prev) => {
        const outboxEntry: OutboxItem = {
          id: outboxId,
          entity_type: 'diagnostic',
          action: 'create',
          payload_id: reportId,
          block_id: newReport.block_id,
          summary: `Field Log Dokter Sawit (${newReport.evidence_score}% - ${newReport.gate_tier})`,
          created_at: new Date().toISOString(),
          status: 'pending',
        };
        return {
          ...prev,
          diagnostics: [newReport, ...prev.diagnostics],
          outbox: [outboxEntry, ...prev.outbox],
        };
      });

      if (!wasOffline && !isBrowserOffline() && canUseCloud && user) {
        const capturedUid = user.uid;
        void enqueueBlockCloudOp(newReport.block_id, async () => {
          const knownCloud = new Set(cloudBlockIdsRef.current);
          const resolved = await ensureParentBlockInCloud(
            newReport.block_id,
            snapshotBefore,
            knownCloud
          );
          if (activeUidRef.current !== capturedUid) return;
          if (!resolved.ready) {
            throw new Error('Blok kebun belum siap untuk menyimpan log diagnostik ke cloud.');
          }
          const ownerUid = resolved.ownerUid ?? targetBlock?.ownerUid ?? capturedUid;
          await saveDiagnosticToFirestore(newReport, ownerUid);
          if (newReport.photo_id) {
            const localPhoto = await getCompressedPhoto(newReport.photo_id);
            if (!localPhoto) {
              throw new Error(
                `Foto lokal (${newReport.photo_id}) tidak ditemukan. Laporan disimpan di antrean agar foto tidak hilang.`
              );
            }
            if (activeUidRef.current === capturedUid) {
              const uploaded = await saveFieldPhotoToFirestore(localPhoto, newReport.block_id, ownerUid, {
                skipIfExists: true,
              });
              if (!uploaded) {
                throw new Error(
                  `Foto laporan (${newReport.photo_id}) gagal divalidasi atau diunggah ke cloud. Laporan tetap di antrean.`
                );
              }
            }
          }
          if (activeUidRef.current !== capturedUid) return;
          setCloudSyncError(null);
          markOutboxItemsSynced(new Set([outboxId]), capturedUid);
        }).catch((err) => {
          if (activeUidRef.current === capturedUid) {
            const resolvedErr = resolveCloudSyncError(err, 'background');
            if (resolvedErr) setCloudSyncError(resolvedErr);
          }
        });
      }
    },
    [user, canUseCloud, enqueueBlockCloudOp, ensureParentBlockInCloud, markOutboxItemsSynced]
  );

  const addBatchDiagnosticReports = useCallback(
    (reportInputs: Array<Omit<DiagnosticReport, 'id'>>) => {
      if (reportInputs.length === 0) return;
      const prepared = reportInputs.map((input) => {
        const reportId = makeUniqueId('diag');
        const outboxId = makeUniqueId('ob');
        const report: DiagnosticReport = {
          ...input,
          id: reportId,
        };
        const outboxEntry: OutboxItem = {
          id: outboxId,
          entity_type: 'diagnostic',
          action: 'create',
          payload_id: reportId,
          block_id: report.block_id,
          summary: `Sensus Hotspot B${report.hotspot_row ?? '-'}·P${report.hotspot_palm ?? '-'} (${report.condition_title || report.symptom})`,
          created_at: new Date().toISOString(),
          status: 'pending',
        };
        return { report, outboxEntry };
      });

      const wasOffline = stateRef.current.isOffline;
      const snapshotBefore = stateRef.current;

      setState((prev) => ({
        ...prev,
        diagnostics: [...prepared.map((p) => p.report).reverse(), ...prev.diagnostics],
        outbox: [...prepared.map((p) => p.outboxEntry).reverse(), ...prev.outbox],
      }));

      if (!wasOffline && !isBrowserOffline() && canUseCloud && user) {
        const capturedUid = user.uid;
        const groupedByBlock = new Map<string, typeof prepared>();
        for (const item of prepared) {
          const list = groupedByBlock.get(item.report.block_id) ?? [];
          list.push(item);
          groupedByBlock.set(item.report.block_id, list);
        }
        for (const [bid, items] of groupedByBlock.entries()) {
          void enqueueBlockCloudOp(bid, async () => {
            const knownCloud = new Set(cloudBlockIdsRef.current);
            const resolved = await ensureParentBlockInCloud(bid, snapshotBefore, knownCloud);
            if (activeUidRef.current !== capturedUid) return;
            if (!resolved.ready) {
              throw new Error('Blok kebun belum siap untuk menyimpan sensus hotspot ke cloud.');
            }
            const targetBlock = snapshotBefore.blocks.find((b) => b.id === bid);
            const ownerUid = resolved.ownerUid ?? targetBlock?.ownerUid ?? capturedUid;
            const syncedSet = new Set<string>();
            for (const item of items) {
              if (activeUidRef.current !== capturedUid) return;
              await saveDiagnosticToFirestore(item.report, ownerUid);
              if (item.report.photo_id) {
                const localPhoto = await getCompressedPhoto(item.report.photo_id);
                if (!localPhoto) {
                  throw new Error(
                    `Foto lokal (${item.report.photo_id}) tidak ditemukan. Laporan tetap di antrean.`
                  );
                }
                if (activeUidRef.current === capturedUid) {
                  const uploaded = await saveFieldPhotoToFirestore(localPhoto, item.report.block_id, ownerUid, {
                    skipIfExists: true,
                  });
                  if (!uploaded) {
                    throw new Error(
                      `Foto laporan (${item.report.photo_id}) gagal divalidasi/diunggah ke cloud. Laporan tetap di antrean.`
                    );
                  }
                }
              }
              syncedSet.add(item.outboxEntry.id);
            }
            if (activeUidRef.current !== capturedUid) return;
            setCloudSyncError(null);
            if (syncedSet.size > 0) {
              markOutboxItemsSynced(syncedSet, capturedUid);
            }
          }).catch((err) => {
            if (activeUidRef.current === capturedUid) {
              const resolvedErr = resolveCloudSyncError(err, 'background');
              if (resolvedErr) setCloudSyncError(resolvedErr);
            }
          });
        }
      }
    },
    [user, canUseCloud, enqueueBlockCloudOp, ensureParentBlockInCloud, markOutboxItemsSynced]
  );

  const updateDiagnosticFollowUp = useCallback(
    (reportId: string, status: 'pending' | 'completed') => {
      const snapshotBefore = stateRef.current;
      const existing = snapshotBefore.diagnostics.find((d) => d.id === reportId);
      if (!existing) return;

      const updatedReport: DiagnosticReport = {
        ...existing,
        follow_up_status: status,
      };
      const hasPendingCreate = snapshotBefore.outbox.some(
        (o) =>
          o.status === 'pending' &&
          o.entity_type === 'diagnostic' &&
          o.action === 'create' &&
          o.payload_id === reportId
      );
      const outboxId = makeUniqueId('ob');
      const action: 'create' | 'update' = hasPendingCreate ? 'create' : 'update';
      const wasOffline = snapshotBefore.isOffline;
      const targetBlock = snapshotBefore.blocks.find((b) => b.id === existing.block_id);

      setState((prev) => {
        const filteredOutbox = prev.outbox.filter(
          (o) =>
            !(
              o.status === 'pending' &&
              o.entity_type === 'diagnostic' &&
              o.payload_id === reportId
            )
        );
        const outboxEntry: OutboxItem = {
          id: outboxId,
          entity_type: 'diagnostic',
          action,
          payload_id: reportId,
          block_id: existing.block_id,
          summary:
            status === 'completed'
              ? `Selesai cek ulang: ${existing.condition_title || existing.symptom}`
              : `Aktifkan cek ulang: ${existing.condition_title || existing.symptom}`,
          created_at: new Date().toISOString(),
          status: 'pending',
        };
        return {
          ...prev,
          diagnostics: prev.diagnostics.map((d) => (d.id === reportId ? updatedReport : d)),
          outbox: [outboxEntry, ...filteredOutbox],
        };
      });

      if (!wasOffline && !isBrowserOffline() && canUseCloud && user) {
        const capturedUid = user.uid;
        void enqueueBlockCloudOp(existing.block_id, async () => {
          const knownCloud = new Set(cloudBlockIdsRef.current);
          const resolved = await ensureParentBlockInCloud(
            existing.block_id,
            snapshotBefore,
            knownCloud
          );
          if (activeUidRef.current !== capturedUid) return;
          if (!resolved.ready) {
            throw new Error('Blok kebun belum siap untuk memperbarui status cek ulang ke cloud.');
          }
          const ownerUid = resolved.ownerUid ?? targetBlock?.ownerUid ?? capturedUid;
          if (action === 'create') {
            await saveDiagnosticToFirestore(updatedReport, ownerUid);
          } else {
            await updateDiagnosticInFirestore(updatedReport, ownerUid);
          }
          if (activeUidRef.current !== capturedUid) return;
          setCloudSyncError(null);
          markOutboxItemsSynced(new Set([outboxId]), capturedUid);
        }).catch((err) => {
          if (activeUidRef.current === capturedUid) {
            const resolvedErr = resolveCloudSyncError(err, 'background');
            if (resolvedErr) setCloudSyncError(resolvedErr);
          }
        });
      }
    },
    [user, canUseCloud, enqueueBlockCloudOp, ensureParentBlockInCloud, markOutboxItemsSynced]
  );

  const updateDiagnosticHotspotStatus = useCallback(
    (reportId: string, hotspotStatus: HotspotStatus) => {
      const snapshotBefore = stateRef.current;
      const existing = snapshotBefore.diagnostics.find((d) => d.id === reportId);
      if (!existing) return;

      const updatedReport: DiagnosticReport = {
        ...existing,
        hotspot_status: hotspotStatus,
      };
      const hasPendingCreate = snapshotBefore.outbox.some(
        (o) =>
          o.status === 'pending' &&
          o.entity_type === 'diagnostic' &&
          o.action === 'create' &&
          o.payload_id === reportId
      );
      const outboxId = makeUniqueId('ob');
      const action: 'create' | 'update' = hasPendingCreate ? 'create' : 'update';
      const wasOffline = snapshotBefore.isOffline;
      const targetBlock = snapshotBefore.blocks.find((b) => b.id === existing.block_id);
      const label =
        hotspotStatus === 'controlled'
          ? 'Terkendali'
          : hotspotStatus === 'treated'
            ? 'Dalam Penanganan'
            : 'Aktif Menular';

      setState((prev) => {
        const filteredOutbox = prev.outbox.filter(
          (o) =>
            !(
              o.status === 'pending' &&
              o.entity_type === 'diagnostic' &&
              o.payload_id === reportId
            )
        );
        const outboxEntry: OutboxItem = {
          id: outboxId,
          entity_type: 'diagnostic',
          action,
          payload_id: reportId,
          block_id: existing.block_id,
          summary: `Status hotspot B${existing.hotspot_row ?? '-'}·P${existing.hotspot_palm ?? '-'}: ${label}`,
          created_at: new Date().toISOString(),
          status: 'pending',
        };
        return {
          ...prev,
          diagnostics: prev.diagnostics.map((d) => (d.id === reportId ? updatedReport : d)),
          outbox: [outboxEntry, ...filteredOutbox],
        };
      });

      if (!wasOffline && !isBrowserOffline() && canUseCloud && user) {
        const capturedUid = user.uid;
        void enqueueBlockCloudOp(existing.block_id, async () => {
          const knownCloud = new Set(cloudBlockIdsRef.current);
          const resolved = await ensureParentBlockInCloud(
            existing.block_id,
            snapshotBefore,
            knownCloud
          );
          if (activeUidRef.current !== capturedUid) return;
          if (!resolved.ready) {
            throw new Error('Blok kebun belum siap untuk memperbarui status hotspot ke cloud.');
          }
          const ownerUid = resolved.ownerUid ?? targetBlock?.ownerUid ?? capturedUid;
          if (action === 'create') {
            await saveDiagnosticToFirestore(updatedReport, ownerUid);
          } else {
            await updateDiagnosticInFirestore(updatedReport, ownerUid);
          }
          if (activeUidRef.current !== capturedUid) return;
          setCloudSyncError(null);
          markOutboxItemsSynced(new Set([outboxId]), capturedUid);
        }).catch((err) => {
          if (activeUidRef.current === capturedUid) {
            const resolvedErr = resolveCloudSyncError(err, 'background');
            if (resolvedErr) setCloudSyncError(resolvedErr);
          }
        });
      }
    },
    [user, canUseCloud, enqueueBlockCloudOp, ensureParentBlockInCloud, markOutboxItemsSynced]
  );

  const deleteDiagnosticReport = useCallback(
    (reportId: string) => {
      const snapshotBefore = stateRef.current;
      const existing = snapshotBefore.diagnostics.find((d) => d.id === reportId);
      if (!existing) return;

      const hasPendingCreate = snapshotBefore.outbox.some(
        (o) =>
          o.status === 'pending' &&
          o.entity_type === 'diagnostic' &&
          o.action === 'create' &&
          o.payload_id === reportId
      );
      const delOutboxId = hasPendingCreate ? null : makeUniqueId('ob');
      const wasOffline = snapshotBefore.isOffline;

      const orphanPhotoId =
        existing.photo_id &&
        !snapshotBefore.diagnostics.some(
          (d) => d.id !== reportId && d.photo_id === existing.photo_id
        )
          ? existing.photo_id
          : null;

      setState((prev) => {
        const filteredOutbox = prev.outbox.filter((o) => {
          if (o.status !== 'pending') return true;
          if (o.entity_type === 'diagnostic' && o.payload_id === reportId) return false;
          return true;
        });

        const addedOutbox: OutboxItem[] = delOutboxId
          ? [
              {
                id: delOutboxId,
                entity_type: 'diagnostic',
                action: 'delete',
                payload_id: reportId,
                block_id: existing.block_id,
                photo_id: orphanPhotoId ?? undefined,
                summary: `Hapus Field Log: ${existing.condition_title || existing.symptom} (${existing.date})`,
                created_at: new Date().toISOString(),
                status: 'pending',
              },
            ]
          : [];

        return {
          ...prev,
          diagnostics: prev.diagnostics.filter((d) => d.id !== reportId),
          outbox: [...addedOutbox, ...filteredOutbox],
        };
      });

      if (orphanPhotoId) {
        void deleteCompressedPhoto(orphanPhotoId).catch(() => {
          // Best-effort local cleanup; report deletion proceeds
        });
      }

      if (delOutboxId && !wasOffline && !isBrowserOffline() && canUseCloud && user) {
        const capturedUid = user.uid;
        void enqueueBlockCloudOp(existing.block_id, async () => {
          const blockExistsRemote =
            cloudBlockIdsRef.current.has(existing.block_id) ||
            (await getRemoteBlockMeta(existing.block_id)).exists;
          if (activeUidRef.current !== capturedUid) return;
          if (blockExistsRemote) {
            await deleteDiagnosticFromFirestore(existing.block_id, reportId);
            if (orphanPhotoId) {
              await deleteFieldPhotoFromFirestore(existing.block_id, orphanPhotoId).catch(() => {
                // Photo doc might already be absent remotely
              });
            }
          }
          if (activeUidRef.current !== capturedUid) return;
          setCloudSyncError(null);
          markOutboxItemsSynced(new Set([delOutboxId]), capturedUid);
        }).catch((err) => {
          if (activeUidRef.current === capturedUid) {
            const resolvedErr = resolveCloudSyncError(err, 'background');
            if (resolvedErr) setCloudSyncError(resolvedErr);
          }
        });
      }
    },
    [user, canUseCloud, enqueueBlockCloudOp, markOutboxItemsSynced]
  );

  const clearCloudSyncError = useCallback(() => {
    setCloudSyncError(null);
  }, []);

  const pendingOutboxCount = state.outbox.filter((o) => o.status === 'pending').length;

  const restoreLocalBackup = useCallback(
    async (
      backupData: LocalBackupPayload['data'],
      mode: BackupRestoreMode
    ): Promise<{
      blocks: number;
      harvests: number;
      fertilizations: number;
      cashbook: number;
      diagnostics: number;
      photosRestored: number;
      queuedCount: number;
    }> => {
      const photosMap = backupData.field_photos ?? {};
      const photoEntries = Object.values(photosMap);
      const photoBlockOwnerById = new Map<string, string>();
      for (const b of backupData.blocks) {
        if (b.ownerUid) photoBlockOwnerById.set(b.id, b.ownerUid);
      }
      const photoBlockIdByPhotoId = new Map<string, string>();
      for (const d of backupData.diagnostics) {
        if (d.photo_id) photoBlockIdByPhotoId.set(d.photo_id, d.block_id);
      }
      let photosRestored = 0;
      for (const photo of photoEntries) {
        try {
          const inferredBlockId = photo.blockId ?? photoBlockIdByPhotoId.get(photo.id);
          const inferredOwnerUid =
            photo.ownerUid ??
            (inferredBlockId ? photoBlockOwnerById.get(inferredBlockId) : undefined) ??
            user?.uid;
          await saveCompressedPhoto({
            ...photo,
            ...(inferredBlockId ? { blockId: inferredBlockId } : {}),
            ...(inferredOwnerUid ? { ownerUid: inferredOwnerUid } : {}),
          });
          photosRestored += 1;
        } catch {
          // Continue restoring remaining photos even if one fails IndexedDB quota
        }
      }

      const current = stateRef.current;
      const incomingPhotoIds = new Set(Object.keys(photosMap));
      if (mode === 'replace') {
        const activeUserBlockIds = new Set(
          current.blocks
            .filter((b) => !user?.uid || !b.ownerUid || b.ownerUid === user.uid)
            .map((b) => b.id)
        );
        const retainedPhotoIds = new Set<string>(incomingPhotoIds);
        for (const d of backupData.diagnostics) {
          if (d.photo_id) retainedPhotoIds.add(d.photo_id);
        }
        for (const d of current.diagnostics) {
          if (d.photo_id && !activeUserBlockIds.has(d.block_id)) {
            retainedPhotoIds.add(d.photo_id);
          }
        }
        for (const item of current.outbox) {
          if (item.status === 'pending' && item.photo_id) {
            retainedPhotoIds.add(item.photo_id);
          }
        }
        const photoIdsToDelete = new Set<string>();
        for (const d of current.diagnostics) {
          if (
            d.photo_id &&
            activeUserBlockIds.has(d.block_id) &&
            !retainedPhotoIds.has(d.photo_id)
          ) {
            photoIdsToDelete.add(d.photo_id);
          }
        }
        // Also sweep orphaned photos belonging to the active user/block that are no longer
        // referenced by any diagnostic record (without touching another account's photos).
        const storedPhotoMeta = await listCompressedPhotoMeta().catch(() => []);
        for (const meta of storedPhotoMeta) {
          if (retainedPhotoIds.has(meta.id)) continue;
          const ownedByActiveUser = user?.uid
            ? meta.ownerUid === user.uid ||
              (!meta.ownerUid && Boolean(meta.blockId && activeUserBlockIds.has(meta.blockId)))
            : !meta.ownerUid;
          if (ownedByActiveUser) {
            photoIdsToDelete.add(meta.id);
          }
        }
        for (const oldPhotoId of photoIdsToDelete) {
          await deleteCompressedPhoto(oldPhotoId).catch(() => {
            // Best-effort cleanup of replaced account's orphaned photos
          });
        }
      }

      const shouldQueueCloud = canUseCloud && Boolean(user);
      const merged = applyRestoredBackupToCollections(
        {
          blocks: current.blocks,
          harvests: current.harvests,
          fertilizations: current.fertilizations,
          cashbook: current.cashbook,
          diagnostics: current.diagnostics,
          outbox: current.outbox,
          ownedBlockIds: current.ownedBlockIds,
          selectedBlockId: current.selectedBlockId,
        },
        backupData,
        mode,
        {
          currentUid: user?.uid,
          queueForCloudSync: shouldQueueCloud,
        }
      );

      setState((prev) => ({
        ...prev,
        blocks: merged.blocks,
        harvests: merged.harvests,
        fertilizations: merged.fertilizations,
        cashbook: merged.cashbook,
        diagnostics: merged.diagnostics,
        outbox: merged.outbox,
        ownedBlockIds: merged.ownedBlockIds,
        selectedBlockId: merged.selectedBlockId,
      }));

      if (shouldQueueCloud && merged.queuedCount > 0 && !current.isOffline && !isBrowserOffline()) {
        // Trigger background outbox flush after React commits next state
        setTimeout(() => {
          syncOutboxNow();
        }, 120);
      }

      return {
        blocks: backupData.blocks.length,
        harvests: backupData.harvests.length,
        fertilizations: backupData.fertilizations.length,
        cashbook: backupData.cashbook.length,
        diagnostics: backupData.diagnostics.length,
        photosRestored,
        queuedCount: merged.queuedCount,
      };
    },
    [canUseCloud, user, syncOutboxNow]
  );

  return {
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
  };
}
