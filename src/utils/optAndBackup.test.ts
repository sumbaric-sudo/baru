import test from 'node:test';
import assert from 'node:assert/strict';
import { DEF_CARD_DATA, HAMA_VISUAL_DATA } from '../data/dokterSawitKnowledge';
import type { BlockProfile, FertilizationLog, HarvestLog } from '../types/agronomy';
import { summarizeActiveBlockGapRisks } from './agronomyEngine';
import {
  getDefaultKioskSackPrices,
  loadCustomKioskSackPrices,
  mapSingleOptionToPriceKey,
} from './customFertilizerPrices';
import { calculateHarvestPreview } from './farmMetrics';
import { filterHaraVisualCards, getHaraPartCategory } from './haraFilter';
import {
  applyRestoredBackupToCollections,
  buildLocalBackupPayload,
  parseAndValidateLocalBackup,
  parseLocalBackupSummary,
  serializeLocalBackupJson,
} from './localBackup';
import { filterOptVisualCards, getOptPartCategory } from './optFilter';
import { compressFieldPhotoFile } from './photoStorage';

test('optFilter categorizes all 15 HAMA_VISUAL_DATA cards across the 4 plant-part buckets', () => {
  assert.equal(HAMA_VISUAL_DATA.length, 15);
  assert.equal(filterOptVisualCards(HAMA_VISUAL_DATA, 'all').length, 15);

  const pembibitan = filterOptVisualCards(HAMA_VISUAL_DATA, 'pembibitan');
  const pucukDaun = filterOptVisualCards(HAMA_VISUAL_DATA, 'pucuk_daun');
  const pangkalAkar = filterOptVisualCards(HAMA_VISUAL_DATA, 'pangkal_akar');
  const bungaTandan = filterOptVisualCards(HAMA_VISUAL_DATA, 'bunga_tandan');

  assert.equal(pembibitan.length + pucukDaun.length + pangkalAkar.length + bungaTandan.length, 15);
  assert.equal(pembibitan.length, 3);
  assert.equal(pucukDaun.length, 5);
  assert.equal(pangkalAkar.length, 3);
  assert.equal(bungaTandan.length, 4);

  assert.equal(getOptPartCategory(HAMA_VISUAL_DATA[1]), 'pangkal_akar'); // Ganoderma
  assert.equal(getOptPartCategory(HAMA_VISUAL_DATA[8]), 'pembibitan'); // Curvularia
});

test('haraFilter categorizes all 7 DEF_CARD_DATA cards across the 3 plant-part buckets', () => {
  assert.equal(DEF_CARD_DATA.length, 7);
  assert.equal(filterHaraVisualCards(DEF_CARD_DATA, 'all').length, 7);

  const pelepahTua = filterHaraVisualCards(DEF_CARD_DATA, 'pelepah_tua');
  const pucukMuda = filterHaraVisualCards(DEF_CARD_DATA, 'pucuk_daun_muda');
  const umum = filterHaraVisualCards(DEF_CARD_DATA, 'pertumbuhan_umum');

  assert.equal(pelepahTua.length + pucukMuda.length + umum.length, 7);
  assert.equal(pelepahTua.length, 3); // N, K, Mg
  assert.equal(pucukMuda.length, 3); // B, Cu/Zn gambut, diferensial Cu/Zn
  assert.equal(umum.length, 1); // P
  assert.equal(getHaraPartCategory(DEF_CARD_DATA[1]), 'pertumbuhan_umum'); // P
});

test('summarizeActiveBlockGapRisks detects recent Dolomit application requiring 21d Urea / 14d RP gaps', () => {
  const logs: FertilizationLog[] = [
    {
      id: 'f-dol-1',
      block_id: 'blk-1',
      date: '2026-10-01',
      fertilizer_type: 'DOLOMIT',
      total_kg: 150,
      sacks_used: 3,
      fertilizer_cost_idr: 300_000,
      labor_cost_idr: 0,
      split_phase: 'Aplikasi 1',
      risk_override_confirmed: false,
    },
  ];

  // 10 days after Dolomit -> both 21d Urea/ZA and 14d RP/SP36 active
  const risks10 = summarizeActiveBlockGapRisks(logs, '2026-10-11');
  assert.equal(risks10.length, 2);
  assert.equal(risks10[0].requiredGapDays, 21);
  assert.equal(risks10[0].earliestSafeDate, '2026-10-22');
  assert.equal(risks10[1].requiredGapDays, 14);
  assert.equal(risks10[1].earliestSafeDate, '2026-10-15');

  // 16 days after Dolomit -> only 21d Urea/ZA remains active
  const risks16 = summarizeActiveBlockGapRisks(logs, '2026-10-17');
  assert.equal(risks16.length, 1);
  assert.equal(risks16[0].affectedTargetLabel, 'Urea / ZA');

  // 25 days after Dolomit -> clear
  assert.equal(summarizeActiveBlockGapRisks(logs, '2026-10-26').length, 0);

  // Non-Dolomit active gap rules: Kieserite (14d vs MOP/RP/SP36) and Urea (21d vs Dolomit + 7d vs MOP/SP36)
  const nonDolLogs: FertilizationLog[] = [
    {
      ...logs[0],
      id: 'f-kies-1',
      fertilizer_type: 'KIESERITE_25',
      date: '2026-10-05',
    },
    {
      ...logs[0],
      id: 'f-urea-1',
      fertilizer_type: 'UREA',
      date: '2026-10-08',
    },
  ];
  const nonDolRisks = summarizeActiveBlockGapRisks(nonDolLogs, '2026-10-12');
  assert.ok(nonDolRisks.some((r) => r.latestFertilizerType === 'KIESERITE_25' && r.requiredGapDays === 14));
  assert.ok(nonDolRisks.some((r) => r.latestFertilizerType === 'UREA' && r.requiredGapDays === 7));
  assert.ok(nonDolRisks.some((r) => r.latestFertilizerType === 'UREA' && r.requiredGapDays === 21));
});

test('calculateHarvestPreview deducts sorting refaksi from revenue while preserving BJR on gross weight', () => {
  const prevHarvests: HarvestLog[] = [
    {
      id: 'h-prev',
      block_id: 'blk-1',
      date: '2026-10-01',
      bunches_count: 40,
      total_weight_kg: 800,
      price_per_kg_idr: 2500,
      bjr: 20,
      rotation_days: null,
      gross_revenue_idr: 2_000_000,
    },
  ];
  const preview = calculateHarvestPreview(50, 1000, 3000, '2026-10-15', prevHarvests, 80);
  assert.equal(preview.bjr, 20); // 1000 / 50
  assert.equal(preview.netWeightKg, 920);
  assert.equal(preview.sortingDeductionKg, 80);
  assert.equal(preview.grossRevenueIdr, 2_760_000); // 920 * 3000
  assert.equal(preview.rotationDays, 14);
});

test('customFertilizerPrices returns sane defaults and maps single fertilizer option IDs', () => {
  const defaults = getDefaultKioskSackPrices();
  assert.ok(defaults.UREA > 0);
  assert.ok(defaults.TSP_46 > 0);
  assert.equal(loadCustomKioskSackPrices().UREA, defaults.UREA);
  assert.equal(mapSingleOptionToPriceKey('TSP_46'), 'TSP_46');
  assert.equal(mapSingleOptionToPriceKey('SP36_36'), 'SP36');
});

test('localBackup builds and validates JSON backup payload cleanly', () => {
  const block: BlockProfile = {
    id: 'blk-1',
    farmer_name: 'Pak Budi',
    village_name: 'Desa Maju',
    farmer_group_code: 'KT-01',
    treatment_cohort: 'PERLAKUAN_PMH_UTAMA',
    block_name: 'Blok A1',
    area_ha: 2,
    planting_year: 2018,
    total_palms: 272,
    soil_type: 'pmk',
    topography: 'flat',
    seed_status: 'certified',
    center_lat: null,
    center_lng: null,
    created_at: '2026-01-01',
  };
  const payload = buildLocalBackupPayload({
    blocks: [block],
    harvests: [],
    fertilizations: [],
    cashbook: [],
    diagnostics: [],
    outbox: [],
    accountLabel: 'Pak Budi',
    exportedAtIso: '2026-12-09T01:00:00.000Z',
  });
  const json = serializeLocalBackupJson(payload);
  const parsed = parseLocalBackupSummary(json);
  assert.equal(parsed.valid, true);
  assert.equal(parsed.counts?.blocks, 1);

  const invalid = parseLocalBackupSummary('{"app":"Other"}');
  assert.equal(invalid.valid, false);
});

test('compressFieldPhotoFile rejects empty and non-image files cleanly', async () => {
  const emptyFile = new File([], 'empty.jpg', { type: 'image/jpeg' });
  await assert.rejects(() => compressFieldPhotoFile(emptyFile), /kosong/i);

  const textFile = new File(['hello'], 'notes.txt', { type: 'text/plain' });
  await assert.rejects(() => compressFieldPhotoFile(textFile), /bukan gambar/i);
});

test('parseAndValidateLocalBackup sanitizes photos, skips malformed rows, and rejects invalid files', () => {
  const validPhotoDataUrl = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/';
  const raw = JSON.stringify({
    version: 1,
    app: 'Buku Pakar Sawit',
    exported_at: '2026-12-10T05:00:00.000Z',
    data: {
      blocks: [
        {
          id: 'blk-1',
          farmer_name: 'Pak Budi',
          village_name: 'Desa Maju',
          farmer_group_code: 'KT-01',
          treatment_cohort: 'PERLAKUAN_PMH_UTAMA',
          block_name: 'Blok A1',
          area_ha: 2,
          planting_year: 2018,
          total_palms: 272,
          soil_type: 'pmk',
          topography: 'flat',
          seed_status: 'certified',
          center_lat: null,
          center_lng: null,
          created_at: '2026-01-01',
        },
        { bad: true },
      ],
      harvests: [],
      fertilizations: [],
      cashbook: [],
      diagnostics: [],
      pending_outbox: [],
      custom_kiosk_prices: { UREA: 325000, MOP: -5 },
      field_photos: {
        'ph-ok': {
          id: 'ph-ok',
          dataUrl: validPhotoDataUrl,
          mimeType: 'image/jpeg',
          sizeBytes: 1200,
          originalName: 'daun.jpg',
          createdAt: '2026-12-10T00:00:00.000Z',
        },
        'ph-evil': {
          id: 'ph-evil',
          dataUrl: 'javascript:alert(1)',
          mimeType: 'image/jpeg',
          sizeBytes: 100,
          originalName: 'bad.jpg',
          createdAt: '2026-12-10T00:00:00.000Z',
        },
      },
    },
  });

  const validated = parseAndValidateLocalBackup(raw);
  assert.equal(validated.valid, true);
  assert.equal(validated.payload?.counts.blocks, 1);
  assert.equal(validated.payload?.counts.photos, 1);
  assert.ok(validated.payload?.data.field_photos?.['ph-ok']);
  assert.equal(validated.payload?.data.field_photos?.['ph-evil'], undefined);
  assert.equal(validated.payload?.data.custom_kiosk_prices?.UREA, 325000);
  assert.ok((validated.skippedInvalidCount ?? 0) >= 1);

  const wrongApp = parseAndValidateLocalBackup(JSON.stringify({ app: 'Other', data: { blocks: [] } }));
  assert.equal(wrongApp.valid, false);
});

test('applyRestoredBackupToCollections supports merge and replace modes with idempotent cloud queuing', () => {
  const existingBlock: BlockProfile = {
    id: 'blk-existing',
    farmer_name: 'Pak Lama',
    village_name: 'Desa Lama',
    farmer_group_code: 'KT-00',
    treatment_cohort: 'BLOK_KONTROL_SWADAYA',
    block_name: 'Blok Lama',
    area_ha: 1,
    planting_year: 2015,
    total_palms: 136,
    soil_type: 'pmk',
    topography: 'flat',
    seed_status: 'certified',
    center_lat: null,
    center_lng: null,
    created_at: '2025-01-01',
  };
  const incomingBlock: BlockProfile = {
    ...existingBlock,
    id: 'blk-new',
    farmer_name: 'Pak Baru',
    block_name: 'Blok Baru',
  };

  const merged = applyRestoredBackupToCollections(
    {
      blocks: [existingBlock],
      harvests: [],
      fertilizations: [],
      cashbook: [],
      diagnostics: [],
      outbox: [],
      ownedBlockIds: ['blk-existing'],
      selectedBlockId: 'blk-existing',
    },
    {
      blocks: [incomingBlock],
      harvests: [],
      fertilizations: [],
      cashbook: [],
      diagnostics: [],
      pending_outbox: [],
    },
    'merge',
    { currentUid: 'uid-farmer-1', queueForCloudSync: true }
  );
  assert.equal(merged.blocks.length, 2);
  assert.equal(merged.queuedCount, 1);
  assert.equal(merged.blocks.find((b) => b.id === 'blk-new')?.ownerUid, 'uid-farmer-1');

  const mergedAgain = applyRestoredBackupToCollections(
    {
      blocks: merged.blocks,
      harvests: [],
      fertilizations: [],
      cashbook: [],
      diagnostics: [],
      outbox: merged.outbox,
      ownedBlockIds: merged.ownedBlockIds,
      selectedBlockId: merged.selectedBlockId,
    },
    {
      blocks: [incomingBlock],
      harvests: [],
      fertilizations: [],
      cashbook: [],
      diagnostics: [],
      pending_outbox: [],
    },
    'merge',
    { currentUid: 'uid-farmer-1', queueForCloudSync: true }
  );
  assert.equal(mergedAgain.queuedCount, 0);

  const replaced = applyRestoredBackupToCollections(
    {
      blocks: [existingBlock],
      harvests: [],
      fertilizations: [],
      cashbook: [],
      diagnostics: [],
      outbox: [],
      ownedBlockIds: ['blk-existing'],
      selectedBlockId: 'blk-existing',
    },
    {
      blocks: [incomingBlock],
      harvests: [],
      fertilizations: [],
      cashbook: [],
      diagnostics: [],
      pending_outbox: [],
    },
    'replace',
    { currentUid: 'uid-farmer-1', queueForCloudSync: true }
  );
  assert.equal(replaced.blocks.length, 1);
  assert.equal(replaced.blocks[0].id, 'blk-new');
  assert.equal(replaced.selectedBlockId, 'blk-new');
  assert.equal(replaced.queuedCount, 1);
});
