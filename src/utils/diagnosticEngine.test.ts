import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  DEF_CARD_DATA,
  HAMA_TREATMENT_DATA,
  HAMA_VISUAL_DATA,
  HARA_SPECIFIC_ROWS,
  OPT_DIAGNOSIS_DATA,
  type HaraNutrientId,
  type OptConditionId,
} from '../data/dokterSawitKnowledge';
import type { BlockProfile, DiagnosticReport, WeatherState } from '../types/agronomy';
import { DefisiensiHaraModule } from '../components/dokter/DefisiensiHaraModule';
import { HamaPenyakitModule } from '../components/dokter/HamaPenyakitModule';
import { ValidasiLapanganModule } from '../components/dokter/ValidasiLapanganModule';
import { HaraDiagnosisModal } from '../components/dokter/HaraDiagnosisModal';
import { HamaDiagnosisModal } from '../components/dokter/HamaDiagnosisModal';
import { DokterSawitView } from '../components/DokterSawitView';
import { BerandaView } from '../components/BerandaView';
import {
  buildDiagnosticLogNotes,
  evaluateHaraScreening,
  evaluateOptScreening,
  getOptTreatmentCard,
  mapOptToReportBase,
  resolveEffectiveHaraNutrient,
  resolveHaraCardProtocol,
  resolveHaraTableRowTarget,
  resolveOptIdForHamaCard,
  sanitizeHaraCheckedMapForMode,
  sanitizeOptCheckedMapForMode,
} from './diagnosticEngine';

const SAMPLE_BLOCK: BlockProfile = {
  id: 'blk-test-1',
  farmer_name: 'Petani Uji',
  village_name: 'Desa Sukamaju',
  farmer_group_code: 'KT-01',
  treatment_cohort: 'PERLAKUAN_PMH_UTAMA',
  block_name: 'Blok A1',
  area_ha: 2,
  planting_year: 2018,
  total_palms: 272,
  soil_type: 'mineral_fertile',
  topography: 'flat',
  seed_status: 'certified',
  center_lat: -0.865,
  center_lng: 101.3786,
  created_at: '2026-01-01',
};

test('all 7 Hara visual cards resolve to valid Hara protocols and Mode Pakar differentials', () => {
  assert.equal(DEF_CARD_DATA.length, 7);
  const expectedDefaults: HaraNutrientId[] = ['N', 'P', 'K', 'Mg', 'B', 'CuZn', 'CuZn'];
  DEF_CARD_DATA.forEach((_, idx) => {
    const cfg = resolveHaraCardProtocol(idx);
    assert.equal(cfg.defaultNutrientId, expectedDefaults[idx]);
    const evalSimple = evaluateHaraScreening(cfg.defaultNutrientId, [], 'simple');
    assert.ok(evalSimple.item.name.length > 0);
  });

  const peatCard = resolveHaraCardProtocol(5);
  assert.deepEqual(peatCard.expertNutrientIds, ['CuZn', 'Cu', 'Zn']);

  const diffCard = resolveHaraCardProtocol(6);
  assert.deepEqual(diffCard.expertNutrientIds, ['CuZn', 'Cu', 'Zn', 'Fe', 'S']);
});

test('all 10 rows in HARA_SPECIFIC_ROWS resolve to valid card and nutrient targets', () => {
  assert.equal(HARA_SPECIFIC_ROWS.length, 10);
  HARA_SPECIFIC_ROWS.forEach((row) => {
    const target = resolveHaraTableRowTarget(row[0]);
    const cfg = resolveHaraCardProtocol(target.cardIndex);
    assert.ok(cfg.expertNutrientIds.includes(target.nutrientId));
  });
});

test('all 15 Hama visual cards map 1-to-1 to OPT diagnosis and treatment protocols', () => {
  assert.equal(HAMA_VISUAL_DATA.length, 15);
  const seen = new Set<OptConditionId>();
  HAMA_VISUAL_DATA.forEach((_, idx) => {
    const optId = resolveOptIdForHamaCard(idx);
    assert.ok(!seen.has(optId), `Duplicate optId ${optId} at index ${idx}`);
    seen.add(optId);
    assert.ok(OPT_DIAGNOSIS_DATA[optId], `Missing OPT_DIAGNOSIS_DATA for ${optId}`);
    const treatment = getOptTreatmentCard(optId);
    assert.equal(treatment.optId, optId);
  });
  assert.equal(seen.size, HAMA_TREATMENT_DATA.length);
  assert.equal(resolveOptIdForHamaCard(13), 'layu_fusarium');
  assert.equal(resolveOptIdForHamaCard(14), 'penyakit_tajuk');
});

test('resolveEffectiveHaraNutrient downgrades Mode Pakar sub-nutrients to default in Simple mode', () => {
  const diffCfg = resolveHaraCardProtocol(6);
  assert.equal(resolveEffectiveHaraNutrient('Fe', diffCfg, 'expert'), 'Fe');
  assert.equal(resolveEffectiveHaraNutrient('Fe', diffCfg, 'simple'), 'CuZn');
  assert.equal(resolveEffectiveHaraNutrient('Cu', diffCfg, 'simple'), 'CuZn');
});

test('sanitizeHaraCheckedMapForMode strips expert-only check indices when switching to Simple mode', () => {
  const raw: Partial<Record<HaraNutrientId, number[]>> = {
    N: [0, 1, 5], // index 5 is expert analytic confirmation
    Fe: [0, 1], // Fe is simpleHidden
  };
  const simple = sanitizeHaraCheckedMapForMode(raw, 'simple');
  assert.deepEqual(simple.N, [0, 1]);
  assert.equal(simple.Fe, undefined);

  const expert = sanitizeHaraCheckedMapForMode(raw, 'expert');
  assert.deepEqual(expert, raw);
});

test('sanitizeOptCheckedMapForMode strips expert-only OPT indices when switching to Simple mode', () => {
  const raw: Partial<Record<OptConditionId, number[]>> = {
    pestalotiopsis: [0, 1, 3], // index 3 is expert: true
  };
  const simple = sanitizeOptCheckedMapForMode(raw, 'simple');
  assert.deepEqual(simple.pestalotiopsis, [0, 1]);
});

test('Hara screening unlocks treatment only when threshold and confirmation are met without red flags', () => {
  const unlocked = evaluateHaraScreening('N', [0, 1, 2, 5], 'expert');
  assert.equal(unlocked.treatmentUnlocked, true);
  assert.equal(unlocked.gateTier, 'VERIFIED_FIELD_SCREENING');

  const redFlagged = evaluateHaraScreening('N', [0, 1, 2, 4, 5], 'expert');
  assert.equal(redFlagged.treatmentUnlocked, false);
  assert.ok(redFlagged.redScore > 0);
});

test('OPT screening unlocks chemical gate only when score >= threshold and required sign checked', () => {
  const locked = evaluateOptScreening('oryctes', [1, 2], 'simple');
  assert.equal(locked.chemicalUnlocked, false);

  const unlocked = evaluateOptScreening('oryctes', [0, 1], 'simple');
  assert.equal(unlocked.chemicalUnlocked, true);
  assert.equal(unlocked.gateTier, 'VERIFIED_FIELD_SCREENING');
});

test('buildDiagnosticLogNotes appends photo documentation metadata safely within 1000 chars', () => {
  const note = buildDiagnosticLogNotes('6 pokok di baris 4', 'Tindakan aman', 'daun_kuning.jpg');
  assert.equal(note, '6 pokok di baris 4 [Foto dokumentasi: daun_kuning.jpg]');

  const fallback = buildDiagnosticLogNotes('', 'Tindakan aman default');
  assert.equal(fallback, 'Tindakan aman default');
});

test('DefisiensiHaraModule renders 7 Diagnosis buttons cleanly without inline diagnosis/treatment clutter', () => {
  const html = renderToStaticMarkup(
    React.createElement(DefisiensiHaraModule, {
      block: SAMPLE_BLOCK,
      mode: 'simple',
      hasFertHistory12m: true,
      onChangeMode: () => {},
      onCrossCheckOpt: () => {},
      onSaveDiagnosticReport: () => {},
    })
  );

  DEF_CARD_DATA.forEach((card) => {
    assert.ok(
      html.includes(`aria-label="Diagnosis ${card.title}"`),
      `Missing Diagnosis button for ${card.title}`
    );
  });

  // Inline stacked sections must no longer appear on the main page when no modal is open
  assert.equal(html.includes('Penanganan Setelah Dugaan Hara Tervalidasi'), false);
  assert.equal(html.includes('Simpan Arah Tindak Lanjut ke Field Log Blok'), false);
  // Reference & table sections: table stays, Hara references moved to Validasi Lapangan
  assert.ok(html.includes('Tabel Ciri Spesifik Defisiensi Hara Kelapa Sawit'));
  assert.equal(html.includes('Referensi Audit Defisiensi Hara'), false);
});

test('ValidasiLapanganModule consolidates Dasar Pembaruan Konten Ilmiah and Referensi Audit Defisiensi Hara', () => {
  const html = renderToStaticMarkup(React.createElement(ValidasiLapanganModule));
  assert.ok(html.includes('Dasar Pembaruan Konten Ilmiah'));
  assert.ok(html.includes('Referensi Audit Defisiensi Hara'));
  assert.ok(html.includes('CIRAD Publications'));
});

test('HamaPenyakitModule renders 15 Diagnosis buttons cleanly without inline diagnosis/treatment clutter', () => {
  const html = renderToStaticMarkup(
    React.createElement(HamaPenyakitModule, {
      block: SAMPLE_BLOCK,
      mode: 'simple',
      hasFertHistory12m: true,
      onChangeMode: () => {},
      onSaveDiagnosticReport: () => {},
    })
  );

  assert.ok(html.includes('(15 OPT)'));
  HAMA_VISUAL_DATA.forEach((card) => {
    assert.ok(
      html.includes(`aria-label="Diagnosis ${card.title}"`),
      `Missing Diagnosis button for ${card.title}`
    );
  });

  assert.equal(html.includes('Penanganan Terpadu (PHT) Setelah Diagnosis Terbukti Benar'), false);
  assert.equal(html.includes('Simpan Temuan OPT ke Field Log Blok'), false);
  assert.ok(html.includes('Tabel Pembeda Gejala: Hara vs Hama atau Penyakit'));
  assert.ok(html.includes('Pesan Penting untuk Petani'));
});

test('HaraDiagnosisModal renders synchronized diagnosis, upload, notes, and handling in expert mode', () => {
  const html = renderToStaticMarkup(
    React.createElement(HaraDiagnosisModal, {
      isOpen: true,
      card: DEF_CARD_DATA[6],
      cardIndex: 6,
      block: SAMPLE_BLOCK,
      mode: 'expert',
      activeNutrientId: 'Fe',
      checkedIndices: [0, 1, 2, 5],
      hasGpsPhoto: true,
      photoCoords: '-0.86500, 101.37860',
      uploadedPhotoUrl: null,
      uploadedPhotoName: '',
      notes: 'Sampel pucuk pH tinggi',
      savedMsg: '',
      onSelectNutrient: () => {},
      onChangeMode: () => {},
      onToggleCheck: () => {},
      onAttachPhotoGps: () => {},
      onSelectPhotoFile: () => {},
      onChangeNotes: () => {},
      onSaveToFieldLog: () => {},
      onCrossCheckOpt: () => {},
      onClose: () => {},
    })
  );

  assert.ok(html.includes('1. Diagnosis Bertahap Sebelum Tindakan Hara'));
  assert.ok(html.includes('2. Penanganan Setelah Dugaan Hara Tervalidasi'));
  assert.ok(html.includes('Upload Foto Dokumentasi'));
  assert.ok(html.includes('Protokol Leaf Sampling untuk Konfirmasi (Frond #17)'));
  assert.ok(html.includes('Besi (Fe)'));
});

test('HamaDiagnosisModal renders synchronized PHT diagnosis, chemical gate, upload, and treatment brands', () => {
  const html = renderToStaticMarkup(
    React.createElement(HamaDiagnosisModal, {
      isOpen: true,
      card: HAMA_VISUAL_DATA[2],
      optId: 'oryctes',
      block: SAMPLE_BLOCK,
      mode: 'expert',
      checkedIndices: [0, 1],
      hasGpsPhoto: true,
      photoCoords: '-0.86500, 101.37860',
      uploadedPhotoUrl: null,
      uploadedPhotoName: '',
      notes: 'Lubang gerekan baru',
      savedMsg: '',
      onChangeMode: () => {},
      onToggleCheck: () => {},
      onAttachPhotoGps: () => {},
      onSelectPhotoFile: () => {},
      onChangeNotes: () => {},
      onSaveToFieldLog: () => {},
      onClose: () => {},
    })
  );

  assert.ok(html.includes('1. Diagnosis Bertahap Sebelum Tindakan (Gembok Kimiawi PHT)'));
  assert.ok(html.includes('2. Penanganan Terpadu (PHT) Setelah Diagnosis Terbukti Benar'));
  assert.ok(html.includes('Upload Foto Dokumentasi'));
  assert.ok(html.includes('1. Kontak / Protektan / Ingesti'));
  assert.ok(html.includes('2. Sistemik / Penetran'));
  assert.ok(html.includes('Terbukti Kuat · Opsi Kimiawi Terbuka'));
});

test('layu_fusarium and penyakit_tajuk screening, report mapping, and PHT modal render accurately', () => {
  // Layu Fusarium: minSimple = 7, requiredAny = [0, 1]
  const fusLow = evaluateOptScreening('layu_fusarium', [2], 'simple');
  assert.equal(fusLow.chemicalUnlocked, false);
  const fusHigh = evaluateOptScreening('layu_fusarium', [0, 2], 'simple');
  assert.equal(fusHigh.tier, 'high');
  assert.equal(fusHigh.chemicalUnlocked, true);
  const fusMeta = mapOptToReportBase('layu_fusarium');
  assert.equal(fusMeta.severity, 'critical');
  assert.equal(fusMeta.zone, 'trunk_base_roots');

  // Penyakit Tajuk: minSimple = 6, requiredAny = [0]
  const crownLow = evaluateOptScreening('penyakit_tajuk', [1, 2], 'simple');
  assert.equal(crownLow.chemicalUnlocked, false);
  const crownHigh = evaluateOptScreening('penyakit_tajuk', [0, 1], 'simple');
  assert.equal(crownHigh.tier, 'high');
  assert.equal(crownHigh.chemicalUnlocked, true);
  const crownMeta = mapOptToReportBase('penyakit_tajuk');
  assert.equal(crownMeta.severity, 'moderate');
  assert.equal(crownMeta.zone, 'spear_young_fronds');

  const fusHtml = renderToStaticMarkup(
    React.createElement(HamaDiagnosisModal, {
      isOpen: true,
      card: HAMA_VISUAL_DATA[13],
      optId: 'layu_fusarium',
      block: SAMPLE_BLOCK,
      mode: 'expert',
      checkedIndices: [0, 1, 3],
      hasGpsPhoto: true,
      photoCoords: '-0.86500, 101.37860',
      uploadedPhotoUrl: null,
      uploadedPhotoName: '',
      notes: 'Diskolorasi xilem rachis terbelah',
      savedMsg: '',
      onChangeMode: () => {},
      onToggleCheck: () => {},
      onAttachPhotoGps: () => {},
      onSelectPhotoFile: () => {},
      onChangeNotes: () => {},
      onSaveToFieldLog: () => {},
      onClose: () => {},
    })
  );
  assert.ok(fusHtml.includes('Layu Fusarium'));
  assert.ok(fusHtml.includes('OPT Karantina Golongan A1'));
  assert.ok(fusHtml.includes('tidak dapat menyembuhkan'));

  const crownHtml = renderToStaticMarkup(
    React.createElement(HamaDiagnosisModal, {
      isOpen: true,
      card: HAMA_VISUAL_DATA[14],
      optId: 'penyakit_tajuk',
      block: SAMPLE_BLOCK,
      mode: 'expert',
      checkedIndices: [0, 1, 3],
      hasGpsPhoto: true,
      photoCoords: '-0.86500, 101.37860',
      uploadedPhotoUrl: null,
      uploadedPhotoName: '',
      notes: 'TBM 2 tahun bengkok tengah rachis',
      savedMsg: '',
      onChangeMode: () => {},
      onToggleCheck: () => {},
      onAttachPhotoGps: () => {},
      onSelectPhotoFile: () => {},
      onChangeNotes: () => {},
      onSaveToFieldLog: () => {},
      onClose: () => {},
    })
  );
  assert.ok(crownHtml.includes('Penyakit Tajuk (Crown Disease)'));
  assert.ok(crownHtml.includes('genetik'));
});

test('all 15 OPT chemical recommendations (90 entries) include practicalDose with clear field units', () => {
  assert.equal(HAMA_TREATMENT_DATA.length, 15);
  let totalEntries = 0;

  HAMA_TREATMENT_DATA.forEach((opt) => {
    assert.equal(opt.contactBrands.length, 3, `${opt.optId} should have 3 contactBrands`);
    assert.equal(opt.systemicBrands.length, 3, `${opt.optId} should have 3 systemicBrands`);

    [...opt.contactBrands, ...opt.systemicBrands].forEach((brand) => {
      totalEntries += 1;
      assert.ok(
        brand.practicalDose.trim().length > 10,
        `${opt.optId} (${brand.brandName}) is missing practicalDose`
      );
      assert.match(
        brand.practicalDose,
        /(sdm|sdt|tutup botol|blok umpan|siap pakai|gram)/i,
        `${opt.optId} (${brand.brandName}) practicalDose should state practical field measures`
      );
    });
  });

  assert.equal(totalEntries, 90);
});

test('HamaDiagnosisModal renders Acuan takaran praktis lapangan and Dosis praktis directly under Dosis aplikasi', () => {
  const html = renderToStaticMarkup(
    React.createElement(HamaDiagnosisModal, {
      isOpen: true,
      card: HAMA_VISUAL_DATA[0],
      optId: 'pestalotiopsis',
      block: SAMPLE_BLOCK,
      mode: 'simple',
      checkedIndices: [0, 1],
      hasGpsPhoto: false,
      photoCoords: '',
      uploadedPhotoUrl: null,
      uploadedPhotoName: '',
      notes: '',
      savedMsg: '',
      onChangeMode: () => {},
      onToggleCheck: () => {},
      onAttachPhotoGps: () => {},
      onSelectPhotoFile: () => {},
      onChangeNotes: () => {},
      onSaveToFieldLog: () => {},
      onClose: () => {},
    })
  );

  assert.ok(html.includes('Acuan takaran praktis lapangan:'));
  const doseMatches = html.match(/Dosis aplikasi:/g) ?? [];
  const practicalMatches = html.match(/Dosis praktis:/g) ?? [];
  assert.equal(doseMatches.length, 6);
  assert.equal(practicalMatches.length, 6);

  const firstDoseIdx = html.indexOf('Dosis aplikasi:');
  const firstPracticalIdx = html.indexOf('Dosis praktis:');
  const firstMethodIdx = html.indexOf('Cara pakai:');
  assert.ok(firstDoseIdx > -1 && firstPracticalIdx > firstDoseIdx && firstMethodIdx > firstPracticalIdx);
});

const SAMPLE_WEATHER: WeatherState = {
  rainfall_7d_mm: 54,
  dry_days_consecutive: 2,
  status: 'OPTIMAL',
};

test('HamaDiagnosisModal renders TankMixCalculatorPanel and IRAC/FRAC rotation warning when same MoA was previously applied', () => {
  const prevDiag: DiagnosticReport[] = [
    {
      id: 'diag-hist-1',
      block_id: SAMPLE_BLOCK.id,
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
      applied_chemical_brand: 'Kocide 77 WP / Nordox 56 WP',
      applied_moa_code: 'FRAC M01',
      follow_up_days: 10,
      follow_up_status: 'pending',
    },
  ];

  // Default selected product for pestalotiopsis is Kocide 77 WP / Nordox 56 WP (FRAC M01), matching prevDiag!
  const html = renderToStaticMarkup(
    React.createElement(HamaDiagnosisModal, {
      isOpen: true,
      card: HAMA_VISUAL_DATA[0],
      optId: 'pestalotiopsis',
      block: SAMPLE_BLOCK,
      mode: 'expert',
      diagnostics: prevDiag,
      checkedIndices: [0, 1],
      hasGpsPhoto: false,
      photoCoords: '',
      uploadedPhotoUrl: null,
      uploadedPhotoName: '',
      notes: '',
      savedMsg: '',
      onChangeMode: () => {},
      onToggleCheck: () => {},
      onAttachPhotoGps: () => {},
      onSelectPhotoFile: () => {},
      onChangeNotes: () => {},
      onSaveToFieldLog: () => {},
      onAddCashEntry: () => {},
      onClose: () => {},
    })
  );

  assert.ok(html.includes('data-testid="tank-mix-calculator"'));
  assert.ok(html.includes('Kalkulator Campuran Tangki Otomatis'));
  assert.ok(html.includes('Simpan Biaya Obat ke Panen/Kas'));
  assert.ok(html.includes('data-testid="rotation-conflict-warning"'));
  assert.ok(html.includes('Peringatan Rotasi Bahan Aktif'));
  assert.ok(html.includes('FRAC M01'));
  assert.ok(html.includes('Jadwal pengingat cek ulang blok (7–14 hari)'));
});

test('DokterSawitView and BerandaView render 7-14 day OPT follow-up reminders when pending diagnostic exists', () => {
  const pendingDiag: DiagnosticReport[] = [
    {
      id: 'diag-due-1',
      block_id: SAMPLE_BLOCK.id,
      date: '2026-11-25',
      zone: 'spear_young_fronds',
      symptom: 'oryctes_v_cut',
      spread_pattern: 'clustered',
      has_gps_photo: true,
      has_fertilizer_history_12m: true,
      differential_checks_verified: ['opt_oryctes_0'],
      evidence_score: 100,
      gate_tier: 'VERIFIED_FIELD_SCREENING',
      recheck_date: '2026-12-05',
      source_module: 'hama',
      condition_code: 'oryctes',
      condition_title: 'Kumbang Tanduk (Oryctes rhinoceros)',
      applied_chemical_brand: 'Marshal 5 G',
      applied_moa_code: 'IRAC 1A',
      applied_tank_summary: '150 g (±12,5 sdm peres) untuk 10 pokok',
      follow_up_days: 10,
      follow_up_status: 'pending',
    },
  ];

  const dokterHtml = renderToStaticMarkup(
    React.createElement(DokterSawitView, {
      block: SAMPLE_BLOCK,
      farmerMode: 'sederhana',
      fertilizations: [],
      diagnostics: pendingDiag,
      onChangeFarmerMode: () => {},
      onSaveDiagnosticReport: () => {},
      onAddCashEntry: () => {},
      onUpdateFollowUp: () => {},
    })
  );

  assert.ok(dokterHtml.includes('data-testid="dokter-followup-reminder"'));
  assert.ok(dokterHtml.includes('Pengingat Cek Ulang OPT (7–14 Hari)'));
  assert.ok(dokterHtml.includes('Marshal 5 G'));
  assert.ok(dokterHtml.includes('IRAC 1A'));
  assert.ok(dokterHtml.includes('Tandai Sudah Dicek'));

  const berandaHtml = renderToStaticMarkup(
    React.createElement(BerandaView, {
      block: SAMPLE_BLOCK,
      farmerMode: 'sederhana',
      weather: SAMPLE_WEATHER,
      harvests: [],
      fertilizations: [],
      cashbook: [],
      diagnostics: pendingDiag,
      onChangeWeather: () => {},
      onOpenQuickHarvest: () => {},
      onGoToTab: () => {},
    })
  );

  assert.ok(berandaHtml.includes('data-testid="beranda-opt-followup-banner"'));
  assert.ok(berandaHtml.includes('Pengingat Cek Ulang OPT'));
  assert.ok(berandaHtml.includes('Buka Dokter Sawit'));
});

test('BerandaView renders GPS automatic forecast, spray readiness, 7-day strip, and offline cache indicator', () => {
  const autoWeather: WeatherState = {
    status: 'OPTIMAL',
    rainfall_7d_mm: 46,
    dry_days_consecutive: 2,
    source: 'auto_gps',
    last_fetched_at: '2026-12-08T08:00:00.000Z',
    forecast_today_mm: 1.2,
    forecast_next_3d_mm: 6.5,
    forecast_next_7d_mm: 18.0,
    spray_window_status: 'AMAN_SEMPROT',
    coords_label: '0.4612, 100.8145',
    daily_forecast: [
      { date: '2026-12-08', rain_mm: 1.2, rain_prob_pct: 20 },
      { date: '2026-12-09', rain_mm: 3.1, rain_prob_pct: 45 },
      { date: '2026-12-10', rain_mm: 2.2, rain_prob_pct: 30 },
    ],
  };

  const autoHtml = renderToStaticMarkup(
    React.createElement(BerandaView, {
      block: SAMPLE_BLOCK,
      farmerMode: 'sederhana',
      weather: autoWeather,
      harvests: [],
      fertilizations: [],
      cashbook: [],
      diagnostics: [],
      onChangeWeather: () => {},
      onRefreshWeather: () => {},
      onOpenQuickHarvest: () => {},
      onGoToTab: () => {},
    })
  );

  assert.ok(autoHtml.includes('Otomatis GPS Blok'));
  assert.ok(autoHtml.includes('Aman Semprot &amp; Tabur'));
  assert.ok(autoHtml.includes('data-testid="weather-7d-forecast"'));
  assert.ok(autoHtml.includes('sm:grid-cols-7'));
  assert.ok(autoHtml.includes('Perbarui Cuaca GPS'));

  const offlineHtml = renderToStaticMarkup(
    React.createElement(BerandaView, {
      block: SAMPLE_BLOCK,
      farmerMode: 'sederhana',
      weather: { ...autoWeather, source: 'cached_offline', spray_window_status: 'TUNDA_SEMPROT' },
      harvests: [],
      fertilizations: [],
      cashbook: [],
      diagnostics: [],
      onChangeWeather: () => {},
      onOpenQuickHarvest: () => {},
      onGoToTab: () => {},
    })
  );

  assert.ok(offlineHtml.includes('Cache Offline Tersimpan'));
  assert.ok(offlineHtml.includes('Tunda Semprot'));
});

test('HamaDiagnosisModal and DokterSawitView render offline hotspot tagging and Baris x Pokok map', () => {
  const ganoIndex = HAMA_VISUAL_DATA.findIndex((c) =>
    c.title.toLowerCase().includes('ganoderma')
  );
  const modalHtml = renderToStaticMarkup(
    React.createElement(HamaDiagnosisModal, {
      isOpen: true,
      card: HAMA_VISUAL_DATA[ganoIndex],
      optId: 'ganoderma',
      block: SAMPLE_BLOCK,
      mode: 'simple',
      diagnostics: [],
      checkedIndices: [0],
      hasGpsPhoto: false,
      photoCoords: '',
      uploadedPhotoUrl: null,
      uploadedPhotoName: '',
      notes: '',
      savedMsg: '',
      onChangeMode: () => {},
      onToggleCheck: () => {},
      onAttachPhotoGps: () => {},
      onSelectPhotoFile: () => {},
      onChangeNotes: () => {},
      onSaveToFieldLog: () => {},
      onClose: () => {},
    })
  );

  assert.ok(modalHtml.includes('Penandaan Titik Pokok Terserang (Hotspot Offline)'));
  assert.ok(modalHtml.includes('Nomor Baris'));
  assert.ok(modalHtml.includes('Nomor Pokok'));
  assert.ok(modalHtml.includes('Kunci GPS Satelit HP (Tanpa Kuota)'));

  const hotspotDiags: DiagnosticReport[] = [
    {
      id: 'diag-hot-1',
      block_id: SAMPLE_BLOCK.id,
      date: '2026-11-10',
      zone: 'trunk_base_roots',
      symptom: 'ganoderma_bsr',
      spread_pattern: 'clustered',
      has_gps_photo: true,
      has_fertilizer_history_12m: true,
      differential_checks_verified: ['opt_ganoderma_0'],
      evidence_score: 95,
      gate_tier: 'VERIFIED_FIELD_SCREENING',
      recheck_date: '2026-11-24',
      source_module: 'hama',
      condition_code: 'ganoderma',
      condition_title: 'Penyakit Busuk Pangkal Batang (Ganoderma)',
      hotspot_row: 4,
      hotspot_palm: 7,
      hotspot_status: 'active',
    },
  ];

  const dokterHaraHtml = renderToStaticMarkup(
    React.createElement(DokterSawitView, {
      block: SAMPLE_BLOCK,
      farmerMode: 'sederhana',
      fertilizations: [],
      diagnostics: hotspotDiags,
      onChangeFarmerMode: () => {},
      onSaveDiagnosticReport: () => {},
      onUpdateHotspotStatus: () => {},
      initialSubTab: 'hara',
    })
  );
  assert.equal(dokterHaraHtml.includes('data-testid="hotspot-opt-map-section"'), false);

  const dokterHamaHtml = renderToStaticMarkup(
    React.createElement(DokterSawitView, {
      block: SAMPLE_BLOCK,
      farmerMode: 'sederhana',
      fertilizations: [],
      diagnostics: hotspotDiags,
      onChangeFarmerMode: () => {},
      onSaveDiagnosticReport: () => {},
      onUpdateHotspotStatus: () => {},
      initialSubTab: 'hama',
    })
  );
  assert.equal(dokterHamaHtml.includes('data-testid="hotspot-opt-map-section"'), false);

  const dokterValidasiHtml = renderToStaticMarkup(
    React.createElement(DokterSawitView, {
      block: SAMPLE_BLOCK,
      farmerMode: 'sederhana',
      fertilizations: [],
      diagnostics: hotspotDiags,
      onChangeFarmerMode: () => {},
      onSaveDiagnosticReport: () => {},
      onUpdateHotspotStatus: () => {},
      initialSubTab: 'validasi',
    })
  );

  assert.ok(dokterValidasiHtml.includes('data-testid="hotspot-opt-map-section"'));
  assert.ok(dokterValidasiHtml.includes('Baris 4 Pokok 7: Penyakit Busuk Pangkal Batang (Ganoderma) - Aktif Menular'));
  assert.ok(dokterValidasiHtml.includes('Hotspot Aktif'));
  assert.ok(
    dokterValidasiHtml.indexOf('data-testid="hotspot-opt-map-section"') <
      dokterValidasiHtml.indexOf('Ringkasan Audit Ilmiah v1.6 – v1.9')
  );
});

test('HamaDiagnosisModal puts Tank Mix Calculator inside collapsible details and all card assets exist in public/', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { DEF_CARD_DATA } = await import('../data/dokterSawitKnowledge');

  assert.equal(DEF_CARD_DATA.length, 7);
  assert.equal(HAMA_VISUAL_DATA.length, 15);

  for (const card of DEF_CARD_DATA) {
    assert.ok(
      fs.existsSync(path.join(process.cwd(), 'public', card.img.replace(/^\//, ''))),
      `Missing public asset for ${card.title}: ${card.img}`
    );
    assert.ok(
      fs.existsSync(path.join(process.cwd(), 'public', card.fieldImg.replace(/^\//, ''))),
      `Missing public field asset for ${card.title}: ${card.fieldImg}`
    );
  }

  for (const card of HAMA_VISUAL_DATA) {
    assert.ok(
      card.img.startsWith('/assets/'),
      `OPT image should resolve from /assets/ in public/: ${card.title} -> ${card.img}`
    );
    assert.ok(
      fs.existsSync(path.join(process.cwd(), 'public', card.img.replace(/^\//, ''))),
      `Missing public asset for ${card.title}: ${card.img}`
    );
  }

  const oryctesCard = HAMA_VISUAL_DATA.find((c) => c.title.includes('Oryctes'))!;
  const modalHtml = renderToStaticMarkup(
    React.createElement(HamaDiagnosisModal, {
      isOpen: true,
      card: oryctesCard,
      optId: 'oryctes',
      block: SAMPLE_BLOCK,
      mode: 'simple',
      diagnostics: [],
      checkedIndices: [0, 1],
      hasGpsPhoto: false,
      photoCoords: '',
      uploadedPhotoUrl: null,
      uploadedPhotoName: '',
      notes: '',
      savedMsg: '',
      onChangeMode: () => {},
      onToggleCheck: () => {},
      onAttachPhotoGps: () => {},
      onSelectPhotoFile: () => {},
      onChangeNotes: () => {},
      onSaveToFieldLog: () => {},
      onClose: () => {},
    })
  );

  assert.ok(modalHtml.includes('1. Kontak / Protektan / Ingesti'));
  assert.ok(modalHtml.includes('2. Sistemik / Penetran'));
  assert.ok(modalHtml.includes('3. Kalkulator Campuran Tangki Otomatis &amp; Catat Biaya Obat'));
  assert.ok(
    modalHtml.includes(
      '<details class="group bg-white rounded-xl border border-[#2D6A4F]/40 overflow-hidden">'
    )
  );
});


