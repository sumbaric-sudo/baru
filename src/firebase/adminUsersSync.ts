import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  startAfter,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
  type Query,
  type QueryDocumentSnapshot,
  type QuerySnapshot,
} from 'firebase/firestore';
import { db } from './firebaseApp';
import { sanitizeDocId } from './blueprintValidation';
import { deleteBlockFromFirestore } from './firestoreSync';
import {
  handleFirestoreError,
  isOfflineOrNetworkFirestoreError,
  OperationType,
} from './firestoreErrors';
import {
  mergeUsersWithBlockIdentities,
  resolveEffectiveApprovalStatus,
  sanitizeRejectionReason,
  type BlockIdentityFallback,
  type ManagedUserRecord,
} from '../utils/approvalUtils';

function toIsoString(ts: unknown): string | undefined {
  if (
    ts &&
    typeof ts === 'object' &&
    'toDate' in ts &&
    typeof (ts as { toDate?: unknown }).toDate === 'function'
  ) {
    try {
      return (ts as { toDate: () => Date }).toDate().toISOString();
    } catch {
      return undefined;
    }
  }
  if (typeof ts === 'string' && ts.length > 0) return ts;
  return undefined;
}

async function fetchUserEmailSafely(uid: string): Promise<string | null> {
  try {
    const pSnap = await getDoc(doc(db, 'users', sanitizeDocId(uid), 'private', 'info'));
    if (!pSnap.exists()) return null;
    const email = pSnap.data()?.email;
    return typeof email === 'string' && email.length > 0 ? email : null;
  } catch {
    return null;
  }
}

async function fetchBlockIdentitiesSafely(fetchAll = false): Promise<BlockIdentityFallback[]> {
  try {
    const docs: QueryDocumentSnapshot<DocumentData>[] = [];
    let lastDoc: QueryDocumentSnapshot<DocumentData> | null = null;
    const pageSize = 200;
    for (let page = 0; page < (fetchAll ? 50 : 1); page++) {
      const q: Query<DocumentData> = lastDoc
        ? query(collection(db, 'blocks'), startAfter(lastDoc), limit(pageSize))
        : query(collection(db, 'blocks'), limit(pageSize));
      const snap: QuerySnapshot<DocumentData> = await getDocs(q);
      docs.push(...snap.docs);
      if (snap.docs.length < pageSize) break;
      lastDoc = snap.docs[snap.docs.length - 1];
    }
    return docs
      .map((d) => {
        const data = d.data();
        const ownerUid = typeof data.ownerUid === 'string' ? data.ownerUid : '';
        if (!ownerUid) return null;
        return {
          ownerUid,
          farmerName: typeof data.farmer_name === 'string' ? data.farmer_name : undefined,
          villageName: typeof data.village_name === 'string' ? data.village_name : undefined,
          farmerGroup:
            typeof data.farmer_group_code === 'string' ? data.farmer_group_code : undefined,
          blockName: typeof data.block_name === 'string' ? data.block_name : undefined,
          updatedAtIso: toIsoString(data.updatedAt) ?? toIsoString(data.createdAt),
        } as BlockIdentityFallback;
      })
      .filter((item): item is BlockIdentityFallback => item !== null);
  } catch {
    return [];
  }
}

async function fetchUsersDocs(fetchAll: boolean): Promise<QueryDocumentSnapshot<DocumentData>[]> {
  const docs: QueryDocumentSnapshot<DocumentData>[] = [];
  let lastDoc: QueryDocumentSnapshot<DocumentData> | null = null;
  const pageSize = fetchAll ? 200 : 150;
  for (let page = 0; page < (fetchAll ? 50 : 1); page++) {
    const q: Query<DocumentData> = lastDoc
      ? query(collection(db, 'users'), startAfter(lastDoc), limit(pageSize))
      : query(collection(db, 'users'), limit(pageSize));
    const snap: QuerySnapshot<DocumentData> = await getDocs(q);
    docs.push(...snap.docs);
    if (snap.docs.length < pageSize) break;
    lastDoc = snap.docs[snap.docs.length - 1];
  }
  return docs;
}

async function fetchAdminRegistryMapSafely(): Promise<Map<string, string>> {
  const adminEmailByUid = new Map<string, string>();
  try {
    const snap = await getDocs(query(collection(db, 'admins'), limit(100)));
    for (const d of snap.docs) {
      const data = d.data();
      const email = typeof data.email === 'string' ? data.email : '';
      adminEmailByUid.set(d.id, email);
    }
  } catch {
    // Keep empty map if unreadable; /users role still provides display fallback
  }
  return adminEmailByUid;
}

const MAX_LEGACY_EMAIL_BACKFILL_PER_LOAD = 20;

export async function fetchAllUsersForAdmin(
  options: { fetchAll?: boolean; includeBlockIdentities?: boolean } = {}
): Promise<ManagedUserRecord[]> {
  const fetchAll = Boolean(options.fetchAll);
  const includeBlockIdentities = Boolean(options.includeBlockIdentities);
  try {
    const [docs, adminMap, blockIdentities] = await Promise.all([
      fetchUsersDocs(fetchAll),
      fetchAdminRegistryMapSafely(),
      includeBlockIdentities ? fetchBlockIdentitiesSafely(fetchAll) : Promise.resolve([]),
    ]);

    // Only fetch legacy /private/info for docs missing email on /users/{uid} (eliminates N+1 reads)
    const legacyEmailMissingDocs = docs
      .filter((d) => {
        const data = d.data();
        const hasInlineEmail = typeof data.email === 'string' && data.email.trim().length > 0;
        return !hasInlineEmail && !adminMap.get(d.id);
      })
      .slice(0, MAX_LEGACY_EMAIL_BACKFILL_PER_LOAD);

    const legacyEmailMap = new Map<string, string | null>();
    if (legacyEmailMissingDocs.length > 0) {
      const chunkSize = 10;
      for (let i = 0; i < legacyEmailMissingDocs.length; i += chunkSize) {
        const slice = legacyEmailMissingDocs.slice(i, i + chunkSize);
        const results = await Promise.all(
          slice.map(async (d) => ({
            uid: d.id,
            email: await fetchUserEmailSafely(d.id),
          }))
        );
        for (const r of results) {
          legacyEmailMap.set(r.uid, r.email);
        }
      }
    }

    const records: ManagedUserRecord[] = docs.map((d) => {
      const data = d.data();
      const uid = String(data.uid ?? d.id);
      const inlineEmail =
        typeof data.email === 'string' && data.email.trim().length > 0
          ? data.email.trim()
          : null;
      const adminEmail = adminMap.get(d.id) || null;
      const email = inlineEmail ?? adminEmail ?? legacyEmailMap.get(d.id) ?? null;
      const isAdminMember = adminMap.has(d.id);
      const rawStatus = data.approvalStatus;
      const isLegacyMissingStatus = typeof rawStatus !== 'string' && !isAdminMember;
      const approvalStatus = resolveEffectiveApprovalStatus(rawStatus, isAdminMember);

      return {
        uid,
        displayName: String(data.displayName ?? 'Pengguna Google'),
        email,
        role: isAdminMember || data.role === 'researcher' ? 'researcher' : 'farmer',
        approvalStatus,
        fullName: typeof data.fullName === 'string' ? data.fullName : undefined,
        villageName: typeof data.villageName === 'string' ? data.villageName : undefined,
        farmerGroup: typeof data.farmerGroup === 'string' ? data.farmerGroup : undefined,
        createdAtIso: toIsoString(data.createdAt),
        updatedAtIso: toIsoString(data.updatedAt),
        approvedBy: typeof data.approvedBy === 'string' ? data.approvedBy : null,
        approvedAtIso: toIsoString(data.approvedAt) ?? null,
        rejectionReason:
          typeof data.rejectionReason === 'string' ? data.rejectionReason : null,
        isLegacyMissingStatus,
        isAdmin: isAdminMember,
      };
    });

    const merged =
      blockIdentities.length > 0 ? mergeUsersWithBlockIdentities(records, blockIdentities) : records;

    // Best-effort one-time backfill of inline email & identity fields onto /users/{uid}
    const existingByUid = new Map(records.map((r) => [r.uid, r]));
    const backfillUpdates = merged
      .filter((m) => {
        const raw = existingByUid.get(m.uid);
        if (!raw) return false;
        const rawData = docs.find((d) => d.id === m.uid)?.data();
        const missingInlineEmail =
          (!rawData || typeof rawData.email !== 'string' || !rawData.email.trim()) &&
          Boolean(m.email);
        const missingName = !raw.fullName && Boolean(m.fullName);
        const missingVillage = !raw.villageName && Boolean(m.villageName);
        const missingGroup = !raw.farmerGroup && Boolean(m.farmerGroup);
        return missingInlineEmail || missingName || missingVillage || missingGroup;
      })
      .slice(0, MAX_LEGACY_EMAIL_BACKFILL_PER_LOAD);

    if (backfillUpdates.length > 0) {
      void Promise.allSettled(
        backfillUpdates.map((u) => {
          const rawData = docs.find((d) => d.id === u.uid)?.data();
          const hasInlineEmail =
            typeof rawData?.email === 'string' && rawData.email.trim().length > 0;
          return updateDoc(doc(db, 'users', sanitizeDocId(u.uid)), {
            ...(!hasInlineEmail && u.email ? { email: u.email.slice(0, 200) } : {}),
            ...(u.fullName ? { fullName: u.fullName } : {}),
            ...(u.villageName ? { villageName: u.villageName } : {}),
            ...(u.farmerGroup ? { farmerGroup: u.farmerGroup } : {}),
            updatedAt: serverTimestamp(),
          });
        })
      );
    }

    return merged;
  } catch (err) {
    if (isOfflineOrNetworkFirestoreError(err)) {
      throw new Error(
        'Perangkat sedang offline. Sambungkan internet untuk memuat daftar persetujuan pengguna.'
      );
    }
    handleFirestoreError(err, OperationType.LIST, 'users');
  }
}

export async function approveUserByAdmin(
  targetUid: string,
  adminUid: string,
  fallbackIdentity?: {
    displayName?: string;
    fullName?: string;
    villageName?: string;
    farmerGroup?: string;
  }
): Promise<void> {
  const safeTarget = sanitizeDocId(targetUid);
  const safeAdmin = sanitizeDocId(adminUid);
  const userRef = doc(db, 'users', safeTarget);
  try {
    const existingSnap = await getDoc(userRef);
    if (!existingSnap.exists()) {
      await setDoc(userRef, {
        uid: safeTarget,
        displayName:
          (fallbackIdentity?.displayName || fallbackIdentity?.fullName || 'Petani Sawit')
            .trim()
            .slice(0, 120) || 'Petani Sawit',
        role: 'farmer',
        approvalStatus: 'approved',
        ...(fallbackIdentity?.fullName ? { fullName: fallbackIdentity.fullName.slice(0, 120) } : {}),
        ...(fallbackIdentity?.villageName
          ? { villageName: fallbackIdentity.villageName.slice(0, 120) }
          : {}),
        ...(fallbackIdentity?.farmerGroup
          ? { farmerGroup: fallbackIdentity.farmerGroup.slice(0, 100) }
          : {}),
        approvedBy: safeAdmin,
        approvedAt: serverTimestamp(),
        rejectionReason: null,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return;
    }

    const existingData = existingSnap.data();
    await updateDoc(userRef, {
      approvalStatus: 'approved',
      approvedBy: safeAdmin,
      approvedAt: serverTimestamp(),
      rejectionReason: null,
      ...(!existingData?.fullName && fallbackIdentity?.fullName
        ? { fullName: fallbackIdentity.fullName.slice(0, 120) }
        : {}),
      ...(!existingData?.villageName && fallbackIdentity?.villageName
        ? { villageName: fallbackIdentity.villageName.slice(0, 120) }
        : {}),
      ...(!existingData?.farmerGroup && fallbackIdentity?.farmerGroup
        ? { farmerGroup: fallbackIdentity.farmerGroup.slice(0, 100) }
        : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    if (isOfflineOrNetworkFirestoreError(err)) {
      throw new Error(
        'Koneksi offline. Pastikan perangkat terhubung ke internet untuk menyetujui pengguna.'
      );
    }
    handleFirestoreError(err, OperationType.UPDATE, `users/${safeTarget}`);
  }
}

export async function rejectUserByAdmin(
  targetUid: string,
  adminUid: string,
  reason?: string | null,
  fallbackIdentity?: {
    displayName?: string;
    fullName?: string;
    villageName?: string;
    farmerGroup?: string;
  }
): Promise<void> {
  const safeTarget = sanitizeDocId(targetUid);
  const safeAdmin = sanitizeDocId(adminUid);
  const userRef = doc(db, 'users', safeTarget);
  try {
    const existingSnap = await getDoc(userRef);
    if (!existingSnap.exists()) {
      await setDoc(userRef, {
        uid: safeTarget,
        displayName:
          (fallbackIdentity?.displayName || fallbackIdentity?.fullName || 'Pengguna Lama')
            .trim()
            .slice(0, 120) || 'Pengguna Lama',
        role: 'farmer',
        approvalStatus: 'rejected',
        ...(fallbackIdentity?.fullName ? { fullName: fallbackIdentity.fullName.slice(0, 120) } : {}),
        ...(fallbackIdentity?.villageName
          ? { villageName: fallbackIdentity.villageName.slice(0, 120) }
          : {}),
        ...(fallbackIdentity?.farmerGroup
          ? { farmerGroup: fallbackIdentity.farmerGroup.slice(0, 100) }
          : {}),
        approvedBy: safeAdmin,
        approvedAt: null,
        rejectionReason: sanitizeRejectionReason(reason),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return;
    }

    await updateDoc(userRef, {
      approvalStatus: 'rejected',
      approvedBy: safeAdmin,
      approvedAt: null,
      rejectionReason: sanitizeRejectionReason(reason),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    if (isOfflineOrNetworkFirestoreError(err)) {
      throw new Error(
        'Koneksi offline. Pastikan perangkat terhubung ke internet untuk menolak pengguna.'
      );
    }
    handleFirestoreError(err, OperationType.UPDATE, `users/${safeTarget}`);
  }
}

export async function suspendUserByAdmin(
  targetUid: string,
  adminUid: string,
  reason?: string | null,
  fallbackIdentity?: {
    displayName?: string;
    fullName?: string;
    villageName?: string;
    farmerGroup?: string;
  }
): Promise<void> {
  const safeTarget = sanitizeDocId(targetUid);
  const safeAdmin = sanitizeDocId(adminUid);
  const userRef = doc(db, 'users', safeTarget);
  const freezeReason =
    sanitizeRejectionReason(reason) ??
    'Akses dibekukan sementara menunggu pelunasan iuran kas bulanan koperasi/kelompok tani.';
  try {
    const existingSnap = await getDoc(userRef);
    if (!existingSnap.exists()) {
      await setDoc(userRef, {
        uid: safeTarget,
        displayName:
          (fallbackIdentity?.displayName || fallbackIdentity?.fullName || 'Anggota Keltan')
            .trim()
            .slice(0, 120) || 'Anggota Keltan',
        role: 'farmer',
        approvalStatus: 'suspended',
        ...(fallbackIdentity?.fullName ? { fullName: fallbackIdentity.fullName.slice(0, 120) } : {}),
        ...(fallbackIdentity?.villageName
          ? { villageName: fallbackIdentity.villageName.slice(0, 120) }
          : {}),
        ...(fallbackIdentity?.farmerGroup
          ? { farmerGroup: fallbackIdentity.farmerGroup.slice(0, 100) }
          : {}),
        approvedBy: safeAdmin,
        approvedAt: null,
        rejectionReason: freezeReason,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return;
    }

    await updateDoc(userRef, {
      approvalStatus: 'suspended',
      approvedBy: safeAdmin,
      approvedAt: null,
      rejectionReason: freezeReason,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    if (isOfflineOrNetworkFirestoreError(err)) {
      throw new Error(
        'Koneksi offline. Pastikan perangkat terhubung ke internet untuk membekukan sementara akses anggota.'
      );
    }
    handleFirestoreError(err, OperationType.UPDATE, `users/${safeTarget}`);
  }
}

export async function revokeUserApprovalByAdmin(targetUid: string): Promise<void> {
  const safeTarget = sanitizeDocId(targetUid);
  try {
    await updateDoc(doc(db, 'users', safeTarget), {
      approvalStatus: 'pending',
      approvedBy: null,
      approvedAt: null,
      rejectionReason: null,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    if (isOfflineOrNetworkFirestoreError(err)) {
      throw new Error(
        'Koneksi offline. Pastikan perangkat terhubung ke internet untuk mencabut akses pengguna.'
      );
    }
    handleFirestoreError(err, OperationType.UPDATE, `users/${safeTarget}`);
  }
}

export async function grantAdminRoleByAdmin(
  targetUid: string,
  targetEmail: string,
  actorUid: string
): Promise<void> {
  const safeTarget = sanitizeDocId(targetUid);
  const safeActor = sanitizeDocId(actorUid);
  const cleanEmail = targetEmail.trim().slice(0, 200);
  if (cleanEmail.length < 3) {
    throw new Error('Email akun pengguna wajib tersedia untuk mengangkat Admin.');
  }
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'admins', safeTarget), {
      uid: safeTarget,
      email: cleanEmail,
      grantedBy: safeActor,
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'users', safeTarget), {
      role: 'researcher',
      approvalStatus: 'approved',
      approvedBy: safeActor,
      approvedAt: serverTimestamp(),
      rejectionReason: null,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    if (isOfflineOrNetworkFirestoreError(err)) {
      throw new Error(
        'Koneksi offline. Pastikan perangkat terhubung ke internet untuk menambah Admin.'
      );
    }
    handleFirestoreError(err, OperationType.WRITE, `admins/${safeTarget}`);
  }
}

export async function revokeAdminRoleByAdmin(
  targetUid: string,
  actorUid: string
): Promise<void> {
  const safeTarget = sanitizeDocId(targetUid);
  if (safeTarget === sanitizeDocId(actorUid)) {
    throw new Error('Anda tidak dapat mencabut hak Admin dari akun Anda sendiri.');
  }
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'admins', safeTarget));
    batch.update(doc(db, 'users', safeTarget), {
      role: 'farmer',
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    if (isOfflineOrNetworkFirestoreError(err)) {
      throw new Error(
        'Koneksi offline. Pastikan perangkat terhubung ke internet untuk mencabut hak Admin.'
      );
    }
    handleFirestoreError(err, OperationType.DELETE, `admins/${safeTarget}`);
  }
}

export interface PermanentDeleteUserResult {
  deletedBlocksCount: number;
  deletedDuesCount: number;
}

export async function deleteUserAccountPermanentlyByAdmin(
  targetUid: string,
  actorUid: string
): Promise<PermanentDeleteUserResult> {
  const safeTarget = sanitizeDocId(targetUid);
  const safeActor = sanitizeDocId(actorUid);

  if (!safeTarget || !safeActor) {
    throw new Error('Identitas akun tidak valid untuk penghapusan permanen.');
  }
  if (safeTarget === safeActor) {
    throw new Error('Anda tidak dapat menghapus permanen akun Anda sendiri.');
  }

  let deletedBlocksCount = 0;
  let deletedDuesCount = 0;

  try {
    const targetAdminSnap = await getDoc(doc(db, 'admins', safeTarget));
    if (targetAdminSnap.exists()) {
      throw new Error(
        'Akun ini masih berstatus Admin. Cabut hak Admin terlebih dahulu sebelum menghapus permanen.'
      );
    }

    // 1. Cascade delete all blocks (and their 5 subcollections) owned by the target user
    for (let page = 0; page < 50; page++) {
      const blocksSnap = await getDocs(
        query(
          collection(db, 'blocks'),
          where('ownerUid', '==', safeTarget),
          limit(100)
        )
      );
      if (blocksSnap.empty) break;
      for (const blkDoc of blocksSnap.docs) {
        await deleteBlockFromFirestore(blkDoc.id);
        deletedBlocksCount += 1;
      }
      if (blocksSnap.docs.length < 100) break;
    }

    // 2. Delete all cooperative dues ledger documents belonging to the target user
    for (let page = 0; page < 50; page++) {
      const duesSnap = await getDocs(
        query(
          collection(db, 'coop_dues'),
          where('uid', '==', safeTarget),
          limit(200)
        )
      );
      if (duesSnap.empty) break;
      const batch = writeBatch(db);
      for (const duesDoc of duesSnap.docs) {
        batch.delete(duesDoc.ref);
      }
      await batch.commit();
      deletedDuesCount += duesSnap.docs.length;
      if (duesSnap.docs.length < 200) break;
    }

    // 3. Delete per-user preference & private PII documents
    await deleteDoc(doc(db, 'users', safeTarget, 'preferences', 'kiosk_prices'));
    await deleteDoc(doc(db, 'users', safeTarget, 'private', 'info'));

    // 4. Delete the root user profile LAST so partial failures remain visible and retryable
    await deleteDoc(doc(db, 'users', safeTarget));

    return { deletedBlocksCount, deletedDuesCount };
  } catch (err) {
    if (isOfflineOrNetworkFirestoreError(err)) {
      throw new Error(
        'Koneksi offline. Pastikan perangkat terhubung ke internet untuk menghapus permanen akun pengguna.'
      );
    }
    if (
      err instanceof Error &&
      (err.message.includes('masih berstatus Admin') ||
        err.message.includes('akun Anda sendiri'))
    ) {
      throw err;
    }
    handleFirestoreError(err, OperationType.DELETE, `users/${safeTarget}`);
  }
}
