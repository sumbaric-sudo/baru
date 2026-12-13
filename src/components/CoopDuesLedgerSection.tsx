import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Download,
  Loader2,
  PauseCircle,
  RefreshCw,
  Search,
  Settings2,
  ShieldAlert,
  UserCheck,
  X,
} from 'lucide-react';
import type { CoopDuesRecord, CoopDuesStatus, CoopSettings } from '../types/agronomy';
import type { ManagedUserRecord } from '../utils/approvalUtils';
import {
  buildAnnualDuesMatrix,
  DEFAULT_COOP_DUE_DAY,
  DEFAULT_COOP_MONTHLY_AMOUNT_IDR,
  filterDuesMatrixRows,
  formatArrearsFreezeReason,
  generateCoopDuesCsv,
  makeDuesDocId,
  MONTH_FULL_NAMES_ID,
  MONTH_SHORT_NAMES_ID,
  validateDuesEntryInput,
  type DuesLedgerFilter,
  type DuesMatrixCell,
  type MemberDuesRow,
} from '../utils/coopDuesUtils';
import { formatIdr } from '../utils/farmMetrics';
import { getLocalIsoDate, parseLocaleNumber } from '../utils/formHelpers';

interface CoopDuesLedgerSectionProps {
  isFirebaseAdmin: boolean;
  currentAdminUid: string | null;
  users: ManagedUserRecord[];
  duesRecords: CoopDuesRecord[];
  coopSettings: CoopSettings | null;
  selectedYear: number;
  loading: boolean;
  errorMessage: string;
  mutatingUserUid: string | null;
  onChangeYear: (year: number) => void;
  onRefreshLedger: () => void;
  onSaveDuesRecord: (record: CoopDuesRecord) => Promise<void>;
  onSaveCoopSettings: (settings: CoopSettings) => Promise<void>;
  onSuspendUser: (uid: string, reason: string) => Promise<boolean | void>;
  onApproveUser: (uid: string) => Promise<boolean | void>;
}

interface EditingCellState {
  row: MemberDuesRow;
  cell: DuesMatrixCell;
  status: CoopDuesStatus;
  amountText: string;
  paidDate: string;
  notes: string;
  formError: string;
}

export const CoopDuesLedgerSection: React.FC<CoopDuesLedgerSectionProps> = ({
  isFirebaseAdmin,
  currentAdminUid,
  users,
  duesRecords,
  coopSettings,
  selectedYear,
  loading,
  errorMessage,
  mutatingUserUid,
  onChangeYear,
  onRefreshLedger,
  onSaveDuesRecord,
  onSaveCoopSettings,
  onSuspendUser,
  onApproveUser,
}) => {
  const now = useMemo(() => new Date(), []);
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;

  const [activeMonth, setActiveMonth] = useState<number>(currentMonth);
  const [statusFilter, setStatusFilter] = useState<DuesLedgerFilter>('ALL');
  const [groupFilter, setGroupFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const [showSettingsEditor, setShowSettingsEditor] = useState(false);
  const [coopNameInput, setCoopNameInput] = useState('');
  const [defaultAmountInput, setDefaultAmountInput] = useState('');
  const [dueDayInput, setDueDayInput] = useState('');
  const [settingsError, setSettingsError] = useState('');
  const [savingSettings, setSavingSettings] = useState(false);
  const [actionFeedback, setActionFeedback] = useState('');

  const [editingCell, setEditingCell] = useState<EditingCellState | null>(null);
  const [savingCell, setSavingCell] = useState(false);

  const effectiveDefaultAmount =
    coopSettings?.default_monthly_amount_idr ?? DEFAULT_COOP_MONTHLY_AMOUNT_IDR;
  const effectiveDueDay = coopSettings?.due_day_of_month ?? DEFAULT_COOP_DUE_DAY;

  useEffect(() => {
    setCoopNameInput(coopSettings?.coop_name ?? '');
    setDefaultAmountInput(
      coopSettings ? String(coopSettings.default_monthly_amount_idr) : ''
    );
    setDueDayInput(coopSettings ? String(coopSettings.due_day_of_month) : '');
  }, [coopSettings]);

  const { rows, summary } = useMemo(
    () =>
      buildAnnualDuesMatrix({
        users,
        records: duesRecords,
        year: selectedYear,
        activeMonth,
        currentYear,
        currentMonth,
        defaultAmountIdr: effectiveDefaultAmount,
      }),
    [users, duesRecords, selectedYear, activeMonth, currentYear, currentMonth, effectiveDefaultAmount]
  );

  const groupOptions = useMemo(
    () =>
      Array.from(
        new Set(rows.map((r) => r.farmerGroup).filter((g) => g && g !== '-'))
      ).sort((a, b) => a.localeCompare(b, 'id-ID')),
    [rows]
  );

  const filteredRows = useMemo(
    () => filterDuesMatrixRows(rows, statusFilter, searchQuery, groupFilter),
    [rows, statusFilter, searchQuery, groupFilter]
  );

  const yearOptions = useMemo(() => {
    const base = new Set([currentYear - 1, currentYear, currentYear + 1]);
    return Array.from(base).sort((a, b) => a - b);
  }, [currentYear]);

  const openCellEditor = (row: MemberDuesRow, cell: DuesMatrixCell) => {
    setActionFeedback('');
    const initialStatus: CoopDuesStatus = cell.status === 'paid' ? 'paid' : 'paid';
    setEditingCell({
      row,
      cell,
      status: cell.status === 'paid' ? 'paid' : initialStatus,
      amountText:
        cell.status === 'paid' && cell.amountIdr > 0
          ? String(cell.amountIdr)
          : String(effectiveDefaultAmount),
      paidDate: cell.paidDate || getLocalIsoDate(),
      notes: cell.notes || '',
      formError: '',
    });
  };

  const handleSaveCell = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCell || !currentAdminUid || !isFirebaseAdmin) return;
    const parsedAmount = parseLocaleNumber(editingCell.amountText);
    const check = validateDuesEntryInput({
      status: editingCell.status,
      amountRaw: editingCell.status === 'paid' ? parsedAmount : 0,
      paidDateRaw: editingCell.paidDate,
    });
    if (!check.ok) {
      setEditingCell((prev) => (prev ? { ...prev, formError: check.error || 'Input tidak valid.' } : null));
      return;
    }

    setSavingCell(true);
    try {
      const record: CoopDuesRecord = {
        id: makeDuesDocId(selectedYear, editingCell.cell.month, editingCell.row.user.uid),
        uid: editingCell.row.user.uid,
        year: selectedYear,
        month: editingCell.cell.month,
        status: editingCell.status,
        amount_idr: check.amountIdr,
        paid_date: check.paidDate,
        notes: editingCell.notes.trim() || null,
        recorded_by: currentAdminUid,
      };
      await onSaveDuesRecord(record);
      setActionFeedback(
        editingCell.status === 'paid'
          ? `Iuran ${editingCell.cell.monthFullLabel} ${selectedYear} untuk ${editingCell.row.memberName} dicatat Lunas (${formatIdr(check.amountIdr)}).`
          : `Status iuran ${editingCell.cell.monthFullLabel} ${selectedYear} untuk ${editingCell.row.memberName} diubah menjadi Belum Bayar.`
      );
      setEditingCell(null);
    } catch (err) {
      setEditingCell((prev) =>
        prev
          ? {
              ...prev,
              formError:
                err instanceof Error ? err.message : 'Gagal menyimpan status iuran kas.',
            }
          : null
      );
    } finally {
      setSavingCell(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentAdminUid || !isFirebaseAdmin) return;
    setSettingsError('');
    const parsedAmt = parseLocaleNumber(defaultAmountInput);
    const parsedDay = parseLocaleNumber(dueDayInput);

    if (!Number.isFinite(parsedAmt) || parsedAmt < 0 || parsedAmt > 100000000) {
      setSettingsError('Masukkan nominal iuran bulanan standar yang valid (Rp 0 – Rp 100.000.000).');
      return;
    }
    if (!Number.isFinite(parsedDay) || parsedDay < 1 || parsedDay > 28) {
      setSettingsError('Tanggal jatuh tempo bulanan harus antara tanggal 1 sampai 28.');
      return;
    }

    setSavingSettings(true);
    try {
      await onSaveCoopSettings({
        id: 'dues_config',
        default_monthly_amount_idr: Math.round(parsedAmt),
        due_day_of_month: Math.round(parsedDay),
        coop_name: coopNameInput.trim() || null,
        updated_by: currentAdminUid,
      });
      setActionFeedback('Pengaturan iuran kas bulanan koperasi/kelompok tani berhasil disimpan.');
      setShowSettingsEditor(false);
    } catch (err) {
      setSettingsError(
        err instanceof Error ? err.message : 'Gagal menyimpan pengaturan iuran.'
      );
    } finally {
      setSavingSettings(false);
    }
  };

  const handleDownloadCsv = () => {
    const csv = generateCoopDuesCsv(filteredRows, summary, coopSettings?.coop_name);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `buku_iuran_kas_keltan_${selectedYear}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleOneTapFreeze = async (row: MemberDuesRow) => {
    if (!isFirebaseAdmin) return;
    const reason = formatArrearsFreezeReason(row.overdueMonths, selectedYear);
    setActionFeedback('');
    const ok = await onSuspendUser(row.user.uid, reason);
    if (ok !== false) {
      setActionFeedback(
        `Akses ${row.memberName} dibekukan sementara (data kebun tetap tersimpan utuh).`
      );
    }
  };

  const handleOneTapReactivate = async (row: MemberDuesRow) => {
    if (!isFirebaseAdmin) return;
    setActionFeedback('');
    const ok = await onApproveUser(row.user.uid);
    if (ok !== false) {
      setActionFeedback(
        `Akses ${row.memberName} diaktifkan kembali dan langsung melanjutkan dari data kebun terakhirnya.`
      );
    }
  };

  return (
    <div className="space-y-5">
      {!isFirebaseAdmin && (
        <div
          role="alert"
          className="rounded-2xl border border-[#B58328]/60 bg-[#FDF6E7] p-4 flex items-start gap-3 text-xs sm:text-sm text-[#7A5512]"
        >
          <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <strong className="block font-extrabold">
              Akun Google Anda Bukan Admin Terdaftar
            </strong>
            <span>
              Untuk mencatat pembayaran iuran kas bulanan dan membekukan/mengaktifkan akses anggota, masuk menggunakan akun Google Owner/Admin.
            </span>
          </div>
        </div>
      )}

      {/* Top KPI Summary Cards */}
      <section
        aria-label="Rekap Kas Iuran Bulanan Koperasi dan Kelompok Tani"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5"
      >
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-4 sm:p-5">
          <div className="text-xs font-semibold text-slate-500">
            Total Kas Terkumpul ({selectedYear})
          </div>
          <div className="mt-1.5 text-2xl font-extrabold text-[#1B4332] tabular-nums">
            {formatIdr(summary.totalCollectedYearIdr)}
          </div>
          <div className="mt-1.5 text-xs text-slate-600 tabular-nums">
            {MONTH_FULL_NAMES_ID[activeMonth - 1]}:{' '}
            <strong className="text-[#0F172A]">
              {formatIdr(summary.totalCollectedActiveMonthIdr)}
            </strong>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-4 sm:p-5">
          <div className="text-xs font-semibold text-slate-500">
            Lunas Bulan {MONTH_FULL_NAMES_ID[activeMonth - 1]}
          </div>
          <div className="mt-1.5 flex items-baseline gap-1.5 tabular-nums">
            <span className="text-2xl font-extrabold text-[#2D6A4F]">
              {summary.paidActiveMonthCount}
            </span>
            <span className="text-sm font-semibold text-slate-500">
              / {summary.totalMembers} anggota
            </span>
          </div>
          <div className="mt-1.5 text-xs text-slate-600 tabular-nums">
            Standar iuran: <strong className="text-[#0F172A]">{formatIdr(effectiveDefaultAmount)}/bln</strong>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-4 sm:p-5">
          <div className="text-xs font-semibold text-slate-500">
            Anggota Ada Tunggakan
          </div>
          <div className="mt-1.5 flex items-baseline gap-1.5 tabular-nums">
            <span
              className={`text-2xl font-extrabold ${
                summary.arrearsMembersCount > 0 ? 'text-[#B58328]' : 'text-[#1B4332]'
              }`}
            >
              {summary.arrearsMembersCount}
            </span>
            <span className="text-sm font-semibold text-slate-500">anggota</span>
          </div>
          <div className="mt-1.5 text-xs text-slate-600 tabular-nums">
            Tenggat tiap tanggal <strong className="text-[#0F172A]">{effectiveDueDay}</strong>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-4 sm:p-5">
          <div className="text-xs font-semibold text-slate-500">
            Akses Dibekukan Sementara
          </div>
          <div className="mt-1.5 flex items-baseline gap-1.5 tabular-nums">
            <span
              className={`text-2xl font-extrabold ${
                summary.suspendedMembersCount > 0 ? 'text-[#9A3412]' : 'text-[#0F172A]'
              }`}
            >
              {summary.suspendedMembersCount}
            </span>
            <span className="text-sm font-semibold text-slate-500">akun</span>
          </div>
          <div className="mt-1.5 text-xs text-slate-600">
            Data kebun tersimpan aman
          </div>
        </div>
      </section>

      {/* Controls & Cooperative Settings Bar */}
      <section className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <h2 className="text-base sm:text-lg font-extrabold text-[#0F172A]">
              Matriks Iuran Kas Bulanan (Jan–Des {selectedYear})
            </h2>
            <p className="text-xs text-slate-600">
              {coopSettings?.coop_name ? `${coopSettings.coop_name} · ` : ''}
              Ketuk sel bulan untuk mencatat pelunasan, lalu bekukan atau aktifkan kembali akses dalam satu ketukan.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowSettingsEditor((v) => !v)}
              disabled={!isFirebaseAdmin}
              className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-50 text-xs font-bold text-[#0F172A] flex items-center gap-1.5"
            >
              <Settings2 className="w-3.5 h-3.5 text-[#1B4332]" aria-hidden="true" />
              <span>Atur Nominal &amp; Jatuh Tempo</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadCsv}
              disabled={filteredRows.length === 0}
              className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#1B4332]/40 bg-emerald-50/70 hover:bg-emerald-100/80 disabled:opacity-50 text-xs font-bold text-[#1B4332] flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Unduh Buku Iuran (.CSV)</span>
            </button>

            <button
              type="button"
              onClick={onRefreshLedger}
              disabled={loading || !isFirebaseAdmin}
              className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-50 text-xs font-bold text-[#0F172A] flex items-center gap-1.5"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>Muat Ulang</span>
            </button>
          </div>
        </div>

        {/* Cooperative Dues Settings Drawer */}
        {showSettingsEditor && isFirebaseAdmin && (
          <form
            onSubmit={(e) => {
              void handleSaveSettings(e);
            }}
            className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 space-y-3"
          >
            <div className="text-xs font-extrabold text-[#0F172A]">
              Pengaturan Standar Iuran Kas Koperasi / Kelompok Tani
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label
                  htmlFor="coop-name-input"
                  className="block text-xs font-bold text-slate-700 mb-1"
                >
                  Nama Koperasi / Kelompok Tani (opsional)
                </label>
                <input
                  id="coop-name-input"
                  type="text"
                  maxLength={120}
                  value={coopNameInput}
                  onChange={(e) => setCoopNameInput(e.target.value)}
                  placeholder="Contoh: Koperasi Sawit Makmur"
                  className="w-full min-h-[42px] px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm font-medium focus:border-[#1B4332] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="coop-amount-input"
                  className="block text-xs font-bold text-slate-700 mb-1"
                >
                  Nominal Iuran Bulanan Standar (Rp)
                </label>
                <input
                  id="coop-amount-input"
                  type="number"
                  min={0}
                  max={100000000}
                  step={1}
                  inputMode="numeric"
                  value={defaultAmountInput}
                  onChange={(e) => setDefaultAmountInput(e.target.value)}
                  placeholder="Contoh: 25000"
                  className="w-full min-h-[42px] px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm font-semibold tabular-nums focus:border-[#1B4332] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="coop-due-day-input"
                  className="block text-xs font-bold text-slate-700 mb-1"
                >
                  Tanggal Jatuh Tempo Tiap Bulan (1–28)
                </label>
                <input
                  id="coop-due-day-input"
                  type="number"
                  min={1}
                  max={28}
                  step={1}
                  inputMode="numeric"
                  value={dueDayInput}
                  onChange={(e) => setDueDayInput(e.target.value)}
                  placeholder="Contoh: 10"
                  className="w-full min-h-[42px] px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm font-semibold tabular-nums focus:border-[#1B4332] focus:outline-none"
                />
              </div>
            </div>

            {settingsError && (
              <div
                role="alert"
                className="rounded-lg bg-[#FDECEC] border border-[#9B2226]/50 px-3 py-2 text-xs font-semibold text-[#9B2226]"
              >
                {settingsError}
              </div>
            )}

            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowSettingsEditor(false)}
                className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-700"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={savingSettings}
                className="min-h-[38px] px-4 py-1.5 rounded-xl bg-[#1B4332] hover:bg-[#2D6A4F] disabled:opacity-60 text-white text-xs font-bold flex items-center gap-1.5"
              >
                {savingSettings && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
                <span>Simpan Pengaturan</span>
              </button>
            </div>
          </form>
        )}

        {/* Filter Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
          <div>
            <label htmlFor="dues-year-select" className="block text-xs font-bold text-slate-700 mb-1">
              Tahun Buku Iuran
            </label>
            <select
              id="dues-year-select"
              value={selectedYear}
              onChange={(e) => onChangeYear(Number(e.target.value))}
              className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm font-semibold tabular-nums"
            >
              {yearOptions.map((yr) => (
                <option key={yr} value={yr}>
                  Tahun {yr}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="dues-month-select" className="block text-xs font-bold text-slate-700 mb-1">
              Bulan Fokus Rekap
            </label>
            <select
              id="dues-month-select"
              value={activeMonth}
              onChange={(e) => setActiveMonth(Number(e.target.value))}
              className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm font-semibold"
            >
              {MONTH_FULL_NAMES_ID.map((mName, idx) => (
                <option key={mName} value={idx + 1}>
                  {mName} {selectedYear}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="dues-group-filter" className="block text-xs font-bold text-slate-700 mb-1">
              Kelompok Tani
            </label>
            <select
              id="dues-group-filter"
              value={groupFilter}
              onChange={(e) => setGroupFilter(e.target.value)}
              className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm font-semibold"
            >
              <option value="ALL">Semua Kelompok ({groupOptions.length})</option>
              {groupOptions.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="dues-search-input" className="block text-xs font-bold text-slate-700 mb-1">
              Cari Anggota
            </label>
            <div className="relative">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="dues-search-input"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Contoh: Budi atau Desa Sukamaju"
                className="w-full min-h-[42px] pl-9 pr-3 py-1.5 rounded-xl border border-slate-300 text-xs sm:text-sm font-medium focus:border-[#1B4332] focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Segmented Filter Tabs */}
        <div
          role="group"
          aria-label="Filter status pembayaran iuran anggota"
          className="flex flex-wrap gap-1.5"
        >
          {(
            [
              { id: 'ALL', label: `Semua Anggota (${rows.length})` },
              { id: 'arrears', label: `Ada Tunggakan (${summary.arrearsMembersCount})` },
              {
                id: 'unpaid_active',
                label: `Belum Lunas ${MONTH_SHORT_NAMES_ID[activeMonth - 1]} (${summary.unpaidActiveMonthCount})`,
              },
              {
                id: 'paid_active',
                label: `Lunas ${MONTH_SHORT_NAMES_ID[activeMonth - 1]} (${summary.paidActiveMonthCount})`,
              },
              { id: 'suspended', label: `Dibekukan (${summary.suspendedMembersCount})` },
            ] as const
          ).map((tab) => {
            const active = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                  active
                    ? 'bg-[#1B4332] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200/70'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="rounded-xl bg-[#FDECEC] border border-[#9B2226] px-3.5 py-2.5 flex items-start gap-2 text-xs font-semibold text-[#9B2226]"
          >
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        )}

        {actionFeedback && (
          <div
            role="status"
            className="rounded-xl bg-emerald-50 border border-[#2D6A4F]/40 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs font-semibold text-[#1B4332]"
          >
            <span>{actionFeedback}</span>
            <button
              type="button"
              onClick={() => setActionFeedback('')}
              aria-label="Tutup pemberitahuan iuran"
              className="p-1 rounded-lg hover:bg-emerald-100"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        )}
      </section>

      {/* Annual Matrix Table */}
      <section className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
        {loading && rows.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-600">
            Memuat matriks iuran kas anggota...
          </div>
        ) : filteredRows.length === 0 ? (
          <div className="p-8 text-center space-y-1.5">
            <div className="text-sm font-bold text-[#0F172A]">
              Tidak ada anggota pada filter iuran ini
            </div>
            <p className="text-xs text-slate-500">
              Anggota aktif dan anggota yang dibekukan sementara akan muncul di buku iuran ini setelah disetujui dari antrean pengguna.
            </p>
          </div>
        ) : (
          <>
            <div className="px-4 py-2 text-[11px] font-medium text-slate-500 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <span>
                Menampilkan {filteredRows.length} dari {rows.length} anggota · Ketuk sel bulan (Jan–Des) untuk catat atau koreksi pembayaran
              </span>
              <span className="tabular-nums text-slate-600 font-semibold">
                Hijau = Lunas · Oranye/Merah = Menunggak · Abu = Belum Jatuh Tempo
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[1160px] text-left border-collapse">
                <thead>
                  <tr className="bg-[#F8FAFC] border-b border-slate-200 text-[11px] font-bold text-slate-600 uppercase">
                    <th className="px-4 py-3 sticky left-0 bg-[#F8FAFC] z-10 min-w-[200px]">
                      Anggota &amp; Kelompok
                    </th>
                    <th className="px-3 py-3 whitespace-nowrap">Status Akun</th>
                    {MONTH_SHORT_NAMES_ID.map((mLabel, idx) => (
                      <th
                        key={mLabel}
                        className={`px-1.5 py-3 text-center whitespace-nowrap ${
                          idx + 1 === activeMonth ? 'text-[#1B4332] underline decoration-2' : ''
                        }`}
                      >
                        {mLabel}
                      </th>
                    ))}
                    <th className="px-3 py-3 text-right whitespace-nowrap">Total Bayar</th>
                    <th className="px-4 py-3 text-right whitespace-nowrap">Akses Satu Ketukan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-xs">
                  {filteredRows.map((row) => {
                    const isSuspended = row.user.approvalStatus === 'suspended';
                    const isBusy = mutatingUserUid === row.user.uid;
                    return (
                      <tr
                        key={row.user.uid}
                        className={isSuspended ? 'bg-orange-50/25' : 'hover:bg-slate-50/75'}
                      >
                        <td className="px-4 py-3 sticky left-0 bg-white z-10 border-r border-slate-100">
                          <div className="font-bold text-[#0F172A] truncate max-w-[210px]">
                            {row.memberName}
                          </div>
                          <div className="text-[11px] text-slate-500 truncate max-w-[210px]">
                            {row.villageName} · {row.farmerGroup}
                          </div>
                        </td>

                        <td className="px-3 py-3 whitespace-nowrap">
                          {isSuspended ? (
                            <span className="text-[11px] font-extrabold text-[#9A3412]">
                              Dibekukan
                              {row.overdueMonths.length > 0 && (
                                <span className="block font-medium text-slate-500 tabular-nums">
                                  {row.overdueMonths.length} bln nunggak
                                </span>
                              )}
                            </span>
                          ) : (
                            <span className="text-[11px] font-bold text-[#1B4332]">
                              Aktif
                              {row.overdueMonths.length > 0 && (
                                <span className="block font-semibold text-[#B58328] tabular-nums">
                                  {row.overdueMonths.length} bln nunggak
                                </span>
                              )}
                            </span>
                          )}
                        </td>

                        {row.cells.map((cell) => {
                          const btnClass =
                            cell.state === 'paid'
                              ? 'bg-emerald-50 border-[#2D6A4F]/50 text-[#1B4332] hover:bg-emerald-100'
                              : cell.state === 'overdue'
                              ? 'bg-[#FFF5EC] border-[#C2410C]/45 text-[#9A3412] hover:bg-orange-100'
                              : 'bg-slate-50 border-slate-200 text-slate-400 hover:bg-slate-100';

                          return (
                            <td key={cell.recordId} className="px-1 py-2.5 text-center">
                              <button
                                type="button"
                                disabled={!isFirebaseAdmin}
                                onClick={() => openCellEditor(row, cell)}
                                title={
                                  cell.state === 'paid'
                                    ? `${row.memberName} — ${cell.monthFullLabel} ${selectedYear}: Lunas ${formatIdr(cell.amountIdr)}${cell.paidDate ? ` (${cell.paidDate})` : ''}`
                                    : cell.state === 'overdue'
                                    ? `${row.memberName} — ${cell.monthFullLabel} ${selectedYear}: Belum Bayar`
                                    : `${row.memberName} — ${cell.monthFullLabel} ${selectedYear}: Belum Jatuh Tempo`
                                }
                                aria-label={`Iuran ${row.memberName} bulan ${cell.monthFullLabel} ${selectedYear}: ${
                                  cell.state === 'paid'
                                    ? `Lunas ${formatIdr(cell.amountIdr)}`
                                    : cell.state === 'overdue'
                                    ? 'Menunggak'
                                    : 'Belum jatuh tempo'
                                }`}
                                className={`w-12 min-h-[36px] rounded-lg border text-[10px] font-bold tabular-nums inline-flex flex-col items-center justify-center transition-colors disabled:opacity-50 ${btnClass}`}
                              >
                                {cell.state === 'paid' ? (
                                  <>
                                    <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                    <span>{Math.round(cell.amountIdr / 1000)}rb</span>
                                  </>
                                ) : cell.state === 'overdue' ? (
                                  <span>Belum</span>
                                ) : (
                                  <span>—</span>
                                )}
                              </button>
                            </td>
                          );
                        })}

                        <td className="px-3 py-3 text-right font-extrabold text-[#0F172A] tabular-nums whitespace-nowrap">
                          {formatIdr(row.totalPaidYearIdr)}
                          <div className="text-[10px] font-medium text-slate-500">
                            {row.paidMonthsCount}/12 bln
                          </div>
                        </td>

                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          {isSuspended ? (
                            <button
                              type="button"
                              disabled={!isFirebaseAdmin || isBusy}
                              onClick={() => {
                                void handleOneTapReactivate(row);
                              }}
                              className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#1B4332] hover:bg-[#2D6A4F] disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                            >
                              <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>{isBusy ? 'Memproses...' : 'Aktifkan Kembali'}</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={!isFirebaseAdmin || isBusy}
                              onClick={() => {
                                void handleOneTapFreeze(row);
                              }}
                              className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[#C2410C]/50 bg-[#FFF5EC] hover:bg-orange-100 disabled:opacity-50 text-[#9A3412] text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                            >
                              <PauseCircle className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>{isBusy ? 'Memproses...' : 'Bekukan (Iuran)'}</span>
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      {/* Cell Payment Editor Modal */}
      {editingCell && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget && !savingCell) {
              setEditingCell(null);
            }
          }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="dues-cell-modal-title"
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4"
        >
          <form
            onSubmit={(e) => {
              void handleSaveCell(e);
            }}
            className="bg-white w-full max-w-md rounded-2xl border border-slate-200 shadow-xl p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 id="dues-cell-modal-title" className="text-base font-extrabold text-[#0F172A]">
                  Catat Iuran {editingCell.cell.monthFullLabel} {selectedYear}
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  {editingCell.row.memberName} · {editingCell.row.villageName} ({editingCell.row.farmerGroup})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingCell(null)}
                disabled={savingCell}
                aria-label="Tutup form iuran"
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg hover:bg-slate-100"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() =>
                  setEditingCell((prev) =>
                    prev
                      ? {
                          ...prev,
                          status: 'paid',
                          amountText:
                            prev.amountText && Number(prev.amountText) > 0
                              ? prev.amountText
                              : String(effectiveDefaultAmount),
                          paidDate: prev.paidDate || getLocalIsoDate(),
                          formError: '',
                        }
                      : null
                  )
                }
                className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs font-bold transition-colors ${
                  editingCell.status === 'paid'
                    ? 'bg-[#1B4332] border-[#1B4332] text-white'
                    : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                }`}
              >
                Lunas
              </button>
              <button
                type="button"
                onClick={() =>
                  setEditingCell((prev) =>
                    prev ? { ...prev, status: 'unpaid', formError: '' } : null
                  )
                }
                className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs font-bold transition-colors ${
                  editingCell.status === 'unpaid'
                    ? 'bg-[#9A3412] border-[#9A3412] text-white'
                    : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                }`}
              >
                Belum Bayar
              </button>
            </div>

            {editingCell.status === 'paid' && (
              <div className="space-y-3">
                <div>
                  <label
                    htmlFor="dues-cell-amount"
                    className="block text-xs font-bold text-slate-700 mb-1"
                  >
                    Nominal Dibayar (Rp)
                  </label>
                  <input
                    id="dues-cell-amount"
                    type="number"
                    min={100}
                    max={100000000}
                    step={1}
                    inputMode="numeric"
                    value={editingCell.amountText}
                    onChange={(e) =>
                      setEditingCell((prev) =>
                        prev ? { ...prev, amountText: e.target.value, formError: '' } : null
                      )
                    }
                    placeholder="Contoh: 25000"
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold tabular-nums focus:border-[#1B4332] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="dues-cell-date"
                    className="block text-xs font-bold text-slate-700 mb-1"
                  >
                    Tanggal Pembayaran
                  </label>
                  <input
                    id="dues-cell-date"
                    type="date"
                    value={editingCell.paidDate}
                    onChange={(e) =>
                      setEditingCell((prev) =>
                        prev ? { ...prev, paidDate: e.target.value, formError: '' } : null
                      )
                    }
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 text-sm font-semibold tabular-nums focus:border-[#1B4332] focus:outline-none"
                  />
                </div>
              </div>
            )}

            <div>
              <label
                htmlFor="dues-cell-notes"
                className="block text-xs font-bold text-slate-700 mb-1"
              >
                Catatan Bendahara (opsional)
              </label>
              <input
                id="dues-cell-notes"
                type="text"
                maxLength={240}
                value={editingCell.notes}
                onChange={(e) =>
                  setEditingCell((prev) => (prev ? { ...prev, notes: e.target.value } : null))
                }
                placeholder="Contoh: Titip via ketua kelompok saat rapat"
                className="w-full min-h-[42px] px-3 py-1.5 rounded-xl border border-slate-300 text-xs sm:text-sm font-medium focus:border-[#1B4332] focus:outline-none"
              />
            </div>

            {editingCell.formError && (
              <div
                role="alert"
                className="rounded-xl bg-[#FDECEC] border border-[#9B2226]/50 px-3 py-2 text-xs font-semibold text-[#9B2226]"
              >
                {editingCell.formError}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={savingCell}
                onClick={() => setEditingCell(null)}
                className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-700"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={savingCell}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-[#1B4332] hover:bg-[#2D6A4F] disabled:opacity-60 text-white text-xs font-bold flex items-center gap-1.5"
              >
                {savingCell && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
                <span>Simpan Status Iuran</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
