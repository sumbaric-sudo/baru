import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { BlockProfile } from '../types/agronomy';
import { KebunPupukView } from '../components/KebunPupukView';

const SAMPLE_BLOCK: BlockProfile = {
  id: 'blk-kebun-1',
  farmer_name: 'Prasetia Pebri',
  village_name: 'Desa Sukamaju',
  farmer_group_code: 'KT-01',
  treatment_cohort: 'PERLAKUAN_PMH_UTAMA',
  block_name: 'Blok Uji Kebun',
  area_ha: 2,
  planting_year: 2018,
  total_palms: 272,
  soil_type: 'pmk',
  topography: 'flat',
  seed_status: 'certified',
  center_lat: -0.865,
  center_lng: 101.3786,
  created_at: '2026-01-01',
};

test('KebunPupukView in Farmer mode renames tab to "Konversi Pupuk" and hides Dosis Presisi matrix', () => {
  for (const farmerMode of ['sederhana', 'profesional'] as const) {
    const html = renderToStaticMarkup(
      React.createElement(KebunPupukView, {
        block: SAMPLE_BLOCK,
        role: 'farmer_binaan',
        farmerMode,
        fertilizations: [],
        initialKebunTab: 'pmh_kios',
        onAddBlock: () => {},
        onUpdateLab: () => {},
        onAddFertilization: () => {},
      })
    );

    assert.ok(
      html.includes('>Konversi Pupuk</button>'),
      `Expected Konversi Pupuk tab label in Farmer (${farmerMode}) mode`
    );
    assert.equal(
      html.includes('Matriks Dosis Presisi &amp; Konversi Kios'),
      false,
      `Did not expect Matriks Dosis Presisi & Konversi Kios tab in Farmer (${farmerMode}) mode`
    );
    assert.equal(
      html.includes('Matriks Rekomendasi Dosis Presisi'),
      false,
      `Did not expect Dosis Presisi dose matrix section in Farmer (${farmerMode}) mode`
    );
    assert.ok(
      html.includes('Kalkulator Konversi Pupuk Kios'),
      `Expected Kalkulator Konversi Pupuk Kios section in Farmer (${farmerMode}) mode`
    );
  }
});

test('KebunPupukView in Researcher mode keeps "Matriks Dosis Presisi & Konversi Kios" and Dosis Presisi matrix', () => {
  const html = renderToStaticMarkup(
    React.createElement(KebunPupukView, {
      block: SAMPLE_BLOCK,
      role: 'researcher_admin',
      farmerMode: 'sederhana',
      fertilizations: [],
      initialKebunTab: 'pmh_kios',
      onAddBlock: () => {},
      onUpdateLab: () => {},
      onAddFertilization: () => {},
    })
  );

  assert.ok(html.includes('>Matriks Dosis Presisi &amp; Konversi Kios</button>'));
  assert.ok(html.includes('Matriks Rekomendasi Dosis Presisi'));
  assert.ok(html.includes('Kalkulator Konversi Pupuk Kios'));
});
