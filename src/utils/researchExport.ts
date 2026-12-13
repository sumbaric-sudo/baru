import {
  COHORT_LABELS,
  calculateBlockMetrics,
  type BlockMetrics,
} from './farmMetrics';
import {
  FERTILIZER_LABELS,
  calculateSmartPmhPlan,
  formatCustomNutrientsSummary,
} from './agronomyEngine';
import {
  SPREAD_OPTIONS,
  SYMPTOM_PROTOCOLS,
  ZONE_OPTIONS,
  resolveDiagnosticDisplay,
} from './diagnosticEngine';
import {
  mergeUsersWithBlockIdentities,
  type BlockIdentityFallback,
  type ManagedUserRecord,
  type UserApprovalStatus,
} from './approvalUtils';
import type {
  BlockProfile,
  CashbookCategory,
  CashbookEntry,
  DiagnosticGateTier,
  DiagnosticReport,
  FertilizationLog,
  HarvestLog,
  SeedStatus,
  SmartPmhPlan,
  SoilType,
  Topography,
} from '../types/agronomy';

export interface ResearchExportInput {
  users: ManagedUserRecord[];
  blocks: BlockProfile[];
  harvests: HarvestLog[];
  fertilizations: FertilizationLog[];
  cashbook: CashbookEntry[];
  diagnostics: DiagnosticReport[];
  exportedAtIso?: string;
}

export interface EnrichedBlockExport {
  block: BlockProfile;
  metrics: BlockMetrics;
  smartPlan: SmartPmhPlan;
}

export interface FarmerExportDataset {
  key: string;
  sheetName: string;
  user: ManagedUserRecord;
  blocks: EnrichedBlockExport[];
  harvests: Array<HarvestLog & { blockName: string }>;
  fertilizations: Array<FertilizationLog & { blockName: string }>;
  cashbook: Array<CashbookEntry & { blockName: string }>;
  diagnostics: Array<DiagnosticReport & { blockName: string }>;
  totals: {
    blockCount: number;
    totalAreaHa: number;
    totalHarvestKg: number;
    totalBunches: number;
    totalFertSacks: number;
    totalFertKg: number;
    totalIncomeIdr: number;
    totalExpenseIdr: number;
    netCashflowIdr: number;
    diagnosticCount: number;
  };
}

export interface ResearchWorkbookDataset {
  exportedAtIso: string;
  farmers: FarmerExportDataset[];
  totals: {
    totalFarmers: number;
    approvedFarmers: number;
    suspendedFarmers: number;
    pendingFarmers: number;
    rejectedFarmers: number;
    totalBlocks: number;
    totalAreaHa: number;
    totalHarvestLogs: number;
    totalHarvestKg: number;
    totalFertLogs: number;
    totalCashbookEntries: number;
    totalDiagnostics: number;
    totalIncomeIdr: number;
    totalExpenseIdr: number;
    netCashflowIdr: number;
  };
}

const SOIL_LABELS: Record<SoilType, string> = {
  mineral_fertile: 'Mineral Subur',
  pmk: 'Podsolik Merah Kuning (PMK)',
  sandy: 'Berpasir',
  peat: 'Gambut',
};

const TOPOGRAPHY_LABELS: Record<Topography, string> = {
  flat: 'Datar',
  undulating: 'Bergelombang',
  hilly: 'Berbukit',
};

const SEED_STATUS_LABELS: Record<SeedStatus, string> = {
  certified: 'Bibit Unggul Bersertifikat',
  non_certified: 'Non-Sertifikat / Asalan',
};

const APPROVAL_LABELS: Record<UserApprovalStatus, string> = {
  approved: 'Disetujui',
  suspended: 'Dibekukan (Iuran Kas)',
  pending: 'Menunggu Persetujuan',
  rejected: 'Ditolak',
};

const CASHBOOK_CATEGORY_LABELS: Record<CashbookCategory, string> = {
  harvest: 'Penjualan Panen TBS',
  fertilizer: 'Pembelian Pupuk',
  fertilizer_labor: 'Upah Aplikasi Pupuk',
  pesticide: 'Pestisida / Herbisida / PHT',
  harvest_labor: 'Upah Panen & Muat',
  planting_labor: 'Upah Tanam',
  maintenance: 'Perawatan Piringan / Pasar Pikul',
  transport: 'Transportasi & Langsir TBS',
};

const GATE_TIER_LABELS: Record<DiagnosticGateTier, string> = {
  LOCKED_SAFE_MODE: 'Mode Aman Terkunci (<50%)',
  PROVISIONAL_HYPOTHESIS: 'Hipotesis Awal (50–74%)',
  VERIFIED_FIELD_SCREENING: 'Skrining Lapang Terverifikasi (≥75%)',
};

function startsWithFormulaTrigger(str: string): boolean {
  if (!str) return false;
  const first = str[0];
  if (first === '\t' || first === '\r') return true;
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    const code = str.charCodeAt(i);
    if (code <= 0x20 || /\s/.test(ch)) {
      continue;
    }
    return ch === '=' || ch === '+' || ch === '-' || ch === '@';
  }
  return false;
}

export function sanitizeSpreadsheetText(val: unknown): string {
  if (val === null || val === undefined) return '';
  const raw = String(val);
  if (startsWithFormulaTrigger(raw)) {
    return `'${raw}`;
  }
  return raw;
}

export function sanitizeSpreadsheetCell(
  val: string | number | boolean | null | undefined
): string | number {
  if (val === null || val === undefined) return '';
  if (typeof val === 'number') {
    return Number.isFinite(val) ? val : 0;
  }
  if (typeof val === 'boolean') {
    return val ? 'Ya' : 'Tidak';
  }
  return sanitizeSpreadsheetText(val);
}

const RESERVED_SHEET_NAMES = new Set(['rekap semua petani']);

export function sanitizeExcelSheetBaseName(rawName: string): string {
  const cleaned = rawName
    .replace(/[\\/?*[\]:]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^'+|'+$/g, '')
    .trim();
  return cleaned || 'Petani';
}

export function assignUniqueSheetName(
  desiredName: string,
  usedLowerNames: Set<string>
): string {
  const maxLen = 31;
  const base = sanitizeExcelSheetBaseName(desiredName);
  let candidate = base.slice(0, maxLen).replace(/'+$/g, '').trim() || 'Petani';

  if (!usedLowerNames.has(candidate.toLowerCase())) {
    usedLowerNames.add(candidate.toLowerCase());
    return candidate;
  }

  let counter = 2;
  while (counter < 10000) {
    const suffix = ` (${counter})`;
    const allowedBaseLen = Math.max(1, maxLen - suffix.length);
    const trimmedBase = base.slice(0, allowedBaseLen).trim() || 'Petani';
    candidate = `${trimmedBase}${suffix}`;
    if (!usedLowerNames.has(candidate.toLowerCase())) {
      usedLowerNames.add(candidate.toLowerCase());
      return candidate;
    }
    counter++;
  }

  const fallback = `Petani_${Date.now().toString().slice(-6)}`.slice(0, maxLen);
  usedLowerNames.add(fallback.toLowerCase());
  return fallback;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function getZoneLabel(zone: DiagnosticReport['zone']): string {
  return ZONE_OPTIONS.find((z) => z.id === zone)?.label ?? zone;
}

function getSpreadLabel(spread: DiagnosticReport['spread_pattern']): string {
  return SPREAD_OPTIONS.find((s) => s.id === spread)?.label ?? spread;
}

function getSymptomBaseDescription(report: DiagnosticReport): string {
  return SYMPTOM_PROTOCOLS[report.symptom]?.visualDescription ?? report.symptom;
}

function formatIsoTimestampForDisplay(iso?: string | null): string {
  if (!iso) return '-';
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function buildFarmerExportDatasets(
  input: ResearchExportInput
): ResearchWorkbookDataset {
  const exportedAtIso = input.exportedAtIso ?? new Date().toISOString();

  const blockIdentities: BlockIdentityFallback[] = input.blocks
    .filter((b) => Boolean(b.ownerUid))
    .map((b) => ({
      ownerUid: b.ownerUid!,
      farmerName: b.farmer_name,
      villageName: b.village_name,
      farmerGroup: b.farmer_group_code,
      blockName: b.block_name,
      updatedAtIso: b.created_at,
    }));

  const mergedUsers = mergeUsersWithBlockIdentities(input.users, blockIdentities);
  const usersByKey = new Map<string, ManagedUserRecord>();
  for (const u of mergedUsers) {
    usersByKey.set(u.uid, u);
  }

  const blocksByOwnerKey = new Map<string, BlockProfile[]>();
  for (const blk of input.blocks) {
    let key: string;
    if (blk.ownerUid) {
      key = blk.ownerUid;
    } else {
      const normalizedName = blk.farmer_name.trim().toLowerCase() || blk.id;
      const matchingUser = mergedUsers.find(
        (u) =>
          (u.fullName && u.fullName.trim().toLowerCase() === normalizedName) ||
          u.displayName.trim().toLowerCase() === normalizedName
      );
      key = matchingUser ? matchingUser.uid : `local:${normalizedName}`;
    }

    if (!usersByKey.has(key)) {
      usersByKey.set(key, {
        uid: key,
        displayName: blk.farmer_name || 'Petani Lokal',
        email: null,
        role: 'farmer',
        approvalStatus: 'approved',
        fullName: blk.farmer_name || undefined,
        villageName: blk.village_name || undefined,
        farmerGroup: blk.farmer_group_code || undefined,
        createdAtIso: blk.created_at || undefined,
      });
    }

    const list = blocksByOwnerKey.get(key) ?? [];
    list.push(blk);
    blocksByOwnerKey.set(key, list);
  }

  const blockNameById = new Map<string, string>();
  for (const b of input.blocks) {
    blockNameById.set(b.id, b.block_name || b.id);
  }

  const harvestsByBlock = new Map<string, HarvestLog[]>();
  for (const h of input.harvests) {
    const arr = harvestsByBlock.get(h.block_id) ?? [];
    arr.push(h);
    harvestsByBlock.set(h.block_id, arr);
  }

  const fertsByBlock = new Map<string, FertilizationLog[]>();
  for (const f of input.fertilizations) {
    const arr = fertsByBlock.get(f.block_id) ?? [];
    arr.push(f);
    fertsByBlock.set(f.block_id, arr);
  }

  const cashByBlock = new Map<string, CashbookEntry[]>();
  for (const c of input.cashbook) {
    const arr = cashByBlock.get(c.block_id) ?? [];
    arr.push(c);
    cashByBlock.set(c.block_id, arr);
  }

  const diagsByBlock = new Map<string, DiagnosticReport[]>();
  for (const d of input.diagnostics) {
    const arr = diagsByBlock.get(d.block_id) ?? [];
    arr.push(d);
    diagsByBlock.set(d.block_id, arr);
  }

  // Sort farmers: those with blocks first, then approved -> pending -> rejected, then alphabetically by name
  const orderedUsers = Array.from(usersByKey.values()).sort((a, b) => {
    const aHasBlocks = (blocksByOwnerKey.get(a.uid)?.length ?? 0) > 0 ? 0 : 1;
    const bHasBlocks = (blocksByOwnerKey.get(b.uid)?.length ?? 0) > 0 ? 0 : 1;
    if (aHasBlocks !== bHasBlocks) return aHasBlocks - bHasBlocks;
    const statusOrder: Record<UserApprovalStatus, number> = {
      approved: 0,
      suspended: 1,
      pending: 2,
      rejected: 3,
    };
    const sDiff = statusOrder[a.approvalStatus] - statusOrder[b.approvalStatus];
    if (sDiff !== 0) return sDiff;
    const aName = (a.fullName || a.displayName || '').toLowerCase();
    const bName = (b.fullName || b.displayName || '').toLowerCase();
    return aName.localeCompare(bName);
  });

  const usedSheetNames = new Set<string>(RESERVED_SHEET_NAMES);

  const farmers: FarmerExportDataset[] = orderedUsers.map((user, idx) => {
    const farmerBlocks = [...(blocksByOwnerKey.get(user.uid) ?? [])].sort((a, b) =>
      a.block_name.localeCompare(b.block_name)
    );

    const enrichedBlocks: EnrichedBlockExport[] = farmerBlocks.map((block) => {
      const bHarvests = harvestsByBlock.get(block.id) ?? [];
      const bFerts = fertsByBlock.get(block.id) ?? [];
      const bCash = cashByBlock.get(block.id) ?? [];
      const bDiags = diagsByBlock.get(block.id) ?? [];
      const metrics = calculateBlockMetrics(block, bHarvests, bFerts, bCash, bDiags, {
        applyLabCorrection: Boolean(block.lab_correction),
      });
      const smartPlan = calculateSmartPmhPlan(block, {
        applyLabCorrection: Boolean(block.lab_correction),
        harvests: harvestsByBlock.get(block.id) ?? [],
      });
      return { block, metrics, smartPlan };
    });

    const farmerHarvests = farmerBlocks
      .flatMap((blk) =>
        (harvestsByBlock.get(blk.id) ?? []).map((h) => ({
          ...h,
          blockName: blk.block_name || blk.id,
        }))
      )
      .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));

    const farmerFertilizations = farmerBlocks
      .flatMap((blk) =>
        (fertsByBlock.get(blk.id) ?? []).map((f) => ({
          ...f,
          blockName: blk.block_name || blk.id,
        }))
      )
      .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));

    const farmerCashbook = farmerBlocks
      .flatMap((blk) =>
        (cashByBlock.get(blk.id) ?? []).map((c) => ({
          ...c,
          blockName: blk.block_name || blk.id,
        }))
      )
      .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));

    const farmerDiagnostics = farmerBlocks
      .flatMap((blk) =>
        (diagsByBlock.get(blk.id) ?? []).map((d) => ({
          ...d,
          blockName: blk.block_name || blk.id,
        }))
      )
      .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));

    const totalAreaHa = round2(farmerBlocks.reduce((s, b) => s + (Number(b.area_ha) || 0), 0));
    const totalHarvestKg = round2(
      farmerHarvests.reduce((s, h) => s + (Number(h.total_weight_kg) || 0), 0)
    );
    const totalBunches = farmerHarvests.reduce((s, h) => s + (Number(h.bunches_count) || 0), 0);
    const totalFertSacks = round2(
      farmerFertilizations.reduce((s, f) => s + (Number(f.sacks_used) || 0), 0)
    );
    const totalFertKg = round2(
      farmerFertilizations.reduce((s, f) => s + (Number(f.total_kg) || 0), 0)
    );
    const totalIncomeIdr = Math.round(
      farmerCashbook
        .filter((c) => c.type === 'income')
        .reduce((s, c) => s + (Number(c.amount_idr) || 0), 0)
    );
    const totalExpenseIdr = Math.round(
      farmerCashbook
        .filter((c) => c.type === 'expense')
        .reduce((s, c) => s + (Number(c.amount_idr) || 0), 0)
    );
    const netCashflowIdr = totalIncomeIdr - totalExpenseIdr;

    const rawPreferredName =
      user.fullName?.trim() ||
      farmerBlocks[0]?.farmer_name?.trim() ||
      user.displayName?.trim() ||
      user.email?.split('@')[0] ||
      `Petani_${idx + 1}`;
    const sheetName = assignUniqueSheetName(`${idx + 1}. ${rawPreferredName}`, usedSheetNames);

    return {
      key: user.uid,
      sheetName,
      user,
      blocks: enrichedBlocks,
      harvests: farmerHarvests,
      fertilizations: farmerFertilizations,
      cashbook: farmerCashbook,
      diagnostics: farmerDiagnostics,
      totals: {
        blockCount: enrichedBlocks.length,
        totalAreaHa,
        totalHarvestKg,
        totalBunches,
        totalFertSacks,
        totalFertKg,
        totalIncomeIdr,
        totalExpenseIdr,
        netCashflowIdr,
        diagnosticCount: farmerDiagnostics.length,
      },
    };
  });

  const totals = {
    totalFarmers: farmers.length,
    approvedFarmers: farmers.filter((f) => f.user.approvalStatus === 'approved').length,
    suspendedFarmers: farmers.filter((f) => f.user.approvalStatus === 'suspended').length,
    pendingFarmers: farmers.filter((f) => f.user.approvalStatus === 'pending').length,
    rejectedFarmers: farmers.filter((f) => f.user.approvalStatus === 'rejected').length,
    totalBlocks: farmers.reduce((s, f) => s + f.totals.blockCount, 0),
    totalAreaHa: round2(farmers.reduce((s, f) => s + f.totals.totalAreaHa, 0)),
    totalHarvestLogs: farmers.reduce((s, f) => s + f.harvests.length, 0),
    totalHarvestKg: round2(farmers.reduce((s, f) => s + f.totals.totalHarvestKg, 0)),
    totalFertLogs: farmers.reduce((s, f) => s + f.fertilizations.length, 0),
    totalCashbookEntries: farmers.reduce((s, f) => s + f.cashbook.length, 0),
    totalDiagnostics: farmers.reduce((s, f) => s + f.diagnostics.length, 0),
    totalIncomeIdr: farmers.reduce((s, f) => s + f.totals.totalIncomeIdr, 0),
    totalExpenseIdr: farmers.reduce((s, f) => s + f.totals.totalExpenseIdr, 0),
    netCashflowIdr: farmers.reduce((s, f) => s + f.totals.netCashflowIdr, 0),
  };

  return { exportedAtIso, farmers, totals };
}

function escapeCsvCellValue(val: string | number | boolean | null | undefined): string {
  const safe = sanitizeSpreadsheetCell(val);
  const str = String(safe);
  if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function generateComprehensiveResearchCsv(input: ResearchExportInput): string {
  const dataset = buildFarmerExportDatasets(input);
  const rows: Array<Array<string | number | boolean | null | undefined>> = [];

  rows.push(['DATASET PENELITIAN & PENGABDIAN MASYARAKAT - BUKU PAKAR SAWIT']);
  rows.push(['Tanggal Ekspor', formatIsoTimestampForDisplay(dataset.exportedAtIso)]);
  rows.push(['Total Petani / Akun', dataset.totals.totalFarmers]);
  rows.push(['Total Blok Kebun', dataset.totals.totalBlocks]);
  rows.push(['Total Luas Lahan (Ha)', dataset.totals.totalAreaHa]);
  rows.push([]);

  rows.push(['=== REKAPITULASI SELURUH PETANI ===']);
  rows.push([
    'No',
    'UID',
    'Nama_Lengkap',
    'Nama_Google',
    'Email',
    'Peran',
    'Status_Persetujuan',
    'Asal_Desa',
    'Kelompok_Tani',
    'Jumlah_Blok',
    'Total_Luas_Ha',
    'Total_Panen_Kg',
    'Total_Aplikasi_Pupuk',
    'Total_Transaksi_Kas',
    'Total_Pemeriksaan_Dokter_Sawit',
    'Total_Pemasukan_IDR',
    'Total_Pengeluaran_IDR',
    'Saldo_Bersih_IDR',
  ]);

  dataset.farmers.forEach((f, idx) => {
    rows.push([
      idx + 1,
      f.user.uid,
      f.user.fullName || f.blocks[0]?.block.farmer_name || f.user.displayName,
      f.user.displayName,
      f.user.email || '-',
      f.user.role === 'researcher' ? 'Peneliti / Admin' : 'Petani',
      APPROVAL_LABELS[f.user.approvalStatus],
      f.user.villageName || f.blocks[0]?.block.village_name || '-',
      f.user.farmerGroup || f.blocks[0]?.block.farmer_group_code || '-',
      f.totals.blockCount,
      f.totals.totalAreaHa,
      f.totals.totalHarvestKg,
      f.fertilizations.length,
      f.cashbook.length,
      f.diagnostics.length,
      f.totals.totalIncomeIdr,
      f.totals.totalExpenseIdr,
      f.totals.netCashflowIdr,
    ]);
  });

  for (const f of dataset.farmers) {
    const displayFarmerName =
      f.user.fullName || f.blocks[0]?.block.farmer_name || f.user.displayName;
    rows.push([]);
    rows.push([`=== DETAIL PETANI: ${displayFarmerName} (${f.user.uid}) ===`]);

    rows.push(['-- Tabel 1: Blok Kebun & Metrik Agronomi --']);
    rows.push([
      'ID_Blok',
      'Nama_Blok',
      'Desa',
      'Kelompok_Tani',
      'Perlakuan_Riset',
      'Luas_Ha',
      'Tahun_Tanam',
      'Total_Pokok',
      'Jenis_Tanah',
      'Topografi',
      'Status_Bibit',
      'Lat',
      'Lng',
      'Kelas_Lahan',
      'Target_Dosis_Presisi_Ton_Ha_Thn',
      'Realisasi_Ton_Ha_Thn',
      'BJR_Kg',
      'Kepatuhan_Pupuk_Persen',
      'HPP_Per_Kg_IDR',
      'Status_Kesehatan',
    ]);
    for (const { block, metrics } of f.blocks) {
      rows.push([
        block.id,
        block.block_name,
        block.village_name,
        block.farmer_group_code,
        COHORT_LABELS[block.treatment_cohort],
        block.area_ha,
        block.planting_year,
        block.total_palms,
        SOIL_LABELS[block.soil_type],
        TOPOGRAPHY_LABELS[block.topography],
        SEED_STATUS_LABELS[block.seed_status],
        block.center_lat ?? '',
        block.center_lng ?? '',
        metrics.landClass,
        metrics.targetYieldTonHaYr,
        metrics.annualizedProductivityTonHaYr,
        metrics.weightedAvgBjr,
        metrics.fertilizerCompliancePct,
        metrics.hppPerKgTbsIdr,
        `${metrics.healthStatus} - ${metrics.healthLabel}`,
      ]);
    }

    if (f.harvests.length > 0) {
      rows.push(['-- Tabel 2: Riwayat Panen TBS --']);
      rows.push([
        'ID_Panen',
        'Tanggal',
        'Nama_Blok',
        'Janjang',
        'Berat_Kg',
        'Potongan_Sortasi_Kg',
        'Brondolan_Kg',
        'BJR_Kg',
        'Harga_Per_Kg_IDR',
        'Pendapatan_IDR',
        'Rotasi_Hari',
        'Catatan',
      ]);
      for (const h of f.harvests) {
        rows.push([
          h.id,
          h.date,
          h.blockName,
          h.bunches_count,
          h.total_weight_kg,
          h.sorting_deduction_kg ?? 0,
          h.loose_fruit_kg ?? 0,
          h.bjr,
          h.price_per_kg_idr,
          h.gross_revenue_idr,
          h.rotation_days ?? '',
          h.notes ?? '',
        ]);
      }
    }

    if (f.fertilizations.length > 0) {
      rows.push(['-- Tabel 3: Riwayat Pemupukan --']);
      rows.push([
        'ID_Pemupukan',
        'Tanggal',
        'Nama_Blok',
        'Jenis_Pupuk',
        'Total_Kg',
        'Sak',
        'Fase_Split',
        'Biaya_Pupuk_IDR',
        'Upah_Aplikasi_IDR',
        'Total_Biaya_IDR',
        'Override_Risiko',
        'Catatan',
      ]);
      for (const fert of f.fertilizations) {
        const nutrientTag =
          fert.fertilizer_type === 'PUPUK_LAIN'
            ? formatCustomNutrientsSummary(fert.custom_nutrients)
            : '';
        const mergedNotes = [fert.notes ?? '', nutrientTag ? `Komposisi: ${nutrientTag}` : '']
          .filter(Boolean)
          .join(' | ');
        rows.push([
          fert.id,
          fert.date,
          fert.blockName,
          fert.fertilizer_type === 'PUPUK_LAIN' && fert.notes
            ? `Pupuk Lain (${fert.notes})`
            : FERTILIZER_LABELS[fert.fertilizer_type] || fert.fertilizer_type,
          fert.total_kg,
          fert.sacks_used,
          fert.split_phase,
          fert.fertilizer_cost_idr,
          fert.labor_cost_idr,
          fert.fertilizer_cost_idr + fert.labor_cost_idr,
          fert.risk_override_confirmed
            ? fert.risk_override_reason
              ? `Ya (${fert.risk_override_reason})`
              : 'Ya'
            : 'Tidak',
          mergedNotes,
        ]);
      }
    }

    if (f.cashbook.length > 0) {
      rows.push(['-- Tabel 4: Buku Kas Terstruktur --']);
      rows.push([
        'ID_Kas',
        'Tanggal',
        'Nama_Blok',
        'Tipe',
        'Kategori',
        'Deskripsi',
        'Nominal_IDR',
        'ID_Referensi',
      ]);
      for (const c of f.cashbook) {
        rows.push([
          c.id,
          c.date,
          c.blockName,
          c.type === 'income' ? 'Pemasukan' : 'Pengeluaran',
          CASHBOOK_CATEGORY_LABELS[c.category] || c.category,
          c.description,
          c.amount_idr,
          c.linked_ref_id ?? '',
        ]);
      }
    }

    if (f.diagnostics.length > 0) {
      rows.push(['-- Tabel 5: Pemeriksaan Dokter Sawit --']);
      rows.push([
        'ID_Diagnosis',
        'Tanggal',
        'Nama_Blok',
        'Modul',
        'Diagnosis',
        'Keparahan',
        'Zona_Pelepah',
        'Pola_Sebaran',
        'Skor_Bukti_Persen',
        'Tier_Keamanan',
        'Tanggal_Cek_Ulang',
        'Catatan',
        'Produk_Kimiawi',
        'Golongan_IRAC_FRAC',
        'Takaran_Tangki',
        'Status_Cek_Ulang',
        'Baris_Hotspot',
        'Pokok_Hotspot',
        'Status_Hotspot',
        'Koordinat_Hotspot',
      ]);
      for (const d of f.diagnostics) {
        const disp = resolveDiagnosticDisplay(d);
        rows.push([
          d.id,
          d.date,
          d.blockName,
          d.source_module === 'hara' ? 'Defisiensi Hara' : d.source_module === 'hama' ? 'Hama & Penyakit' : 'Skrining Umum',
          disp.title,
          disp.severityLevel === 'critical' ? 'Kritis' : 'Sedang',
          getZoneLabel(d.zone),
          getSpreadLabel(d.spread_pattern),
          d.evidence_score,
          GATE_TIER_LABELS[d.gate_tier] || d.gate_tier,
          d.recheck_date,
          d.notes ?? '',
          d.applied_chemical_brand ?? '',
          d.applied_moa_code ?? '',
          d.applied_tank_summary ?? '',
          d.follow_up_status === 'completed'
            ? 'Sudah Dicek'
            : d.follow_up_status === 'pending'
              ? 'Terjadwal'
              : '',
          d.hotspot_row ?? '',
          d.hotspot_palm ?? '',
          d.hotspot_status === 'controlled'
            ? 'Terkendali'
            : d.hotspot_status === 'treated'
              ? 'Dalam Penanganan'
              : d.hotspot_status === 'active'
                ? 'Aktif Menular'
                : '',
          d.hotspot_lat !== undefined && d.hotspot_lng !== undefined
            ? `${d.hotspot_lat}, ${d.hotspot_lng}`
            : '',
        ]);
      }
    }
  }

  // UTF-8 BOM helps Microsoft Excel recognize Indonesian UTF-8 characters properly
  return '\uFEFF' + rows.map((row) => row.map(escapeCsvCellValue).join(',')).join('\r\n');
}

const BORDER_THIN = {
  top: { style: 'thin' as const, color: { argb: 'FFD1D5DB' } },
  left: { style: 'thin' as const, color: { argb: 'FFD1D5DB' } },
  bottom: { style: 'thin' as const, color: { argb: 'FFD1D5DB' } },
  right: { style: 'thin' as const, color: { argb: 'FFD1D5DB' } },
};

type WorksheetLike = import('exceljs').Worksheet;
type RowLike = import('exceljs').Row;

function styleBannerRow(ws: WorksheetLike, row: RowLike, colCount: number, bgHex = 'FF1B4332') {
  if (colCount > 1) {
    ws.mergeCells(row.number, 1, row.number, colCount);
  }
  row.height = 28;
  const cell = row.getCell(1);
  cell.font = { name: 'Calibri', size: 13, bold: true, color: { argb: 'FFFFFFFF' } };
  cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bgHex } };
  cell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
}

function styleSectionTitleRow(ws: WorksheetLike, row: RowLike, colCount: number) {
  if (colCount > 1) {
    ws.mergeCells(row.number, 1, row.number, colCount);
  }
  row.height = 23;
  const cell = row.getCell(1);
  cell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
  cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF2D6A4F' } };
  cell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
}

function styleTableHeaderRow(row: RowLike, colCount: number) {
  row.height = 24;
  for (let c = 1; c <= colCount; c++) {
    const cell = row.getCell(c);
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF1B4332' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE8F3EE' } };
    cell.border = BORDER_THIN;
    cell.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };
  }
}

function styleDataRow(
  row: RowLike,
  colCount: number,
  isZebra: boolean,
  currencyCols: Set<number> = new Set(),
  decimalCols: Set<number> = new Set(),
  integerCols: Set<number> = new Set(),
  flexDecCols: Set<number> = new Set()
) {
  for (let c = 1; c <= colCount; c++) {
    const cell = row.getCell(c);
    cell.font = { name: 'Calibri', size: 10, color: { argb: 'FF0F172A' } };
    if (isZebra) {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
    }
    cell.border = BORDER_THIN;
    cell.alignment = {
      vertical: 'middle',
      horizontal:
        currencyCols.has(c) || decimalCols.has(c) || integerCols.has(c) || flexDecCols.has(c)
          ? 'right'
          : 'left',
      wrapText: true,
    };
    if (currencyCols.has(c) && typeof cell.value === 'number') {
      cell.numFmt = '#,##0';
    } else if (decimalCols.has(c) && typeof cell.value === 'number') {
      cell.numFmt = '0.00';
    } else if (flexDecCols.has(c) && typeof cell.value === 'number') {
      cell.numFmt = '#,##0.##';
    } else if (integerCols.has(c) && typeof cell.value === 'number') {
      cell.numFmt = '#,##0';
    }
  }
}

function styleTotalRow(
  row: RowLike,
  colCount: number,
  currencyCols: Set<number> = new Set(),
  decimalCols: Set<number> = new Set(),
  integerCols: Set<number> = new Set(),
  flexDecCols: Set<number> = new Set()
) {
  row.height = 22;
  for (let c = 1; c <= colCount; c++) {
    const cell = row.getCell(c);
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF1B4332' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFECFDF5' } };
    cell.border = BORDER_THIN;
    cell.alignment = {
      vertical: 'middle',
      horizontal:
        currencyCols.has(c) || decimalCols.has(c) || integerCols.has(c) || flexDecCols.has(c)
          ? 'right'
          : 'left',
    };
    if (currencyCols.has(c) && typeof cell.value === 'number') {
      cell.numFmt = '#,##0';
    } else if (decimalCols.has(c) && typeof cell.value === 'number') {
      cell.numFmt = '0.00';
    } else if (flexDecCols.has(c) && typeof cell.value === 'number') {
      cell.numFmt = '#,##0.##';
    } else if (integerCols.has(c) && typeof cell.value === 'number') {
      cell.numFmt = '#,##0';
    }
  }
}

function addEmptyNoticeRow(ws: WorksheetLike, message: string, colCount: number) {
  const r = ws.addRow([sanitizeSpreadsheetText(message)]);
  if (colCount > 1) {
    ws.mergeCells(r.number, 1, r.number, colCount);
  }
  r.height = 20;
  for (let c = 1; c <= colCount; c++) {
    const cell = r.getCell(c);
    cell.font = { name: 'Calibri', size: 10, italic: true, color: { argb: 'FF64748B' } };
    cell.border = BORDER_THIN;
    cell.alignment = { vertical: 'middle', horizontal: 'left' };
  }
}

function autoFitSheetColumns(ws: WorksheetLike, minWidth = 12, maxWidth = 42) {
  const widths = new Map<number, number>();
  ws.eachRow((row) => {
    // Skip merged full-width banners/section headers so they don't bloat col 1 width
    const c1 = row.getCell(1);
    if (c1.isMerged) return;
    row.eachCell({ includeEmpty: false }, (cell, colNumber) => {
      const val = cell.value;
      const text = val === null || val === undefined ? '' : String(val);
      const len = text.length + 3;
      const prev = widths.get(colNumber) ?? minWidth;
      widths.set(colNumber, Math.max(prev, Math.min(maxWidth, len)));
    });
  });

  ws.columns.forEach((col, index) => {
    const colNum = index + 1;
    col.width = Math.max(minWidth, Math.min(maxWidth, widths.get(colNum) ?? minWidth));
  });
}

export async function generateResearchExcelWorkbookBuffer(
  input: ResearchExportInput
): Promise<Uint8Array> {
  const excelModule = await import('exceljs');
  const ExcelJS =
    (excelModule as unknown as { default?: typeof import('exceljs') }).default?.Workbook
      ? (excelModule as unknown as { default: typeof import('exceljs') }).default
      : excelModule;
  const dataset = buildFarmerExportDatasets(input);

  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Buku Pakar Sawit';
  workbook.created = new Date(dataset.exportedAtIso);

  // =========================================================================
  // SHEET 1: REKAP SEMUA PETANI (PROGRAM OVERVIEW & DIRECTORY)
  // =========================================================================
  const overviewWs = workbook.addWorksheet('Rekap Semua Petani', {
    views: [{ state: 'frozen', ySplit: 1 }],
  });

  const overviewTitle = overviewWs.addRow([
    'DATASET PENELITIAN & PENGABDIAN MASYARAKAT — BUKU PAKAR SAWIT (REKAP LINTAS PETANI)',
  ]);
  styleBannerRow(overviewWs, overviewTitle, 19);

  overviewWs.addRow([
    'Waktu Ekspor',
    formatIsoTimestampForDisplay(dataset.exportedAtIso),
    'Total Petani/Akun',
    dataset.totals.totalFarmers,
    'Disetujui',
    dataset.totals.approvedFarmers,
    'Dibekukan',
    dataset.totals.suspendedFarmers,
    'Menunggu',
    dataset.totals.pendingFarmers,
    'Ditolak',
    dataset.totals.rejectedFarmers,
  ]);
  overviewWs.addRow([
    'Total Blok Kebun',
    dataset.totals.totalBlocks,
    'Total Luas (Ha)',
    dataset.totals.totalAreaHa,
    'Total Catatan Panen',
    dataset.totals.totalHarvestLogs,
    'Total Catatan Pupuk',
    dataset.totals.totalFertLogs,
    'Total Kas & Dokter',
    dataset.totals.totalCashbookEntries + dataset.totals.totalDiagnostics,
  ]);
  overviewWs.addRow([]);

  const ovSec1 = overviewWs.addRow([
    'TABEL A: DAFTAR SELURUH PETANI & AKUN TERDAFTAR (1 SHEET DETAIL PER PETANI)',
  ]);
  styleSectionTitleRow(overviewWs, ovSec1, 19);

  const ovHeaders1 = [
    'No',
    'Nama Sheet Petani',
    'UID Akun',
    'Nama Lengkap / Petani',
    'Nama Akun Google',
    'Email',
    'Peran',
    'Status Persetujuan',
    'Asal Desa',
    'Kelompok Tani',
    'Jumlah Blok',
    'Total Luas (Ha)',
    'Total Berat Panen (Kg)',
    'Jumlah Janjang',
    'Aplikasi Pupuk (Kali)',
    'Transaksi Kas (Kali)',
    'Pemeriksaan Dokter (Kali)',
    'Total Pemasukan (IDR)',
    'Total Pengeluaran (IDR)',
  ];
  const ovHeaderRow1 = overviewWs.addRow(ovHeaders1);
  styleTableHeaderRow(ovHeaderRow1, ovHeaders1.length);

  const ovIntCols = new Set([1, 11, 14, 15, 16, 17]);
  const ovDecCols = new Set([12, 13]);
  const ovCurCols = new Set([18, 19]);

  if (dataset.farmers.length === 0) {
    addEmptyNoticeRow(overviewWs, 'Belum ada data pengguna atau petani yang terdaftar.', ovHeaders1.length);
  } else {
    dataset.farmers.forEach((f, idx) => {
      const displayFarmer =
        f.user.fullName || f.blocks[0]?.block.farmer_name || f.user.displayName;
      const r = overviewWs.addRow(
        [
          idx + 1,
          f.sheetName,
          f.user.uid,
          displayFarmer,
          f.user.displayName,
          f.user.email || '-',
          f.user.role === 'researcher' ? 'Peneliti / Admin' : 'Petani',
          APPROVAL_LABELS[f.user.approvalStatus],
          f.user.villageName || f.blocks[0]?.block.village_name || '-',
          f.user.farmerGroup || f.blocks[0]?.block.farmer_group_code || '-',
          f.totals.blockCount,
          f.totals.totalAreaHa,
          f.totals.totalHarvestKg,
          f.totals.totalBunches,
          f.fertilizations.length,
          f.cashbook.length,
          f.diagnostics.length,
          f.totals.totalIncomeIdr,
          f.totals.totalExpenseIdr,
        ].map(sanitizeSpreadsheetCell)
      );
      styleDataRow(r, ovHeaders1.length, idx % 2 === 1, ovCurCols, ovDecCols, ovIntCols);
    });

    const ovTotal = overviewWs.addRow(
      [
        'TOTAL',
        `${dataset.totals.totalFarmers} Sheet Petani`,
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        dataset.totals.totalBlocks,
        dataset.totals.totalAreaHa,
        dataset.totals.totalHarvestKg,
        dataset.farmers.reduce((s, f) => s + f.totals.totalBunches, 0),
        dataset.totals.totalFertLogs,
        dataset.totals.totalCashbookEntries,
        dataset.totals.totalDiagnostics,
        dataset.totals.totalIncomeIdr,
        dataset.totals.totalExpenseIdr,
      ].map(sanitizeSpreadsheetCell)
    );
    styleTotalRow(ovTotal, ovHeaders1.length, ovCurCols, ovDecCols, ovIntCols);
  }

  overviewWs.addRow([]);

  const ovSec2 = overviewWs.addRow(['TABEL B: RINGKASAN SELURUH BLOK KEBUN BINAAN']);
  styleSectionTitleRow(overviewWs, ovSec2, 16);

  const ovHeaders2 = [
    'ID Blok',
    'Nama Sheet Petani',
    'Nama Petani',
    'Nama Blok',
    'Desa',
    'Kode Kelompok',
    'Perlakuan Riset',
    'Luas (Ha)',
    'Kelas Lahan',
    'Target Dosis Presisi (t/ha/thn)',
    'Realisasi (t/ha/thn)',
    'BJR (kg)',
    'Kepatuhan Pupuk (%)',
    'Total Pemasukan (IDR)',
    'Total Pengeluaran (IDR)',
    'Status Kesehatan',
  ];
  const ovHeaderRow2 = overviewWs.addRow(ovHeaders2);
  styleTableHeaderRow(ovHeaderRow2, ovHeaders2.length);

  const allEnrichedBlocks = dataset.farmers.flatMap((f) =>
    f.blocks.map((b) => ({ farmer: f, ...b }))
  );

  if (allEnrichedBlocks.length === 0) {
    addEmptyNoticeRow(overviewWs, 'Belum ada blok kebun terdaftar.', ovHeaders2.length);
  } else {
    allEnrichedBlocks.forEach(({ farmer, block, metrics }, idx) => {
      const r = overviewWs.addRow(
        [
          block.id,
          farmer.sheetName,
          block.farmer_name,
          block.block_name,
          block.village_name,
          block.farmer_group_code,
          COHORT_LABELS[block.treatment_cohort],
          block.area_ha,
          metrics.landClass,
          metrics.targetYieldTonHaYr,
          metrics.annualizedProductivityTonHaYr,
          metrics.weightedAvgBjr,
          metrics.fertilizerCompliancePct,
          metrics.totalIncomeIdr,
          metrics.totalExpenseIdr,
          `${metrics.healthStatus} · ${metrics.healthLabel}`,
        ].map(sanitizeSpreadsheetCell)
      );
      styleDataRow(
        r,
        ovHeaders2.length,
        idx % 2 === 1,
        new Set([14, 15]),
        new Set([8, 10, 11, 12]),
        new Set([13])
      );
    });
  }

  autoFitSheetColumns(overviewWs, 12, 38);

  // =========================================================================
  // SHEETS 2..N: ONE DEDICATED SHEET PER FARMER WITH 7 CATEGORIZED TABLES
  // =========================================================================
  for (const farmer of dataset.farmers) {
    const ws = workbook.addWorksheet(farmer.sheetName);
    const farmerDisplay =
      farmer.user.fullName ||
      farmer.blocks[0]?.block.farmer_name ||
      farmer.user.displayName;

    const titleRow = ws.addRow([
      sanitizeSpreadsheetText(
        `LAPORAN LENGKAP PETANI: ${farmerDisplay.toUpperCase()} (${farmer.user.email || farmer.user.uid})`
      ),
    ]);
    styleBannerRow(ws, titleRow, 18);

    ws.addRow([
      'Tanggal Ekspor',
      formatIsoTimestampForDisplay(dataset.exportedAtIso),
      'Total Blok',
      farmer.totals.blockCount,
      'Total Luas (Ha)',
      farmer.totals.totalAreaHa,
      'Saldo Bersih Kas (IDR)',
      farmer.totals.netCashflowIdr,
    ]);
    ws.addRow([]);

    // -----------------------------------------------------------------------
    // TABEL 1: IDENTITAS AKUN & PROFIL PETANI
    // -----------------------------------------------------------------------
    const t1HeaderBanner = ws.addRow(['TABEL 1: IDENTITAS AKUN & PROFIL PETANI']);
    styleSectionTitleRow(ws, t1HeaderBanner, 13);

    const t1Cols = [
      'UID Akun',
      'Nama Lengkap',
      'Nama Akun Google',
      'Email Google',
      'Asal Desa',
      'Kelompok Tani',
      'Peran Akun',
      'Status Persetujuan',
      'Tanggal Daftar',
      'Tanggal Disetujui',
      'Terakhir Diperbarui',
      'Alasan Penolakan (Jika Ada)',
      'Ringkasan Aktivitas (Blok/Panen/Pupuk/Kas/Dokter)',
    ];
    styleTableHeaderRow(ws.addRow(t1Cols), t1Cols.length);

    const u = farmer.user;
    const t1Data = ws.addRow(
      [
        u.uid,
        u.fullName || farmer.blocks[0]?.block.farmer_name || '-',
        u.displayName,
        u.email || '-',
        u.villageName || farmer.blocks[0]?.block.village_name || '-',
        u.farmerGroup || farmer.blocks[0]?.block.farmer_group_code || '-',
        u.role === 'researcher' ? 'Peneliti / Admin' : 'Petani Binaan',
        APPROVAL_LABELS[u.approvalStatus],
        formatIsoTimestampForDisplay(u.createdAtIso),
        formatIsoTimestampForDisplay(u.approvedAtIso),
        formatIsoTimestampForDisplay(u.updatedAtIso),
        u.rejectionReason || '-',
        `${farmer.totals.blockCount} blok / ${farmer.harvests.length} panen / ${farmer.fertilizations.length} pupuk / ${farmer.cashbook.length} kas / ${farmer.diagnostics.length} dokter`,
      ].map(sanitizeSpreadsheetCell)
    );
    styleDataRow(t1Data, t1Cols.length, false);
    ws.addRow([]);

    // -----------------------------------------------------------------------
    // TABEL 2: DAFTAR BLOK KEBUN & METRIK AGRONOMI-EKONOMI
    // -----------------------------------------------------------------------
    const t2Cols = [
      'ID Blok',
      'Nama Blok',
      'Nama Pemilik di Blok',
      'Desa',
      'Kode Kelompok',
      'Perlakuan Riset',
      'Luas (Ha)',
      'Tahun Tanam',
      'Umur (Thn)',
      'Total Pokok',
      'Kerapatan SPH',
      'Jenis Tanah',
      'Topografi',
      'Status Bibit',
      'Lintang (Lat)',
      'Bujur (Lng)',
      'LSU N (%)',
      'LSU P (%)',
      'LSU K (%)',
      'LSU Mg (%)',
      'SSU pH Tanah',
      'Kelas Lahan',
      'Target Dosis Presisi (t/ha/thn)',
      'Realisasi (t/ha/thn)',
      'Total Panen (Kg)',
      'BJR Rata2 (Kg)',
      'Kepatuhan Pupuk (%)',
      'Total Pemasukan (IDR)',
      'Total Pengeluaran (IDR)',
      'Kas Bersih (IDR)',
      'HPP/Kg TBS (IDR)',
      'Status Kesehatan Blok',
      'Tanggal Buat Blok',
    ];
    const t2Banner = ws.addRow(['TABEL 2: DAFTAR BLOK KEBUN, DATA LAB & METRIK KINERJA']);
    styleSectionTitleRow(ws, t2Banner, t2Cols.length);
    styleTableHeaderRow(ws.addRow(t2Cols), t2Cols.length);

    if (farmer.blocks.length === 0) {
      addEmptyNoticeRow(ws, 'Petani ini belum mendaftarkan blok kebun.', t2Cols.length);
    } else {
      const t2Cur = new Set([28, 29, 30, 31]);
      const t2Dec = new Set([7, 15, 16, 17, 18, 19, 20, 21, 23, 24, 25, 26]);
      const t2Int = new Set([8, 9, 10, 11, 27]);
      farmer.blocks.forEach(({ block, metrics, smartPlan }, idx) => {
        const r = ws.addRow(
          [
            block.id,
            block.block_name,
            block.farmer_name,
            block.village_name,
            block.farmer_group_code,
            COHORT_LABELS[block.treatment_cohort],
            block.area_ha,
            block.planting_year,
            smartPlan.ageYears,
            block.total_palms,
            smartPlan.sph,
            SOIL_LABELS[block.soil_type],
            TOPOGRAPHY_LABELS[block.topography],
            SEED_STATUS_LABELS[block.seed_status],
            block.center_lat ?? '',
            block.center_lng ?? '',
            block.lab_correction?.lsuNPercent ?? '',
            block.lab_correction?.lsuPPercent ?? '',
            block.lab_correction?.lsuKPercent ?? '',
            block.lab_correction?.lsuMgPercent ?? '',
            block.lab_correction?.ssuPh ?? '',
            metrics.landClass,
            metrics.targetYieldTonHaYr,
            metrics.annualizedProductivityTonHaYr,
            metrics.totalHarvestWeightKg,
            metrics.weightedAvgBjr,
            metrics.fertilizerCompliancePct,
            metrics.totalIncomeIdr,
            metrics.totalExpenseIdr,
            metrics.netCashflowIdr,
            metrics.hppPerKgTbsIdr,
            `${metrics.healthStatus} · ${metrics.healthLabel}`,
            block.created_at,
          ].map(sanitizeSpreadsheetCell)
        );
        styleDataRow(r, t2Cols.length, idx % 2 === 1, t2Cur, t2Dec, t2Int);
      });
    }
    ws.addRow([]);

    // -----------------------------------------------------------------------
    // TABEL 3: REKOMENDASI DOSIS PRESISI PUPUK PER BLOK
    // -----------------------------------------------------------------------
    const t3Cols = [
      'ID Blok',
      'Nama Blok',
      'Kelas Lahan',
      'Kelompok Umur',
      'Kalibrasi Bibit',
      'Frekuensi Split/Thn',
      'Jenis Pupuk Rekomendasi',
      'Dosis (Kg/Pokok/Thn)',
      'Dosis (Kg/Pokok/Aplikasi)',
      'Total Kebutuhan (Kg/Thn)',
      'Total Sak/Thn',
      'Sak/Aplikasi',
      'Berat/Sak (Kg)',
      'Estimasi Harga/Kg (IDR)',
      'Catatan Koreksi Lab & Antagonisme',
    ];
    const t3Banner = ws.addRow(['TABEL 3: REKOMENDASI DOSIS PRESISI PUPUK PER BLOK']);
    styleSectionTitleRow(ws, t3Banner, t3Cols.length);
    styleTableHeaderRow(ws.addRow(t3Cols), t3Cols.length);

    const doseRows = farmer.blocks.flatMap(({ block, smartPlan }) =>
      smartPlan.doses.map((dose) => ({ block, smartPlan, dose }))
    );
    if (doseRows.length === 0) {
      addEmptyNoticeRow(
        ws,
        'Belum ada rekomendasi Dosis Presisi karena petani belum memiliki blok kebun.',
        t3Cols.length
      );
    } else {
      doseRows.forEach(({ block, smartPlan, dose }, idx) => {
        const labNotes = [
          ...smartPlan.antagonismAlerts,
          ...smartPlan.labAdjustmentNotes,
          smartPlan.isHypotheticalBlanket
            ? 'Kalibrasi bibit non-sertifikat (0,75x)'
            : 'Kalibrasi standar bibit unggul (1,0x)',
        ].join(' | ');
        const r = ws.addRow(
          [
            block.id,
            block.block_name,
            smartPlan.landClass,
            smartPlan.ageLabel,
            `${Math.round(smartPlan.calibrationFactor * 100)}%`,
            `${smartPlan.splitsPerYear}x/thn`,
            dose.name,
            dose.kgPerPalmPerYear,
            dose.kgPerApplication,
            dose.totalKgYear,
            dose.totalSacksYear,
            dose.sacksPerApplication,
            dose.sackWeightKg,
            dose.estimatedUnitCostIdr,
            labNotes,
          ].map(sanitizeSpreadsheetCell)
        );
        styleDataRow(
          r,
          t3Cols.length,
          idx % 2 === 1,
          new Set([14]),
          new Set([8, 9, 10]),
          new Set([13]),
          new Set([11, 12])
        );
      });
    }
    ws.addRow([]);

    // -----------------------------------------------------------------------
    // TABEL 4: RIWAYAT PANEN TBS
    // -----------------------------------------------------------------------
    const t4Cols = [
      'ID Panen',
      'Tanggal Panen',
      'ID Blok',
      'Nama Blok',
      'Jumlah Janjang',
      'Berat Total TBS (Kg)',
      'Potongan Sortasi (Kg)',
      'Brondolan (Kg)',
      'BJR (Kg/Janjang)',
      'Harga TBS/Kg (IDR)',
      'Pendapatan Bersih (IDR)',
      'Rotasi Panen (Hari)',
      'Catatan Panen',
    ];
    const t4Banner = ws.addRow(['TABEL 4: RIWAYAT PANEN TANDAN BUAH SEGAR (TBS)']);
    styleSectionTitleRow(ws, t4Banner, t4Cols.length);
    styleTableHeaderRow(ws.addRow(t4Cols), t4Cols.length);

    if (farmer.harvests.length === 0) {
      addEmptyNoticeRow(ws, 'Belum ada catatan realisasi panen TBS.', t4Cols.length);
    } else {
      const t4Cur = new Set([10, 11]);
      const t4Dec = new Set([6, 7, 8, 9]);
      const t4Int = new Set([5, 12]);
      farmer.harvests.forEach((h, idx) => {
        const r = ws.addRow(
          [
            h.id,
            h.date,
            h.block_id,
            h.blockName,
            h.bunches_count,
            h.total_weight_kg,
            h.sorting_deduction_kg ?? 0,
            h.loose_fruit_kg ?? 0,
            h.bjr,
            h.price_per_kg_idr,
            h.gross_revenue_idr,
            h.rotation_days ?? '',
            h.notes ?? '',
          ].map(sanitizeSpreadsheetCell)
        );
        styleDataRow(r, t4Cols.length, idx % 2 === 1, t4Cur, t4Dec, t4Int);
      });

      const totalRevenue = farmer.harvests.reduce(
        (s, h) => s + (Number(h.gross_revenue_idr) || 0),
        0
      );
      const totalDeduction = round2(
        farmer.harvests.reduce((s, h) => s + (Number(h.sorting_deduction_kg) || 0), 0)
      );
      const totalLooseFruit = round2(
        farmer.harvests.reduce((s, h) => s + (Number(h.loose_fruit_kg) || 0), 0)
      );
      const avgBjr =
        farmer.totals.totalBunches > 0
          ? round2(farmer.totals.totalHarvestKg / farmer.totals.totalBunches)
          : 0;
      const totHarvestRow = ws.addRow(
        [
          'TOTAL',
          `${farmer.harvests.length} transaksi`,
          '',
          '',
          farmer.totals.totalBunches,
          farmer.totals.totalHarvestKg,
          totalDeduction,
          totalLooseFruit,
          avgBjr,
          '',
          totalRevenue,
          '',
          '',
        ].map(sanitizeSpreadsheetCell)
      );
      styleTotalRow(totHarvestRow, t4Cols.length, t4Cur, t4Dec, t4Int);
    }
    ws.addRow([]);

    // -----------------------------------------------------------------------
    // TABEL 5: RIWAYAT REALISASI PEMUPUKAN
    // -----------------------------------------------------------------------
    const t5Cols = [
      'ID Pemupukan',
      'Tanggal Aplikasi',
      'ID Blok',
      'Nama Blok',
      'Kode Pupuk',
      'Jenis Pupuk',
      'Berat Total (Kg)',
      'Jumlah Sak',
      'Fase / Split Aplikasi',
      'Biaya Pupuk (IDR)',
      'Upah Aplikasi (IDR)',
      'Total Biaya (IDR)',
      'Override Risiko Jeda',
      'Catatan Pemupukan',
    ];
    const t5Banner = ws.addRow(['TABEL 5: RIWAYAT REALISASI PEMUPUKAN BLOK']);
    styleSectionTitleRow(ws, t5Banner, t5Cols.length);
    styleTableHeaderRow(ws.addRow(t5Cols), t5Cols.length);

    if (farmer.fertilizations.length === 0) {
      addEmptyNoticeRow(ws, 'Belum ada catatan realisasi pemupukan.', t5Cols.length);
    } else {
      const t5Cur = new Set([10, 11, 12]);
      const t5Dec = new Set([7]);
      const t5Int = new Set<number>();
      const t5FlexDec = new Set([8]);
      farmer.fertilizations.forEach((f, idx) => {
        const totalCost = (Number(f.fertilizer_cost_idr) || 0) + (Number(f.labor_cost_idr) || 0);
        const fertLabel =
          f.fertilizer_type === 'PUPUK_LAIN' && f.notes
            ? `Pupuk Lain (${f.notes})`
            : FERTILIZER_LABELS[f.fertilizer_type] || f.fertilizer_type;
        const nutrientTag =
          f.fertilizer_type === 'PUPUK_LAIN'
            ? formatCustomNutrientsSummary(f.custom_nutrients)
            : '';
        const mergedNotes = [f.notes ?? '', nutrientTag ? `Komposisi: ${nutrientTag}` : '']
          .filter(Boolean)
          .join(' | ');
        const overrideLabel = f.risk_override_confirmed
          ? f.risk_override_reason
            ? `Ya (${f.risk_override_reason})`
            : 'Ya (Dikonfirmasi)'
          : 'Tidak';
        const r = ws.addRow(
          [
            f.id,
            f.date,
            f.block_id,
            f.blockName,
            f.fertilizer_type,
            fertLabel,
            f.total_kg,
            f.sacks_used,
            f.split_phase,
            f.fertilizer_cost_idr,
            f.labor_cost_idr,
            totalCost,
            overrideLabel,
            mergedNotes,
          ].map(sanitizeSpreadsheetCell)
        );
        styleDataRow(r, t5Cols.length, idx % 2 === 1, t5Cur, t5Dec, t5Int, t5FlexDec);
      });

      const sumFertCost = farmer.fertilizations.reduce(
        (s, f) => s + (Number(f.fertilizer_cost_idr) || 0),
        0
      );
      const sumLaborCost = farmer.fertilizations.reduce(
        (s, f) => s + (Number(f.labor_cost_idr) || 0),
        0
      );
      const totFertRow = ws.addRow(
        [
          'TOTAL',
          `${farmer.fertilizations.length} aplikasi`,
          '',
          '',
          '',
          '',
          farmer.totals.totalFertKg,
          farmer.totals.totalFertSacks,
          '',
          sumFertCost,
          sumLaborCost,
          sumFertCost + sumLaborCost,
          '',
          '',
        ].map(sanitizeSpreadsheetCell)
      );
      styleTotalRow(totFertRow, t5Cols.length, t5Cur, t5Dec, t5Int, t5FlexDec);
    }
    ws.addRow([]);

    // -----------------------------------------------------------------------
    // TABEL 6: BUKU KAS TERSTRUKTUR (PEMASUKAN & PENGELUARAN)
    // -----------------------------------------------------------------------
    const t6Cols = [
      'ID Transaksi',
      'Tanggal',
      'ID Blok',
      'Nama Blok',
      'Jenis Arus Kas',
      'Kategori',
      'Deskripsi Transaksi',
      'Nominal (IDR)',
      'ID Referensi Terkait',
    ];
    const t6Banner = ws.addRow(['TABEL 6: BUKU KAS TERSTRUKTUR (PEMASUKAN & PENGELUARAN)']);
    styleSectionTitleRow(ws, t6Banner, t6Cols.length);
    styleTableHeaderRow(ws.addRow(t6Cols), t6Cols.length);

    if (farmer.cashbook.length === 0) {
      addEmptyNoticeRow(ws, 'Belum ada transaksi di buku kas kebun.', t6Cols.length);
    } else {
      const t6Cur = new Set([8]);
      farmer.cashbook.forEach((c, idx) => {
        const r = ws.addRow(
          [
            c.id,
            c.date,
            c.block_id,
            c.blockName,
            c.type === 'income' ? 'Pemasukan' : 'Pengeluaran',
            CASHBOOK_CATEGORY_LABELS[c.category] || c.category,
            c.description,
            c.amount_idr,
            c.linked_ref_id ?? '-',
          ].map(sanitizeSpreadsheetCell)
        );
        styleDataRow(r, t6Cols.length, idx % 2 === 1, t6Cur);
      });

      const rIncome = ws.addRow(
        ['SUBTOTAL PEMASUKAN', '', '', '', 'Pemasukan', '', '', farmer.totals.totalIncomeIdr, ''].map(
          sanitizeSpreadsheetCell
        )
      );
      styleTotalRow(rIncome, t6Cols.length, t6Cur);

      const rExpense = ws.addRow(
        [
          'SUBTOTAL PENGELUARAN',
          '',
          '',
          '',
          'Pengeluaran',
          '',
          '',
          farmer.totals.totalExpenseIdr,
          '',
        ].map(sanitizeSpreadsheetCell)
      );
      styleTotalRow(rExpense, t6Cols.length, t6Cur);

      const rNet = ws.addRow(
        [
          'SALDO KAS BERSIH',
          '',
          '',
          '',
          'Pemasukan - Pengeluaran',
          '',
          '',
          farmer.totals.netCashflowIdr,
          '',
        ].map(sanitizeSpreadsheetCell)
      );
      styleTotalRow(rNet, t6Cols.length, t6Cur);
    }
    ws.addRow([]);

    // -----------------------------------------------------------------------
    // TABEL 7: RIWAYAT PEMERIKSAAN DOKTER SAWIT (HARA & OPT)
    // -----------------------------------------------------------------------
    const t7Cols = [
      'ID Laporan',
      'Tanggal Pemeriksaan',
      'ID Blok',
      'Nama Blok',
      'Modul Sumber',
      'Kode Kondisi',
      'Diagnosis / Kondisi',
      'Tingkat Keparahan',
      'Zona Pelepah',
      'Gejala Utama',
      'Pola Sebaran',
      'Foto GPS Tersedia',
      'Koordinat Foto',
      'Riwayat Pupuk 12 Bln',
      'Cek Diferensial Terverifikasi',
      'Skor Bukti (%)',
      'Tier Gerbang Keamanan',
      'Tanggal Cek Ulang',
      'Catatan Lapangan',
      'Produk Kimiawi',
      'Golongan IRAC/FRAC',
      'Takaran Tangki',
      'Status Cek Ulang',
      'Baris Hotspot',
      'Pokok Hotspot',
      'Status Hotspot',
      'Koordinat GPS Hotspot',
    ];
    const t7Banner = ws.addRow(['TABEL 7: RIWAYAT PEMERIKSAAN DOKTER SAWIT (HARA & OPT)']);
    styleSectionTitleRow(ws, t7Banner, t7Cols.length);
    styleTableHeaderRow(ws.addRow(t7Cols), t7Cols.length);

    if (farmer.diagnostics.length === 0) {
      addEmptyNoticeRow(
        ws,
        'Belum ada riwayat pemeriksaan Dokter Sawit pada blok petani ini.',
        t7Cols.length
      );
    } else {
      farmer.diagnostics.forEach((d, idx) => {
        const disp = resolveDiagnosticDisplay(d);
        const r = ws.addRow(
          [
            d.id,
            d.date,
            d.block_id,
            d.blockName,
            d.source_module === 'hara'
              ? 'Defisiensi Hara'
              : d.source_module === 'hama'
              ? 'Hama & Penyakit (OPT)'
              : 'Skrining Umum',
            d.condition_code || d.symptom,
            disp.title,
            disp.severityLevel === 'critical' ? 'Kritis' : 'Sedang',
            getZoneLabel(d.zone),
            getSymptomBaseDescription(d),
            getSpreadLabel(d.spread_pattern),
            d.has_gps_photo ? 'Ya' : 'Tidak',
            d.photo_coords || '-',
            d.has_fertilizer_history_12m ? 'Ya' : 'Tidak',
            d.differential_checks_verified.length > 0
              ? d.differential_checks_verified.join('; ')
              : '-',
            d.evidence_score,
            GATE_TIER_LABELS[d.gate_tier] || d.gate_tier,
            d.recheck_date,
            d.notes ?? '',
            d.applied_chemical_brand ?? '-',
            d.applied_moa_code ?? '-',
            d.applied_tank_summary ?? '-',
            d.follow_up_status === 'completed'
              ? 'Sudah Dicek'
              : d.follow_up_status === 'pending'
                ? 'Terjadwal'
                : '-',
            d.hotspot_row ?? '-',
            d.hotspot_palm ?? '-',
            d.hotspot_status === 'controlled'
              ? 'Terkendali'
              : d.hotspot_status === 'treated'
                ? 'Dalam Penanganan'
                : d.hotspot_status === 'active'
                  ? 'Aktif Menular'
                  : '-',
            d.hotspot_lat !== undefined && d.hotspot_lng !== undefined
              ? `${d.hotspot_lat}, ${d.hotspot_lng}`
              : '-',
          ].map(sanitizeSpreadsheetCell)
        );
        styleDataRow(r, t7Cols.length, idx % 2 === 1, new Set(), new Set(), new Set([16]));
      });
    }

    autoFitSheetColumns(ws, 12, 40);
  }

  const rawBuffer = await workbook.xlsx.writeBuffer();
  return new Uint8Array(rawBuffer as ArrayBuffer);
}
