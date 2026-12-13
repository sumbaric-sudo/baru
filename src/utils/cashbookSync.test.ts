import test from 'node:test';
import assert from 'node:assert/strict';
import type { CashbookEntry, FertilizationLog, HarvestLog } from '../types/agronomy';
import { FERTILIZER_LABELS } from './agronomyEngine';
import {
  recomputeBlockHarvestRotations,
  sortOutboxItemsForFlush,
  syncCashbookDelete,
  syncCashbookEdit,
  syncFertilizationDelete,
  syncFertilizationEdit,
  syncHarvestDelete,
  syncHarvestEdit,
} from './cashbookSync';

test('PUPUK_LAIN option exists in FERTILIZER_LABELS', () => {
  assert.equal(FERTILIZER_LABELS.PUPUK_LAIN, 'Pupuk Lain');
});

test('syncCashbookEdit on linked harvest updates revenue, price/kg, date, and rotation_days', () => {
  const harvests: HarvestLog[] = [
    {
      id: 'hrv-1',
      block_id: 'blk-1',
      date: '2026-03-01',
      bunches_count: 50,
      total_weight_kg: 1000,
      price_per_kg_idr: 2500,
      bjr: 20,
      rotation_days: null,
      gross_revenue_idr: 2_500_000,
    },
    {
      id: 'hrv-2',
      block_id: 'blk-1',
      date: '2026-03-15',
      bunches_count: 60,
      total_weight_kg: 1200,
      price_per_kg_idr: 2600,
      bjr: 20,
      rotation_days: 14,
      gross_revenue_idr: 3_120_000,
    },
  ];
  const cashbook: CashbookEntry[] = [
    {
      id: 'csh-hrv-1',
      block_id: 'blk-1',
      date: '2026-03-01',
      type: 'income',
      category: 'harvest',
      description: 'Penjualan TBS',
      amount_idr: 2_500_000,
      linked_ref_id: 'hrv-1',
    },
    {
      id: 'csh-hrv-2',
      block_id: 'blk-1',
      date: '2026-03-15',
      type: 'income',
      category: 'harvest',
      description: 'Penjualan TBS #2',
      amount_idr: 3_120_000,
      linked_ref_id: 'hrv-2',
    },
  ];

  const res = syncCashbookEdit({
    entryId: 'csh-hrv-2',
    updates: {
      date: '2026-03-21',
      type: 'income',
      category: 'harvest',
      description: 'Penjualan TBS #2 (revisi harga)',
      amount_idr: 3_600_000,
    },
    harvests,
    fertilizations: [],
    cashbook,
  });

  assert.ok(res);
  const h2 = res.harvests.find((h) => h.id === 'hrv-2')!;
  assert.equal(h2.date, '2026-03-21');
  assert.equal(h2.gross_revenue_idr, 3_600_000);
  assert.equal(h2.price_per_kg_idr, 3000);
  assert.equal(h2.rotation_days, 20);
  assert.equal(res.changedHarvests.length, 1);
});

test('syncCashbookDelete on linked harvest removes HarvestLog and updates rotation_days', () => {
  const harvests: HarvestLog[] = [
    {
      id: 'hrv-1',
      block_id: 'blk-1',
      date: '2026-03-01',
      bunches_count: 50,
      total_weight_kg: 1000,
      price_per_kg_idr: 2500,
      bjr: 20,
      rotation_days: null,
      gross_revenue_idr: 2_500_000,
    },
    {
      id: 'hrv-2',
      block_id: 'blk-1',
      date: '2026-03-15',
      bunches_count: 60,
      total_weight_kg: 1200,
      price_per_kg_idr: 2600,
      bjr: 20,
      rotation_days: 14,
      gross_revenue_idr: 3_120_000,
    },
    {
      id: 'hrv-3',
      block_id: 'blk-1',
      date: '2026-03-31',
      bunches_count: 55,
      total_weight_kg: 1100,
      price_per_kg_idr: 2700,
      bjr: 20,
      rotation_days: 16,
      gross_revenue_idr: 2_970_000,
    },
  ];
  const cashbook: CashbookEntry[] = [
    {
      id: 'csh-hrv-2',
      block_id: 'blk-1',
      date: '2026-03-15',
      type: 'income',
      category: 'harvest',
      description: 'Panen 2',
      amount_idr: 3_120_000,
      linked_ref_id: 'hrv-2',
    },
  ];

  const res = syncCashbookDelete({
    entryId: 'csh-hrv-2',
    harvests,
    fertilizations: [],
    cashbook,
  });

  assert.ok(res);
  assert.equal(res.deletedHarvestId, 'hrv-2');
  assert.equal(res.harvests.length, 2);
  const h3 = res.harvests.find((h) => h.id === 'hrv-3')!;
  assert.equal(h3.rotation_days, 30);
});

test('syncCashbookEdit and syncCashbookDelete on fertilization material & labor entries stay synced', () => {
  const ferts: FertilizationLog[] = [
    {
      id: 'frt-1',
      block_id: 'blk-1',
      date: '2026-04-01',
      fertilizer_type: 'PUPUK_LAIN',
      total_kg: 100,
      sacks_used: 2,
      fertilizer_cost_idr: 700_000,
      labor_cost_idr: 150_000,
      split_phase: 'Semester 1',
      risk_override_confirmed: false,
      notes: 'Pupuk Organik Granul',
    },
  ];
  const cashbook: CashbookEntry[] = [
    {
      id: 'csh-f-frt-1',
      block_id: 'blk-1',
      date: '2026-04-01',
      type: 'expense',
      category: 'fertilizer',
      description: 'Pupuk Lain — Pupuk Organik Granul',
      amount_idr: 700_000,
      linked_ref_id: 'frt-1',
    },
    {
      id: 'csh-fl-frt-1',
      block_id: 'blk-1',
      date: '2026-04-01',
      type: 'expense',
      category: 'fertilizer_labor',
      description: 'Upah Tabur Pupuk Lain',
      amount_idr: 150_000,
      linked_ref_id: 'frt-1',
    },
  ];

  // Edit material price & date -> updates fert cost, date, AND sibling labor cash entry date
  const editRes = syncCashbookEdit({
    entryId: 'csh-f-frt-1',
    updates: {
      date: '2026-04-05',
      type: 'expense',
      category: 'fertilizer',
      description: 'Pupuk Lain — Revisi Nota',
      amount_idr: 800_000,
    },
    harvests: [],
    fertilizations: ferts,
    cashbook,
  });

  assert.ok(editRes);
  assert.equal(editRes.updatedFertilization?.fertilizer_cost_idr, 800_000);
  assert.equal(editRes.updatedFertilization?.labor_cost_idr, 150_000);
  assert.equal(editRes.updatedFertilization?.date, '2026-04-05');
  assert.equal(editRes.siblingUpdatedCashEntry?.date, '2026-04-05');

  // Delete labor entry -> zeroes labor_cost_idr while keeping FertilizationLog
  const delLabor = syncCashbookDelete({
    entryId: 'csh-fl-frt-1',
    harvests: [],
    fertilizations: editRes.fertilizations,
    cashbook: editRes.cashbook,
  });

  assert.ok(delLabor);
  assert.equal(delLabor.deletedFertilizationId, null);
  assert.equal(delLabor.updatedFertilization?.labor_cost_idr, 0);
  assert.equal(delLabor.updatedFertilization?.fertilizer_cost_idr, 800_000);

  // Delete remaining material entry -> removes FertilizationLog completely
  const delMaterial = syncCashbookDelete({
    entryId: 'csh-f-frt-1',
    harvests: [],
    fertilizations: delLabor.fertilizations,
    cashbook: delLabor.cashbook,
  });

  assert.ok(delMaterial);
  assert.equal(delMaterial.deletedFertilizationId, 'frt-1');
  assert.equal(delMaterial.fertilizations.length, 0);
});

test('recomputeBlockHarvestRotations sorts out-of-order harvest dates cleanly', () => {
  const harvests: HarvestLog[] = [
    {
      id: 'hrv-b',
      block_id: 'blk-1',
      date: '2026-05-20',
      bunches_count: 10,
      total_weight_kg: 200,
      price_per_kg_idr: 2500,
      bjr: 20,
      rotation_days: null,
      gross_revenue_idr: 500_000,
    },
    {
      id: 'hrv-a',
      block_id: 'blk-1',
      date: '2026-05-05',
      bunches_count: 10,
      total_weight_kg: 200,
      price_per_kg_idr: 2500,
      bjr: 20,
      rotation_days: null,
      gross_revenue_idr: 500_000,
    },
  ];
  const res = recomputeBlockHarvestRotations(harvests, 'blk-1');
  assert.equal(res.harvests.find((h) => h.id === 'hrv-a')?.rotation_days, null);
  assert.equal(res.harvests.find((h) => h.id === 'hrv-b')?.rotation_days, 15);
});

test('sortOutboxItemsForFlush orders block create -> parent create -> cashbook create -> update -> delete', () => {
  const unordered = [
    {
      id: 'ob-del',
      entity_type: 'cashbook' as const,
      action: 'delete' as const,
      payload_id: 'csh-1',
      summary: 'del',
      created_at: '2026-12-06T10:05:00Z',
      status: 'pending' as const,
    },
    {
      id: 'ob-upd',
      entity_type: 'cashbook' as const,
      action: 'update' as const,
      payload_id: 'csh-2',
      summary: 'upd',
      created_at: '2026-12-06T10:04:00Z',
      status: 'pending' as const,
    },
    {
      id: 'ob-hrv',
      entity_type: 'harvest' as const,
      action: 'create' as const,
      payload_id: 'hrv-1',
      summary: 'hrv',
      created_at: '2026-12-06T10:02:00Z',
      status: 'pending' as const,
    },
    {
      id: 'ob-blk',
      entity_type: 'block' as const,
      action: 'create' as const,
      payload_id: 'blk-1',
      summary: 'blk',
      created_at: '2026-12-06T10:01:00Z',
      status: 'pending' as const,
    },
    {
      id: 'ob-csh',
      entity_type: 'cashbook' as const,
      action: 'create' as const,
      payload_id: 'csh-2',
      summary: 'csh',
      created_at: '2026-12-06T10:03:00Z',
      status: 'pending' as const,
    },
  ];
  const ordered = sortOutboxItemsForFlush(unordered);
  assert.deepEqual(
    ordered.map((o) => o.id),
    ['ob-blk', 'ob-hrv', 'ob-csh', 'ob-upd', 'ob-del']
  );
});

test('sortOutboxItemsForFlush orders diagnostic:delete before block:delete', () => {
  const unordered = [
    {
      id: 'ob-blk-del',
      entity_type: 'block' as const,
      action: 'delete' as const,
      payload_id: 'blk-1',
      summary: 'delete block',
      created_at: '2026-12-06T10:01:00Z',
      status: 'pending' as const,
    },
    {
      id: 'ob-diag-del',
      entity_type: 'diagnostic' as const,
      action: 'delete' as const,
      payload_id: 'diag-1',
      summary: 'delete diag',
      created_at: '2026-12-06T10:02:00Z',
      status: 'pending' as const,
    },
    {
      id: 'ob-blk-create',
      entity_type: 'block' as const,
      action: 'create' as const,
      payload_id: 'blk-2',
      summary: 'create block',
      created_at: '2026-12-06T10:03:00Z',
      status: 'pending' as const,
    },
  ];
  const ordered = sortOutboxItemsForFlush(unordered);
  assert.equal(ordered[0].id, 'ob-blk-create');
  assert.ok(
    ordered.findIndex((o) => o.id === 'ob-diag-del') <
      ordered.findIndex((o) => o.id === 'ob-blk-del'),
    'diagnostic:delete must run before block:delete'
  );
});

test('syncCashbookEdit handles converting fertilization expense to income safely', () => {
  const ferts: FertilizationLog[] = [
    {
      id: 'frt-9',
      block_id: 'blk-1',
      date: '2026-06-01',
      fertilizer_type: 'UREA',
      total_kg: 50,
      sacks_used: 1,
      fertilizer_cost_idr: 300_000,
      labor_cost_idr: 0,
      split_phase: 'Semester 1',
      risk_override_confirmed: false,
    },
  ];
  const cashbook: CashbookEntry[] = [
    {
      id: 'csh-f-frt-9',
      block_id: 'blk-1',
      date: '2026-06-01',
      type: 'expense',
      category: 'fertilizer',
      description: 'Pupuk Urea',
      amount_idr: 300_000,
      linked_ref_id: 'frt-9',
    },
  ];
  const res = syncCashbookEdit({
    entryId: 'csh-f-frt-9',
    updates: {
      date: '2026-06-01',
      type: 'income',
      category: 'harvest',
      description: 'Retur Pupuk',
      amount_idr: 300_000,
    },
    harvests: [],
    fertilizations: ferts,
    cashbook,
  });
  assert.ok(res);
  assert.equal(res.updatedEntry.linked_ref_id, undefined);
  assert.equal(res.deletedFertilizationId, 'frt-9');
  assert.equal(res.fertilizations.length, 0);
});

test('syncHarvestEdit and syncHarvestDelete recalculate sorting deduction revenue, BJR, rotation, and linked cashbook', () => {
  const harvests: HarvestLog[] = [
    {
      id: 'hrv-a',
      block_id: 'blk-1',
      date: '2026-06-01',
      bunches_count: 50,
      total_weight_kg: 1000,
      price_per_kg_idr: 2500,
      bjr: 20,
      rotation_days: null,
      gross_revenue_idr: 2_500_000,
    },
    {
      id: 'hrv-b',
      block_id: 'blk-1',
      date: '2026-06-15',
      bunches_count: 60,
      total_weight_kg: 1200,
      price_per_kg_idr: 2500,
      bjr: 20,
      rotation_days: 14,
      gross_revenue_idr: 3_000_000,
    },
  ];
  const cashbook: CashbookEntry[] = [
    {
      id: 'csh-a',
      block_id: 'blk-1',
      date: '2026-06-01',
      type: 'income',
      category: 'harvest',
      description: 'Panen TBS',
      amount_idr: 2_500_000,
      linked_ref_id: 'hrv-a',
    },
    {
      id: 'csh-b',
      block_id: 'blk-1',
      date: '2026-06-15',
      type: 'income',
      category: 'harvest',
      description: 'Panen TBS 2',
      amount_idr: 3_000_000,
      linked_ref_id: 'hrv-b',
    },
  ];

  // Edit hrv-b with 100 kg sorting deduction and 40 kg loose fruit
  const editRes = syncHarvestEdit({
    harvestId: 'hrv-b',
    updates: {
      date: '2026-06-18',
      bunches_count: 50,
      total_weight_kg: 1100,
      sorting_deduction_kg: 100,
      loose_fruit_kg: 40,
      price_per_kg_idr: 2800,
      notes: 'Sortasi normal',
    },
    harvests,
    cashbook,
  });

  assert.ok(editRes);
  assert.equal(editRes.updatedHarvest.bjr, 22);
  assert.equal(editRes.updatedHarvest.sorting_deduction_kg, 100);
  assert.equal(editRes.updatedHarvest.loose_fruit_kg, 40);
  assert.equal(editRes.updatedHarvest.gross_revenue_idr, 2_800_000); // (1100 - 100) * 2800
  assert.equal(editRes.updatedHarvest.rotation_days, 17);
  assert.equal(editRes.updatedCashEntry?.amount_idr, 2_800_000);
  assert.equal(editRes.updatedCashEntry?.date, '2026-06-18');

  // Delete hrv-a -> hrv-b rotation resets to null and csh-a is removed
  const delRes = syncHarvestDelete({
    harvestId: 'hrv-a',
    harvests: editRes.harvests,
    cashbook: editRes.cashbook,
  });
  assert.ok(delRes);
  assert.equal(delRes.harvests.length, 1);
  assert.equal(delRes.harvests[0].rotation_days, null);
  assert.deepEqual(delRes.deletedCashIds, ['csh-a']);
});

test('syncFertilizationEdit and syncFertilizationDelete synchronize material + labor cashbook entries', () => {
  const fertilizations: FertilizationLog[] = [
    {
      id: 'frt-x',
      block_id: 'blk-1',
      date: '2026-07-01',
      fertilizer_type: 'UREA',
      total_kg: 100,
      sacks_used: 2,
      fertilizer_cost_idr: 600_000,
      labor_cost_idr: 0,
      split_phase: 'Aplikasi 1',
      risk_override_confirmed: false,
    },
  ];
  const cashbook: CashbookEntry[] = [
    {
      id: 'csh-f-frt-x',
      block_id: 'blk-1',
      date: '2026-07-01',
      type: 'expense',
      category: 'fertilizer',
      description: 'Pupuk Urea',
      amount_idr: 600_000,
      linked_ref_id: 'frt-x',
    },
  ];

  // Edit fert cost to 0 and add labor cost 200_000 -> deletes csh-f-frt-x and creates csh-fl-frt-x
  const editRes = syncFertilizationEdit({
    fertId: 'frt-x',
    updates: {
      date: '2026-07-03',
      fertilizer_type: 'ZA',
      total_kg: 150,
      sacks_used: 3,
      fertilizer_cost_idr: 0,
      labor_cost_idr: 200_000,
      split_phase: 'Aplikasi 2',
      risk_override_confirmed: true,
      notes: 'Koreksi jenis pupuk',
    },
    fertilizations,
    cashbook,
    fertilizerLabel: 'ZA (21% N)',
  });

  assert.ok(editRes);
  assert.equal(editRes.updatedFert.fertilizer_type, 'ZA');
  assert.deepEqual(editRes.deletedCashIds, ['csh-f-frt-x']);
  assert.equal(editRes.createdCashEntries.length, 1);
  assert.equal(editRes.createdCashEntries[0].id, 'csh-fl-frt-x');
  assert.equal(editRes.createdCashEntries[0].amount_idr, 200_000);

  const delRes = syncFertilizationDelete({
    fertId: 'frt-x',
    fertilizations: editRes.fertilizations,
    cashbook: editRes.cashbook,
  });
  assert.ok(delRes);
  assert.equal(delRes.fertilizations.length, 0);
  assert.deepEqual(delRes.deletedCashIds, ['csh-fl-frt-x']);
});
