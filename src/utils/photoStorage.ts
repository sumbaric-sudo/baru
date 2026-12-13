export interface StoredFieldPhoto {
  id: string;
  dataUrl: string;
  mimeType: string;
  sizeBytes: number;
  originalName: string;
  createdAt: string;
  ownerUid?: string;
  blockId?: string;
}

export interface StoredFieldPhotoMeta {
  id: string;
  ownerUid?: string;
  blockId?: string;
}

const DB_NAME = 'bps_field_photos_db';
const DB_VERSION = 1;
const STORE_NAME = 'photos';
const SAFE_DATA_URL_PREFIX = /^data:image\/(jpeg|jpg|png|webp);base64,/i;

// Fallback store for environments without IndexedDB (e.g., unit tests or restricted storage)
const memoryFallbackStore = new Map<string, StoredFieldPhoto>();

function isIndexedDbPresent(): boolean {
  return typeof window !== 'undefined' && typeof window.indexedDB !== 'undefined';
}

function openPhotoDatabase(): Promise<IDBDatabase | null> {
  if (!isIndexedDbPresent()) {
    return Promise.resolve(null);
  }
  return new Promise((resolve, reject) => {
    try {
      const request = window.indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => {
        const reason = request.error?.message || 'akses penyimpanan foto diblokir atau rusak';
        reject(new Error(`Gagal membuka penyimpanan foto perangkat (IndexedDB): ${reason}.`));
      };
      request.onblocked = () => {
        reject(new Error('Penyimpanan foto perangkat sedang diblokir oleh tab lain. Tutup tab lain lalu coba lagi.'));
      };
    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err);
      reject(new Error(`Gagal mengakses penyimpanan foto perangkat (IndexedDB): ${reason}.`));
    }
  });
}

export function estimateDataUrlSizeBytes(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx < 0) return dataUrl.length;
  const base64Len = dataUrl.length - (commaIdx + 1);
  return Math.round((base64Len * 3) / 4);
}

export async function compressFieldPhotoFile(
  file: File,
  options?: { maxDimension?: number; quality?: number; maxTargetBytes?: number }
): Promise<{ dataUrl: string; mimeType: string; sizeBytes: number }> {
  const maxDimension = options?.maxDimension ?? 900;
  const initialQuality = options?.quality ?? 0.72;
  const maxTargetBytes = options?.maxTargetBytes ?? 140_000;

  if (file.size === 0) {
    throw new Error('Berkas foto kosong. Pilih foto lapangan yang valid.');
  }
  if (file.size > 25 * 1024 * 1024) {
    throw new Error('Ukuran foto terlalu besar (maksimal 25 MB).');
  }
  if (file.type && !file.type.startsWith('image/')) {
    throw new Error('Format berkas bukan gambar. Pilih foto JPG, PNG, atau WebP.');
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('Gagal membaca berkas foto.'));
    reader.readAsDataURL(file);
  });

  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    if (!SAFE_DATA_URL_PREFIX.test(rawDataUrl)) {
      throw new Error('Format foto tidak didukung. Gunakan JPG, PNG, atau WebP.');
    }
    return {
      dataUrl: rawDataUrl,
      mimeType: file.type || 'image/jpeg',
      sizeBytes: estimateDataUrlSizeBytes(rawDataUrl),
    };
  }

  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      try {
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        const scale = w > maxDimension || h > maxDimension ? Math.min(maxDimension / w, maxDimension / h) : 1;
        const targetW = Math.max(1, Math.round(w * scale));
        const targetH = Math.max(1, Math.round(h * scale));

        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          if (SAFE_DATA_URL_PREFIX.test(rawDataUrl)) {
            resolve({
              dataUrl: rawDataUrl,
              mimeType: file.type || 'image/jpeg',
              sizeBytes: estimateDataUrlSizeBytes(rawDataUrl),
            });
          } else {
            reject(new Error('Perangkat gagal memproses foto. Gunakan JPG, PNG, atau WebP.'));
          }
          return;
        }
        ctx.drawImage(img, 0, 0, targetW, targetH);

        let quality = initialQuality;
        let outUrl = canvas.toDataURL('image/jpeg', quality);
        let outBytes = estimateDataUrlSizeBytes(outUrl);

        while (outBytes > maxTargetBytes && quality > 0.45) {
          quality = Math.max(0.45, quality - 0.12);
          outUrl = canvas.toDataURL('image/jpeg', quality);
          outBytes = estimateDataUrlSizeBytes(outUrl);
        }

        if (!SAFE_DATA_URL_PREFIX.test(outUrl)) {
          reject(new Error('Gagal mengonversi foto ke format JPEG yang valid.'));
          return;
        }

        resolve({
          dataUrl: outUrl,
          mimeType: 'image/jpeg',
          sizeBytes: outBytes,
        });
      } catch {
        if (SAFE_DATA_URL_PREFIX.test(rawDataUrl)) {
          resolve({
            dataUrl: rawDataUrl,
            mimeType: file.type || 'image/jpeg',
            sizeBytes: estimateDataUrlSizeBytes(rawDataUrl),
          });
        } else {
          reject(new Error('Foto tidak dapat dikompresi. Coba pilih foto JPG atau PNG lain.'));
        }
      }
    };
    img.onerror = () => {
      reject(new Error('Foto rusak atau format tidak didukung browser (mis. HEIC/RAW). Gunakan JPG, PNG, atau WebP.'));
    };
    img.src = rawDataUrl;
  });
}

export async function saveCompressedPhoto(photo: StoredFieldPhoto): Promise<void> {
  if (!SAFE_DATA_URL_PREFIX.test(photo.dataUrl)) {
    throw new Error('Format foto tidak valid untuk penyimpanan lokal.');
  }
  const normalized: StoredFieldPhoto = {
    ...photo,
    id: photo.id.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128),
    originalName: photo.originalName.slice(0, 120),
  };

  const db = await openPhotoDatabase();
  if (!db) {
    // Only use in-memory fallback when IndexedDB does not exist (e.g., Node tests)
    memoryFallbackStore.set(normalized.id, normalized);
    return;
  }

  await new Promise<void>((resolve, reject) => {
    let settled = false;
    const fail = (message: string) => {
      if (settled) return;
      settled = true;
      try {
        db.close();
      } catch {
        // ignore close error
      }
      reject(new Error(message));
    };
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(normalized);
      tx.oncomplete = () => {
        if (settled) return;
        settled = true;
        memoryFallbackStore.set(normalized.id, normalized);
        db.close();
        resolve();
      };
      tx.onerror = () => {
        fail(
          `Gagal menyimpan foto ke perangkat (kuota penuh atau izin ditolak): ${tx.error?.message || 'error transaksi'}.`
        );
      };
      tx.onabort = () => {
        fail(
          `Transaksi penyimpanan foto dibatalkan perangkat: ${tx.error?.message || 'penyimpanan dibatasi'}.`
        );
      };
    } catch (err) {
      fail(
        `Gagal menulis foto ke penyimpanan lokal: ${err instanceof Error ? err.message : String(err)}.`
      );
    }
  });
}

export async function getCompressedPhoto(id: string): Promise<StoredFieldPhoto | null> {
  const cleanId = id.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  const db = await openPhotoDatabase();
  if (!db) {
    return memoryFallbackStore.get(cleanId) ?? null;
  }

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(cleanId);
      req.onsuccess = () => {
        const res = req.result as StoredFieldPhoto | undefined;
        db.close();
        resolve(res ?? memoryFallbackStore.get(cleanId) ?? null);
      };
      req.onerror = () => {
        db.close();
        resolve(memoryFallbackStore.get(cleanId) ?? null);
      };
    } catch {
      db.close();
      resolve(memoryFallbackStore.get(cleanId) ?? null);
    }
  });
}

export async function getAllCompressedPhotos(): Promise<Record<string, StoredFieldPhoto>> {
  const out: Record<string, StoredFieldPhoto> = {};
  for (const [k, v] of memoryFallbackStore.entries()) {
    out[k] = v;
  }

  const db = await openPhotoDatabase();
  if (!db) return out;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => {
        const rows = Array.isArray(req.result) ? (req.result as StoredFieldPhoto[]) : [];
        for (const row of rows) {
          if (row && row.id && SAFE_DATA_URL_PREFIX.test(row.dataUrl)) {
            out[row.id] = row;
          }
        }
        db.close();
        resolve(out);
      };
      req.onerror = () => {
        db.close();
        resolve(out);
      };
    } catch {
      db.close();
      resolve(out);
    }
  });
}

export async function listCompressedPhotoMeta(): Promise<StoredFieldPhotoMeta[]> {
  const byId = new Map<string, StoredFieldPhotoMeta>();
  for (const [k, v] of memoryFallbackStore.entries()) {
    byId.set(k, { id: v.id, ownerUid: v.ownerUid, blockId: v.blockId });
  }

  const db = await openPhotoDatabase();
  if (!db) return Array.from(byId.values());

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).openCursor();
      req.onsuccess = () => {
        const cursor = req.result;
        if (cursor) {
          const row = cursor.value as StoredFieldPhoto | undefined;
          if (row && row.id) {
            byId.set(row.id, {
              id: row.id,
              ownerUid: row.ownerUid,
              blockId: row.blockId,
            });
          }
          cursor.continue();
          return;
        }
        db.close();
        resolve(Array.from(byId.values()));
      };
      req.onerror = () => {
        db.close();
        resolve(Array.from(byId.values()));
      };
    } catch {
      db.close();
      resolve(Array.from(byId.values()));
    }
  });
}

export async function deleteCompressedPhoto(id: string): Promise<void> {
  const cleanId = id.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  const db = await openPhotoDatabase();
  if (!db) {
    memoryFallbackStore.delete(cleanId);
    return;
  }

  await new Promise<void>((resolve, reject) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(cleanId);
      tx.oncomplete = () => {
        memoryFallbackStore.delete(cleanId);
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(new Error(`Gagal menghapus foto lokal: ${tx.error?.message || 'error transaksi'}.`));
      };
      tx.onabort = () => {
        db.close();
        reject(new Error('Penghapusan foto lokal dibatalkan oleh perangkat.'));
      };
    } catch (err) {
      db.close();
      reject(err instanceof Error ? err : new Error(String(err)));
    }
  });
}
