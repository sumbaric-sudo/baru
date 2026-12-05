import type {
  AgeGroupCode,
  BlockProfile,
  FertilizationLog,
  FertilizerDoseItem,
  FertilizerType,
  IncompatibilityWarning,
  LabCorrection,
  LandClass,
  SeedStatus,
  SmartPmhPlan,
  SoilType,
  Topography,
} from '../types/agronomy';

export const FERTILIZER_LABELS: Record<FertilizerType, string> = {
  UREA: 'Urea (46% N)',
  ZA: 'ZA (21% N)',
  RP: 'Rock Phosphate / RP (28% P₂O₅)',
  SP36: 'SP-36 (36% P₂O₅)',
  MOP: 'MOP / KCl (60% K₂O)',
  DOLOMIT: 'Dolomit (18% MgO)',
  BORAT: 'Borat / HGFB (46% B₂O₃)',
  NPK_13_6_27_4: 'NPK 13-6-27-4',
  NPK_15_15_6_4: 'NPK 15-15-6-4',
};

export const ESTIMATED_PRICE_PER_KG_IDR: Record<FertilizerType, number> = {
  UREA: 6200,
  ZA: 4600,
  RP: 4200,
  SP36: 5800,
  MOP: 7400,
  DOLOMIT: 1800,
  BORAT: 22000,
  NPK_13_6_27_4: 8400,
  NPK_15_15_6_4: 8200,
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

export function getAgeGroup(
  plantingYear: number,
  currentYear: number = 2026
): {
  ageYears: number;
  ageGroup: AgeGroupCode;
  ageLabel: string;
  doseMultiplier: number;
  yieldMultiplier: number;
} {
  const ageYears = Math.max(0, currentYear - plantingYear);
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

export function calculateSmartPmhPlan(
  block: Pick<
    BlockProfile,
    'area_ha' | 'planting_year' | 'total_palms' | 'soil_type' | 'topography' | 'seed_status' | 'lab_correction'
  >,
  options: { currentYear?: number; applyLabCorrection?: boolean } = {}
): SmartPmhPlan {
  const currentYear = options.currentYear ?? 2026;
  const applyLab = options.applyLabCorrection ?? false;

  const landClass = classifyLand(block.soil_type, block.topography);
  const sph = block.area_ha > 0 ? Math.round(block.total_palms / block.area_ha) : 0;
  const ageMeta = getAgeGroup(block.planting_year, currentYear);
  const base = TM_PRIMA_BASE_MATRIX[landClass];

  const seedCalibration: number = block.seed_status === 'non_certified' ? 0.75 : 1.0;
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
      labAdjustmentNotes.push(`LSU N (${lab.lsuNPercent}%) di bawah ambang 2.5%: dosis Urea dinaikkan +10%.`);
    }
    if (lab.lsuPPercent !== undefined && lab.lsuPPercent < 0.15) {
      pFactor = 1.1;
      labAdjustmentNotes.push(`LSU P (${lab.lsuPPercent}%) di bawah ambang 0.15%: dosis RP dinaikkan +10%.`);
    }
    if (lab.lsuKPercent !== undefined && lab.lsuKPercent < 1.0) {
      kFactor = 1.15;
      labAdjustmentNotes.push(`LSU K (${lab.lsuKPercent}%) di bawah ambang 1.0%: dosis MOP dinaikkan +15%.`);
    }
    if (lab.lsuMgPercent !== undefined && lab.lsuMgPercent < 0.25) {
      mgFactor = 1.2;
      labAdjustmentNotes.push(`LSU Mg (${lab.lsuMgPercent}%) di bawah ambang 0.25%: dosis Dolomit dinaikkan +20%.`);
    }
    if (lab.ssuPh !== undefined && lab.ssuPh < 4.5) {
      mgFactor = Math.max(mgFactor, 1.15);
      labAdjustmentNotes.push(`SSU pH tanah masam (${lab.ssuPh} < 4.5): penyesuaian Dolomit minimal +15%.`);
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

  const doses: FertilizerDoseItem[] = rawDoses.map((item) => {
    const kgPerPalmPerYear = round2(item.baseKg * ageMeta.doseMultiplier * seedCalibration * item.labMult);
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

  const targetYieldTonHaYr = round1(base.targetYieldTonHaYr * ageMeta.yieldMultiplier * seedCalibration);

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
  };
}

function diffDaysInclusive(dateA: string, dateB: string): number {
  const msA = Date.parse(`${dateA}T00:00:00Z`);
  const msB = Date.parse(`${dateB}T00:00:00Z`);
  if (Number.isNaN(msA) || Number.isNaN(msB)) return 999;
  return Math.round(Math.abs(msA - msB) / (1000 * 60 * 60 * 24));
}

export function checkFertilizerIncompatibility(
  newType: FertilizerType,
  newDate: string,
  existingBlockLogs: FertilizationLog[]
): IncompatibilityWarning {
  const isAmmoniumSource = (t: FertilizerType) => t === 'UREA' || t === 'ZA';
  const isDolomit = (t: FertilizerType) => t === 'DOLOMIT';
  const isPhosphateForDolomit = (t: FertilizerType) => t === 'RP' || t === 'SP36';
  const isBorat = (t: FertilizerType) => t === 'BORAT';

  const conflictingLogs: IncompatibilityWarning['conflictingLogs'] = [];
  const noPhysicalMixNotices: string[] = [];

  for (const log of existingBlockLogs) {
    const daysApart = diffDaysInclusive(newDate, log.date);

    // 21-day HIGH_BLOCK: DOLOMIT vs UREA / ZA
    if (
      daysApart < 21 &&
      ((isAmmoniumSource(newType) && isDolomit(log.fertilizer_type)) ||
        (isDolomit(newType) && isAmmoniumSource(log.fertilizer_type)))
    ) {
      conflictingLogs.push({
        logId: log.id,
        date: log.date,
        fertilizerType: log.fertilizer_type,
        daysApart,
        riskLevel: 'HIGH_BLOCK',
        minGapDays: 21,
        reason: `HIGH_BLOCK · Risiko volatilisasi amonia (NH₃): ${FERTILIZER_LABELS[newType]} & ${FERTILIZER_LABELS[log.fertilizer_type]} hanya berjarak ${daysApart} hari (wajib jeda minimal 21 hari).`,
      });
    } else if (
      // 14-day MEDIUM_WARN: DOLOMIT vs RP / SP36
      daysApart < 14 &&
      ((isPhosphateForDolomit(newType) && isDolomit(log.fertilizer_type)) ||
        (isDolomit(newType) && isPhosphateForDolomit(log.fertilizer_type)))
    ) {
      const targetMsg =
        newType === 'RP' || log.fertilizer_type === 'RP'
          ? 'kenaikan pH lokal Dolomit menghambat pelarutan Rock Phosphate'
          : 'risiko fiksasi fosfat (P tidak terserap)';
      conflictingLogs.push({
        logId: log.id,
        date: log.date,
        fertilizerType: log.fertilizer_type,
        daysApart,
        riskLevel: 'MEDIUM_WARN',
        minGapDays: 14,
        reason: `MEDIUM_WARN · Risiko fiksasi fosfat / ${targetMsg}: ${FERTILIZER_LABELS[newType]} & ${FERTILIZER_LABELS[log.fertilizer_type]} berjarak ${daysApart} hari (wajib jeda minimal 14 hari).`,
      });
    } else if (
      // 0-day NO_PHYSICAL_MIX: BORATE_46 vs UREA
      daysApart === 0 &&
      ((newType === 'UREA' && isBorat(log.fertilizer_type)) ||
        (isBorat(newType) && log.fertilizer_type === 'UREA'))
    ) {
      noPhysicalMixNotices.push(
        `NO_PHYSICAL_MIX (0 hari): ${FERTILIZER_LABELS[newType]} & ${FERTILIZER_LABELS[log.fertilizer_type]} boleh ditabur di hari yang sama di piringan secara terpisah, tetapi DILARANG dicampur kering dalam satu wadah (higroskopis/menggumpal).`
      );
    }
  }

  // Always remind NO_PHYSICAL_MIX if Urea or Borat is chosen
  if (newType === 'UREA') {
    noPhysicalMixNotices.push(
      'Larangan Campur Kering (NO_PHYSICAL_MIX): Urea DILARANG dicampur kering dalam satu wadah dengan Borate 46 maupun Samhumat Basic Compound (pH 8,8).'
    );
  } else if (newType === 'BORAT') {
    noPhysicalMixNotices.push(
      'Larangan Campur Kering (NO_PHYSICAL_MIX): Borate 46 boleh ditabur hari yang sama di piringan dengan Urea, tetapi DILARANG dicampur kering dalam satu wadah.'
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

  const requiredMinGapDays = conflictingLogs.some((c) => c.minGapDays === 21)
    ? 21
    : conflictingLogs.some((c) => c.minGapDays === 14)
    ? 14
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

  return {
    hasConflict: true,
    severity: 'danger',
    riskLevel: highestRisk,
    requiredMinGapDays,
    conflictingLogs,
    summary: conflictingLogs[0].reason,
    noPhysicalMixNotices,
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
