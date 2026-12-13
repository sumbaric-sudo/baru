import test from 'node:test';
import assert from 'node:assert/strict';
import type { CoopDuesRecord } from '../types/agronomy';
import type { ManagedUserRecord } from './approvalUtils';
import {
  buildAnnualDuesMatrix,
  buildMemberDuesOverview,
  filterDuesMatrixRows,
  formatArrearsFreezeReason,
  generateCoopDuesCsv,
  makeDuesDocId,
  validateDuesEntryInput,
} from './coopDuesUtils';

const SAMPLE_USERS: ManagedUserRecord[] = [
  {
    uid: 'u-budi',
    displayName: 'Budi Santoso',
    fullName: 'Budi Santoso',
    email: 'budi@example.com',
    villageName: 'Sukamaju',
    farmerGroup: 'KT-01',
    role: 'farmer',
    approvalStatus: 'approved',
  },
  {
    uid: 'u-siti',
    displayName: 'Siti Aminah',
    fullName: 'Siti Aminah',
    email: 'siti@example.com',
    villageName: 'Sukamaju',
    farmerGroup: 'KT-02',
    role: 'farmer',
    approvalStatus: 'suspended',
    rejectionReason: 'Menunggak Jan-Feb',
  },
  {
    uid: 'u-pending',
    displayName: 'Calon Anggota',
    email: 'pending@example.com',
    role: 'farmer',
    approvalStatus: 'pending',
  },
  {
    uid: 'u-admin',
    displayName: 'Admin Utama',
    email: 'admin@example.com',
    role: 'researcher',
    approvalStatus: 'approved',
  },
];

test('makeDuesDocId produces deterministic Firestore-safe IDs', () => {
  assert.equal(makeDuesDocId(2026, 3, 'user_abc-123'), '2026_03_user_abc-123');
  assert.equal(makeDuesDocId(2026, 12, 'u/1'), '2026_12_u-1');
});

test('validateDuesEntryInput enforces positive amount and valid calendar date when paid', () => {
  const invalidZero = validateDuesEntryInput({
    status: 'paid',
    amountRaw: 0,
    paidDateRaw: '2026-03-10',
  });
  assert.equal(invalidZero.ok, false);

  const invalidDate = validateDuesEntryInput({
    status: 'paid',
    amountRaw: 25000,
    paidDateRaw: '2026-02-30',
  });
  assert.equal(invalidDate.ok, false);

  const validPaid = validateDuesEntryInput({
    status: 'paid',
    amountRaw: 30000,
    paidDateRaw: '2026-03-10',
  });
  assert.equal(validPaid.ok, true);
  assert.equal(validPaid.amountIdr, 30000);
  assert.equal(validPaid.paidDate, '2026-03-10');

  const validUnpaid = validateDuesEntryInput({
    status: 'unpaid',
    amountRaw: 0,
    paidDateRaw: '',
  });
  assert.equal(validUnpaid.ok, true);
  assert.equal(validUnpaid.paidDate, null);
});

test('buildAnnualDuesMatrix aggregates Jan-Des payments, overdue months, and totals', () => {
  const records: CoopDuesRecord[] = [
    {
      id: makeDuesDocId(2026, 1, 'u-budi'),
      uid: 'u-budi',
      year: 2026,
      month: 1,
      status: 'paid',
      amount_idr: 25000,
      paid_date: '2026-01-08',
      recorded_by: 'u-admin',
    },
    {
      id: makeDuesDocId(2026, 2, 'u-budi'),
      uid: 'u-budi',
      year: 2026,
      month: 2,
      status: 'paid',
      amount_idr: 25000,
      paid_date: '2026-02-09',
      recorded_by: 'u-admin',
    },
    {
      id: makeDuesDocId(2026, 3, 'u-budi'),
      uid: 'u-budi',
      year: 2026,
      month: 3,
      status: 'paid',
      amount_idr: 30000,
      paid_date: '2026-03-05',
      recorded_by: 'u-admin',
    },
  ];

  const { rows, summary } = buildAnnualDuesMatrix({
    users: SAMPLE_USERS,
    records,
    year: 2026,
    activeMonth: 3,
    currentYear: 2026,
    currentMonth: 3,
    defaultAmountIdr: 25000,
  });

  // Excludes pending & researcher accounts
  assert.equal(rows.length, 2);
  assert.equal(summary.totalMembers, 2);
  assert.equal(summary.paidActiveMonthCount, 1);
  assert.equal(summary.unpaidActiveMonthCount, 1);
  assert.equal(summary.suspendedMembersCount, 1);
  assert.equal(summary.arrearsMembersCount, 1);
  assert.equal(summary.totalCollectedYearIdr, 80000);
  assert.equal(summary.totalCollectedActiveMonthIdr, 30000);

  const budiRow = rows.find((r) => r.user.uid === 'u-budi')!;
  const sitiRow = rows.find((r) => r.user.uid === 'u-siti')!;
  assert.equal(budiRow.isArrears, false);
  assert.equal(budiRow.paidMonthsCount, 3);
  assert.equal(budiRow.cells[3].state, 'upcoming'); // April not due yet in March
  assert.deepEqual(sitiRow.overdueMonths, [1, 2, 3]);
  assert.equal(sitiRow.isArrears, true);
});

test('filterDuesMatrixRows filters by arrears, paid_active, suspended, group, and query', () => {
  const { rows } = buildAnnualDuesMatrix({
    users: SAMPLE_USERS,
    records: [
      {
        id: makeDuesDocId(2026, 1, 'u-budi'),
        uid: 'u-budi',
        year: 2026,
        month: 1,
        status: 'paid',
        amount_idr: 25000,
        paid_date: '2026-01-05',
        recorded_by: 'u-admin',
      },
    ],
    year: 2026,
    activeMonth: 1,
    currentYear: 2026,
    currentMonth: 1,
  });

  assert.equal(filterDuesMatrixRows(rows, 'arrears', '').length, 1);
  assert.equal(filterDuesMatrixRows(rows, 'paid_active', '').length, 1);
  assert.equal(filterDuesMatrixRows(rows, 'suspended', '').length, 1);
  assert.equal(filterDuesMatrixRows(rows, 'ALL', 'siti', 'KT-02').length, 1);
  assert.equal(filterDuesMatrixRows(rows, 'ALL', 'siti', 'KT-01').length, 0);
});

test('formatArrearsFreezeReason and generateCoopDuesCsv format cleanly and neutralize formulas', () => {
  const reason = formatArrearsFreezeReason([1, 2, 3], 2026);
  assert.match(reason, /Jan, Feb, Mar/);
  assert.match(reason, /2026/);

  const injectionUsers: ManagedUserRecord[] = [
    {
      uid: 'u-inj',
      displayName: '=CMD()',
      fullName: '=HYPERLINK("http://evil")',
      email: 'inj@example.com',
      villageName: 'Sukamaju',
      farmerGroup: 'KT-01',
      role: 'farmer',
      approvalStatus: 'approved',
    },
  ];
  const { rows, summary } = buildAnnualDuesMatrix({
    users: injectionUsers,
    records: [],
    year: 2026,
    activeMonth: 1,
    currentYear: 2026,
    currentMonth: 1,
  });
  const csv = generateCoopDuesCsv(rows, summary, 'Koperasi Sawit Jaya');
  assert.ok(csv.startsWith('\uFEFF'));
  assert.ok(csv.includes("'=HYPERLINK("), 'Must neutralize spreadsheet formula injection');
});

test('buildMemberDuesOverview filters strictly by member uid and year and computes counts and total', () => {
  const records: CoopDuesRecord[] = [
    {
      id: makeDuesDocId(2026, 1, 'u-budi'),
      uid: 'u-budi',
      year: 2026,
      month: 1,
      status: 'paid',
      amount_idr: 25000,
      paid_date: '2026-01-06',
      recorded_by: 'u-admin',
    },
    {
      id: makeDuesDocId(2026, 2, 'u-budi'),
      uid: 'u-budi',
      year: 2026,
      month: 2,
      status: 'paid',
      amount_idr: 30000,
      paid_date: '2026-02-07',
      recorded_by: 'u-admin',
    },
    {
      id: makeDuesDocId(2026, 3, 'u-siti'),
      uid: 'u-siti',
      year: 2026,
      month: 3,
      status: 'paid',
      amount_idr: 25000,
      paid_date: '2026-03-04',
      recorded_by: 'u-admin',
    },
    {
      id: makeDuesDocId(2025, 12, 'u-budi'),
      uid: 'u-budi',
      year: 2025,
      month: 12,
      status: 'paid',
      amount_idr: 20000,
      paid_date: '2025-12-08',
      recorded_by: 'u-admin',
    },
  ];

  const overview = buildMemberDuesOverview({
    uid: 'u-budi',
    records,
    year: 2026,
    currentYear: 2026,
    currentMonth: 4,
    defaultAmountIdr: 25000,
  });

  assert.equal(overview.cells.length, 12);
  assert.equal(overview.paidMonthsCount, 2);
  assert.deepEqual(overview.overdueMonths, [3, 4]);
  assert.equal(overview.isArrears, true);
  assert.equal(overview.totalPaidYearIdr, 55000);
  assert.equal(overview.cells[0].state, 'paid');
  assert.equal(overview.cells[2].state, 'overdue');
  assert.equal(overview.cells[4].state, 'upcoming');
});
