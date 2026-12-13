import {
  deleteBlockFromFirestore,
  deleteCashbookFromFirestore,
  deleteDiagnosticFromFirestore,
  deleteFertilizationFromFirestore,
  deleteHarvestFromFirestore,
  getRemoteBlockMeta,
  saveCashbookToFirestore,
  saveDiagnosticToFirestore,
  saveFertilizationToFirestore,
  saveHarvestToFirestore,
  updateBlockLabInFirestore,
  updateBlockProfileInFirestore,
  updateCashbookInFirestore,
  updateDiagnosticInFirestore,
  updateFertilizationInFirestore,
  updateHarvestInFirestore,
} from '../firebase/firestoreSync';
import { isOfflineOrNetworkFirestoreError } from '../firebase/firestoreErrors';
import {
  deleteFieldPhotoFromFirestore,
  saveFieldPhotoToFirestore,
} from '../firebase/fieldPhotosSync';
import { sortOutboxItemsForFlush } from '../utils/cashbookSync';
import { getCompressedPhoto } from '../utils/photoStorage';
import type { BlockProfile, OutboxItem } from '../types/agronomy';
import type { AppPersistedState } from './farmStoreHelpers';

export interface FlushFarmOutboxDeps {
  userUid: string;
  initialKnownCloud: Set<string>;
  runDeduplicatedBlockSave: (blk: BlockProfile, ownerUid: string) => Promise<boolean>;
  ensureParentBlockInCloud: (
    blockId: string,
    snapshotState: AppPersistedState,
    knownCloud: Set<string>
  ) => Promise<{ ready: boolean; ownerUid?: string }>;
  onBlockDeletedFromCloud: (blockId: string) => void;
}

export async function flushFarmOutboxItems(
  pendingItems: OutboxItem[],
  snapshotState: AppPersistedState,
  deps: FlushFarmOutboxDeps
): Promise<{ syncedIds: Set<string>; lastError: Error | null }> {
  const syncedIds = new Set<string>();
  if (pendingItems.length === 0) {
    return { syncedIds, lastError: null };
  }

  const knownCloud = new Set(deps.initialKnownCloud);
  const ordered = sortOutboxItemsForFlush(pendingItems);
  let lastError: Error | null = null;

  for (const item of ordered) {
    try {
      if (item.entity_type === 'block' && item.action === 'create') {
        const blk = snapshotState.blocks.find((b) => b.id === item.payload_id);
        if (!blk) {
          syncedIds.add(item.id);
          continue;
        }
        await deps.runDeduplicatedBlockSave(blk, deps.userUid);
        knownCloud.add(blk.id);
        syncedIds.add(item.id);
      } else if (item.entity_type === 'block' && item.action === 'update') {
        const blk = snapshotState.blocks.find((b) => b.id === item.payload_id);
        if (!blk) {
          syncedIds.add(item.id);
          continue;
        }
        const resolved = await deps.ensureParentBlockInCloud(blk.id, snapshotState, knownCloud);
        if (resolved.ready) {
          await updateBlockProfileInFirestore(blk, resolved.ownerUid ?? blk.ownerUid ?? deps.userUid);
          if (blk.lab_correction) {
            await updateBlockLabInFirestore(blk.id, blk.lab_correction);
          }
          syncedIds.add(item.id);
        }
      } else if (item.entity_type === 'block' && item.action === 'delete') {
        const blockExistsRemote =
          knownCloud.has(item.payload_id) || (await getRemoteBlockMeta(item.payload_id)).exists;
        if (blockExistsRemote) {
          await deleteBlockFromFirestore(item.payload_id);
          knownCloud.delete(item.payload_id);
          deps.onBlockDeletedFromCloud(item.payload_id);
        }
        syncedIds.add(item.id);
      } else if (item.entity_type === 'harvest') {
        if (item.action === 'delete') {
          const targetBlockId = item.block_id;
          if (!targetBlockId) {
            syncedIds.add(item.id);
            continue;
          }
          const blockExistsRemote =
            knownCloud.has(targetBlockId) || (await getRemoteBlockMeta(targetBlockId)).exists;
          if (blockExistsRemote) {
            await deleteHarvestFromFirestore(targetBlockId, item.payload_id);
          }
          syncedIds.add(item.id);
          continue;
        }
        const hrv = snapshotState.harvests.find((h) => h.id === item.payload_id);
        if (!hrv) {
          syncedIds.add(item.id);
          continue;
        }
        const resolved = await deps.ensureParentBlockInCloud(hrv.block_id, snapshotState, knownCloud);
        if (resolved.ready) {
          const parent = snapshotState.blocks.find((b) => b.id === hrv.block_id);
          const ownerUid = resolved.ownerUid ?? parent?.ownerUid ?? deps.userUid;
          if (item.action === 'update') {
            await updateHarvestInFirestore(hrv, ownerUid);
          } else {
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
            await saveHarvestToFirestore(hrv, cashEntry, ownerUid, { skipIfExists: true });
          }
          syncedIds.add(item.id);
        }
      } else if (item.entity_type === 'fertilization') {
        if (item.action === 'delete') {
          const targetBlockId = item.block_id;
          if (!targetBlockId) {
            syncedIds.add(item.id);
            continue;
          }
          const blockExistsRemote =
            knownCloud.has(targetBlockId) || (await getRemoteBlockMeta(targetBlockId)).exists;
          if (blockExistsRemote) {
            await deleteFertilizationFromFirestore(targetBlockId, item.payload_id);
          }
          syncedIds.add(item.id);
          continue;
        }
        const frt = snapshotState.fertilizations.find((f) => f.id === item.payload_id);
        if (!frt) {
          syncedIds.add(item.id);
          continue;
        }
        const resolved = await deps.ensureParentBlockInCloud(frt.block_id, snapshotState, knownCloud);
        if (resolved.ready) {
          const parent = snapshotState.blocks.find((b) => b.id === frt.block_id);
          const ownerUid = resolved.ownerUid ?? parent?.ownerUid ?? deps.userUid;
          if (item.action === 'update') {
            await updateFertilizationInFirestore(frt, ownerUid);
          } else {
            const cashEntries = snapshotState.cashbook.filter((c) => c.linked_ref_id === frt.id);
            await saveFertilizationToFirestore(frt, cashEntries, ownerUid, {
              skipIfExists: true,
            });
          }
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
            knownCloud.has(targetBlockId) || (await getRemoteBlockMeta(targetBlockId)).exists;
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
        const resolved = await deps.ensureParentBlockInCloud(entry.block_id, snapshotState, knownCloud);
        if (resolved.ready) {
          const parent = snapshotState.blocks.find((b) => b.id === entry.block_id);
          const ownerUid = resolved.ownerUid ?? parent?.ownerUid ?? deps.userUid;
          if (item.action === 'update') {
            await updateCashbookInFirestore(entry, ownerUid);
          } else {
            await saveCashbookToFirestore(entry, ownerUid, { skipIfExists: true });
          }
          syncedIds.add(item.id);
        }
      } else if (item.entity_type === 'diagnostic') {
        if (item.action === 'delete') {
          const targetBlockId = item.block_id;
          if (!targetBlockId) {
            syncedIds.add(item.id);
            continue;
          }
          const blockExistsRemote =
            knownCloud.has(targetBlockId) || (await getRemoteBlockMeta(targetBlockId)).exists;
          if (blockExistsRemote) {
            await deleteDiagnosticFromFirestore(targetBlockId, item.payload_id);
            if (item.photo_id) {
              await deleteFieldPhotoFromFirestore(targetBlockId, item.photo_id).catch(() => {
                // Best-effort remote photo cleanup; photo doc may already be absent
              });
            }
          }
          syncedIds.add(item.id);
          continue;
        }
        const diag = snapshotState.diagnostics.find((d) => d.id === item.payload_id);
        if (!diag) {
          syncedIds.add(item.id);
          continue;
        }
        const resolved = await deps.ensureParentBlockInCloud(diag.block_id, snapshotState, knownCloud);
        if (resolved.ready) {
          const parent = snapshotState.blocks.find((b) => b.id === diag.block_id);
          const ownerUid = resolved.ownerUid ?? parent?.ownerUid ?? deps.userUid;
          if (item.action === 'update') {
            await updateDiagnosticInFirestore(diag, ownerUid);
          } else {
            await saveDiagnosticToFirestore(diag, ownerUid, { skipIfExists: true });
            if (diag.photo_id) {
              const localPhoto = await getCompressedPhoto(diag.photo_id);
              if (!localPhoto) {
                throw new Error(
                  `Foto lokal (${diag.photo_id}) tidak ditemukan di perangkat. Laporan tetap di antrean agar foto tidak hilang.`
                );
              }
              const uploaded = await saveFieldPhotoToFirestore(localPhoto, diag.block_id, ownerUid, {
                skipIfExists: true,
              });
              if (!uploaded) {
                throw new Error(
                  `Foto laporan (${diag.photo_id}) ditolak validasi ukuran/format saat diunggah ke cloud. Laporan tetap di antrean.`
                );
              }
            }
          }
          syncedIds.add(item.id);
        }
      }
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));
      if (isOfflineOrNetworkFirestoreError(err)) {
        break;
      }
    }
  }

  return { syncedIds, lastError };
}
