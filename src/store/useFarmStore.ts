import { useCallback, useEffect, useRef, useState } from 'react';
import { useFirebase } from '../firebase/FirebaseContext';
import {
  fetchUserCloudFarmData,
  saveBlockToFirestore,
  saveCashbookToFirestore,
  saveDiagnosticToFirestore,
  saveFertilizationToFirestore,
  saveHarvestToFirestore,
  seedBlockSnapshotToFirestore,
  updateBlockLabInFirestore,
  updateBlockProfileInFirestore,
} from '../firebase/firestoreSync';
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

  const loadedSessionKeyRef = useRef<string | null>(null);
  const activeUidRef = useRef<string | null>(activeUid);
  const syncingOutboxRef = useRef<boolean>(false);

  // Switch local cache cleanly whenever signed-in UID changes
  useEffect(() => {
    if (!authReady) return;
    if (activeUidRef.current !== activeUid) {
      activeUidRef.current = activeUid;
      setState(getInitialState(activeUid));
      setLocationConfigured(readLocationConfigured(activeUid));
      setInitialCloudLoaded(false);
    }
  }, [authReady, activeUid]);

  useEffect(() => {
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
  }, [state, activeUid]);

  const applyCloudSnapshot = useCallback(async (uid: string, admin: boolean) => {
    setCloudSyncing(true);
    try {
      const snapshot = await fetchUserCloudFarmData(uid, admin);
      const fetchedIds = snapshot.blocks.map((b) => b.id);
      setCloudBlockIds(fetchedIds);

      if (snapshot.blocks.length > 0) {
        const ownCloudIds = snapshot.blocks
          .filter((b) => b.ownerUid === uid)
          .map((b) => b.id);

        setState((prev) => {
          const nextBlocks = mergeById(snapshot.blocks, prev.blocks);
          const nextHarvests = mergeById(snapshot.harvests, prev.harvests);
          const nextFertilizations = mergeById(snapshot.fertilizations, prev.fertilizations);
          const nextCashbook = mergeById(snapshot.cashbook, prev.cashbook);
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
      }
    } catch (err) {
      setCloudSyncError(err instanceof Error ? err : new Error(String(err)));
    } finally {
      setCloudSyncing(false);
      setInitialCloudLoaded(true);
    }
  }, []);

  // Bounded one-time fetch gated strictly on authReady + verified signed-in user
  useEffect(() => {
    if (!authReady) return;
    if (!user || !user.emailVerified) {
      loadedSessionKeyRef.current = null;
      setCloudBlockIds([]);
      setInitialCloudLoaded(false);
      return;
    }

    const sessionKey = `${user.uid}:${isFirebaseAdmin}`;
    if (loadedSessionKeyRef.current === sessionKey) return;
    loadedSessionKeyRef.current = sessionKey;

    void applyCloudSnapshot(user.uid, isFirebaseAdmin);
  }, [authReady, user, isFirebaseAdmin, applyCloudSnapshot]);

  const refreshFromCloud = useCallback(async () => {
    if (!user || !user.emailVerified) return;
    await applyCloudSnapshot(user.uid, isFirebaseAdmin);
  }, [user, isFirebaseAdmin, applyCloudSnapshot]);

  const markOutboxItemsSynced = useCallback((syncedIds: Set<string>) => {
    if (syncedIds.size === 0) return;
    setState((prev) => ({
      ...prev,
      lastSyncedAt: new Date().toISOString(),
      outbox: prev.outbox.map((item) =>
        syncedIds.has(item.id) ? { ...item, status: 'synced' } : item
      ),
    }));
  }, []);

  const ensureParentBlockInCloud = useCallback(
    async (
      blockId: string,
      snapshotState: AppPersistedState,
      knownCloud: Set<string>
    ): Promise<boolean> => {
      if (knownCloud.has(blockId)) return true;
      if (!user || !user.emailVerified) return false;
      const parent = snapshotState.blocks.find((b) => b.id === blockId);
      if (!parent) return false;
      if (parent.ownerUid && parent.ownerUid !== user.uid) return false;
      await saveBlockToFirestore(parent, user.uid);
      knownCloud.add(blockId);
      setCloudBlockIds((prev) => Array.from(new Set([blockId, ...prev])));
      return true;
    },
    [user]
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
            if (blk) {
              await saveBlockToFirestore(blk, user.uid);
              knownCloud.add(blk.id);
              setCloudBlockIds((prev) => Array.from(new Set([blk.id, ...prev])));
              syncedIds.add(item.id);
            }
          } else if (item.entity_type === 'block' && item.action === 'update') {
            const blk = snapshotState.blocks.find((b) => b.id === item.payload_id);
            if (blk) {
              const ready = await ensureParentBlockInCloud(blk.id, snapshotState, knownCloud);
              if (ready) {
                await updateBlockProfileInFirestore(blk, blk.ownerUid ?? user.uid);
                if (blk.lab_correction) {
                  await updateBlockLabInFirestore(blk.id, blk.lab_correction);
                }
                syncedIds.add(item.id);
              }
            }
          } else if (item.entity_type === 'harvest') {
            const hrv = snapshotState.harvests.find((h) => h.id === item.payload_id);
            if (hrv) {
              const ready = await ensureParentBlockInCloud(hrv.block_id, snapshotState, knownCloud);
              if (ready) {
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
                await saveHarvestToFirestore(hrv, cashEntry, parent?.ownerUid ?? user.uid);
                syncedIds.add(item.id);
              }
            }
          } else if (item.entity_type === 'fertilization') {
            const frt = snapshotState.fertilizations.find((f) => f.id === item.payload_id);
            if (frt) {
              const ready = await ensureParentBlockInCloud(frt.block_id, snapshotState, knownCloud);
              if (ready) {
                const parent = snapshotState.blocks.find((b) => b.id === frt.block_id);
                const cashEntries = snapshotState.cashbook.filter((c) => c.linked_ref_id === frt.id);
                await saveFertilizationToFirestore(frt, cashEntries, parent?.ownerUid ?? user.uid);
                syncedIds.add(item.id);
              }
            }
          } else if (item.entity_type === 'cashbook') {
            const entry = snapshotState.cashbook.find((c) => c.id === item.payload_id);
            if (entry) {
              const ready = await ensureParentBlockInCloud(entry.block_id, snapshotState, knownCloud);
              if (ready) {
                const parent = snapshotState.blocks.find((b) => b.id === entry.block_id);
                await saveCashbookToFirestore(entry, parent?.ownerUid ?? user.uid);
                syncedIds.add(item.id);
              }
            }
          } else if (item.entity_type === 'diagnostic') {
            const diag = snapshotState.diagnostics.find((d) => d.id === item.payload_id);
            if (diag) {
              const ready = await ensureParentBlockInCloud(diag.block_id, snapshotState, knownCloud);
              if (ready) {
                const parent = snapshotState.blocks.find((b) => b.id === diag.block_id);
                await saveDiagnosticToFirestore(diag, parent?.ownerUid ?? user.uid);
                syncedIds.add(item.id);
              }
            }
          }
        } catch (err) {
          lastError = err instanceof Error ? err : new Error(String(err));
        }
      }

      return { syncedIds, lastError };
    },
    [user, ensureParentBlockInCloud]
  );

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
    const pendingItems = current.outbox.filter((o) => o.status === 'pending');

    setState((prev) => ({
      ...prev,
      isOffline: false,
    }));

    if (user && user.emailVerified) {
      syncingOutboxRef.current = true;
      setCloudSyncing(true);
      void (async () => {
        try {
          if (pendingItems.length > 0) {
            const { syncedIds, lastError } = await flushPendingOutboxToCloud(pendingItems, current);
            markOutboxItemsSynced(syncedIds);
            if (lastError) {
              setCloudSyncError(lastError);
            }
          }
          await applyCloudSnapshot(user.uid, isFirebaseAdmin);
        } catch (err) {
          setCloudSyncError(err instanceof Error ? err : new Error(String(err)));
        } finally {
          syncingOutboxRef.current = false;
          setCloudSyncing(false);
        }
      })();
    }
  }, [user, isFirebaseAdmin, flushPendingOutboxToCloud, markOutboxItemsSynced, applyCloudSnapshot]);

  const toggleOfflineMode = useCallback(() => {
    const current = stateRef.current;
    const nextOffline = !current.isOffline;

    if (!nextOffline) {
      syncOutboxNow();
      return;
    }

    setState((prev) => ({ ...prev, isOffline: true }));
  }, [syncOutboxNow]);

  const backupBlockToCloud = useCallback(
    async (blockId: string) => {
      if (!user || !user.emailVerified) return;
      const current = stateRef.current;
      const targetBlock = current.blocks.find((b) => b.id === blockId);
      if (!targetBlock) return;

      setCloudSyncing(true);
      try {
        const result = await seedBlockSnapshotToFirestore(
          user.uid,
          targetBlock,
          current.harvests,
          current.fertilizations,
          current.cashbook,
          current.diagnostics
        );
        const { scopedBlock, seededHarvests, seededFertilizations, seededCashbook, seededDiagnostics } =
          result;

        setCloudBlockIds((prev) => Array.from(new Set([scopedBlock.id, ...prev])));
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
        setCloudSyncError(err instanceof Error ? err : new Error(String(err)));
      } finally {
        setCloudSyncing(false);
      }
    },
    [user]
  );

  const addBlock = useCallback(
    (blockInput: Omit<BlockProfile, 'id' | 'created_at'>) => {
      const newId = makeUniqueId('blk');
      const outboxId = makeUniqueId('ob');
      const newBlock: BlockProfile = {
        ...blockInput,
        id: newId,
        ownerUid: user?.emailVerified ? user.uid : undefined,
        created_at: new Date().toISOString().slice(0, 10),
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
        void saveBlockToFirestore(newBlock, user.uid)
          .then(() => {
            setCloudBlockIds((prev) => Array.from(new Set([newId, ...prev])));
            markOutboxItemsSynced(new Set([outboxId]));
          })
          .catch((err) => {
            setCloudSyncError(err instanceof Error ? err : new Error(String(err)));
          });
      }

      return newId;
    },
    [user, markOutboxItemsSynced]
  );

  const updateBlockProfile = useCallback(
    (blockId: string, updates: BlockProfileUpdates) => {
      const snapshotBefore = stateRef.current;
      const existingBlock = snapshotBefore.blocks.find((b) => b.id === blockId);
      if (!existingBlock) return;

      const updatedBlock: BlockProfile = {
        ...existingBlock,
        ...updates,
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
        void (async () => {
          const knownCloud = new Set(cloudBlockIdsRef.current);
          const ready = await ensureParentBlockInCloud(blockId, snapshotBefore, knownCloud);
          if (!ready) return;
          await updateBlockProfileInFirestore(
            updatedBlock,
            updatedBlock.ownerUid ?? user.uid
          );
          markOutboxItemsSynced(new Set([outboxId]));
        })().catch((err) => {
          setCloudSyncError(err instanceof Error ? err : new Error(String(err)));
        });
      }
    },
    [user, ensureParentBlockInCloud, markOutboxItemsSynced]
  );

  const updateBlockLabCorrection = useCallback(
    (blockId: string, lab: LabCorrection) => {
      const outboxId = makeUniqueId('ob');
      const wasOffline = stateRef.current.isOffline;
      const snapshotBefore = stateRef.current;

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
        void (async () => {
          const knownCloud = new Set(cloudBlockIdsRef.current);
          const ready = await ensureParentBlockInCloud(blockId, snapshotBefore, knownCloud);
          if (!ready) return;
          await updateBlockLabInFirestore(blockId, lab);
          markOutboxItemsSynced(new Set([outboxId]));
        })().catch((err) => {
          setCloudSyncError(err instanceof Error ? err : new Error(String(err)));
        });
      }
    },
    [user, ensureParentBlockInCloud, markOutboxItemsSynced]
  );

  const addHarvest = useCallback(
    (harvestInput: Omit<HarvestLog, 'id'>) => {
      const harvestId = makeUniqueId('hrv');
      const outboxId = makeUniqueId('ob');
      const newHarvest: HarvestLog = {
        ...harvestInput,
        id: harvestId,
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
        void (async () => {
          const knownCloud = new Set(cloudBlockIdsRef.current);
          const ready = await ensureParentBlockInCloud(
            newHarvest.block_id,
            snapshotBefore,
            knownCloud
          );
          if (!ready) return;
          const ownerUid = targetBlock?.ownerUid ?? user.uid;
          await saveHarvestToFirestore(newHarvest, cashEntry, ownerUid);
          markOutboxItemsSynced(new Set([outboxId]));
        })().catch((err) => {
          setCloudSyncError(err instanceof Error ? err : new Error(String(err)));
        });
      }
    },
    [user, ensureParentBlockInCloud, markOutboxItemsSynced]
  );

  const addFertilization = useCallback(
    (fertInput: Omit<FertilizationLog, 'id'>) => {
      const fertId = makeUniqueId('frt');
      const outboxId = makeUniqueId('ob');
      const newFert: FertilizationLog = {
        ...fertInput,
        id: fertId,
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
        void (async () => {
          const knownCloud = new Set(cloudBlockIdsRef.current);
          const ready = await ensureParentBlockInCloud(
            newFert.block_id,
            snapshotBefore,
            knownCloud
          );
          if (!ready) return;
          const ownerUid = targetBlock?.ownerUid ?? user.uid;
          await saveFertilizationToFirestore(newFert, newCashEntries, ownerUid);
          markOutboxItemsSynced(new Set([outboxId]));
        })().catch((err) => {
          setCloudSyncError(err instanceof Error ? err : new Error(String(err)));
        });
      }
    },
    [user, ensureParentBlockInCloud, markOutboxItemsSynced]
  );

  const addCashbookEntry = useCallback(
    (entryInput: Omit<CashbookEntry, 'id'>) => {
      const entryId = makeUniqueId('csh');
      const outboxId = makeUniqueId('ob');
      const newEntry: CashbookEntry = {
        ...entryInput,
        id: entryId,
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
        void (async () => {
          const knownCloud = new Set(cloudBlockIdsRef.current);
          const ready = await ensureParentBlockInCloud(
            newEntry.block_id,
            snapshotBefore,
            knownCloud
          );
          if (!ready) return;
          const ownerUid = targetBlock?.ownerUid ?? user.uid;
          await saveCashbookToFirestore(newEntry, ownerUid);
          markOutboxItemsSynced(new Set([outboxId]));
        })().catch((err) => {
          setCloudSyncError(err instanceof Error ? err : new Error(String(err)));
        });
      }
    },
    [user, ensureParentBlockInCloud, markOutboxItemsSynced]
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
        void (async () => {
          const knownCloud = new Set(cloudBlockIdsRef.current);
          const ready = await ensureParentBlockInCloud(
            newReport.block_id,
            snapshotBefore,
            knownCloud
          );
          if (!ready) return;
          const ownerUid = targetBlock?.ownerUid ?? user.uid;
          await saveDiagnosticToFirestore(newReport, ownerUid);
          markOutboxItemsSynced(new Set([outboxId]));
        })().catch((err) => {
          setCloudSyncError(err instanceof Error ? err : new Error(String(err)));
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
  };
}
