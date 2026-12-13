import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  startAfter,
  updateDoc,
  where,
  type DocumentData,
  type Query,
  type QueryConstraint,
  type QueryDocumentSnapshot,
  type QuerySnapshot,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from './firebaseApp';
import { sanitizeDocId } from './blueprintValidation';
import {
  handleFirestoreError,
  isOfflineOrNetworkFirestoreError,
  OperationType,
} from './firestoreErrors';
import type {
  AnnouncementCategory,
  AnnouncementPriority,
  CoopAnnouncement,
  CoopDuesRecord,
  CoopSettings,
} from '../types/agronomy';
import {
  DEFAULT_COOP_DUE_DAY,
  DEFAULT_COOP_MONTHLY_AMOUNT_IDR,
  makeDuesDocId,
} from '../utils/coopDuesUtils';
import { getLocalIsoDate, isValidIsoDate } from '../utils/formHelpers';

const COOP_CACHE_KEY_PREFIX = 'bps_coop_feed_v1_';

export interface CachedCoopFeed {
  announcements: CoopAnnouncement[];
  settings: CoopSettings | null;
  cachedAt: string;
}

export function readCachedCoopFeed(uid?: string | null): CachedCoopFeed {
  if (typeof window === 'undefined' || !uid) {
    return { announcements: [], settings: null, cachedAt: '' };
  }
  try {
    const raw = window.localStorage.getItem(`${COOP_CACHE_KEY_PREFIX}${uid}`);
    if (!raw) return { announcements: [], settings: null, cachedAt: '' };
    const parsed = JSON.parse(raw) as Partial<CachedCoopFeed>;
    return {
      announcements: Array.isArray(parsed.announcements) ? parsed.announcements : [],
      settings: parsed.settings ?? null,
      cachedAt: typeof parsed.cachedAt === 'string' ? parsed.cachedAt : '',
    };
  } catch {
    return { announcements: [], settings: null, cachedAt: '' };
  }
}

export function writeCachedCoopFeed(
  uid: string,
  announcements: CoopAnnouncement[],
  settings: CoopSettings | null
): void {
  if (typeof window === 'undefined' || !uid) return;
  try {
    const payload: CachedCoopFeed = {
      announcements,
      settings,
      cachedAt: new Date().toISOString(),
    };
    window.localStorage.setItem(`${COOP_CACHE_KEY_PREFIX}${uid}`, JSON.stringify(payload));
  } catch {
    // ignore storage quota errors
  }
}

const MEMBER_DUES_CACHE_PREFIX = 'bps_member_dues_v1_';

export function readCachedMemberDues(uid?: string | null): CoopDuesRecord[] {
  if (typeof window === 'undefined' || !uid) return [];
  try {
    const raw = window.localStorage.getItem(`${MEMBER_DUES_CACHE_PREFIX}${uid}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CoopDuesRecord[]) : [];
  } catch {
    return [];
  }
}

export function writeCachedMemberDues(uid: string, records: CoopDuesRecord[]): void {
  if (typeof window === 'undefined' || !uid) return;
  try {
    window.localStorage.setItem(
      `${MEMBER_DUES_CACHE_PREFIX}${uid}`,
      JSON.stringify(records.slice(0, 120))
    );
  } catch {
    // ignore storage quota errors
  }
}

function mapCoopDuesDoc(id: string, data: DocumentData, fallbackYear?: number): CoopDuesRecord {
  return {
    id: String(data.id ?? id),
    uid: String(data.uid ?? ''),
    year: Number(data.year ?? fallbackYear ?? new Date().getFullYear()),
    month: Number(data.month ?? 1),
    status: data.status === 'paid' ? 'paid' : 'unpaid',
    amount_idr: Number(data.amount_idr ?? 0),
    paid_date: typeof data.paid_date === 'string' ? data.paid_date : null,
    notes: typeof data.notes === 'string' ? data.notes : null,
    recorded_by: String(data.recorded_by ?? ''),
  };
}

function throwCoopSyncError(
  err: unknown,
  operationType: OperationType,
  path: string | null
): never {
  if (isOfflineOrNetworkFirestoreError(err)) {
    throw new Error(
      'Perangkat sedang offline. Sambungkan internet untuk menyimpan/memuat data koperasi.'
    );
  }
  handleFirestoreError(err, operationType, path);
}

async function fetchPaginatedCoopDocs(
  collectionName: string,
  pageSize: number,
  constraints: QueryConstraint[] = []
): Promise<QueryDocumentSnapshot<DocumentData>[]> {
  const docs: QueryDocumentSnapshot<DocumentData>[] = [];
  let lastDoc: QueryDocumentSnapshot<DocumentData> | null = null;
  for (let page = 0; page < 25; page++) {
    const q: Query<DocumentData> = lastDoc
      ? query(collection(db, collectionName), ...constraints, startAfter(lastDoc), limit(pageSize))
      : query(collection(db, collectionName), ...constraints, limit(pageSize));
    const snap: QuerySnapshot<DocumentData> = await getDocs(q);
    docs.push(...snap.docs);
    if (snap.docs.length < pageSize) break;
    lastDoc = snap.docs[snap.docs.length - 1];
  }
  return docs;
}

export async function fetchCoopDuesByYear(year: number): Promise<CoopDuesRecord[]> {
  try {
    const docs = await fetchPaginatedCoopDocs('coop_dues', 300, [
      where('year', '==', year),
    ]);
    return docs.map((d) => mapCoopDuesDoc(d.id, d.data(), year));
  } catch (err) {
    throwCoopSyncError(err, OperationType.LIST, 'coop_dues');
  }
}

export async function fetchMemberCoopDues(uid: string): Promise<CoopDuesRecord[]> {
  const safeUid = sanitizeDocId(uid);
  try {
    const q = query(
      collection(db, 'coop_dues'),
      where('uid', '==', safeUid),
      limit(120)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapCoopDuesDoc(d.id, d.data()));
  } catch (err) {
    if (isOfflineOrNetworkFirestoreError(err)) {
      return [];
    }
    throwCoopSyncError(err, OperationType.LIST, 'coop_dues');
  }
}

export function subscribeMemberCoopDues(
  uid: string,
  onData: (records: CoopDuesRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const safeUid = sanitizeDocId(uid);
  const q = query(
    collection(db, 'coop_dues'),
    where('uid', '==', safeUid),
    limit(120)
  );
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => mapCoopDuesDoc(d.id, d.data())));
    },
    (err) => {
      if (isOfflineOrNetworkFirestoreError(err)) return;
      onError?.(err instanceof Error ? err : new Error(String(err)));
    }
  );
}

export function subscribeCoopDuesByYear(
  year: number,
  onData: (records: CoopDuesRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const q = query(
    collection(db, 'coop_dues'),
    where('year', '==', year),
    limit(500)
  );
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => mapCoopDuesDoc(d.id, d.data(), year)));
    },
    (err) => {
      if (isOfflineOrNetworkFirestoreError(err)) return;
      onError?.(err instanceof Error ? err : new Error(String(err)));
    }
  );
}

export function subscribeCoopSettings(
  onData: (settings: CoopSettings | null) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  return onSnapshot(
    doc(db, 'coop_settings', 'dues_config'),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      const data = snap.data();
      onData({
        id: 'dues_config',
        default_monthly_amount_idr: Number(
          data.default_monthly_amount_idr ?? DEFAULT_COOP_MONTHLY_AMOUNT_IDR
        ),
        due_day_of_month: Number(data.due_day_of_month ?? DEFAULT_COOP_DUE_DAY),
        coop_name: typeof data.coop_name === 'string' ? data.coop_name : null,
        updated_by: String(data.updated_by ?? ''),
      });
    },
    (err) => {
      if (isOfflineOrNetworkFirestoreError(err)) return;
      onError?.(err instanceof Error ? err : new Error(String(err)));
    }
  );
}

export async function upsertCoopDuesRecord(record: CoopDuesRecord): Promise<void> {
  const safeYear = Math.min(2100, Math.max(2020, Math.round(record.year)));
  const safeMonth = Math.min(12, Math.max(1, Math.round(record.month)));
  const safeUid = sanitizeDocId(record.uid);
  const docId = sanitizeDocId(makeDuesDocId(safeYear, safeMonth, safeUid));
  const ref = doc(db, 'coop_dues', docId);
  const path = `coop_dues/${docId}`;

  const cleanPayload = {
    id: docId,
    uid: safeUid,
    year: safeYear,
    month: safeMonth,
    status: record.status === 'paid' ? 'paid' : 'unpaid',
    amount_idr: Math.min(100000000, Math.max(0, Math.round(Number(record.amount_idr) || 0))),
    paid_date:
      record.status === 'paid' && record.paid_date && isValidIsoDate(record.paid_date)
        ? record.paid_date
        : null,
    notes: record.notes?.trim().slice(0, 240) || null,
    recorded_by: sanitizeDocId(record.recorded_by),
  };

  try {
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        ...cleanPayload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        status: cleanPayload.status,
        amount_idr: cleanPayload.amount_idr,
        paid_date: cleanPayload.paid_date,
        notes: cleanPayload.notes,
        recorded_by: cleanPayload.recorded_by,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    throwCoopSyncError(err, OperationType.WRITE, path);
  }
}

export async function fetchCoopSettings(): Promise<CoopSettings | null> {
  try {
    const snap = await getDoc(doc(db, 'coop_settings', 'dues_config'));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      id: 'dues_config',
      default_monthly_amount_idr: Number(
        data.default_monthly_amount_idr ?? DEFAULT_COOP_MONTHLY_AMOUNT_IDR
      ),
      due_day_of_month: Number(data.due_day_of_month ?? DEFAULT_COOP_DUE_DAY),
      coop_name: typeof data.coop_name === 'string' ? data.coop_name : null,
      updated_by: String(data.updated_by ?? ''),
    };
  } catch (err) {
    if (isOfflineOrNetworkFirestoreError(err)) {
      return null;
    }
    throwCoopSyncError(err, OperationType.GET, 'coop_settings/dues_config');
  }
}

export async function saveCoopSettings(settings: CoopSettings): Promise<void> {
  const ref = doc(db, 'coop_settings', 'dues_config');
  const payload = {
    id: 'dues_config' as const,
    default_monthly_amount_idr: Math.min(
      100000000,
      Math.max(0, Math.round(Number(settings.default_monthly_amount_idr) || 0))
    ),
    due_day_of_month: Math.min(
      28,
      Math.max(1, Math.round(Number(settings.due_day_of_month) || DEFAULT_COOP_DUE_DAY))
    ),
    coop_name: settings.coop_name?.trim().slice(0, 120) || null,
    updated_by: sanitizeDocId(settings.updated_by),
  };

  try {
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        default_monthly_amount_idr: payload.default_monthly_amount_idr,
        due_day_of_month: payload.due_day_of_month,
        coop_name: payload.coop_name,
        updated_by: payload.updated_by,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    throwCoopSyncError(err, OperationType.WRITE, 'coop_settings/dues_config');
  }
}

function mapAnnouncementDoc(id: string, data: Record<string, unknown>): CoopAnnouncement {
  const cat = String(data.category ?? 'umum') as AnnouncementCategory;
  const prio = String(data.priority ?? 'normal') as AnnouncementPriority;
  const updatedTs = data.updatedAt as { toDate?: () => Date } | undefined;
  let updatedAtIso: string | undefined;
  if (updatedTs && typeof updatedTs.toDate === 'function') {
    try {
      updatedAtIso = updatedTs.toDate().toISOString();
    } catch {
      updatedAtIso = undefined;
    }
  }
  return {
    id: String(data.id ?? id),
    title: String(data.title ?? ''),
    category: ['pupuk_subsidi', 'penyuluhan', 'iuran_kas', 'umum'].includes(cat) ? cat : 'umum',
    priority: prio === 'penting' ? 'penting' : 'normal',
    event_date: typeof data.event_date === 'string' ? data.event_date : null,
    location: typeof data.location === 'string' ? data.location : null,
    target_group: typeof data.target_group === 'string' ? data.target_group : 'ALL',
    body: String(data.body ?? ''),
    is_active: Boolean(data.is_active),
    author_uid: String(data.author_uid ?? ''),
    author_name: String(data.author_name ?? 'Admin Kelompok'),
    created_at: typeof data.created_at === 'string' ? data.created_at : getLocalIsoDate(),
    updated_at_iso: updatedAtIso,
  };
}

export async function fetchCoopAnnouncements(options: {
  adminAll: boolean;
}): Promise<CoopAnnouncement[]> {
  try {
    const docs = options.adminAll
      ? await fetchPaginatedCoopDocs('coop_announcements', 100)
      : await fetchPaginatedCoopDocs('coop_announcements', 50, [
          where('is_active', '==', true),
        ]);
    return docs.map((d) => mapAnnouncementDoc(d.id, d.data() as Record<string, unknown>));
  } catch (err) {
    if (isOfflineOrNetworkFirestoreError(err) && !options.adminAll) {
      return [];
    }
    throwCoopSyncError(err, OperationType.LIST, 'coop_announcements');
  }
}

export async function saveCoopAnnouncement(item: CoopAnnouncement): Promise<void> {
  const safeId = sanitizeDocId(item.id);
  const ref = doc(db, 'coop_announcements', safeId);
  const path = `coop_announcements/${safeId}`;

  const cleanPayload = {
    id: safeId,
    title: item.title.trim().slice(0, 160) || 'Pengumuman Kelompok',
    category: item.category,
    priority: item.priority === 'penting' ? 'penting' : 'normal',
    event_date: item.event_date && isValidIsoDate(item.event_date) ? item.event_date : null,
    location: item.location?.trim().slice(0, 160) || null,
    target_group: item.target_group?.trim().slice(0, 64) || 'ALL',
    body: item.body.trim().slice(0, 1200) || '-',
    is_active: Boolean(item.is_active),
    author_uid: sanitizeDocId(item.author_uid),
    author_name: item.author_name.trim().slice(0, 120) || 'Owner / Ketua Kelompok',
    created_at: isValidIsoDate(item.created_at) ? item.created_at : getLocalIsoDate(),
  };

  try {
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        ...cleanPayload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        title: cleanPayload.title,
        category: cleanPayload.category,
        priority: cleanPayload.priority,
        event_date: cleanPayload.event_date,
        location: cleanPayload.location,
        target_group: cleanPayload.target_group,
        body: cleanPayload.body,
        is_active: cleanPayload.is_active,
        author_name: cleanPayload.author_name,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    throwCoopSyncError(err, OperationType.WRITE, path);
  }
}

export function subscribeCoopAnnouncements(
  adminAll: boolean,
  onData: (items: CoopAnnouncement[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const q = adminAll
    ? query(collection(db, 'coop_announcements'), limit(100))
    : query(
        collection(db, 'coop_announcements'),
        where('is_active', '==', true),
        limit(50)
      );
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => mapAnnouncementDoc(d.id, d.data() as Record<string, unknown>)));
    },
    (err) => {
      if (isOfflineOrNetworkFirestoreError(err)) return;
      onError?.(err instanceof Error ? err : new Error(String(err)));
    }
  );
}

export async function deleteCoopAnnouncementFromFirestore(id: string): Promise<void> {
  const safeId = sanitizeDocId(id);
  try {
    await deleteDoc(doc(db, 'coop_announcements', safeId));
  } catch (err) {
    throwCoopSyncError(err, OperationType.DELETE, `coop_announcements/${safeId}`);
  }
}
