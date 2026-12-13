import test from 'node:test';
import assert from 'node:assert/strict';
import { EXPERT_EVIDENCE_ITEMS, NON_CERTIFIED_SEED_FACTOR } from '../data/fertilizerKnowledge';
import { calculateSmartPmhPlan, deriveBlockStageDefaults } from './agronomyEngine';
import {
  calculateExpertPrecisionPlan,
  calculateSimplePpksPlan,
} from './dualModeFertilizerEngine';
import { evaluateEvidenceGate, validateEvidenceRecord } from './evidenceGate';
import { calculateBlockMetrics } from './farmMetrics';
import type { BlockProfile } from '../types/agronomy';

test('validateEvidenceRecord enforces docRef, valid ISO date, issuer, and verifier', () => {
  assert.equal(validateEvidenceRecord(undefined).complete, false);
  const partial = validateEvidenceRecord({
    docRef: 'AB',
    testDate: '2026-02-30',
    issuer: 'A',
    verifier: '',
  });
  assert.equal(partial.complete, false);
  assert.equal(partial.missingFields.length, 4);

  const valid = validateEvidenceRecord({
    docRef: 'LAB-SSU-2026-009',
    testDate: '2026-03-14',
    issuer: 'Lab PPKS Medan',
    verifier: 'Ir. Budi Santoso',
  });
  assert.equal(valid.complete, true);
  assert.equal(valid.missingFields.length, 0);
});

test('evaluateEvidenceGate separates data availability from verified document proof', () => {
  const result = evaluateEvidenceGate({
    items: EXPERT_EVIDENCE_ITEMS,
    dataAvailableIds: ['soil_ssu_0_60', 'leaf_lsu_17', 'seed_cert_doc', 'slope_spatial_gis'],
    verificationRecords: {
      soil_ssu_0_60: {
        docRef: 'SSU-001',
        testDate: '2026-01-20',
        issuer: 'PPKS',
        verifier: 'Dr. Sari',
      },
      leaf_lsu_17: {
        docRef: 'LSU-001',
        testDate: '2026-02-15',
        issuer: 'PPKS',
        verifier: '', // incomplete -> must NOT count as verified
      },
    },
  });

  assert.equal(result.dataAvailableScore, 85);
  assert.equal(result.verifiedScore, 25);
  assert.deepEqual(result.verifiedIds, ['soil_ssu_0_60']);
  assert.equal(result.itemStatuses.soil_ssu_0_60, 'verified');
  assert.equal(result.itemStatuses.leaf_lsu_17, 'data_only');
  assert.equal(result.itemStatuses.fert_history_12m, 'missing');
});

test('NON_CERTIFIED_SEED_FACTOR is unified across Smart PMH and Dual Mode engines', () => {
  const block: BlockProfile = {
    id: 'b-seed-parity',
    farmer_name: 'Pak Uji',
    village_name: 'Kamang',
    farmer_group_code: 'KT-01',
    treatment_cohort: 'PERLAKUAN_PMH_UTAMA',
    block_name: 'Blok Uji',
    area_ha: 2,
    planting_year: 2016,
    total_palms: 272,
    soil_type: 'pmk',
    topography: 'flat',
    seed_status: 'non_certified',
    center_lat: -0.5,
    center_lng: 101.4,
    created_at: '2026-01-01',
  };

  const smart = calculateSmartPmhPlan(block, { currentYear: 2026 });
  const expert = calculateExpertPrecisionPlan({
    phase: 'TM_DEWASA',
    landClass: 'S2',
    slopeKind: 'datar_lt8',
    seedStatus: 'non_certified',
    jangkosActive: false,
    lsuProActive: false,
    lsuNStatus: 'normal',
    lsuKStatus: 'normal',
    phosphateSource: 'RP',
    scheme: 'tunggal',
    areaHa: 2,
    sph: 136,
    evidenceChecklistIds: [],
  });

  assert.equal(smart.calibrationFactor, NON_CERTIFIED_SEED_FACTOR);
  assert.equal(expert.multipliers.fBibit, NON_CERTIFIED_SEED_FACTOR);
});

test('calculateBlockMetrics uses unified Dual Mode recommendation sacks (PPKS 2025 & Mode Pakar)', () => {
  const block: BlockProfile = {
    id: 'b-unify',
    farmer_name: 'Pak Tani',
    village_name: 'Kamang',
    farmer_group_code: 'KT-02',
    treatment_cohort: 'DEMPLOT_PENDAMPINGAN',
    block_name: 'Blok A',
    area_ha: 2,
    planting_year: 2016,
    total_palms: 272,
    soil_type: 'pmk',
    topography: 'flat',
    seed_status: 'certified',
    center_lat: -0.5,
    center_lng: 101.4,
    lab_correction: {
      lsuNPercent: 2.2,
      ssuPh: 4.9,
    },
    created_at: '2026-01-01',
  };

  const stage = deriveBlockStageDefaults(block.planting_year, 2026);
  const expectedSimple = calculateSimplePpksPlan({
    stage: stage.simpleStage,
    soilKind: 'mineral',
    topography: 'datar',
    scheme: 'tunggal',
    areaHa: block.area_ha,
    sph: 136,
    totalPalms: block.total_palms,
  });

  const simpleMetrics = calculateBlockMetrics(block, [], [], [], [], {
    currentYear: 2026,
    applyLabCorrection: false,
  });
  assert.equal(simpleMetrics.recommendationEngine, 'ppks_2025_simple');
  assert.equal(simpleMetrics.recommendedSacksYear, expectedSimple.grandTotalSacks50kg);

  const expectedExpert = calculateExpertPrecisionPlan({
    phase: stage.expertPhase,
    landClass: 'S2',
    slopeKind: 'datar_lt8',
    seedStatus: 'certified',
    jangkosActive: false,
    lsuProActive: true,
    lsuNStatus: 'defisit',
    lsuKStatus: 'normal',
    phosphateSource: 'RP',
    scheme: 'tunggal',
    areaHa: block.area_ha,
    sph: 136,
    totalPalms: block.total_palms,
    evidenceChecklistIds: [],
    evidenceDataAvailableIds: ['soil_ssu_0_60', 'leaf_lsu_17', 'seed_cert_doc', 'slope_spatial_gis'],
    evidenceVerifications: {},
  });

  const expertMetrics = calculateBlockMetrics(block, [], [], [], [], {
    currentYear: 2026,
    applyLabCorrection: true,
  });
  assert.equal(expertMetrics.recommendationEngine, 'expert_precision');
  assert.equal(expertMetrics.recommendedSacksYear, expectedExpert.grandTotalSacks50kg);
});
