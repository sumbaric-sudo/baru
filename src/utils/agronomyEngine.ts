import type {
  AgeGroupCode,
  BlockProfile,
  CustomNutrientProfile,
  FertilizationLog,
  FertilizerDoseItem,
  FertilizerType,
  HarvestLog,
  IncompatibilityWarning,
  LabCorrection,
  LandClass,
  NutrientRemovalSummary,
  SeedStatus,
  SmartPmhPlan,
  SoilType,
  Topography,
} from '../types/agronomy';
import { NON_CERTIFIED_SEED_FACTOR } from '../data/fertilizerKnowledge';

export const FERTILIZER_LABELS: Record<FertilizerType, string> = {
  UREA: 'Urea (46% N)',
  ZA: 'ZA (21% N)',
  RP: 'Rock Phosphate / RP (28% P₂O₅)',
  RP_27: 'Rock Phosphate / RP (27% P₂O₅)',
  RP_26: 'Rock Phosphate / RP (26% P₂O₅)',
  SP36: 'SP-36 (36% P₂O₅)',
  MOP: 'MOP / KCl (60% K₂O)',
  DOLOMIT: 'Dolomit (18% MgO)',
  KIESERITE_25: 'Kieserite (25% MgO + 21% S)',
  BORAT: 'Borat / HGFB (46% B₂O₃)',
  NPK_13_6_27_4: 'NPK 13-6-27-4 + 0.65B',
  NPK_13_8_27_4_05B: 'NPK 13-8-27-4 + 0.5B',
  NPK_15_10_12: 'NPK 15-10-12',
  NPK_12_12_17_TE: 'NPK 12-12-17 + TE',
  NPK_16_16_16: 'NPK 16-16-16',
  NPK_15_15_6_4: 'NPK 15-15-6-4',
  PUPUK_LAIN: 'Pupuk Lain',
};

export const ESTIMATED_PRICE_PER_KG_IDR: Record<FertilizerType, number> = {
  UREA: 6200,
  ZA: 4600,
  RP: 4200,
  RP_27: 4100,
  RP_26: 4000,
  SP36: 5800,
  MOP: 7400,
  DOLOMIT: 1800,
  KIESERITE_25: 4400,
  BORAT: 22000,
  NPK_13_6_27_4: 8400,
  NPK_13_8_27_4_05B: 8500,
  NPK_15_10_12: 8300,
  NPK_12_12_17_TE: 8600,
  NPK_16_16_16: 8800,
  NPK_15_15_6_4: 8200,
  PUPUK_LAIN: 6000,
};

export function getSackWeightKg(type: FertilizerType): number {
  return type === 'BORAT' ? 25 : 50;
}

export function classifyLand(soilType: SoilType, topography: Topography): LandClass {
  if (soilType === 'peat') return 'GAMBUT';
  if (soilType === 'sandy' || topography === 'hilly') return 'S3';
  if (soilType === 'mineral_fertile' && topography === 'flat') return 'S1';
  return 'S2';
}

export interface DerivedBlockStageDefaults {
  rawAgeYears: number;
  ageYears: number;
  ageMonths: number | null;
  isCurrentYearPlanting: boolean;
  isFuturePlanting: boolean;
  ageGroup: AgeGroupCode;
  ageLabel: string;
  simpleStage:
    | 'LUBANG_TANAM'
    | 'TBM_1'
    | 'TBM_2'
    | 'TBM_3'
    | 'TM_3_4'
    | 'TM_5_8'
    | 'TM_9_15'
    | 'TM_16_20'
    | 'TM_GT_20';
  expertPhase:
    | 'TBM_0'
    | 'TBM_1'
    | 'TBM_2'
    | 'TBM_3'
    | 'TM_MUDA'
    | 'TM_DEWASA'
    | 'TM_TUA';
}

function normalizePlantingMonth(month?: number | null): number | null {
  if (typeof month !== 'number' || !Number.isFinite(month)) return null;
  const rounded = Math.round(month);
  return rounded >= 1 && rounded <= 12 ? rounded : null;
}

export function deriveBlockStageDefaults(
  plantingYear: number,
  currentYear: number = new Date().getFullYear(),
  plantingMonth?: number | null,
  currentMonth: number = new Date().getMonth() + 1
): DerivedBlockStageDefaults {
  const safePlantingYear = Number.isFinite(plantingYear) ? Math.round(plantingYear) : currentYear;
  const safePlantingMonth = normalizePlantingMonth(plantingMonth);
  const safeCurrentMonth = Math.min(12, Math.max(1, Math.round(currentMonth) || 1));

  const ageMonths =
    safePlantingMonth !== null
      ? (currentYear - safePlantingYear) * 12 + (safeCurrentMonth - safePlantingMonth)
      : null;

  const rawAgeYears = ageMonths !== null ? ageMonths / 12 : currentYear - safePlantingYear;
  const isFuturePlanting = ageMonths !== null ? ageMonths < 0 : rawAgeYears < 0;
  const isCurrentYearPlanting =
    ageMonths !== null ? ageMonths >= 0 && ageMonths < 12 : currentYear - safePlantingYear === 0;
  const ageYears = Math.max(0, Math.floor(rawAgeYears));
  const ageMeta = getAgeGroup(safePlantingYear, currentYear, safePlantingMonth, safeCurrentMonth);

  let simpleStage: DerivedBlockStageDefaults['simpleStage'];
  let expertPhase: DerivedBlockStageDefaults['expertPhase'];

  if (isFuturePlanting) {
    simpleStage = 'LUBANG_TANAM';
    expertPhase = 'TBM_0';
  } else if (ageMonths !== null && ageMonths <= 36) {
    if (ageMonths <= 12) {
      simpleStage = 'TBM_1';
      expertPhase = 'TBM_1';
    } else if (ageMonths <= 24) {
      simpleStage = 'TBM_2';
      expertPhase = 'TBM_2';
    } else {
      simpleStage = 'TBM_3';
      expertPhase = 'TBM_3';
    }
  } else {
    simpleStage =
      ageYears <= 1
        ? 'TBM_1'
        : ageYears === 2
        ? 'TBM_2'
        : ageYears === 3
        ? 'TBM_3'
        : ageYears <= 4
        ? 'TM_3_4'
        : ageYears <= 8
        ? 'TM_5_8'
        : ageYears <= 15
        ? 'TM_9_15'
        : ageYears <= 20
        ? 'TM_16_20'
        : 'TM_GT_20';

    expertPhase =
      ageYears <= 1
        ? 'TBM_1'
        : ageYears === 2
        ? 'TBM_2'
        : ageYears === 3
        ? 'TBM_3'
        : ageYears <= 7
        ? 'TM_MUDA'
        : ageYears <= 14
        ? 'TM_DEWASA'
        : 'TM_TUA';
  }

  return {
    rawAgeYears,
    ageYears,
    ageMonths,
    isCurrentYearPlanting,
    isFuturePlanting,
    ageGroup: ageMeta.ageGroup,
    ageLabel: ageMeta.ageLabel,
    simpleStage,
    expertPhase,
  };
}

export function getAgeGroup(
  plantingYear: number,
  currentYear: number = new Date().getFullYear(),
  plantingMonth?: number | null,
  currentMonth: number = new Date().getMonth() + 1
): {
  ageYears: number;
  ageGroup: AgeGroupCode;
  ageLabel: string;
  doseMultiplier: number;
  yieldMultiplier: number;
} {
  const safePlantingMonth = normalizePlantingMonth(plantingMonth);
  const safeCurrentMonth = Math.min(12, Math.max(1, Math.round(currentMonth) || 1));
  const ageMonths =
    safePlantingMonth !== null
      ? (currentYear - plantingYear) * 12 + (safeCurrentMonth - safePlantingMonth)
      : null;

  if (ageMonths !== null && ageMonths <= 36) {
    const clampedMonths = Math.max(0, ageMonths);
    const exactAgeYears = Math.max(0, Math.floor(clampedMonths / 12));
    if (ageMonths <= 12) {
      return {
        ageYears: exactAgeYears,
        ageGroup: 'TBM_1',
        ageLabel: `TBM 1 (${clampedMonths} bln)`,
        doseMultiplier: 0.35,
        yieldMultiplier: 0,
      };
    }
    if (ageMonths <= 24) {
      return {
        ageYears: exactAgeYears,
        ageGroup: 'TBM_2',
        ageLabel: `TBM 2 (${clampedMonths} bln)`,
        doseMultiplier: 0.5,
        yieldMultiplier: 0,
      };
    }
    return {
      ageYears: exactAgeYears,
      ageGroup: 'TBM_3',
      ageLabel: `TBM 3 (${clampedMonths} bln)`,
      doseMultiplier: 0.68,
      yieldMultiplier: 0.35,
    };
  }

  const ageYears =
    ageMonths !== null ? Math.max(0, Math.floor(ageMonths / 12)) : Math.max(0, currentYear - plantingYear);
  if (ageYears <= 1) {
    return {
      ageYears,
      ageGroup: 'TBM_1',
      ageLabel: 'TBM 1 (≤1 thn)',
      doseMultiplier: 0.35,
      yieldMultiplier: 0,
    };
  }
  if (ageYears === 2) {
    return {
      ageYears,
      ageGroup: 'TBM_2',
      ageLabel: 'TBM 2 (2 thn)',
      doseMultiplier: 0.5,
      yieldMultiplier: 0,
    };
  }
  if (ageYears === 3) {
    return {
      ageYears,
      ageGroup: 'TBM_3',
      ageLabel: 'TBM 3 (3 thn)',
      doseMultiplier: 0.68,
      yieldMultiplier: 0.35,
    };
  }
  if (ageYears <= 8) {
    return {
      ageYears,
      ageGroup: 'TM_MUDA',
      ageLabel: 'TM Muda (4–8 thn)',
      doseMultiplier: 0.85,
      yieldMultiplier: 0.8,
    };
  }
  if (ageYears <= 15) {
    return {
      ageYears,
      ageGroup: 'TM_PRIMA',
      ageLabel: 'TM Prima (9–15 thn)',
      doseMultiplier: 1.0,
      yieldMultiplier: 1.0,
    };
  }
  return {
    ageYears,
    ageGroup: 'TM_TUA',
    ageLabel: 'TM Tua (≥16 thn)',
    doseMultiplier: 0.9,
    yieldMultiplier: 0.85,
  };
}

interface BaseLandMatrix {
  UREA: number;
  RP: number;
  MOP: number;
  DOLOMIT: number;
  BORAT: number;
  targetYieldTonHaYr: number;
}

const TM_PRIMA_BASE_MATRIX: Record<LandClass, BaseLandMatrix> = {
  S1: { UREA: 2.25, RP: 1.25, MOP: 2.5, DOLOMIT: 1.25, BORAT: 0.1, targetYieldTonHaYr: 30.0 },
  S2: { UREA: 2.5, RP: 1.5, MOP: 2.75, DOLOMIT: 1.5, BORAT: 0.1, targetYieldTonHaYr: 26.0 },
  S3: { UREA: 2.75, RP: 1.75, MOP: 3.0, DOLOMIT: 1.75, BORAT: 0.12, targetYieldTonHaYr: 22.0 },
  GAMBUT: { UREA: 1.75, RP: 1.5, MOP: 3.5, DOLOMIT: 1.5, BORAT: 0.15, targetYieldTonHaYr: 23.0 },
};

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

// Standard FFB/TBS nutrient removal per ton harvested (Fairhurst & Härdter / Corley & Tinker / PPKS)
export const NUTRIENT_REMOVAL_KG_PER_TON_TBS = {
  N: 2.9,      // kg N / ton TBS
  P2O5: 1.0,   // kg P2O5 / ton TBS
  K2O: 4.5,    // kg K2O / ton TBS
  MgO: 0.8,    // kg MgO / ton TBS
  B2O3: 0.015, // kg B2O3 / ton TBS
} as const;

export const MAX_NUTRIENT_REMOVAL_SURPLUS_RATIO = 0.25; // cap automatic upward adjustment at +25%

export interface AnnualizedBlockYieldResult {
  actualYieldTonHaYr: number;
  harvestSamplesCount: number;
  observationSpanDays: number;
  isProvisionalEstimate: boolean;
}

export function estimateAnnualizedBlockYield(
  block: Pick<BlockProfile, 'id' | 'area_ha'>,
  harvests: HarvestLog[],
  targetYear: number
): AnnualizedBlockYieldResult {
  const yearPrefix = `${targetYear}-`;
  const blockHarvests = harvests
    .filter(
      (h) =>
        h.block_id === block.id &&
        typeof h.date === 'string' &&
        h.date.startsWith(yearPrefix) &&
        Number.isFinite(h.total_weight_kg) &&
        h.total_weight_kg > 0
    )
    .sort((a, b) => a.date.localeCompare(b.date));

  if (blockHarvests.length === 0 || !(block.area_ha > 0)) {
    return {
      actualYieldTonHaYr: 0,
      harvestSamplesCount: 0,
      observationSpanDays: 0,
      isProvisionalEstimate: true,
    };
  }

  const totalWeightKg = blockHarvests.reduce((sum, h) => sum + h.total_weight_kg, 0);
  const tonsPerHaObserved = totalWeightKg / 1000 / block.area_ha;

  if (blockHarvests.length === 1) {
    return {
      actualYieldTonHaYr: round1(tonsPerHaObserved * 24), // conservative 15-day cycle estimate
      harvestSamplesCount: 1,
      observationSpanDays: 14,
      isProvisionalEstimate: true,
    };
  }

  const firstMs = Date.parse(`${blockHarvests[0].date}T00:00:00Z`);
  const lastMs = Date.parse(`${blockHarvests[blockHarvests.length - 1].date}T00:00:00Z`);
  const rawSpan = !Number.isNaN(firstMs) && !Number.isNaN(lastMs)
    ? Math.max(0, Math.round((lastMs - firstMs) / (1000 * 60 * 60 * 24)))
    : 0;
  const observationSpanDays = Math.max(14, rawSpan + 14);
  const isProvisionalEstimate = observationSpanDays < 28;
  const effectiveSpanDays = Math.max(28, observationSpanDays);
  const actualYieldTonHaYr = round1((tonsPerHaObserved / effectiveSpanDays) * 365);

  return {
    actualYieldTonHaYr,
    harvestSamplesCount: blockHarvests.length,
    observationSpanDays,
    isProvisionalEstimate,
  };
}

export function calculateSmartPmhPlan(
  block: Pick<
    BlockProfile,
    | 'area_ha'
    | 'planting_year'
    | 'planting_month'
    | 'total_palms'
    | 'soil_type'
    | 'topography'
    | 'seed_status'
    | 'lab_correction'
  > & { id?: string },
  options: {
    currentYear?: number;
    currentMonth?: number;
    applyLabCorrection?: boolean;
    harvests?: HarvestLog[];
    actualYieldTonHaYr?: number;
  } = {}
): SmartPmhPlan {
  const currentYear = options.currentYear ?? new Date().getFullYear();
  const currentMonth = options.currentMonth ?? new Date().getMonth() + 1;
  const applyLab = options.applyLabCorrection ?? false;

  const landClass = classifyLand(block.soil_type, block.topography);
  const sph = block.area_ha > 0 ? Math.round(block.total_palms / block.area_ha) : 0;
  const ageMeta = getAgeGroup(block.planting_year, currentYear, block.planting_month, currentMonth);
  const base = TM_PRIMA_BASE_MATRIX[landClass];

  const seedCalibration: number =
    block.seed_status === 'non_certified' ? NON_CERTIFIED_SEED_FACTOR : 1.0;
  const isHypotheticalBlanket = block.seed_status === 'non_certified';

  const splitsPerYear: 2 | 3 =
    block.soil_type === 'sandy' || block.soil_type === 'peat' || block.topography === 'hilly' ? 3 : 2;

  const splitReason =
    splitsPerYear === 3
      ? 'Tanah berpasir / gambut / berbukit: aplikasi dipecah 3×/tahun untuk menekan pencucian hara (leaching).'
      : 'Tanah mineral datar/bergelombang: aplikasi dibagi 2×/tahun (Semester 1 & Semester 2).';

  const scheduleLabels =
    splitsPerYear === 3
      ? ['Aplikasi 1 (Awal Musim Hujan)', 'Aplikasi 2 (Pertengahan Tahun)', 'Aplikasi 3 (Akhir Musim Hujan)']
      : ['Semester 1 (Jan–Jun)', 'Semester 2 (Jul–Des)'];

  // Lab LSU #17 & SSU correction factors (only when applyLab && lab_correction present)
  const lab: LabCorrection | undefined = applyLab ? block.lab_correction : undefined;
  const antagonismAlerts: string[] = [];
  const labAdjustmentNotes: string[] = [];

  let nFactor = 1.0;
  let pFactor = 1.0;
  let kFactor = 1.0;
  let mgFactor = 1.0;

  if (lab) {
    if (lab.lsuNPercent !== undefined && lab.lsuNPercent < 2.5) {
      nFactor = 1.1;
      labAdjustmentNotes.push(`LSU N (${lab.lsuNPercent}%) di bawah ambang 2,5%: dosis Urea dinaikkan +10%.`);
    }
    if (lab.lsuPPercent !== undefined && lab.lsuPPercent < 0.15) {
      pFactor = 1.1;
      labAdjustmentNotes.push(`LSU P (${lab.lsuPPercent}%) di bawah ambang 0,15%: dosis RP dinaikkan +10%.`);
    }
    if (lab.lsuKPercent !== undefined && lab.lsuKPercent < 1.0) {
      kFactor = 1.15;
      labAdjustmentNotes.push(`LSU K (${lab.lsuKPercent}%) di bawah ambang 1,0%: dosis MOP dinaikkan +15%.`);
    }
    if (lab.lsuMgPercent !== undefined && lab.lsuMgPercent < 0.25) {
      mgFactor = 1.2;
      labAdjustmentNotes.push(`LSU Mg (${lab.lsuMgPercent}%) di bawah ambang 0,25%: dosis Dolomit dinaikkan +20%.`);
    }
    if (lab.ssuPh !== undefined && lab.ssuPh < 4.5) {
      mgFactor = Math.max(mgFactor, 1.15);
      labAdjustmentNotes.push(`SSU pH tanah masam (${lab.ssuPh} < 4,5): penyesuaian Dolomit minimal +15%.`);
    }

    // Antagonisme K-Mg check
    if (
      lab.lsuKPercent !== undefined &&
      lab.lsuMgPercent !== undefined &&
      lab.lsuMgPercent > 0 &&
      (lab.lsuKPercent / lab.lsuMgPercent > 5.0 || (lab.lsuKPercent > 1.25 && lab.lsuMgPercent < 0.24))
    ) {
      const ratio = round2(lab.lsuKPercent / lab.lsuMgPercent);
      antagonismAlerts.push(
        `Antagonisme Hara K–Mg Terdeteksi (Rasio K/Mg = ${ratio}:1): Kadar Kalium tinggi menekan serapan Magnesium. Prioritaskan Dolomit terlebih dahulu dan tahan penambahan MOP berlebih.`
      );
    }
  }

  const rawDoses: Array<{
    type: 'UREA' | 'RP' | 'MOP' | 'DOLOMIT' | 'BORAT';
    name: string;
    baseKg: number;
    labMult: number;
  }> = [
    { type: 'UREA', name: 'Urea (46% N)', baseKg: base.UREA, labMult: nFactor },
    { type: 'RP', name: 'Rock Phosphate (28% P₂O₅)', baseKg: base.RP, labMult: pFactor },
    { type: 'MOP', name: 'MOP / KCl (60% K₂O)', baseKg: base.MOP, labMult: kFactor },
    { type: 'DOLOMIT', name: 'Dolomit (18% MgO)', baseKg: base.DOLOMIT, labMult: mgFactor },
    { type: 'BORAT', name: 'Borat / HGFB (46% B₂O₃)', baseKg: base.BORAT, labMult: 1.0 },
  ];

  const targetYieldTonHaYr = round1(base.targetYieldTonHaYr * ageMeta.yieldMultiplier * seedCalibration);

  // Dynamic Nutrient Removal (Hara Terangkut Panen) calculation
  let nutrientRemoval: NutrientRemovalSummary | undefined;
  let observedYield: AnnualizedBlockYieldResult | null = null;
  if (typeof options.actualYieldTonHaYr === 'number' && Number.isFinite(options.actualYieldTonHaYr) && options.actualYieldTonHaYr > 0) {
    observedYield = {
      actualYieldTonHaYr: round1(options.actualYieldTonHaYr),
      harvestSamplesCount: 2,
      observationSpanDays: 365,
      isProvisionalEstimate: false,
    };
  } else if (options.harvests && options.harvests.length > 0 && block.id) {
    const est = estimateAnnualizedBlockYield(
      { id: block.id, area_ha: block.area_ha },
      options.harvests,
      currentYear
    );
    if (est.harvestSamplesCount > 0 && est.actualYieldTonHaYr > 0) {
      observedYield = est;
    }
  }

  const removalSurplusKgPalm: Record<'UREA' | 'RP' | 'MOP' | 'DOLOMIT' | 'BORAT', number> = {
    UREA: 0,
    RP: 0,
    MOP: 0,
    DOLOMIT: 0,
    BORAT: 0,
  };

  if (observedYield && sph > 0) {
    const actualY = observedYield.actualYieldTonHaYr;
    const exportedKgHaYr = {
      N: round1(actualY * NUTRIENT_REMOVAL_KG_PER_TON_TBS.N),
      P2O5: round1(actualY * NUTRIENT_REMOVAL_KG_PER_TON_TBS.P2O5),
      K2O: round1(actualY * NUTRIENT_REMOVAL_KG_PER_TON_TBS.K2O),
      MgO: round1(actualY * NUTRIENT_REMOVAL_KG_PER_TON_TBS.MgO),
      B2O3: round2(actualY * NUTRIENT_REMOVAL_KG_PER_TON_TBS.B2O3),
    };

    const rawSurplus = round1(Math.max(0, actualY - targetYieldTonHaYr));
    // Only adjust target doses automatically when we have >= 2 harvests spanning >= 28 days
    // and target yield is positive (TM phase)
    const canAdjust = !observedYield.isProvisionalEstimate && targetYieldTonHaYr > 0 && rawSurplus > 0;
    const cappedSurplusRatio = canAdjust
      ? Math.min(MAX_NUTRIENT_REMOVAL_SURPLUS_RATIO, rawSurplus / targetYieldTonHaYr)
      : 0;
    const effectiveSurplusTonHa = canAdjust
      ? round1(Math.min(rawSurplus, targetYieldTonHaYr * MAX_NUTRIENT_REMOVAL_SURPLUS_RATIO))
      : 0;

    if (canAdjust && effectiveSurplusTonHa > 0) {
      // Direct 100% nutrient replacement of surplus export (capped at +25% to prevent over-fertilization)
      const rawUreaAdd = ((effectiveSurplusTonHa * NUTRIENT_REMOVAL_KG_PER_TON_TBS.N) / 0.46) / sph;
      const rawRpAdd = ((effectiveSurplusTonHa * NUTRIENT_REMOVAL_KG_PER_TON_TBS.P2O5) / 0.28) / sph;
      const rawMopAdd = ((effectiveSurplusTonHa * NUTRIENT_REMOVAL_KG_PER_TON_TBS.K2O) / 0.6) / sph;
      const rawDolomitAdd = ((effectiveSurplusTonHa * NUTRIENT_REMOVAL_KG_PER_TON_TBS.MgO) / 0.18) / sph;
      const rawBoratAdd = ((effectiveSurplusTonHa * NUTRIENT_REMOVAL_KG_PER_TON_TBS.B2O3) / 0.46) / sph;

      const capFor = (type: 'UREA' | 'RP' | 'MOP' | 'DOLOMIT' | 'BORAT', rawAdd: number) => {
        const baseDose = rawDoses.find((d) => d.type === type);
        const baseKg = baseDose ? baseDose.baseKg * ageMeta.doseMultiplier * seedCalibration : 0;
        const maxAdd = baseKg * MAX_NUTRIENT_REMOVAL_SURPLUS_RATIO;
        return round2(Math.min(maxAdd, Math.max(0, rawAdd)));
      };

      removalSurplusKgPalm.UREA = capFor('UREA', rawUreaAdd);
      removalSurplusKgPalm.RP = capFor('RP', rawRpAdd);
      removalSurplusKgPalm.MOP = capFor('MOP', rawMopAdd);
      removalSurplusKgPalm.DOLOMIT = capFor('DOLOMIT', rawDolomitAdd);
      removalSurplusKgPalm.BORAT = capFor('BORAT', rawBoratAdd);
    }

    const explanation = observedYield.isProvisionalEstimate
      ? `Estimasi sementara dari ${observedYield.harvestSamplesCount} catatan panen (${observedYield.observationSpanDays} hr). Penyesuaian otomatis hara terangkut aktif setelah ≥2 panen rentang ≥28 hari.`
      : canAdjust
      ? `Hasil TBS aktual (${actualY} t/ha/thn) melampaui target dasar (${targetYieldTonHaYr} t/ha/thn). Dosis disesuaikan +${Math.round(cappedSurplusRatio * 100)}% (maks +25%) untuk mengganti hara terangkut panen.`
      : `Hasil TBS aktual (${actualY} t/ha/thn) masih di bawah/setara target dasar (${targetYieldTonHaYr} t/ha/thn), sehingga dosis dasar tetap dipertahankan.`;

    nutrientRemoval = {
      actualYieldTonHaYr: actualY,
      targetYieldTonHaYr,
      surplusYieldTonHaYr: rawSurplus,
      adjustmentFactorApplied: round2(1 + cappedSurplusRatio),
      adjustmentApplied: canAdjust && effectiveSurplusTonHa > 0,
      isProvisionalEstimate: observedYield.isProvisionalEstimate,
      harvestSamplesCount: observedYield.harvestSamplesCount,
      observationSpanDays: observedYield.observationSpanDays,
      exportedKgHaYr,
      surplusKgPalmYr: removalSurplusKgPalm,
      explanation,
    };
  }

  const doses: FertilizerDoseItem[] = rawDoses.map((item) => {
    const baseAndLabKg = item.baseKg * ageMeta.doseMultiplier * seedCalibration * item.labMult;
    const kgPerPalmPerYear = round2(baseAndLabKg + removalSurplusKgPalm[item.type]);
    const kgPerApplication = round2(kgPerPalmPerYear / splitsPerYear);
    const totalKgYear = round1(kgPerPalmPerYear * block.total_palms);
    const sackWeightKg = getSackWeightKg(item.type);
    const totalSacksYear = totalKgYear > 0 ? Math.ceil(totalKgYear / sackWeightKg) : 0;
    const sacksPerApplication = totalKgYear > 0 ? Math.ceil(totalKgYear / splitsPerYear / sackWeightKg) : 0;
    return {
      type: item.type,
      name: item.name,
      kgPerPalmPerYear,
      kgPerApplication,
      totalKgYear,
      totalSacksYear,
      sacksPerApplication,
      sackWeightKg,
      estimatedUnitCostIdr: ESTIMATED_PRICE_PER_KG_IDR[item.type],
    };
  });

  return {
    landClass,
    sph,
    ageYears: ageMeta.ageYears,
    ageGroup: ageMeta.ageGroup,
    ageLabel: ageMeta.ageLabel,
    targetYieldTonHaYr,
    calibrationFactor: seedCalibration,
    isHypotheticalBlanket,
    splitsPerYear,
    splitReason,
    scheduleLabels,
    doses,
    antagonismAlerts,
    labAdjustmentNotes,
    nutrientRemoval,
  };
}

function diffDaysInclusive(dateA: string, dateB: string): number {
  const msA = Date.parse(`${dateA}T00:00:00Z`);
  const msB = Date.parse(`${dateB}T00:00:00Z`);
  if (Number.isNaN(msA) || Number.isNaN(msB)) return 999;
  return Math.round(Math.abs(msA - msB) / (1000 * 60 * 60 * 24));
}

const isAmmoniumSource = (t: FertilizerType) => t === 'UREA' || t === 'ZA';
const isDolomitType = (t: FertilizerType) => t === 'DOLOMIT';
const isRockPhosphateType = (t: FertilizerType) =>
  t === 'RP' || t === 'RP_27' || t === 'RP_26';
const isPhosphateType = (t: FertilizerType) =>
  isRockPhosphateType(t) || t === 'SP36';
const isBoratType = (t: FertilizerType) => t === 'BORAT';
const isKieseriteType = (t: FertilizerType) => t === 'KIESERITE_25';
const isMopType = (t: FertilizerType) => t === 'MOP';
const isNpkCompoundType = (t: FertilizerType) => t.startsWith('NPK_');

function matchPair(
  a: FertilizerType,
  b: FertilizerType,
  predA: (t: FertilizerType) => boolean,
  predB: (t: FertilizerType) => boolean
): boolean {
  return (predA(a) && predB(b)) || (predB(a) && predA(b));
}

export function checkFertilizerIncompatibility(
  newType: FertilizerType,
  newDate: string,
  existingBlockLogs: FertilizationLog[]
): IncompatibilityWarning {
  const conflictingLogs: IncompatibilityWarning['conflictingLogs'] = [];
  const noPhysicalMixNotices: string[] = [];

  for (const log of existingBlockLogs) {
    const daysApart = diffDaysInclusive(newDate, log.date);
    const oldType = log.fertilizer_type;

    // 1. 21-day HIGH_BLOCK: DOLOMIT vs UREA / ZA
    if (daysApart < 21 && matchPair(newType, oldType, isAmmoniumSource, isDolomitType)) {
      conflictingLogs.push({
        logId: log.id,
        date: log.date,
        fertilizerType: oldType,
        daysApart,
        riskLevel: 'HIGH_BLOCK',
        minGapDays: 21,
        reason: `HIGH_BLOCK · Risiko volatilisasi amonia (NH₃): ${FERTILIZER_LABELS[newType]} & ${FERTILIZER_LABELS[oldType]} hanya berjarak ${daysApart} hari (wajib jeda minimal 21 hari).`,
        scientificBasis:
          'Reaksi basa karbonat (CaMg(CO₃)₂) meningkatkan pH mikro piringan dan memicu penguapan N sebagai gas NH₃ (Fairhurst & Härdter; PPKS).',
      });
    } else if (
      // 2. 21-day HIGH_BLOCK: DOLOMIT vs Majemuk NPK (mengandung N-amonium/urea + P larut)
      daysApart < 21 &&
      matchPair(newType, oldType, isNpkCompoundType, isDolomitType)
    ) {
      conflictingLogs.push({
        logId: log.id,
        date: log.date,
        fertilizerType: oldType,
        daysApart,
        riskLevel: 'HIGH_BLOCK',
        minGapDays: 21,
        reason: `HIGH_BLOCK · Risiko volatilisasi NH₃ & fiksasi P pada NPK: ${FERTILIZER_LABELS[newType]} & ${FERTILIZER_LABELS[oldType]} hanya berjarak ${daysApart} hari (wajib jeda minimal 21 hari).`,
        scientificBasis:
          'Alkalinitas Dolomit menguapkan fraksi Nitrogen pada butiran NPK sekaligus mengikat fraksi fosfat larut menjadi Ca-fosfat tak larut (PPKS SOP Pemupukan Majemuk).',
      });
    } else if (
      // 3. 14-day MEDIUM_WARN: DOLOMIT vs RP / SP-36
      daysApart < 14 &&
      matchPair(newType, oldType, isPhosphateType, isDolomitType)
    ) {
      const targetMsg =
        isRockPhosphateType(newType) || isRockPhosphateType(oldType)
          ? 'kenaikan pH lokal Dolomit menghambat pelarutan Rock Phosphate'
          : 'risiko fiksasi fosfat (P tidak terserap)';
      conflictingLogs.push({
        logId: log.id,
        date: log.date,
        fertilizerType: oldType,
        daysApart,
        riskLevel: 'MEDIUM_WARN',
        minGapDays: 14,
        reason: `MEDIUM_WARN · Risiko fiksasi fosfat / ${targetMsg}: ${FERTILIZER_LABELS[newType]} & ${FERTILIZER_LABELS[oldType]} berjarak ${daysApart} hari (wajib jeda minimal 14 hari).`,
        scientificBasis:
          'Rock Phosphate memerlukan suasana asam tanah untuk melepas H₂PO₄⁻; ion Ca²⁺ berlebih dari Dolomit mempercepat presipitasi Ca-P (Fairhurst & Härdter; Goh & Härdter).',
      });
    } else if (
      // 4. 14-day MEDIUM_WARN: DOLOMIT vs BORAT
      daysApart < 14 &&
      matchPair(newType, oldType, isBoratType, isDolomitType)
    ) {
      conflictingLogs.push({
        logId: log.id,
        date: log.date,
        fertilizerType: oldType,
        daysApart,
        riskLevel: 'MEDIUM_WARN',
        minGapDays: 14,
        reason: `MEDIUM_WARN · Risiko presipitasi Ca-Borat & penurunan ketersediaan Boron: ${FERTILIZER_LABELS[newType]} & ${FERTILIZER_LABELS[oldType]} berjarak ${daysApart} hari (jeda minimal 14 hari).`,
        scientificBasis:
          'Peningkatan pH permukaan dan kejenuhan Ca²⁺ pasca-Dolomit menurunkan kelarutan anion borat dan efisiensi serapan B di pucuk muda (Corley & Tinker, The Oil Palm).',
      });
    } else if (
      // 5. 14-day MEDIUM_WARN: KIESERITE vs MOP (antagonisme K+ vs Mg2+)
      daysApart < 14 &&
      matchPair(newType, oldType, isKieseriteType, isMopType)
    ) {
      conflictingLogs.push({
        logId: log.id,
        date: log.date,
        fertilizerType: oldType,
        daysApart,
        riskLevel: 'MEDIUM_WARN',
        minGapDays: 14,
        reason: `MEDIUM_WARN · Antagonisme kation K⁺–Mg²⁺ di zona akar: ${FERTILIZER_LABELS[newType]} & ${FERTILIZER_LABELS[oldType]} berjarak ${daysApart} hari (anjuran jeda ≥14 hari).`,
        scientificBasis:
          'Konsentrasi tinggi ion K⁺ dari MOP pada waktu bersamaan bersaing memperebutkan tapak jerapan akar dan menekan serapan Mg²⁺ dari Kieserite (Fairhurst & Härdter; Corley & Tinker).',
      });
    } else if (
      // 6. 14-day MEDIUM_WARN: KIESERITE vs RP / SP-36
      daysApart < 14 &&
      matchPair(newType, oldType, isKieseriteType, isPhosphateType)
    ) {
      conflictingLogs.push({
        logId: log.id,
        date: log.date,
        fertilizerType: oldType,
        daysApart,
        riskLevel: 'MEDIUM_WARN',
        minGapDays: 14,
        reason: `MEDIUM_WARN · Risiko gangguan kelarutan fosfat lokal (MgSO₄–Fosfat): ${FERTILIZER_LABELS[newType]} & ${FERTILIZER_LABELS[oldType]} berjarak ${daysApart} hari (anjuran jeda ≥14 hari).`,
        scientificBasis:
          'Konsentrasi SO₄²⁻ dan Mg²⁺ yang tinggi pada zona tabur yang sama menghambat dispersi fosfat; penjadwalan terpisah menjaga serapan P dan Mg lebih efisien (SOP PPKS / IPNI).',
      });
    } else if (
      // 7. 7-day MEDIUM_WARN: UREA / ZA vs SP-36
      daysApart < 7 &&
      matchPair(newType, oldType, isAmmoniumSource, (t) => t === 'SP36')
    ) {
      conflictingLogs.push({
        logId: log.id,
        date: log.date,
        fertilizerType: oldType,
        daysApart,
        riskLevel: 'MEDIUM_WARN',
        minGapDays: 7,
        reason: `MEDIUM_WARN · Risiko higroskopis & pelepasan panas/gas lokal: ${FERTILIZER_LABELS[newType]} & ${FERTILIZER_LABELS[oldType]} berjarak ${daysApart} hari (anjuran jeda ≥7 hari).`,
        scientificBasis:
          'Keasaman monokalsium fosfat pada SP-36 dan sifat higroskopis Urea memicu penggumpalan di piringan serta potensi hidrolisis N yang tidak seragam (IFDC / IPNI).',
      });
    } else if (
      // 8. 7-day MEDIUM_WARN: UREA vs MOP
      daysApart < 7 &&
      matchPair(newType, oldType, (t) => t === 'UREA', isMopType)
    ) {
      conflictingLogs.push({
        logId: log.id,
        date: log.date,
        fertilizerType: oldType,
        daysApart,
        riskLevel: 'MEDIUM_WARN',
        minGapDays: 7,
        reason: `MEDIUM_WARN · Indeks garam tinggi & higroskopis (risiko kejut osmotik akar): ${FERTILIZER_LABELS[newType]} & ${FERTILIZER_LABELS[oldType]} berjarak ${daysApart} hari (anjuran jeda ≥7 hari).`,
        scientificBasis:
          'Gabungan indeks garam tinggi MOP (116) dan Urea (75) pada piringan basah memicu plasmolisis akar serabut serta penggumpalan pupuk di lapangan (IPNI Salt Index; PPKS).',
      });
    } else if (
      // 0-day NO_PHYSICAL_MIX: BORATE_46 vs UREA
      daysApart === 0 &&
      ((newType === 'UREA' && isBoratType(oldType)) ||
        (isBoratType(newType) && oldType === 'UREA'))
    ) {
      noPhysicalMixNotices.push(
        `NO_PHYSICAL_MIX (0 hari): ${FERTILIZER_LABELS[newType]} & ${FERTILIZER_LABELS[oldType]} boleh ditabur di hari yang sama di piringan secara terpisah, tetapi DILARANG dicampur kering dalam satu wadah (higroskopis/menggumpal).`
      );
    }
  }

  // Always remind NO_PHYSICAL_MIX handling rules per fertilizer chemistry
  if (newType === 'UREA') {
    noPhysicalMixNotices.push(
      'Larangan Campur Kering (NO_PHYSICAL_MIX): Urea DILARANG dicampur kering dalam satu wadah dengan Borate 46, Dolomit, SP-36, MOP, maupun Samhumat Basic Compound (pH 8,8).'
    );
  } else if (newType === 'BORAT') {
    noPhysicalMixNotices.push(
      'Larangan Campur Kering (NO_PHYSICAL_MIX): Borate 46 boleh ditabur hari yang sama di piringan dengan Urea, tetapi DILARANG dicampur kering dalam satu wadah.'
    );
  } else if (newType === 'DOLOMIT') {
    noPhysicalMixNotices.push(
      'Larangan Campur Fisik (NO_PHYSICAL_MIX): Dolomit bersifat basa karbonat; DILARANG dicampur dalam karung/ember dengan Urea, ZA, SP-36, RP, Borat, maupun NPK majemuk.'
    );
  } else if (newType === 'SP36') {
    noPhysicalMixNotices.push(
      'Larangan Campur Kering (NO_PHYSICAL_MIX): SP-36 bersifat higroskopis & asam bebas; DILARANG dicampur fisik dengan Urea atau Dolomit sebelum penaburan.'
    );
  } else if (newType === 'MOP') {
    noPhysicalMixNotices.push(
      'Aturan Tabur Kering (NO_PHYSICAL_MIX): Hindari mencampur kering MOP dengan Urea dalam ember/karung yang disimpan karena cepat menarik uap air dan menekan akar bila menumpuk.'
    );
  } else if (isNpkCompoundType(newType)) {
    noPhysicalMixNotices.push(
      'Aturan Majemuk NPK (NO_PHYSICAL_MIX): Taburkan NPK secara mandiri di piringan; DILARANG mencampur fisik dengan Dolomit/kapur pertanian agar N dan P tidak rusak.'
    );
  }

  const highestRisk: IncompatibilityWarning['riskLevel'] = conflictingLogs.some(
    (c) => c.riskLevel === 'HIGH_BLOCK'
  )
    ? 'HIGH_BLOCK'
    : conflictingLogs.length > 0
    ? 'MEDIUM_WARN'
    : noPhysicalMixNotices.length > 0
    ? 'NO_PHYSICAL_MIX'
    : 'NONE';

  const requiredMinGapDays: 7 | 14 | 21 | undefined = conflictingLogs.some(
    (c) => c.minGapDays === 21
  )
    ? 21
    : conflictingLogs.some((c) => c.minGapDays === 14)
    ? 14
    : conflictingLogs.some((c) => c.minGapDays === 7)
    ? 7
    : undefined;

  if (conflictingLogs.length === 0) {
    return {
      hasConflict: false,
      severity: 'none',
      riskLevel: highestRisk,
      conflictingLogs: [],
      summary: '',
      noPhysicalMixNotices,
    };
  }

  let earliestSafeDate: string | undefined;
  for (const c of conflictingLogs) {
    const candidate = addDaysToIsoDate(c.date, c.minGapDays ?? 14);
    if (!earliestSafeDate || candidate > earliestSafeDate) {
      earliestSafeDate = candidate;
    }
  }

  return {
    hasConflict: true,
    severity: 'danger',
    riskLevel: highestRisk,
    requiredMinGapDays,
    earliestSafeDate,
    conflictingLogs,
    summary: conflictingLogs[0].reason,
    noPhysicalMixNotices,
  };
}

export function addDaysToIsoDate(dateIso: string, days: number): string {
  const ms = Date.parse(`${dateIso}T00:00:00Z`);
  if (!Number.isFinite(ms)) return dateIso;
  const next = new Date(ms + days * 86400000);
  return next.toISOString().slice(0, 10);
}

export interface ActiveBlockGapRiskItem {
  latestLogDate: string;
  latestFertilizerType: FertilizerType;
  latestFertilizerLabel: string;
  daysElapsed: number;
  requiredGapDays: 7 | 14 | 21;
  earliestSafeDate: string;
  affectedTargetLabel: string;
  severity: 'HIGH_BLOCK' | 'MEDIUM_WARN';
  scientificNote?: string;
}

export function summarizeActiveBlockGapRisks(
  blockLogs: FertilizationLog[],
  targetDateIso: string
): ActiveBlockGapRiskItem[] {
  const sortedDesc = [...blockLogs].sort((a, b) => b.date.localeCompare(a.date));
  const latestByType = new Map<FertilizerType, FertilizationLog>();
  for (const log of sortedDesc) {
    if (!latestByType.has(log.fertilizer_type)) {
      latestByType.set(log.fertilizer_type, log);
    }
  }

  const risks: ActiveBlockGapRiskItem[] = [];

  const dolomitLog = latestByType.get('DOLOMIT');
  if (dolomitLog && dolomitLog.date <= targetDateIso) {
    const elapsed = diffDaysInclusive(targetDateIso, dolomitLog.date);
    if (elapsed < 21) {
      risks.push({
        latestLogDate: dolomitLog.date,
        latestFertilizerType: 'DOLOMIT',
        latestFertilizerLabel: FERTILIZER_LABELS.DOLOMIT,
        daysElapsed: elapsed,
        requiredGapDays: 21,
        earliestSafeDate: addDaysToIsoDate(dolomitLog.date, 21),
        affectedTargetLabel: 'Urea / ZA',
        severity: 'HIGH_BLOCK',
        scientificNote:
          'Mencegah penguapan gas amonia (NH₃) akibat pH basa Dolomit — berlaku juga untuk seluruh formulasi Majemuk NPK.',
      });
    }
    if (elapsed < 14) {
      risks.push({
        latestLogDate: dolomitLog.date,
        latestFertilizerType: 'DOLOMIT',
        latestFertilizerLabel: FERTILIZER_LABELS.DOLOMIT,
        daysElapsed: elapsed,
        requiredGapDays: 14,
        earliestSafeDate: addDaysToIsoDate(dolomitLog.date, 14),
        affectedTargetLabel: 'Rock Phosphate (RP 26–28%) / SP-36',
        severity: 'MEDIUM_WARN',
        scientificNote:
          'Mencegah fiksasi fosfat oleh Ca²⁺ serta presipitasi Boron (berlaku pula untuk aplikasi Borat).',
      });
    }
  }

  for (const ammType of ['UREA', 'ZA'] as FertilizerType[]) {
    const log = latestByType.get(ammType);
    if (log && log.date <= targetDateIso) {
      const elapsed = diffDaysInclusive(targetDateIso, log.date);
      if (elapsed < 21) {
        risks.push({
          latestLogDate: log.date,
          latestFertilizerType: ammType,
          latestFertilizerLabel: FERTILIZER_LABELS[ammType],
          daysElapsed: elapsed,
          requiredGapDays: 21,
          earliestSafeDate: addDaysToIsoDate(log.date, 21),
          affectedTargetLabel: 'Dolomit',
          severity: 'HIGH_BLOCK',
          scientificNote: 'Menghindari volatilisasi N amoniakal oleh karbonat Dolomit.',
        });
      }
      if (elapsed < 7) {
        risks.push({
          latestLogDate: log.date,
          latestFertilizerType: ammType,
          latestFertilizerLabel: FERTILIZER_LABELS[ammType],
          daysElapsed: elapsed,
          requiredGapDays: 7,
          earliestSafeDate: addDaysToIsoDate(log.date, 7),
          affectedTargetLabel: ammType === 'UREA' ? 'MOP / SP-36' : 'SP-36',
          severity: 'MEDIUM_WARN',
          scientificNote:
            'Menurunkan risiko tekanan osmotik (salt index tinggi) dan reaksi higroskopis di piringan.',
        });
      }
    }
  }

  for (const phosType of ['RP', 'RP_27', 'RP_26', 'SP36'] as FertilizerType[]) {
    const log = latestByType.get(phosType);
    if (log && log.date <= targetDateIso) {
      const elapsed = diffDaysInclusive(targetDateIso, log.date);
      if (elapsed < 14) {
        risks.push({
          latestLogDate: log.date,
          latestFertilizerType: phosType,
          latestFertilizerLabel: FERTILIZER_LABELS[phosType],
          daysElapsed: elapsed,
          requiredGapDays: 14,
          earliestSafeDate: addDaysToIsoDate(log.date, 14),
          affectedTargetLabel: 'Dolomit / Kieserite',
          severity: 'MEDIUM_WARN',
          scientificNote:
            'Menjaga pelarutan fosfat optimal tanpa terhambat basa karbonat maupun sulfat pekat.',
        });
      }
    }
  }

  const kiesLog = latestByType.get('KIESERITE_25');
  if (kiesLog && kiesLog.date <= targetDateIso) {
    const elapsed = diffDaysInclusive(targetDateIso, kiesLog.date);
    if (elapsed < 14) {
      risks.push({
        latestLogDate: kiesLog.date,
        latestFertilizerType: 'KIESERITE_25',
        latestFertilizerLabel: FERTILIZER_LABELS.KIESERITE_25,
        daysElapsed: elapsed,
        requiredGapDays: 14,
        earliestSafeDate: addDaysToIsoDate(kiesLog.date, 14),
        affectedTargetLabel: 'MOP / Rock Phosphate / SP-36',
        severity: 'MEDIUM_WARN',
        scientificNote:
          'Menghindari antagonisme kation K⁺–Mg²⁺ dan menjaga kelarutan P di zona perakaran.',
      });
    }
  }

  const mopLog = latestByType.get('MOP');
  if (mopLog && mopLog.date <= targetDateIso) {
    const elapsed = diffDaysInclusive(targetDateIso, mopLog.date);
    if (elapsed < 14) {
      risks.push({
        latestLogDate: mopLog.date,
        latestFertilizerType: 'MOP',
        latestFertilizerLabel: FERTILIZER_LABELS.MOP,
        daysElapsed: elapsed,
        requiredGapDays: 14,
        earliestSafeDate: addDaysToIsoDate(mopLog.date, 14),
        affectedTargetLabel: 'Kieserite 25%',
        severity: 'MEDIUM_WARN',
        scientificNote: 'Mengurangi kompetisi serapan Mg²⁺ oleh ion K⁺ berlebih (antagonisme K–Mg).',
      });
    }
    if (elapsed < 7) {
      risks.push({
        latestLogDate: mopLog.date,
        latestFertilizerType: 'MOP',
        latestFertilizerLabel: FERTILIZER_LABELS.MOP,
        daysElapsed: elapsed,
        requiredGapDays: 7,
        earliestSafeDate: addDaysToIsoDate(mopLog.date, 7),
        affectedTargetLabel: 'Urea',
        severity: 'MEDIUM_WARN',
        scientificNote: 'Menghindari akumulasi indeks garam & penggumpalan Urea–KCl di permukaan tanah.',
      });
    }
  }

  const boratLog = latestByType.get('BORAT');
  if (boratLog && boratLog.date <= targetDateIso) {
    const elapsed = diffDaysInclusive(targetDateIso, boratLog.date);
    if (elapsed < 14) {
      risks.push({
        latestLogDate: boratLog.date,
        latestFertilizerType: 'BORAT',
        latestFertilizerLabel: FERTILIZER_LABELS.BORAT,
        daysElapsed: elapsed,
        requiredGapDays: 14,
        earliestSafeDate: addDaysToIsoDate(boratLog.date, 14),
        affectedTargetLabel: 'Dolomit',
        severity: 'MEDIUM_WARN',
        scientificNote: 'Mencegah presipitasi Ca-borat akibat kenaikan pH dari Dolomit.',
      });
    }
  }

  for (const npkType of [
    'NPK_13_6_27_4',
    'NPK_13_8_27_4_05B',
    'NPK_15_10_12',
    'NPK_12_12_17_TE',
    'NPK_16_16_16',
    'NPK_15_15_6_4',
  ] as FertilizerType[]) {
    const log = latestByType.get(npkType);
    if (log && log.date <= targetDateIso) {
      const elapsed = diffDaysInclusive(targetDateIso, log.date);
      if (elapsed < 21) {
        risks.push({
          latestLogDate: log.date,
          latestFertilizerType: npkType,
          latestFertilizerLabel: FERTILIZER_LABELS[npkType],
          daysElapsed: elapsed,
          requiredGapDays: 21,
          earliestSafeDate: addDaysToIsoDate(log.date, 21),
          affectedTargetLabel: 'Dolomit',
          severity: 'HIGH_BLOCK',
          scientificNote:
            'Mencegah kehilangan N-NH₃ dan fiksasi P larut dalam granul NPK oleh basa Dolomit.',
        });
      }
    }
  }

  return risks.sort((a, b) => a.daysElapsed - b.daysElapsed);
}

export type CoreFertilizerCode = 'UREA' | 'RP' | 'MOP' | 'DOLOMIT' | 'BORAT';

export interface AnnualFertilizerItemProgress {
  type: CoreFertilizerCode;
  label: string;
  sackWeightKg: number;
  targetKgYear: number;
  targetSacksYear: number;
  targetKgToDate: number;
  realizedKg: number;
  realizedSacksEquivalent: number;
  remainingKgYear: number;
  remainingSacksYear: number;
  remainingToDateKg: number;
  completionPct: number;
  toDateCompletionPct: number;
  status: 'SELESAI' | 'SESUAI_JADWAL' | 'TERTINGGAL' | 'BELUM_DIMULAI';
}

export interface AnnualFertilizationProgress {
  year: number;
  splitsPerYear: 2 | 3;
  activePeriodIndex: 1 | 2 | 3;
  activePeriodLabel: string;
  toDateSharePct: number;
  targetKgYear: number;
  targetSacksYear: number;
  targetKgToDate: number;
  realizedEquivalentKg: number;
  realizedRawKg: number;
  realizedSacksTotal: number;
  remainingKgYear: number;
  remainingToDateKg: number;
  overallPct: number;
  toDatePct: number;
  unmappedOtherKg: number;
  unmappedOtherSacks: number;
  mappedCustomOtherKg: number;
  mappedCustomOtherSacks: number;
  applicationsCountYear: number;
  items: AnnualFertilizerItemProgress[];
  nutrientRemoval?: NutrientRemovalSummary;
}

export const CUSTOM_FERTILIZER_PRESETS: Array<{
  id: string;
  label: string;
  sampleName: string;
  nutrients: CustomNutrientProfile;
}> = [
  {
    id: 'npk_12_12_17_2',
    label: 'NPK 12-12-17-2',
    sampleName: 'NPK 12-12-17-2',
    nutrients: { n_pct: 12, p_pct: 12, k_pct: 17, mg_pct: 2 },
  },
  {
    id: 'npk_15_15_15',
    label: 'NPK 15-15-15',
    sampleName: 'NPK 15-15-15',
    nutrients: { n_pct: 15, p_pct: 15, k_pct: 15 },
  },
  {
    id: 'kompos_organik',
    label: 'Kompos / Organik',
    sampleName: 'Kompos / Pupuk Organik',
    nutrients: { n_pct: 1.5, p_pct: 0.8, k_pct: 1.2, mg_pct: 0.4 },
  },
  {
    id: 'kieserite_27',
    label: 'Kieserite 27%',
    sampleName: 'Kieserite 27% MgO',
    nutrients: { mg_pct: 27 },
  },
];

export function sanitizeCustomNutrients(raw?: CustomNutrientProfile | null): CustomNutrientProfile | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const out: CustomNutrientProfile = {};
  const clamp = (val: unknown, max: number): number | undefined => {
    if (typeof val !== 'number' || !Number.isFinite(val) || val <= 0) return undefined;
    return Math.min(max, Math.round(val * 100) / 100);
  };
  const n = clamp(raw.n_pct, 100);
  const p = clamp(raw.p_pct, 100);
  const k = clamp(raw.k_pct, 100);
  const mg = clamp(raw.mg_pct, 100);
  const b = clamp(raw.b_pct, 50);
  if (n !== undefined) out.n_pct = n;
  if (p !== undefined) out.p_pct = p;
  if (k !== undefined) out.k_pct = k;
  if (mg !== undefined) out.mg_pct = mg;
  if (b !== undefined) out.b_pct = b;
  return Object.keys(out).length > 0 ? out : undefined;
}

export function hasCustomNutrients(nutrients?: CustomNutrientProfile | null): boolean {
  return Boolean(sanitizeCustomNutrients(nutrients));
}

export function formatCustomNutrientsSummary(nutrients?: CustomNutrientProfile | null): string {
  const clean = sanitizeCustomNutrients(nutrients);
  if (!clean) return '';
  const parts: string[] = [];
  if (clean.n_pct !== undefined) parts.push(`N ${clean.n_pct}%`);
  if (clean.p_pct !== undefined) parts.push(`P₂O₅ ${clean.p_pct}%`);
  if (clean.k_pct !== undefined) parts.push(`K₂O ${clean.k_pct}%`);
  if (clean.mg_pct !== undefined) parts.push(`MgO ${clean.mg_pct}%`);
  if (clean.b_pct !== undefined) parts.push(`B ${clean.b_pct}%`);
  return parts.join(' · ');
}

export function computeCustomFertilizerEquivalents(
  nutrients?: CustomNutrientProfile | null
): Partial<Record<CoreFertilizerCode, number>> {
  const clean = sanitizeCustomNutrients(nutrients);
  if (!clean) return {};
  const eq: Partial<Record<CoreFertilizerCode, number>> = {};
  if (clean.n_pct) eq.UREA = clean.n_pct / 100 / 0.46;
  if (clean.p_pct) eq.RP = clean.p_pct / 100 / 0.28;
  if (clean.k_pct) eq.MOP = clean.k_pct / 100 / 0.6;
  if (clean.mg_pct) eq.DOLOMIT = clean.mg_pct / 100 / 0.18;
  if (clean.b_pct) eq.BORAT = ((clean.b_pct / 100) * 3.22) / 0.46;
  return eq;
}

const FERTILIZER_EQUIV_TO_CORE: Record<
  FertilizerType,
  Partial<Record<CoreFertilizerCode, number>>
> = {
  UREA: { UREA: 1 },
  ZA: { UREA: 21 / 46 },
  RP: { RP: 1 },
  RP_27: { RP: 27 / 28 },
  RP_26: { RP: 26 / 28 },
  SP36: { RP: 36 / 28 },
  MOP: { MOP: 1 },
  DOLOMIT: { DOLOMIT: 1 },
  KIESERITE_25: { DOLOMIT: 25 / 18 },
  BORAT: { BORAT: 1 },
  NPK_13_6_27_4: {
    UREA: 0.13 / 0.46,
    RP: 0.06 / 0.28,
    MOP: 0.27 / 0.6,
    DOLOMIT: 0.04 / 0.18,
    BORAT: (0.0065 * 3.22) / 0.46,
  },
  NPK_13_8_27_4_05B: {
    UREA: 0.13 / 0.46,
    RP: 0.08 / 0.28,
    MOP: 0.27 / 0.6,
    DOLOMIT: 0.04 / 0.18,
    BORAT: (0.005 * 3.22) / 0.46,
  },
  NPK_15_10_12: {
    UREA: 0.15 / 0.46,
    RP: 0.1 / 0.28,
    MOP: 0.12 / 0.6,
  },
  NPK_12_12_17_TE: {
    UREA: 0.12 / 0.46,
    RP: 0.12 / 0.28,
    MOP: 0.17 / 0.6,
    DOLOMIT: 0.02 / 0.18,
  },
  NPK_16_16_16: {
    UREA: 0.16 / 0.46,
    RP: 0.16 / 0.28,
    MOP: 0.16 / 0.6,
  },
  NPK_15_15_6_4: {
    UREA: 0.15 / 0.46,
    RP: 0.15 / 0.28,
    MOP: 0.06 / 0.6,
    DOLOMIT: 0.04 / 0.18,
  },
  PUPUK_LAIN: {},
};

export function calculateAnnualFertilizationProgress(
  block: Pick<
    BlockProfile,
    | 'id'
    | 'area_ha'
    | 'planting_year'
    | 'total_palms'
    | 'soil_type'
    | 'topography'
    | 'seed_status'
    | 'lab_correction'
  >,
  fertilizations: FertilizationLog[],
  options: {
    currentYear?: number;
    currentMonth?: number;
    applyLabCorrection?: boolean;
    harvests?: HarvestLog[];
  } = {}
): AnnualFertilizationProgress {
  const now = new Date();
  const targetYear = options.currentYear ?? now.getFullYear();
  const targetMonth = Math.max(1, Math.min(12, options.currentMonth ?? now.getMonth() + 1));

  const plan = calculateSmartPmhPlan(block, {
    currentYear: targetYear,
    applyLabCorrection: options.applyLabCorrection,
    harvests: options.harvests,
  });

  const yearPrefix = `${targetYear}-`;
  const yearLogs = fertilizations.filter(
    (f) => f.block_id === block.id && typeof f.date === 'string' && f.date.startsWith(yearPrefix)
  );

  const realizedByCore: Record<CoreFertilizerCode, number> = {
    UREA: 0,
    RP: 0,
    MOP: 0,
    DOLOMIT: 0,
    BORAT: 0,
  };
  let realizedRawKg = 0;
  let realizedSacksTotal = 0;
  let unmappedOtherKg = 0;
  let unmappedOtherSacks = 0;
  let mappedCustomOtherKg = 0;
  let mappedCustomOtherSacks = 0;

  for (const log of yearLogs) {
    const kg = Number.isFinite(log.total_kg) ? Math.max(0, log.total_kg) : 0;
    const sacks = Number.isFinite(log.sacks_used) ? Math.max(0, log.sacks_used) : 0;
    realizedRawKg += kg;
    realizedSacksTotal += sacks;

    if (log.fertilizer_type === 'PUPUK_LAIN') {
      const customEq = computeCustomFertilizerEquivalents(log.custom_nutrients);
      const customKeys = Object.keys(customEq) as CoreFertilizerCode[];
      if (customKeys.length > 0) {
        mappedCustomOtherKg += kg;
        mappedCustomOtherSacks += sacks;
        for (const coreKey of customKeys) {
          const ratio = customEq[coreKey];
          if (ratio && ratio > 0) {
            realizedByCore[coreKey] += kg * ratio;
          }
        }
      } else {
        unmappedOtherKg += kg;
        unmappedOtherSacks += sacks;
      }
      continue;
    }

    const eq = FERTILIZER_EQUIV_TO_CORE[log.fertilizer_type];
    if (!eq) continue;
    for (const coreKey of ['UREA', 'RP', 'MOP', 'DOLOMIT', 'BORAT'] as CoreFertilizerCode[]) {
      const ratio = eq[coreKey];
      if (ratio && ratio > 0) {
        realizedByCore[coreKey] += kg * ratio;
      }
    }
  }

  let activePeriodIndex: 1 | 2 | 3 = 1;
  let activePeriodLabel = 'Semester 1 (Jan–Jun)';
  let toDateRatio = 0.5;
  let toDateSharePct = 50;

  if (plan.splitsPerYear === 2) {
    if (targetMonth <= 6) {
      activePeriodIndex = 1;
      activePeriodLabel = 'Semester 1 (Jan–Jun)';
      toDateRatio = 0.5;
      toDateSharePct = 50;
    } else {
      activePeriodIndex = 2;
      activePeriodLabel = 'Semester 2 (Jul–Des)';
      toDateRatio = 1.0;
      toDateSharePct = 100;
    }
  } else {
    if (targetMonth <= 4) {
      activePeriodIndex = 1;
      activePeriodLabel = 'Aplikasi 1 (Jan–Apr)';
      toDateRatio = 0.35;
      toDateSharePct = 35;
    } else if (targetMonth <= 8) {
      activePeriodIndex = 2;
      activePeriodLabel = 'Aplikasi 2 (Mei–Agu)';
      toDateRatio = 0.7;
      toDateSharePct = 70;
    } else {
      activePeriodIndex = 3;
      activePeriodLabel = 'Aplikasi 3 (Sep–Des)';
      toDateRatio = 1.0;
      toDateSharePct = 100;
    }
  }

  let totalTargetKg = 0;
  let totalTargetSacks = 0;
  let totalTargetToDate = 0;
  let totalCappedRealized = 0;
  let totalRealizedEquiv = 0;
  let totalCappedToDate = 0;

  const items: AnnualFertilizerItemProgress[] = plan.doses.map((dose) => {
    const targetKgYear = round1(dose.totalKgYear);
    const targetKgToDate = round1(targetKgYear * toDateRatio);
    const realizedKg = round1(realizedByCore[dose.type] ?? 0);
    const realizedSacksEquivalent =
      dose.sackWeightKg > 0 ? Math.round((realizedKg / dose.sackWeightKg) * 10) / 10 : 0;
    const remainingKgYear = Math.max(0, round1(targetKgYear - realizedKg));
    const remainingSacksYear =
      remainingKgYear > 0 && dose.sackWeightKg > 0
        ? Math.ceil(remainingKgYear / dose.sackWeightKg)
        : 0;
    const remainingToDateKg = Math.max(0, round1(targetKgToDate - realizedKg));

    const completionPct =
      targetKgYear > 0 ? Math.min(100, Math.round((realizedKg / targetKgYear) * 100)) : 0;
    const toDateCompletionPct =
      targetKgToDate > 0 ? Math.min(100, Math.round((realizedKg / targetKgToDate) * 100)) : 0;

    let status: AnnualFertilizerItemProgress['status'] = 'BELUM_DIMULAI';
    if (targetKgYear <= 0 || realizedKg >= targetKgYear) {
      status = 'SELESAI';
    } else if (realizedKg <= 0) {
      status = 'BELUM_DIMULAI';
    } else if (realizedKg >= targetKgToDate * 0.9) {
      status = 'SESUAI_JADWAL';
    } else {
      status = 'TERTINGGAL';
    }

    totalTargetKg += targetKgYear;
    totalTargetSacks += dose.totalSacksYear;
    totalTargetToDate += targetKgToDate;
    totalCappedRealized += Math.min(realizedKg, targetKgYear);
    totalRealizedEquiv += realizedKg;
    totalCappedToDate += Math.min(realizedKg, targetKgToDate);

    return {
      type: dose.type,
      label: dose.name,
      sackWeightKg: dose.sackWeightKg,
      targetKgYear,
      targetSacksYear: dose.totalSacksYear,
      targetKgToDate,
      realizedKg,
      realizedSacksEquivalent,
      remainingKgYear,
      remainingSacksYear,
      remainingToDateKg,
      completionPct,
      toDateCompletionPct,
      status,
    };
  });

  const overallPct =
    totalTargetKg > 0 ? Math.min(100, Math.round((totalCappedRealized / totalTargetKg) * 100)) : 0;
  const toDatePct =
    totalTargetToDate > 0
      ? Math.min(100, Math.round((totalCappedToDate / totalTargetToDate) * 100))
      : 0;

  return {
    year: targetYear,
    splitsPerYear: plan.splitsPerYear,
    activePeriodIndex,
    activePeriodLabel,
    toDateSharePct,
    targetKgYear: round1(totalTargetKg),
    targetSacksYear: totalTargetSacks,
    targetKgToDate: round1(totalTargetToDate),
    realizedEquivalentKg: round1(totalRealizedEquiv),
    realizedRawKg: round1(realizedRawKg),
    realizedSacksTotal: Math.round(realizedSacksTotal * 100) / 100,
    remainingKgYear: Math.max(0, round1(totalTargetKg - totalCappedRealized)),
    remainingToDateKg: Math.max(0, round1(totalTargetToDate - totalCappedToDate)),
    overallPct,
    toDatePct,
    unmappedOtherKg: round1(unmappedOtherKg),
    unmappedOtherSacks: Math.round(unmappedOtherSacks * 100) / 100,
    mappedCustomOtherKg: round1(mappedCustomOtherKg),
    mappedCustomOtherSacks: Math.round(mappedCustomOtherSacks * 100) / 100,
    applicationsCountYear: yearLogs.length,
    items,
    nutrientRemoval: plan.nutrientRemoval,
  };
}

export type SingleNutrientGroup = 'N' | 'P2O5';

export type SingleFertilizerOptionId =
  | 'UREA_46'
  | 'ZA_21'
  | 'RP_28'
  | 'RP_27'
  | 'RP_26'
  | 'SP36_36'
  | 'TSP_46';

export interface SingleFertilizerSpec {
  id: SingleFertilizerOptionId;
  label: string;
  shortLabel: string;
  nutrientGroup: SingleNutrientGroup;
  nutrientName: string;
  gradePercent: number;
  fraction: number;
  agronomicNote: string;
}

export const SINGLE_FERTILIZER_OPTIONS: Record<SingleFertilizerOptionId, SingleFertilizerSpec> = {
  UREA_46: {
    id: 'UREA_46',
    label: 'Urea (46% N)',
    shortLabel: 'Urea 46%',
    nutrientGroup: 'N',
    nutrientName: 'Nitrogen (N)',
    gradePercent: 46,
    fraction: 0.46,
    agronomicNote: 'Nitrogen cepat larut; hindari tabur saat kemarau ekstrem & jaga jeda ≥21 hari dari Dolomit.',
  },
  ZA_21: {
    id: 'ZA_21',
    label: 'ZA (21% N)',
    shortLabel: 'ZA 21%',
    nutrientGroup: 'N',
    nutrientName: 'Nitrogen (N)',
    gradePercent: 21,
    fraction: 0.21,
    agronomicNote: 'Sumber Nitrogen sekaligus Sulfur (±24% S); jaga jeda ≥21 hari dari Dolomit.',
  },
  RP_28: {
    id: 'RP_28',
    label: 'Rock Phosphate / RP (28% P₂O₅)',
    shortLabel: 'RP 28%',
    nutrientGroup: 'P2O5',
    nutrientName: 'Fosfat (P₂O₅)',
    gradePercent: 28,
    fraction: 0.28,
    agronomicNote: 'Sumber P standar PPKS (lepas lambat) untuk tanah mineral masam/gambut; jeda ≥14 hari dari Dolomit.',
  },
  RP_27: {
    id: 'RP_27',
    label: 'Rock Phosphate / RP (27% P₂O₅)',
    shortLabel: 'RP 27%',
    nutrientGroup: 'P2O5',
    nutrientName: 'Fosfat (P₂O₅)',
    gradePercent: 27,
    fraction: 0.27,
    agronomicNote: 'Alternatif Rock Phosphate kadar 27% P₂O₅; butuh +3,7% bobot lebih banyak dibanding RP 28% & jeda ≥14 hari dari Dolomit.',
  },
  RP_26: {
    id: 'RP_26',
    label: 'Rock Phosphate / RP (26% P₂O₅)',
    shortLabel: 'RP 26%',
    nutrientGroup: 'P2O5',
    nutrientName: 'Fosfat (P₂O₅)',
    gradePercent: 26,
    fraction: 0.26,
    agronomicNote: 'Alternatif Rock Phosphate kadar 26% P₂O₅; butuh +7,7% bobot lebih banyak dibanding RP 28% & jeda ≥14 hari dari Dolomit.',
  },
  SP36_36: {
    id: 'SP36_36',
    label: 'SP-36 (36% P₂O₅)',
    shortLabel: 'SP-36 (36%)',
    nutrientGroup: 'P2O5',
    nutrientName: 'Fosfat (P₂O₅)',
    gradePercent: 36,
    fraction: 0.36,
    agronomicNote: 'Fosfat cepat larut (36% P₂O₅); hemat bobot karung & tetap wajib jeda ≥14 hari dari Dolomit.',
  },
  TSP_46: {
    id: 'TSP_46',
    label: 'TSP (46% P₂O₅)',
    shortLabel: 'TSP 46%',
    nutrientGroup: 'P2O5',
    nutrientName: 'Fosfat (P₂O₅)',
    gradePercent: 46,
    fraction: 0.46,
    agronomicNote: 'Triple Super Phosphate (46% P₂O₅) paling pekat & cepat tersedia; sangat efisien menggantikan RP 26–28% maupun SP-36.',
  },
};

export interface FlexibleSingleSubstitutionResult {
  sourceId: SingleFertilizerOptionId;
  targetId: SingleFertilizerOptionId;
  sourceLabel: string;
  targetLabel: string;
  nutrientGroup: SingleNutrientGroup;
  nutrientName: string;
  isCompatibleGroup: boolean;
  pureNutrientKg: number;
  targetKg: number;
  targetSacks: number;
  sackWeightKg: number;
  equivalenceRatio: number;
  agronomicNote: string;
}

export function convertSingleFertilizerByOption(
  sourceId: SingleFertilizerOptionId,
  targetId: SingleFertilizerOptionId,
  sourceKg: number
): FlexibleSingleSubstitutionResult {
  const source = SINGLE_FERTILIZER_OPTIONS[sourceId];
  const target = SINGLE_FERTILIZER_OPTIONS[targetId];
  const safeKg = Number.isFinite(sourceKg) ? Math.max(0, sourceKg) : 0;

  if (source.nutrientGroup !== target.nutrientGroup) {
    return {
      sourceId,
      targetId,
      sourceLabel: source.label,
      targetLabel: target.label,
      nutrientGroup: source.nutrientGroup,
      nutrientName: source.nutrientName,
      isCompatibleGroup: false,
      pureNutrientKg: 0,
      targetKg: 0,
      targetSacks: 0,
      sackWeightKg: 50,
      equivalenceRatio: 0,
      agronomicNote: `${source.label} mengandung ${source.nutrientName}, tidak dapat menggantikan ${target.label} (${target.nutrientName}). Pilih pupuk pengganti dengan unsur hara utama yang sama.`,
    };
  }

  const pureNutrientKg = round2(safeKg * source.fraction);
  const targetKg = round2(pureNutrientKg / target.fraction);
  const equivalenceRatio = Math.round((source.fraction / target.fraction) * 1000) / 1000;

  return {
    sourceId,
    targetId,
    sourceLabel: source.label,
    targetLabel: target.label,
    nutrientGroup: source.nutrientGroup,
    nutrientName: source.nutrientName,
    isCompatibleGroup: true,
    pureNutrientKg,
    targetKg,
    targetSacks: targetKg > 0 ? Math.ceil(targetKg / 50) : 0,
    sackWeightKg: 50,
    equivalenceRatio,
    agronomicNote: target.agronomicNote,
  };
}

export type SingleSubstitutionPair = 'UREA_TO_ZA' | 'ZA_TO_UREA' | 'RP_TO_SP36' | 'SP36_TO_RP';

export interface SingleSubstitutionResult {
  pair: SingleSubstitutionPair;
  sourceLabel: string;
  targetLabel: string;
  nutrientName: string;
  pureNutrientKg: number;
  targetKg: number;
  targetSacks: number;
  sackWeightKg: number;
}

export function convertSingleFertilizer(
  pair: SingleSubstitutionPair,
  sourceKg: number
): SingleSubstitutionResult {
  const pairMap: Record<SingleSubstitutionPair, [SingleFertilizerOptionId, SingleFertilizerOptionId]> = {
    UREA_TO_ZA: ['UREA_46', 'ZA_21'],
    ZA_TO_UREA: ['ZA_21', 'UREA_46'],
    RP_TO_SP36: ['RP_28', 'SP36_36'],
    SP36_TO_RP: ['SP36_36', 'RP_28'],
  };
  const [src, tgt] = pairMap[pair];
  const res = convertSingleFertilizerByOption(src, tgt, sourceKg);
  return {
    pair,
    sourceLabel: res.sourceLabel,
    targetLabel: res.targetLabel,
    nutrientName: res.nutrientName,
    pureNutrientKg: res.pureNutrientKg,
    targetKg: res.targetKg,
    targetSacks: res.targetSacks,
    sackWeightKg: res.sackWeightKg,
  };
}

export type NpkFormulaCode = 'NPK_13_6_27_4' | 'NPK_16_16_16' | 'NPK_15_15_6_4';

export interface NpkPathwayEvaluation {
  suitability: 'optimal' | 'partial_substitution' | 'mismatch_warning';
  badgeLabel: string;
  pathwayTitle: string;
  summary: string;
  recommendation: string;
}

export interface NpkConversionResult {
  formula: NpkFormulaCode;
  formulaLabel: string;
  limitingNutrient: 'N' | 'P₂O₅' | 'K₂O' | 'MgO';
  npkKg: number;
  npkSacks: number;
  requiredNutrientsKg: { N: number; P2O5: number; K2O: number; MgO: number };
  suppliedByNpkKg: { N: number; P2O5: number; K2O: number; MgO: number; B2O3: number };
  coveragePct: { N: number; P2O5: number; K2O: number; MgO: number };
  topUpSingleKg: {
    UREA: number;
    RP: number;
    MOP: number;
    DOLOMIT: number;
  };
  topUpSacks: {
    UREA: number;
    RP: number;
    MOP: number;
    DOLOMIT: number;
  };
  evaluation: NpkPathwayEvaluation;
}

const NPK_GRADE_FRACTIONS: Record<
  NpkFormulaCode,
  { label: string; N: number; P2O5: number; K2O: number; MgO: number; B_elemental: number }
> = {
  NPK_13_6_27_4: {
    label: 'NPK 13-6-27-4 + 0,65% B',
    N: 0.13,
    P2O5: 0.06,
    K2O: 0.27,
    MgO: 0.04,
    B_elemental: 0.0065,
  },
  NPK_16_16_16: {
    label: 'NPK 16-16-16',
    N: 0.16,
    P2O5: 0.16,
    K2O: 0.16,
    MgO: 0,
    B_elemental: 0,
  },
  NPK_15_15_6_4: {
    label: 'NPK 15-15-6-4',
    N: 0.15,
    P2O5: 0.15,
    K2O: 0.06,
    MgO: 0.04,
    B_elemental: 0,
  },
};

function calcCoveragePct(supplied: number, required: number): number {
  if (required <= 0) return supplied > 0 ? 100 : 0;
  return Math.min(100, Math.round((supplied / required) * 100));
}

function buildNpkEvaluation(
  formula: NpkFormulaCode,
  isTbm: boolean,
  coveragePct: { N: number; P2O5: number; K2O: number; MgO: number },
  limitingNutrient: 'N' | 'P₂O₅' | 'K₂O' | 'MgO'
): NpkPathwayEvaluation {
  if (formula === 'NPK_13_6_27_4') {
    if (isTbm) {
      return {
        suitability: 'partial_substitution',
        badgeLabel: 'Formula Sawit TM',
        pathwayTitle: 'Jalur Substitusi NPK 13-6-27-4 + 0,65% B pada Blok TBM',
        summary: `Formula 13-6-27-4 dirancang untuk fase TM (tinggi Kalium 27%). Pada blok TBM, pembatas utama jatuh di ${limitingNutrient} dan baru menutup ${coveragePct.P2O5}% kebutuhan P₂O₅ serta ${coveragePct.N}% N.`,
        recommendation:
          'Untuk TBM (umur 0–3 tahun), pertimbangkan NPK khusus TBM (seperti NPK 15-15-6-4 atau 12-12-17-2 + TE) agar suplai P₂O₅ dan N lebih efisien.',
      };
    }
    return {
      suitability: 'optimal',
      badgeLabel: 'Optimal Sawit TM',
      pathwayTitle: 'Formula Standar Sawit Menghasilkan (TM)',
      summary: `NPK 13-6-27-4 + 0,65% B cocok dengan rasio hara TM: menyuplai ${coveragePct.K2O}% K₂O, ${coveragePct.P2O5}% P₂O₅, ${coveragePct.MgO}% MgO, ${coveragePct.N}% N, serta tambahan Boron (0,65% B ≈ 2,09% B₂O₃).`,
      recommendation:
        'Jangkar hara pembatas terkecil memastikan tidak ada unsur yang overdosis; cukup lengkapi sisa hara dengan pupuk tunggal top-up di samping.',
    };
  }

  if (formula === 'NPK_16_16_16') {
    return {
      suitability: 'partial_substitution',
      badgeLabel: 'Substitusi Kios TM',
      pathwayTitle: 'Jalur Substitusi NPK 16-16-16 Pengganti NPK 13-6-27-4 + 0,65% B',
      summary: `Saat NPK 13-6-27-4 + 0,65% B kosong di kios, NPK 16-16-16 dikunci oleh unsur pembatas ${limitingNutrient} agar tidak overdosis (${coveragePct.P2O5}% P₂O₅, ${coveragePct.N}% N, ${coveragePct.K2O}% K₂O). Karena MgO dan Boron bernilai 0%, kebutuhan MgO (0%) & B₂O₃ tidak ikut tersuplai.`,
      recommendation:
        'Layak dipakai sebagai substitusi darurat/kios dengan syarat WAJIB melengkapi 100% kebutuhan Dolomit (18% MgO), Borat/HGFB, serta sisa MOP & Urea (jaga jeda ≥21 hari antara Dolomit dan Urea/NPK).',
    };
  }

  // NPK_15_15_6_4
  if (isTbm) {
    return {
      suitability: 'optimal',
      badgeLabel: 'Sesuai untuk TBM',
      pathwayTitle: 'Jalur Tepat Guna: NPK 15-15-6-4 untuk Tanaman Belum Menghasilkan (TBM)',
      summary: `NPK 15-15-6-4 memang diformulasikan untuk TBM (tinggi N 15% & P₂O₅ 15%, rendah K₂O 6%). Pada blok ini menyuplai ${coveragePct.N}% N, ${coveragePct.P2O5}% P₂O₅, ${coveragePct.K2O}% K₂O, dan ${coveragePct.MgO}% MgO.`,
      recommendation:
        'Gunakan NPK 15-15-6-4 pada fase TBM (0–3 tahun) dan lengkapi sisa hara dengan top-up tunggal sesuai hasil perhitungan.',
    };
  }

  return {
    suitability: 'mismatch_warning',
    badgeLabel: 'Evaluasi TM: Kurang Efisien',
    pathwayTitle: 'Evaluasi Jalur Substitusi NPK 15-15-6-4 pada Blok TM',
    summary: `Jalur substitusi NPK 15-15-6-4 untuk menggantikan NPK 13-6-27-4 + 0,65% B pada sawit TM tidak selaras kebutuhan hara tandan: kadar P₂O₅ (15%) terlalu tinggi sementara K₂O (6%) sangat rendah. Pembatas ${limitingNutrient} mengunci dosis sehingga NPK hanya menutup ${coveragePct.K2O}% kebutuhan Kalium (K₂O).`,
    recommendation:
      'Tidak disarankan sebagai pengganti utama NPK 13-6-27-4 + 0,65% B di kebun TM karena Anda tetap harus membeli hampir seluruh MOP, Urea, Dolomit, & Borat terpisah. Untuk TM gunakan NPK 13-6-27-4 + 0,65% B atau opsi substitusi NPK 16-16-16; alokasikan NPK 15-15-6-4 ke blok TBM.',
  };
}

/**
 * Converts a single-fertilizer plan (Urea, RP, MOP, Dolomit kg) into compound NPK
 * using the limiting nutrient anchor method so NO nutrient exceeds its target dose (zero overdose),
 * and outputs the exact remaining single-fertilizer top-up required.
 */
export function convertToCompoundNpk(
  singlePlanKg: { ureaKg: number; rpKg: number; mopKg: number; dolomitKg: number },
  formula: NpkFormulaCode,
  options: { isTbm?: boolean } = {}
): NpkConversionResult {
  const grade = NPK_GRADE_FRACTIONS[formula];

  const reqN = Math.max(0, (Number(singlePlanKg.ureaKg) || 0) * 0.46);
  const reqP = Math.max(0, (Number(singlePlanKg.rpKg) || 0) * 0.28);
  const reqK = Math.max(0, (Number(singlePlanKg.mopKg) || 0) * 0.6);
  const reqMg = Math.max(0, (Number(singlePlanKg.dolomitKg) || 0) * 0.18);

  const candidates: Array<{ nutrient: 'N' | 'P₂O₅' | 'K₂O' | 'MgO'; maxNpkKg: number }> = [
    { nutrient: 'N' as const, maxNpkKg: grade.N > 0 ? reqN / grade.N : Infinity },
    { nutrient: 'P₂O₅' as const, maxNpkKg: grade.P2O5 > 0 ? reqP / grade.P2O5 : Infinity },
    { nutrient: 'K₂O' as const, maxNpkKg: grade.K2O > 0 ? reqK / grade.K2O : Infinity },
    { nutrient: 'MgO' as const, maxNpkKg: grade.MgO > 0 ? reqMg / grade.MgO : Infinity },
  ].filter((c) => Number.isFinite(c.maxNpkKg));

  candidates.sort((a, b) => a.maxNpkKg - b.maxNpkKg);
  const limiting = candidates[0] ?? { nutrient: 'N' as const, maxNpkKg: 0 };
  const npkKg = round1(limiting.maxNpkKg);
  const npkSacks = npkKg > 0 ? Math.ceil(npkKg / 50) : 0;

  const supN = round2(npkKg * grade.N);
  const supP = round2(npkKg * grade.P2O5);
  const supK = round2(npkKg * grade.K2O);
  const supMg = round2(npkKg * grade.MgO);
  const supB2O3 = round2(npkKg * grade.B_elemental * 3.22);

  const remN = Math.max(0, reqN - supN);
  const remP = Math.max(0, reqP - supP);
  const remK = Math.max(0, reqK - supK);
  const remMg = Math.max(0, reqMg - supMg);

  const topUpUrea = round1(remN / 0.46);
  const topUpRp = round1(remP / 0.28);
  const topUpMop = round1(remK / 0.6);
  const topUpDolomit = round1(remMg / 0.18);

  const coveragePct = {
    N: calcCoveragePct(supN, reqN),
    P2O5: calcCoveragePct(supP, reqP),
    K2O: calcCoveragePct(supK, reqK),
    MgO: calcCoveragePct(supMg, reqMg),
  };

  return {
    formula,
    formulaLabel: grade.label,
    limitingNutrient: limiting.nutrient,
    npkKg,
    npkSacks,
    requiredNutrientsKg: {
      N: round2(reqN),
      P2O5: round2(reqP),
      K2O: round2(reqK),
      MgO: round2(reqMg),
    },
    suppliedByNpkKg: {
      N: supN,
      P2O5: supP,
      K2O: supK,
      MgO: supMg,
      B2O3: supB2O3,
    },
    coveragePct,
    topUpSingleKg: {
      UREA: topUpUrea,
      RP: topUpRp,
      MOP: topUpMop,
      DOLOMIT: topUpDolomit,
    },
    topUpSacks: {
      UREA: topUpUrea > 0 ? Math.ceil(topUpUrea / 50) : 0,
      RP: topUpRp > 0 ? Math.ceil(topUpRp / 50) : 0,
      MOP: topUpMop > 0 ? Math.ceil(topUpMop / 50) : 0,
      DOLOMIT: topUpDolomit > 0 ? Math.ceil(topUpDolomit / 50) : 0,
    },
    evaluation: buildNpkEvaluation(formula, Boolean(options.isTbm), coveragePct, limiting.nutrient),
  };
}
