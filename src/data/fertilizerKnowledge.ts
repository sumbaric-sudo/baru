import type { LandClass } from '../types/agronomy';

/**
 * Shared calibration factor for non-certified planting material across all recommendation engines.
 * Standardized to 0.75 to match PRD, block form label, and Excel export.
 */
export const NON_CERTIFIED_SEED_FACTOR = 0.75;

export type SimpleStageCode = 'LUBANG_TANAM' | 'TBM_1' | 'TBM_2' | 'TBM_3' | 'TM_3_4' | 'TM_5_8' | 'TM_9_15' | 'TM_16_20' | 'TM_GT_20';
export type SimpleSoilKind = 'mineral' | 'gambut';
export type SimpleTopographyKind = 'datar' | 'bukit_teras_pasir';
export type FertilizerScheme = 'tunggal' | 'majemuk';
export type CompoundFormulaOption = 'STANDARD_PPKS' | 'NPK_15_10_12' | 'NPK_13_8_27_4_B05';

export interface CompoundFormulaSpec {
  id: CompoundFormulaOption;
  label: string;
  shortLabel: string;
  description: string;
  nRatio: number;
  pRatio: number;
  kRatio: number;
  mgRatio: number;
  bElementalRatio: number;
  tmOnly: boolean;
}

export const COMPOUND_FORMULA_SPECS: Record<CompoundFormulaOption, CompoundFormulaSpec> = {
  STANDARD_PPKS: {
    id: 'STANDARD_PPKS',
    label: 'Standar PPKS (12.12.17.2+TE TBM / 13-6-27-4+0,65B TM)',
    shortLabel: 'Standar PPKS / 13-6-27-4',
    description: 'TBM memakai NPK 12.12.17.2 + TE (atau 1TE di Gambut); TM & Pakar memakai NPK 13-6-27-4 + 0,65% B.',
    nRatio: 0.13,
    pRatio: 0.06,
    kRatio: 0.27,
    mgRatio: 0.04,
    bElementalRatio: 0.0065,
    tmOnly: false,
  },
  NPK_15_10_12: {
    id: 'NPK_15_10_12',
    label: 'NPK 15.10.12 (Seluruh Umur / Fase)',
    shortLabel: 'NPK 15.10.12',
    description: 'Tersedia di seluruh umur/fase (TBM 0 hingga TM >20 Thn) dengan pelengkap Urea, MOP, Dolomit, & Borax sesuai target.',
    nRatio: 0.15,
    pRatio: 0.1,
    kRatio: 0.12,
    mgRatio: 0,
    bElementalRatio: 0,
    tmOnly: false,
  },
  NPK_13_8_27_4_B05: {
    id: 'NPK_13_8_27_4_B05',
    label: 'NPK 13.8.27.4 + 0,5% B (Khusus TM 3–4 s.d. >20 Thn)',
    shortLabel: 'NPK 13.8.27.4 + 0,5% B',
    description: 'Formulasi tinggi Kalium + Magnesium + Boron (0,5% B = 1,61% B₂O₃) khusus TM 3–4 Tahun sampai TM >20 Tahun.',
    nRatio: 0.13,
    pRatio: 0.08,
    kRatio: 0.27,
    mgRatio: 0.04,
    bElementalRatio: 0.005,
    tmOnly: true,
  },
};

export function isSimpleStageTm(stage: SimpleStageCode): boolean {
  return (
    stage === 'TM_3_4' ||
    stage === 'TM_5_8' ||
    stage === 'TM_9_15' ||
    stage === 'TM_16_20' ||
    stage === 'TM_GT_20'
  );
}

export function isExpertPhaseTm(phase: ExpertPhaseCode): boolean {
  return phase === 'TM_MUDA' || phase === 'TM_DEWASA' || phase === 'TM_TUA';
}

export function resolveAllowedCompoundFormula(
  requested: CompoundFormulaOption | undefined,
  isTmStage: boolean
): CompoundFormulaOption {
  if (!requested) return 'STANDARD_PPKS';
  if (requested === 'NPK_13_8_27_4_B05' && !isTmStage) {
    return 'STANDARD_PPKS';
  }
  return requested;
}

export type ExpertPhaseCode =
  | 'TBM_0'
  | 'TBM_1'
  | 'TBM_2'
  | 'TBM_3'
  | 'TM_MUDA'
  | 'TM_DEWASA'
  | 'TM_TUA';

export type ExpertSlopeKind = 'datar_lt8' | 'bukit_8_15' | 'teras_gt15' | 'pasir_spodosol';
export type LsuProStatus = 'normal' | 'defisit' | 'surplus';
export type PhosphateSource = 'RP' | 'TSP';

export interface PpksProductionStandardRow {
  ageYears: number;
  tbsTonHa: { S1: number; S2: number; S3: number };
  bunchesPerPalm: { S1: number; S2: number; S3: number };
  bunchWeightKg: { S1: number; S2: number; S3: number };
}

export const PPKS_2025_PRODUCTION_STANDARDS: PpksProductionStandardRow[] = [
  { ageYears: 3, tbsTonHa: { S1: 6.0, S2: 5.0, S3: 4.0 }, bunchesPerPalm: { S1: 10.8, S2: 9.4, S3: 8.0 }, bunchWeightKg: { S1: 4.2, S2: 4.0, S3: 3.8 } },
  { ageYears: 4, tbsTonHa: { S1: 16.0, S2: 14.0, S3: 12.0 }, bunchesPerPalm: { S1: 18.1, S2: 16.8, S3: 15.1 }, bunchWeightKg: { S1: 6.7, S2: 6.3, S3: 6.0 } },
  { ageYears: 5, tbsTonHa: { S1: 19.0, S2: 17.0, S3: 15.0 }, bunchesPerPalm: { S1: 18.5, S2: 17.2, S3: 16.0 }, bunchWeightKg: { S1: 7.8, S2: 7.5, S3: 7.1 } },
  { ageYears: 6, tbsTonHa: { S1: 23.0, S2: 21.0, S3: 19.0 }, bunchesPerPalm: { S1: 17.1, S2: 16.1, S3: 15.5 }, bunchWeightKg: { S1: 10.2, S2: 9.9, S3: 9.3 } },
  { ageYears: 7, tbsTonHa: { S1: 28.0, S2: 26.0, S3: 23.0 }, bunchesPerPalm: { S1: 16.1, S2: 15.4, S3: 15.1 }, bunchWeightKg: { S1: 13.2, S2: 12.8, S3: 11.5 } },
  { ageYears: 8, tbsTonHa: { S1: 32.0, S2: 29.0, S3: 26.0 }, bunchesPerPalm: { S1: 15.4, S2: 14.9, S3: 14.1 }, bunchWeightKg: { S1: 15.4, S2: 14.7, S3: 13.9 } },
  { ageYears: 9, tbsTonHa: { S1: 34.0, S2: 30.0, S3: 27.0 }, bunchesPerPalm: { S1: 14.1, S2: 13.0, S3: 12.4 }, bunchWeightKg: { S1: 18.2, S2: 17.5, S3: 16.5 } },
  { ageYears: 10, tbsTonHa: { S1: 35.0, S2: 31.0, S3: 28.0 }, bunchesPerPalm: { S1: 13.0, S2: 12.5, S3: 12.2 }, bunchWeightKg: { S1: 20.4, S2: 18.8, S3: 17.4 } },
  { ageYears: 11, tbsTonHa: { S1: 35.0, S2: 32.0, S3: 29.0 }, bunchesPerPalm: { S1: 12.2, S2: 11.5, S3: 10.8 }, bunchWeightKg: { S1: 21.8, S2: 21.1, S3: 20.4 } },
  { ageYears: 12, tbsTonHa: { S1: 35.0, S2: 32.0, S3: 30.0 }, bunchesPerPalm: { S1: 11.4, S2: 10.9, S3: 10.6 }, bunchWeightKg: { S1: 23.2, S2: 22.2, S3: 21.4 } },
  { ageYears: 13, tbsTonHa: { S1: 34.0, S2: 32.0, S3: 30.0 }, bunchesPerPalm: { S1: 10.8, S2: 10.6, S3: 10.2 }, bunchWeightKg: { S1: 23.8, S2: 22.9, S3: 22.3 } },
  { ageYears: 14, tbsTonHa: { S1: 33.0, S2: 31.0, S3: 28.5 }, bunchesPerPalm: { S1: 10.2, S2: 9.9, S3: 9.6 }, bunchWeightKg: { S1: 24.5, S2: 23.7, S3: 23.3 } },
  { ageYears: 15, tbsTonHa: { S1: 32.0, S2: 30.0, S3: 28.5 }, bunchesPerPalm: { S1: 9.1, S2: 8.9, S3: 8.7 }, bunchWeightKg: { S1: 26.6, S2: 25.5, S3: 24.8 } },
  { ageYears: 16, tbsTonHa: { S1: 30.5, S2: 28.5, S3: 27.0 }, bunchesPerPalm: { S1: 8.2, S2: 7.9, S3: 7.7 }, bunchWeightKg: { S1: 28.2, S2: 27.3, S3: 26.6 } },
  { ageYears: 17, tbsTonHa: { S1: 29.0, S2: 27.5, S3: 26.0 }, bunchesPerPalm: { S1: 7.6, S2: 7.4, S3: 7.2 }, bunchWeightKg: { S1: 28.9, S2: 28.2, S3: 27.4 } },
  { ageYears: 18, tbsTonHa: { S1: 28.0, S2: 27.0, S3: 25.0 }, bunchesPerPalm: { S1: 7.1, S2: 6.9, S3: 6.7 }, bunchWeightKg: { S1: 30.0, S2: 29.6, S3: 28.3 } },
  { ageYears: 19, tbsTonHa: { S1: 27.0, S2: 26.0, S3: 24.0 }, bunchesPerPalm: { S1: 6.7, S2: 6.5, S3: 6.1 }, bunchWeightKg: { S1: 30.5, S2: 30.3, S3: 29.8 } },
  { ageYears: 20, tbsTonHa: { S1: 26.0, S2: 25.0, S3: 23.0 }, bunchesPerPalm: { S1: 6.2, S2: 6.0, S3: 5.6 }, bunchWeightKg: { S1: 31.8, S2: 31.6, S3: 31.1 } },
  { ageYears: 21, tbsTonHa: { S1: 25.5, S2: 24.0, S3: 22.0 }, bunchesPerPalm: { S1: 5.9, S2: 5.7, S3: 5.3 }, bunchWeightKg: { S1: 32.7, S2: 31.9, S3: 31.5 } },
  { ageYears: 22, tbsTonHa: { S1: 25.0, S2: 23.0, S3: 21.0 }, bunchesPerPalm: { S1: 5.7, S2: 5.4, S3: 5.0 }, bunchWeightKg: { S1: 33.2, S2: 32.3, S3: 31.8 } },
  { ageYears: 23, tbsTonHa: { S1: 24.0, S2: 22.0, S3: 20.0 }, bunchesPerPalm: { S1: 5.4, S2: 5.1, S3: 4.7 }, bunchWeightKg: { S1: 33.7, S2: 32.7, S3: 32.2 } },
  { ageYears: 24, tbsTonHa: { S1: 23.0, S2: 21.5, S3: 19.5 }, bunchesPerPalm: { S1: 5.0, S2: 4.8, S3: 4.4 }, bunchWeightKg: { S1: 34.8, S2: 33.9, S3: 33.5 } },
  { ageYears: 25, tbsTonHa: { S1: 22.5, S2: 21.0, S3: 19.5 }, bunchesPerPalm: { S1: 4.8, S2: 4.5, S3: 4.2 }, bunchWeightKg: { S1: 35.5, S2: 35.4, S3: 35.1 } },
];

export interface TbmSingleAppRow {
  stage: 'LUBANG_TANAM' | 'TBM_1' | 'TBM_2' | 'TBM_3';
  stageLabel: string;
  month: number | null;
  ureaG: number;
  rpG: number;
  mopG: number;
  dolomitG: number;
  boraxG: number;
  cuEdtaG?: number;
  znEdtaG?: number;
}

export const TBM_SINGLE_MINERAL_ROWS: TbmSingleAppRow[] = [
  { stage: 'LUBANG_TANAM', stageLabel: 'Lubang Tanam', month: null, ureaG: 0, rpG: 250, mopG: 0, dolomitG: 500, boraxG: 0 },
  { stage: 'TBM_1', stageLabel: 'TBM-I', month: 1, ureaG: 100, rpG: 0, mopG: 0, dolomitG: 0, boraxG: 0 },
  { stage: 'TBM_1', stageLabel: 'TBM-I', month: 3, ureaG: 250, rpG: 350, mopG: 250, dolomitG: 350, boraxG: 0 },
  { stage: 'TBM_1', stageLabel: 'TBM-I', month: 5, ureaG: 250, rpG: 0, mopG: 250, dolomitG: 350, boraxG: 0 },
  { stage: 'TBM_1', stageLabel: 'TBM-I', month: 8, ureaG: 500, rpG: 750, mopG: 350, dolomitG: 500, boraxG: 25 },
  { stage: 'TBM_1', stageLabel: 'TBM-I', month: 12, ureaG: 500, rpG: 0, mopG: 350, dolomitG: 300, boraxG: 0 },
  { stage: 'TBM_2', stageLabel: 'TBM-II', month: 16, ureaG: 500, rpG: 750, mopG: 750, dolomitG: 750, boraxG: 0 },
  { stage: 'TBM_2', stageLabel: 'TBM-II', month: 20, ureaG: 750, rpG: 0, mopG: 750, dolomitG: 750, boraxG: 0 },
  { stage: 'TBM_2', stageLabel: 'TBM-II', month: 24, ureaG: 750, rpG: 750, mopG: 750, dolomitG: 750, boraxG: 50 },
  { stage: 'TBM_3', stageLabel: 'TBM-III', month: 28, ureaG: 1000, rpG: 1500, mopG: 1000, dolomitG: 1000, boraxG: 0 },
  { stage: 'TBM_3', stageLabel: 'TBM-III', month: 32, ureaG: 1000, rpG: 0, mopG: 1250, dolomitG: 1250, boraxG: 75 },
  { stage: 'TBM_3', stageLabel: 'TBM-III', month: 36, ureaG: 1250, rpG: 1500, mopG: 1500, dolomitG: 1250, boraxG: 0 },
];

export const TBM_SINGLE_GAMBUT_ROWS: TbmSingleAppRow[] = [
  { stage: 'LUBANG_TANAM', stageLabel: 'Lubang Tanam', month: null, ureaG: 0, rpG: 250, mopG: 0, dolomitG: 500, boraxG: 0, cuEdtaG: 25, znEdtaG: 25 },
  { stage: 'TBM_1', stageLabel: 'TBM-I', month: 1, ureaG: 100, rpG: 0, mopG: 0, dolomitG: 0, boraxG: 0, cuEdtaG: 0, znEdtaG: 0 },
  { stage: 'TBM_1', stageLabel: 'TBM-I', month: 3, ureaG: 250, rpG: 550, mopG: 350, dolomitG: 350, boraxG: 0, cuEdtaG: 0, znEdtaG: 0 },
  { stage: 'TBM_1', stageLabel: 'TBM-I', month: 5, ureaG: 250, rpG: 0, mopG: 250, dolomitG: 350, boraxG: 0, cuEdtaG: 0, znEdtaG: 0 },
  { stage: 'TBM_1', stageLabel: 'TBM-I', month: 8, ureaG: 500, rpG: 750, mopG: 500, dolomitG: 500, boraxG: 0, cuEdtaG: 0, znEdtaG: 0 },
  { stage: 'TBM_1', stageLabel: 'TBM-I', month: 12, ureaG: 500, rpG: 0, mopG: 300, dolomitG: 300, boraxG: 25, cuEdtaG: 25, znEdtaG: 25 },
  { stage: 'TBM_2', stageLabel: 'TBM-II', month: 16, ureaG: 750, rpG: 1125, mopG: 750, dolomitG: 750, boraxG: 0, cuEdtaG: 0, znEdtaG: 0 },
  { stage: 'TBM_2', stageLabel: 'TBM-II', month: 20, ureaG: 750, rpG: 0, mopG: 750, dolomitG: 750, boraxG: 0, cuEdtaG: 0, znEdtaG: 0 },
  { stage: 'TBM_2', stageLabel: 'TBM-II', month: 24, ureaG: 1000, rpG: 1500, mopG: 1000, dolomitG: 1000, boraxG: 50, cuEdtaG: 30, znEdtaG: 30 },
  { stage: 'TBM_3', stageLabel: 'TBM-III', month: 28, ureaG: 1000, rpG: 1500, mopG: 1000, dolomitG: 1000, boraxG: 0, cuEdtaG: 0, znEdtaG: 0 },
  { stage: 'TBM_3', stageLabel: 'TBM-III', month: 32, ureaG: 1000, rpG: 0, mopG: 1250, dolomitG: 1250, boraxG: 0, cuEdtaG: 0, znEdtaG: 0 },
  { stage: 'TBM_3', stageLabel: 'TBM-III', month: 36, ureaG: 1250, rpG: 1500, mopG: 1500, dolomitG: 1250, boraxG: 100, cuEdtaG: 50, znEdtaG: 0 },
];

export interface TbmCompoundAppRow {
  stage: 'LUBANG_TANAM' | 'TBM_1' | 'TBM_2' | 'TBM_3';
  stageLabel: string;
  month: number | null;
  ureaG: number;
  npkLabel: 'NPK 12.12.17.2 + TE' | 'NPK 12.12.17.2 + 1TE' | 'NPK 15.10.12';
  npkG: number;
  mopG?: number;
  dolomitG: number;
  rpG: number;
  boraxG?: number;
  cuEdtaG?: number;
  znEdtaG?: number;
}

export const TBM_COMPOUND_MINERAL_ROWS: TbmCompoundAppRow[] = [
  { stage: 'LUBANG_TANAM', stageLabel: 'Lubang Tanam', month: null, ureaG: 0, npkLabel: 'NPK 12.12.17.2 + TE', npkG: 0, dolomitG: 500, rpG: 250 },
  { stage: 'TBM_1', stageLabel: 'TBM-I', month: 1, ureaG: 150, npkLabel: 'NPK 12.12.17.2 + TE', npkG: 0, dolomitG: 0, rpG: 0 },
  { stage: 'TBM_1', stageLabel: 'TBM-I', month: 3, ureaG: 0, npkLabel: 'NPK 12.12.17.2 + TE', npkG: 500, dolomitG: 200, rpG: 0 },
  { stage: 'TBM_1', stageLabel: 'TBM-I', month: 5, ureaG: 350, npkLabel: 'NPK 12.12.17.2 + TE', npkG: 500, dolomitG: 200, rpG: 0 },
  { stage: 'TBM_1', stageLabel: 'TBM-I', month: 8, ureaG: 0, npkLabel: 'NPK 12.12.17.2 + TE', npkG: 750, dolomitG: 300, rpG: 0 },
  { stage: 'TBM_1', stageLabel: 'TBM-I', month: 12, ureaG: 350, npkLabel: 'NPK 12.12.17.2 + TE', npkG: 750, dolomitG: 300, rpG: 0 },
  { stage: 'TBM_2', stageLabel: 'TBM-II', month: 16, ureaG: 450, npkLabel: 'NPK 12.12.17.2 + TE', npkG: 1000, dolomitG: 500, rpG: 0 },
  { stage: 'TBM_2', stageLabel: 'TBM-II', month: 20, ureaG: 0, npkLabel: 'NPK 12.12.17.2 + TE', npkG: 1000, dolomitG: 500, rpG: 0 },
  { stage: 'TBM_2', stageLabel: 'TBM-II', month: 24, ureaG: 750, npkLabel: 'NPK 12.12.17.2 + TE', npkG: 1500, dolomitG: 750, rpG: 0 },
  { stage: 'TBM_3', stageLabel: 'TBM-III', month: 28, ureaG: 750, npkLabel: 'NPK 12.12.17.2 + TE', npkG: 1500, dolomitG: 750, rpG: 0 },
  { stage: 'TBM_3', stageLabel: 'TBM-III', month: 32, ureaG: 0, npkLabel: 'NPK 12.12.17.2 + TE', npkG: 1500, dolomitG: 1000, rpG: 0 },
  { stage: 'TBM_3', stageLabel: 'TBM-III', month: 36, ureaG: 1000, npkLabel: 'NPK 12.12.17.2 + TE', npkG: 1500, dolomitG: 1000, rpG: 0 },
];

export const TBM_COMPOUND_GAMBUT_ROWS: TbmCompoundAppRow[] = [
  { stage: 'LUBANG_TANAM', stageLabel: 'Lubang Tanam', month: null, ureaG: 0, npkLabel: 'NPK 12.12.17.2 + 1TE', npkG: 0, dolomitG: 500, rpG: 250, cuEdtaG: 25, znEdtaG: 25 },
  { stage: 'TBM_1', stageLabel: 'TBM-I', month: 1, ureaG: 150, npkLabel: 'NPK 12.12.17.2 + 1TE', npkG: 0, dolomitG: 0, rpG: 0, cuEdtaG: 0, znEdtaG: 0 },
  { stage: 'TBM_1', stageLabel: 'TBM-I', month: 3, ureaG: 0, npkLabel: 'NPK 12.12.17.2 + 1TE', npkG: 750, dolomitG: 200, rpG: 0, cuEdtaG: 0, znEdtaG: 0 },
  { stage: 'TBM_1', stageLabel: 'TBM-I', month: 5, ureaG: 0, npkLabel: 'NPK 12.12.17.2 + 1TE', npkG: 500, dolomitG: 200, rpG: 0, cuEdtaG: 0, znEdtaG: 0 },
  { stage: 'TBM_1', stageLabel: 'TBM-I', month: 8, ureaG: 350, npkLabel: 'NPK 12.12.17.2 + 1TE', npkG: 1250, dolomitG: 300, rpG: 0, cuEdtaG: 0, znEdtaG: 0 },
  { stage: 'TBM_1', stageLabel: 'TBM-I', month: 12, ureaG: 0, npkLabel: 'NPK 12.12.17.2 + 1TE', npkG: 750, dolomitG: 300, rpG: 0, cuEdtaG: 25, znEdtaG: 0 },
  { stage: 'TBM_2', stageLabel: 'TBM-II', month: 16, ureaG: 350, npkLabel: 'NPK 12.12.17.2 + 1TE', npkG: 2000, dolomitG: 500, rpG: 0, cuEdtaG: 0, znEdtaG: 0 },
  { stage: 'TBM_2', stageLabel: 'TBM-II', month: 20, ureaG: 0, npkLabel: 'NPK 12.12.17.2 + 1TE', npkG: 1000, dolomitG: 500, rpG: 0, cuEdtaG: 0, znEdtaG: 0 },
  { stage: 'TBM_2', stageLabel: 'TBM-II', month: 24, ureaG: 500, npkLabel: 'NPK 12.12.17.2 + 1TE', npkG: 2500, dolomitG: 750, rpG: 0, cuEdtaG: 30, znEdtaG: 0 },
  { stage: 'TBM_3', stageLabel: 'TBM-III', month: 28, ureaG: 500, npkLabel: 'NPK 12.12.17.2 + 1TE', npkG: 2500, dolomitG: 750, rpG: 0, cuEdtaG: 0, znEdtaG: 0 },
  { stage: 'TBM_3', stageLabel: 'TBM-III', month: 32, ureaG: 0, npkLabel: 'NPK 12.12.17.2 + 1TE', npkG: 1250, dolomitG: 1000, rpG: 0, cuEdtaG: 0, znEdtaG: 0 },
  { stage: 'TBM_3', stageLabel: 'TBM-III', month: 36, ureaG: 750, npkLabel: 'NPK 12.12.17.2 + 1TE', npkG: 2750, dolomitG: 1000, rpG: 0, cuEdtaG: 25, znEdtaG: 0 },
];

export type TmAgeBracket = 'TM_3_4' | 'TM_5_8' | 'TM_9_15' | 'TM_16_20' | 'TM_GT_20';

export interface TmStandardDoseRow {
  bracket: TmAgeBracket;
  ageLabel: string;
  pSource: 'TSP' | 'RP';
  sem1: { urea: number; p: number; mop: number; dolomit: number; borax: number; cuso4?: number; znso4?: number };
  sem2: { urea: number; p: number; mop: number; dolomit: number; borax: number; cuso4?: number; znso4?: number };
  totalYear: { urea: number; p: number; mop: number; dolomit: number; borax: number; cuso4?: number; znso4?: number };
  reportedTotalKg: number;
}

export const TM_STANDARD_MINERAL_TABLE: TmStandardDoseRow[] = [
  {
    bracket: 'TM_3_4',
    ageLabel: '3–4 thn',
    pSource: 'TSP',
    sem1: { urea: 1.25, p: 1.0, mop: 1.25, dolomit: 1.25, borax: 0.1 },
    sem2: { urea: 1.25, p: 0.5, mop: 1.25, dolomit: 1.0, borax: 0 },
    totalYear: { urea: 2.5, p: 1.5, mop: 2.5, dolomit: 2.25, borax: 0.1 },
    reportedTotalKg: 8.85,
  },
  {
    bracket: 'TM_5_8',
    ageLabel: '5–8 thn',
    pSource: 'TSP',
    sem1: { urea: 1.25, p: 1.25, mop: 1.5, dolomit: 1.25, borax: 0.125 },
    sem2: { urea: 1.5, p: 0.5, mop: 1.25, dolomit: 1.25, borax: 0 },
    totalYear: { urea: 2.75, p: 1.75, mop: 2.75, dolomit: 2.5, borax: 0.125 },
    reportedTotalKg: 9.88,
  },
  {
    bracket: 'TM_9_15',
    ageLabel: '9–15 thn',
    pSource: 'TSP',
    sem1: { urea: 1.75, p: 1.25, mop: 1.5, dolomit: 1.5, borax: 0.1 },
    sem2: { urea: 1.5, p: 0.75, mop: 1.5, dolomit: 1.25, borax: 0 },
    totalYear: { urea: 3.25, p: 2.0, mop: 3.0, dolomit: 2.75, borax: 0.1 },
    reportedTotalKg: 11.1,
  },
  {
    bracket: 'TM_16_20',
    ageLabel: '16–20 thn',
    pSource: 'TSP',
    sem1: { urea: 1.25, p: 1.25, mop: 1.5, dolomit: 1.25, borax: 0.1 },
    sem2: { urea: 1.5, p: 0.5, mop: 1.25, dolomit: 1.25, borax: 0 },
    totalYear: { urea: 2.75, p: 1.75, mop: 2.75, dolomit: 2.5, borax: 0.1 },
    reportedTotalKg: 9.85,
  },
  {
    bracket: 'TM_GT_20',
    ageLabel: '>20 thn',
    pSource: 'TSP',
    sem1: { urea: 1.25, p: 1.0, mop: 1.25, dolomit: 1.25, borax: 0.075 },
    sem2: { urea: 1.25, p: 0.75, mop: 1.0, dolomit: 1.0, borax: 0 },
    totalYear: { urea: 2.5, p: 1.75, mop: 2.25, dolomit: 2.25, borax: 0.075 },
    reportedTotalKg: 8.83,
  },
];

export const TM_STANDARD_GAMBUT_TABLE: TmStandardDoseRow[] = [
  {
    bracket: 'TM_3_4',
    ageLabel: '3–4 thn',
    pSource: 'RP',
    sem1: { urea: 1.25, p: 1.25, mop: 1.5, dolomit: 1.5, borax: 0.065, cuso4: 0.05, znso4: 0.04 },
    sem2: { urea: 1.25, p: 0.75, mop: 1.25, dolomit: 0.75, borax: 0.065, cuso4: 0.035, znso4: 0.035 },
    totalYear: { urea: 2.5, p: 2.0, mop: 2.75, dolomit: 2.25, borax: 0.13, cuso4: 0.085, znso4: 0.075 },
    reportedTotalKg: 9.79,
  },
  {
    bracket: 'TM_5_8',
    ageLabel: '5–8 thn',
    pSource: 'RP',
    sem1: { urea: 1.5, p: 1.5, mop: 1.75, dolomit: 1.5, borax: 0.075, cuso4: 0.06, znso4: 0.05 },
    sem2: { urea: 1.25, p: 0.75, mop: 1.5, dolomit: 1.0, borax: 0.05, cuso4: 0.05, znso4: 0.035 },
    totalYear: { urea: 2.75, p: 2.25, mop: 3.25, dolomit: 2.5, borax: 0.125, cuso4: 0.11, znso4: 0.085 },
    reportedTotalKg: 11.07,
  },
  {
    bracket: 'TM_9_15',
    ageLabel: '9–15 thn',
    pSource: 'RP',
    sem1: { urea: 1.5, p: 1.75, mop: 2.0, dolomit: 1.5, borax: 0.1, cuso4: 0.075, znso4: 0.05 },
    sem2: { urea: 1.5, p: 1.0, mop: 1.5, dolomit: 1.25, borax: 0.05, cuso4: 0.05, znso4: 0.05 },
    totalYear: { urea: 3.0, p: 2.75, mop: 3.5, dolomit: 2.75, borax: 0.15, cuso4: 0.125, znso4: 0.1 },
    reportedTotalKg: 12.38,
  },
  {
    bracket: 'TM_16_20',
    ageLabel: '16–20 thn',
    pSource: 'RP',
    sem1: { urea: 1.5, p: 1.5, mop: 1.75, dolomit: 1.5, borax: 0.075, cuso4: 0.06, znso4: 0.05 },
    sem2: { urea: 1.25, p: 0.75, mop: 1.5, dolomit: 1.0, borax: 0.05, cuso4: 0.05, znso4: 0.05 },
    totalYear: { urea: 2.75, p: 2.25, mop: 3.25, dolomit: 2.5, borax: 0.125, cuso4: 0.11, znso4: 0.1 },
    reportedTotalKg: 11.09,
  },
  {
    bracket: 'TM_GT_20',
    ageLabel: '>20 thn',
    pSource: 'RP',
    sem1: { urea: 1.25, p: 1.5, mop: 1.5, dolomit: 1.5, borax: 0.065, cuso4: 0.05, znso4: 0.05 },
    sem2: { urea: 1.25, p: 0.75, mop: 1.25, dolomit: 0.75, borax: 0.065, cuso4: 0.05, znso4: 0.05 },
    totalYear: { urea: 2.5, p: 2.25, mop: 2.75, dolomit: 2.25, borax: 0.13, cuso4: 0.1, znso4: 0.1 },
    reportedTotalKg: 10.08,
  },
];

// 28-combination Pure Nutrient Matrix (§4.1)
export interface ExpertPureNutrientEntry {
  phase: ExpertPhaseCode;
  ageLabel: string;
  landClass: LandClass;
  N: number;
  P2O5: number;
  K2O: number;
  MgO: number;
  B2O3: number;
  Cu: number;
  Zn: number;
  targetTbsTonHaYr: number;
}

export const EXPERT_PHASE_LABELS: Record<ExpertPhaseCode, string> = {
  TBM_0: 'TBM 0 (0 Thn)',
  TBM_1: 'TBM 1 (1 Thn)',
  TBM_2: 'TBM 2 (2 Thn)',
  TBM_3: 'TBM 3 (3 Thn)',
  TM_MUDA: 'TM Muda (4–7 Thn)',
  TM_DEWASA: 'TM Dewasa (8–14 Thn)',
  TM_TUA: 'TM Tua (>14 Thn)',
};

export const EXPERT_BASE_NUTRIENT_MATRIX: ExpertPureNutrientEntry[] = [
  // TBM_0
  { phase: 'TBM_0', ageLabel: '0 Thn', landClass: 'S1', N: 0.1, P2O5: 0.25, K2O: 0.15, MgO: 0.1, B2O3: 0.01, Cu: 0, Zn: 0, targetTbsTonHaYr: 0 },
  { phase: 'TBM_0', ageLabel: '0 Thn', landClass: 'S2', N: 0.12, P2O5: 0.3, K2O: 0.2, MgO: 0.12, B2O3: 0.01, Cu: 0, Zn: 0, targetTbsTonHaYr: 0 },
  { phase: 'TBM_0', ageLabel: '0 Thn', landClass: 'S3', N: 0.15, P2O5: 0.35, K2O: 0.25, MgO: 0.15, B2O3: 0.015, Cu: 0, Zn: 0, targetTbsTonHaYr: 0 },
  { phase: 'TBM_0', ageLabel: '0 Thn', landClass: 'GAMBUT', N: 0.12, P2O5: 0.25, K2O: 0.35, MgO: 0.15, B2O3: 0.02, Cu: 0.015, Zn: 0.015, targetTbsTonHaYr: 0 },
  // TBM_1
  { phase: 'TBM_1', ageLabel: '1 Thn', landClass: 'S1', N: 0.35, P2O5: 0.25, K2O: 0.45, MgO: 0.15, B2O3: 0.02, Cu: 0, Zn: 0, targetTbsTonHaYr: 0 },
  { phase: 'TBM_1', ageLabel: '1 Thn', landClass: 'S2', N: 0.4, P2O5: 0.3, K2O: 0.55, MgO: 0.2, B2O3: 0.025, Cu: 0, Zn: 0, targetTbsTonHaYr: 0 },
  { phase: 'TBM_1', ageLabel: '1 Thn', landClass: 'S3', N: 0.45, P2O5: 0.35, K2O: 0.65, MgO: 0.25, B2O3: 0.03, Cu: 0, Zn: 0, targetTbsTonHaYr: 0 },
  { phase: 'TBM_1', ageLabel: '1 Thn', landClass: 'GAMBUT', N: 0.35, P2O5: 0.25, K2O: 0.75, MgO: 0.25, B2O3: 0.035, Cu: 0.025, Zn: 0.025, targetTbsTonHaYr: 0 },
  // TBM_2
  { phase: 'TBM_2', ageLabel: '2 Thn', landClass: 'S1', N: 0.6, P2O5: 0.35, K2O: 0.8, MgO: 0.25, B2O3: 0.035, Cu: 0, Zn: 0, targetTbsTonHaYr: 0 },
  { phase: 'TBM_2', ageLabel: '2 Thn', landClass: 'S2', N: 0.7, P2O5: 0.4, K2O: 0.95, MgO: 0.3, B2O3: 0.04, Cu: 0, Zn: 0, targetTbsTonHaYr: 0 },
  { phase: 'TBM_2', ageLabel: '2 Thn', landClass: 'S3', N: 0.8, P2O5: 0.45, K2O: 1.1, MgO: 0.35, B2O3: 0.045, Cu: 0, Zn: 0, targetTbsTonHaYr: 0 },
  { phase: 'TBM_2', ageLabel: '2 Thn', landClass: 'GAMBUT', N: 0.55, P2O5: 0.35, K2O: 1.25, MgO: 0.35, B2O3: 0.05, Cu: 0.03, Zn: 0.03, targetTbsTonHaYr: 0 },
  // TBM_3
  { phase: 'TBM_3', ageLabel: '3 Thn', landClass: 'S1', N: 0.85, P2O5: 0.45, K2O: 1.15, MgO: 0.35, B2O3: 0.045, Cu: 0, Zn: 0, targetTbsTonHaYr: 8.0 },
  { phase: 'TBM_3', ageLabel: '3 Thn', landClass: 'S2', N: 0.95, P2O5: 0.5, K2O: 1.3, MgO: 0.4, B2O3: 0.05, Cu: 0, Zn: 0, targetTbsTonHaYr: 6.5 },
  { phase: 'TBM_3', ageLabel: '3 Thn', landClass: 'S3', N: 1.05, P2O5: 0.6, K2O: 1.5, MgO: 0.45, B2O3: 0.06, Cu: 0, Zn: 0, targetTbsTonHaYr: 5.0 },
  { phase: 'TBM_3', ageLabel: '3 Thn', landClass: 'GAMBUT', N: 0.75, P2O5: 0.45, K2O: 1.7, MgO: 0.45, B2O3: 0.065, Cu: 0.035, Zn: 0.035, targetTbsTonHaYr: 6.0 },
  // TM_MUDA
  { phase: 'TM_MUDA', ageLabel: '4–7 Thn', landClass: 'S1', N: 1.05, P2O5: 0.55, K2O: 1.45, MgO: 0.4, B2O3: 0.05, Cu: 0, Zn: 0, targetTbsTonHaYr: 24.0 },
  { phase: 'TM_MUDA', ageLabel: '4–7 Thn', landClass: 'S2', N: 1.15, P2O5: 0.6, K2O: 1.65, MgO: 0.45, B2O3: 0.06, Cu: 0, Zn: 0, targetTbsTonHaYr: 21.0 },
  { phase: 'TM_MUDA', ageLabel: '4–7 Thn', landClass: 'S3', N: 1.25, P2O5: 0.7, K2O: 1.85, MgO: 0.5, B2O3: 0.07, Cu: 0, Zn: 0, targetTbsTonHaYr: 17.5 },
  { phase: 'TM_MUDA', ageLabel: '4–7 Thn', landClass: 'GAMBUT', N: 0.9, P2O5: 0.55, K2O: 2.1, MgO: 0.5, B2O3: 0.08, Cu: 0.04, Zn: 0.04, targetTbsTonHaYr: 19.0 },
  // TM_DEWASA
  { phase: 'TM_DEWASA', ageLabel: '8–14 Thn', landClass: 'S1', N: 1.2, P2O5: 0.65, K2O: 1.75, MgO: 0.45, B2O3: 0.06, Cu: 0, Zn: 0, targetTbsTonHaYr: 30.0 },
  { phase: 'TM_DEWASA', ageLabel: '8–14 Thn', landClass: 'S2', N: 1.35, P2O5: 0.7, K2O: 1.95, MgO: 0.5, B2O3: 0.07, Cu: 0, Zn: 0, targetTbsTonHaYr: 26.0 },
  { phase: 'TM_DEWASA', ageLabel: '8–14 Thn', landClass: 'S3', N: 1.45, P2O5: 0.8, K2O: 2.15, MgO: 0.6, B2O3: 0.08, Cu: 0, Zn: 0, targetTbsTonHaYr: 21.0 },
  { phase: 'TM_DEWASA', ageLabel: '8–14 Thn', landClass: 'GAMBUT', N: 1.0, P2O5: 0.6, K2O: 2.4, MgO: 0.55, B2O3: 0.09, Cu: 0.05, Zn: 0.05, targetTbsTonHaYr: 23.0 },
  // TM_TUA
  { phase: 'TM_TUA', ageLabel: '>14 Thn', landClass: 'S1', N: 1.05, P2O5: 0.55, K2O: 1.5, MgO: 0.4, B2O3: 0.05, Cu: 0, Zn: 0, targetTbsTonHaYr: 25.0 },
  { phase: 'TM_TUA', ageLabel: '>14 Thn', landClass: 'S2', N: 1.15, P2O5: 0.6, K2O: 1.7, MgO: 0.45, B2O3: 0.06, Cu: 0, Zn: 0, targetTbsTonHaYr: 21.5 },
  { phase: 'TM_TUA', ageLabel: '>14 Thn', landClass: 'S3', N: 1.25, P2O5: 0.65, K2O: 1.85, MgO: 0.5, B2O3: 0.065, Cu: 0, Zn: 0, targetTbsTonHaYr: 17.5 },
  { phase: 'TM_TUA', ageLabel: '>14 Thn', landClass: 'GAMBUT', N: 0.85, P2O5: 0.5, K2O: 2.1, MgO: 0.45, B2O3: 0.075, Cu: 0.04, Zn: 0.04, targetTbsTonHaYr: 19.0 },
];

export interface PilotBlockBenchmark {
  code: string;
  variety: 'PPKS Yangambi' | 'PPKS Simalungun' | 'BL1 (Lonsum)' | 'BL7 (Lonsum)';
  typology: 'Datar (<8°)' | 'Bukit (8–15°)' | 'Teras (>15°)';
  slopeKind: ExpertSlopeKind;
  targetTbsTonHaYr: number;
  splits: 2 | 3;
  splitLabel: '2× (50:50)' | '3× (35:35:30)';
  single: {
    annual: { urea: number; tsp: number; mop: number; dolomit: number; boraxG: number };
    r1: { urea: number; tsp: number; mop: number; dolomit: number; boraxG: number };
    r3: { urea: number; tsp: number; mop: number; dolomit: number; boraxG: number } | null;
  };
  compoundNpk: {
    annual: { npk13627: number; ureaAdd: number; tspAdd: number; mopAdd: number; dolomit: number };
    r1: { npk13627: number; ureaAdd: number; tspAdd: number; mopAdd: number; dolomit: number };
    r3: { npk13627: number; ureaAdd: number; tspAdd: number; mopAdd: number; dolomit: number } | null;
  };
}

function makeR3Compound(
  annual: { npk13627: number; ureaAdd: number; tspAdd: number; mopAdd: number; dolomit: number },
  r1: { npk13627: number; ureaAdd: number; tspAdd: number; mopAdd: number; dolomit: number }
) {
  const r = (a: number, b: number) => Math.round((a - 2 * b) * 1000) / 1000;
  return {
    npk13627: r(annual.npk13627, r1.npk13627),
    ureaAdd: r(annual.ureaAdd, r1.ureaAdd),
    tspAdd: r(annual.tspAdd, r1.tspAdd),
    mopAdd: r(annual.mopAdd, r1.mopAdd),
    dolomit: r(annual.dolomit, r1.dolomit),
  };
}

export const PILOT_BLOCK_BENCHMARKS: PilotBlockBenchmark[] = [
  {
    code: 'BLK-01',
    variety: 'PPKS Yangambi',
    typology: 'Datar (<8°)',
    slopeKind: 'datar_lt8',
    targetTbsTonHaYr: 40.0,
    splits: 2,
    splitLabel: '2× (50:50)',
    single: {
      annual: { urea: 4.5, tsp: 2.0, mop: 4.65, dolomit: 3.75, boraxG: 125 },
      r1: { urea: 2.25, tsp: 1.0, mop: 2.325, dolomit: 1.875, boraxG: 62.5 },
      r3: null,
    },
    compoundNpk: {
      annual: { npk13627: 5.0, ureaAdd: 3.09, tspAdd: 1.35, mopAdd: 2.4, dolomit: 3.75 },
      r1: { npk13627: 2.5, ureaAdd: 1.545, tspAdd: 0.675, mopAdd: 1.2, dolomit: 1.875 },
      r3: null,
    },
  },
  {
    code: 'BLK-02',
    variety: 'PPKS Yangambi',
    typology: 'Bukit (8–15°)',
    slopeKind: 'bukit_8_15',
    targetTbsTonHaYr: 34.0,
    splits: 3,
    splitLabel: '3× (35:35:30)',
    single: {
      annual: { urea: 3.8, tsp: 1.75, mop: 3.95, dolomit: 3.25, boraxG: 100 },
      r1: { urea: 1.33, tsp: 0.613, mop: 1.383, dolomit: 1.138, boraxG: 35 },
      r3: { urea: 1.14, tsp: 0.524, mop: 1.184, dolomit: 0.974, boraxG: 30 },
    },
    compoundNpk: (() => {
      const annual = { npk13627: 4.25, ureaAdd: 2.6, tspAdd: 1.19, mopAdd: 2.04, dolomit: 3.25 };
      const r1 = { npk13627: 1.488, ureaAdd: 0.91, tspAdd: 0.417, mopAdd: 0.714, dolomit: 1.138 };
      return { annual, r1, r3: makeR3Compound(annual, r1) };
    })(),
  },
  {
    code: 'BLK-03',
    variety: 'PPKS Yangambi',
    typology: 'Teras (>15°)',
    slopeKind: 'teras_gt15',
    targetTbsTonHaYr: 30.0,
    splits: 3,
    splitLabel: '3× (35:35:30)',
    single: {
      annual: { urea: 3.4, tsp: 1.5, mop: 3.5, dolomit: 3.0, boraxG: 100 },
      r1: { urea: 1.19, tsp: 0.525, mop: 1.225, dolomit: 1.05, boraxG: 35 },
      r3: { urea: 1.02, tsp: 0.45, mop: 1.05, dolomit: 0.9, boraxG: 30 },
    },
    compoundNpk: (() => {
      const annual = { npk13627: 3.75, ureaAdd: 2.34, tspAdd: 1.01, mopAdd: 1.81, dolomit: 3.0 };
      const r1 = { npk13627: 1.313, ureaAdd: 0.819, tspAdd: 0.354, mopAdd: 0.634, dolomit: 1.05 };
      return { annual, r1, r3: makeR3Compound(annual, r1) };
    })(),
  },
  {
    code: 'BLK-04',
    variety: 'PPKS Simalungun',
    typology: 'Datar (<8°)',
    slopeKind: 'datar_lt8',
    targetTbsTonHaYr: 38.0,
    splits: 2,
    splitLabel: '2× (50:50)',
    single: {
      annual: { urea: 4.15, tsp: 1.9, mop: 4.4, dolomit: 4.0, boraxG: 125 },
      r1: { urea: 2.075, tsp: 0.95, mop: 2.2, dolomit: 2.0, boraxG: 62.5 },
      r3: null,
    },
    compoundNpk: {
      annual: { npk13627: 4.75, ureaAdd: 2.81, tspAdd: 1.28, mopAdd: 2.26, dolomit: 4.0 },
      r1: { npk13627: 2.375, ureaAdd: 1.405, tspAdd: 0.64, mopAdd: 1.13, dolomit: 2.0 },
      r3: null,
    },
  },
  {
    code: 'BLK-05',
    variety: 'PPKS Simalungun',
    typology: 'Bukit (8–15°)',
    slopeKind: 'bukit_8_15',
    targetTbsTonHaYr: 32.5,
    splits: 3,
    splitLabel: '3× (35:35:30)',
    single: {
      annual: { urea: 3.55, tsp: 1.65, mop: 3.8, dolomit: 3.5, boraxG: 100 },
      r1: { urea: 1.243, tsp: 0.578, mop: 1.33, dolomit: 1.225, boraxG: 35 },
      r3: { urea: 1.064, tsp: 0.494, mop: 1.14, dolomit: 1.05, boraxG: 30 },
    },
    compoundNpk: (() => {
      const annual = { npk13627: 4.1, ureaAdd: 2.39, tspAdd: 1.12, mopAdd: 1.96, dolomit: 3.5 };
      const r1 = { npk13627: 1.435, ureaAdd: 0.837, tspAdd: 0.392, mopAdd: 0.686, dolomit: 1.225 };
      return { annual, r1, r3: makeR3Compound(annual, r1) };
    })(),
  },
  {
    code: 'BLK-06',
    variety: 'PPKS Simalungun',
    typology: 'Teras (>15°)',
    slopeKind: 'teras_gt15',
    targetTbsTonHaYr: 28.5,
    splits: 3,
    splitLabel: '3× (35:35:30)',
    single: {
      annual: { urea: 3.15, tsp: 1.5, mop: 3.3, dolomit: 3.15, boraxG: 100 },
      r1: { urea: 1.103, tsp: 0.525, mop: 1.155, dolomit: 1.103, boraxG: 35 },
      r3: { urea: 0.944, tsp: 0.45, mop: 0.99, dolomit: 0.944, boraxG: 30 },
    },
    compoundNpk: (() => {
      const annual = { npk13627: 3.6, ureaAdd: 2.13, tspAdd: 1.03, mopAdd: 1.68, dolomit: 3.15 };
      const r1 = { npk13627: 1.26, ureaAdd: 0.746, tspAdd: 0.361, mopAdd: 0.588, dolomit: 1.103 };
      return { annual, r1, r3: makeR3Compound(annual, r1) };
    })(),
  },
  {
    code: 'BLK-07',
    variety: 'BL1 (Lonsum)',
    typology: 'Datar (<8°)',
    slopeKind: 'datar_lt8',
    targetTbsTonHaYr: 37.5,
    splits: 2,
    splitLabel: '2× (50:50)',
    single: {
      annual: { urea: 4.2, tsp: 2.25, mop: 4.25, dolomit: 3.5, boraxG: 125 },
      r1: { urea: 2.1, tsp: 1.125, mop: 2.125, dolomit: 1.75, boraxG: 62.5 },
      r3: null,
    },
    compoundNpk: {
      annual: { npk13627: 4.7, ureaAdd: 2.87, tspAdd: 1.64, mopAdd: 2.14, dolomit: 3.5 },
      r1: { npk13627: 2.35, ureaAdd: 1.435, tspAdd: 0.82, mopAdd: 1.07, dolomit: 1.75 },
      r3: null,
    },
  },
  {
    code: 'BLK-08',
    variety: 'BL1 (Lonsum)',
    typology: 'Bukit (8–15°)',
    slopeKind: 'bukit_8_15',
    targetTbsTonHaYr: 32.0,
    splits: 3,
    splitLabel: '3× (35:35:30)',
    single: {
      annual: { urea: 3.6, tsp: 1.9, mop: 3.65, dolomit: 3.05, boraxG: 100 },
      r1: { urea: 1.26, tsp: 0.665, mop: 1.278, dolomit: 1.068, boraxG: 35 },
      r3: { urea: 1.08, tsp: 0.57, mop: 1.094, dolomit: 0.914, boraxG: 30 },
    },
    compoundNpk: (() => {
      const annual = { npk13627: 4.0, ureaAdd: 2.47, tspAdd: 1.38, mopAdd: 1.85, dolomit: 3.05 };
      const r1 = { npk13627: 1.4, ureaAdd: 0.865, tspAdd: 0.483, mopAdd: 0.648, dolomit: 1.068 };
      return { annual, r1, r3: makeR3Compound(annual, r1) };
    })(),
  },
  {
    code: 'BLK-09',
    variety: 'BL1 (Lonsum)',
    typology: 'Teras (>15°)',
    slopeKind: 'teras_gt15',
    targetTbsTonHaYr: 28.0,
    splits: 3,
    splitLabel: '3× (35:35:30)',
    single: {
      annual: { urea: 3.15, tsp: 1.65, mop: 3.2, dolomit: 2.8, boraxG: 100 },
      r1: { urea: 1.103, tsp: 0.578, mop: 1.12, dolomit: 0.98, boraxG: 35 },
      r3: { urea: 0.944, tsp: 0.494, mop: 0.96, dolomit: 0.84, boraxG: 30 },
    },
    compoundNpk: (() => {
      const annual = { npk13627: 3.5, ureaAdd: 2.16, tspAdd: 1.2, mopAdd: 1.63, dolomit: 2.8 };
      const r1 = { npk13627: 1.225, ureaAdd: 0.756, tspAdd: 0.42, mopAdd: 0.571, dolomit: 0.98 };
      return { annual, r1, r3: makeR3Compound(annual, r1) };
    })(),
  },
  {
    code: 'BLK-10',
    variety: 'BL7 (Lonsum)',
    typology: 'Datar (<8°)',
    slopeKind: 'datar_lt8',
    targetTbsTonHaYr: 38.5,
    splits: 2,
    splitLabel: '2× (50:50)',
    single: {
      annual: { urea: 4.2, tsp: 1.9, mop: 4.5, dolomit: 4.0, boraxG: 125 },
      r1: { urea: 2.1, tsp: 0.95, mop: 2.25, dolomit: 2.0, boraxG: 62.5 },
      r3: null,
    },
    compoundNpk: {
      annual: { npk13627: 4.8, ureaAdd: 2.84, tspAdd: 1.27, mopAdd: 2.34, dolomit: 4.0 },
      r1: { npk13627: 2.4, ureaAdd: 1.42, tspAdd: 0.635, mopAdd: 1.17, dolomit: 2.0 },
      r3: null,
    },
  },
  {
    code: 'BLK-11',
    variety: 'BL7 (Lonsum)',
    typology: 'Bukit (8–15°)',
    slopeKind: 'bukit_8_15',
    targetTbsTonHaYr: 33.0,
    splits: 3,
    splitLabel: '3× (35:35:30)',
    single: {
      annual: { urea: 3.6, tsp: 1.65, mop: 3.85, dolomit: 3.5, boraxG: 100 },
      r1: { urea: 1.26, tsp: 0.578, mop: 1.348, dolomit: 1.225, boraxG: 35 },
      r3: { urea: 1.08, tsp: 0.494, mop: 1.154, dolomit: 1.05, boraxG: 30 },
    },
    compoundNpk: (() => {
      const annual = { npk13627: 4.15, ureaAdd: 2.43, tspAdd: 1.11, mopAdd: 1.98, dolomit: 3.5 };
      const r1 = { npk13627: 1.453, ureaAdd: 0.851, tspAdd: 0.389, mopAdd: 0.693, dolomit: 1.225 };
      return { annual, r1, r3: makeR3Compound(annual, r1) };
    })(),
  },
  {
    code: 'BLK-12',
    variety: 'BL7 (Lonsum)',
    typology: 'Teras (>15°)',
    slopeKind: 'teras_gt15',
    targetTbsTonHaYr: 29.0,
    splits: 3,
    splitLabel: '3× (35:35:30)',
    single: {
      annual: { urea: 3.2, tsp: 1.5, mop: 3.4, dolomit: 3.15, boraxG: 100 },
      r1: { urea: 1.12, tsp: 0.525, mop: 1.19, dolomit: 1.103, boraxG: 35 },
      r3: { urea: 0.96, tsp: 0.45, mop: 1.02, dolomit: 0.944, boraxG: 30 },
    },
    compoundNpk: (() => {
      const annual = { npk13627: 3.65, ureaAdd: 2.17, tspAdd: 1.02, mopAdd: 1.76, dolomit: 3.15 };
      const r1 = { npk13627: 1.278, ureaAdd: 0.76, tspAdd: 0.357, mopAdd: 0.616, dolomit: 1.103 };
      return { annual, r1, r3: makeR3Compound(annual, r1) };
    })(),
  },
];

export const SPATIAL_PILOT_CONTEXT = {
  topographyPilots: [
    {
      code: 'KAMANG_L1',
      areaHa: 5.727,
      meanSlopeDeg: 14.51,
      breakdown: 'Lereng curam >15° (42,11%), 8–15° (33,74%), <8° (24,15%)',
      recommendedSplits: 3 as const,
    },
    {
      code: 'KAMANG_L2',
      areaHa: 28.8317,
      meanSlopeDeg: 4.69,
      breakdown: 'Datar <8° (82,58%), 8–15° (16,15%), >15° (1,27%)',
      recommendedSplits: 2 as const,
    },
  ],
  bmkgStations: [
    { code: 'SUMBAR_09', rainfallMmYr: 2507, note: 'Puncak Nov–Des, relatif kering Jun–Sep' },
    { code: 'SUMBAR_10', rainfallMmYr: 2454, note: 'Puncak Nov–Des, relatif kering Jun–Sep' },
  ],
  peiPhase3LossesGovernance: {
    totalHypotheses: 87,
    provisionalContextOnly: 45,
    evidenceGapBlocked: 42,
    activeCoefficients: 0,
    rule: 'Dilarang mengubah koefisien losses PEI Tahap 3 menjadi pengali otomatis sebelum validasi sampling tanah kedalaman 0–20, 20–40, dan 40–60 cm selesai.',
  },
} as const;

export interface EvidenceChecklistItem {
  id: string;
  label: string;
  weight: number;
}

export const EXPERT_EVIDENCE_ITEMS: EvidenceChecklistItem[] = [
  { id: 'soil_ssu_0_60', label: 'Uji Tanah SSU (0–20, 20–40, 40–60 cm) tervalidasi', weight: 25 },
  { id: 'leaf_lsu_17', label: 'Analisis Daun Pelepah #17 (LSU) aktual blok', weight: 25 },
  { id: 'seed_cert_doc', label: 'Dokumen / sertifikat asal bibit & populasi (SPH) terverifikasi', weight: 20 },
  { id: 'slope_spatial_gis', label: 'Verifikasi kemiringan / batas spasial & tekstur tanah blok', weight: 15 },
  { id: 'fert_history_12m', label: 'Riwayat pemupukan 12 bulan & aplikasi mulsa Jangkos tercatat', weight: 15 },
];

export const SPECIAL_PRODUCT_GUARDRAILS = {
  pusriFusionWarning:
    'Dilarang menyalin grade DGW NPK 13-6-27-4+0,65B ke PUSRI NPK Fusion karena spesifikasi grade PUSRI Fusion belum terverifikasi.',
  samhumatRule:
    'Samhumat Basic Compound (pH 8,8) hanya memberi kredit P₂O₅ 5%, K₂O 5%, dan CaO 3% (0% N, 0% MgO, 0% B) serta DILARANG dicampur kering / dicampur rutin dengan Urea.',
  antiHallucinationNumbers:
    'Hindari klaim volatilisasi NH₃ 25%–45% atau ambang hujan universal 40 mm/hari yang belum tervalidasi. Tunda tabur saat hujan intens/aliran permukaan aktif atau kekeringan berkepanjangan (<100 mm/bln selama >2 bulan).',
  mopSingleShotBan:
    'Dilarang merekomendasikan penaburan MOP dosis tinggi sekaligus 1×/tahun (wajib minimal 2× atau 3× aplikasi).',
  hypothesisNotice:
    'Rekomendasi Awal / Hipotesis Kerja — Perlu Validasi Uji Tanah & Daun (LSU) per Blok',
} as const;
