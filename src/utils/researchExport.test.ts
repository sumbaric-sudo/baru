import test from 'node:test';
import assert from 'node:assert/strict';
import ExcelJSNamespace from 'exceljs';
import {
  assignUniqueSheetName,
  buildFarmerExportDatasets,
  generateComprehensiveResearchCsv,
  generateResearchExcelWorkbookBuffer,
  sanitizeSpreadsheetCell,
  type ResearchExportInput,
} from './researchExport';

function buildFixtureInput(): ResearchExportInput {
  return {
    exportedAtIso: '2026-12-07T08:00:00.000Z',
    users: [
      {
        uid: 'u-budi',
        displayName: 'Budi Google',
        email: 'budi@example.com',
        role: 'farmer',
        approvalStatus: 'approved',
        fullName: 'Budi Santoso',
        villageName: 'Desa Sukamaju',
        farmerGroup: 'KT-MAJU-01',
        createdAtIso: '2026-01-15T10:00:00.000Z',
        approvedAtIso: '2026-01-16T09:00:00.000Z',
      },
      {
        uid: 'u-pending-siti',
        displayName: 'Siti Pending',
        email: 'siti@example.com',
        role: 'farmer',
        approvalStatus: 'pending',
        fullName: 'Siti Rahma',
        villageName: 'Desa Makmur',
        farmerGroup: 'KT-BARU',
        createdAtIso: '2026-12-01T10:00:00.000Z',
      },
      {
        uid: 'u-collision-budi',
        displayName: 'Budi Lain',
        email: 'budi2@example.com',
        role: 'farmer',
        approvalStatus: 'rejected',
        fullName: 'Budi Santoso',
        rejectionReason: 'Duplikat pendaftar',
      },
    ],
    blocks: [
      {
        id: 'blk-1',
        ownerUid: 'u-budi',
        farmer_name: 'Budi Santoso',
        village_name: 'Desa Sukamaju',
        farmer_group_code: 'KT-MAJU-01',
        treatment_cohort: 'PERLAKUAN_PMH_UTAMA',
        block_name: 'Blok A1',
        area_ha: 2.5,
        planting_year: 2016,
        total_palms: 340,
        soil_type: 'pmk',
        topography: 'flat',
        seed_status: 'certified',
        center_lat: -1.2345,
        center_lng: 103.6789,
        lab_correction: {
          lsuNPercent: 2.3,
          lsuKPercent: 1.4,
          lsuMgPercent: 0.2,
          ssuPh: 4.3,
        },
        created_at: '2026-02-01',
      },
      {
        id: 'blk-legacy-orphan',
        // Legacy block without ownerUid and not in users array
        farmer_name: 'Pak Joko [Kebun/Selatan] *?:',
        village_name: 'Desa Rimba',
        farmer_group_code: 'KT-RIMBA',
        treatment_cohort: 'BLOK_KONTROL_SWADAYA',
        block_name: 'Blok J1',
        area_ha: 1.5,
        planting_year: 2020,
        total_palms: 204,
        soil_type: 'peat',
        topography: 'flat',
        seed_status: 'non_certified',
        center_lat: null,
        center_lng: null,
        created_at: '2026-03-01',
      },
    ],
    harvests: [
      {
        id: 'hrv-1',
        block_id: 'blk-1',
        date: '2026-04-10',
        bunches_count: 100,
        total_weight_kg: 1850,
        price_per_kg_idr: 2800,
        bjr: 18.5,
        rotation_days: 14,
        gross_revenue_idr: 5180000,
        notes: '=SUM(A1:A5)',
      },
    ],
    fertilizations: [
      {
        id: 'frt-1',
        block_id: 'blk-1',
        date: '2026-03-05',
        fertilizer_type: 'NPK_13_6_27_4',
        total_kg: 250,
        sacks_used: 5,
        fertilizer_cost_idr: 2100000,
        labor_cost_idr: 150000,
        split_phase: 'Semester 1 (Jan–Jun)',
        risk_override_confirmed: false,
        notes: 'Pupuk tepat waktu',
      },
    ],
    cashbook: [
      {
        id: 'csh-1',
        block_id: 'blk-1',
        date: '2026-04-10',
        type: 'income',
        category: 'harvest',
        description: 'Penjualan TBS 1850 kg',
        amount_idr: 5180000,
        linked_ref_id: 'hrv-1',
      },
      {
        id: 'csh-2',
        block_id: 'blk-1',
        date: '2026-03-05',
        type: 'expense',
        category: 'planting_labor',
        description: 'Upah tanam & perawatan',
        amount_idr: 450000,
      },
    ],
    diagnostics: [
      {
        id: 'diag-1',
        block_id: 'blk-1',
        date: '2026-05-01',
        zone: 'lower_old_fronds',
        symptom: 'k_deficiency_orange_spots',
        spread_pattern: 'clustered',
        has_gps_photo: true,
        photo_coords: '-1.2345, 103.6789',
        has_fertilizer_history_12m: true,
        differential_checks_verified: ['k_translucent', 'k_old_fronds_first'],
        evidence_score: 100,
        gate_tier: 'VERIFIED_FIELD_SCREENING',
        recheck_date: '2026-08-01',
        source_module: 'hara',
        condition_code: 'K',
        condition_title: 'Defisiensi Kalium (K)',
        severity_level: 'moderate',
        notes: 'Pantau pelepah bawah',
      },
    ],
  };
}

test('assignUniqueSheetName removes forbidden Excel characters, enforces <=31 chars, and resolves collisions', () => {
  const used = new Set<string>(['rekap semua petani']);
  const first = assignUniqueSheetName('1. Pak Joko [Kebun/Selatan] *?:', used);
  assert.ok(first.length <= 31);
  assert.equal(/[\\/?*[\]:]/.test(first), false);

  const dupA = assignUniqueSheetName('Budi Santoso Panjang Sekali Namanya', used);
  const dupB = assignUniqueSheetName('Budi Santoso Panjang Sekali Namanya', used);
  assert.notEqual(dupA.toLowerCase(), dupB.toLowerCase());
  assert.ok(dupA.length <= 31);
  assert.ok(dupB.length <= 31);
});

test('sanitizeSpreadsheetCell neutralizes Excel formula injection triggers while keeping numbers numeric', () => {
  assert.equal(sanitizeSpreadsheetCell('=HYPERLINK("http://evil")'), '\'=HYPERLINK("http://evil")');
  assert.equal(sanitizeSpreadsheetCell(' +cmd'), '\' +cmd');
  assert.equal(sanitizeSpreadsheetCell(5180000), 5180000);
  assert.equal(sanitizeSpreadsheetCell(true), 'Ya');
  assert.equal(sanitizeSpreadsheetCell(false), 'Tidak');
});

test('buildFarmerExportDatasets includes ALL users (approved, pending, rejected, legacy blocks) without omitting any activity', () => {
  const dataset = buildFarmerExportDatasets(buildFixtureInput());

  // 3 registered users + 1 legacy orphan block owner = 4 farmer datasets
  assert.equal(dataset.farmers.length, 4);
  assert.equal(dataset.totals.totalFarmers, 4);
  assert.equal(dataset.totals.totalBlocks, 2);
  assert.equal(dataset.totals.totalHarvestLogs, 1);
  assert.equal(dataset.totals.totalFertLogs, 1);
  assert.equal(dataset.totals.totalCashbookEntries, 2);
  assert.equal(dataset.totals.totalDiagnostics, 1);

  const budi = dataset.farmers.find((f) => f.key === 'u-budi');
  assert.ok(budi);
  assert.equal(budi.blocks.length, 1);
  assert.equal(budi.blocks[0].smartPlan.doses.length, 5);
  assert.ok(budi.blocks[0].smartPlan.antagonismAlerts.length >= 1);
  assert.equal(budi.harvests.length, 1);
  assert.equal(budi.fertilizations.length, 1);
  assert.equal(budi.cashbook.length, 2);
  assert.equal(budi.diagnostics.length, 1);
  assert.equal(budi.totals.totalIncomeIdr, 5180000);
  assert.equal(budi.totals.totalExpenseIdr, 450000);
  assert.equal(budi.totals.netCashflowIdr, 4730000);

  const sitiPending = dataset.farmers.find((f) => f.key === 'u-pending-siti');
  assert.ok(sitiPending);
  assert.equal(sitiPending.user.approvalStatus, 'pending');
  assert.equal(sitiPending.blocks.length, 0);

  const legacyJoko = dataset.farmers.find((f) => f.key.startsWith('local:'));
  assert.ok(legacyJoko);
  assert.equal(legacyJoko.blocks.length, 1);
  assert.equal(legacyJoko.blocks[0].smartPlan.isHypotheticalBlanket, true);
});

test('generateResearchExcelWorkbookBuffer builds Rekap Semua Petani + 1 separated sheet per farmer with all 7 category tables', async () => {
  const bytes = await generateResearchExcelWorkbookBuffer(buildFixtureInput());
  assert.ok(bytes.byteLength > 2000);

  const ExcelLib =
    (ExcelJSNamespace as unknown as { default?: typeof import('exceljs') }).default?.Workbook
      ? (ExcelJSNamespace as unknown as { default: typeof import('exceljs') }).default
      : ExcelJSNamespace;
  const wb = new ExcelLib.Workbook();
  await wb.xlsx.load(bytes.buffer as ArrayBuffer);

  // 1 overview sheet + 4 farmer sheets
  assert.equal(wb.worksheets.length, 5);
  assert.equal(wb.worksheets[0].name, 'Rekap Semua Petani');

  // Verify every farmer sheet contains all 7 separated category table headers
  const expectedTableMarkers = [
    'TABEL 1: IDENTITAS AKUN & PROFIL PETANI',
    'TABEL 2: DAFTAR BLOK KEBUN, DATA LAB & METRIK KINERJA',
    'TABEL 3: REKOMENDASI DOSIS PUPUK SMART PMH PER BLOK',
    'TABEL 4: RIWAYAT PANEN TANDAN BUAH SEGAR (TBS)',
    'TABEL 5: RIWAYAT REALISASI PEMUPUKAN BLOK',
    'TABEL 6: BUKU KAS TERSTRUKTUR (PEMASUKAN & PENGELUARAN)',
    'TABEL 7: RIWAYAT PEMERIKSAAN DOKTER SAWIT (HARA & OPT)',
  ];

  const budiSheet = wb.worksheets.find((ws) => ws.name.includes('Budi Santoso'));
  assert.ok(budiSheet);

  const allCol1Text: string[] = [];
  const allRowText: string[] = [];
  budiSheet.eachRow((row) => {
    allCol1Text.push(String(row.getCell(1).value ?? ''));
    row.eachCell((cell) => {
      allRowText.push(String(cell.value ?? ''));
    });
  });

  for (const marker of expectedTableMarkers) {
    assert.ok(
      allCol1Text.includes(marker),
      `Missing table section marker "${marker}" in farmer sheet "${budiSheet.name}"`
    );
  }

  // Verify formula neutralization and actual detailed records inside Budi's sheet
  assert.ok(allRowText.includes("'=SUM(A1:A5)"));
  assert.ok(allRowText.includes('NPK 13-6-27-4 + 0.65B'));
  assert.ok(allRowText.includes('Upah Tanam'));
  assert.ok(allRowText.includes('Defisiensi Kalium (K)'));
});

test('generateComprehensiveResearchCsv includes UTF-8 BOM, all farmers, and detailed tables', () => {
  const csv = generateComprehensiveResearchCsv(buildFixtureInput());
  assert.equal(csv.startsWith('\uFEFF'), true);
  assert.ok(csv.includes('Budi Santoso'));
  assert.ok(csv.includes('Siti Rahma'));
  assert.ok(csv.includes('Pak Joko'));
  assert.ok(csv.includes('Penjualan TBS 1850 kg'));
  assert.ok(csv.includes("'=SUM(A1:A5)"));
});

test('fractional sacks_used and PUPUK_LAIN notes preserve exact values in dataset, Excel, and CSV', async () => {
  const fixture = buildFixtureInput();
  fixture.fertilizations = [
    ...fixture.fertilizations,
    {
      id: 'frt-frac-1',
      block_id: 'blk-1',
      date: '2026-04-01',
      fertilizer_type: 'PUPUK_LAIN',
      total_kg: 12.5,
      sacks_used: 0.25,
      fertilizer_cost_idr: 95000,
      labor_cost_idr: 25000,
      split_phase: 'Semester 1 (Jan–Jun)',
      risk_override_confirmed: false,
      notes: 'Pupuk Organik Cair',
    },
    {
      id: 'frt-frac-2',
      block_id: 'blk-1',
      date: '2026-04-15',
      fertilizer_type: 'BORAT',
      total_kg: 2.5,
      sacks_used: 0.1,
      fertilizer_cost_idr: 60000,
      labor_cost_idr: 15000,
      split_phase: 'Semester 1 (Jan–Jun)',
      risk_override_confirmed: false,
    },
  ];

  const dataset = buildFarmerExportDatasets(fixture);
  const budi = dataset.farmers.find((f) => f.key === 'u-budi');
  assert.ok(budi);
  assert.equal(budi.totals.totalFertSacks, 5.35);

  const csv = generateComprehensiveResearchCsv(fixture);
  assert.ok(csv.includes('Pupuk Lain (Pupuk Organik Cair)'));

  const bytes = await generateResearchExcelWorkbookBuffer(fixture);
  const ExcelLib =
    (ExcelJSNamespace as unknown as { default?: typeof import('exceljs') }).default?.Workbook
      ? (ExcelJSNamespace as unknown as { default: typeof import('exceljs') }).default
      : ExcelJSNamespace;
  const wb = new ExcelLib.Workbook();
  await wb.xlsx.load(bytes.buffer as ArrayBuffer);

  const budiSheet = wb.worksheets.find((ws) => ws.name.includes('Budi Santoso'));
  assert.ok(budiSheet);

  let foundCustomLabel = false;
  let foundFractionalSackNumFmt = false;
  budiSheet.eachRow((row) => {
    const fertLabel = String(row.getCell(6).value ?? '');
    if (fertLabel === 'Pupuk Lain (Pupuk Organik Cair)') {
      foundCustomLabel = true;
      assert.equal(row.getCell(8).value, 0.25);
      assert.equal(row.getCell(8).numFmt, '#,##0.##');
      foundFractionalSackNumFmt = true;
    }
  });
  assert.equal(foundCustomLabel, true);
  assert.equal(foundFractionalSackNumFmt, true);
});

test('harvest exports include Potongan Sortasi (Kg) and Brondolan (Kg) in CSV and Excel Tabel 4', async () => {
  const fixture = buildFixtureInput();
  fixture.harvests = [
    {
      ...fixture.harvests[0],
      sorting_deduction_kg: 42.5,
      loose_fruit_kg: 18.25,
      gross_revenue_idr: 5061000,
    },
  ];

  const csv = generateComprehensiveResearchCsv(fixture);
  assert.ok(csv.includes('Potongan_Sortasi_Kg'));
  assert.ok(csv.includes('Brondolan_Kg'));
  assert.ok(csv.includes('42.5'));
  assert.ok(csv.includes('18.25'));

  const bytes = await generateResearchExcelWorkbookBuffer(fixture);
  const ExcelLib =
    (ExcelJSNamespace as unknown as { default?: typeof import('exceljs') }).default?.Workbook
      ? (ExcelJSNamespace as unknown as { default: typeof import('exceljs') }).default
      : ExcelJSNamespace;
  const wb = new ExcelLib.Workbook();
  await wb.xlsx.load(bytes.buffer as ArrayBuffer);

  const budiSheet = wb.worksheets.find((ws) => ws.name.includes('Budi Santoso'));
  assert.ok(budiSheet);

  let foundHeaderCols = false;
  let foundHarvestValues = false;
  budiSheet.eachRow((row) => {
    const col7 = String(row.getCell(7).value ?? '');
    const col8 = String(row.getCell(8).value ?? '');
    if (col7 === 'Potongan Sortasi (Kg)' && col8 === 'Brondolan (Kg)') {
      foundHeaderCols = true;
    }
    if (row.getCell(1).value === 'hrv-1') {
      assert.equal(row.getCell(7).value, 42.5);
      assert.equal(row.getCell(8).value, 18.25);
      assert.equal(row.getCell(11).value, 5061000);
      foundHarvestValues = true;
    }
  });
  assert.equal(foundHeaderCols, true);
  assert.equal(foundHarvestValues, true);
});

test('suspended coop/keltan members preserve full farm datasets and export under Buku Pakar Sawit header', async () => {
  const fixture = buildFixtureInput();
  fixture.users = [
    ...fixture.users,
    {
      uid: 'u-suspended-agus',
      displayName: 'Agus Keltan',
      email: 'agus@example.com',
      role: 'farmer',
      approvalStatus: 'suspended',
      fullName: 'Agus Susanto',
      villageName: 'Desa Sukamaju',
      farmerGroup: 'KT-MAJU-01',
      rejectionReason: 'Menunggu pelunasan iuran kas bulanan koperasi.',
    },
  ];
  fixture.blocks = [
    ...fixture.blocks,
    {
      id: 'blk-agus-1',
      ownerUid: 'u-suspended-agus',
      farmer_name: 'Agus Susanto',
      village_name: 'Desa Sukamaju',
      farmer_group_code: 'KT-MAJU-01',
      treatment_cohort: 'DEMPLOT_PENDAMPINGAN',
      block_name: 'Blok Agus 1',
      area_ha: 2,
      planting_year: 2018,
      total_palms: 272,
      soil_type: 'pmk',
      topography: 'flat',
      seed_status: 'certified',
      center_lat: null,
      center_lng: null,
      created_at: '2026-04-01',
    },
  ];

  const dataset = buildFarmerExportDatasets(fixture);
  assert.equal(dataset.totals.suspendedFarmers, 1);
  const agus = dataset.farmers.find((f) => f.key === 'u-suspended-agus');
  assert.ok(agus);
  assert.equal(agus.blocks.length, 1);

  const csv = generateComprehensiveResearchCsv(fixture);
  assert.ok(csv.includes('BUKU PAKAR SAWIT'));
  assert.ok(csv.includes('Dibekukan (Iuran Kas)'));
});

