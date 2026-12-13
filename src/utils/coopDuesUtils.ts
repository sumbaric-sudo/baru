import type { CoopDuesRecord, CoopDuesStatus } from '../types/agronomy';
import type { ManagedUserRecord } from './approvalUtils';
import { escapeCsvCell, formatIdr } from './farmMetrics';
import { isValidIsoDate } from './formHelpers';

export const MONTH_SHORT_NAMES_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
] as const;

export const MONTH_FULL_NAMES_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
] as const;

export const DEFAULT_COOP_MONTHLY_AMOUNT_IDR = 25000;
export const DEFAULT_COOP_DUE_DAY = 10;

export type DuesCellVisualState = 'paid' | 'overdue' | 'upcoming';

export interface DuesMatrixCell {
  month: number;
  monthLabel: string;
  monthFullLabel: string;
  state: DuesCellVisualState;
  status: CoopDuesStatus;
  amountIdr: number;
  paidDate: string | null;
  notes: string | null;
  recordId: string;
}

export interface MemberDuesRow {
  user: ManagedUserRecord;
  memberName: string;
  villageName: string;
  farmerGroup: string;
  cells: DuesMatrixCell[];
  paidMonthsCount: number;
  overdueMonths: number[];
  totalPaidYearIdr: number;
  isArrears: boolean;
  activeMonthState: DuesCellVisualState;
  activeMonthPaidAmountIdr: number;
}

export interface CoopDuesSummary {
  year: number;
  activeMonth: number;
  totalMembers: number;
  paidActiveMonthCount: number;
  unpaidActiveMonthCount: number;
  arrearsMembersCount: number;
  suspendedMembersCount: number;
  totalCollectedYearIdr: number;
  totalCollectedActiveMonthIdr: number;
  expectedActiveMonthIdr: number;
}

export type DuesLedgerFilter = 'ALL' | 'arrears' | 'paid_active' | 'unpaid_active' | 'suspended';

export function makeDuesDocId(year: number, month: number, uid: string): string {
  const safeYear = Math.min(2100, Math.max(2020, Math.round(year)));
  const safeMonth = Math.min(12, Math.max(1, Math.round(month)));
  const cleanUid = uid.replace(/[^a-zA-Z0-9_-]/g, '-');
  return `${safeYear}_${String(safeMonth).padStart(2, '0')}_${cleanUid}`.slice(0, 128);
}

export function isMonthDueYet(
  year: number,
  month: number,
  currentYear: number,
  currentMonth: number
): boolean {
  if (year < currentYear) return true;
  if (year > currentYear) return false;
  return month <= currentMonth;
}

export function validateDuesEntryInput(params: {
  status: CoopDuesStatus;
  amountRaw: number;
  paidDateRaw: string;
}): { ok: boolean; error?: string; amountIdr: number; paidDate: string | null } {
  if (!Number.isFinite(params.amountRaw) || params.amountRaw < 0 || params.amountRaw > 100000000) {
    return {
      ok: false,
      error: 'Nominal iuran harus berupa angka antara Rp 0 hingga Rp 100.000.000.',
      amountIdr: 0,
      paidDate: null,
    };
  }
  const cleanAmount = Math.round(params.amountRaw);
  if (params.status === 'paid') {
    if (cleanAmount <= 0) {
      return {
        ok: false,
        error: 'Masukkan nominal iuran lebih dari Rp 0 untuk status Lunas.',
        amountIdr: 0,
        paidDate: null,
      };
    }
    const trimmedDate = params.paidDateRaw.trim();
    if (!isValidIsoDate(trimmedDate)) {
      return {
        ok: false,
        error: 'Tanggal bayar wajib diisi dengan format tanggal kalender yang valid.',
        amountIdr: cleanAmount,
        paidDate: null,
      };
    }
    return { ok: true, amountIdr: cleanAmount, paidDate: trimmedDate };
  }

  return {
    ok: true,
    amountIdr: cleanAmount,
    paidDate: null,
  };
}

export function buildAnnualDuesMatrix(params: {
  users: ManagedUserRecord[];
  records: CoopDuesRecord[];
  year: number;
  activeMonth: number;
  currentYear?: number;
  currentMonth?: number;
  defaultAmountIdr?: number;
}): { rows: MemberDuesRow[]; summary: CoopDuesSummary } {
  const now = new Date();
  const currentYear = params.currentYear ?? now.getFullYear();
  const currentMonth = params.currentMonth ?? now.getMonth() + 1;
  const activeMonth = Math.min(12, Math.max(1, Math.round(params.activeMonth)));
  const defaultAmount = Math.max(
    0,
    Math.round(params.defaultAmountIdr ?? DEFAULT_COOP_MONTHLY_AMOUNT_IDR)
  );

  // Cooperative members are active or suspended farmers (exclude pending applicants, rejected, and researchers)
  const memberUsers = params.users.filter(
    (u) =>
      u.role !== 'researcher' &&
      (u.approvalStatus === 'approved' || u.approvalStatus === 'suspended')
  );

  const recordMap = new Map<string, CoopDuesRecord>();
  for (const rec of params.records) {
    if (rec.year !== params.year) continue;
    recordMap.set(makeDuesDocId(rec.year, rec.month, rec.uid), rec);
  }

  const rows: MemberDuesRow[] = memberUsers.map((user) => {
    const cells: DuesMatrixCell[] = [];
    let paidMonthsCount = 0;
    const overdueMonths: number[] = [];
    let totalPaidYearIdr = 0;

    for (let month = 1; month <= 12; month++) {
      const recordId = makeDuesDocId(params.year, month, user.uid);
      const existing = recordMap.get(recordId);
      const isPaid = existing?.status === 'paid';
      const due = isMonthDueYet(params.year, month, currentYear, currentMonth);
      const state: DuesCellVisualState = isPaid ? 'paid' : due ? 'overdue' : 'upcoming';
      const amountIdr = isPaid ? Math.max(0, Math.round(existing?.amount_idr ?? defaultAmount)) : 0;

      if (isPaid) {
        paidMonthsCount++;
        totalPaidYearIdr += amountIdr;
      } else if (due) {
        overdueMonths.push(month);
      }

      cells.push({
        month,
        monthLabel: MONTH_SHORT_NAMES_ID[month - 1],
        monthFullLabel: MONTH_FULL_NAMES_ID[month - 1],
        state,
        status: isPaid ? 'paid' : 'unpaid',
        amountIdr,
        paidDate: isPaid ? existing?.paid_date ?? null : null,
        notes: existing?.notes ?? null,
        recordId,
      });
    }

    const activeCell = cells[activeMonth - 1];
    return {
      user,
      memberName: (user.fullName || user.displayName || 'Anggota').trim(),
      villageName: (user.villageName || '-').trim(),
      farmerGroup: (user.farmerGroup || '-').trim(),
      cells,
      paidMonthsCount,
      overdueMonths,
      totalPaidYearIdr,
      isArrears: overdueMonths.length > 0,
      activeMonthState: activeCell.state,
      activeMonthPaidAmountIdr: activeCell.amountIdr,
    };
  });

  rows.sort((a, b) => {
    // Suspended first, then arrears count desc, then alphabetical
    if (a.user.approvalStatus !== b.user.approvalStatus) {
      if (a.user.approvalStatus === 'suspended') return -1;
      if (b.user.approvalStatus === 'suspended') return 1;
    }
    if (a.overdueMonths.length !== b.overdueMonths.length) {
      return b.overdueMonths.length - a.overdueMonths.length;
    }
    return a.memberName.localeCompare(b.memberName, 'id-ID');
  });

  const paidActiveMonthCount = rows.filter((r) => r.activeMonthState === 'paid').length;
  const unpaidActiveMonthCount = rows.length - paidActiveMonthCount;
  const arrearsMembersCount = rows.filter((r) => r.isArrears).length;
  const suspendedMembersCount = rows.filter((r) => r.user.approvalStatus === 'suspended').length;
  const totalCollectedYearIdr = rows.reduce((sum, r) => sum + r.totalPaidYearIdr, 0);
  const totalCollectedActiveMonthIdr = rows.reduce(
    (sum, r) => sum + r.activeMonthPaidAmountIdr,
    0
  );

  return {
    rows,
    summary: {
      year: params.year,
      activeMonth,
      totalMembers: rows.length,
      paidActiveMonthCount,
      unpaidActiveMonthCount,
      arrearsMembersCount,
      suspendedMembersCount,
      totalCollectedYearIdr,
      totalCollectedActiveMonthIdr,
      expectedActiveMonthIdr: rows.length * defaultAmount,
    },
  };
}

export interface MemberDuesOverview {
  year: number;
  cells: DuesMatrixCell[];
  paidMonthsCount: number;
  overdueMonths: number[];
  totalPaidYearIdr: number;
  isArrears: boolean;
}

export function buildMemberDuesOverview(params: {
  uid: string;
  records: CoopDuesRecord[];
  year: number;
  currentYear?: number;
  currentMonth?: number;
  defaultAmountIdr?: number;
}): MemberDuesOverview {
  const now = new Date();
  const currentYear = params.currentYear ?? now.getFullYear();
  const currentMonth = params.currentMonth ?? now.getMonth() + 1;
  const defaultAmount = Math.max(
    0,
    Math.round(params.defaultAmountIdr ?? DEFAULT_COOP_MONTHLY_AMOUNT_IDR)
  );

  const recordMap = new Map<string, CoopDuesRecord>();
  for (const rec of params.records) {
    if (rec.uid !== params.uid || rec.year !== params.year) continue;
    recordMap.set(makeDuesDocId(rec.year, rec.month, rec.uid), rec);
  }

  const cells: DuesMatrixCell[] = [];
  let paidMonthsCount = 0;
  const overdueMonths: number[] = [];
  let totalPaidYearIdr = 0;

  for (let month = 1; month <= 12; month++) {
    const recordId = makeDuesDocId(params.year, month, params.uid);
    const existing = recordMap.get(recordId);
    const isPaid = existing?.status === 'paid';
    const due = isMonthDueYet(params.year, month, currentYear, currentMonth);
    const state: DuesCellVisualState = isPaid ? 'paid' : due ? 'overdue' : 'upcoming';
    const amountIdr = isPaid ? Math.max(0, Math.round(existing?.amount_idr ?? defaultAmount)) : 0;

    if (isPaid) {
      paidMonthsCount++;
      totalPaidYearIdr += amountIdr;
    } else if (due) {
      overdueMonths.push(month);
    }

    cells.push({
      month,
      monthLabel: MONTH_SHORT_NAMES_ID[month - 1],
      monthFullLabel: MONTH_FULL_NAMES_ID[month - 1],
      state,
      status: isPaid ? 'paid' : 'unpaid',
      amountIdr,
      paidDate: isPaid ? existing?.paid_date ?? null : null,
      notes: existing?.notes ?? null,
      recordId,
    });
  }

  return {
    year: params.year,
    cells,
    paidMonthsCount,
    overdueMonths,
    totalPaidYearIdr,
    isArrears: overdueMonths.length > 0,
  };
}

export function filterDuesMatrixRows(
  rows: MemberDuesRow[],
  filter: DuesLedgerFilter,
  searchQuery: string,
  groupFilter: string = 'ALL'
): MemberDuesRow[] {
  const q = searchQuery.trim().toLowerCase();
  return rows.filter((row) => {
    if (filter === 'arrears' && !row.isArrears) return false;
    if (filter === 'paid_active' && row.activeMonthState !== 'paid') return false;
    if (filter === 'unpaid_active' && row.activeMonthState === 'paid') return false;
    if (filter === 'suspended' && row.user.approvalStatus !== 'suspended') return false;

    if (groupFilter !== 'ALL' && row.farmerGroup !== groupFilter) return false;

    if (!q) return true;
    const haystack = [
      row.memberName,
      row.user.displayName,
      row.user.email ?? '',
      row.villageName,
      row.farmerGroup,
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });
}

export function formatArrearsFreezeReason(
  overdueMonths: number[],
  year: number,
  customNote?: string | null
): string {
  const trimmedCustom = (customNote ?? '').trim();
  if (trimmedCustom) {
    return trimmedCustom.slice(0, 240);
  }
  if (overdueMonths.length === 0) {
    return `Akses dibekukan sementara menunggu pelunasan iuran kas bulanan koperasi/kelompok tani tahun ${year} sesuai AD/ART.`;
  }
  const labels = overdueMonths
    .slice(0, 6)
    .map((m) => MONTH_SHORT_NAMES_ID[Math.min(11, Math.max(0, m - 1))]);
  const suffix = overdueMonths.length > 6 ? ` (+${overdueMonths.length - 6} bln)` : '';
  return `Menunggak iuran kas ${year} (${labels.join(', ')}${suffix}) sesuai AD/ART koperasi/kelompok tani. Data aman & aktif lagi setelah lunas.`.slice(
    0,
    240
  );
}

export function generateCoopDuesCsv(
  rows: MemberDuesRow[],
  summary: CoopDuesSummary,
  coopName?: string | null
): string {
  const lines: string[] = [];
  const title = coopName?.trim()
    ? `BUKU IURAN KAS BULANAN - ${coopName.trim()} (${summary.year})`
    : `BUKU IURAN KAS BULANAN ANGGOTA (${summary.year})`;
  lines.push(
    [
      escapeCsvCell(title),
      escapeCsvCell(`Total Terkumpul ${summary.year}: ${formatIdr(summary.totalCollectedYearIdr)}`),
      escapeCsvCell(
        `Lunas ${MONTH_FULL_NAMES_ID[summary.activeMonth - 1]}: ${summary.paidActiveMonthCount}/${summary.totalMembers}`
      ),
    ].join(',')
  );

  const headers = [
    'Nama_Anggota',
    'Email',
    'Desa',
    'Kelompok_Tani',
    'Status_Akun',
    ...MONTH_SHORT_NAMES_ID.map((m) => `${m}_${summary.year}`),
    'Bulan_Lunas',
    'Bulan_Menunggak',
    'Total_Terbayar_IDR',
  ];
  lines.push(headers.join(','));

  for (const row of rows) {
    const accountLabel = row.user.approvalStatus === 'suspended' ? 'Dibekukan' : 'Aktif';
    const monthCells = row.cells.map((c) => {
      if (c.state === 'paid') {
        return c.paidDate ? `Lunas (${c.amountIdr} · ${c.paidDate})` : `Lunas (${c.amountIdr})`;
      }
      return c.state === 'overdue' ? 'Menunggak' : 'Belum Jatuh Tempo';
    });

    const csvRow = [
      row.memberName,
      row.user.email ?? '-',
      row.villageName,
      row.farmerGroup,
      accountLabel,
      ...monthCells,
      row.paidMonthsCount,
      row.overdueMonths.length,
      row.totalPaidYearIdr,
    ];
    lines.push(csvRow.map(escapeCsvCell).join(','));
  }

  return `\uFEFF${lines.join('\n')}`;
}
