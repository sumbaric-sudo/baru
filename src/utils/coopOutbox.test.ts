import test from 'node:test';
import assert from 'node:assert/strict';
import type { CoopAnnouncement, CoopDuesRecord } from '../types/agronomy';
import {
  applyPendingCoopAnnouncementsOverlay,
  applyPendingCoopDuesOverlay,
  enqueueCoopOutboxItem,
  sortCoopOutboxForFlush,
  type CoopOutboxItem,
} from './coopOutbox';
import { getDefaultKioskSackPrices, sanitizeCustomKioskPricesMap } from './customFertilizerPrices';

test('enqueueCoopOutboxItem coalesces duplicate pending items for the same entity and payload_id', () => {
  const rec1: CoopDuesRecord = {
    id: '2026_01_u1',
    uid: 'u1',
    year: 2026,
    month: 1,
    status: 'unpaid',
    amount_idr: 0,
    paid_date: null,
    recorded_by: 'admin',
  };
  const rec2: CoopDuesRecord = {
    ...rec1,
    status: 'paid',
    amount_idr: 25000,
    paid_date: '2026-01-10',
  };

  const first: CoopOutboxItem = {
    id: 'cob-1',
    entity_type: 'coop_dues',
    action: 'upsert',
    payload_id: rec1.id,
    summary: 'Unpaid',
    created_at: '2026-12-01T10:00:00Z',
    status: 'pending',
    payload: rec1,
  };
  const second: CoopOutboxItem = {
    id: 'cob-2',
    entity_type: 'coop_dues',
    action: 'upsert',
    payload_id: rec2.id,
    summary: 'Paid',
    created_at: '2026-12-01T10:05:00Z',
    status: 'pending',
    payload: rec2,
  };
  const syncedOld: CoopOutboxItem = {
    ...first,
    id: 'cob-0',
    status: 'synced',
  };

  const queue = enqueueCoopOutboxItem([syncedOld, first], second);
  const pending = queue.filter((q) => q.status === 'pending');
  assert.equal(pending.length, 1);
  assert.equal(pending[0].id, 'cob-2');
  assert.equal(queue.filter((q) => q.status === 'synced').length, 1);
});

test('sortCoopOutboxForFlush orders settings -> kiosk_prices -> dues -> announcement upsert -> delete', () => {
  const items: CoopOutboxItem[] = [
    {
      id: 'ann-del',
      entity_type: 'coop_announcement',
      action: 'delete',
      payload_id: 'a1',
      summary: 'Del ann',
      created_at: '2026-12-01T10:00:00Z',
      status: 'pending',
      payload: { id: 'a1' },
    },
    {
      id: 'dues',
      entity_type: 'coop_dues',
      action: 'upsert',
      payload_id: '2026_01_u1',
      summary: 'Dues',
      created_at: '2026-12-01T10:01:00Z',
      status: 'pending',
      payload: {
        id: '2026_01_u1',
        uid: 'u1',
        year: 2026,
        month: 1,
        status: 'paid',
        amount_idr: 25000,
        paid_date: '2026-01-05',
        recorded_by: 'admin',
      },
    },
    {
      id: 'prices',
      entity_type: 'kiosk_prices',
      action: 'upsert',
      payload_id: 'kiosk_prices',
      summary: 'Prices',
      created_at: '2026-12-01T10:02:00Z',
      status: 'pending',
      payload: getDefaultKioskSackPrices(),
    },
    {
      id: 'ann-up',
      entity_type: 'coop_announcement',
      action: 'upsert',
      payload_id: 'a2',
      summary: 'Up ann',
      created_at: '2026-12-01T10:03:00Z',
      status: 'pending',
      payload: {
        id: 'a2',
        title: 'Rapat',
        body: 'Besok jam 9',
        category: 'umum',
        priority: 'normal',
        is_active: true,
        created_at: '2026-12-01',
        author_uid: 'admin',
        author_name: 'Ketua',
      },
    },
    {
      id: 'settings',
      entity_type: 'coop_settings',
      action: 'upsert',
      payload_id: 'dues_config',
      summary: 'Settings',
      created_at: '2026-12-01T10:04:00Z',
      status: 'pending',
      payload: {
        id: 'dues_config',
        default_monthly_amount_idr: 30000,
        due_day_of_month: 10,
        updated_by: 'admin',
      },
    },
  ];

  const ordered = sortCoopOutboxForFlush(items);
  assert.deepEqual(
    ordered.map((i) => i.id),
    ['settings', 'prices', 'dues', 'ann-up', 'ann-del']
  );
});

test('applyPendingCoopDuesOverlay and applyPendingCoopAnnouncementsOverlay reflect pending mutations', () => {
  const serverDues: CoopDuesRecord[] = [
    {
      id: '2026_01_u1',
      uid: 'u1',
      year: 2026,
      month: 1,
      status: 'unpaid',
      amount_idr: 0,
      paid_date: null,
      recorded_by: 'admin',
    },
  ];
  const outbox: CoopOutboxItem[] = [
    {
      id: 'c1',
      entity_type: 'coop_dues',
      action: 'upsert',
      payload_id: '2026_01_u1',
      summary: 'Lunas',
      created_at: '2026-12-01T10:00:00Z',
      status: 'pending',
      payload: { ...serverDues[0], status: 'paid', amount_idr: 25000, paid_date: '2026-01-08' },
    },
    {
      id: 'c2',
      entity_type: 'coop_dues',
      action: 'upsert',
      payload_id: '2025_12_u1',
      summary: 'Prev year',
      created_at: '2026-12-01T10:01:00Z',
      status: 'pending',
      payload: {
        id: '2025_12_u1',
        uid: 'u1',
        year: 2025,
        month: 12,
        status: 'paid',
        amount_idr: 20000,
        paid_date: '2025-12-08',
        recorded_by: 'admin',
      },
    },
  ];

  const overlaid2026 = applyPendingCoopDuesOverlay(serverDues, outbox, 2026);
  assert.equal(overlaid2026.length, 1);
  assert.equal(overlaid2026[0].status, 'paid');
  assert.equal(overlaid2026[0].amount_idr, 25000);

  const serverAnn: CoopAnnouncement[] = [
    {
      id: 'a-keep',
      title: 'Pupuk',
      body: 'Distribusi Jumat',
      category: 'pupuk_subsidi',
      priority: 'penting',
      is_active: true,
      created_at: '2026-12-01',
      author_uid: 'admin',
      author_name: 'Ketua',
    },
    {
      id: 'a-del',
      title: 'Lama',
      body: 'Hapus ini',
      category: 'umum',
      priority: 'normal',
      is_active: true,
      created_at: '2026-12-01',
      author_uid: 'admin',
      author_name: 'Ketua',
    },
  ];
  const annOutbox: CoopOutboxItem[] = [
    {
      id: 'oa-del',
      entity_type: 'coop_announcement',
      action: 'delete',
      payload_id: 'a-del',
      summary: 'Hapus',
      created_at: '2026-12-01T10:00:00Z',
      status: 'pending',
      payload: { id: 'a-del' },
    },
    {
      id: 'oa-add',
      entity_type: 'coop_announcement',
      action: 'upsert',
      payload_id: 'a-new',
      summary: 'Baru',
      created_at: '2026-12-01T10:01:00Z',
      status: 'pending',
      payload: {
        id: 'a-new',
        title: 'Baru',
        body: 'Info baru',
        category: 'iuran_kas',
        priority: 'normal',
        is_active: true,
        created_at: '2026-12-01',
        author_uid: 'admin',
        author_name: 'Ketua',
      },
    },
  ];

  const overlaidAnn = applyPendingCoopAnnouncementsOverlay(serverAnn, annOutbox);
  assert.equal(overlaidAnn.some((a) => a.id === 'a-del'), false);
  assert.equal(overlaidAnn.some((a) => a.id === 'a-keep'), true);
  assert.equal(overlaidAnn.some((a) => a.id === 'a-new'), true);
});

test('sanitizeCustomKioskPricesMap enforces bounds and ignores invalid values', () => {
  const defaults = getDefaultKioskSackPrices();
  const sanitized = sanitizeCustomKioskPricesMap({
    UREA: 325400.7,
    MOP: 50, // below min 100
    ZA: 99_999_999, // above max 10_000_000
    SP36: 'invalid',
    UNKNOWN_KEY: 500000,
    NPK_16_16_16: 650000,
  });

  assert.equal(sanitized.UREA, 325401);
  assert.equal(sanitized.NPK_16_16_16, 650000);
  assert.equal(sanitized.MOP, defaults.MOP);
  assert.equal(sanitized.ZA, defaults.ZA);
  assert.equal(sanitized.SP36, defaults.SP36);
  assert.equal('UNKNOWN_KEY' in sanitized, false);
});
