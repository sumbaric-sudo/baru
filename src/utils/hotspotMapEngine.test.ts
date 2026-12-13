import test from 'node:test';
import assert from 'node:assert/strict';
import type { BlockProfile, DiagnosticReport } from '../types/agronomy';
import {
  aggregateCrossBlockHotspots,
  buildBlockHotspotAnalysis,
  generateHotspotMapCsv,
  generateHotspotMapPrintableHtml,
  haversineDistanceMeters,
  parseBatchHotspotLines,
  parsePalmNumbersSpec,
} from './hotspotMapEngine';

function makeHotspotReport(
  overrides: Partial<DiagnosticReport> & { id: string }
): DiagnosticReport {
  return {
    block_id: 'blk-test',
    date: '2026-10-10',
    zone: 'trunk_base_roots',
    symptom: 'ganoderma_bsr',
    spread_pattern: 'clustered',
    has_gps_photo: false,
    has_fertilizer_history_12m: true,
    differential_checks_verified: ['opt_ganoderma_0'],
    evidence_score: 90,
    gate_tier: 'VERIFIED_FIELD_SCREENING',
    recheck_date: '2026-10-24',
    source_module: 'hama',
    condition_code: 'ganoderma',
    condition_title: 'Penyakit Busuk Pangkal Batang (Ganoderma)',
    hotspot_status: 'active',
    ...overrides,
  };
}

test('buildBlockHotspotAnalysis builds offline grid, detects 8-neighbor spread clusters, and respects upToMonth', () => {
  const reports: DiagnosticReport[] = [
    makeHotspotReport({
      id: 'r-oct-1',
      date: '2026-10-12',
      hotspot_row: 4,
      hotspot_palm: 7,
      hotspot_status: 'active',
    }),
    makeHotspotReport({
      id: 'r-nov-1',
      date: '2026-11-05',
      hotspot_row: 4,
      hotspot_palm: 8, // adjacent neighbor to (4, 7)
      hotspot_status: 'active',
    }),
    makeHotspotReport({
      id: 'r-nov-update',
      date: '2026-11-20',
      hotspot_row: 4,
      hotspot_palm: 7, // later update marks (4, 7) treated
      hotspot_status: 'treated',
    }),
    makeHotspotReport({
      id: 'r-dec-fusarium',
      date: '2026-12-02',
      condition_code: 'layu_fusarium',
      condition_title: 'Layu Fusarium',
      hotspot_row: 6,
      hotspot_palm: 10,
      hotspot_status: 'controlled',
    }),
  ];

  // October snapshot: only 1 active palm at (4,7), zero cluster pairs
  const oct = buildBlockHotspotAnalysis(reports, 'blk-test', { upToMonth: '2026-10' });
  assert.deepEqual(oct.availableMonths, ['2026-10', '2026-11', '2026-12']);
  assert.equal(oct.stats.totalMappedPalms, 1);
  assert.equal(oct.stats.activeCount, 1);
  assert.equal(oct.stats.neighborClusterPairs, 0);
  assert.equal(oct.adjacentRiskKeys.has('4-8'), true);

  // November snapshot: (4,7) became treated, (4,8) active -> cluster pair detected!
  const nov = buildBlockHotspotAnalysis(reports, 'blk-test', { upToMonth: '2026-11' });
  assert.equal(nov.stats.totalMappedPalms, 2);
  assert.equal(nov.stats.activeCount, 1);
  assert.equal(nov.stats.treatedCount, 1);
  assert.equal(nov.stats.neighborClusterPairs, 1);
  assert.equal(nov.gridPinByKey['4-7'].status, 'treated');
  assert.equal(nov.gridPinByKey['4-7'].historyCount, 2);

  // Filter strictly to layu_fusarium
  const fusOnly = buildBlockHotspotAnalysis(reports, 'blk-test', {
    optFilter: 'layu_fusarium',
  });
  assert.equal(fusOnly.stats.totalMappedPalms, 1);
  assert.equal(fusOnly.stats.controlledCount, 1);
});

test('buildBlockHotspotAnalysis handles GPS-only satellite pins with <=15m proximity alerts', () => {
  const reports: DiagnosticReport[] = [
    makeHotspotReport({
      id: 'gps-1',
      date: '2026-11-10',
      hotspot_lat: 0.46100,
      hotspot_lng: 100.81900,
      hotspot_status: 'active',
    }),
    makeHotspotReport({
      id: 'gps-2',
      date: '2026-11-12',
      hotspot_lat: 0.46107, // ~7.8 meters away
      hotspot_lng: 100.81902,
      hotspot_status: 'active',
    }),
  ];

  assert.ok(haversineDistanceMeters(0.46100, 100.81900, 0.46107, 100.81902) < 15);
  const analysis = buildBlockHotspotAnalysis(reports, 'blk-test');
  assert.equal(analysis.gpsOnlyPins.length, 2);
  assert.equal(analysis.gpsOnlyPins[0].nearbyAlertCount, 1);
});

test('aggregateCrossBlockHotspots summarizes multi-block active & controlled hotspots', () => {
  const blocks: BlockProfile[] = [
    {
      id: 'blk-a',
      farmer_name: 'Siti',
      village_name: 'Desa Makmur',
      farmer_group_code: 'KT-01',
      treatment_cohort: 'PERLAKUAN_PMH_UTAMA',
      block_name: 'Blok Gambut B',
      area_ha: 2,
      planting_year: 2016,
      total_palms: 270,
      soil_type: 'peat',
      topography: 'flat',
      seed_status: 'certified',
      center_lat: 0.46,
      center_lng: 100.82,
      created_at: '2026-01-01',
    },
    {
      id: 'blk-b',
      farmer_name: 'Hendra',
      village_name: 'Desa Makmur',
      farmer_group_code: 'KT-01',
      treatment_cohort: 'PERLAKUAN_PMH_UTAMA',
      block_name: 'Blok Mineral A',
      area_ha: 2,
      planting_year: 2017,
      total_palms: 270,
      soil_type: 'mineral_fertile',
      topography: 'flat',
      seed_status: 'certified',
      center_lat: 0.45,
      center_lng: 100.81,
      created_at: '2026-01-01',
    },
  ];

  const diagnostics: DiagnosticReport[] = [
    makeHotspotReport({ id: 'd1', block_id: 'blk-a', hotspot_row: 3, hotspot_palm: 5, hotspot_status: 'active' }),
    makeHotspotReport({ id: 'd2', block_id: 'blk-b', hotspot_row: 1, hotspot_palm: 2, hotspot_status: 'controlled' }),
  ];

  const summary = aggregateCrossBlockHotspots(blocks, diagnostics);
  assert.equal(summary.totalMappedPalms, 2);
  assert.equal(summary.activeCount, 1);
  assert.equal(summary.controlledCount, 1);
  assert.equal(summary.blocksWithActiveSpread[0].block.id, 'blk-a');
});

test('parsePalmNumbersSpec and parseBatchHotspotLines expand ranges safely', () => {
  const single = parsePalmNumbersSpec('1-4, 7, 10-12');
  assert.deepEqual(single.palms, [1, 2, 3, 4, 7, 10, 11, 12]);
  assert.equal(single.invalidTokens.length, 0);

  const batch = parseBatchHotspotLines('Baris 3: 1-3, 8\n5: 10-11');
  assert.equal(batch.errors.length, 0);
  assert.deepEqual(batch.entries, [
    { row: 3, palm: 1 },
    { row: 3, palm: 2 },
    { row: 3, palm: 3 },
    { row: 3, palm: 8 },
    { row: 5, palm: 10 },
    { row: 5, palm: 11 },
  ]);
});

test('generateHotspotMapCsv and generateHotspotMapPrintableHtml sanitize formulas and HTML', () => {
  const block: BlockProfile = {
    id: 'blk-sec',
    farmer_name: '=CMD() <script>alert(1)</script>',
    village_name: 'Desa Aman',
    farmer_group_code: 'KT-02',
    treatment_cohort: 'PERLAKUAN_PMH_UTAMA',
    block_name: 'Blok Uji',
    area_ha: 2,
    planting_year: 2018,
    total_palms: 272,
    soil_type: 'peat',
    topography: 'flat',
    seed_status: 'certified',
    center_lat: 0.45,
    center_lng: 100.81,
    created_at: '2026-01-01',
  };
  const reports: DiagnosticReport[] = [
    makeHotspotReport({
      id: 'h-sec-1',
      block_id: 'blk-sec',
      hotspot_row: 2,
      hotspot_palm: 5,
      notes: '=HYPERLINK("http://bad") <b>ok</b>',
    }),
  ];
  const analysis = buildBlockHotspotAnalysis(reports, 'blk-sec');
  const csv = generateHotspotMapCsv(block, analysis);
  assert.ok(csv.includes("'=CMD()"));
  assert.ok(csv.includes('"\'=HYPERLINK(""http://bad"") <b>ok</b>"'));

  const html = generateHotspotMapPrintableHtml(block, analysis);
  assert.ok(!html.includes('<script>alert(1)</script>'));
  assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
  assert.ok(html.includes('B2 • P5'));
});
