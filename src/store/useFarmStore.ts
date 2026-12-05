import { useCallback, useEffect, useRef, useState } from 'react';
import { useFirebase } from '../firebase/FirebaseContext';
import {
  deleteCashbookFromFirestore,
  fetchUserCloudFarmData,
  getRemoteBlockMeta,
  saveBlockToFirestore,
  saveCashbookToFirestore,
  saveDiagnosticToFirestore,
  saveFertilizationToFirestore,
  saveHarvestToFirestore,
  seedBlockSnapshotToFirestore,
  updateBlockLabInFirestore,
  updateBlockProfileInFirestore,
  updateCashbookInFirestore,
} from '../firebase/firestoreSync';
import { getLocalIsoDate, isValidIsoDate, round2 } from '../utils/formHelpers';
import type {
  ActiveTab,
  BlockProfile,
  CashbookEntry,
  DiagnosticReport,
  FarmerViewMode,
  FertilizationLog,
  HarvestLog,
  LabCorrection,
  OutboxItem,
  UserRole,
  WeatherState,
  WeatherWindowStatus,
} from '../types/agronomy';

const STORAGE_KEY_PREFIX = 'buku_pintar_sawit_dss_v2';
const LOCATION_FLAG_PREFIX = 'bps_location_configured_v1';

export interface UserCoordinates {
  lat: number;
  lng: number;
}

export interface AccountSyncResult {
  ok: boolean;
  syncedCount: number;
  remainingPending: number;
  errorMessage?: string;
}

export type BlockProfileUpdates = Omit<
  BlockProfile,
  'id' | 'created_at' | 'lab_correction' | 'ownerUid'
>;

export interface AppPersistedState {
  role: UserRole;
  farmerMode: FarmerViewMode;
  activeTab: ActiveTab;
  selectedBlockId: string;
  ownedBlockIds: string[];
  isOffline: boolean;
  lastSyncedAt: string;
  weather: WeatherState;
  userCoords: UserCoordinates | null;
  blocks: BlockProfile[];
  harvests: HarvestLog[];
  fertilizations: FertilizationLog[];
  cashbook: CashbookEntry[];
  diagnostics: DiagnosticReport[];
  outbox: OutboxItem[];
}

const DEFAULT_WEATHER: WeatherState = {
  status: 'OPTIMAL',
  rainfall_7d_mm: 54,
  dry_days_consecutive: 2,
};

function getStorageKeyForUid(uid?: string | null): string | null {
  return uid ? `${STORAGE_KEY_PREFIX}_${uid}` : null;
}

function getLocationFlagKey(uid?: string | null): string | null {
  return uid ? `${LOCATION_FLAG_PREFIX}_${uid}` : null;
}

function readLocationConfigured(uid?: string | null): boolean {
  const key = getLocationFlagKey(uid);
  if (typeof window === 'undefined' || !key) return false;
  try {
    return window.localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

let localIdSeq = 0;
function makeUniqueId(prefix: string): string {
  localIdSeq = (localIdSeq + 1) % 10000;
  const rand = Math.random().toString(36).slice(2, 6);
  return `${prefix}-${Date.now()}-${localIdSeq}-${rand}`;
}

function mergeById<T extends { id: string }>(preferred: T[], existing: T[]): T[] {
  const seen = new Set(preferred.map((item) => item.id));
  return [...preferred, ...existing.filter((item) => !seen.has(item.id))];
}

function getFreshEmptyState(): AppPersistedState {
  return {
    role: 'farmer_binaan',
    farmerMode: 'sederhana',
    activeTab: 'beranda',
    selectedBlockId: '',
    ownedBlockIds: [],
    isOffline: false,
    lastSyncedAt: new Date().toISOString(),
    weather: DEFAULT_WEATHER,
    userCoords: null,
    blocks: [],
    harvests: [],
    fertilizations: [],
    cashbook: [],
    diagnostics: [],
    outbox: [],
  };
}

function getInitialState(uid?: string | null): AppPersistedState {
  const key = getStorageKeyForUid(uid);
  if (typeof window !== 'undefined' && key) {
    try {
      const raw = window.localStorage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<AppPersistedState>;
        const blocks = Array.isArray(parsed.blocks) ? parsed.blocks : [];
        const ownedBlockIds = Array.isArray(parsed.ownedBlockIds)
          ? parsed.ownedBlockIds
          : blocks.filter((b) => !uid || b.ownerUid === uid).map((b) => b.id);
        const safeSelectedId =
          parsed.selectedBlockId && ownedBlockIds.includes(parsed.selectedBlockId)
            ? parsed.selectedBlockId
            : (ownedBlockIds[0] ?? blocks[0]?.id ?? '');

        return {
          role: 'farmer_binaan',
          farmerMode: parsed.farmerMode ?? 'sederhana',
          activeTab: parsed.activeTab === 'peneliti' ? 'beranda' : (parsed.activeTab ?? 'beranda'),
          selectedBlockId: safeSelectedId,
          ownedBlockIds,
          isOffline: parsed.isOffline ?? false,
          lastSyncedAt: parsed.lastSyncedAt ?? new Date().toISOString(),
          weather: parsed.weather ?? DEFAULT_WEATHER,
          userCoords: parsed.userCoords ?? null,
          blocks,
          harvests: parsed.harvests ?? [],
          fertilizations: parsed.fertilizations ?? [],
          cashbook: parsed.cashbook ?? [],
          diagnostics: parsed.diagnostics ?? [],
          outbox: parsed.outbox ?? [],
        };
      }
    } catch {
      // Fallback to clean empty state if localStorage is corrupted
    }
  }

  return getFreshEmptyState();
}

export function useFarmStore() {
  const { user, authReady, isFirebaseAdmin } = useFirebase();
  const activeUid = user?.emailVerified ? user.uid : null;
  const [state, setState] = useState<AppPersistedState>(() => getInitialState(activeUid));
  const [stateOwnerUid, setStateOwnerUid] = useState<string | null>(activeUid);
  const [locationConfigured, setLocationConfigured] = useState<boolean>(() =>
    readLocationConfigured(activeUid)
  );
  const [cloudBlockIds, setCloudBlockIds] = useState<string[]>([]);
  const [cloudSyncing, setCloudSyncing] = useState(false);
  const [initialCloudLoaded, setInitialCloudLoaded] = useState(false);
  const [cloudSyncError, setCloudSyncError] = useState<Error | null>(null);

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

  const applyCloudSnapshot = useCallback(async (uid: string, admin: boolean) => {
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

      if (snapshot.blocks.length > 0) {
        const ownCloudIds = snapshot.blocks
          .filter((b) => b.ownerUid === uid)
          .map((b) => b.id);

        setState((prev) => {
          const pendingDeleteCashIds = new Set(
            prev.outbox
              .filter(
                (o) =>
                  o.status === 'pending' &&
                  o.entity_type === 'cashbook' &&
                  o.action === 'delete'
              )
              .map((o) => o.payload_id)
          );
          const pendingUpdateCashIds = new Set(
            prev.outbox
              .filter(
                (o) =>
                  o.status === 'pending' &&
                  o.entity_type === 'cashbook' &&
                  o.action === 'update'
              )
              .map((o) => o.payload_id)
          );
          const filteredCloudCash = snapshot.cashbook.filter(
            (c) => !pendingDeleteCashIds.has(c.id) && !pendingUpdateCashIds.has(c.id)
          );

          const nextBlocks = mergeById(snapshot.blocks, prev.blocks);
          const nextHarvests = mergeById(snapshot.harvests, prev.harvests);
          const nextFertilizations = mergeById(snapshot.fertilizations, prev.fertilizations);
          const nextCashbook = mergeById(
            filteredCloudCash,
            prev.cashbook.filter((c) => !pendingDeleteCashIds.has(c.id))
          );
          const nextDiagnostics = mergeById(snapshot.diagnostics, prev.diagnostics);

          const nextOwned =
            ownCloudIds.length > 0
              ? Array.from(new Set([...ownCloudIds, ...prev.ownedBlockIds]))
              : prev.ownedBlockIds;

          const nextSelected =
            prev.selectedBlockId && nextBlocks.some((b) => b.id === prev.selectedBlockId)
              ? prev.selectedBlockId
              : (nextOwned[0] ?? nextBlocks[0]?.id ?? '');

          return {
            ...prev,
            blocks: nextBlocks,
            harvests: nextHarvests,
            fertilizations: nextFertilizations,
            cashbook: nextCashbook,
            diagnostics: nextDiagnostics,
            ownedBlockIds: nextOwned,
            selectedBlockId: nextSelected,
            lastSyncedAt: new Date().toISOString(),
          };
        });
      } else {
        setState((prev) => ({
          ...prev,
          lastSyncedAt: new Date().toISOString(),
        }));
      }
    } catch (err) {
      if (activeUidRef.current === uid) {
        setCloudSyncError(err instanceof Error ? err : new Error(String(err)));
      }
    } finally {
      if (activeUidRef.current === uid) {
        setCloudSyncing(false);
        setInitialCloudLoaded(true);
      }
    }
  }, []);

  const refreshFromCloud = useCallback(async () => {
    if (!user || !user.emailVerified) return;
    await applyCloudSnapshot(user.uid, isFirebaseAdmin);
  }, [user, isFirebaseAdmin, applyCloudSnapshot]);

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
      if (!user || !user.emailVerified) return { ready: false };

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
    [user, markCloudBlockId, runDeduplicatedBlockSave]
  );

  const flushPendingOutboxToCloud = useCallback(
    async (
      pendingItems: OutboxItem[],
      snapshotState: AppPersistedState
    ): Promise<{ syncedIds: Set<string>; lastError: Error | null }> => {
      const syncedIds = new Set<string>();
      if (!user || !user.emailVerified || pendingItems.length === 0) {
        return { syncedIds, lastError: null };
      }

      const knownCloud = new Set(cloudBlockIdsRef.current);
      const ordered = [...pendingItems].sort((a, b) => {
        if (a.entity_type === 'block' && a.action === 'create' && b.entity_type !== 'block') {
          return -1;
        }
        if (b.entity_type === 'block' && b.action === 'create' && a.entity_type !== 'block') {
          return 1;
        }
        return 0;
      });

      let lastError: Error | null = null;

      for (const item of ordered) {
        try {
          if (item.entity_type === 'block' && item.action === 'create') {
            const blk = snapshotState.blocks.find((b) => b.id === item.payload_id);
            if (!blk) {
              syncedIds.add(item.id);
              continue;
            }
            await runDeduplicatedBlockSave(blk, user.uid);
            knownCloud.add(blk.id);
            syncedIds.add(item.id);
          } else if (item.entity_type === 'block' && item.action === 'update') {
            const blk = snapshotState.blocks.find((b) => b.id === item.payload_id);
            if (!blk) {
              syncedIds.add(item.id);
              continue;
            }
            const resolved = await ensureParentBlockInCloud(blk.id, snapshotState, knownCloud);
            if (resolved.ready) {
              await updateBlockProfileInFirestore(blk, resolved.ownerUid ?? blk.ownerUid ?? user.uid);
              if (blk.lab_correction) {
                await updateBlockLabInFirestore(blk.id, blk.lab_correction);
              }
              syncedIds.add(item.id);
            }
          } else if (item.entity_type === 'harvest') {
            const hrv = snapshotState.harvests.find((h) => h.id === item.payload_id);
            if (!hrv) {
              syncedIds.add(item.id);
              continue;
            }
            const resolved = await ensureParentBlockInCloud(hrv.block_id, snapshotState, knownCloud);
            if (resolved.ready) {
              const parent = snapshotState.blocks.find((b) => b.id === hrv.block_id);
              const cashEntry =
                snapshotState.cashbook.find((c) => c.linked_ref_id === hrv.id) ?? {
                  id: `csh-${hrv.id}`,
                  block_id: hrv.block_id,
                  date: hrv.date,
                  type: 'income' as const,
                  category: 'harvest' as const,
                  description: `Penjualan TBS (${hrv.total_weight_kg} kg @ Rp ${hrv.price_per_kg_idr})`,
                  amount_idr: hrv.gross_revenue_idr,
                  linked_ref_id: hrv.id,
                };
              await saveHarvestToFirestore(
                hrv,
                cashEntry,
                resolved.ownerUid ?? parent?.ownerUid ?? user.uid,
                { skipIfExists: true }
              );
              syncedIds.add(item.id);
            }
          } else if (item.entity_type === 'fertilization') {
            const frt = snapshotState.fertilizations.find((f) => f.id === item.payload_id);
            if (!frt) {
              syncedIds.add(item.id);
              continue;
            }
            const resolved = await ensureParentBlockInCloud(frt.block_id, snapshotState, knownCloud);
            if (resolved.ready) {
              const parent = snapshotState.blocks.find((b) => b.id === frt.block_id);
              const cashEntries = snapshotState.cashbook.filter((c) => c.linked_ref_id === frt.id);
              await saveFertilizationToFirestore(
                frt,
                cashEntries,
                resolved.ownerUid ?? parent?.ownerUid ?? user.uid,
                { skipIfExists: true }
              );
              syncedIds.add(item.id);
            }
          } else if (item.entity_type === 'cashbook') {
            if (item.action === 'delete') {
              const targetBlockId = item.block_id;
              if (!targetBlockId) {
                syncedIds.add(item.id);
                continue;
              }
              const blockExistsRemote =
                knownCloud.has(targetBlockId) ||
                (await getRemoteBlockMeta(targetBlockId)).exists;
              if (blockExistsRemote) {
                await deleteCashbookFromFirestore(targetBlockId, item.payload_id);
              }
              syncedIds.add(item.id);
              continue;
            }
            const entry = snapshotState.cashbook.find((c) => c.id === item.payload_id);
            if (!entry) {
              syncedIds.add(item.id);
              continue;
            }
            const resolved = await ensureParentBlockInCloud(entry.block_id, snapshotState, knownCloud);
            if (resolved.ready) {
              const parent = snapshotState.blocks.find((b) => b.id === entry.block_id);
              const ownerUid = resolved.ownerUid ?? parent?.ownerUid ?? user.uid;
              if (item.action === 'update') {
                await updateCashbookInFirestore(entry, ownerUid);
              } else {
                await saveCashbookToFirestore(entry, ownerUid, { skipIfExists: true });
              }
              syncedIds.add(item.id);
            }
          } else if (item.entity_type === 'diagnostic') {
            const diag = snapshotState.diagnostics.find((d) => d.id === item.payload_id);
            if (!diag) {
              syncedIds.add(item.id);
              continue;
            }
            const resolved = await ensureParentBlockInCloud(diag.block_id, snapshotState, knownCloud);
            if (resolved.ready) {
              const parent = snapshotState.blocks.find((b) => b.id === diag.block_id);
              await saveDiagnosticToFirestore(
                diag,
                resolved.ownerUid ?? parent?.ownerUid ?? user.uid,
                { skipIfExists: true }
              );
              syncedIds.add(item.id);
            }
          }
        } catch (err) {
          lastError = err instanceof Error ? err : new Error(String(err));
        }
      }

      return { syncedIds, lastError };
    },
    [user, ensureParentBlockInCloud, runDeduplicatedBlockSave]
  );

  // Bounded one-time fetch + outbox flush gated strictly on authReady + verified signed-in user
  useEffect(() => {
    if (!authReady) return;
    if (!user || !user.emailVerified) {
      loadedSessionKeyRef.current = null;
      cloudBlockIdsRef.current = new Set();
      cloudBlockOwnersRef.current = new Map();
      setCloudBlockIds([]);
      setInitialCloudLoaded(false);
      return;
    }

    const sessionKey = `${user.uid}:${isFirebaseAdmin}`;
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
      if (!current.isOffline && pendingItems.length > 0 && !syncingOutboxRef.current) {
        syncingOutboxRef.current = true;
        setCloudSyncing(true);
        const flushPromise = flushPendingOutboxToCloud(pendingItems, current);
        activeFlushPromiseRef.current = flushPromise;
        try {
          const { syncedIds, lastError } = await flushPromise;
          if (activeUidRef.current !== capturedUid) return;
          markOutboxItemsSynced(syncedIds, capturedUid);
          if (lastError) {
            setCloudSyncError(lastError);
          }
        } catch (err) {
          if (activeUidRef.current === capturedUid) {
            setCloudSyncError(err instanceof Error ? err : new Error(String(err)));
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
  }, [authReady, user, isFirebaseAdmin, applyCloudSnapshot, flushPendingOutboxToCloud, markOutboxItemsSynced]);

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
      return {
        ...prev,
        role,
        selectedBlockId: nextSelected,
        activeTab:
          role === 'researcher_admin'
            ? 'peneliti'
            : prev.activeTab === 'peneliti'
            ? 'beranda'
            : prev.activeTab,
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
      setState((prev) => ({
        ...prev,
        weather: {
          status,
          rainfall_7d_mm: rainfall7d,
          dry_days_consecutive: dryDays,
        },
        userCoords: coords !== undefined ? coords : prev.userCoords,
      }));
    },
    []
  );

  const syncOutboxNow = useCallback(() => {
    if (syncingOutboxRef.current) return;
    const current = stateRef.current;
    const pendingItems = current.outbox.filter(
      (o) => o.status === 'pending' && !recentlySyncedOutboxIdsRef.current.has(o.id)
    );

    setCloudSyncError(null);
    setState((prev) => ({
      ...prev,
      isOffline: false,
    }));

    if (user && user.emailVerified) {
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
          if (pendingItems.length > 0) {
            const { syncedIds, lastError } = await flushPromise;
            if (activeUidRef.current !== capturedUid) return;
            markOutboxItemsSynced(syncedIds, capturedUid);
            if (lastError) {
              setCloudSyncError(lastError);
            }
          }
          await applyCloudSnapshot(capturedUid, isFirebaseAdmin);
        } catch (err) {
          if (activeUidRef.current === capturedUid) {
            setCloudSyncError(err instanceof Error ? err : new Error(String(err)));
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
  }, [user, isFirebaseAdmin, flushPendingOutboxToCloud, markOutboxItemsSynced, applyCloudSnapshot]);

  const syncPendingForAccountChange = useCallback(async (): Promise<AccountSyncResult> => {
    if (!user || !user.emailVerified) {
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
    let lastError: Error | null = null;

    try {
      for (const blk of unbackedOwnedBlocks) {
        try {
          const normalized: BlockProfile = { ...blk, ownerUid: capturedUid };
          const ok = await runDeduplicatedBlockSave(normalized, capturedUid);
          if (ok) {
            syncedCount++;
          }
        } catch (err) {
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

      const remainingPending = pendingItems.filter(
        (o) => !recentlySyncedOutboxIdsRef.current.has(o.id)
      ).length;

      if (lastError || remainingPending > 0) {
        const finalErr =
          lastError ??
          new Error(`Masih ada ${remainingPending} data yang belum dapat disinkronkan ke cloud.`);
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
      const finalErr = err instanceof Error ? err : new Error(String(err));
      if (activeUidRef.current === capturedUid) {
        setCloudSyncError(finalErr);
      }
      return {
        ok: false,
        syncedCount,
        remainingPending: pendingItems.filter(
          (o) => !recentlySyncedOutboxIdsRef.current.has(o.id)
        ).length,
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
      if (!user || !user.emailVerified) return;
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
          const pendingForBlock = current.outbox.filter((o) => o.status === 'pending');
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
        const { scopedBlock, seededHarvests, seededFertilizations, seededCashbook, seededDiagnostics } =
          result;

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
      } catch (err) {
        if (activeUidRef.current === capturedUid) {
          setCloudSyncError(err instanceof Error ? err : new Error(String(err)));
        }
      } finally {
        if (activeUidRef.current === capturedUid) {
          setCloudSyncing(false);
        }
      }
    },
    [user, markCloudBlockId, runDeduplicatedBlockSave, flushPendingOutboxToCloud, markOutboxItemsSynced]
  );

  const addBlock = useCallback(
    (blockInput: Omit<BlockProfile, 'id' | 'created_at'>) => {
      const newId = makeUniqueId('blk');
      const outboxId = makeUniqueId('ob');
      const newBlock: BlockProfile = {
        ...blockInput,
        area_ha: Math.min(10000, Math.max(0.01, round2(Number(blockInput.area_ha) || 1))),
        planting_year: Math.min(2100, Math.max(1970, Math.round(Number(blockInput.planting_year) || 2018))),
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

      if (!wasOffline && user && user.emailVerified) {
        const capturedUid = user.uid;
        void runDeduplicatedBlockSave(newBlock, capturedUid)
          .then((saved) => {
            if (!saved || activeUidRef.current !== capturedUid) return;
            setCloudSyncError(null);
            markOutboxItemsSynced(new Set([outboxId]), capturedUid);
          })
          .catch((err) => {
            if (activeUidRef.current === capturedUid) {
              setCloudSyncError(err instanceof Error ? err : new Error(String(err)));
            }
          });
      }

      return newId;
    },
    [user, markOutboxItemsSynced, runDeduplicatedBlockSave]
  );

  const updateBlockProfile = useCallback(
    (blockId: string, updates: BlockProfileUpdates) => {
      const snapshotBefore = stateRef.current;
      const existingBlock = snapshotBefore.blocks.find((b) => b.id === blockId);
      if (!existingBlock) return;

      const updatedBlock: BlockProfile = {
        ...existingBlock,
        ...updates,
        area_ha: Math.min(10000, Math.max(0.01, round2(Number(updates.area_ha) || existingBlock.area_ha))),
        planting_year: Math.min(2100, Math.max(1970, Math.round(Number(updates.planting_year) || existingBlock.planting_year))),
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
          updates.center_lat !== null && updates.center_lng !== null
            ? { lat: updates.center_lat, lng: updates.center_lng }
            : prev.userCoords;
        return {
          ...prev,
          userCoords: nextUserCoords,
          blocks: prev.blocks.map((b) => (b.id === blockId ? updatedBlock : b)),
          outbox: [outboxEntry, ...prev.outbox],
        };
      });

      if (!wasOffline && user && user.emailVerified) {
        const capturedUid = user.uid;
        void (async () => {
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
        })().catch((err) => {
          if (activeUidRef.current === capturedUid) {
            setCloudSyncError(err instanceof Error ? err : new Error(String(err)));
          }
        });
      }
    },
    [user, ensureParentBlockInCloud, markOutboxItemsSynced]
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

      if (!wasOffline && user && user.emailVerified) {
        const capturedUid = user.uid;
        void (async () => {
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
        })().catch((err) => {
          if (activeUidRef.current === capturedUid) {
            setCloudSyncError(err instanceof Error ? err : new Error(String(err)));
          }
        });
      }
    },
    [user, ensureParentBlockInCloud, markOutboxItemsSynced]
  );

  const addHarvest = useCallback(
    (harvestInput: Omit<HarvestLog, 'id'>) => {
      const harvestId = makeUniqueId('hrv');
      const outboxId = makeUniqueId('ob');
      const safeWeight = Math.min(10000000, Math.max(0.5, round2(Number(harvestInput.total_weight_kg) || 0.5)));
      const safeBunches = Math.min(1000000, Math.max(1, Math.round(Number(harvestInput.bunches_count) || 1)));
      const safePrice = Math.min(1000000, Math.max(1, Math.round(Number(harvestInput.price_per_kg_idr) || 1)));
      const safeBjr = Math.min(200, Math.max(0, round2(Number(harvestInput.bjr) || safeWeight / safeBunches)));
      const safeGross = Math.max(0, Math.round(Number(harvestInput.gross_revenue_idr) || safeWeight * safePrice));

      const newHarvest: HarvestLog = {
        ...harvestInput,
        id: harvestId,
        bunches_count: safeBunches,
        total_weight_kg: safeWeight,
        price_per_kg_idr: safePrice,
        bjr: safeBjr,
        gross_revenue_idr: safeGross,
      };
      const cashEntry: CashbookEntry = {
        id: `csh-${harvestId}`,
        block_id: newHarvest.block_id,
        date: newHarvest.date,
        type: 'income',
        category: 'harvest',
        description: `Penjualan TBS (${newHarvest.total_weight_kg} kg @ Rp ${newHarvest.price_per_kg_idr})`,
        amount_idr: newHarvest.gross_revenue_idr,
        linked_ref_id: harvestId,
      };
      const wasOffline = stateRef.current.isOffline;
      const snapshotBefore = stateRef.current;
      const targetBlock = snapshotBefore.blocks.find((b) => b.id === newHarvest.block_id);

      setState((prev) => {
        const outboxEntry: OutboxItem = {
          id: outboxId,
          entity_type: 'harvest',
          action: 'create',
          payload_id: harvestId,
          summary: `Panen ${newHarvest.total_weight_kg} kg (BJR ${newHarvest.bjr} kg)`,
          created_at: new Date().toISOString(),
          status: 'pending',
        };
        return {
          ...prev,
          harvests: [newHarvest, ...prev.harvests],
          cashbook: [cashEntry, ...prev.cashbook],
          outbox: [outboxEntry, ...prev.outbox],
        };
      });

      if (!wasOffline && user && user.emailVerified) {
        const capturedUid = user.uid;
        void (async () => {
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
          await saveHarvestToFirestore(newHarvest, cashEntry, ownerUid);
          if (activeUidRef.current !== capturedUid) return;
          setCloudSyncError(null);
          markOutboxItemsSynced(new Set([outboxId]), capturedUid);
        })().catch((err) => {
          if (activeUidRef.current === capturedUid) {
            setCloudSyncError(err instanceof Error ? err : new Error(String(err)));
          }
        });
      }
    },
    [user, ensureParentBlockInCloud, markOutboxItemsSynced]
  );

  const addFertilization = useCallback(
    (fertInput: Omit<FertilizationLog, 'id'>) => {
      const fertId = makeUniqueId('frt');
      const outboxId = makeUniqueId('ob');
      const safeSacks = Math.min(100000, Math.max(0.01, round2(Number(fertInput.sacks_used) || 1)));
      const safeTotalKg = Math.min(1000000, Math.max(0.1, round2(Number(fertInput.total_kg) || 1)));
      const safeFertCost = Math.max(0, Math.round(Number(fertInput.fertilizer_cost_idr) || 0));
      const safeLaborCost = Math.max(0, Math.round(Number(fertInput.labor_cost_idr) || 0));

      const newFert: FertilizationLog = {
        ...fertInput,
        id: fertId,
        sacks_used: safeSacks,
        total_kg: safeTotalKg,
        fertilizer_cost_idr: safeFertCost,
        labor_cost_idr: safeLaborCost,
      };
      const newCashEntries: CashbookEntry[] = [];
      if (newFert.fertilizer_cost_idr > 0) {
        newCashEntries.push({
          id: `csh-f-${fertId}`,
          block_id: newFert.block_id,
          date: newFert.date,
          type: 'expense',
          category: 'fertilizer',
          description: `Pupuk ${newFert.fertilizer_type} (${newFert.sacks_used} sak / ${newFert.total_kg} kg)`,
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
          description: `Upah Tabur Pupuk ${newFert.fertilizer_type}`,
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
          summary: `Pemupukan ${newFert.fertilizer_type} (${newFert.sacks_used} sak)`,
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

      if (!wasOffline && user && user.emailVerified) {
        const capturedUid = user.uid;
        void (async () => {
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
        })().catch((err) => {
          if (activeUidRef.current === capturedUid) {
            setCloudSyncError(err instanceof Error ? err : new Error(String(err)));
          }
        });
      }
    },
    [user, ensureParentBlockInCloud, markOutboxItemsSynced]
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

      if (!wasOffline && user && user.emailVerified) {
        const capturedUid = user.uid;
        void (async () => {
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
        })().catch((err) => {
          if (activeUidRef.current === capturedUid) {
            setCloudSyncError(err instanceof Error ? err : new Error(String(err)));
          }
        });
      }
    },
    [user, ensureParentBlockInCloud, markOutboxItemsSynced]
  );

  const updateCashbookEntry = useCallback(
    (
      entryId: string,
      updates: Pick<CashbookEntry, 'date' | 'type' | 'category' | 'description' | 'amount_idr'>
    ) => {
      const snapshotBefore = stateRef.current;
      const existing = snapshotBefore.cashbook.find((c) => c.id === entryId);
      if (!existing) return;

      const cleanDesc = updates.description.trim().slice(0, 240) || existing.description;
      const safeDate = isValidIsoDate(updates.date) ? updates.date : existing.date;
      const safeAmount = Math.max(0, Math.round(Number(updates.amount_idr) || 0));
      const updatedEntry: CashbookEntry = {
        ...existing,
        date: safeDate,
        type: updates.type,
        category: updates.category,
        description: cleanDesc,
        amount_idr: safeAmount,
      };
      const outboxId = makeUniqueId('ob');
      const wasOffline = snapshotBefore.isOffline;
      const targetBlock = snapshotBefore.blocks.find((b) => b.id === existing.block_id);
      const snapshotWithUpdate: AppPersistedState = {
        ...snapshotBefore,
        cashbook: snapshotBefore.cashbook.map((c) => (c.id === entryId ? updatedEntry : c)),
      };

      setState((prev) => {
        const outboxEntry: OutboxItem = {
          id: outboxId,
          entity_type: 'cashbook',
          action: 'update',
          payload_id: entryId,
          block_id: existing.block_id,
          summary: `Edit kas: ${updatedEntry.description}`,
          created_at: new Date().toISOString(),
          status: 'pending',
        };
        const remainingPending = prev.outbox.filter(
          (o) =>
            !(
              o.status === 'pending' &&
              o.entity_type === 'cashbook' &&
              o.action === 'update' &&
              o.payload_id === entryId
            )
        );
        return {
          ...prev,
          cashbook: prev.cashbook.map((c) => (c.id === entryId ? updatedEntry : c)),
          outbox: [outboxEntry, ...remainingPending],
        };
      });

      if (!wasOffline && user && user.emailVerified) {
        const capturedUid = user.uid;
        void (async () => {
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
          await updateCashbookInFirestore(updatedEntry, ownerUid);
          if (activeUidRef.current !== capturedUid) return;
          setCloudSyncError(null);
          markOutboxItemsSynced(new Set([outboxId]), capturedUid);
        })().catch((err) => {
          if (activeUidRef.current === capturedUid) {
            setCloudSyncError(err instanceof Error ? err : new Error(String(err)));
          }
        });
      }
    },
    [user, ensureParentBlockInCloud, markOutboxItemsSynced]
  );

  const deleteCashbookEntry = useCallback(
    (entryId: string) => {
      const snapshotBefore = stateRef.current;
      const existing = snapshotBefore.cashbook.find((c) => c.id === entryId);
      if (!existing) return;

      const hasPendingCreate = snapshotBefore.outbox.some(
        (o) =>
          o.status === 'pending' &&
          o.entity_type === 'cashbook' &&
          o.action === 'create' &&
          o.payload_id === entryId
      );
      const outboxId = makeUniqueId('ob');
      const wasOffline = snapshotBefore.isOffline;

      setState((prev) => {
        const filteredOutbox = prev.outbox.filter(
          (o) =>
            !(
              o.status === 'pending' &&
              o.entity_type === 'cashbook' &&
              (o.action === 'create' || o.action === 'update') &&
              o.payload_id === entryId
            )
        );
        const nextOutbox = hasPendingCreate
          ? filteredOutbox
          : [
              {
                id: outboxId,
                entity_type: 'cashbook' as const,
                action: 'delete' as const,
                payload_id: entryId,
                block_id: existing.block_id,
                summary: `Hapus kas: ${existing.description}`,
                created_at: new Date().toISOString(),
                status: 'pending' as const,
              },
              ...filteredOutbox,
            ];
        return {
          ...prev,
          cashbook: prev.cashbook.filter((c) => c.id !== entryId),
          outbox: nextOutbox,
        };
      });

      if (!hasPendingCreate && !wasOffline && user && user.emailVerified) {
        const capturedUid = user.uid;
        void (async () => {
          const blockExistsRemote =
            cloudBlockIdsRef.current.has(existing.block_id) ||
            (await getRemoteBlockMeta(existing.block_id)).exists;
          if (activeUidRef.current !== capturedUid) return;
          if (blockExistsRemote) {
            await deleteCashbookFromFirestore(existing.block_id, entryId);
          }
          if (activeUidRef.current !== capturedUid) return;
          setCloudSyncError(null);
          markOutboxItemsSynced(new Set([outboxId]), capturedUid);
        })().catch((err) => {
          if (activeUidRef.current === capturedUid) {
            setCloudSyncError(err instanceof Error ? err : new Error(String(err)));
          }
        });
      }
    },
    [user, markOutboxItemsSynced]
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

      if (!wasOffline && user && user.emailVerified) {
        const capturedUid = user.uid;
        void (async () => {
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
          if (activeUidRef.current !== capturedUid) return;
          setCloudSyncError(null);
          markOutboxItemsSynced(new Set([outboxId]), capturedUid);
        })().catch((err) => {
          if (activeUidRef.current === capturedUid) {
            setCloudSyncError(err instanceof Error ? err : new Error(String(err)));
          }
        });
      }
    },
    [user, ensureParentBlockInCloud, markOutboxItemsSynced]
  );

  const clearCloudSyncError = useCallback(() => {
    setCloudSyncError(null);
  }, []);

  const pendingOutboxCount = state.outbox.filter((o) => o.status === 'pending').length;

  return {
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
    syncPendingForAccountChange,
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
    updateCashbookEntry,
    deleteCashbookEntry,
    addDiagnosticReport,
  };
}
