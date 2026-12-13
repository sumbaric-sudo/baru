import {
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { db } from './firebaseApp';
import {
  handleFirestoreError,
  isOfflineOrNetworkFirestoreError,
  OperationType,
} from './firestoreErrors';
import {
  buildFirestoreFieldPhotoPayload,
  sanitizeDocId,
} from './blueprintValidation';
import {
  getCompressedPhoto,
  saveCompressedPhoto,
  type StoredFieldPhoto,
} from '../utils/photoStorage';

const SAFE_DATA_URL_PREFIX = /^data:image\/(jpeg|jpg|png|webp);base64,/i;

function throwPhotoSyncError(
  err: unknown,
  operationType: OperationType,
  path: string
): never {
  if (isOfflineOrNetworkFirestoreError(err)) {
    throw err instanceof Error ? err : new Error(String(err));
  }
  handleFirestoreError(err, operationType, path);
}

/**
 * Uploads a compressed field photo into /blocks/{blockId}/photos/{photoId}.
 * Photos are immutable once created, so skipIfExists avoids redundant writes during outbox retries.
 */
export async function saveFieldPhotoToFirestore(
  photo: StoredFieldPhoto,
  blockId: string,
  ownerUid: string,
  options: { skipIfExists?: boolean } = {}
): Promise<boolean> {
  const bid = sanitizeDocId(blockId);
  const pid = sanitizeDocId(photo.id);
  const path = `blocks/${bid}/photos/${pid}`;
  const photoRef = doc(db, 'blocks', bid, 'photos', pid);

  let payload: Record<string, unknown>;
  try {
    payload = buildFirestoreFieldPhotoPayload(photo, bid, ownerUid);
  } catch {
    // Rejecting oversized/malformed photo payload locally so parent diagnostic isn't blocked forever
    return false;
  }

  try {
    if (options.skipIfExists) {
      const existing = await getDoc(photoRef);
      if (existing.exists()) return true;
    }
    await setDoc(photoRef, {
      ...payload,
      createdAt: serverTimestamp(),
    });
    return true;
  } catch (err) {
    throwPhotoSyncError(err, OperationType.WRITE, path);
  }
}

/**
 * Fetches a single compressed field photo from Firestore and caches it locally in IndexedDB.
 * Returns null if the photo does not exist remotely or cannot be decoded.
 */
export async function fetchFieldPhotoFromFirestore(
  blockId: string,
  photoId: string
): Promise<StoredFieldPhoto | null> {
  const bid = sanitizeDocId(blockId);
  const pid = sanitizeDocId(photoId);
  const localCached = await getCompressedPhoto(pid);
  if (localCached) return localCached;

  try {
    const snap = await getDoc(doc(db, 'blocks', bid, 'photos', pid));
    if (!snap.exists()) return null;
    const data = snap.data();
    const dataUrl = typeof data.data_url === 'string' ? data.data_url : '';
    if (!SAFE_DATA_URL_PREFIX.test(dataUrl)) return null;

    const restored: StoredFieldPhoto = {
      id: String(data.id ?? pid),
      dataUrl,
      mimeType: typeof data.mime_type === 'string' ? data.mime_type : 'image/jpeg',
      sizeBytes: Number(data.size_bytes ?? 0),
      originalName: typeof data.original_name === 'string' ? data.original_name : 'foto-lapangan.jpg',
      createdAt:
        typeof data.created_at === 'string' && data.created_at.length >= 10
          ? `${data.created_at}T00:00:00.000Z`
          : new Date().toISOString(),
    };

    await saveCompressedPhoto(restored).catch(() => {
      // Cache failure shouldn't prevent viewing the fetched photo
    });
    return restored;
  } catch (err) {
    if (isOfflineOrNetworkFirestoreError(err)) {
      return null;
    }
    // Missing/denied photo shouldn't crash the diagnostic list
    return null;
  }
}

export async function deleteFieldPhotoFromFirestore(
  blockId: string,
  photoId: string
): Promise<void> {
  const bid = sanitizeDocId(blockId);
  const pid = sanitizeDocId(photoId);
  const path = `blocks/${bid}/photos/${pid}`;
  try {
    await deleteDoc(doc(db, 'blocks', bid, 'photos', pid));
  } catch (err) {
    throwPhotoSyncError(err, OperationType.DELETE, path);
  }
}
