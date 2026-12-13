import type {
  BlockProfile,
  CashbookEntry,
  DiagnosticReport,
  FertilizationLog,
  HarvestLog,
  LandClass,
  TreatmentCohort,
} from '../types/agronomy';
import { calculateSmartPmhPlan } from './agronomyEngine';
import { resolveDiagnosticDisplay } from './diagnosticEngine';

export interface HarvestPreview {
  bjr: number;
  rotationDays: number | null;
  grossRevenueIdr: number;
  netWeightKg: number;
  sortingDeductionKg: number;
}

export function calculateHarvestPreview(
  bunchesCount: number,
  totalWeightKg: number,
  pricePerKgIdr: number,
  harvestDate: string,
  previousBlockHarvests: HarvestLog[],
  sortingDeductionKg: number = 0
): HarvestPreview {
  const safeBunches = Number.isFinite(bunchesCount) ? Math.max(0, bunchesCount) : 0;
  const safeWeight = Number.isFinite(totalWeightKg) ? Math.max(0, totalWeightKg) : 0;
  const safePrice = Number.isFinite(pricePerKgIdr) ? Math.max(0, pricePerKgIdr) : 0;
  const safeDeduction = Number.isFinite(sortingDeductionKg)
    ? Math.min(safeWeight, Math.max(0, Math.round(sortingDeductionKg * 100) / 100))
    : 0;
  const netWeightKg = Math.max(0, Math.round((safeWeight - safeDeduction) * 100) / 100);

  const bjr = safeBunches > 0 ? Math.round((safeWeight / safeBunches) * 100) / 100 : 0;
  const grossRevenueIdr = Math.round(netWeightKg * safePrice);

  let rotationDays: number | null = null;
  const prior = previousBlockHarvests
    .filter((h) => h.date < harvestDate)
    .sort((a, b) => b.date.localeCompare(a.date))[0];

  if (prior) {
    const msCurrent = Date.parse(`${harvestDate}T00:00:00Z`);
    const msPrior = Date.parse(`${prior.date}T00:00:00Z`);
    if (!Number.isNaN(msCurrent) && !Number.isNaN(msPrior)) {
      rotationDays = Math.round((msCurrent - msPrior) / (1000 * 60 * 60 * 24));
    }
  }

  return { bjr, rotationDays, grossRevenueIdr, netWeightKg, sortingDeductionKg: safeDeduction };
}

export interface BlockMetrics {
  blockId: string;
  landClass: LandClass;
  targetYieldTonHaYr: number;
  annualizedProductivityTonHaYr: number;
  totalHarvestWeightKg: number;
  totalBunches: number;
  weightedAvgBjr: number;
  totalIncomeIdr: number;
  totalExpenseIdr: number;
  netCashflowIdr: number;
  hppPerKgTbsIdr: number;
  recommendedSacksYear: number;
  realizedSacksYear: number;
  fertilizerCompliancePct: number;
  healthStatus: 'HIJAU' | 'KUNING' | 'MERAH';
  healthLabel: string;
}

export function calculateBlockMetrics(
  block: BlockProfile,
  harvests: HarvestLog[],
  fertilizations: FertilizationLog[],
  cashbook: CashbookEntry[],
  diagnostics: DiagnosticReport[],
  options: { applyLabCorrection?: boolean; currentYear?: number } = {}
): BlockMetrics {
  const targetYear = options.currentYear ?? new Date().getFullYear();
  const plan = calculateSmartPmhPlan(block, {
    currentYear: targetYear,
    applyLabCorrection: options.applyLabCorrection,
    harvests,
  });

  const blockHarvests = harvests
    .filter((h) => h.block_id === block.id)
    .sort((a, b) => a.date.localeCompare(b.date));

  const totalHarvestWeightKg = blockHarvests.reduce(
    (sum, h) => sum + (Number.isFinite(h.total_weight_kg) ? Math.max(0, h.total_weight_kg) : 0),
    0
  );
  const totalBunches = blockHarvests.reduce(
    (sum, h) => sum + (Number.isFinite(h.bunches_count) ? Math.max(0, h.bunches_count) : 0),
    0
  );
  const weightedAvgBjr =
    totalBunches > 0 ? Math.round((totalHarvestWeightKg / totalBunches) * 100) / 100 : 0;

  // Annualize observed harvest tonnage using span of observations (min 30 days window -> /30*365)
  let annualizedProductivityTonHaYr = 0;
  if (totalHarvestWeightKg > 0 && block.area_ha > 0) {
    if (blockHarvests.length >= 2) {
      const firstMs = Date.parse(`${blockHarvests[0].date}T00:00:00Z`);
      const lastMs = Date.parse(`${blockHarvests[blockHarvests.length - 1].date}T00:00:00Z`);
      if (!Number.isNaN(firstMs) && !Number.isNaN(lastMs)) {
        // Include a standard 14-day harvest cycle buffer before first recorded harvest
        const spanDays = Math.max(30, Math.round((lastMs - firstMs) / (1000 * 60 * 60 * 24)) + 14);
        const tonsPerHaObserved = totalHarvestWeightKg / 1000 / block.area_ha;
        annualizedProductivityTonHaYr = Math.round(((tonsPerHaObserved / spanDays) * 365) * 10) / 10;
      }
    } else {
      // Single harvest: extrapolate conservative 24 cycles/year (15-day rotation)
      const tonsPerHaSingle = totalHarvestWeightKg / 1000 / block.area_ha;
      annualizedProductivityTonHaYr = Math.round(tonsPerHaSingle * 24 * 10) / 10;
    }
  }

  const blockCash = cashbook.filter((c) => c.block_id === block.id);
  const totalIncomeIdr = blockCash
    .filter((c) => c.type === 'income')
    .reduce((sum, c) => sum + (Number.isFinite(c.amount_idr) ? Math.max(0, c.amount_idr) : 0), 0);
  const totalExpenseIdr = blockCash
    .filter((c) => c.type === 'expense')
    .reduce((sum, c) => sum + (Number.isFinite(c.amount_idr) ? Math.max(0, c.amount_idr) : 0), 0);
  const netCashflowIdr = totalIncomeIdr - totalExpenseIdr;

  const hppPerKgTbsIdr =
    totalHarvestWeightKg > 0 ? Math.round(totalExpenseIdr / totalHarvestWeightKg) : 0;

  const recommendedSacksYear = plan.doses.reduce((sum, d) => sum + d.totalSacksYear, 0);
  const yearPrefix = `${targetYear}-`;
  const blockFerts = fertilizations.filter(
    (f) => f.block_id === block.id && typeof f.date === 'string' && f.date.startsWith(yearPrefix)
  );
  const realizedSacksYear = blockFerts.reduce(
    (sum, f) => sum + (Number.isFinite(f.sacks_used) ? Math.max(0, f.sacks_used) : 0),
    0
  );
  const fertilizerCompliancePct =
    recommendedSacksYear > 0
      ? Math.min(100, Math.round((realizedSacksYear / recommendedSacksYear) * 100))
      : 0;

  const blockDiags = diagnostics
    .filter((d) => d.block_id === block.id)
    .sort((a, b) => b.date.localeCompare(a.date));

  let healthStatus: 'HIJAU' | 'KUNING' | 'MERAH' = 'HIJAU';
  let healthLabel = 'Sehat / Terkendali';

  if (blockDiags.length > 0) {
    const latest = blockDiags[0];
    const disp = resolveDiagnosticDisplay(latest);
    if (
      latest.gate_tier === 'VERIFIED_FIELD_SCREENING' &&
      disp.severityLevel === 'critical'
    ) {
      healthStatus = 'MERAH';
      healthLabel = `OPT Kritis (${disp.title})`;
    } else if (
      latest.gate_tier === 'LOCKED_SAFE_MODE' ||
      latest.gate_tier === 'PROVISIONAL_HYPOTHESIS' ||
      disp.severityLevel === 'moderate'
    ) {
      healthStatus = 'KUNING';
      healthLabel =
        latest.gate_tier === 'VERIFIED_FIELD_SCREENING'
          ? `Tindak Lanjut (${disp.title})`
          : `Hipotesis (${disp.title})`;
    }
  }

  return {
    blockId: block.id,
    landClass: plan.landClass,
    targetYieldTonHaYr: plan.targetYieldTonHaYr,
    annualizedProductivityTonHaYr,
    totalHarvestWeightKg,
    totalBunches,
    weightedAvgBjr,
    totalIncomeIdr,
    totalExpenseIdr,
    netCashflowIdr,
    hppPerKgTbsIdr,
    recommendedSacksYear,
    realizedSacksYear,
    fertilizerCompliancePct,
    healthStatus,
    healthLabel,
  };
}

export interface ResearchFilter {
  village_name: string; // 'ALL' or exact
  farmer_group_code: string; // 'ALL' or exact
  treatment_cohort: 'ALL' | TreatmentCohort;
}

export interface ResearcherRow {
  block: BlockProfile;
  metrics: BlockMetrics;
  latestCriticalOpt: string | null;
}

export interface CohortSummary {
  cohort: TreatmentCohort;
  label: string;
  blockCount: number;
  totalAreaHa: number;
  avgProductivityTonHaYr: number;
  avgWeightedBjr: number;
  avgCompliancePct: number;
}

export interface ResearchAggregation {
  rows: ResearcherRow[];
  totalFarmers: number;
  totalAreaHa: number;
  avgProductivityTonHaYr: number;
  avgWeightedBjr: number;
  avgFertilizerCompliancePct: number;
  criticalOptCasesCount: number;
  criticalOptReports: Array<{
    report: DiagnosticReport;
    block: BlockProfile;
    symptomTitle: string;
  }>;
  cohortSummaries: CohortSummary[];
}

export const COHORT_LABELS: Record<TreatmentCohort, string> = {
  PERLAKUAN_PMH_UTAMA: 'Perlakuan PMH Utama',
  DEMPLOT_PENDAMPINGAN: 'Demplot Pendampingan',
  BLOK_KONTROL_SWADAYA: 'Blok Kontrol Swadaya',
};

export function aggregateResearchMetrics(
  blocks: BlockProfile[],
  harvests: HarvestLog[],
  fertilizations: FertilizationLog[],
  cashbook: CashbookEntry[],
  diagnostics: DiagnosticReport[],
  filter: ResearchFilter
): ResearchAggregation {
  const filteredBlocks = blocks.filter((b) => {
    if (filter.village_name !== 'ALL' && b.village_name !== filter.village_name) return false;
    if (filter.farmer_group_code !== 'ALL' && b.farmer_group_code !== filter.farmer_group_code)
      return false;
    if (filter.treatment_cohort !== 'ALL' && b.treatment_cohort !== filter.treatment_cohort)
      return false;
    return true;
  });

  const sortedDiagnostics = [...diagnostics].sort((a, b) => b.date.localeCompare(a.date));

  const rows: ResearcherRow[] = filteredBlocks.map((block) => {
    const metrics = calculateBlockMetrics(block, harvests, fertilizations, cashbook, sortedDiagnostics);
    const blockCrit = sortedDiagnostics.find(
      (d) =>
        d.block_id === block.id &&
        d.gate_tier === 'VERIFIED_FIELD_SCREENING' &&
        resolveDiagnosticDisplay(d).severityLevel === 'critical'
    );
    return {
      block,
      metrics,
      latestCriticalOpt: blockCrit ? resolveDiagnosticDisplay(blockCrit).title : null,
    };
  });

  const totalFarmers = rows.length;
  const totalAreaHa = Math.round(rows.reduce((s, r) => s + r.block.area_ha, 0) * 100) / 100;

  const avgProductivityTonHaYr =
    totalFarmers > 0
      ? Math.round(
          (rows.reduce((s, r) => s + r.metrics.annualizedProductivityTonHaYr, 0) / totalFarmers) * 10
        ) / 10
      : 0;

  const totalWeightAll = rows.reduce((s, r) => s + r.metrics.totalHarvestWeightKg, 0);
  const totalBunchesAll = rows.reduce((s, r) => s + r.metrics.totalBunches, 0);
  const avgWeightedBjr =
    totalBunchesAll > 0 ? Math.round((totalWeightAll / totalBunchesAll) * 100) / 100 : 0;

  const avgFertilizerCompliancePct =
    totalFarmers > 0
      ? Math.round(
          rows.reduce((s, r) => s + r.metrics.fertilizerCompliancePct, 0) / totalFarmers
        )
      : 0;

  const filteredBlockIds = new Set(filteredBlocks.map((b) => b.id));
  const blockMap = new Map(filteredBlocks.map((b) => [b.id, b]));

  const criticalOptReports = sortedDiagnostics
    .filter(
      (d) =>
        filteredBlockIds.has(d.block_id) &&
        d.gate_tier === 'VERIFIED_FIELD_SCREENING' &&
        resolveDiagnosticDisplay(d).severityLevel === 'critical'
    )
    .map((report) => ({
      report,
      block: blockMap.get(report.block_id)!,
      symptomTitle: resolveDiagnosticDisplay(report).title,
    }));

  const cohorts: TreatmentCohort[] = [
    'PERLAKUAN_PMH_UTAMA',
    'DEMPLOT_PENDAMPINGAN',
    'BLOK_KONTROL_SWADAYA',
  ];

  const cohortSummaries: CohortSummary[] = cohorts.map((cohort) => {
    const cohortRows = rows.filter((r) => r.block.treatment_cohort === cohort);
    const count = cohortRows.length;
    const area = Math.round(cohortRows.reduce((s, r) => s + r.block.area_ha, 0) * 100) / 100;
    const avgProd =
      count > 0
        ? Math.round(
            (cohortRows.reduce((s, r) => s + r.metrics.annualizedProductivityTonHaYr, 0) / count) *
              10
          ) / 10
        : 0;
    const cWeight = cohortRows.reduce((s, r) => s + r.metrics.totalHarvestWeightKg, 0);
    const cBunches = cohortRows.reduce((s, r) => s + r.metrics.totalBunches, 0);
    const cBjr = cBunches > 0 ? Math.round((cWeight / cBunches) * 100) / 100 : 0;
    const cComp =
      count > 0
        ? Math.round(
            cohortRows.reduce((s, r) => s + r.metrics.fertilizerCompliancePct, 0) / count
          )
        : 0;

    return {
      cohort,
      label: COHORT_LABELS[cohort],
      blockCount: count,
      totalAreaHa: area,
      avgProductivityTonHaYr: avgProd,
      avgWeightedBjr: cBjr,
      avgCompliancePct: cComp,
    };
  });

  return {
    rows,
    totalFarmers,
    totalAreaHa,
    avgProductivityTonHaYr,
    avgWeightedBjr,
    avgFertilizerCompliancePct,
    criticalOptCasesCount: criticalOptReports.length,
    criticalOptReports,
    cohortSummaries,
  };
}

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

export function escapeCsvCell(val: string | number): string {
  const raw = String(val);
  const neutralized = typeof val === 'string' && startsWithFormulaTrigger(raw) ? `'${raw}` : raw;
  if (
    neutralized.includes(',') ||
    neutralized.includes('"') ||
    neutralized.includes('\n') ||
    neutralized.includes('\r')
  ) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

export function generateResearchCsv(rows: ResearcherRow[]): string {
  const headers = [
    'ID_Blok',
    'Nama_Petani',
    'Desa',
    'Kode_Kelompok',
    'Kelompok_Perlakuan',
    'Nama_Blok',
    'Luas_Ha',
    'Tahun_Tanam',
    'Total_Pokok',
    'Jenis_Tanah',
    'Topografi',
    'Status_Bibit',
    'Kelas_Lahan',
    'Target_PMH_Ton_Ha_Thn',
    'Realisasi_Produktivitas_Ton_Ha_Thn',
    'Total_TBS_Kg',
    'Total_Janjang',
    'BJR_Rata_Rata_Kg',
    'Rekomendasi_Pupuk_Sak',
    'Realisasi_Pupuk_Sak',
    'Kepatuhan_Pupuk_Persen',
    'Total_Pendapatan_IDR',
    'Total_Pengeluaran_IDR',
    'HPP_Per_Kg_TBS_IDR',
    'Status_Kesehatan_Blok',
  ];

  const lines = [headers.join(',')];
  for (const r of rows) {
    const b = r.block;
    const m = r.metrics;
    const cells = [
      b.id,
      b.farmer_name,
      b.village_name,
      b.farmer_group_code,
      b.treatment_cohort,
      b.block_name,
      b.area_ha,
      b.planting_year,
      b.total_palms,
      b.soil_type,
      b.topography,
      b.seed_status,
      m.landClass,
      m.targetYieldTonHaYr,
      m.annualizedProductivityTonHaYr,
      m.totalHarvestWeightKg,
      m.totalBunches,
      m.weightedAvgBjr,
      m.recommendedSacksYear,
      m.realizedSacksYear,
      m.fertilizerCompliancePct,
      m.totalIncomeIdr,
      m.totalExpenseIdr,
      m.hppPerKgTbsIdr,
      m.healthStatus,
    ];
    lines.push(cells.map(escapeCsvCell).join(','));
  }
  return lines.join('\n');
}

export interface MonthlyChartPoint {
  monthKey: string; // YYYY-MM
  monthLabel: string;
  weightTons: number;
  weightKg: number;
  avgBjr: number;
  incomeIdr: number;
  expenseIdr: number;
  profitIdr: number;
  hppPerKgIdr: number;
}

const MONTH_SHORT_ID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

export function buildMonthlyChartData(
  blockId: string,
  harvests: HarvestLog[],
  cashbook: CashbookEntry[]
): MonthlyChartPoint[] {
  const bHarvests = harvests.filter((h) => h.block_id === blockId);
  const bCash = cashbook.filter((c) => c.block_id === blockId);

  const monthSet = new Set<string>();
  const addValidMonthKey = (rawDate: string | undefined) => {
    if (typeof rawDate !== 'string') return;
    const mk = rawDate.slice(0, 7);
    if (!/^\d{4}-\d{2}$/.test(mk)) return;
    const mNum = Number(mk.slice(5, 7));
    if (mNum >= 1 && mNum <= 12) {
      monthSet.add(mk);
    }
  };

  for (const h of bHarvests) addValidMonthKey(h.date);
  for (const c of bCash) addValidMonthKey(c.date);

  const sortedMonths = Array.from(monthSet).sort();

  return sortedMonths.map((monthKey) => {
    const mHarvests = bHarvests.filter((h) => typeof h.date === 'string' && h.date.startsWith(monthKey));
    const mCash = bCash.filter((c) => typeof c.date === 'string' && c.date.startsWith(monthKey));

    const totalWeightKg = mHarvests.reduce(
      (s, h) => s + (Number.isFinite(h.total_weight_kg) ? Math.max(0, h.total_weight_kg) : 0),
      0
    );
    const totalBunches = mHarvests.reduce(
      (s, h) => s + (Number.isFinite(h.bunches_count) ? Math.max(0, h.bunches_count) : 0),
      0
    );

    const incomeIdr = mCash
      .filter((c) => c.type === 'income')
      .reduce((s, c) => s + (Number.isFinite(c.amount_idr) ? Math.max(0, c.amount_idr) : 0), 0);
    const expenseIdr = mCash
      .filter((c) => c.type === 'expense')
      .reduce((s, c) => s + (Number.isFinite(c.amount_idr) ? Math.max(0, c.amount_idr) : 0), 0);
    const profitIdr = incomeIdr - expenseIdr;
    const hppPerKgIdr = totalWeightKg > 0 ? Math.round(expenseIdr / totalWeightKg) : 0;

    const [y, m] = monthKey.split('-');
    const monthIdx = Math.max(0, Math.min(11, Number(m) - 1));

    return {
      monthKey,
      monthLabel: `${MONTH_SHORT_ID[monthIdx]} '${y.slice(2)}`,
      weightTons: Math.round((totalWeightKg / 1000) * 100) / 100,
      weightKg: Math.round(totalWeightKg),
      avgBjr: totalBunches > 0 ? Math.round((totalWeightKg / totalBunches) * 100) / 100 : 0,
      incomeIdr,
      expenseIdr,
      profitIdr,
      hppPerKgIdr,
    };
  });
}

export function formatIdr(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}
