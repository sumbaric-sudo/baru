import type {
  BlockProfile,
  CashbookEntry,
  DiagnosticReport,
  FertilizationLog,
  HarvestLog,
  OutboxItem,
} from '../types/agronomy';
import type { CustomKioskPriceMap } from './customFertilizerPrices';
import type { StoredFieldPhoto } from './photoStorage';

export interface LocalBackupPayload {
  version: 1;
  app: 'Buku Pakar Sawit' | 'Buku Pintar Sawit';
  exported_at: string;
  account_label?: string;
  counts: {
    blocks: number;
    harvests: number;
    fertilizations: number;
    cashbook: number;
    diagnostics: number;
    pending_outbox: number;
    photos: number;
  };
  data: {
    blocks: BlockProfile[];
    harvests: HarvestLog[];
    fertilizations: FertilizationLog[];
    cashbook: CashbookEntry[];
    diagnostics: DiagnosticReport[];
    pending_outbox: OutboxItem[];
    custom_kiosk_prices?: CustomKioskPriceMap;
    field_photos?: Record<string, StoredFieldPhoto>;
  };
}

export function buildLocalBackupPayload(input: {
  blocks: BlockProfile[];
  harvests: HarvestLog[];
  fertilizations: FertilizationLog[];
  cashbook: CashbookEntry[];
  diagnostics: DiagnosticReport[];
  outbox: OutboxItem[];
  customKioskPrices?: CustomKioskPriceMap;
  fieldPhotos?: Record<string, StoredFieldPhoto>;
  accountLabel?: string;
  exportedAtIso?: string;
}): LocalBackupPayload {
  const pendingOutbox = input.outbox.filter((o) => o.status === 'pending');
  const photoCount = input.fieldPhotos ? Object.keys(input.fieldPhotos).length : 0;

  return {
    version: 1,
    app: 'Buku Pakar Sawit',
    exported_at: input.exportedAtIso ?? new Date().toISOString(),
    account_label: input.accountLabel?.slice(0, 120),
    counts: {
      blocks: input.blocks.length,
      harvests: input.harvests.length,
      fertilizations: input.fertilizations.length,
      cashbook: input.cashbook.length,
      diagnostics: input.diagnostics.length,
      pending_outbox: pendingOutbox.length,
      photos: photoCount,
    },
    data: {
      blocks: input.blocks,
      harvests: input.harvests,
      fertilizations: input.fertilizations,
      cashbook: input.cashbook,
      diagnostics: input.diagnostics,
      pending_outbox: pendingOutbox,
      custom_kiosk_prices: input.customKioskPrices,
      field_photos: input.fieldPhotos,
    },
  };
}

export function serializeLocalBackupJson(payload: LocalBackupPayload): string {
  return JSON.stringify(payload, null, 2);
}

export function parseLocalBackupSummary(rawJson: string): {
  valid: boolean;
  exportedAt?: string;
  counts?: LocalBackupPayload['counts'];
  error?: string;
} {
  const result = parseAndValidateLocalBackup(rawJson);
  if (!result.valid || !result.payload) {
    return { valid: false, error: result.error };
  }
  return {
    valid: true,
    exportedAt: result.payload.exported_at,
    counts: result.payload.counts,
  };
}

const SAFE_PHOTO_URL_PREFIX = /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i;
export const MAX_BACKUP_FILE_BYTES = 25 * 1024 * 1024;
export const MAX_RECORDS_PER_COLLECTION = 5000;
export const MAX_PHOTOS_IN_BACKUP = 300;
const SAFE_ID_PATTERN = /^[a-zA-Z0-9_-]{1,128}$/;

export interface BackupBoundsCheckResult {
  withinLimits: boolean;
  byteSize: number;
  overflowDetails: string[];
  error?: string;
}

export function checkLocalBackupExportBounds(
  payload: LocalBackupPayload,
  serializedJson: string
): BackupBoundsCheckResult {
  const byteSize =
    typeof TextEncoder !== 'undefined'
      ? new TextEncoder().encode(serializedJson).byteLength
      : serializedJson.length;
  const overflowDetails: string[] = [];

  if (payload.data.blocks.length > MAX_RECORDS_PER_COLLECTION) {
    overflowDetails.push(
      `blok (${payload.data.blocks.length} > maks. ${MAX_RECORDS_PER_COLLECTION})`
    );
  }
  if (payload.data.harvests.length > MAX_RECORDS_PER_COLLECTION) {
    overflowDetails.push(
      `panen (${payload.data.harvests.length} > maks. ${MAX_RECORDS_PER_COLLECTION})`
    );
  }
  if (payload.data.fertilizations.length > MAX_RECORDS_PER_COLLECTION) {
    overflowDetails.push(
      `pemupukan (${payload.data.fertilizations.length} > maks. ${MAX_RECORDS_PER_COLLECTION})`
    );
  }
  if (payload.data.cashbook.length > MAX_RECORDS_PER_COLLECTION) {
    overflowDetails.push(
      `buku kas (${payload.data.cashbook.length} > maks. ${MAX_RECORDS_PER_COLLECTION})`
    );
  }
  if (payload.data.diagnostics.length > MAX_RECORDS_PER_COLLECTION) {
    overflowDetails.push(
      `diagnosis (${payload.data.diagnostics.length} > maks. ${MAX_RECORDS_PER_COLLECTION})`
    );
  }
  if (payload.data.pending_outbox.length > MAX_RECORDS_PER_COLLECTION) {
    overflowDetails.push(
      `antrean offline (${payload.data.pending_outbox.length} > maks. ${MAX_RECORDS_PER_COLLECTION})`
    );
  }
  const photoCount = payload.data.field_photos
    ? Object.keys(payload.data.field_photos).length
    : 0;
  if (photoCount > MAX_PHOTOS_IN_BACKUP) {
    overflowDetails.push(`foto lapangan (${photoCount} > maks. ${MAX_PHOTOS_IN_BACKUP})`);
  }
  if (byteSize > MAX_BACKUP_FILE_BYTES) {
    const mb = (byteSize / (1024 * 1024)).toFixed(1);
    overflowDetails.push(`ukuran file (${mb} MB > maks. 25,0 MB)`);
  }

  if (overflowDetails.length > 0) {
    return {
      withinLimits: false,
      byteSize,
      overflowDetails,
      error: `Cadangan lokal belum dapat diunduh karena melebihi batas pemulihan: ${overflowDetails.join(', ')}. Hapus foto/data lama yang tidak diperlukan atau gunakan ekspor Excel untuk arsip penelitian.`,
    };
  }
  return { withinLimits: true, byteSize, overflowDetails: [] };
}

function sanitizeRecordId(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  return SAFE_ID_PATTERN.test(cleaned) ? cleaned : null;
}

function isPlainRecord(val: unknown): val is Record<string, unknown> {
  return Boolean(val) && typeof val === 'object' && !Array.isArray(val);
}

export interface ValidatedLocalBackupResult {
  valid: boolean;
  payload?: LocalBackupPayload;
  customKioskPriceCount?: number;
  skippedInvalidCount?: number;
  overflowCount?: number;
  error?: string;
}

export function parseAndValidateLocalBackup(rawJson: string): ValidatedLocalBackupResult {
  if (typeof rawJson !== 'string' || rawJson.trim().length === 0) {
    return { valid: false, error: 'Berkas cadangan kosong.' };
  }
  const rawByteSize =
    typeof TextEncoder !== 'undefined'
      ? new TextEncoder().encode(rawJson).byteLength
      : rawJson.length;
  if (rawByteSize > MAX_BACKUP_FILE_BYTES) {
    return { valid: false, error: 'Ukuran berkas cadangan melebihi batas maksimal 25 MB.' };
  }

  let parsedRaw: unknown;
  try {
    parsedRaw = JSON.parse(rawJson);
  } catch {
    return { valid: false, error: 'Berkas JSON tidak dapat dibaca.' };
  }

  if (!isPlainRecord(parsedRaw)) {
    return { valid: false, error: 'Struktur berkas cadangan tidak valid.' };
  }
  const appName = parsedRaw.app;
  if (
    !(appName === 'Buku Pakar Sawit' || appName === 'Buku Pintar Sawit') ||
    parsedRaw.version !== 1 ||
    !isPlainRecord(parsedRaw.data)
  ) {
    return {
      valid: false,
      error: 'Berkas ini bukan cadangan resmi Buku Pakar Sawit (versi 1).',
    };
  }

  const data = parsedRaw.data;
  if (
    !Array.isArray(data.blocks) ||
    !Array.isArray(data.harvests) ||
    !Array.isArray(data.fertilizations) ||
    !Array.isArray(data.cashbook) ||
    !Array.isArray(data.diagnostics)
  ) {
    return { valid: false, error: 'Daftar data inti pada berkas cadangan tidak lengkap.' };
  }

  const overflowDetails: string[] = [];
  let overflowCount = 0;
  const checkLimit = (label: string, count: number, max: number) => {
    if (count > max) {
      overflowCount += count - max;
      overflowDetails.push(`${label} (${count} > maks. ${max})`);
    }
  };
  checkLimit('blok', data.blocks.length, MAX_RECORDS_PER_COLLECTION);
  checkLimit('panen', data.harvests.length, MAX_RECORDS_PER_COLLECTION);
  checkLimit('pemupukan', data.fertilizations.length, MAX_RECORDS_PER_COLLECTION);
  checkLimit('buku kas', data.cashbook.length, MAX_RECORDS_PER_COLLECTION);
  checkLimit('diagnosis', data.diagnostics.length, MAX_RECORDS_PER_COLLECTION);
  if (Array.isArray(data.pending_outbox)) {
    checkLimit('antrean offline', data.pending_outbox.length, MAX_RECORDS_PER_COLLECTION);
  }
  if (isPlainRecord(data.field_photos)) {
    checkLimit('foto lapangan', Object.keys(data.field_photos).length, MAX_PHOTOS_IN_BACKUP);
  }
  if (overflowDetails.length > 0) {
    return {
      valid: false,
      overflowCount,
      skippedInvalidCount: overflowCount,
      error: `Berkas cadangan ditolak agar tidak ada data yang terpotong diam-diam. Melebihi batas: ${overflowDetails.join(', ')} (${overflowCount} item melebihi batas).`,
    };
  }

  let skipped = 0;

  const blocks: BlockProfile[] = [];
  const blockIdSet = new Set<string>();
  for (const row of data.blocks.slice(0, MAX_RECORDS_PER_COLLECTION)) {
    if (!isPlainRecord(row)) {
      skipped += 1;
      continue;
    }
    const id = sanitizeRecordId(row.id);
    if (!id || blockIdSet.has(id)) {
      skipped += 1;
      continue;
    }
    const area = Number(row.area_ha);
    const plantingYear = Number(row.planting_year);
    const totalPalms = Number(row.total_palms);
    if (
      typeof row.block_name !== 'string' ||
      !Number.isFinite(area) ||
      area <= 0 ||
      !Number.isFinite(plantingYear) ||
      plantingYear < 1970 ||
      plantingYear > 2100 ||
      !Number.isFinite(totalPalms) ||
      totalPalms <= 0
    ) {
      skipped += 1;
      continue;
    }
    const rawMonth = Number(row.planting_month);
    const plantingMonth =
      row.planting_month !== undefined &&
      row.planting_month !== null &&
      Number.isFinite(rawMonth) &&
      rawMonth >= 1 &&
      rawMonth <= 12
        ? Math.round(rawMonth)
        : undefined;
    blockIdSet.add(id);
    blocks.push({
      ...(row as unknown as BlockProfile),
      id,
      block_name: row.block_name.trim().slice(0, 120) || 'Blok',
      farmer_name: typeof row.farmer_name === 'string' ? row.farmer_name.trim().slice(0, 120) : '-',
      village_name: typeof row.village_name === 'string' ? row.village_name.trim().slice(0, 120) : '-',
      farmer_group_code:
        typeof row.farmer_group_code === 'string'
          ? row.farmer_group_code.trim().slice(0, 64)
          : '-',
      area_ha: Math.min(10000, area),
      planting_year: Math.round(plantingYear),
      ...(plantingMonth !== undefined ? { planting_month: plantingMonth } : { planting_month: null }),
      total_palms: Math.min(1000000, Math.round(totalPalms)),
    });
  }

  const filterSubcollection = <T extends { id: string; block_id: string }>(
    rawList: unknown[],
    validator?: (item: Record<string, unknown>) => boolean
  ): T[] => {
    const out: T[] = [];
    const seen = new Set<string>();
    for (const row of rawList.slice(0, MAX_RECORDS_PER_COLLECTION)) {
      if (!isPlainRecord(row)) {
        skipped += 1;
        continue;
      }
      const id = sanitizeRecordId(row.id);
      const blockId = sanitizeRecordId(row.block_id);
      if (!id || !blockId || seen.has(id) || (validator && !validator(row))) {
        skipped += 1;
        continue;
      }
      seen.add(id);
      out.push({
        ...(row as unknown as T),
        id,
        block_id: blockId,
      });
    }
    return out;
  };

  const harvests = filterSubcollection<HarvestLog>(
    data.harvests,
    (r) =>
      typeof r.date === 'string' &&
      Number.isFinite(Number(r.total_weight_kg)) &&
      Number(r.total_weight_kg) > 0 &&
      Number.isFinite(Number(r.bunches_count)) &&
      Number(r.bunches_count) > 0
  );

  const fertilizations = filterSubcollection<FertilizationLog>(
    data.fertilizations,
    (r) =>
      typeof r.date === 'string' &&
      typeof r.fertilizer_type === 'string' &&
      Number.isFinite(Number(r.total_kg)) &&
      Number(r.total_kg) > 0
  );

  const cashbook = filterSubcollection<CashbookEntry>(
    data.cashbook,
    (r) =>
      typeof r.date === 'string' &&
      (r.type === 'income' || r.type === 'expense') &&
      Number.isFinite(Number(r.amount_idr)) &&
      Number(r.amount_idr) >= 0
  );

  const diagnostics = filterSubcollection<DiagnosticReport>(
    data.diagnostics,
    (r) => typeof r.date === 'string' && typeof r.zone === 'string' && typeof r.symptom === 'string'
  );

  const pendingOutbox: OutboxItem[] = [];
  if (Array.isArray(data.pending_outbox)) {
    const seenOb = new Set<string>();
    for (const row of data.pending_outbox.slice(0, MAX_RECORDS_PER_COLLECTION)) {
      if (!isPlainRecord(row)) continue;
      const id = sanitizeRecordId(row.id);
      const payloadId = sanitizeRecordId(row.payload_id);
      if (
        !id ||
        !payloadId ||
        seenOb.has(id) ||
        typeof row.entity_type !== 'string' ||
        typeof row.action !== 'string'
      ) {
        continue;
      }
      seenOb.add(id);
      pendingOutbox.push({
        id,
        entity_type: row.entity_type as OutboxItem['entity_type'],
        action: row.action as OutboxItem['action'],
        payload_id: payloadId,
        block_id: sanitizeRecordId(row.block_id) ?? undefined,
        photo_id: sanitizeRecordId(row.photo_id) ?? undefined,
        summary: typeof row.summary === 'string' ? row.summary.slice(0, 240) : 'Pemulihan cadangan',
        created_at:
          typeof row.created_at === 'string' ? row.created_at : new Date().toISOString(),
        status: 'pending',
      });
    }
  }

  let validatedKioskPrices: CustomKioskPriceMap | undefined;
  let customKioskPriceCount = 0;
  if (isPlainRecord(data.custom_kiosk_prices)) {
    const cleanedPrices: Partial<CustomKioskPriceMap> = {};
    for (const [k, v] of Object.entries(data.custom_kiosk_prices)) {
      const num = Number(v);
      if (Number.isFinite(num) && num >= 0 && num <= 50_000_000) {
        (cleanedPrices as Record<string, number>)[k] = Math.round(num);
        customKioskPriceCount += 1;
      }
    }
    if (customKioskPriceCount > 0) {
      validatedKioskPrices = cleanedPrices as CustomKioskPriceMap;
    }
  }

  const validatedPhotos: Record<string, StoredFieldPhoto> = {};
  if (isPlainRecord(data.field_photos)) {
    let photoCounter = 0;
    for (const [rawKey, rawPhoto] of Object.entries(data.field_photos)) {
      if (photoCounter >= MAX_PHOTOS_IN_BACKUP) break;
      if (!isPlainRecord(rawPhoto)) {
        skipped += 1;
        continue;
      }
      const id = sanitizeRecordId(rawPhoto.id ?? rawKey);
      const dataUrl = typeof rawPhoto.dataUrl === 'string' ? rawPhoto.dataUrl.trim() : '';
      if (!id || !SAFE_PHOTO_URL_PREFIX.test(dataUrl) || dataUrl.length > 260_000) {
        skipped += 1;
        continue;
      }
      validatedPhotos[id] = {
        id,
        dataUrl,
        mimeType:
          typeof rawPhoto.mimeType === 'string' ? rawPhoto.mimeType.slice(0, 40) : 'image/jpeg',
        sizeBytes: Math.max(1, Math.min(200_000, Math.round(Number(rawPhoto.sizeBytes) || 1))),
        originalName:
          typeof rawPhoto.originalName === 'string'
            ? rawPhoto.originalName.slice(0, 120)
            : 'foto-lapangan.jpg',
        createdAt:
          typeof rawPhoto.createdAt === 'string'
            ? rawPhoto.createdAt
            : new Date().toISOString(),
      };
      photoCounter += 1;
    }
  }

  const payload: LocalBackupPayload = {
    version: 1,
    app: 'Buku Pakar Sawit',
    exported_at:
      typeof parsedRaw.exported_at === 'string'
        ? parsedRaw.exported_at
        : new Date().toISOString(),
    account_label:
      typeof parsedRaw.account_label === 'string'
        ? parsedRaw.account_label.slice(0, 120)
        : undefined,
    counts: {
      blocks: blocks.length,
      harvests: harvests.length,
      fertilizations: fertilizations.length,
      cashbook: cashbook.length,
      diagnostics: diagnostics.length,
      pending_outbox: pendingOutbox.length,
      photos: Object.keys(validatedPhotos).length,
    },
    data: {
      blocks,
      harvests,
      fertilizations,
      cashbook,
      diagnostics,
      pending_outbox: pendingOutbox,
      custom_kiosk_prices: validatedKioskPrices,
      field_photos: validatedPhotos,
    },
  };

  return {
    valid: true,
    payload,
    customKioskPriceCount,
    skippedInvalidCount: skipped,
  };
}

export type BackupRestoreMode = 'merge' | 'replace';

export function applyRestoredBackupToCollections(
  existing: {
    blocks: BlockProfile[];
    harvests: HarvestLog[];
    fertilizations: FertilizationLog[];
    cashbook: CashbookEntry[];
    diagnostics: DiagnosticReport[];
    outbox: OutboxItem[];
    ownedBlockIds: string[];
    selectedBlockId: string;
  },
  backupData: LocalBackupPayload['data'],
  mode: BackupRestoreMode,
  options: { currentUid?: string; queueForCloudSync?: boolean; nowIso?: string } = {}
): {
  blocks: BlockProfile[];
  harvests: HarvestLog[];
  fertilizations: FertilizationLog[];
  cashbook: CashbookEntry[];
  diagnostics: DiagnosticReport[];
  outbox: OutboxItem[];
  ownedBlockIds: string[];
  selectedBlockId: string;
  queuedCount: number;
} {
  const nowIso = options.nowIso ?? new Date().toISOString();
  const mergeLists = <T extends { id: string }>(current: T[], incoming: T[]): T[] => {
    if (mode === 'replace') return [...incoming];
    const map = new Map<string, T>();
    for (const item of current) map.set(item.id, item);
    for (const item of incoming) map.set(item.id, item);
    return Array.from(map.values());
  };

  const retaggedIncomingBlocks = backupData.blocks.map((b) =>
    options.currentUid && !b.ownerUid ? { ...b, ownerUid: options.currentUid } : b
  );

  const blocks = mergeLists(existing.blocks, retaggedIncomingBlocks);
  const harvests = mergeLists(existing.harvests, backupData.harvests);
  const fertilizations = mergeLists(existing.fertilizations, backupData.fertilizations);
  const cashbook = mergeLists(existing.cashbook, backupData.cashbook);
  const diagnostics = mergeLists(existing.diagnostics, backupData.diagnostics);

  const incomingBlockIds = retaggedIncomingBlocks.map((b) => b.id);
  const ownedBlockIds =
    mode === 'replace'
      ? Array.from(new Set(incomingBlockIds))
      : Array.from(new Set([...existing.ownedBlockIds, ...incomingBlockIds]));

  const selectedBlockId =
    existing.selectedBlockId && blocks.some((b) => b.id === existing.selectedBlockId)
      ? existing.selectedBlockId
      : (ownedBlockIds[0] ?? blocks[0]?.id ?? '');

  const outboxMap = new Map<string, OutboxItem>();
  if (mode === 'merge') {
    for (const ob of existing.outbox) outboxMap.set(ob.id, ob);
  }
  for (const ob of backupData.pending_outbox) {
    outboxMap.set(ob.id, { ...ob, status: 'pending' });
  }

  let queuedCount = 0;
  if (options.queueForCloudSync) {
    const existingPendingKeys = new Set(
      Array.from(outboxMap.values())
        .filter((o) => o.status === 'pending')
        .map((o) => `${o.entity_type}:${o.action}:${o.payload_id}`)
    );

    const enqueueIfMissing = (
      entity_type: OutboxItem['entity_type'],
      payload_id: string,
      block_id: string | undefined,
      summary: string
    ) => {
      const key = `${entity_type}:create:${payload_id}`;
      if (existingPendingKeys.has(key)) return;
      existingPendingKeys.add(key);
      const id = `ob-rst-${entity_type}-${payload_id}`.slice(0, 128);
      outboxMap.set(id, {
        id,
        entity_type,
        action: 'create',
        payload_id,
        block_id,
        summary,
        created_at: nowIso,
        status: 'pending',
      });
      queuedCount += 1;
    };

    for (const b of retaggedIncomingBlocks) {
      enqueueIfMissing('block', b.id, b.id, `Pulihkan blok: ${b.block_name}`);
    }
    for (const h of backupData.harvests) {
      enqueueIfMissing('harvest', h.id, h.block_id, `Pulihkan panen ${h.date} (${h.total_weight_kg} kg)`);
    }
    for (const f of backupData.fertilizations) {
      enqueueIfMissing(
        'fertilization',
        f.id,
        f.block_id,
        `Pulihkan pemupukan ${f.date} (${f.fertilizer_type})`
      );
    }
    for (const c of backupData.cashbook) {
      enqueueIfMissing('cashbook', c.id, c.block_id, `Pulihkan kas ${c.date}: ${c.description}`);
    }
    for (const d of backupData.diagnostics) {
      enqueueIfMissing(
        'diagnostic',
        d.id,
        d.block_id,
        `Pulihkan Dokter Sawit ${d.date}${d.photo_id ? ' (dengan foto)' : ''}`
      );
    }
  }

  return {
    blocks,
    harvests,
    fertilizations,
    cashbook,
    diagnostics,
    outbox: Array.from(outboxMap.values()),
    ownedBlockIds,
    selectedBlockId,
    queuedCount,
  };
}

