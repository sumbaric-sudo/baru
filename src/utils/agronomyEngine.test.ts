import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateAnnualFertilizationProgress,
  calculateSmartPmhPlan,
  checkFertilizerIncompatibility,
  classifyLand,
  convertSingleFertilizer,
  convertSingleFertilizerByOption,
  convertToCompoundNpk,
  deriveBlockStageDefaults,
  getAgeGroup,
} from './agronomyEngine';
import {
  addMonthsToIsoDate,
  calculateEvidenceScore,
  evaluateHaraScreening,
  evaluateOptScreening,
  getOptTreatmentCard,
  getSafetyGateTier,
  mapHaraToReportBase,
  mapOptToReportBase,
  resolveDiagnosticDisplay,
} from './diagnosticEngine';
import {
  DEF_CARD_DATA,
  HAMA_VISUAL_DATA,
  HARA_DIAGNOSIS_DATA,
  OPT_DIAGNOSIS_DATA,
  type HaraNutrientId,
  type OptConditionId,
} from '../data/dokterSawitKnowledge';
import {
  aggregateResearchMetrics,
  buildMonthlyChartData,
  calculateBlockMetrics,
  calculateHarvestPreview,
  escapeCsvCell,
  generateResearchCsv,
} from './farmMetrics';
import { isOfflineOrNetworkFirestoreError } from '../firebase/firestoreErrorUtils';
import type { BlockProfile, FertilizationLog, HarvestLog } from '../types/agronomy';

test('classifyLand follows PRD soil and topography rules', () => {
  assert.equal(classifyLand('peat', 'flat'), 'GAMBUT');
  assert.equal(classifyLand('peat', 'hilly'), 'GAMBUT');
  assert.equal(classifyLand('sandy', 'flat'), 'S3');
  assert.equal(classifyLand('pmk', 'hilly'), 'S3');
  assert.equal(classifyLand('mineral_fertile', 'flat'), 'S1');
  assert.equal(classifyLand('mineral_fertile', 'undulating'), 'S2');
  assert.equal(classifyLand('pmk', 'flat'), 'S2');
});

test('getAgeGroup & deriveBlockStageDefaults map 2026 planting year to TBM 1 (never TBM 0)', () => {
  assert.equal(getAgeGroup(2026, 2026).ageGroup, 'TBM_1');
  assert.equal(getAgeGroup(2025, 2026).ageGroup, 'TBM_1');
  assert.equal(getAgeGroup(2024, 2026).ageGroup, 'TBM_2');
  assert.equal(getAgeGroup(2023, 2026).ageGroup, 'TBM_3');
  assert.equal(getAgeGroup(2020, 2026).ageGroup, 'TM_MUDA');
  assert.equal(getAgeGroup(2015, 2026).ageGroup, 'TM_PRIMA');
  assert.equal(getAgeGroup(2008, 2026).ageGroup, 'TM_TUA');

  const curYearStage = deriveBlockStageDefaults(2026, 2026);
  assert.equal(curYearStage.ageGroup, 'TBM_1');
  assert.equal(curYearStage.simpleStage, 'TBM_1');
  assert.equal(curYearStage.expertPhase, 'TBM_1');
  assert.equal(curYearStage.isCurrentYearPlanting, true);
  assert.equal(curYearStage.isFuturePlanting, false);
});

test('calculateSmartPmhPlan applies TM Prima base matrix, 0.75 calibration, split rules, and sack rounding', () => {
  const planS2Certified = calculateSmartPmhPlan(
    {
      area_ha: 2,
      planting_year: 2015, // 11 yrs -> TM Prima
      total_palms: 270, // SPH = 135
      soil_type: 'pmk',
      topography: 'flat',
      seed_status: 'certified',
    },
    { currentYear: 2026 }
  );

  assert.equal(planS2Certified.landClass, 'S2');
  assert.equal(planS2Certified.sph, 135);
  assert.equal(planS2Certified.splitsPerYear, 2);
  assert.equal(planS2Certified.isHypotheticalBlanket, false);
  assert.equal(planS2Certified.targetYieldTonHaYr, 26.0);

  const urea = planS2Certified.doses.find((d) => d.type === 'UREA')!;
  const borat = planS2Certified.doses.find((d) => d.type === 'BORAT')!;
  assert.equal(urea.kgPerPalmPerYear, 2.5);
  assert.equal(urea.totalKgYear, 675);
  assert.equal(urea.totalSacksYear, 14); // ceil(675/50)
  assert.equal(borat.sackWeightKg, 25);
  assert.equal(borat.totalKgYear, 27);
  assert.equal(borat.totalSacksYear, 2); // ceil(27/25)

  // Non-certified seed + peat -> GAMBUT, 0.75 calibration, 3 splits/yr
  const planGambutNonCert = calculateSmartPmhPlan(
    {
      area_ha: 2,
      planting_year: 2015,
      total_palms: 280,
      soil_type: 'peat',
      topography: 'flat',
      seed_status: 'non_certified',
    },
    { currentYear: 2026 }
  );

  assert.equal(planGambutNonCert.landClass, 'GAMBUT');
  assert.equal(planGambutNonCert.splitsPerYear, 3);
  assert.equal(planGambutNonCert.isHypotheticalBlanket, true);
  assert.equal(planGambutNonCert.calibrationFactor, 0.75);
  assert.equal(planGambutNonCert.targetYieldTonHaYr, 17.3); // 23.0 * 0.75 = 17.25 -> 17.3
  const mopGambut = planGambutNonCert.doses.find((d) => d.type === 'MOP')!;
  assert.equal(mopGambut.kgPerPalmPerYear, 2.63); // 3.5 * 0.75 = 2.625 -> 2.63
});

test('calculateSmartPmhPlan detects K-Mg antagonism when lab correction is enabled', () => {
  const plan = calculateSmartPmhPlan(
    {
      area_ha: 2,
      planting_year: 2015,
      total_palms: 270,
      soil_type: 'pmk',
      topography: 'flat',
      seed_status: 'certified',
      lab_correction: {
        lsuNPercent: 2.6,
        lsuPPercent: 0.16,
        lsuKPercent: 1.35,
        lsuMgPercent: 0.2,
        ssuPh: 4.3,
      },
    },
    { currentYear: 2026, applyLabCorrection: true }
  );

  assert.equal(plan.antagonismAlerts.length, 1);
  assert.ok(plan.antagonismAlerts[0].includes('K–Mg'));
  assert.ok(plan.labAdjustmentNotes.some((n) => n.includes('Dolomit')));
});

test('checkFertilizerIncompatibility guards 21-day Dolomit-Urea/ZA, 14-day Dolomit-RP/SP36, and NO_PHYSICAL_MIX Borat-Urea', () => {
  const existingLogs: FertilizationLog[] = [
    {
      id: 'f1',
      block_id: 'b1',
      date: '2026-03-01',
      fertilizer_type: 'DOLOMIT',
      total_kg: 200,
      sacks_used: 4,
      fertilizer_cost_idr: 360000,
      labor_cost_idr: 100000,
      split_phase: 'Semester 1',
      risk_override_confirmed: false,
    },
  ];

  // Dolomit vs Urea: day 20 must STILL be blocked (HIGH_BLOCK, min 21 days)
  const day13 = checkFertilizerIncompatibility('UREA', '2026-03-14', existingLogs);
  assert.equal(day13.hasConflict, true);
  assert.equal(day13.riskLevel, 'HIGH_BLOCK');
  assert.equal(day13.conflictingLogs[0].daysApart, 13);

  const day20Urea = checkFertilizerIncompatibility('UREA', '2026-03-21', existingLogs);
  assert.equal(day20Urea.hasConflict, true);
  assert.equal(day20Urea.riskLevel, 'HIGH_BLOCK');
  assert.equal(day20Urea.requiredMinGapDays, 21);

  const day20Za = checkFertilizerIncompatibility('ZA', '2026-03-21', existingLogs);
  assert.equal(day20Za.hasConflict, true);
  assert.equal(day20Za.riskLevel, 'HIGH_BLOCK');

  const day21Safe = checkFertilizerIncompatibility('UREA', '2026-03-22', existingLogs);
  assert.equal(day21Safe.hasConflict, false);

  // Dolomit vs RP / SP36: 14-day window (MEDIUM_WARN)
  const rpDay13 = checkFertilizerIncompatibility('RP', '2026-03-14', existingLogs);
  assert.equal(rpDay13.hasConflict, true);
  assert.equal(rpDay13.riskLevel, 'MEDIUM_WARN');
  assert.equal(rpDay13.requiredMinGapDays, 14);

  const rpDay14Safe = checkFertilizerIncompatibility('RP', '2026-03-15', existingLogs);
  assert.equal(rpDay14Safe.hasConflict, false);

  const sp36Day10 = checkFertilizerIncompatibility('SP36', '2026-03-11', existingLogs);
  assert.equal(sp36Day10.hasConflict, true);
  assert.ok(sp36Day10.summary.includes('fiksasi fosfat'));

  const rp27Day10 = checkFertilizerIncompatibility('RP_27', '2026-03-11', existingLogs);
  assert.equal(rp27Day10.hasConflict, true);
  assert.equal(rp27Day10.riskLevel, 'MEDIUM_WARN');
  assert.equal(rp27Day10.requiredMinGapDays, 14);

  const rp26Day10 = checkFertilizerIncompatibility('RP_26', '2026-03-11', existingLogs);
  assert.equal(rp26Day10.hasConflict, true);
  assert.equal(rp26Day10.riskLevel, 'MEDIUM_WARN');

  const kieseriteSameDay = checkFertilizerIncompatibility('KIESERITE_25', '2026-03-01', existingLogs);
  assert.equal(kieseriteSameDay.hasConflict, false);

  const mopSameDay = checkFertilizerIncompatibility('MOP', '2026-03-01', existingLogs);
  assert.equal(mopSameDay.hasConflict, false);

  // Borat & Urea same day allowed on disk (0 days), but NO_PHYSICAL_MIX warning active
  const boratSameDay = checkFertilizerIncompatibility('BORAT', '2026-03-01', [
    {
      ...existingLogs[0],
      id: 'f2',
      fertilizer_type: 'UREA',
    },
  ]);
  assert.equal(boratSameDay.hasConflict, false);
  assert.equal(boratSameDay.riskLevel, 'NO_PHYSICAL_MIX');
  assert.ok((boratSameDay.noPhysicalMixNotices ?? []).some((n) => n.includes('DILARANG dicampur kering')));

  // Expanded multi-pair rules: Dolomit <-> NPK (21d HIGH_BLOCK), Dolomit <-> Borat (14d MEDIUM_WARN),
  // Kieserite <-> MOP (14d MEDIUM_WARN), Urea <-> SP36 (7d MEDIUM_WARN), Urea <-> MOP (7d MEDIUM_WARN)
  const npkAfterDolomit = checkFertilizerIncompatibility('NPK_13_6_27_4', '2026-03-10', existingLogs);
  assert.equal(npkAfterDolomit.hasConflict, true);
  assert.equal(npkAfterDolomit.riskLevel, 'HIGH_BLOCK');
  assert.equal(npkAfterDolomit.requiredMinGapDays, 21);

  const boratAfterDolomit = checkFertilizerIncompatibility('BORAT', '2026-03-10', existingLogs);
  assert.equal(boratAfterDolomit.hasConflict, true);
  assert.equal(boratAfterDolomit.riskLevel, 'MEDIUM_WARN');
  assert.equal(boratAfterDolomit.requiredMinGapDays, 14);

  const kiesLog: FertilizationLog[] = [
    {
      ...existingLogs[0],
      id: 'f-kies',
      fertilizer_type: 'KIESERITE_25',
    },
  ];
  const mopAfterKies = checkFertilizerIncompatibility('MOP', '2026-03-08', kiesLog);
  assert.equal(mopAfterKies.hasConflict, true);
  assert.equal(mopAfterKies.riskLevel, 'MEDIUM_WARN');
  assert.equal(mopAfterKies.requiredMinGapDays, 14);

  const ureaLog: FertilizationLog[] = [
    {
      ...existingLogs[0],
      id: 'f-urea',
      fertilizer_type: 'UREA',
    },
  ];
  const sp36AfterUrea = checkFertilizerIncompatibility('SP36', '2026-03-04', ureaLog);
  assert.equal(sp36AfterUrea.hasConflict, true);
  assert.equal(sp36AfterUrea.riskLevel, 'MEDIUM_WARN');
  assert.equal(sp36AfterUrea.requiredMinGapDays, 7);

  const mopAfterUrea = checkFertilizerIncompatibility('MOP', '2026-03-05', ureaLog);
  assert.equal(mopAfterUrea.hasConflict, true);
  assert.equal(mopAfterUrea.riskLevel, 'MEDIUM_WARN');
  assert.equal(mopAfterUrea.requiredMinGapDays, 7);

  const mopAfterUreaDay7Safe = checkFertilizerIncompatibility('MOP', '2026-03-08', ureaLog);
  assert.equal(mopAfterUreaDay7Safe.hasConflict, false);
});

test('calculateAnnualFertilizationProgress computes target vs realized per core fertilizer including NPK equivalents and semester share', () => {
  const block: BlockProfile = {
    id: 'b-prog',
    farmer_name: 'Petani Uji',
    village_name: 'Desa Maju',
    farmer_group_code: 'KT-01',
    treatment_cohort: 'PERLAKUAN_PMH_UTAMA',
    block_name: 'Blok A',
    area_ha: 2,
    planting_year: 2015, // TM Prima -> S2 certified: Urea 675 kg, RP 405 kg, MOP 742.5 kg, Dolomit 405 kg, Borat 27 kg
    total_palms: 270,
    soil_type: 'pmk',
    topography: 'flat',
    seed_status: 'certified',
    center_lat: null,
    center_lng: null,
    created_at: '2026-01-01',
  };

  const logs: FertilizationLog[] = [
    {
      id: 'f-u1',
      block_id: 'b-prog',
      date: '2026-02-15',
      fertilizer_type: 'UREA',
      total_kg: 337.5,
      sacks_used: 7,
      fertilizer_cost_idr: 2000000,
      labor_cost_idr: 150000,
      split_phase: 'Semester 1 (Jan–Jun)',
      risk_override_confirmed: false,
    },
    {
      id: 'f-npk1',
      block_id: 'b-prog',
      date: '2026-04-10',
      fertilizer_type: 'NPK_13_6_27_4',
      total_kg: 500, // adds N, P, K, Mg, B equivalents
      sacks_used: 10,
      fertilizer_cost_idr: 4200000,
      labor_cost_idr: 200000,
      split_phase: 'Semester 1 (Jan–Jun)',
      risk_override_confirmed: false,
    },
    {
      id: 'f-other',
      block_id: 'b-prog',
      date: '2026-05-01',
      fertilizer_type: 'PUPUK_LAIN',
      total_kg: 50,
      sacks_used: 1,
      fertilizer_cost_idr: 250000,
      labor_cost_idr: 0,
      split_phase: 'Semester 1 (Jan–Jun)',
      risk_override_confirmed: false,
    },
  ];

  const progress = calculateAnnualFertilizationProgress(block, logs, {
    currentYear: 2026,
    currentMonth: 4, // Semester 1 (toDateSharePct = 50)
  });

  assert.equal(progress.year, 2026);
  assert.equal(progress.splitsPerYear, 2);
  assert.equal(progress.toDateSharePct, 50);
  assert.equal(progress.applicationsCountYear, 3);
  assert.equal(progress.unmappedOtherKg, 50);
  assert.equal(progress.items.length, 5);
  assert.ok(progress.overallPct > 0 && progress.overallPct <= 100);

  const ureaItem = progress.items.find((i) => i.type === 'UREA')!;
  assert.equal(ureaItem.targetKgYear, 675);
  assert.equal(ureaItem.targetKgToDate, 337.5);
  assert.ok(ureaItem.realizedKg > 337.5);
  assert.equal(ureaItem.remainingToDateKg, 0);
});

test('Kiosk fertilizer converter handles single substitution and limiting-nutrient NPK without overdose', () => {
  const ureaToZa = convertSingleFertilizer('UREA_TO_ZA', 100);
  assert.equal(ureaToZa.pureNutrientKg, 46);
  assert.equal(ureaToZa.targetKg, 219.05);
  assert.equal(ureaToZa.targetSacks, 5);

  const npkRes = convertToCompoundNpk(
    { ureaKg: 675, rpKg: 405, mopKg: 742.5, dolomitKg: 405 },
    'NPK_13_6_27_4'
  );
  // Ensure NO nutrient supplied by NPK exceeds required nutrient
  assert.ok(npkRes.suppliedByNpkKg.N <= npkRes.requiredNutrientsKg.N + 0.05);
  assert.ok(npkRes.suppliedByNpkKg.P2O5 <= npkRes.requiredNutrientsKg.P2O5 + 0.05);
  assert.ok(npkRes.suppliedByNpkKg.K2O <= npkRes.requiredNutrientsKg.K2O + 0.05);
  assert.ok(npkRes.suppliedByNpkKg.MgO <= npkRes.requiredNutrientsKg.MgO + 0.05);
  assert.equal(npkRes.limitingNutrient, 'K₂O');
  assert.ok(npkRes.suppliedByNpkKg.B2O3 > 0);
  assert.equal(npkRes.evaluation.suitability, 'optimal');

  // Flexible single substitutions: TSP (46%), RP 27%, RP 26%, SP-36 (36%)
  const rpToTsp = convertSingleFertilizerByOption('RP_28', 'TSP_46', 100);
  assert.equal(rpToTsp.isCompatibleGroup, true);
  assert.equal(rpToTsp.pureNutrientKg, 28);
  assert.equal(rpToTsp.targetKg, 60.87);
  assert.equal(rpToTsp.targetSacks, 2);

  const rpToRp27 = convertSingleFertilizerByOption('RP_28', 'RP_27', 100);
  assert.equal(rpToRp27.targetKg, 103.7);
  assert.equal(rpToRp27.targetSacks, 3);

  const rpToRp26 = convertSingleFertilizerByOption('RP_28', 'RP_26', 100);
  assert.equal(rpToRp26.targetKg, 107.69);
  assert.equal(rpToRp26.targetSacks, 3);

  const sp36ToRp27 = convertSingleFertilizerByOption('SP36_36', 'RP_27', 150);
  assert.equal(sp36ToRp27.pureNutrientKg, 54);
  assert.equal(sp36ToRp27.targetKg, 200);
  assert.equal(sp36ToRp27.targetSacks, 4);

  // Mismatched nutrient group protection (N cannot substitute P2O5)
  const invalidSwap = convertSingleFertilizerByOption('UREA_46', 'TSP_46', 100);
  assert.equal(invalidSwap.isCompatibleGroup, false);
  assert.equal(invalidSwap.targetKg, 0);

  // NPK 16-16-16 (MgO: 0 -> no NaN/Infinity; 0% MgO and 0 B2O3 coverage)
  const npk16 = convertToCompoundNpk(
    { ureaKg: 675, rpKg: 405, mopKg: 742.5, dolomitKg: 405 },
    'NPK_16_16_16',
    { isTbm: false }
  );
  assert.ok(Number.isFinite(npk16.npkKg));
  assert.ok(npk16.npkKg > 0);
  assert.equal(npk16.coveragePct.MgO, 0);
  assert.equal(npk16.suppliedByNpkKg.B2O3, 0);
  assert.equal(npk16.evaluation.suitability, 'partial_substitution');

  // NPK 15-15-6-4 evaluation: mismatch_warning on TM, optimal on TBM
  const npk15OnTm = convertToCompoundNpk(
    { ureaKg: 675, rpKg: 405, mopKg: 742.5, dolomitKg: 405 },
    'NPK_15_15_6_4',
    { isTbm: false }
  );
  assert.equal(npk15OnTm.evaluation.suitability, 'mismatch_warning');

  const npk15OnTbm = convertToCompoundNpk(
    { ureaKg: 200, rpKg: 200, mopKg: 100, dolomitKg: 150 },
    'NPK_15_15_6_4',
    { isTbm: true }
  );
  assert.equal(npk15OnTbm.evaluation.suitability, 'optimal');
});

test('Dokter Sawit v1.9 evidence score & 3-tier safety gate boundaries', () => {
  // Zone (20) + Symptom (25) = 45 -> LOCKED_SAFE_MODE
  const score45 = calculateEvidenceScore({
    block_id: 'b1',
    zone: 'lower_old_fronds',
    symptom: 'k_deficiency_orange_spots',
    spread_pattern: null,
    has_gps_photo: false,
    has_fertilizer_history_12m: false,
    differential_checks_verified: [],
  });
  assert.equal(score45.totalScore, 45);
  assert.equal(getSafetyGateTier(score45.totalScore), 'LOCKED_SAFE_MODE');

  // + Spread (15) = 60 -> PROVISIONAL_HYPOTHESIS
  const score60 = calculateEvidenceScore({
    block_id: 'b1',
    zone: 'lower_old_fronds',
    symptom: 'k_deficiency_orange_spots',
    spread_pattern: 'clustered',
    has_gps_photo: false,
    has_fertilizer_history_12m: false,
    differential_checks_verified: [],
  });
  assert.equal(score60.totalScore, 60);
  assert.equal(getSafetyGateTier(score60.totalScore), 'PROVISIONAL_HYPOTHESIS');

  // Threshold checks
  assert.equal(getSafetyGateTier(49), 'LOCKED_SAFE_MODE');
  assert.equal(getSafetyGateTier(50), 'PROVISIONAL_HYPOTHESIS');
  assert.equal(getSafetyGateTier(74), 'PROVISIONAL_HYPOTHESIS');
  assert.equal(getSafetyGateTier(75), 'VERIFIED_FIELD_SCREENING');

  // Full score = 100
  const score100 = calculateEvidenceScore({
    block_id: 'b1',
    zone: 'lower_old_fronds',
    symptom: 'k_deficiency_orange_spots',
    spread_pattern: 'clustered',
    has_gps_photo: true,
    has_fertilizer_history_12m: true,
    differential_checks_verified: ['k_translucent', 'k_old_fronds_first'],
  });
  assert.equal(score100.totalScore, 100);
  assert.equal(addMonthsToIsoDate('2026-03-15', 3), '2026-06-15');
  assert.equal(addMonthsToIsoDate('2026-11-30', 3), '2027-02-28');
  assert.equal(addMonthsToIsoDate('2024-01-31', 1), '2024-02-29');
});

test('Harvest preview, HPP calculation, researcher filter, and CSV export', () => {
  const prevHarvests: HarvestLog[] = [
    {
      id: 'h1',
      block_id: 'b1',
      date: '2026-03-01',
      bunches_count: 100,
      total_weight_kg: 1800,
      price_per_kg_idr: 2700,
      bjr: 18,
      rotation_days: null,
      gross_revenue_idr: 4860000,
    },
  ];
  const preview = calculateHarvestPreview(120, 2400, 2850, '2026-03-15', prevHarvests);
  assert.equal(preview.bjr, 20);
  assert.equal(preview.rotationDays, 14);
  assert.equal(preview.grossRevenueIdr, 6840000);

  const block: BlockProfile = {
    id: 'b1',
    farmer_name: 'Pak Budi',
    village_name: 'Desa Sukamaju',
    farmer_group_code: 'KT-MAKMUR-01',
    treatment_cohort: 'PERLAKUAN_PMH_UTAMA',
    block_name: 'Blok A',
    area_ha: 2,
    planting_year: 2015,
    total_palms: 270,
    soil_type: 'pmk',
    topography: 'flat',
    seed_status: 'certified',
    center_lat: -0.5,
    center_lng: 101.4,
    created_at: '2026-01-01',
  };

  const metrics = calculateBlockMetrics(
    block,
    prevHarvests,
    [],
    [
      {
        id: 'c1',
        block_id: 'b1',
        date: '2026-03-01',
        type: 'income',
        category: 'harvest',
        description: 'Panen TBS',
        amount_idr: 4860000,
      },
      {
        id: 'c2',
        block_id: 'b1',
        date: '2026-03-01',
        type: 'expense',
        category: 'fertilizer',
        description: 'Pupuk',
        amount_idr: 1800000,
      },
    ],
    []
  );

  assert.equal(metrics.hppPerKgTbsIdr, 1000); // 1,800,000 / 1,800 kg
  assert.equal(metrics.weightedAvgBjr, 18);

  const agg = aggregateResearchMetrics(
    [block],
    prevHarvests,
    [],
    [],
    [],
    {
      village_name: 'Desa Sukamaju',
      farmer_group_code: 'KT-MAKMUR-01',
      treatment_cohort: 'PERLAKUAN_PMH_UTAMA',
    }
  );
  assert.equal(agg.totalFarmers, 1);
  const csv = generateResearchCsv(agg.rows);
  assert.ok(csv.includes('Pak Budi'));
  assert.ok(csv.includes('KT-MAKMUR-01'));
});

test('v1.9 Hara screening enforces Simple/Expert thresholds, 2-level confirmation, and red flag gating', () => {
  assert.equal(DEF_CARD_DATA.length, 7);
  assert.equal(Object.keys(HARA_DIAGNOSIS_DATA).length, 10);

  // Simple mode: threshold = 5, expert checks excluded -> treatment stays locked without expert confirm item
  const simpleMatch = evaluateHaraScreening('B', [0, 1], 'simple');
  assert.equal(simpleMatch.score, 5);
  assert.equal(simpleMatch.threshold, 5);
  assert.equal(simpleMatch.tier, 'mid');
  assert.equal(simpleMatch.treatmentUnlocked, false);
  assert.equal(simpleMatch.status, 'Pola kompatibel untuk skrining');

  // Red flag holds correction even when positive score >= threshold
  const withRedFlag = evaluateHaraScreening('B', [0, 1, 2, 4, 5], 'expert');
  assert.equal(withRedFlag.score, 11); // 2+3+2+4
  assert.equal(withRedFlag.redScore, 5); // idx 4 is red flag w=5
  assert.equal(withRedFlag.tier, 'mid');
  assert.equal(withRedFlag.treatmentUnlocked, false);
  assert.equal(withRedFlag.status, 'Pola kompatibel + faktor pembeda/koeksis');

  // Red flag with low positive score
  const redOnly = evaluateHaraScreening('B', [4], 'simple');
  assert.equal(redOnly.redScore, 5);
  assert.equal(redOnly.tier, 'low');
  assert.equal(redOnly.status, 'Faktor pembeda/koeksis terdeteksi');

  // Full verified confirmation in Expert mode unlocks high tier without red flags
  const verifiedB = evaluateHaraScreening('B', [0, 1, 2, 5], 'expert');
  assert.equal(verifiedB.score, 11);
  assert.equal(verifiedB.confirmationChecked, true);
  assert.equal(verifiedB.tier, 'high');
  assert.equal(verifiedB.treatmentUnlocked, true);
  assert.equal(verifiedB.gateTier, 'VERIFIED_FIELD_SCREENING');
  assert.equal(verifiedB.status, 'Didukung bukti lapang + konfirmasi');

  // Expert-only elements marked simpleHidden
  assert.equal(HARA_DIAGNOSIS_DATA.Cu.simpleHidden, true);
  assert.equal(HARA_DIAGNOSIS_DATA.Zn.simpleHidden, true);
  assert.equal(HARA_DIAGNOSIS_DATA.Fe.simpleHidden, true);
  assert.equal(HARA_DIAGNOSIS_DATA.S.simpleHidden, true);
});

test('v1.9 OPT screening covers all 15 OPTs and enforces requiredAny + threshold chemical gate', () => {
  assert.equal(HAMA_VISUAL_DATA.length, 15);
  const optIds = Object.keys(OPT_DIAGNOSIS_DATA) as OptConditionId[];
  assert.equal(optIds.length, 15);

  // Ganoderma: minSimple = 7, requiredAny = [0, 1]
  // Only checking index 2 (w=2) -> score 2 < 5 -> Belum cukup bukti
  const ganoLow = evaluateOptScreening('ganoderma', [2], 'simple');
  assert.equal(ganoLow.tier, 'low');
  assert.equal(ganoLow.chemicalUnlocked, false);

  // Checking index 0 (w=5) -> score 5 >= max(3, 7-2)=5 -> Terduga, still locked
  const ganoMid = evaluateOptScreening('ganoderma', [0], 'simple');
  assert.equal(ganoMid.tier, 'mid');
  assert.equal(ganoMid.status, 'Terduga');
  assert.equal(ganoMid.chemicalUnlocked, false);

  // Checking index 0 (w=5) + index 2 (w=2) = 7 >= 7 + requiredAny -> Terbukti kuat
  const ganoHigh = evaluateOptScreening('ganoderma', [0, 2], 'simple');
  assert.equal(ganoHigh.score, 7);
  assert.equal(ganoHigh.tier, 'high');
  assert.equal(ganoHigh.status, 'Terbukti kuat');
  assert.equal(ganoHigh.chemicalUnlocked, true);

  // Check all 15 OPTs with all checks selected reach 'high' and map 1-to-1 to their PHT card,
  // and each PHT card provides ordered Konservatif -> Moderat -> Tinggi brands & doses
  for (const id of optIds) {
    const allIdx = OPT_DIAGNOSIS_DATA[id].checks.map((_, i) => i);
    const res = evaluateOptScreening(id, allIdx, 'expert');
    assert.equal(res.tier, 'high', `Expected ${id} to reach high when all checks active`);
    assert.equal(res.chemicalUnlocked, true);
    const card = getOptTreatmentCard(id);
    assert.equal(card.optId, id, `Expected PHT treatment card optId to match ${id}`);

    assert.equal(card.contactBrands.length, 3, `Expected 3 contact brand tiers for ${id}`);
    assert.equal(card.systemicBrands.length, 3, `Expected 3 systemic brand tiers for ${id}`);
    assert.deepEqual(
      card.contactBrands.map((b) => b.tier),
      ['konservatif', 'moderat', 'tinggi'],
      `Expected contactBrands tier order for ${id}`
    );
    assert.deepEqual(
      card.systemicBrands.map((b) => b.tier),
      ['konservatif', 'moderat', 'tinggi'],
      `Expected systemicBrands tier order for ${id}`
    );
    for (const item of [...card.contactBrands, ...card.systemicBrands]) {
      assert.ok(item.brandName.trim().length > 0, `Missing brandName on ${id}`);
      assert.ok(item.activeIngredient.trim().length > 0, `Missing activeIngredient on ${id}`);
      assert.ok(item.moaCode.trim().length > 0, `Missing moaCode on ${id}`);
      assert.ok(item.dose.trim().length > 0, `Missing dose on ${id}`);
      assert.ok(item.applicationMethod.trim().length > 0, `Missing applicationMethod on ${id}`);
    }
  }

  // Report mapping & display resolution
  const haraMeta = mapHaraToReportBase('CuZn' as HaraNutrientId);
  assert.equal(haraMeta.zone, 'spear_young_fronds');
  const optMeta = mapOptToReportBase('tirathaba');
  assert.equal(optMeta.severity, 'moderate');
  assert.equal(
    resolveDiagnosticDisplay({
      id: 'd-test',
      block_id: 'b1',
      date: '2026-12-04',
      zone: optMeta.zone,
      symptom: optMeta.symptom,
      spread_pattern: 'clustered',
      has_gps_photo: true,
      has_fertilizer_history_12m: true,
      differential_checks_verified: ['0'],
      evidence_score: 85,
      gate_tier: 'VERIFIED_FIELD_SCREENING',
      recheck_date: '2027-03-04',
      condition_title: optMeta.title,
      severity_level: optMeta.severity,
    }).title,
    'Tirathaba spp. / ulat penggerek tandan'
  );
});

test('farmMetrics safely ignores malformed dates and negative numeric inputs', () => {
  const block: BlockProfile = {
    id: 'b-safe',
    farmer_name: 'Petani Uji',
    village_name: 'Desa Uji',
    farmer_group_code: 'KT-01',
    treatment_cohort: 'PERLAKUAN_PMH_UTAMA',
    block_name: 'Blok Uji',
    area_ha: 2,
    planting_year: 2016,
    total_palms: 270,
    soil_type: 'pmk',
    topography: 'flat',
    seed_status: 'certified',
    center_lat: null,
    center_lng: null,
    created_at: '2026-01-01',
  };

  const chart = buildMonthlyChartData(
    'b-safe',
    [
      {
        id: 'h-valid',
        block_id: 'b-safe',
        date: '2026-04-10',
        bunches_count: 50,
        total_weight_kg: 1000,
        price_per_kg_idr: 2500,
        bjr: 20,
        rotation_days: null,
        gross_revenue_idr: 2500000,
      },
      {
        id: 'h-bad',
        block_id: 'b-safe',
        date: 'invalid-date',
        bunches_count: 10,
        total_weight_kg: 200,
        price_per_kg_idr: 2500,
        bjr: 20,
        rotation_days: null,
        gross_revenue_idr: 500000,
      },
    ],
    [
      {
        id: 'c-bad-month',
        block_id: 'b-safe',
        date: '2026-99-01',
        type: 'expense',
        category: 'maintenance',
        description: 'Invalid month',
        amount_idr: 100000,
      },
    ]
  );

  assert.equal(chart.length, 1);
  assert.equal(chart[0].monthKey, '2026-04');
  assert.equal(chart[0].monthLabel, "Apr '26");

  const metrics = calculateBlockMetrics(
    block,
    [
      {
        id: 'h-1',
        block_id: 'b-safe',
        date: 'bad-date-1',
        bunches_count: 20,
        total_weight_kg: 400,
        price_per_kg_idr: 2500,
        bjr: 20,
        rotation_days: null,
        gross_revenue_idr: 1000000,
      },
      {
        id: 'h-2',
        block_id: 'b-safe',
        date: 'bad-date-2',
        bunches_count: 25,
        total_weight_kg: 500,
        price_per_kg_idr: 2500,
        bjr: 20,
        rotation_days: null,
        gross_revenue_idr: 1250000,
      },
    ],
    [],
    [],
    []
  );

  assert.equal(Number.isFinite(metrics.annualizedProductivityTonHaYr), true);
  assert.equal(metrics.annualizedProductivityTonHaYr, 0);

  const metricsWithBadSacks = calculateBlockMetrics(
    block,
    [],
    [
      {
        id: 'f-neg',
        block_id: 'b-safe',
        date: '2026-03-01',
        fertilizer_type: 'UREA',
        total_kg: 100,
        sacks_used: -5,
        fertilizer_cost_idr: 100000,
        labor_cost_idr: 0,
        split_phase: 'S1',
        risk_override_confirmed: false,
      },
      {
        id: 'f-nan',
        block_id: 'b-safe',
        date: '2026-03-02',
        fertilizer_type: 'UREA',
        total_kg: 100,
        sacks_used: Number.NaN,
        fertilizer_cost_idr: 100000,
        labor_cost_idr: 0,
        split_phase: 'S1',
        risk_override_confirmed: false,
      },
      {
        id: 'f-ok',
        block_id: 'b-safe',
        date: '2026-03-03',
        fertilizer_type: 'UREA',
        total_kg: 100,
        sacks_used: 3,
        fertilizer_cost_idr: 100000,
        labor_cost_idr: 0,
        split_phase: 'S1',
        risk_override_confirmed: false,
      },
    ],
    [],
    []
  );
  assert.equal(metricsWithBadSacks.realizedSacksYear, 3);

  const aggSortedCrit = aggregateResearchMetrics(
    [block],
    [],
    [],
    [],
    [
      {
        id: 'd-old',
        block_id: 'b-safe',
        date: '2026-01-10',
        zone: 'trunk_base_roots',
        symptom: 'ganoderma_bsr',
        spread_pattern: 'clustered',
        has_gps_photo: true,
        has_fertilizer_history_12m: true,
        differential_checks_verified: ['0'],
        evidence_score: 90,
        gate_tier: 'VERIFIED_FIELD_SCREENING',
        recheck_date: '2026-04-10',
        condition_title: 'Ganoderma Old',
        severity_level: 'critical',
      },
      {
        id: 'd-new',
        block_id: 'b-safe',
        date: '2026-06-15',
        zone: 'spear_young_fronds',
        symptom: 'oryctes_v_cut',
        spread_pattern: 'clustered',
        has_gps_photo: true,
        has_fertilizer_history_12m: true,
        differential_checks_verified: ['0'],
        evidence_score: 95,
        gate_tier: 'VERIFIED_FIELD_SCREENING',
        recheck_date: '2026-09-15',
        condition_title: 'Oryctes Newest',
        severity_level: 'critical',
      },
    ],
    {
      village_name: 'ALL',
      farmer_group_code: 'ALL',
      treatment_cohort: 'ALL',
    }
  );
  assert.equal(aggSortedCrit.rows[0].latestCriticalOpt, 'Oryctes Newest');
  assert.equal(aggSortedCrit.criticalOptReports[0].report.id, 'd-new');
});

test('escapeCsvCell and generateResearchCsv neutralize spreadsheet formula injection without corrupting numbers', () => {
  assert.equal(
    escapeCsvCell('=HYPERLINK("https://evil.example","Click")'),
    `"'=HYPERLINK(""https://evil.example"",""Click"")"`
  );
  assert.equal(escapeCsvCell('+1+1'), "'+1+1");
  assert.equal(escapeCsvCell('-2*3'), "'-2*3");
  assert.equal(escapeCsvCell('@SUM(1,1)'), '"\'@SUM(1,1)"');
  assert.equal(escapeCsvCell('  =CMD()'), "'  =CMD()");
  assert.equal(escapeCsvCell('\t=1+1'), "'\t=1+1");
  assert.equal(escapeCsvCell('\r+cmd'), '"\'\r+cmd"');
  // Numbers (including negative numbers) stay numeric and clean strings with inner hyphens stay unprefixed
  assert.equal(escapeCsvCell(-150000), '-150000');
  assert.equal(escapeCsvCell('KT-MAKMUR-01'), 'KT-MAKMUR-01');

  const maliciousBlock: BlockProfile = {
    id: 'b-csv-sec',
    farmer_name: '=HYPERLINK("https://evil.example","Petani")',
    village_name: '+SUM(1,2)',
    farmer_group_code: 'KT-SAFE-01',
    treatment_cohort: 'PERLAKUAN_PMH_UTAMA',
    block_name: '  @SUM(A1:A2)',
    area_ha: 2,
    planting_year: 2016,
    total_palms: 270,
    soil_type: 'pmk',
    topography: 'flat',
    seed_status: 'certified',
    center_lat: null,
    center_lng: null,
    created_at: '2026-01-01',
  };

  const agg = aggregateResearchMetrics([maliciousBlock], [], [], [], [], {
    village_name: 'ALL',
    farmer_group_code: 'ALL',
    treatment_cohort: 'ALL',
  });
  const csv = generateResearchCsv(agg.rows);
  const dataLine = csv.split('\n')[1];
  assert.ok(dataLine.includes(`"'=HYPERLINK(""https://evil.example"",""Petani"")"`));
  assert.ok(dataLine.includes(`"'+SUM(1,2)"`));
  assert.ok(dataLine.includes(",'  @SUM(A1:A2),"));
});

test('isOfflineOrNetworkFirestoreError distinguishes offline failures from permission denials', () => {
  assert.equal(isOfflineOrNetworkFirestoreError({ code: 'unavailable' }), true);
  assert.equal(
    isOfflineOrNetworkFirestoreError(new Error('Failed to get document because the client is offline.')),
    true
  );
  assert.equal(
    isOfflineOrNetworkFirestoreError(
      new Error(
        JSON.stringify({
          error: 'Failed to get document because the client is offline.',
          operationType: 'list',
          path: 'blocks',
        })
      )
    ),
    true
  );
  assert.equal(
    isOfflineOrNetworkFirestoreError({ code: 'permission-denied', message: 'Missing or insufficient permissions.' }),
    false
  );
  assert.equal(
    isOfflineOrNetworkFirestoreError(
      new Error(
        JSON.stringify({
          error: 'Missing or insufficient permissions.',
          operationType: 'write',
          path: 'blocks/b1',
        })
      )
    ),
    false
  );
  assert.equal(isOfflineOrNetworkFirestoreError(null), false);
});

test('PUPUK_LAIN with custom_nutrients counts toward annual fertilization progress while empty stays unmapped', () => {
  const block = {
    id: 'blk-custom-nut',
    area_ha: 2,
    planting_year: 2015,
    total_palms: 272,
    soil_type: 'pmk' as const,
    topography: 'flat' as const,
    seed_status: 'certified' as const,
  };

  const progress = calculateAnnualFertilizationProgress(
    block,
    [
      {
        id: 'f-mapped',
        block_id: 'blk-custom-nut',
        date: '2026-03-01',
        fertilizer_type: 'PUPUK_LAIN',
        total_kg: 100,
        sacks_used: 2,
        fertilizer_cost_idr: 500000,
        labor_cost_idr: 50000,
        split_phase: 'Semester 1',
        risk_override_confirmed: false,
        custom_nutrients: { n_pct: 12, p_pct: 12, k_pct: 17, mg_pct: 2 },
        notes: 'NPK 12-12-17-2',
      },
      {
        id: 'f-unmapped',
        block_id: 'blk-custom-nut',
        date: '2026-03-10',
        fertilizer_type: 'PUPUK_LAIN',
        total_kg: 50,
        sacks_used: 1,
        fertilizer_cost_idr: 150000,
        labor_cost_idr: 0,
        split_phase: 'Semester 1',
        risk_override_confirmed: false,
        notes: 'Pupuk Hayati Cair',
      },
    ],
    { currentYear: 2026, currentMonth: 6 }
  );

  assert.equal(progress.mappedCustomOtherKg, 100);
  assert.equal(progress.mappedCustomOtherSacks, 2);
  assert.equal(progress.unmappedOtherKg, 50);
  assert.equal(progress.unmappedOtherSacks, 1);

  const ureaItem = progress.items.find((i) => i.type === 'UREA')!;
  const mopItem = progress.items.find((i) => i.type === 'MOP')!;
  assert.ok(ureaItem.realizedKg > 25, '100 kg of 12% N must convert to ~26.1 kg Urea equivalent');
  assert.ok(mopItem.realizedKg > 27, '100 kg of 17% K2O must convert to ~28.3 kg MOP equivalent');
});

test('calculateSmartPmhPlan dynamically adjusts doses for surplus harvest nutrient removal with +25% cap', () => {
  const block = {
    id: 'blk-nr',
    area_ha: 1,
    planting_year: 2015,
    total_palms: 136,
    soil_type: 'pmk' as const,
    topography: 'flat' as const,
    seed_status: 'certified' as const,
  };

  const basePlan = calculateSmartPmhPlan(block, { currentYear: 2026 });
  assert.equal(basePlan.nutrientRemoval, undefined);

  // Single harvest -> provisional estimate only, base doses unchanged
  const singleHarvestPlan = calculateSmartPmhPlan(block, {
    currentYear: 2026,
    harvests: [
      {
        id: 'h-1',
        block_id: 'blk-nr',
        date: '2026-01-15',
        bunches_count: 100,
        total_weight_kg: 2000,
        price_per_kg_idr: 2500,
        bjr: 20,
        rotation_days: null,
        gross_revenue_idr: 5000000,
      },
    ],
  });
  assert.equal(singleHarvestPlan.nutrientRemoval?.isProvisionalEstimate, true);
  assert.equal(singleHarvestPlan.nutrientRemoval?.adjustmentApplied, false);
  assert.equal(
    singleHarvestPlan.doses.find((d) => d.type === 'MOP')?.kgPerPalmPerYear,
    basePlan.doses.find((d) => d.type === 'MOP')?.kgPerPalmPerYear
  );

  // Multiple harvests spanning >= 28 days producing ~36 t/ha/yr (> 26 t/ha/yr target)
  const highYieldPlan = calculateSmartPmhPlan(block, {
    currentYear: 2026,
    harvests: [
      {
        id: 'h-a',
        block_id: 'blk-nr',
        date: '2026-01-01',
        bunches_count: 150,
        total_weight_kg: 3000,
        price_per_kg_idr: 2500,
        bjr: 20,
        rotation_days: null,
        gross_revenue_idr: 7500000,
      },
      {
        id: 'h-b',
        block_id: 'blk-nr',
        date: '2026-02-01',
        bunches_count: 150,
        total_weight_kg: 3000,
        price_per_kg_idr: 2500,
        bjr: 20,
        rotation_days: 31,
        gross_revenue_idr: 7500000,
      },
    ],
  });
  assert.equal(highYieldPlan.nutrientRemoval?.adjustmentApplied, true);
  assert.ok(highYieldPlan.nutrientRemoval!.adjustmentFactorApplied <= 1.25);
  assert.ok(
    highYieldPlan.doses.find((d) => d.type === 'MOP')!.kgPerPalmPerYear >
      basePlan.doses.find((d) => d.type === 'MOP')!.kgPerPalmPerYear,
    'MOP dose should increase to replace surplus K2O exported by TBS'
  );
  assert.ok(
    highYieldPlan.doses.find((d) => d.type === 'MOP')!.kgPerPalmPerYear <=
      basePlan.doses.find((d) => d.type === 'MOP')!.kgPerPalmPerYear * 1.25 + 0.01,
    'Adjustment must respect +25% cap'
  );
});

test('checkFertilizerIncompatibility computes earliestSafeDate for 1-tap safe date shifting', () => {
  const warn = checkFertilizerIncompatibility('UREA', '2026-03-10', [
    {
      id: 'f-dol',
      block_id: 'blk-1',
      date: '2026-03-01',
      fertilizer_type: 'DOLOMIT',
      total_kg: 100,
      sacks_used: 2,
      fertilizer_cost_idr: 180000,
      labor_cost_idr: 0,
      split_phase: 'S1',
      risk_override_confirmed: false,
    },
  ]);
  assert.equal(warn.hasConflict, true);
  assert.equal(warn.riskLevel, 'HIGH_BLOCK');
  assert.equal(warn.earliestSafeDate, '2026-03-22');
});

test('deriveBlockStageDefaults & getAgeGroup compute exact TBM age in months when planting_month is provided', () => {
  // Future planting month within same year -> LUBANG_TANAM / TBM_0
  const futureSameYear = deriveBlockStageDefaults(2026, 2026, 10, 4);
  assert.equal(futureSameYear.isFuturePlanting, true);
  assert.equal(futureSameYear.simpleStage, 'LUBANG_TANAM');
  assert.equal(futureSameYear.expertPhase, 'TBM_0');
  assert.equal(futureSameYear.ageMonths, -6);

  // 11 months -> TBM_1
  const m11 = deriveBlockStageDefaults(2025, 2026, 5, 4);
  assert.equal(m11.ageMonths, 11);
  assert.equal(m11.simpleStage, 'TBM_1');
  assert.equal(m11.expertPhase, 'TBM_1');
  assert.equal(m11.ageLabel, 'TBM 1 (11 bln)');

  // 18 months -> TBM_2
  const m18 = deriveBlockStageDefaults(2024, 2026, 10, 4);
  assert.equal(m18.ageMonths, 18);
  assert.equal(m18.simpleStage, 'TBM_2');
  assert.equal(m18.expertPhase, 'TBM_2');
  assert.equal(m18.ageLabel, 'TBM 2 (18 bln)');

  // 30 months -> TBM_3
  const m30 = deriveBlockStageDefaults(2023, 2026, 10, 4);
  assert.equal(m30.ageMonths, 30);
  assert.equal(m30.simpleStage, 'TBM_3');
  assert.equal(m30.expertPhase, 'TBM_3');
  assert.equal(m30.ageLabel, 'TBM 3 (30 bln)');

  // Backwards-compatible when planting_month is omitted or null
  const legacy = deriveBlockStageDefaults(2024, 2026, null, 4);
  assert.equal(legacy.ageMonths, null);
  assert.equal(legacy.simpleStage, 'TBM_2');
  assert.equal(legacy.ageLabel, 'TBM 2 (2 thn)');
});
