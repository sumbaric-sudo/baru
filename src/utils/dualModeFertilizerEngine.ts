import type { LandClass, SeedStatus } from '../types/agronomy';
import {
  COMPOUND_FORMULA_SPECS,
  EXPERT_BASE_NUTRIENT_MATRIX,
  EXPERT_EVIDENCE_ITEMS,
  EXPERT_PHASE_LABELS,
  NON_CERTIFIED_SEED_FACTOR,
  PILOT_BLOCK_BENCHMARKS,
  SPATIAL_PILOT_CONTEXT,
  SPECIAL_PRODUCT_GUARDRAILS,
  TBM_COMPOUND_GAMBUT_ROWS,
  TBM_COMPOUND_MINERAL_ROWS,
  TBM_SINGLE_GAMBUT_ROWS,
  TBM_SINGLE_MINERAL_ROWS,
  TM_STANDARD_GAMBUT_TABLE,
  TM_STANDARD_MINERAL_TABLE,
  isExpertPhaseTm,
  isSimpleStageTm,
  resolveAllowedCompoundFormula,
  type CompoundFormulaOption,
  type ExpertPhaseCode,
  type ExpertSlopeKind,
  type FertilizerScheme,
  type LsuProStatus,
  type PhosphateSource,
  type SimpleSoilKind,
  type SimpleStageCode,
  type SimpleTopographyKind,
  type TbmCompoundAppRow,
  type TbmSingleAppRow,
  type TmAgeBracket,
} from '../data/fertilizerKnowledge';
import {
  evaluateEvidenceGate,
  type EvidenceGateEvaluation,
  type EvidenceVerificationMap,
} from './evidenceGate';

export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function round3(n: number): number {
  return Math.round((n + Number.EPSILON) * 1000) / 1000;
}

export function floor2(n: number): number {
  return Math.floor((Math.max(0, n) + 1e-9) * 100) / 100;
}

export function convertElementalBoronToB2O3(bElemental: number): number {
  return round3(Math.max(0, bElemental) * 3.22);
}

export interface NutrientBalanceVerification {
  unit: 'kg/pkk' | 'g/pkk';
  target: {
    N: number;
    P2O5: number;
    K2O: number;
    MgO: number;
    B2O3: number;
  };
  delivered: {
    N: number;
    P2O5: number;
    K2O: number;
    MgO: number;
    B2O3: number;
  };
  boronNote?: string;
}

interface CompoundTopUpComputation {
  npkKg: number;
  ureaKg: number;
  pKg: number;
  mopKg: number;
  mgKg: number;
  boraxKg: number;
  nutrientBalance: NutrientBalanceVerification;
}

function computeCompoundAndTopUpsKg(params: {
  targetN: number;
  targetP: number;
  targetK: number;
  targetMg: number;
  targetB2O3: number;
  formula: CompoundFormulaOption;
  pSingleRate: number;
  mgSingleRate: number;
}): CompoundTopUpComputation {
  const spec = COMPOUND_FORMULA_SPECS[params.formula];
  const b2o3InNpkFrac = spec.bElementalRatio > 0 ? convertElementalBoronToB2O3(spec.bElementalRatio) : 0;

  const macroConstraints: number[] = [];
  if (spec.nRatio > 0) macroConstraints.push(params.targetN / spec.nRatio);
  if (spec.pRatio > 0) macroConstraints.push(params.targetP / spec.pRatio);
  if (spec.kRatio > 0) macroConstraints.push(params.targetK / spec.kRatio);
  if (spec.mgRatio > 0) macroConstraints.push(params.targetMg / spec.mgRatio);

  const npkKg = macroConstraints.length > 0 ? floor2(Math.min(...macroConstraints)) : 0;

  const remN = Math.max(0, params.targetN - npkKg * spec.nRatio);
  const remP = Math.max(0, params.targetP - npkKg * spec.pRatio);
  const remK = Math.max(0, params.targetK - npkKg * spec.kRatio);
  const remMg = Math.max(0, params.targetMg - npkKg * spec.mgRatio);
  const remB2O3 = Math.max(0, params.targetB2O3 - npkKg * b2o3InNpkFrac);

  const ureaKg = round2(remN / 0.46);
  const pKg = round2(remP / params.pSingleRate);
  const mopKg = round2(remK / 0.6);
  const mgKg = round2(remMg / params.mgSingleRate);
  const boraxKg = round3(remB2O3 / 0.46);

  const deliveredN = round3(npkKg * spec.nRatio + ureaKg * 0.46);
  const deliveredP = round3(npkKg * spec.pRatio + pKg * params.pSingleRate);
  const deliveredK = round3(npkKg * spec.kRatio + mopKg * 0.6);
  const deliveredMg = round3(npkKg * spec.mgRatio + mgKg * params.mgSingleRate);
  const deliveredB2O3 = round3(npkKg * b2o3InNpkFrac + boraxKg * 0.46);

  const boronNote =
    b2o3InNpkFrac > 0 && npkKg * b2o3InNpkFrac >= params.targetB2O3 && params.targetB2O3 > 0
      ? `Kebutuhan Boron tahunan (${round3(params.targetB2O3)} kg B₂O₃/pkk) sudah tercukupi oleh kandungan ${round2(
          spec.bElementalRatio * 100
        )}% B (${round3(b2o3InNpkFrac * 100)}% B₂O₃) pada pupuk majemuk — tidak perlu tambahan Borax tunggal.`
      : undefined;

  return {
    npkKg,
    ureaKg,
    pKg,
    mopKg,
    mgKg,
    boraxKg,
    nutrientBalance: {
      unit: 'kg/pkk',
      target: {
        N: round3(params.targetN),
        P2O5: round3(params.targetP),
        K2O: round3(params.targetK),
        MgO: round3(params.targetMg),
        B2O3: round3(params.targetB2O3),
      },
      delivered: {
        N: deliveredN,
        P2O5: deliveredP,
        K2O: deliveredK,
        MgO: deliveredMg,
        B2O3: deliveredB2O3,
      },
      boronNote,
    },
  };
}

function distributeIntGrams(total: number, weights: number[]): number[] {
  if (weights.length === 0) return [];
  if (total <= 0) return weights.map(() => 0);
  const sumW = weights.reduce((a, b) => a + b, 0);
  if (sumW <= 0) {
    const out = weights.map(() => 0);
    out[out.length - 1] = total;
    return out;
  }
  const result: number[] = [];
  let assigned = 0;
  for (let i = 0; i < weights.length; i++) {
    if (i === weights.length - 1) {
      result.push(Math.max(0, total - assigned));
    } else {
      const share = Math.round((total * weights[i]) / sumW);
      const bounded = Math.min(share, total - assigned);
      result.push(bounded);
      assigned += bounded;
    }
  }
  return result;
}

export type FertilizerAdvisoryMode = 'sederhana' | 'pakar';

export interface ModeRoutingInput {
  explicitPreference?: FertilizerAdvisoryMode | 'auto';
  hasLandClassS1S3?: boolean;
  hasSlopeOrSpodosol?: boolean;
  hasSeedCertificationOrVariety?: boolean;
  hasTargetTbs?: boolean;
  hasJangkos?: boolean;
  hasLsuPro?: boolean;
  hasPilotBlockEvaluation?: boolean;
  hasEvidenceScoreEval?: boolean;
}

export interface ModeRoutingResult {
  mode: FertilizerAdvisoryMode;
  reason: string;
  triggers: string[];
}

export function routeFertilizerMode(input: ModeRoutingInput): ModeRoutingResult {
  if (input.explicitPreference === 'sederhana') {
    return {
      mode: 'sederhana',
      reason: 'Mode Sederhana (Quick Advisory PPKS 2025) dipilih langsung.',
      triggers: [],
    };
  }

  const triggers: string[] = [];
  if (input.hasLandClassS1S3) triggers.push('Kelas lahan S1–S3/GAMBUT');
  if (input.hasSlopeOrSpodosol) triggers.push('Kemiringan lereng / PASIR_SPODOSOL');
  if (input.hasSeedCertificationOrVariety) triggers.push('Sertifikasi bibit & varietas');
  if (input.hasTargetTbs) triggers.push('Target produksi TBS');
  if (input.hasJangkos) triggers.push('Mulsa Jangkos ≥30 t/ha');
  if (input.hasLsuPro) triggers.push('Kalibrasi LSU Pelepah #17');
  if (input.hasPilotBlockEvaluation) triggers.push('Evaluasi blok pilot BLK-01..12');
  if (input.hasEvidenceScoreEval) triggers.push('Evaluasi Evidence-Gated Chemical Lock');

  if (input.explicitPreference === 'pakar' || triggers.length > 0) {
    return {
      mode: 'pakar',
      reason:
        triggers.length > 0
          ? `Otomatis diarahkan ke Mode Pakar karena parameter presisi aktif: ${triggers.join(', ')}.`
          : 'Mode Pakar (Precision Agronomy Engine) dipilih langsung.',
      triggers,
    };
  }

  return {
    mode: 'sederhana',
    reason: 'Input dasar (Fase/Umur, Mineral vs Gambut, Topografi umum, Skema pupuk) diarahkan ke Mode Sederhana PPKS 2025.',
    triggers: [],
  };
}

export interface SmartFrequencyInput {
  mode: FertilizerAdvisoryMode;
  soilKind?: SimpleSoilKind;
  landClass?: LandClass;
  topographySimple?: SimpleTopographyKind;
  slopeKind?: ExpertSlopeKind;
  slopePct?: number;
}

export interface SmartFrequencyResult {
  splitsPerYear: 2 | 3;
  splitRatioLabel: '50% : 50%' | '35% : 35% : 30%';
  calendarLabels: string[];
  agronomicReason: string;
  fLeach: number;
  r3RemainderRuleActive: boolean;
}

export function determineSmartFrequency(input: SmartFrequencyInput): SmartFrequencyResult {
  const isPasirOrSteep =
    input.slopeKind === 'pasir_spodosol' || (input.slopePct !== undefined && input.slopePct > 15);
  const isHillOrTerrace =
    input.topographySimple === 'bukit_teras_pasir' ||
    input.slopeKind === 'bukit_8_15' ||
    input.slopeKind === 'teras_gt15';
  const isGambutExpert =
    input.mode === 'pakar' && (input.landClass === 'GAMBUT' || input.soilKind === 'gambut');

  const splitsPerYear: 2 | 3 = isPasirOrSteep || isHillOrTerrace || isGambutExpert ? 3 : 2;
  const fLeach = input.mode === 'pakar' && isPasirOrSteep ? 1.1 : 1.0;

  if (splitsPerYear === 3) {
    return {
      splitsPerYear: 3,
      splitRatioLabel: '35% : 35% : 30%',
      calendarLabels: ['R1 (Feb–Mar · 35%)', 'R2 (Jun–Jul · 35%)', 'R3 (Okt–Nov · Sisa 30%)'],
      agronomicReason: isPasirOrSteep
        ? 'Tanah berpasir/spodosol atau lereng >15°: wajib minimal 3×/tahun (35%:35%:30% dengan R3 = sisa pembulatan) + kompensasi leaching N & K₂O +10% pada Mode Pakar.'
        : isGambutExpert
        ? 'Lahan Gambut pada Mode Pakar: wajib 3×/tahun (35%:35%:30% dengan R3 = sisa pembulatan) dan sumber Mg otomatis Kieserite (27% MgO).'
        : 'Lahan berbukit (8–15°), berteras (>15°), atau berpasir: wajib dipecah 3×/tahun (35%:35%:30% dengan R3 = Dosis_Tahunan − R1 − R2) untuk menekan run-off & pencucian.',
      fLeach,
      r3RemainderRuleActive: true,
    };
  }

  return {
    splitsPerYear: 2,
    splitRatioLabel: '50% : 50%',
    calendarLabels: ['R1 (Mar–Apr · 50%)', 'R2 (Sep–Okt · 50%)'],
    agronomicReason:
      'Lahan datar (<8°) non-pasir dengan topsoil terjaga: pola 2×/tahun (50%:50%, selaras Semester I & II PPKS) untuk efisiensi tenaga kerja dan menghindari salinitas KCl.',
    fLeach,
    r3RemainderRuleActive: false,
  };
}

export function splitAnnualDose(
  annualDose: number,
  splits: 2 | 3,
  decimals: 2 | 3 = 3
): { r1: number; r2: number; r3: number } {
  const r = decimals === 2 ? round2 : round3;
  if (splits === 2) {
    const r1 = r(annualDose * 0.5);
    const r2 = r(annualDose - r1);
    return { r1, r2, r3: 0 };
  }
  const r1 = r(annualDose * 0.35);
  const r2 = r(annualDose * 0.35);
  const r3 = r(annualDose - r1 - r2);
  return { r1, r2, r3 };
}

export interface SimpleFertilizerInput {
  stage: SimpleStageCode;
  soilKind: SimpleSoilKind;
  topography: SimpleTopographyKind;
  scheme: FertilizerScheme;
  compoundFormula?: CompoundFormulaOption;
  areaHa: number;
  sph?: number;
  totalPalms?: number;
}

export interface SimpleDoseLine {
  fertilizerName: string;
  unit: 'kg/pkk' | 'g/pkk';
  annualPerPalm: number;
  r1PerPalm: number;
  r2PerPalm: number;
  r3PerPalm: number | null;
  totalBlockKg: number;
  totalSacks50kg: number;
}

export interface SimplePpksPlanResult {
  mode: 'sederhana';
  isTbm: boolean;
  stage: SimpleStageCode;
  stageLabel: string;
  soilKind: SimpleSoilKind;
  topography: SimpleTopographyKind;
  scheme: FertilizerScheme;
  compoundFormulaUsed: CompoundFormulaOption;
  areaHa: number;
  sph: number;
  totalPalms: number;
  frequency: SmartFrequencyResult;
  doses: SimpleDoseLine[];
  tbmSingleSchedule?: TbmSingleAppRow[];
  tbmCompoundSchedule?: TbmCompoundAppRow[];
  npkGradeLabel?: string;
  nutrientBalance?: NutrientBalanceVerification;
  grandTotalKgBlock: number;
  grandTotalSacks50kg: number;
  hypothesisLabel: string;
  guardrailNotices: string[];
}

const SIMPLE_STAGE_LABELS: Record<SimpleStageCode, string> = {
  LUBANG_TANAM: 'Lubang Tanam (TBM 0)',
  TBM_1: 'TBM-I (Umur 1–12 Bulan)',
  TBM_2: 'TBM-II (Umur 16–24 Bulan)',
  TBM_3: 'TBM-III (Umur 28–36 Bulan)',
  TM_3_4: 'TM 3–4 Tahun',
  TM_5_8: 'TM 5–8 Tahun',
  TM_9_15: 'TM 9–15 Tahun',
  TM_16_20: 'TM 16–20 Tahun',
  TM_GT_20: 'TM >20 Tahun',
};

function getPackageWeightKg(nameOrKey: string): number {
  const upper = nameOrKey.toUpperCase();
  if (upper.includes('BORAT') || upper.includes('BORAX') || upper.includes('HGFB')) {
    return 25;
  }
  return 50;
}

function computePackageSacks(totalKg: number, nameOrKey: string): number {
  const pkgKg = getPackageWeightKg(nameOrKey);
  return totalKg > 0 ? Math.ceil(round3(totalKg) / pkgKg) : 0;
}

function sumLineSacks(lines: Array<{ totalSacks50kg: number }>): number {
  return lines.reduce((sum, line) => sum + line.totalSacks50kg, 0);
}

export function calculateSimplePpksPlan(input: SimpleFertilizerInput): SimplePpksPlanResult {
  const safeArea = Math.max(0.01, input.areaHa || 1);
  const sph = Math.max(1, Math.round(input.sph ?? 136));
  const totalPalms =
    input.totalPalms && input.totalPalms > 0
      ? Math.round(input.totalPalms)
      : Math.round(safeArea * sph);

  const frequency = determineSmartFrequency({
    mode: 'sederhana',
    soilKind: input.soilKind,
    topographySimple: input.topography,
  });

  const guardrails = [
    SPECIAL_PRODUCT_GUARDRAILS.mopSingleShotBan,
    'Jeda minimal 21 hari antara Dolomit dengan Urea/ZA (risiko volatilisasi NH₃) dan 14 hari antara Dolomit dengan RP.',
    'Borax/Borate 46 boleh ditabur hari yang sama di piringan dengan Urea, tetapi DILARANG dicampur kering dalam satu wadah.',
  ];

  const isTm = isSimpleStageTm(input.stage);
  const isTbm = !isTm;
  const effectiveFormula = resolveAllowedCompoundFormula(input.compoundFormula, isTm);

  if (isTbm) {
    if (input.scheme === 'tunggal') {
      const sourceRows =
        input.soilKind === 'mineral' ? TBM_SINGLE_MINERAL_ROWS : TBM_SINGLE_GAMBUT_ROWS;
      const stageRows = sourceRows.filter((r) => r.stage === input.stage);
      const sumField = (key: keyof TbmSingleAppRow) =>
        stageRows.reduce((acc, row) => acc + (Number(row[key]) || 0), 0);

      const materials: Array<{ name: string; grams: number }> = [
        { name: 'Urea (46% N)', grams: sumField('ureaG') },
        { name: 'Rock Phosphate / RP (28% P₂O₅)', grams: sumField('rpG') },
        { name: 'MOP / KCl (60% K₂O)', grams: sumField('mopG') },
        { name: 'Dolomit (18% MgO)', grams: sumField('dolomitG') },
        { name: 'Borax / HGFB', grams: sumField('boraxG') },
      ];
      if (input.soilKind === 'gambut') {
        materials.push(
          { name: 'Cu-EDTA (Mikro Gambut)', grams: sumField('cuEdtaG') },
          { name: 'Zn-EDTA (Mikro Gambut)', grams: sumField('znEdtaG') }
        );
      }

      const doses: SimpleDoseLine[] = materials
        .filter((m) => m.grams > 0)
        .map((m) => {
          const totalBlockKg = round2((m.grams / 1000) * totalPalms);
          const splits = splitAnnualDose(m.grams, frequency.splitsPerYear, 2);
          return {
            fertilizerName: m.name,
            unit: 'g/pkk',
            annualPerPalm: m.grams,
            r1PerPalm: stageRows.length === 1 ? m.grams : splits.r1,
            r2PerPalm: stageRows.length === 1 ? 0 : splits.r2,
            r3PerPalm: stageRows.length > 1 && frequency.splitsPerYear === 3 ? splits.r3 : null,
            totalBlockKg,
            totalSacks50kg: computePackageSacks(totalBlockKg, m.name),
          };
        });

      const grandTotalKgBlock = round2(doses.reduce((s, d) => s + d.totalBlockKg, 0));
      return {
        mode: 'sederhana',
        isTbm: true,
        stage: input.stage,
        stageLabel: SIMPLE_STAGE_LABELS[input.stage],
        soilKind: input.soilKind,
        topography: input.topography,
        scheme: input.scheme,
        compoundFormulaUsed: 'STANDARD_PPKS',
        areaHa: safeArea,
        sph,
        totalPalms,
        frequency,
        doses,
        tbmSingleSchedule: stageRows,
        grandTotalKgBlock,
        grandTotalSacks50kg: sumLineSacks(doses),
        hypothesisLabel: SPECIAL_PRODUCT_GUARDRAILS.hypothesisNotice,
        guardrailNotices: guardrails,
      };
    }

    // TBM Majemuk — NPK 15.10.12 (target-matched to PPKS TBM Single pure nutrients) OR Standar PPKS 12.12.17.2 + TE
    if (effectiveFormula === 'NPK_15_10_12') {
      const singleRows =
        input.soilKind === 'mineral' ? TBM_SINGLE_MINERAL_ROWS : TBM_SINGLE_GAMBUT_ROWS;
      const stageSingleRows = singleRows.filter((r) => r.stage === input.stage);
      const sumSingle = (key: keyof TbmSingleAppRow) =>
        stageSingleRows.reduce((acc, row) => acc + (Number(row[key]) || 0), 0);

      const baseUreaG = sumSingle('ureaG');
      const baseRpG = sumSingle('rpG');
      const baseMopG = sumSingle('mopG');
      const baseDolG = sumSingle('dolomitG');
      const baseBoraxG = sumSingle('boraxG');
      const baseCuG = sumSingle('cuEdtaG');
      const baseZnG = sumSingle('znEdtaG');

      const targetN = baseUreaG * 0.46;
      const targetP = baseRpG * 0.28;
      const targetK = baseMopG * 0.6;
      const targetMg = baseDolG * 0.18;
      const targetB2O3 = baseBoraxG * 0.46;

      // NPK 15.10.12 = 15% N, 10% P2O5, 12% K2O, 0% MgO, 0% B2O3 (grams per palm)
      const npkG = Math.floor(Math.min(targetN / 0.15, targetP / 0.1, targetK / 0.12) + 1e-9);
      const remN = Math.max(0, targetN - npkG * 0.15);
      const remP = Math.max(0, targetP - npkG * 0.1);
      const remK = Math.max(0, targetK - npkG * 0.12);

      const ureaAddG = Math.round(remN / 0.46);
      const rpAddG = Math.round(remP / 0.28);
      const mopAddG = Math.round(remK / 0.6);
      const dolAddG = baseDolG;
      const boraxAddG = baseBoraxG;

      const materials: Array<{ name: string; grams: number }> = [
        { name: 'NPK 15.10.12', grams: npkG },
        { name: 'Urea Tambahan (46% N)', grams: ureaAddG },
        { name: 'Rock Phosphate / RP Tambahan (28% P₂O₅)', grams: rpAddG },
        { name: 'MOP Tambahan (60% K₂O)', grams: mopAddG },
        { name: 'Dolomit (18% MgO)', grams: dolAddG },
        { name: 'Borax / HGFB', grams: boraxAddG },
      ];
      if (input.soilKind === 'gambut') {
        materials.push(
          { name: 'Cu-EDTA (Mikro Gambut)', grams: baseCuG },
          { name: 'Zn-EDTA (Mikro Gambut)', grams: baseZnG }
        );
      }

      const doses: SimpleDoseLine[] = materials
        .filter((m) => m.grams > 0)
        .map((m) => {
          const totalBlockKg = round2((m.grams / 1000) * totalPalms);
          const splits = splitAnnualDose(m.grams, frequency.splitsPerYear, 2);
          return {
            fertilizerName: m.name,
            unit: 'g/pkk',
            annualPerPalm: m.grams,
            r1PerPalm: stageSingleRows.length === 1 ? m.grams : splits.r1,
            r2PerPalm: stageSingleRows.length === 1 ? 0 : splits.r2,
            r3PerPalm:
              stageSingleRows.length > 1 && frequency.splitsPerYear === 3 ? splits.r3 : null,
            totalBlockKg,
            totalSacks50kg: computePackageSacks(totalBlockKg, m.name),
          };
        });

      const weights = stageSingleRows.map((r) => r.ureaG + r.rpG + r.mopG + r.dolomitG || 1);
      const npkByMonth = distributeIntGrams(npkG, weights);
      const ureaByMonth = distributeIntGrams(ureaAddG, stageSingleRows.map((r) => r.ureaG || 1));
      const rpByMonth = distributeIntGrams(rpAddG, stageSingleRows.map((r) => r.rpG || 1));
      const mopByMonth = distributeIntGrams(mopAddG, stageSingleRows.map((r) => r.mopG || 1));
      const dolByMonth = distributeIntGrams(dolAddG, stageSingleRows.map((r) => r.dolomitG));
      const boraxByMonth = stageSingleRows.map((r) => r.boraxG);

      const tbmCompoundSchedule: TbmCompoundAppRow[] = stageSingleRows.map((row, idx) => ({
        stage: row.stage,
        stageLabel: row.stageLabel,
        month: row.month,
        ureaG: ureaByMonth[idx] ?? 0,
        npkLabel: 'NPK 15.10.12',
        npkG: npkByMonth[idx] ?? 0,
        mopG: mopByMonth[idx] ?? 0,
        dolomitG: dolByMonth[idx] ?? 0,
        rpG: rpByMonth[idx] ?? 0,
        boraxG: boraxByMonth[idx] ?? 0,
        cuEdtaG: row.cuEdtaG,
        znEdtaG: row.znEdtaG,
      }));

      const grandTotalKgBlock = round2(doses.reduce((s, d) => s + d.totalBlockKg, 0));
      return {
        mode: 'sederhana',
        isTbm: true,
        stage: input.stage,
        stageLabel: SIMPLE_STAGE_LABELS[input.stage],
        soilKind: input.soilKind,
        topography: input.topography,
        scheme: input.scheme,
        compoundFormulaUsed: 'NPK_15_10_12',
        areaHa: safeArea,
        sph,
        totalPalms,
        frequency,
        doses,
        tbmCompoundSchedule,
        npkGradeLabel: 'NPK 15.10.12 + Pelengkap (Disetarakan Target Hara PPKS)',
        nutrientBalance: {
          unit: 'g/pkk',
          target: {
            N: round2(targetN),
            P2O5: round2(targetP),
            K2O: round2(targetK),
            MgO: round2(targetMg),
            B2O3: round2(targetB2O3),
          },
          delivered: {
            N: round2(npkG * 0.15 + ureaAddG * 0.46),
            P2O5: round2(npkG * 0.1 + rpAddG * 0.28),
            K2O: round2(npkG * 0.12 + mopAddG * 0.6),
            MgO: round2(dolAddG * 0.18),
            B2O3: round2(boraxAddG * 0.46),
          },
        },
        grandTotalKgBlock,
        grandTotalSacks50kg: sumLineSacks(doses),
        hypothesisLabel: SPECIAL_PRODUCT_GUARDRAILS.hypothesisNotice,
        guardrailNotices: guardrails,
      };
    }

    // Standard PPKS TBM Majemuk (NPK 12.12.17.2 + TE or 1TE)
    const sourceRows =
      input.soilKind === 'mineral' ? TBM_COMPOUND_MINERAL_ROWS : TBM_COMPOUND_GAMBUT_ROWS;
    const stageRows = sourceRows.filter((r) => r.stage === input.stage);
    const sumField = (key: keyof TbmCompoundAppRow) =>
      stageRows.reduce((acc, row) => acc + (Number(row[key]) || 0), 0);

    const npkLabel =
      input.soilKind === 'mineral'
        ? 'NPK 12.12.17.2 + TE'
        : 'NPK 12.12.17.2 + 1TE (0,75 B + 0,25 Zn)';

    const materials: Array<{ name: string; grams: number }> = [
      { name: npkLabel, grams: sumField('npkG') },
      { name: 'Urea (46% N)', grams: sumField('ureaG') },
      { name: 'Dolomit (18% MgO)', grams: sumField('dolomitG') },
      { name: 'Rock Phosphate / RP (28% P₂O₅)', grams: sumField('rpG') },
    ];
    if (input.soilKind === 'gambut') {
      materials.push(
        { name: 'Cu-EDTA (Mikro Gambut)', grams: sumField('cuEdtaG') },
        { name: 'Zn-EDTA (Mikro Gambut)', grams: sumField('znEdtaG') }
      );
    }

    const doses: SimpleDoseLine[] = materials
      .filter((m) => m.grams > 0)
      .map((m) => {
        const totalBlockKg = round2((m.grams / 1000) * totalPalms);
        const splits = splitAnnualDose(m.grams, frequency.splitsPerYear, 2);
        return {
          fertilizerName: m.name,
          unit: 'g/pkk',
          annualPerPalm: m.grams,
          r1PerPalm: stageRows.length === 1 ? m.grams : splits.r1,
          r2PerPalm: stageRows.length === 1 ? 0 : splits.r2,
          r3PerPalm: stageRows.length > 1 && frequency.splitsPerYear === 3 ? splits.r3 : null,
          totalBlockKg,
          totalSacks50kg: computePackageSacks(totalBlockKg, m.name),
        };
      });

    const grandTotalKgBlock = round2(doses.reduce((s, d) => s + d.totalBlockKg, 0));
    return {
      mode: 'sederhana',
      isTbm: true,
      stage: input.stage,
      stageLabel: SIMPLE_STAGE_LABELS[input.stage],
      soilKind: input.soilKind,
      topography: input.topography,
      scheme: input.scheme,
      compoundFormulaUsed: 'STANDARD_PPKS',
      areaHa: safeArea,
      sph,
      totalPalms,
      frequency,
      doses,
      tbmCompoundSchedule: stageRows,
      npkGradeLabel: npkLabel,
      grandTotalKgBlock,
      grandTotalSacks50kg: sumLineSacks(doses),
      hypothesisLabel: SPECIAL_PRODUCT_GUARDRAILS.hypothesisNotice,
      guardrailNotices: guardrails,
    };
  }

  // TM (Tanaman Menghasilkan) PPKS 2025
  const bracket = input.stage as TmAgeBracket;
  const table =
    input.soilKind === 'mineral' ? TM_STANDARD_MINERAL_TABLE : TM_STANDARD_GAMBUT_TABLE;
  const row = table.find((r) => r.bracket === bracket) ?? table[2];
  const pSingleRate = row.pSource === 'TSP' ? 0.46 : 0.28;
  const pName =
    row.pSource === 'TSP'
      ? 'TSP (46% P₂O₅)'
      : 'Rock Phosphate / RP (28% P₂O₅)';

  if (input.scheme === 'tunggal') {
    const items: Array<{
      name: string;
      sem1: number;
      sem2: number;
      totalYear: number;
    }> = [
      { name: 'Urea (46% N)', sem1: row.sem1.urea, sem2: row.sem2.urea, totalYear: row.totalYear.urea },
      { name: pName, sem1: row.sem1.p, sem2: row.sem2.p, totalYear: row.totalYear.p },
      { name: 'MOP / KCl (60% K₂O)', sem1: row.sem1.mop, sem2: row.sem2.mop, totalYear: row.totalYear.mop },
      { name: 'Dolomit (18% MgO)', sem1: row.sem1.dolomit, sem2: row.sem2.dolomit, totalYear: row.totalYear.dolomit },
      { name: 'Borax / Borate 46', sem1: row.sem1.borax, sem2: row.sem2.borax, totalYear: row.totalYear.borax },
    ];
    if (input.soilKind === 'gambut') {
      items.push(
        {
          name: 'CuSO₄ (Mikro Gambut)',
          sem1: row.sem1.cuso4 ?? 0,
          sem2: row.sem2.cuso4 ?? 0,
          totalYear: row.totalYear.cuso4 ?? 0,
        },
        {
          name: 'ZnSO₄ (Mikro Gambut)',
          sem1: row.sem1.znso4 ?? 0,
          sem2: row.sem2.znso4 ?? 0,
          totalYear: row.totalYear.znso4 ?? 0,
        }
      );
    }

    const doses: SimpleDoseLine[] = items
      .filter((it) => it.totalYear > 0)
      .map((it) => {
        const split3 = splitAnnualDose(it.totalYear, 3, 3);
        const totalBlockKg = round2(it.totalYear * totalPalms);
        return {
          fertilizerName: it.name,
          unit: 'kg/pkk',
          annualPerPalm: round3(it.totalYear),
          r1PerPalm: frequency.splitsPerYear === 2 ? round3(it.sem1) : split3.r1,
          r2PerPalm: frequency.splitsPerYear === 2 ? round3(it.sem2) : split3.r2,
          r3PerPalm: frequency.splitsPerYear === 3 ? split3.r3 : null,
          totalBlockKg,
          totalSacks50kg: computePackageSacks(totalBlockKg, it.name),
        };
      });

    const grandTotalKgBlock = round2(doses.reduce((s, d) => s + d.totalBlockKg, 0));
    return {
      mode: 'sederhana',
      isTbm: false,
      stage: input.stage,
      stageLabel: SIMPLE_STAGE_LABELS[input.stage],
      soilKind: input.soilKind,
      topography: input.topography,
      scheme: input.scheme,
      compoundFormulaUsed: 'STANDARD_PPKS',
      areaHa: safeArea,
      sph,
      totalPalms,
      frequency,
      doses,
      grandTotalKgBlock,
      grandTotalSacks50kg: sumLineSacks(doses),
      hypothesisLabel: SPECIAL_PRODUCT_GUARDRAILS.hypothesisNotice,
      guardrailNotices: guardrails,
    };
  }

  // Mode Sederhana TM Majemuk: STANDARD_PPKS (13-6-27-4 + 0,65% B), NPK 15.10.12, atau NPK 13.8.27.4 + 0,5% B
  const reqN = row.totalYear.urea * 0.46;
  const reqP = row.totalYear.p * pSingleRate;
  const reqK = row.totalYear.mop * 0.6;
  const reqMg = row.totalYear.dolomit * 0.18;
  const reqB2O3 = row.totalYear.borax * 0.46;

  const computed = computeCompoundAndTopUpsKg({
    targetN: reqN,
    targetP: reqP,
    targetK: reqK,
    targetMg: reqMg,
    targetB2O3: reqB2O3,
    formula: effectiveFormula,
    pSingleRate,
    mgSingleRate: 0.18,
  });

  const npkLineName =
    effectiveFormula === 'NPK_15_10_12'
      ? 'NPK 15.10.12'
      : effectiveFormula === 'NPK_13_8_27_4_B05'
      ? 'NPK 13.8.27.4 + 0,5% B'
      : 'NPK 13-6-27-4 + 0,65% B';

  const npkGradeLabel =
    effectiveFormula === 'NPK_15_10_12'
      ? 'NPK 15.10.12 + Pelengkap (Disetarakan Target Hara PPKS)'
      : effectiveFormula === 'NPK_13_8_27_4_B05'
      ? 'NPK 13.8.27.4 + 0,5% B (Konversi B elemental × 3,22 = 1,61% B₂O₃)'
      : 'NPK 13-6-27-4 + 0,65% B (Konversi B elemental × 3,22)';

  const compMaterials: Array<{ name: string; annualKg: number }> = [
    { name: npkLineName, annualKg: computed.npkKg },
    { name: 'Urea Tambahan (46% N)', annualKg: computed.ureaKg },
    {
      name: row.pSource === 'TSP' ? 'TSP Tambahan (46% P₂O₅)' : 'RP Tambahan (28% P₂O₅)',
      annualKg: computed.pKg,
    },
    { name: 'MOP Tambahan (60% K₂O)', annualKg: computed.mopKg },
    { name: 'Dolomit Tambahan (18% MgO)', annualKg: computed.mgKg },
    { name: 'Borax / Borate 46 Tambahan', annualKg: computed.boraxKg },
  ];

  if (input.soilKind === 'gambut') {
    if ((row.totalYear.cuso4 ?? 0) > 0) {
      compMaterials.push({ name: 'CuSO₄ (Mikro Gambut)', annualKg: row.totalYear.cuso4! });
    }
    if ((row.totalYear.znso4 ?? 0) > 0) {
      compMaterials.push({ name: 'ZnSO₄ (Mikro Gambut)', annualKg: row.totalYear.znso4! });
    }
  }

  const doses: SimpleDoseLine[] = compMaterials
    .filter((m) => m.annualKg > 0)
    .map((m) => {
      const sp = splitAnnualDose(m.annualKg, frequency.splitsPerYear, 3);
      const totalBlockKg = round2(m.annualKg * totalPalms);
      return {
        fertilizerName: m.name,
        unit: 'kg/pkk',
        annualPerPalm: round3(m.annualKg),
        r1PerPalm: sp.r1,
        r2PerPalm: sp.r2,
        r3PerPalm: frequency.splitsPerYear === 3 ? sp.r3 : null,
        totalBlockKg,
        totalSacks50kg: computePackageSacks(totalBlockKg, m.name),
      };
    });

  const grandTotalKgBlock = round2(doses.reduce((s, d) => s + d.totalBlockKg, 0));
  return {
    mode: 'sederhana',
    isTbm: false,
    stage: input.stage,
    stageLabel: SIMPLE_STAGE_LABELS[input.stage],
    soilKind: input.soilKind,
    topography: input.topography,
    scheme: input.scheme,
    compoundFormulaUsed: effectiveFormula,
    areaHa: safeArea,
    sph,
    totalPalms,
    frequency,
    doses,
    npkGradeLabel,
    nutrientBalance: computed.nutrientBalance,
    grandTotalKgBlock,
    grandTotalSacks50kg: sumLineSacks(doses),
    hypothesisLabel: SPECIAL_PRODUCT_GUARDRAILS.hypothesisNotice,
    guardrailNotices: [
      ...guardrails,
      ...(computed.nutrientBalance.boronNote ? [computed.nutrientBalance.boronNote] : []),
      SPECIAL_PRODUCT_GUARDRAILS.pusriFusionWarning,
    ],
  };
}

export type ExpertChemicalGateTier =
  | 'LOCKED_SAFE_MODE'
  | 'PROVISIONAL_HYPOTHESIS'
  | 'VERIFIED_UNLOCKED';

export interface ExpertPrecisionInput {
  phase: ExpertPhaseCode;
  landClass: LandClass;
  slopeKind: ExpertSlopeKind;
  slopePct?: number;
  seedStatus: SeedStatus;
  variety?: 'PPKS Yangambi' | 'PPKS Simalungun' | 'BL1 (Lonsum)' | 'BL7 (Lonsum)';
  targetTbsOverrideTonHaYr?: number;
  jangkosActive: boolean;
  lsuProActive: boolean;
  lsuNStatus: LsuProStatus;
  lsuKStatus: LsuProStatus;
  phosphateSource: PhosphateSource;
  scheme: FertilizerScheme;
  compoundFormula?: CompoundFormulaOption;
  areaHa: number;
  sph?: number;
  totalPalms?: number;
  evidenceChecklistIds: string[];
  evidenceDataAvailableIds?: string[];
  evidenceVerifications?: EvidenceVerificationMap;
  evidenceScoreOverride?: number;
  pilotBlockCode?: string | null;
}

export interface ExpertPhysicalDoseLine {
  key: string;
  name: string;
  kgPerPalmYear: number;
  r1KgPerPalm: number;
  r2KgPerPalm: number;
  r3KgPerPalm: number | null;
  totalKgBlock: number;
  totalSacks50kg: number;
}

export interface ExpertPrecisionPlanResult {
  mode: 'pakar';
  phase: ExpertPhaseCode;
  phaseLabel: string;
  landClass: LandClass;
  slopeKind: ExpertSlopeKind;
  slopePct: number;
  seedStatus: SeedStatus;
  variety: string;
  targetTbsTonHaYr: number;
  areaHa: number;
  sph: number;
  totalPalms: number;
  evidenceScore: number;
  evidenceBreakdown?: EvidenceGateEvaluation;
  gateTier: ExpertChemicalGateTier;
  gateSummary: string;
  unverifiedItems: string[];
  frequency: SmartFrequencyResult;
  multipliers: {
    fLeach: number;
    mLsuN: number;
    mLsuK: number;
    kreditN: number;
    kreditK: number;
    kreditMg: number;
    fBibit: number;
    isConservativeFallback: boolean;
  };
  magnesiumSource: 'Kieserite (27% MgO)' | 'Dolomit (18% MgO)';
  compoundFormulaUsed: CompoundFormulaOption;
  npkGradeLabel: string;
  pureNutrientsFinal: {
    N_Final: number;
    P2O5_Final: number;
    K2O_Final: number;
    MgO_Final: number;
    B2O3_Final: number;
    Cu_Final: number;
    Zn_Final: number;
  };
  nutrientBalance?: NutrientBalanceVerification;
  physicalDoses: ExpertPhysicalDoseLine[];
  grandTotalKgPerPalm: number;
  grandTotalKgBlock: number;
  grandTotalSacks50kg: number;
  pilotBenchmark: (typeof PILOT_BLOCK_BENCHMARKS)[number] | null;
  npkElementalBoronConversionInfo: string;
  spatialGovernance: typeof SPATIAL_PILOT_CONTEXT;
  hypothesisLabel: string | null;
  guardrailNotices: string[];
}

function lsuMultiplier(status: LsuProStatus): number {
  if (status === 'defisit') return 1.25;
  if (status === 'surplus') return 0.8;
  return 1.0;
}

export function getExpertGateTier(score: number): ExpertChemicalGateTier {
  if (score < 50) return 'LOCKED_SAFE_MODE';
  if (score < 80) return 'PROVISIONAL_HYPOTHESIS';
  return 'VERIFIED_UNLOCKED';
}

export function calculateExpertPrecisionPlan(
  input: ExpertPrecisionInput
): ExpertPrecisionPlanResult {
  const safeArea = Math.max(0.01, input.areaHa || 1);
  const sph = Math.max(1, Math.round(input.sph ?? 136));
  const totalPalms =
    input.totalPalms && input.totalPalms > 0
      ? Math.round(input.totalPalms)
      : Math.round(safeArea * sph);

  const defaultSlopePct =
    input.slopeKind === 'teras_gt15'
      ? 18
      : input.slopeKind === 'bukit_8_15'
      ? 12
      : input.slopeKind === 'pasir_spodosol'
      ? 6
      : 4;
  const slopePct = input.slopePct ?? defaultSlopePct;

  const baseEntry =
    EXPERT_BASE_NUTRIENT_MATRIX.find(
      (e) => e.phase === input.phase && e.landClass === input.landClass
    ) ?? EXPERT_BASE_NUTRIENT_MATRIX[0];

  // Evidence Score Calculation: when document verification records are supplied,
  // strictly count ONLY items with complete verified document metadata.
  const evidenceBreakdown =
    input.evidenceVerifications !== undefined
      ? evaluateEvidenceGate({
          items: EXPERT_EVIDENCE_ITEMS,
          dataAvailableIds: input.evidenceDataAvailableIds ?? [],
          verificationRecords: input.evidenceVerifications,
        })
      : undefined;

  const verifiedIds = evidenceBreakdown
    ? evidenceBreakdown.verifiedIds
    : input.evidenceChecklistIds;
  const checkedSet = new Set(verifiedIds);
  const calculatedScore = evidenceBreakdown
    ? evidenceBreakdown.verifiedScore
    : EXPERT_EVIDENCE_ITEMS.reduce(
        (sum, item) => sum + (checkedSet.has(item.id) ? item.weight : 0),
        0
      );
  const evidenceScore = Math.max(
    0,
    Math.min(100, input.evidenceScoreOverride ?? calculatedScore)
  );
  const gateTier = getExpertGateTier(evidenceScore);
  const unverifiedItems = EXPERT_EVIDENCE_ITEMS.filter((i) => !checkedSet.has(i.id)).map(
    (i) => i.label
  );

  const gateSummary =
    gateTier === 'LOCKED_SAFE_MODE'
      ? 'LOCKED_SAFE_MODE (<50%): Hanya dosis konservatif / blanket aman yang diizinkan. Kalibrasi LSU Pro & ekspansi dosis dikunci hingga bukti dokumen terverifikasi ≥50%.'
      : gateTier === 'PROVISIONAL_HYPOTHESIS'
      ? 'PROVISIONAL_HYPOTHESIS (50–79%): Hipotesis kerja terhitung, wajib melengkapi bukti dokumen yang belum terverifikasi sebelum eksekusi penuh.'
      : 'VERIFIED_UNLOCKED (≥80%): Rekomendasi presisi penuh terbuka dengan bukti dokumen agronomi & laboratorium terverifikasi.';

  const frequency = determineSmartFrequency({
    mode: 'pakar',
    landClass: input.landClass,
    slopeKind: input.slopeKind,
    slopePct,
  });

  // In LOCKED_SAFE_MODE (<50%), lock aggressive LSU Pro & leaching/jangkos precision adjustments to conservative blanket safe mode
  const isConservativeFallback = gateTier === 'LOCKED_SAFE_MODE';
  const fLeach = isConservativeFallback ? 1.0 : frequency.fLeach;
  const mLsuN = isConservativeFallback || !input.lsuProActive ? 1.0 : lsuMultiplier(input.lsuNStatus);
  const mLsuK = isConservativeFallback || !input.lsuProActive ? 1.0 : lsuMultiplier(input.lsuKStatus);
  const kreditN = isConservativeFallback || !input.jangkosActive ? 0 : 0.18;
  const kreditK = isConservativeFallback || !input.jangkosActive ? 0 : 0.72;
  const kreditMg = isConservativeFallback || !input.jangkosActive ? 0 : 0.09;
  const fBibit = input.seedStatus === 'non_certified' ? NON_CERTIFIED_SEED_FACTOR : 1.0;

  // Deterministic Pure Nutrient Equations (§4.2)
  const N_Final = round3(Math.max(0, baseEntry.N * fLeach * mLsuN - kreditN) * fBibit);
  const P2O5_Final = round3(baseEntry.P2O5 * fBibit);
  const K2O_Final = round3(Math.max(0, baseEntry.K2O * fLeach * mLsuK - kreditK) * fBibit);
  const MgO_Final = round3(Math.max(0, baseEntry.MgO - kreditMg) * fBibit);
  const B2O3_Final = round3(baseEntry.B2O3 * fBibit);
  const Cu_Final = round3(baseEntry.Cu * fBibit);
  const Zn_Final = round3(baseEntry.Zn * fBibit);

  // Mg source selection: GAMBUT or Mode Pro LSU active -> Kieserite (27%); Standard Mineral -> Dolomit (18%)
  const useKieserite = input.landClass === 'GAMBUT' || input.lsuProActive;
  const magnesiumSource: 'Kieserite (27% MgO)' | 'Dolomit (18% MgO)' = useKieserite
    ? 'Kieserite (27% MgO)'
    : 'Dolomit (18% MgO)';

  const mgDenominator = useKieserite ? 0.27 : 0.18;
  const pDenominator = input.phosphateSource === 'TSP' ? 0.46 : 0.28;
  const pLabel =
    input.phosphateSource === 'TSP' ? 'TSP (46% P₂O₅)' : 'Rock Phosphate / RP (28% P₂O₅)';

  const isTmPhase = isExpertPhaseTm(input.phase);
  const effectiveFormula = resolveAllowedCompoundFormula(input.compoundFormula, isTmPhase);

  const rawMaterials: Array<{
    key: string;
    name: string;
    kgPerPalm: number;
    decimals: 2 | 3;
  }> = [];

  let nutrientBalance: NutrientBalanceVerification | undefined;

  if (input.scheme === 'tunggal') {
    rawMaterials.push(
      { key: 'UREA', name: 'Urea (46% N)', kgPerPalm: round2(N_Final / 0.46), decimals: 2 },
      { key: input.phosphateSource, name: pLabel, kgPerPalm: round2(P2O5_Final / pDenominator), decimals: 2 },
      { key: 'MOP', name: 'MOP / KCl (60% K₂O)', kgPerPalm: round2(K2O_Final / 0.6), decimals: 2 },
      { key: useKieserite ? 'KIESERITE' : 'DOLOMIT', name: magnesiumSource, kgPerPalm: round2(MgO_Final / mgDenominator), decimals: 2 },
      { key: 'BORATE46', name: 'Borate 46 (46% B₂O₃)', kgPerPalm: round3(B2O3_Final / 0.46), decimals: 3 }
    );
  } else {
    const computed = computeCompoundAndTopUpsKg({
      targetN: N_Final,
      targetP: P2O5_Final,
      targetK: K2O_Final,
      targetMg: MgO_Final,
      targetB2O3: B2O3_Final,
      formula: effectiveFormula,
      pSingleRate: pDenominator,
      mgSingleRate: mgDenominator,
    });
    nutrientBalance = computed.nutrientBalance;

    const compoundName =
      effectiveFormula === 'NPK_15_10_12'
        ? 'NPK 15.10.12'
        : effectiveFormula === 'NPK_13_8_27_4_B05'
        ? 'NPK 13.8.27.4 + 0,5% B'
        : 'DGW NPK 13-6-27-4 + 0,65% B';

    rawMaterials.push(
      { key: effectiveFormula, name: compoundName, kgPerPalm: computed.npkKg, decimals: 2 },
      { key: 'UREA', name: 'Urea Tambahan (46% N)', kgPerPalm: computed.ureaKg, decimals: 2 },
      { key: input.phosphateSource, name: `${pLabel} Tambahan`, kgPerPalm: computed.pKg, decimals: 2 },
      { key: 'MOP', name: 'MOP Tambahan (60% K₂O)', kgPerPalm: computed.mopKg, decimals: 2 },
      { key: useKieserite ? 'KIESERITE' : 'DOLOMIT', name: `${magnesiumSource} Tambahan`, kgPerPalm: computed.mgKg, decimals: 2 },
      { key: 'BORATE46', name: 'Borate 46 Tambahan', kgPerPalm: computed.boraxKg, decimals: 3 }
    );
  }

  if (input.landClass === 'GAMBUT' && (Cu_Final > 0 || Zn_Final > 0)) {
    if (Cu_Final > 0) {
      rawMaterials.push({
        key: 'CUSO4',
        name: 'CuSO₄ / Cu-EDTA (25% Cu)',
        kgPerPalm: round3(Cu_Final / 0.25),
        decimals: 3,
      });
    }
    if (Zn_Final > 0) {
      rawMaterials.push({
        key: 'ZNSO4',
        name: 'ZnSO₄ / Zn-EDTA (22% Zn)',
        kgPerPalm: round3(Zn_Final / 0.22),
        decimals: 3,
      });
    }
  }

  const physicalDoses: ExpertPhysicalDoseLine[] = rawMaterials
    .filter((m) => m.kgPerPalm > 0)
    .map((m) => {
      const split = splitAnnualDose(m.kgPerPalm, frequency.splitsPerYear, 3);
      const totalKgBlock = round2(m.kgPerPalm * totalPalms);
      return {
        key: m.key,
        name: m.name,
        kgPerPalmYear: m.kgPerPalm,
        r1KgPerPalm: split.r1,
        r2KgPerPalm: split.r2,
        r3KgPerPalm: frequency.splitsPerYear === 3 ? split.r3 : null,
        totalKgBlock,
        totalSacks50kg: computePackageSacks(totalKgBlock, m.key || m.name),
      };
    });

  const grandTotalKgPerPalm = round3(
    physicalDoses.reduce((sum, item) => sum + item.kgPerPalmYear, 0)
  );
  const grandTotalKgBlock = round2(grandTotalKgPerPalm * totalPalms);
  const grandTotalSacks50kg = sumLineSacks(physicalDoses);

  const pilotBenchmark = input.pilotBlockCode
    ? PILOT_BLOCK_BENCHMARKS.find((b) => b.code === input.pilotBlockCode) ?? null
    : null;

  const npkGradeLabel =
    effectiveFormula === 'NPK_15_10_12'
      ? 'NPK 15.10.12 (Penyetaraan Target Hara Presisi)'
      : effectiveFormula === 'NPK_13_8_27_4_B05'
      ? 'NPK 13.8.27.4 + 0,5% B (Konversi B elemental × 3,22 = 1,61% B₂O₃)'
      : 'NPK 13-6-27-4 + 0,65% B (Konversi B elemental × 3,22)';

  const npkElementalBoronConversionInfo =
    effectiveFormula === 'NPK_15_10_12'
      ? 'NPK 15.10.12 tidak mengandung MgO & Boron; kekurangan N, P₂O₅, K₂O, MgO, & B₂O₃ dipenuhi otomatis dengan pupuk pelengkap tanpa overdosis.'
      : effectiveFormula === 'NPK_13_8_27_4_B05'
      ? `Konversi Boron elemental NPK 0,5% B → 0,5% × 3,22 = ${convertElementalBoronToB2O3(0.5)}% B₂O₃.`
      : `Konversi Boron elemental NPK DGW 0,65% B → 0,65% × 3,22 = ${convertElementalBoronToB2O3(0.65)}% B₂O₃.`;

  return {
    mode: 'pakar',
    phase: input.phase,
    phaseLabel: EXPERT_PHASE_LABELS[input.phase],
    landClass: input.landClass,
    slopeKind: input.slopeKind,
    slopePct,
    seedStatus: input.seedStatus,
    variety: input.variety ?? 'PPKS Yangambi',
    targetTbsTonHaYr: input.targetTbsOverrideTonHaYr ?? baseEntry.targetTbsTonHaYr,
    areaHa: safeArea,
    sph,
    totalPalms,
    evidenceScore,
    evidenceBreakdown,
    gateTier,
    gateSummary,
    unverifiedItems,
    frequency,
    multipliers: {
      fLeach,
      mLsuN,
      mLsuK,
      kreditN,
      kreditK,
      kreditMg,
      fBibit,
      isConservativeFallback,
    },
    magnesiumSource,
    compoundFormulaUsed: effectiveFormula,
    npkGradeLabel,
    pureNutrientsFinal: {
      N_Final,
      P2O5_Final,
      K2O_Final,
      MgO_Final,
      B2O3_Final,
      Cu_Final,
      Zn_Final,
    },
    nutrientBalance,
    physicalDoses,
    grandTotalKgPerPalm,
    grandTotalKgBlock,
    grandTotalSacks50kg,
    pilotBenchmark,
    npkElementalBoronConversionInfo,
    spatialGovernance: SPATIAL_PILOT_CONTEXT,
    hypothesisLabel:
      gateTier === 'VERIFIED_UNLOCKED'
        ? null
        : SPECIAL_PRODUCT_GUARDRAILS.hypothesisNotice,
    guardrailNotices: [
      SPECIAL_PRODUCT_GUARDRAILS.mopSingleShotBan,
      SPECIAL_PRODUCT_GUARDRAILS.pusriFusionWarning,
      SPECIAL_PRODUCT_GUARDRAILS.samhumatRule,
      SPECIAL_PRODUCT_GUARDRAILS.antiHallucinationNumbers,
      ...(nutrientBalance?.boronNote ? [nutrientBalance.boronNote] : []),
      `Tata Kelola PEI Tahap 3: ${SPATIAL_PILOT_CONTEXT.peiPhase3LossesGovernance.totalHypotheses} hipotesis (${SPATIAL_PILOT_CONTEXT.peiPhase3LossesGovernance.provisionalContextOnly} provisional/context only, ${SPATIAL_PILOT_CONTEXT.peiPhase3LossesGovernance.evidenceGapBlocked} evidence gap/blocked, ${SPATIAL_PILOT_CONTEXT.peiPhase3LossesGovernance.activeCoefficients} koefisien aktif).`,
    ],
  };
}
