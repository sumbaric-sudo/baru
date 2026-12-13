import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getLocalIsoDate,
  isValidIsoDate,
  parseLocaleNumber,
  round2,
} from './formHelpers';
import {
  buildFirestoreCashbookPayload,
  buildFirestoreFertilizationPayload,
  buildFirestoreHarvestPayload,
} from '../firebase/blueprintValidation';

test('getLocalIsoDate formats YYYY-MM-DD in local time without UTC shift', () => {
  const sample = new Date(2026, 4, 9, 0, 15, 0); // May 9, 2026 00:15 local
  assert.equal(getLocalIsoDate(sample), '2026-05-09');
});

test('isValidIsoDate validates format and calendar bounds including leap years', () => {
  assert.equal(isValidIsoDate('2026-05-09'), true);
  assert.equal(isValidIsoDate('2024-02-29'), true);
  assert.equal(isValidIsoDate('2026-02-29'), false);
  assert.equal(isValidIsoDate('2026-02-30'), false);
  assert.equal(isValidIsoDate('2026-13-01'), false);
  assert.equal(isValidIsoDate('2026-00-10'), false);
  assert.equal(isValidIsoDate('09-05-2026'), false);
  assert.equal(isValidIsoDate(''), false);
});

test('parseLocaleNumber handles empty strings, Indonesian commas, and invalid inputs safely', () => {
  assert.equal(Number.isNaN(parseLocaleNumber('')), true);
  assert.equal(Number.isNaN(parseLocaleNumber('   ')), true);
  assert.equal(Number.isNaN(parseLocaleNumber(null)), true);
  assert.equal(Number.isNaN(parseLocaleNumber('abc')), true);
  assert.equal(parseLocaleNumber('12,5'), 12.5);
  assert.equal(parseLocaleNumber('0,5'), 0.5);
  assert.equal(parseLocaleNumber('1.500,25'), 1500.25);
  assert.equal(parseLocaleNumber('1.500.000'), 1500000);
  assert.equal(parseLocaleNumber('2.5'), 2.5);
  assert.equal(parseLocaleNumber('2850'), 2850);
  assert.equal(parseLocaleNumber(15500), 15500);
});

test('round2 rounds floating-point values cleanly to 2 decimal places', () => {
  assert.equal(round2(0.1 + 0.2), 0.3);
  assert.equal(round2(1.005), 1.01);
  assert.equal(round2(Number.NaN), 0);
});

test('buildFirestoreHarvestPayload preserves realistic round/decimal harvest entries', () => {
  const payload = buildFirestoreHarvestPayload(
    {
      id: 'harv-1',
      block_id: 'blk-1',
      date: '2026-05-09',
      bunches_count: 145,
      total_weight_kg: 1850.5,
      price_per_kg_idr: 2850,
      bjr: 12.76,
      rotation_days: 14,
      gross_revenue_idr: 5273925,
      notes: 'Panen normal',
    },
    'user_123'
  );

  assert.equal(payload.date, '2026-05-09');
  assert.equal(payload.total_weight_kg, 1850.5);
  assert.equal(payload.price_per_kg_idr, 2850);
  assert.equal(payload.gross_revenue_idr, 5273925);
});

test('buildFirestoreFertilizationPayload preserves fractional sacks and arbitrary labor cost', () => {
  const payload = buildFirestoreFertilizationPayload(
    {
      id: 'fert-1',
      block_id: 'blk-1',
      date: '2026-05-09',
      fertilizer_type: 'UREA',
      total_kg: 25,
      sacks_used: 0.5,
      fertilizer_cost_idr: 285000,
      labor_cost_idr: 25000,
      split_phase: 'Aplikasi Semester I (Dosis Penuh)',
      risk_override_confirmed: false,
      notes: 'Aplikasi setengah sak',
    },
    'user_123'
  );

  assert.equal(payload.sacks_used, 0.5);
  assert.equal(payload.total_kg, 25);
  assert.equal(payload.labor_cost_idr, 25000);
});

test('buildFirestoreCashbookPayload preserves exact arbitrary expense amounts without rounding/minimum rejection', () => {
  const payload = buildFirestoreCashbookPayload(
    {
      id: 'cash-1',
      block_id: 'blk-1',
      date: '2026-05-09',
      type: 'expense',
      category: 'harvest_labor',
      description: 'Upah egrek tambahan',
      amount_idr: 15500,
    },
    'user_123'
  );

  assert.equal(payload.amount_idr, 15500);

  const smallPayload = buildFirestoreCashbookPayload(
    {
      id: 'cash-2',
      block_id: 'blk-1',
      date: '2026-02-30', // invalid calendar date falls back to today
      type: 'expense',
      category: 'maintenance',
      description: 'Materai kuitansi',
      amount_idr: 500,
    },
    'user_123'
  );

  assert.equal(smallPayload.amount_idr, 500);
  assert.equal(isValidIsoDate(String(smallPayload.date)), true);
});
