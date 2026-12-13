import { isOfflineOrNetworkFirestoreError } from '../firebase/firestoreErrors';
import type {
  ActiveTab,
  BlockProfile,
  CashbookEntry,
  DiagnosticReport,
  FarmerViewMode,
  FertilizationLog,
  HarvestLog,
  OutboxItem,
  UserRole,
  WeatherState,
} from '../types/agronomy';

export const STORAGE_KEY_PREFIX = 'buku_pintar_sawit_dss_v2';
export const LOCATION_FLAG_PREFIX = 'bps_location_configured_v1';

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

export const DEFAULT_WEATHER: WeatherState = {
  status: 'UNKNOWN',
  rainfall_7d_mm: 0,
  dry_days_consecutive: 0,
  source: 'unavailable',
  spray_window_status: 'BELUM_TERVERIFIKASI',
};

export function getStorageKeyForUid(uid?: string | null): string | null {
  return uid ? `${STORAGE_KEY_PREFIX}_${uid}` : null;
}

export function getLocationFlagKey(uid?: string | null): string | null {
  return uid ? `${LOCATION_FLAG_PREFIX}_${uid}` : null;
}

export function readLocationConfigured(uid?: string | null): boolean {
  const key = getLocationFlagKey(uid);
  if (typeof window === 'undefined' || !key) return false;
  try {
    return window.localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

let localIdSeq = 0;
export function makeUniqueId(prefix: string): string {
  localIdSeq = (localIdSeq + 1) % 10000;
  const rand = Math.random().toString(36).slice(2, 6);
  return `${prefix}-${Date.now()}-${localIdSeq}-${rand}`;
}

export function mergeById<T extends { id: string }>(preferred: T[], existing: T[]): T[] {
  const seen = new Set(preferred.map((item) => item.id));
  return [...preferred, ...existing.filter((item) => !seen.has(item.id))];
}

export function isBrowserOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

export function resolveCloudSyncError(
  err: unknown,
  context: 'background' | 'manual' | 'initial_empty'
): Error | null {
  if (isOfflineOrNetworkFirestoreError(err)) {
    if (context === 'initial_empty') {
      return new Error(
        'Perangkat sedang offline. Sambungkan internet sebentar untuk memuat data kebun awal dari cloud.'
      );
    }
    if (context === 'manual') {
      return new Error(
        'Perangkat sedang offline. Perubahan Anda tetap aman tersimpan di perangkat dan dapat disinkronkan saat online kembali.'
      );
    }
    return null;
  }
  return err instanceof Error ? err : new Error(String(err));
}

export function getFreshEmptyState(): AppPersistedState {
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

export function getInitialState(uid?: string | null): AppPersistedState {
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
          farmerMode: 'sederhana',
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

export const WEATHER_RETRY_COOLDOWN_MS = 10 * 60 * 1000; // 10 minutes

export function shouldAttemptAutoWeatherSync(params: {
  coordKey: string;
  needsSync: boolean;
  retryState: { coordKey: string; retryAfterMs: number } | null;
  nowMs?: number;
}): boolean {
  if (!params.needsSync) return false;
  const now = params.nowMs ?? Date.now();
  if (
    params.retryState &&
    params.retryState.coordKey === params.coordKey &&
    now < params.retryState.retryAfterMs
  ) {
    return false;
  }
  return true;
}

export function mergeRemoteBlocksSnapshot(params: {
  existingBlocks: BlockProfile[];
  prevCloudIds: Set<string>;
  remoteBlocks: BlockProfile[];
  isTruncated: boolean;
  pendingDeleteIds: Set<string>;
  pendingUpdateIds: Set<string>;
  pendingCreateIds: Set<string>;
}): { nextBlocks: BlockProfile[]; nextCloudIds: Set<string> } {
  const {
    existingBlocks,
    prevCloudIds,
    remoteBlocks,
    isTruncated,
    pendingDeleteIds,
    pendingUpdateIds,
    pendingCreateIds,
  } = params;

  const remoteIds = new Set(remoteBlocks.map((b) => b.id));
  const filteredRemote = remoteBlocks.filter(
    (b) => !pendingDeleteIds.has(b.id) && !pendingUpdateIds.has(b.id)
  );
  const keepLocal = existingBlocks.filter((b) => {
    if (pendingDeleteIds.has(b.id)) return false;
    if (pendingUpdateIds.has(b.id) || pendingCreateIds.has(b.id)) return true;
    if (!prevCloudIds.has(b.id)) return true;
    // When the real-time listener hits its limit(), preserve previously loaded cloud blocks
    // outside the current window instead of falsely dropping them from state/cloudBlockIds.
    if (isTruncated && !remoteIds.has(b.id)) return true;
    return false;
  });

  const nextBlocks = mergeById(filteredRemote, keepLocal);
  const nextCloudIds = new Set(remoteIds);
  if (isTruncated) {
    for (const oldId of prevCloudIds) {
      if (!pendingDeleteIds.has(oldId)) {
        nextCloudIds.add(oldId);
      }
    }
  }
  return { nextBlocks, nextCloudIds };
}

export function mergeRemoteSubcollectionSnapshot<T extends { id: string; block_id: string; date: string }>(params: {
  activeBlockId: string;
  existingItems: T[];
  remoteItems: T[];
  isTruncated: boolean;
  pendingDeleteIds: Set<string>;
  pendingUpdateIds: Set<string>;
  pendingCreateIds: Set<string>;
}): T[] {
  const {
    activeBlockId,
    existingItems,
    remoteItems,
    isTruncated,
    pendingDeleteIds,
    pendingUpdateIds,
    pendingCreateIds,
  } = params;

  const otherBlocks = existingItems.filter((i) => i.block_id !== activeBlockId);
  let oldestRemoteDate: string | null = null;
  if (isTruncated && remoteItems.length > 0) {
    oldestRemoteDate = remoteItems.reduce(
      (min, item) => (item.date < min ? item.date : min),
      remoteItems[0].date
    );
  }

  const activeLocal = existingItems.filter((i) => {
    if (i.block_id !== activeBlockId || pendingDeleteIds.has(i.id)) return false;
    if (pendingUpdateIds.has(i.id) || pendingCreateIds.has(i.id)) return true;
    // When the subcollection listener hits limit(200) ordered by date desc, keep older records
    // strictly below the oldest date in the live snapshot window.
    if (isTruncated && oldestRemoteDate !== null && i.date < oldestRemoteDate) return true;
    return false;
  });

  const activeRemote = remoteItems.filter(
    (i) => !pendingDeleteIds.has(i.id) && !pendingUpdateIds.has(i.id)
  );
  return [...mergeById(activeRemote, activeLocal), ...otherBlocks];
}

export function reconcileFullCloudSnapshot(params: {
  prev: AppPersistedState;
  uid: string;
  snapshot: {
    blocks: BlockProfile[];
    harvests: HarvestLog[];
    fertilizations: FertilizationLog[];
    cashbook: CashbookEntry[];
    diagnostics: DiagnosticReport[];
    isTruncated?: boolean;
  };
  nowIso?: string;
}): AppPersistedState {
  const { prev, uid, snapshot, nowIso = new Date().toISOString() } = params;
  const isTruncated = Boolean(snapshot.isTruncated);

  const pendingFor = (
    entity: OutboxItem['entity_type'],
    action: OutboxItem['action']
  ) =>
    new Set(
      prev.outbox
        .filter((o) => o.status === 'pending' && o.entity_type === entity && o.action === action)
        .map((o) => o.payload_id)
    );

  const pendingDelBlocks = pendingFor('block', 'delete');
  const pendingUpdBlocks = pendingFor('block', 'update');
  const pendingCreateBlocks = pendingFor('block', 'create');
  const pendingDelHarvests = pendingFor('harvest', 'delete');
  const pendingUpdHarvests = pendingFor('harvest', 'update');
  const pendingCreateHarvests = pendingFor('harvest', 'create');
  const pendingDelFerts = pendingFor('fertilization', 'delete');
  const pendingUpdFerts = pendingFor('fertilization', 'update');
  const pendingCreateFerts = pendingFor('fertilization', 'create');
  const pendingDelCash = pendingFor('cashbook', 'delete');
  const pendingUpdCash = pendingFor('cashbook', 'update');
  const pendingCreateCash = pendingFor('cashbook', 'create');
  const pendingDelDiags = pendingFor('diagnostic', 'delete');
  const pendingUpdDiags = pendingFor('diagnostic', 'update');
  const pendingCreateDiags = pendingFor('diagnostic', 'create');

  const reconcileCollection = <T extends { id: string }>(
    remoteRows: T[],
    localRows: T[],
    delIds: Set<string>,
    updIds: Set<string>,
    createIds: Set<string>
  ): T[] => {
    const keptRemote = remoteRows.filter((r) => !delIds.has(r.id) && !updIds.has(r.id));
    const keptLocal = localRows.filter((r) => {
      if (delIds.has(r.id)) return false;
      if (updIds.has(r.id) || createIds.has(r.id)) return true;
      return isTruncated;
    });
    return mergeById(keptRemote, keptLocal);
  };

  const nextBlocks = reconcileCollection(
    snapshot.blocks,
    prev.blocks,
    pendingDelBlocks,
    pendingUpdBlocks,
    pendingCreateBlocks
  );
  const nextHarvests = reconcileCollection(
    snapshot.harvests,
    prev.harvests,
    pendingDelHarvests,
    pendingUpdHarvests,
    pendingCreateHarvests
  );
  const nextFertilizations = reconcileCollection(
    snapshot.fertilizations,
    prev.fertilizations,
    pendingDelFerts,
    pendingUpdFerts,
    pendingCreateFerts
  );
  const nextCashbook = reconcileCollection(
    snapshot.cashbook,
    prev.cashbook,
    pendingDelCash,
    pendingUpdCash,
    pendingCreateCash
  );
  const nextDiagnostics = reconcileCollection(
    snapshot.diagnostics,
    prev.diagnostics,
    pendingDelDiags,
    pendingUpdDiags,
    pendingCreateDiags
  );

  const ownCloudIds = snapshot.blocks
    .filter((b) => b.ownerUid === uid && !pendingDelBlocks.has(b.id))
    .map((b) => b.id);
  const localKeptOwnedIds = prev.ownedBlockIds.filter((id) => {
    if (pendingDelBlocks.has(id)) return false;
    if (pendingCreateBlocks.has(id) || pendingUpdBlocks.has(id)) return true;
    return isTruncated;
  });
  const nextOwned = Array.from(new Set([...ownCloudIds, ...localKeptOwnedIds]));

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
    lastSyncedAt: nowIso,
  };
}


