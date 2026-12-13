import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EXPERT_BASE_NUTRIENT_MATRIX,
  EXPERT_EVIDENCE_ITEMS,
  NON_CERTIFIED_SEED_FACTOR,
  PILOT_BLOCK_BENCHMARKS,
  PPKS_2025_PRODUCTION_STANDARDS,
  SPATIAL_PILOT_CONTEXT,
  SPECIAL_PRODUCT_GUARDRAILS,
} from '../data/fertilizerKnowledge';
import {
  calculateExpertPrecisionPlan,
  calculateSimplePpksPlan,
  convertElementalBoronToB2O3,
  determineSmartFrequency,
  round2,
  round3,
  routeFertilizerMode,
  splitAnnualDose,
} from './dualModeFertilizerEngine';

test('Mode routing picks Sederhana for basic input and Pakar for precision parameters', () => {
  const simple = routeFertilizerMode({});
  assert.equal(simple.mode, 'sederhana');

  const expertLsu = routeFertilizerMode({ hasLsuPro: true, hasLandClassS1S3: true });
  assert.equal(expertLsu.mode, 'pakar');
  assert.equal(expertLsu.triggers.length, 2);

  const expertPilot = routeFertilizerMode({ hasPilotBlockEvaluation: true });
  assert.equal(expertPilot.mode, 'pakar');
});

test('Smart Frequency 2x vs 3x and R3 remainder rule prevent rounding drift', () => {
  const flatMineral = determineSmartFrequency({
    mode: 'pakar',
    landClass: 'S1',
    slopeKind: 'datar_lt8',
    slopePct: 4,
  });
  assert.equal(flatMineral.splitsPerYear, 2);
  assert.equal(flatMineral.splitRatioLabel, '50% : 50%');
  assert.equal(flatMineral.fLeach, 1.0);

  const hillExpert = determineSmartFrequency({
    mode: 'pakar',
    landClass: 'S2',
    slopeKind: 'bukit_8_15',
    slopePct: 12,
  });
  assert.equal(hillExpert.splitsPerYear, 3);
  assert.equal(hillExpert.splitRatioLabel, '35% : 35% : 30%');
  assert.equal(hillExpert.fLeach, 1.0);

  const sandyExpert = determineSmartFrequency({
    mode: 'pakar',
    landClass: 'S3',
    slopeKind: 'pasir_spodosol',
    slopePct: 6,
  });
  assert.equal(sandyExpert.splitsPerYear, 3);
  assert.equal(sandyExpert.fLeach, 1.1);

  const steepExpert = determineSmartFrequency({
    mode: 'pakar',
    landClass: 'S2',
    slopeKind: 'teras_gt15',
    slopePct: 18,
  });
  assert.equal(steepExpert.splitsPerYear, 3);
  assert.equal(steepExpert.fLeach, 1.1);

  // R3 exact remainder verification on odd decimals
  const split = splitAnnualDose(1.75, 3, 3);
  assert.equal(split.r1, 0.613);
  assert.equal(split.r2, 0.613);
  assert.equal(split.r3, 0.524); // matches BLK-02 TSP 1.75 -> 0.613 / 0.613 / 0.524!
  assert.equal(round3(split.r1 + split.r2 + split.r3), 1.75);
});

test('Mode Sederhana PPKS 2025 covers TBM Single/Compound & TM 2x/3x conversion accurately', () => {
  assert.equal(PPKS_2025_PRODUCTION_STANDARDS.length, 23);

  // TBM 1 Single Mineral: Urea 1600g, RP 1100g, MOP 1200g, Dolomit 1500g, Borax 25g
  const tbm1Single = calculateSimplePpksPlan({
    stage: 'TBM_1',
    soilKind: 'mineral',
    topography: 'datar',
    scheme: 'tunggal',
    areaHa: 1,
    sph: 136,
  });
  assert.equal(tbm1Single.isTbm, true);
  assert.equal(tbm1Single.doses.find((d) => d.fertilizerName.includes('Urea'))?.annualPerPalm, 1600);
  assert.equal(tbm1Single.doses.find((d) => d.fertilizerName.includes('Borax'))?.annualPerPalm, 25);

  // TBM 2 Compound Gambut: NPK 12.12.17.2 + 1TE = 5500g
  const tbm2CompGambut = calculateSimplePpksPlan({
    stage: 'TBM_2',
    soilKind: 'gambut',
    topography: 'datar',
    scheme: 'majemuk',
    areaHa: 1,
    sph: 136,
  });
  assert.equal(tbm2CompGambut.npkGradeLabel, 'NPK 12.12.17.2 + 1TE (0,75 B + 0,25 Zn)');
  assert.equal(tbm2CompGambut.doses.find((d) => d.fertilizerName.includes('NPK'))?.annualPerPalm, 5500);

  // TM 9-15 Mineral Datar -> 2x PPKS Table 3.4A
  const tmFlat = calculateSimplePpksPlan({
    stage: 'TM_9_15',
    soilKind: 'mineral',
    topography: 'datar',
    scheme: 'tunggal',
    areaHa: 2,
    sph: 136,
  });
  assert.equal(tmFlat.frequency.splitsPerYear, 2);
  const ureaFlat = tmFlat.doses.find((d) => d.fertilizerName.includes('Urea'))!;
  assert.equal(ureaFlat.annualPerPalm, 3.25);
  assert.equal(ureaFlat.r1PerPalm, 1.75);
  assert.equal(ureaFlat.r2PerPalm, 1.5);
  assert.equal(ureaFlat.r3PerPalm, null);

  // TM 9-15 Mineral Bukit/Teras/Pasir -> auto-converts 3x (35:35:30 with R3 remainder)
  const tmHill = calculateSimplePpksPlan({
    stage: 'TM_9_15',
    soilKind: 'mineral',
    topography: 'bukit_teras_pasir',
    scheme: 'tunggal',
    areaHa: 2,
    sph: 136,
  });
  assert.equal(tmHill.frequency.splitsPerYear, 3);
  const ureaHill = tmHill.doses.find((d) => d.fertilizerName.includes('Urea'))!;
  assert.equal(ureaHill.r1PerPalm, 1.138);
  assert.equal(ureaHill.r2PerPalm, 1.138);
  assert.equal(ureaHill.r3PerPalm, 0.974);
  assert.equal(round3(ureaHill.r1PerPalm + ureaHill.r2PerPalm + (ureaHill.r3PerPalm ?? 0)), 3.25);
});

test('Mode Pakar deterministic formulas, Kieserite 27% vs Dolomit 18%, B*3.22, ROUNDUP sacks, and Evidence Lock', () => {
  assert.equal(EXPERT_BASE_NUTRIENT_MATRIX.length, 28);
  assert.equal(PILOT_BLOCK_BENCHMARKS.length, 12);
  assert.equal(convertElementalBoronToB2O3(0.65), 2.093);

  // 1. Standard Mineral S2 TM_DEWASA, certified, no LSU Pro, >=80% verified -> Dolomit (18%)
  const stdMineral = calculateExpertPrecisionPlan({
    phase: 'TM_DEWASA',
    landClass: 'S2',
    slopeKind: 'datar_lt8',
    slopePct: 4,
    seedStatus: 'certified',
    variety: 'PPKS Yangambi',
    jangkosActive: false,
    lsuProActive: false,
    lsuNStatus: 'normal',
    lsuKStatus: 'normal',
    phosphateSource: 'RP',
    scheme: 'tunggal',
    areaHa: 2,
    sph: 136, // 272 palms
    evidenceChecklistIds: ['soil_ssu_0_60', 'leaf_lsu_17', 'seed_cert_doc', 'slope_spatial_gis'], // 85%
  });

  assert.equal(stdMineral.evidenceScore, 85);
  assert.equal(stdMineral.gateTier, 'VERIFIED_UNLOCKED');
  assert.equal(stdMineral.magnesiumSource, 'Dolomit (18% MgO)');
  assert.equal(stdMineral.pureNutrientsFinal.N_Final, 1.35);
  assert.equal(stdMineral.pureNutrientsFinal.P2O5_Final, 0.7);
  assert.equal(stdMineral.pureNutrientsFinal.K2O_Final, 1.95);
  assert.equal(stdMineral.pureNutrientsFinal.MgO_Final, 0.5);
  assert.equal(stdMineral.pureNutrientsFinal.B2O3_Final, 0.07);

  const dolLine = stdMineral.physicalDoses.find((d) => d.key === 'DOLOMIT')!;
  assert.equal(dolLine.kgPerPalmYear, round2(0.5 / 0.18)); // 2.78
  const ureaLine = stdMineral.physicalDoses.find((d) => d.key === 'UREA')!;
  assert.equal(ureaLine.kgPerPalmYear, round2(1.35 / 0.46)); // 2.93
  assert.equal(ureaLine.totalSacks50kg, Math.ceil((2.93 * 272) / 50)); // ceil(796.96/50) = 16
  const borateLine = stdMineral.physicalDoses.find((d) => d.key === 'BORATE46')!;
  assert.equal(borateLine.totalSacks50kg, Math.ceil(borateLine.totalKgBlock / 25));
  assert.equal(
    stdMineral.grandTotalSacks50kg,
    stdMineral.physicalDoses.reduce((sum, line) => sum + line.totalSacks50kg, 0)
  );

  // 2. GAMBUT / Mode Pro LSU Defisit + Jangkos + Pasir Spodosol + Non-Certified (0.75 unified) -> Kieserite 27%
  const expertPro = calculateExpertPrecisionPlan({
    phase: 'TM_DEWASA',
    landClass: 'S3',
    slopeKind: 'pasir_spodosol',
    slopePct: 8,
    seedStatus: 'non_certified', // 0.75 (NON_CERTIFIED_SEED_FACTOR)
    variety: 'PPKS Simalungun',
    jangkosActive: true, // -0.18 N, -0.72 K2O, -0.09 MgO
    lsuProActive: true, // triggers Kieserite 27%
    lsuNStatus: 'defisit', // 1.25
    lsuKStatus: 'surplus', // 0.80
    phosphateSource: 'TSP',
    scheme: 'tunggal',
    areaHa: 1.5,
    sph: 143,
    evidenceChecklistIds: ['soil_ssu_0_60', 'leaf_lsu_17', 'seed_cert_doc'], // 70% -> PROVISIONAL_HYPOTHESIS
  });

  assert.equal(expertPro.gateTier, 'PROVISIONAL_HYPOTHESIS');
  assert.equal(expertPro.unverifiedItems.length, 2);
  assert.equal(expertPro.magnesiumSource, 'Kieserite (27% MgO)');
  assert.equal(expertPro.frequency.splitsPerYear, 3);
  assert.equal(expertPro.multipliers.fLeach, 1.1);
  assert.equal(expertPro.multipliers.fBibit, NON_CERTIFIED_SEED_FACTOR);
  assert.equal(expertPro.multipliers.fBibit, 0.75);
  assert.equal(
    expertPro.pureNutrientsFinal.N_Final,
    round3((1.45 * 1.1 * 1.25 - 0.18) * NON_CERTIFIED_SEED_FACTOR)
  );
  assert.equal(
    expertPro.pureNutrientsFinal.K2O_Final,
    round3((2.15 * 1.1 * 0.8 - 0.72) * NON_CERTIFIED_SEED_FACTOR)
  );
  // MgO_Final = round3((0.60 - 0.09) * 0.75) = 0.383 -> Kieserite = round2(0.383/0.27) = 1.42
  assert.equal(expertPro.pureNutrientsFinal.MgO_Final, 0.383);
  assert.equal(expertPro.physicalDoses.find((d) => d.key === 'KIESERITE')?.kgPerPalmYear, 1.42);

  // 2b. Strict document verification mode: data present alone keeps LOCKED_SAFE_MODE
  const dataOnlyExpert = calculateExpertPrecisionPlan({
    phase: 'TM_DEWASA',
    landClass: 'S2',
    slopeKind: 'datar_lt8',
    seedStatus: 'certified',
    jangkosActive: true,
    lsuProActive: true,
    lsuNStatus: 'defisit',
    lsuKStatus: 'defisit',
    phosphateSource: 'RP',
    scheme: 'tunggal',
    areaHa: 1,
    sph: 136,
    evidenceChecklistIds: EXPERT_EVIDENCE_ITEMS.map((i) => i.id),
    evidenceDataAvailableIds: ['soil_ssu_0_60', 'leaf_lsu_17', 'seed_cert_doc', 'slope_spatial_gis'],
    evidenceVerifications: {
      soil_ssu_0_60: {
        docRef: 'LAB-1',
        testDate: '2026-02-10',
        issuer: '',
        verifier: 'Ir. Andi',
      },
    },
  });
  assert.equal(dataOnlyExpert.evidenceBreakdown?.dataAvailableScore, 85);
  assert.equal(dataOnlyExpert.evidenceBreakdown?.verifiedScore, 0);
  assert.equal(dataOnlyExpert.evidenceScore, 0);
  assert.equal(dataOnlyExpert.gateTier, 'LOCKED_SAFE_MODE');
  assert.equal(dataOnlyExpert.multipliers.isConservativeFallback, true);

  // 3. Evidence Gate < 50% -> LOCKED_SAFE_MODE (conservative fallback disables LSU Pro push)
  const lockedSafe = calculateExpertPrecisionPlan({
    phase: 'TM_DEWASA',
    landClass: 'S2',
    slopeKind: 'datar_lt8',
    seedStatus: 'certified',
    jangkosActive: true,
    lsuProActive: true,
    lsuNStatus: 'defisit',
    lsuKStatus: 'defisit',
    phosphateSource: 'RP',
    scheme: 'tunggal',
    areaHa: 1,
    sph: 136,
    evidenceChecklistIds: ['soil_ssu_0_60'], // 25% -> LOCKED_SAFE_MODE
  });
  assert.equal(lockedSafe.gateTier, 'LOCKED_SAFE_MODE');
  assert.equal(lockedSafe.multipliers.isConservativeFallback, true);
  assert.equal(lockedSafe.multipliers.mLsuN, 1.0);
  assert.equal(lockedSafe.multipliers.kreditN, 0);
  assert.equal(lockedSafe.pureNutrientsFinal.N_Final, 1.35);

  // 4. Anti-hallucination governance checks: 0 active PEI losses & PUSRI Fusion / Samhumat guardrails
  assert.equal(SPATIAL_PILOT_CONTEXT.peiPhase3LossesGovernance.activeCoefficients, 0);
  assert.equal(SPATIAL_PILOT_CONTEXT.peiPhase3LossesGovernance.provisionalContextOnly, 45);
  assert.equal(SPATIAL_PILOT_CONTEXT.peiPhase3LossesGovernance.evidenceGapBlocked, 42);
  assert.ok(SPECIAL_PRODUCT_GUARDRAILS.pusriFusionWarning.includes('PUSRI NPK Fusion'));
  assert.ok(SPECIAL_PRODUCT_GUARDRAILS.samhumatRule.includes('pH 8,8'));
});

test('NPK 12.12.17.2 + TE naming, NPK 15.10.12 across all stages, and NPK 13.8.27.4 + 0.5% B for TM 3-4..TM >20 match nutrient targets accurately', () => {
  // 1. Standard TBM Mineral Majemuk must now display NPK 12.12.17.2 + TE (not + 0,75 B)
  const tbm1Std = calculateSimplePpksPlan({
    stage: 'TBM_1',
    soilKind: 'mineral',
    topography: 'datar',
    scheme: 'majemuk',
    compoundFormula: 'STANDARD_PPKS',
    areaHa: 1,
    sph: 136,
  });
  assert.equal(tbm1Std.npkGradeLabel, 'NPK 12.12.17.2 + TE');
  assert.ok(tbm1Std.doses.some((d) => d.fertilizerName === 'NPK 12.12.17.2 + TE'));

  // 2. NPK 15.10.12 on Lubang Tanam -> 0 g NPK so N and K are NOT overdosed at planting hole
  const lubang15 = calculateSimplePpksPlan({
    stage: 'LUBANG_TANAM',
    soilKind: 'mineral',
    topography: 'datar',
    scheme: 'majemuk',
    compoundFormula: 'NPK_15_10_12',
    areaHa: 1,
    sph: 136,
  });
  assert.equal(lubang15.compoundFormulaUsed, 'NPK_15_10_12');
  assert.equal(lubang15.doses.find((d) => d.fertilizerName === 'NPK 15.10.12'), undefined);
  assert.equal(lubang15.nutrientBalance?.delivered.N, 0);
  assert.equal(lubang15.nutrientBalance?.delivered.P2O5, 70);
  assert.equal(lubang15.nutrientBalance?.delivered.MgO, 90);

  // 3. NPK 15.10.12 on TBM_1..TBM_3 (Mineral & Gambut): delivered pure nutrients match target closely
  const tbm3_15 = calculateSimplePpksPlan({
    stage: 'TBM_3',
    soilKind: 'mineral',
    topography: 'datar',
    scheme: 'majemuk',
    compoundFormula: 'NPK_15_10_12',
    areaHa: 1,
    sph: 136,
  });
  assert.equal(tbm3_15.doses.find((d) => d.fertilizerName === 'NPK 15.10.12')?.annualPerPalm, 8400);
  assert.ok(
    Math.abs((tbm3_15.nutrientBalance?.delivered.N ?? 0) - (tbm3_15.nutrientBalance?.target.N ?? 0)) <= 2
  );
  assert.ok(
    Math.abs((tbm3_15.nutrientBalance?.delivered.P2O5 ?? 0) - (tbm3_15.nutrientBalance?.target.P2O5 ?? 0)) <= 2
  );
  assert.ok(
    Math.abs((tbm3_15.nutrientBalance?.delivered.K2O ?? 0) - (tbm3_15.nutrientBalance?.target.K2O ?? 0)) <= 2
  );
  // Schedule rows sum must equal annual NPK dose
  const schedNpkSum =
    tbm3_15.tbmCompoundSchedule?.reduce((s, r) => s + r.npkG, 0) ?? 0;
  assert.equal(schedNpkSum, 8400);

  // 4. NPK 15.10.12 on TM_9_15 Mineral: P2O5 limits at 9.20 kg/pkk, matches all 5 nutrients 100%
  const tm915_15 = calculateSimplePpksPlan({
    stage: 'TM_9_15',
    soilKind: 'mineral',
    topography: 'datar',
    scheme: 'majemuk',
    compoundFormula: 'NPK_15_10_12',
    areaHa: 1,
    sph: 136,
  });
  assert.equal(tm915_15.doses.find((d) => d.fertilizerName === 'NPK 15.10.12')?.annualPerPalm, 9.2);
  assert.equal(tm915_15.nutrientBalance?.delivered.N, tm915_15.nutrientBalance?.target.N);
  assert.equal(tm915_15.nutrientBalance?.delivered.P2O5, tm915_10_12_target(tm915_15));
  assert.equal(tm915_15.nutrientBalance?.delivered.K2O, tm915_15.nutrientBalance?.target.K2O);
  assert.equal(tm915_15.nutrientBalance?.delivered.MgO, tm915_15.nutrientBalance?.target.MgO);
  assert.equal(tm915_15.nutrientBalance?.delivered.B2O3, tm915_15.nutrientBalance?.target.B2O3);

  // 5. NPK 13.8.27.4 + 0.5% B allowed on TM_3_4..TM_GT_20, disallowed/fallback on TBM
  const tm34_b05 = calculateSimplePpksPlan({
    stage: 'TM_3_4',
    soilKind: 'mineral',
    topography: 'datar',
    scheme: 'majemuk',
    compoundFormula: 'NPK_13_8_27_4_B05',
    areaHa: 1,
    sph: 136,
  });
  assert.equal(tm34_b05.compoundFormulaUsed, 'NPK_13_8_27_4_B05');
  assert.ok(tm34_b05.doses.some((d) => d.fertilizerName === 'NPK 13.8.27.4 + 0,5% B'));
  assert.ok(
    Math.abs((tm34_b05.nutrientBalance?.delivered.N ?? 0) - (tm34_b05.nutrientBalance?.target.N ?? 0)) <= 0.01
  );
  assert.ok(
    Math.abs((tm34_b05.nutrientBalance?.delivered.K2O ?? 0) - (tm34_b05.nutrientBalance?.target.K2O ?? 0)) <= 0.01
  );

  const tmGt20_b05 = calculateSimplePpksPlan({
    stage: 'TM_GT_20',
    soilKind: 'gambut',
    topography: 'datar',
    scheme: 'majemuk',
    compoundFormula: 'NPK_13_8_27_4_B05',
    areaHa: 1,
    sph: 136,
  });
  assert.equal(tmGt20_b05.compoundFormulaUsed, 'NPK_13_8_27_4_B05');
  assert.ok(tmGt20_b05.doses.some((d) => d.fertilizerName.includes('CuSO')));

  // Guard: TBM_2 requesting NPK_13_8_27_4_B05 falls back to STANDARD_PPKS
  const tbmFallback = calculateSimplePpksPlan({
    stage: 'TBM_2',
    soilKind: 'mineral',
    topography: 'datar',
    scheme: 'majemuk',
    compoundFormula: 'NPK_13_8_27_4_B05',
    areaHa: 1,
    sph: 136,
  });
  assert.equal(tbmFallback.compoundFormulaUsed, 'STANDARD_PPKS');

  // 6. Mode Pakar supports NPK 13.8.27.4 + 0.5% B on TM_DEWASA & NPK 15.10.12 on TBM_1
  const pakarB05 = calculateExpertPrecisionPlan({
    phase: 'TM_DEWASA',
    landClass: 'S2',
    slopeKind: 'datar_lt8',
    seedStatus: 'certified',
    jangkosActive: false,
    lsuProActive: false,
    lsuNStatus: 'normal',
    lsuKStatus: 'normal',
    phosphateSource: 'TSP',
    scheme: 'majemuk',
    compoundFormula: 'NPK_13_8_27_4_B05',
    areaHa: 2,
    sph: 136,
    evidenceChecklistIds: ['soil_ssu_0_60', 'leaf_lsu_17', 'seed_cert_doc', 'slope_spatial_gis'],
  });
  assert.equal(pakarB05.compoundFormulaUsed, 'NPK_13_8_27_4_B05');
  assert.ok(
    Math.abs((pakarB05.nutrientBalance?.delivered.N ?? 0) - pakarB05.pureNutrientsFinal.N_Final) <= 0.01
  );
  assert.ok(
    Math.abs((pakarB05.nutrientBalance?.delivered.K2O ?? 0) - pakarB05.pureNutrientsFinal.K2O_Final) <= 0.01
  );

  const pakarTbmFallback = calculateExpertPrecisionPlan({
    phase: 'TBM_2',
    landClass: 'S1',
    slopeKind: 'datar_lt8',
    seedStatus: 'certified',
    jangkosActive: false,
    lsuProActive: false,
    lsuNStatus: 'normal',
    lsuKStatus: 'normal',
    phosphateSource: 'RP',
    scheme: 'majemuk',
    compoundFormula: 'NPK_13_8_27_4_B05',
    areaHa: 1,
    sph: 136,
    evidenceChecklistIds: [],
  });
  assert.equal(pakarTbmFallback.compoundFormulaUsed, 'STANDARD_PPKS');
});

test('Smallholder plot area 0.05 ha respects 0.01 ha lower bound in Simple and Expert plans', () => {
  const simpleSmall = calculateSimplePpksPlan({
    stage: 'TM_9_15',
    soilKind: 'mineral',
    topography: 'datar',
    scheme: 'tunggal',
    areaHa: 0.05,
    sph: 136,
  });
  assert.equal(simpleSmall.totalPalms, 7);

  const expertSmall = calculateExpertPrecisionPlan({
    phase: 'TM_DEWASA',
    landClass: 'S2',
    slopeKind: 'datar_lt8',
    seedStatus: 'certified',
    jangkosActive: false,
    lsuProActive: false,
    lsuNStatus: 'normal',
    lsuKStatus: 'normal',
    phosphateSource: 'RP',
    scheme: 'tunggal',
    areaHa: 0.05,
    sph: 136,
    evidenceChecklistIds: [],
  });
  assert.equal(expertSmall.totalPalms, 7);
});

test('determineSmartFrequency agronomicReason consistently uses degrees (°) instead of %', () => {
  const steep = determineSmartFrequency({
    mode: 'pakar',
    landClass: 'S2',
    slopeKind: 'teras_gt15',
    slopePct: 18,
  });
  assert.match(steep.agronomicReason, />15°/);
  assert.doesNotMatch(steep.agronomicReason, />15%/);
});

function tm915_10_12_target(plan: ReturnType<typeof calculateSimplePpksPlan>) {
  return plan.nutrientBalance?.target.P2O5;
}
