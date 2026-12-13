import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { BlockProfile, WeatherState } from '../types/agronomy';
import { HeaderBar } from '../components/HeaderBar';
import { BerandaView } from '../components/BerandaView';
import { DualModeFertilizerSection } from '../components/pupuk/DualModeFertilizerSection';
import { DokterSawitView } from '../components/DokterSawitView';
import { PanenKasView } from '../components/PanenKasView';

const SAMPLE_BLOCK: BlockProfile = {
  id: 'blk-rbac-1',
  farmer_name: 'Petani Binaan',
  village_name: 'Desa Contoh',
  farmer_group_code: 'KT-02',
  treatment_cohort: 'PERLAKUAN_PMH_UTAMA',
  block_name: 'Blok Uji RBAC',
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

const SAMPLE_WEATHER: WeatherState = {
  status: 'OPTIMAL',
  rainfall_7d_mm: 54,
  dry_days_consecutive: 2,
  source: 'manual',
  spray_window_status: 'AMAN_SEMPROT',
};

test('RBAC lock hides Mode Profesional and Mode Pakar from non-admin users across all views', () => {
  const headerHtml = renderToStaticMarkup(
    React.createElement(HeaderBar, {
      role: 'farmer_binaan',
      farmerMode: 'profesional',
      activeTab: 'beranda',
      blocks: [SAMPLE_BLOCK],
      selectedBlockId: SAMPLE_BLOCK.id,
      isOffline: false,
      pendingOutboxCount: 0,
      isResearcherAuthenticated: false,
      firebaseUserName: 'Petani',
      firebaseUserEmail: 'petani@example.com',
      firebaseAuthReady: true,
      isActiveBlockInCloud: true,
      cloudSyncing: false,
      canAccessExpertMode: false,
      onChangeRole: () => {},
      onLockResearcher: () => {},
      onChangeFarmerMode: () => {},
      onChangeTab: () => {},
      onSelectBlock: () => {},
      onToggleOffline: () => {},
      onSyncNow: () => {},
      onRefreshCloud: () => {},
      onBackupBlockToCloud: () => {},
      onSignInGoogle: () => {},
      onSwitchAccountGoogle: () => {},
      onSignOutGoogle: () => {},
      onOpenProfile: () => {},
    })
  );

  assert.equal(headerHtml.includes('Profesional</button>'), false);
  assert.equal(headerHtml.includes('Peneliti<span class="hidden sm:inline"> / Owner</span>'), false);

  const berandaHtml = renderToStaticMarkup(
    React.createElement(BerandaView, {
      block: SAMPLE_BLOCK,
      farmerMode: 'profesional',
      canAccessExpertMode: false,
      weather: SAMPLE_WEATHER,
      harvests: [],
      fertilizations: [],
      cashbook: [],
      diagnostics: [],
      onChangeWeather: () => {},
      onOpenQuickHarvest: () => {},
      onGoToTab: () => {},
    })
  );

  assert.equal(berandaHtml.includes('Estimasi Belanja &amp; Diagnostik Agronomi (Mode Profesional)'), false);

  const dualModeHtml = renderToStaticMarkup(
    React.createElement(DualModeFertilizerSection, {
      block: SAMPLE_BLOCK,
      farmerMode: 'profesional',
      canAccessExpertMode: false,
    })
  );

  assert.equal(dualModeHtml.includes('Mode Pakar'), false);
  assert.equal(dualModeHtml.includes('Analisis Lengkap'), false);

  const dokterHtml = renderToStaticMarkup(
    React.createElement(DokterSawitView, {
      block: SAMPLE_BLOCK,
      farmerMode: 'profesional',
      canAccessExpertMode: false,
      fertilizations: [],
      diagnostics: [],
      onChangeFarmerMode: () => {},
      onSaveDiagnosticReport: () => {},
    })
  );

  assert.equal(dokterHtml.includes('Mode Pakar'), false);
  assert.equal(dokterHtml.includes('Mode Profesional'), false);

  const panenHtml = renderToStaticMarkup(
    React.createElement(PanenKasView, {
      block: SAMPLE_BLOCK,
      role: 'farmer_binaan',
      farmerMode: 'profesional',
      canAccessExpertMode: false,
      harvests: [],
      fertilizations: [],
      cashbook: [],
      diagnostics: [],
      onOpenQuickHarvest: () => {},
      onAddCashEntry: () => {},
      onUpdateCashEntry: () => {},
      onDeleteCashEntry: () => {},
    })
  );

  assert.equal(panenHtml.includes('Rincian Komponen HPP'), false);
});

test('RBAC lock allows Mode Profesional and Mode Pakar when canAccessExpertMode is true', () => {
  const headerHtml = renderToStaticMarkup(
    React.createElement(HeaderBar, {
      role: 'farmer_binaan',
      farmerMode: 'profesional',
      activeTab: 'beranda',
      blocks: [SAMPLE_BLOCK],
      selectedBlockId: SAMPLE_BLOCK.id,
      isOffline: false,
      pendingOutboxCount: 0,
      isResearcherAuthenticated: true,
      firebaseUserName: 'Admin',
      firebaseUserEmail: 'admin@example.com',
      firebaseAuthReady: true,
      isActiveBlockInCloud: true,
      cloudSyncing: false,
      canAccessExpertMode: true,
      onChangeRole: () => {},
      onLockResearcher: () => {},
      onChangeFarmerMode: () => {},
      onChangeTab: () => {},
      onSelectBlock: () => {},
      onToggleOffline: () => {},
      onSyncNow: () => {},
      onRefreshCloud: () => {},
      onBackupBlockToCloud: () => {},
      onSignInGoogle: () => {},
      onSwitchAccountGoogle: () => {},
      onSignOutGoogle: () => {},
      onOpenProfile: () => {},
    })
  );

  assert.ok(headerHtml.includes('Profesional</button>'));
  assert.ok(headerHtml.includes('Peneliti<span class="hidden sm:inline"> / Owner</span>'));

  const adminActiveHeaderHtml = renderToStaticMarkup(
    React.createElement(HeaderBar, {
      role: 'researcher_admin',
      farmerMode: 'profesional',
      activeTab: 'peneliti',
      blocks: [SAMPLE_BLOCK],
      selectedBlockId: SAMPLE_BLOCK.id,
      isOffline: false,
      pendingOutboxCount: 0,
      isResearcherAuthenticated: true,
      firebaseUserName: 'Admin',
      firebaseUserEmail: 'admin@example.com',
      firebaseAuthReady: true,
      isActiveBlockInCloud: true,
      cloudSyncing: false,
      canAccessExpertMode: true,
      onChangeRole: () => {},
      onLockResearcher: () => {},
      onChangeFarmerMode: () => {},
      onChangeTab: () => {},
      onSelectBlock: () => {},
      onToggleOffline: () => {},
      onSyncNow: () => {},
      onRefreshCloud: () => {},
      onBackupBlockToCloud: () => {},
      onSignInGoogle: () => {},
      onSwitchAccountGoogle: () => {},
      onSignOutGoogle: () => {},
      onOpenProfile: () => {},
    })
  );
  assert.ok(adminActiveHeaderHtml.includes('Tampilan Petani'));

  const dualModeHtml = renderToStaticMarkup(
    React.createElement(DualModeFertilizerSection, {
      block: SAMPLE_BLOCK,
      farmerMode: 'profesional',
      canAccessExpertMode: true,
    })
  );

  assert.ok(dualModeHtml.includes('Mode Pakar (Presisi)'));

  const dokterHtml = renderToStaticMarkup(
    React.createElement(DokterSawitView, {
      block: SAMPLE_BLOCK,
      farmerMode: 'profesional',
      canAccessExpertMode: true,
      fertilizations: [],
      diagnostics: [],
      onChangeFarmerMode: () => {},
      onSaveDiagnosticReport: () => {},
    })
  );

  assert.ok(dokterHtml.includes('Mode Pakar'));
});
