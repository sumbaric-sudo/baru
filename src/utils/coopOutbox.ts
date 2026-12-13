import type {
  CoopAnnouncement,
  CoopDuesRecord,
  CoopSettings,
} from '../types/agronomy';
import type { CustomKioskPriceMap } from './customFertilizerPrices';

export type CoopOutboxEntityType =
  | 'coop_dues'
  | 'coop_settings'
  | 'coop_announcement'
  | 'kiosk_prices';

export type CoopOutboxAction = 'upsert' | 'delete';

export type CoopOutboxItem =
  | {
      id: string;
      entity_type: 'coop_dues';
      action: 'upsert';
      payload_id: string;
      summary: string;
      created_at: string;
      status: 'pending' | 'synced';
      payload: CoopDuesRecord;
    }
  | {
      id: string;
      entity_type: 'coop_settings';
      action: 'upsert';
      payload_id: 'dues_config';
      summary: string;
      created_at: string;
      status: 'pending' | 'synced';
      payload: CoopSettings;
    }
  | {
      id: string;
      entity_type: 'coop_announcement';
      action: 'upsert';
      payload_id: string;
      summary: string;
      created_at: string;
      status: 'pending' | 'synced';
      payload: CoopAnnouncement;
    }
  | {
      id: string;
      entity_type: 'coop_announcement';
      action: 'delete';
      payload_id: string;
      summary: string;
      created_at: string;
      status: 'pending' | 'synced';
      payload: { id: string };
    }
  | {
      id: string;
      entity_type: 'kiosk_prices';
      action: 'upsert';
      payload_id: 'kiosk_prices';
      summary: string;
      created_at: string;
      status: 'pending' | 'synced';
      payload: CustomKioskPriceMap;
    };

const COOP_OUTBOX_PREFIX = 'bps_coop_outbox_v1_';

let seq = 0;
export function makeCoopOutboxId(): string {
  seq = (seq + 1) % 10000;
  const rand = Math.random().toString(36).slice(2, 6);
  return `cob-${Date.now()}-${seq}-${rand}`;
}

export function readCoopOutbox(uid?: string | null): CoopOutboxItem[] {
  if (typeof window === 'undefined' || !uid) return [];
  try {
    const raw = window.localStorage.getItem(`${COOP_OUTBOX_PREFIX}${uid}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CoopOutboxItem[]) : [];
  } catch {
    return [];
  }
}

export function writeCoopOutbox(uid: string, items: CoopOutboxItem[]): void {
  if (typeof window === 'undefined' || !uid) return;
  try {
    const pending = items.filter((i) => i.status === 'pending');
    const synced = items.filter((i) => i.status === 'synced').slice(0, 15);
    window.localStorage.setItem(
      `${COOP_OUTBOX_PREFIX}${uid}`,
      JSON.stringify([...pending, ...synced])
    );
  } catch {
    // ignore storage quota errors
  }
}

/**
 * Coalesces a new coop/preferences mutation with existing pending outbox items
 * targeting the same entity_type and payload_id so only the latest intent replays.
 */
export function enqueueCoopOutboxItem(
  existing: CoopOutboxItem[],
  nextItem: CoopOutboxItem
): CoopOutboxItem[] {
  const filtered = existing.filter(
    (item) =>
      !(
        item.status === 'pending' &&
        item.entity_type === nextItem.entity_type &&
        item.payload_id === nextItem.payload_id
      )
  );
  return [nextItem, ...filtered];
}

export function markCoopOutboxItemsSynced(
  existing: CoopOutboxItem[],
  syncedIds: Set<string>
): CoopOutboxItem[] {
  if (syncedIds.size === 0) return existing;
  const updated = existing.map((item) =>
    syncedIds.has(item.id) ? { ...item, status: 'synced' as const } : item
  );
  const pending = updated.filter((item) => item.status === 'pending');
  const synced = updated.filter((item) => item.status === 'synced').slice(0, 15);
  return [...pending, ...synced];
}

export function sortCoopOutboxForFlush(items: CoopOutboxItem[]): CoopOutboxItem[] {
  const priority = (item: CoopOutboxItem): number => {
    if (item.entity_type === 'coop_settings') return 0;
    if (item.entity_type === 'kiosk_prices') return 1;
    if (item.entity_type === 'coop_dues') return 2;
    if (item.entity_type === 'coop_announcement' && item.action === 'upsert') return 3;
    return 4;
  };
  return [...items].sort((a, b) => {
    const pDiff = priority(a) - priority(b);
    if (pDiff !== 0) return pDiff;
    return a.created_at.localeCompare(b.created_at);
  });
}

export function applyPendingCoopDuesOverlay(
  serverRecords: CoopDuesRecord[],
  outbox: CoopOutboxItem[],
  yearFilter?: number
): CoopDuesRecord[] {
  const pendingDues = outbox.filter(
    (item): item is Extract<CoopOutboxItem, { entity_type: 'coop_dues' }> =>
      item.status === 'pending' && item.entity_type === 'coop_dues'
  );
  if (pendingDues.length === 0) return serverRecords;

  const map = new Map<string, CoopDuesRecord>();
  for (const r of serverRecords) {
    map.set(r.id, r);
  }
  for (const item of pendingDues) {
    if (yearFilter !== undefined && item.payload.year !== yearFilter) continue;
    map.set(item.payload.id, item.payload);
  }
  return Array.from(map.values());
}

export function applyPendingCoopAnnouncementsOverlay(
  serverItems: CoopAnnouncement[],
  outbox: CoopOutboxItem[]
): CoopAnnouncement[] {
  const pendingAnn = outbox.filter(
    (item): item is Extract<CoopOutboxItem, { entity_type: 'coop_announcement' }> =>
      item.status === 'pending' && item.entity_type === 'coop_announcement'
  );
  if (pendingAnn.length === 0) return serverItems;

  const map = new Map<string, CoopAnnouncement>();
  for (const a of serverItems) {
    map.set(a.id, a);
  }
  for (const item of pendingAnn) {
    if (item.action === 'delete') {
      map.delete(item.payload_id);
    } else {
      map.set(item.payload.id, item.payload);
    }
  }
  return Array.from(map.values());
}
