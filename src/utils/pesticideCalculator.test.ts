import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HAMA_TREATMENT_DATA,
  type OptConditionId,
} from '../data/dokterSawitKnowledge';
import type { DiagnosticReport } from '../types/agronomy';
import {
  addDaysToIsoDate,
  diffIsoDays,
  evaluateBlockFollowUps,
} from './diagnosticEngine';
import {
  calculateTankMix,
  checkChemicalRotationConflict,
  extractCanonicalMoaCodes,
  getPesticideCalcOptions,
} from './pesticideCalculator';

test('getPesticideCalcOptions resolves every OPT and splits distinct multi-brand formulations', () => {
  assert.equal(HAMA_TREATMENT_DATA.length, 15);
  let totalVariants = 0;

  HAMA_TREATMENT_DATA.forEach((opt) => {
    const opts = getPesticideCalcOptions(opt.optId);
    assert.ok(opts.length >= 6, `${opt.optId} must expose at least 6 options`);
    totalVariants += opts.length;

    opts.forEach((o) => {
      const tankMix = calculateTankMix({
        option: o,
        basis: 'tanks',
        tankCount: 2,
        palmCount: 10,
        litersPerPalm: o.defaultLitersPerPalm || 1.5,
        doseLevel: 'mid',
      });
      assert.ok(tankMix.totalAmount > 0, `${o.id} tankMix totalAmount > 0`);
      assert.ok(tankMix.spoonsText.length > 5, `${o.id} spoonsText populated`);

      const palmMix = calculateTankMix({
        option: o,
        basis: 'palms',
        tankCount: 2,
        palmCount: 10,
        litersPerPalm: o.defaultLitersPerPalm || 1.5,
        doseLevel: 'max',
      });
      assert.ok(palmMix.totalAmount > 0, `${o.id} palmMix totalAmount > 0`);
    });
  });

  // 90 base cards expand cleanly when multi-rate / multi-formulation brands are separated
  assert.ok(totalVariants > 90);
});

test('calculateTankMix converts 16 L tanks into ml/g, sdm, sdt, and bottle caps accurately', () => {
  const pestalotiopsisOpts = getPesticideCalcOptions('pestalotiopsis');
  const score = pestalotiopsisOpts.find((o) => o.brandName === 'Score 250 EC');
  assert.ok(score);

  // Score 250 EC: 0.5 - 1 ml/L; max = 1 ml/L; 3 tangki (48 L) => 48 ml => 3.2 sdm (~3,25 sdm)
  const mix = calculateTankMix({
    option: score,
    basis: 'tanks',
    tankCount: 3,
    palmCount: 15,
    doseLevel: 'max',
  });
  assert.equal(mix.totalLiters, 48);
  assert.equal(mix.totalAmount, 48);
  assert.equal(mix.amountUnit, 'ml');
  assert.equal(mix.sdmCount, 3.2);
  assert.equal(mix.sdtCount, 9.6);
  assert.equal(mix.bottleCapSmallCount, 4.8);
  assert.ok(mix.spoonsText.includes('sdm'));
  assert.ok(mix.spoonsText.includes('tutup botol'));

  // Powder (Dithane M-45 80 WP): 2 - 3 g/L; min = 2 g/L; 1 tangki (16 L) => 32 g => 3.2 sdm peres
  const dithane = pestalotiopsisOpts.find((o) => o.brandName === 'Dithane M-45 80 WP');
  assert.ok(dithane);
  const powderMix = calculateTankMix({
    option: dithane,
    basis: 'tanks',
    tankCount: 1,
    palmCount: 10,
    doseLevel: 'min',
  });
  assert.equal(powderMix.totalAmount, 32);
  assert.equal(powderMix.amountUnit, 'g');
  assert.equal(powderMix.sdmCount, 3.2);
  assert.equal(powderMix.bottleCapSmallCount, null);
});

test('calculateTankMix handles special non-spray OPTs: tikus bait blocks/mix and oryctes granules', () => {
  const tikusOpts = getPesticideCalcOptions('tikus');
  const klerat = tikusOpts.find((o) => o.brandName.includes('Klerat'));
  assert.ok(klerat);
  const kleratRes = calculateTankMix({
    option: klerat,
    basis: 'palms',
    tankCount: 1,
    palmCount: 25,
    doseLevel: 'min',
  });
  assert.equal(kleratRes.amountUnit, 'blok');
  assert.equal(kleratRes.totalAmount, 25);

  const racuminTp = tikusOpts.find((o) => o.brandName.includes('Racumin 0.75 TP'));
  assert.ok(racuminTp);
  const tpRes = calculateTankMix({
    option: racuminTp,
    basis: 'palms',
    tankCount: 1,
    palmCount: 20,
    doseLevel: 'min', // 20 g bait/palm => 400 g total => 20 g TP + 380 g rice + 4 ml oil
  });
  assert.equal(tpRes.totalAmount, 20);
  assert.equal(tpRes.baitCarrierRiceGrams, 380);
  assert.equal(tpRes.baitOilMl, 4);

  const oryctesOpts = getPesticideCalcOptions('oryctes');
  const marshalG = oryctesOpts.find((o) => o.brandName.includes('Marshal 5 G'));
  assert.ok(marshalG);
  const granRes = calculateTankMix({
    option: marshalG,
    basis: 'palms',
    tankCount: 1,
    palmCount: 10,
    doseLevel: 'max', // 15 g/palm => 150 g
  });
  assert.equal(granRes.totalAmount, 150);
  assert.equal(granRes.sdmCount, 12.5);
});

test('extractCanonicalMoaCodes parses single, combo, FRAC, IRAC, and anticoagulant groups', () => {
  assert.deepEqual(extractCanonicalMoaCodes('FRAC 11 + 3'), ['FRAC 11', 'FRAC 3']);
  assert.deepEqual(extractCanonicalMoaCodes('FRAC M03 / M05'), ['FRAC M03', 'FRAC M05']);
  assert.deepEqual(extractCanonicalMoaCodes('IRAC 1B + 3A'), ['IRAC 1B', 'IRAC 3A']);
  assert.deepEqual(extractCanonicalMoaCodes('IRAC 28 / 22A'), ['IRAC 28', 'IRAC 22A']);
  assert.deepEqual(extractCanonicalMoaCodes('Antikoagulan Gen. II'), ['ANTIKOAGULAN GEN II']);
});

test('checkChemicalRotationConflict detects same-MoA consecutive brand changes and suggests safe alternatives', () => {
  const pestOpts = getPesticideCalcOptions('pestalotiopsis');
  const scoreOpt = pestOpts.find((o) => o.brandName === 'Score 250 EC');
  const anvilOpt = pestOpts.find((o) => o.brandName === 'Anvil 50 SC'); // both FRAC 3
  const dithaneOpt = pestOpts.find((o) => o.brandName === 'Dithane M-45 80 WP'); // FRAC M03 (safe)
  assert.ok(scoreOpt && anvilOpt && dithaneOpt);

  const prevDiagnostics: DiagnosticReport[] = [
    {
      id: 'diag-prev-1',
      block_id: 'blk-1',
      date: '2026-12-01',
      zone: 'lower_old_fronds',
      symptom: 'oryctes_v_cut',
      spread_pattern: 'clustered',
      has_gps_photo: true,
      has_fertilizer_history_12m: true,
      differential_checks_verified: ['opt_pestalotiopsis_0'],
      evidence_score: 100,
      gate_tier: 'VERIFIED_FIELD_SCREENING',
      recheck_date: '2026-12-11',
      source_module: 'hama',
      condition_code: 'pestalotiopsis',
      condition_title: 'Bercak Daun Pestalotiopsis',
      applied_chemical_brand: scoreOpt.brandName,
      applied_moa_code: scoreOpt.moaCode,
      follow_up_days: 10,
      follow_up_status: 'pending',
    },
  ];

  // Selecting Anvil (also FRAC 3) after Score must trigger rotation conflict!
  const conflict = checkChemicalRotationConflict({
    diagnostics: prevDiagnostics,
    blockId: 'blk-1',
    optId: 'pestalotiopsis',
    selectedOption: anvilOpt,
  });
  assert.equal(conflict.hasConflict, true);
  assert.deepEqual(conflict.overlappingCodes, ['FRAC 3']);
  assert.equal(conflict.previousReport?.brand, 'Score 250 EC');
  assert.ok(conflict.alternativeOptions.length > 0);
  conflict.alternativeOptions.forEach((alt) => {
    assert.equal(alt.canonicalMoaCodes.includes('FRAC 3'), false);
  });

  // Rotating to Dithane M-45 (FRAC M03) has zero conflict
  const safe = checkChemicalRotationConflict({
    diagnostics: prevDiagnostics,
    blockId: 'blk-1',
    optId: 'pestalotiopsis',
    selectedOption: dithaneOpt,
  });
  assert.equal(safe.hasConflict, false);
  assert.deepEqual(safe.overlappingCodes, []);
});

test('addDaysToIsoDate and evaluateBlockFollowUps rank overdue, due_today, upcoming, scheduled, and completed properly', () => {
  assert.equal(addDaysToIsoDate('2026-12-01', 7), '2026-12-08');
  assert.equal(addDaysToIsoDate('2026-12-25', 14), '2027-01-08');
  assert.equal(diffIsoDays('2026-12-08', '2026-12-05'), -3);
  assert.equal(diffIsoDays('2026-12-08', '2026-12-08'), 0);
  assert.equal(diffIsoDays('2026-12-08', '2026-12-15'), 7);

  const mkReport = (id: string, recheck: string, status: 'pending' | 'completed' = 'pending'): DiagnosticReport => ({
    id,
    block_id: 'blk-1',
    date: '2026-12-01',
    zone: 'spear_young_fronds',
    symptom: 'oryctes_v_cut',
    spread_pattern: 'clustered',
    has_gps_photo: false,
    has_fertilizer_history_12m: true,
    differential_checks_verified: [],
    evidence_score: 100,
    gate_tier: 'VERIFIED_FIELD_SCREENING',
    recheck_date: recheck,
    source_module: 'hama',
    condition_code: 'oryctes' satisfies OptConditionId,
    condition_title: 'Kumbang Tanduk',
    follow_up_status: status,
  });

  const sorted = evaluateBlockFollowUps(
    [
      mkReport('done', '2026-12-04', 'completed'),
      mkReport('later', '2026-12-20'),
      mkReport('today', '2026-12-08'),
      mkReport('soon', '2026-12-10'),
      mkReport('late', '2026-12-05'),
    ],
    'blk-1',
    '2026-12-08'
  );

  assert.deepEqual(
    sorted.map((s) => `${s.report.id}:${s.urgency}`),
    ['late:overdue', 'today:due_today', 'soon:upcoming_soon', 'later:scheduled', 'done:completed']
  );
});
