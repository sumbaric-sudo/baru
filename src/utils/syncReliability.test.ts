import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getCustomKioskPricesStorageKey,
  getDefaultKioskSackPrices,
  loadCustomKioskSackPrices,
  resetCustomKioskSackPrices,
  saveCustomKioskSackPrices,
} from './customFertilizerPrices.ts';
import {
  mergeRemoteBlocksSnapshot,
  mergeRemoteSubcollectionSnapshot,
  shouldAttemptAutoWeatherSync,
  WEATHER_RETRY_COOLDOWN_MS,
} from '../store/farmStoreHelpers.ts';
import type { BlockProfile } from '../types/agronomy.ts';

function makeBlock(id: string, name = id): BlockProfile {
  return {
    id,
    farmer_name: 'Pak Tani',
    village_name: 'Desa Uji',
    farmer_group_code: 'KT-01',
    treatment_cohort: 'PERLAKUAN_PMH_UTAMA',
    block_name: name,
    area_ha: 2,
    planting_year: 2018,
    total_palms: 272,
    soil_type: 'pmk',
    topography: 'flat',
    seed_status: 'certified',
    center_lat: null,
    center_lng: null,
    created_at: '2026-01-01',
  };
}

test('custom kiosk prices are strictly isolated per user UID and never leak across accounts', () => {
  const store = new Map<string, string>();
  const fakeWindow = {
    localStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
    },
  };

  const prevWindow = (globalThis as { window?: unknown }).window;
  (globalThis as { window?: unknown }).window = fakeWindow;
  try {
    const defaults = getDefaultKioskSackPrices();
    assert.equal(getCustomKioskPricesStorageKey(null), null);
    assert.equal(getCustomKioskPricesStorageKey('  '), null);
    assert.ok(getCustomKioskPricesStorageKey('uid-a')?.endsWith('_uid-a'));

    // Save custom price under account A
    saveCustomKioskSackPrices({ UREA: 350000 }, 'uid-a');
    assert.equal(loadCustomKioskSackPrices('uid-a').UREA, 350000);

    // Account B and signed-out state must still receive defaults (no cross-account leak)
    assert.equal(loadCustomKioskSackPrices('uid-b').UREA, defaults.UREA);
    assert.equal(loadCustomKioskSackPrices(null).UREA, defaults.UREA);
    assert.equal(loadCustomKioskSackPrices(undefined).UREA, defaults.UREA);

    // Resetting account B does not wipe account A
    resetCustomKioskSackPrices('uid-b');
    assert.equal(loadCustomKioskSackPrices('uid-a').UREA, 350000);

    // Resetting account A clears only account A
    resetCustomKioskSackPrices('uid-a');
    assert.equal(loadCustomKioskSackPrices('uid-a').UREA, defaults.UREA);
  } finally {
    (globalThis as { window?: unknown }).window = prevWindow;
  }
});

test('shouldAttemptAutoWeatherSync backs off after failure and resets for new coordinates', () => {
  const now = 1_000_000;
  const retryState = {
    coordKey: 'blk-1:0.1234,101.5678',
    retryAfterMs: now + WEATHER_RETRY_COOLDOWN_MS,
  };

  // Same block during cooldown -> skip auto-retry
  assert.equal(
    shouldAttemptAutoWeatherSync({
      coordKey: 'blk-1:0.1234,101.5678',
      needsSync: true,
      retryState,
      nowMs: now + 30_000,
    }),
    false
  );

  // After cooldown expires -> allow retry
  assert.equal(
    shouldAttemptAutoWeatherSync({
      coordKey: 'blk-1:0.1234,101.5678',
      needsSync: true,
      retryState,
      nowMs: now + WEATHER_RETRY_COOLDOWN_MS + 1,
    }),
    true
  );

  // Different block coordinates -> allow immediate attempt
  assert.equal(
    shouldAttemptAutoWeatherSync({
      coordKey: 'blk-2:0.5555,102.0000',
      needsSync: true,
      retryState,
      nowMs: now + 1000,
    }),
    true
  );

  // When sync is not needed -> never attempt
  assert.equal(
    shouldAttemptAutoWeatherSync({
      coordKey: 'blk-2:0.5555,102.0000',
      needsSync: false,
      retryState: null,
      nowMs: now,
    }),
    false
  );
});

test('mergeRemoteBlocksSnapshot preserves blocks outside truncated listener limit', () => {
  const b1 = makeBlock('b1');
  const b2 = makeBlock('b2');
  const b3 = makeBlock('b3');

  // Truncated snapshot only contains b1; b2 (cloud) must be preserved, b3 (pending delete) removed
  const truncatedRes = mergeRemoteBlocksSnapshot({
    existingBlocks: [b1, b2, b3],
    prevCloudIds: new Set(['b1', 'b2', 'b3']),
    remoteBlocks: [b1],
    isTruncated: true,
    pendingDeleteIds: new Set(['b3']),
    pendingUpdateIds: new Set(),
    pendingCreateIds: new Set(),
  });
  assert.deepEqual(
    truncatedRes.nextBlocks.map((b) => b.id).sort(),
    ['b1', 'b2']
  );
  assert.deepEqual(Array.from(truncatedRes.nextCloudIds).sort(), ['b1', 'b2']);

  // Non-truncated snapshot removes blocks genuinely deleted in cloud
  const fullRes = mergeRemoteBlocksSnapshot({
    existingBlocks: [b1, b2],
    prevCloudIds: new Set(['b1', 'b2']),
    remoteBlocks: [b1],
    isTruncated: false,
    pendingDeleteIds: new Set(),
    pendingUpdateIds: new Set(),
    pendingCreateIds: new Set(),
  });
  assert.deepEqual(
    fullRes.nextBlocks.map((b) => b.id),
    ['b1']
  );
  assert.deepEqual(Array.from(fullRes.nextCloudIds), ['b1']);
});

test('mergeRemoteSubcollectionSnapshot preserves older records beyond limit window', () => {
  const existing = [
    { id: 'h-new', block_id: 'b1', date: '2026-11-10' },
    { id: 'h-del-in-window', block_id: 'b1', date: '2026-11-05' },
    { id: 'h-old-beyond-limit', block_id: 'b1', date: '2025-08-01' },
    { id: 'h-other-block', block_id: 'b2', date: '2025-01-01' },
  ];
  const remote = [
    { id: 'h-new', block_id: 'b1', date: '2026-11-10' },
    { id: 'h-mid', block_id: 'b1', date: '2026-10-01' },
  ];

  // Truncated window covers >= 2026-10-01: h-del-in-window is dropped, h-old-beyond-limit is preserved
  const truncated = mergeRemoteSubcollectionSnapshot({
    activeBlockId: 'b1',
    existingItems: existing,
    remoteItems: remote,
    isTruncated: true,
    pendingDeleteIds: new Set(),
    pendingUpdateIds: new Set(),
    pendingCreateIds: new Set(),
  });
  assert.deepEqual(
    truncated.map((i) => i.id).sort(),
    ['h-mid', 'h-new', 'h-old-beyond-limit', 'h-other-block']
  );

  // Full (non-truncated) snapshot removes h-old-beyond-limit as well
  const full = mergeRemoteSubcollectionSnapshot({
    activeBlockId: 'b1',
    existingItems: existing,
    remoteItems: remote,
    isTruncated: false,
    pendingDeleteIds: new Set(),
    pendingUpdateIds: new Set(),
    pendingCreateIds: new Set(),
  });
  assert.deepEqual(
    full.map((i) => i.id).sort(),
    ['h-mid', 'h-new', 'h-other-block']
  );
});
