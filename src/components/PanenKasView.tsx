import React, { useEffect, useMemo, useState } from 'react';
import {
  Plus,
  ArrowUpRight,
  ArrowDownRight,
  TrendingUp,
  Lock,
  CheckCircle2,
  Pencil,
  Trash2,
  X,
} from 'lucide-react';
import type {
  BlockProfile,
  CashbookCategory,
  CashbookEntry,
  DiagnosticReport,
  FarmerViewMode,
  FertilizationLog,
  HarvestLog,
  UserRole,
} from '../types/agronomy';
import { buildMonthlyChartData, calculateBlockMetrics, formatIdr } from '../utils/farmMetrics';
import { getLocalIsoDate, isValidIsoDate, parseLocaleNumber } from '../utils/formHelpers';
import { PanenIndicatorCharts } from './panen/PanenIndicatorCharts';

export type CashbookEntryUpdates = Pick<
  CashbookEntry,
  'date' | 'type' | 'category' | 'description' | 'amount_idr'
>;

interface PanenKasViewProps {
  block: BlockProfile;
  role: UserRole;
  farmerMode: FarmerViewMode;
  harvests: HarvestLog[];
  fertilizations: FertilizationLog[];
  cashbook: CashbookEntry[];
  diagnostics: DiagnosticReport[];
  onOpenQuickHarvest: () => void;
  onAddCashEntry: (entry: Omit<CashbookEntry, 'id'>) => void;
  onUpdateCashEntry: (entryId: string, updates: CashbookEntryUpdates) => void;
  onDeleteCashEntry: (entryId: string) => void;
  onRequestResearcherAccess?: () => void;
}

const EXPENSE_CATEGORY_LABELS: Record<Exclude<CashbookCategory, 'harvest'>, string> = {
  fertilizer: 'Pembelian Pupuk',
  fertilizer_labor: 'Upah Tabur Pupuk',
  pesticide: 'Pestisida / Pengendalian OPT',
  harvest_labor: 'Upah Panen',
  maintenance: 'Perawatan Piringan / Pruning',
  transport: 'Langsir / Angkut TBS',
};

export const PanenKasView: React.FC<PanenKasViewProps> = ({
  block,
  role,
  farmerMode,
  harvests,
  fertilizations,
  cashbook,
  diagnostics,
  onOpenQuickHarvest,
  onAddCashEntry,
  onUpdateCashEntry,
  onDeleteCashEntry,
  onRequestResearcherAccess,
}) => {
  const [showExpenseForm, setShowExpenseForm] = useState(false);
  const [expDate, setExpDate] = useState(() => getLocalIsoDate());
  const [expCategory, setExpCategory] = useState<Exclude<CashbookCategory, 'harvest'>>('harvest_labor');
  const [expDesc, setExpDesc] = useState('');
  const [expAmount, setExpAmount] = useState('');
  const [expError, setExpError] = useState('');
  const [expSavedNotice, setExpSavedNotice] = useState('');

  // Edit / Delete cashbook entry modal state
  const [editingEntry, setEditingEntry] = useState<CashbookEntry | null>(null);
  const [editDate, setEditDate] = useState('');
  const [editType, setEditType] = useState<'income' | 'expense'>('expense');
  const [editCategory, setEditCategory] = useState<CashbookCategory>('harvest_labor');
  const [editDesc, setEditDesc] = useState('');
  const [editAmount, setEditAmount] = useState('');
  const [editError, setEditError] = useState('');
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  React.useEffect(() => {
    setExpError('');
    setExpSavedNotice('');
    setEditingEntry(null);
    setConfirmDeleteOpen(false);
  }, [block.id]);

  React.useEffect(() => {
    if (!expSavedNotice) return;
    const timer = window.setTimeout(() => setExpSavedNotice(''), 7000);
    return () => window.clearTimeout(timer);
  }, [expSavedNotice]);

  useEffect(() => {
    if (!editingEntry) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setEditingEntry(null);
        setConfirmDeleteOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [editingEntry]);

  const openEditModal = (entry: CashbookEntry) => {
    setEditingEntry(entry);
    setEditDate(entry.date);
    setEditType(entry.type);
    setEditCategory(entry.category);
    setEditDesc(entry.description);
    setEditAmount(String(entry.amount_idr));
    setEditError('');
    setConfirmDeleteOpen(false);
  };

  const handleSaveEditEntry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEntry) return;
    setEditError('');

    if (!isValidIsoDate(editDate)) {
      setEditError('Tanggal transaksi tidak valid.');
      return;
    }
    const cleanDesc = editDesc.trim();
    if (!cleanDesc) {
      setEditError('Isi keterangan transaksi terlebih dahulu.');
      return;
    }
    if (cleanDesc.length > 240) {
      setEditError('Keterangan transaksi maksimal 240 karakter.');
      return;
    }
    const amountNum = parseLocaleNumber(editAmount);
    const roundedAmount = Math.round(amountNum);
    if (!Number.isFinite(amountNum) || roundedAmount < 1 || roundedAmount > 10_000_000_000) {
      setEditError('Nominal transaksi harus antara Rp 1 sampai Rp 10.000.000.000.');
      return;
    }

    const normalizedCategory: CashbookCategory =
      editType === 'income'
        ? 'harvest'
        : editCategory === 'harvest'
        ? 'maintenance'
        : editCategory;

    onUpdateCashEntry(editingEntry.id, {
      date: editDate,
      type: editType,
      category: normalizedCategory,
      description: cleanDesc.slice(0, 240),
      amount_idr: roundedAmount,
    });
    setEditingEntry(null);
    setConfirmDeleteOpen(false);
    setExpSavedNotice(`Transaksi "${cleanDesc}" (${formatIdr(roundedAmount)}) berhasil diperbarui.`);
  };

  const handleConfirmDeleteEntry = () => {
    if (!editingEntry) return;
    const deletedTitle = editingEntry.description;
    onDeleteCashEntry(editingEntry.id);
    setEditingEntry(null);
    setConfirmDeleteOpen(false);
    setExpSavedNotice(`Transaksi "${deletedTitle}" telah dihapus dari Buku Kas.`);
  };

  const blockHarvests = useMemo(
    () =>
      harvests
        .filter((h) => h.block_id === block.id)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [harvests, block.id]
  );

  const blockCash = useMemo(
    () =>
      cashbook
        .filter((c) => c.block_id === block.id)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [cashbook, block.id]
  );

  const incomeTxCount = useMemo(
    () => blockCash.filter((c) => c.type === 'income').length,
    [blockCash]
  );
  const expenseTxCount = useMemo(
    () => blockCash.filter((c) => c.type === 'expense').length,
    [blockCash]
  );

  const metrics = useMemo(
    () =>
      calculateBlockMetrics(block, harvests, fertilizations, cashbook, diagnostics, {
        applyLabCorrection: farmerMode === 'profesional',
      }),
    [block, harvests, fertilizations, cashbook, diagnostics, farmerMode]
  );

  const monthlyData = useMemo(
    () => buildMonthlyChartData(block.id, harvests, cashbook),
    [block.id, harvests, cashbook]
  );

  const profitMarginPct =
    metrics.totalIncomeIdr > 0
      ? Math.round((metrics.netCashflowIdr / metrics.totalIncomeIdr) * 1000) / 10
      : 0;

  const avgSellingPricePerKg =
    metrics.totalHarvestWeightKg > 0
      ? Math.round(metrics.totalIncomeIdr / metrics.totalHarvestWeightKg)
      : 0;

  const netMarginPerKg = avgSellingPricePerKg - metrics.hppPerKgTbsIdr;

  const hppBreakdown = useMemo(() => {
    const fertCost = blockCash
      .filter((c) => c.type === 'expense' && (c.category === 'fertilizer' || c.category === 'fertilizer_labor'))
      .reduce((s, c) => s + c.amount_idr, 0);
    const harvestOpCost = blockCash
      .filter((c) => c.type === 'expense' && (c.category === 'harvest_labor' || c.category === 'transport'))
      .reduce((s, c) => s + c.amount_idr, 0);
    const otherCost = blockCash
      .filter((c) => c.type === 'expense' && (c.category === 'pesticide' || c.category === 'maintenance'))
      .reduce((s, c) => s + c.amount_idr, 0);
    const kg = Math.max(1, metrics.totalHarvestWeightKg);
    return {
      fertPerKg: Math.round(fertCost / kg),
      harvestOpPerKg: Math.round(harvestOpCost / kg),
      otherPerKg: Math.round(otherCost / kg),
    };
  }, [blockCash, metrics.totalHarvestWeightKg]);

  const handleSaveExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const amountNum = parseLocaleNumber(expAmount);
    if (!isValidIsoDate(expDate)) {
      setExpError('Tanggal pengeluaran tidak valid.');
      return;
    }
    if (!expDesc.trim()) {
      setExpError('Isi keterangan pengeluaran terlebih dahulu.');
      return;
    }
    if (expDesc.trim().length > 240) {
      setExpError('Keterangan pengeluaran maksimal 240 karakter.');
      return;
    }
    const roundedAmount = Math.round(amountNum);
    if (!Number.isFinite(amountNum) || roundedAmount < 1 || roundedAmount > 10_000_000_000) {
      setExpError('Nominal pengeluaran harus antara Rp 1 sampai Rp 10.000.000.000.');
      return;
    }
    const cleanDesc = expDesc.trim().slice(0, 240);
    onAddCashEntry({
      block_id: block.id,
      date: expDate,
      type: 'expense',
      category: expCategory,
      description: cleanDesc,
      amount_idr: roundedAmount,
    });
    setExpDesc('');
    setExpAmount('');
    setExpError('');
    setShowExpenseForm(false);
    setExpSavedNotice(`Pengeluaran "${cleanDesc}" (${formatIdr(roundedAmount)}) tersimpan ke Buku Kas.`);
  };

  const isProfitPositive = metrics.netCashflowIdr >= 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[#0F172A]">Panen &amp; Buku Kas</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            {block.farmer_name} · {block.block_name}
          </p>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-nowrap items-center gap-2 w-full sm:w-auto shrink-0">
          <button
            type="button"
            onClick={() => {
              setExpError('');
              setExpSavedNotice('');
              if (!showExpenseForm) {
                setExpDate(getLocalIsoDate());
              }
              setShowExpenseForm((v) => !v);
            }}
            className="min-h-[48px] px-2.5 sm:px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-[11px] min-[375px]:text-xs sm:text-sm font-bold text-[#0F172A] flex items-center justify-center gap-1 sm:gap-1.5 whitespace-nowrap transition-colors"
          >
            <Plus className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true" />
            <span className="truncate">Catat Pengeluaran</span>
          </button>
          <button
            type="button"
            onClick={onOpenQuickHarvest}
            className="min-h-[48px] px-2.5 sm:px-4 py-2 rounded-xl bg-[#1B4332] hover:bg-[#2D6A4F] text-white text-[11px] min-[375px]:text-xs sm:text-sm font-bold flex items-center justify-center gap-1 sm:gap-1.5 whitespace-nowrap transition-colors"
          >
            <Plus className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true" />
            <span className="truncate">Catat Panen Cepat</span>
          </button>
        </div>
      </div>

      {expSavedNotice && (
        <div
          role="status"
          className="rounded-xl bg-emerald-50 border border-[#2D6A4F]/40 px-4 py-3 flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#1B4332]"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{expSavedNotice}</span>
        </div>
      )}

      {/* Privacy Notice for Farmer Mode + Researcher Lock Shortcut */}
      {role === 'farmer_binaan' && onRequestResearcherAccess && (
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <Lock className="w-4 h-4 text-[#1B4332] shrink-0" aria-hidden="true" />
            <span>
              <strong className="text-[#0F172A]">Kerahasiaan Terjaga:</strong> Anda hanya melihat catatan panen &amp; kas milik kebun Anda sendiri.
            </span>
          </div>
          <button
            type="button"
            onClick={onRequestResearcherAccess}
            className="min-h-[40px] px-3 py-1.5 rounded-lg border border-slate-300 bg-[#F8FAFC] hover:bg-slate-100 text-xs font-bold text-[#1B4332] flex items-center gap-1.5 self-start sm:self-auto whitespace-nowrap shrink-0"
          >
            <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Akses Peneliti (Password)</span>
          </button>
        </div>
      )}

      {/* Tier 1 Financial Summary: Pemasukan, Pengeluaran, & Automatic Keuntungan Bersih */}
      <section aria-label="Ringkasan Keuangan Otomatis" className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5">
            <div className="text-xs font-bold text-slate-600 uppercase">Total Pemasukan</div>
            <div className="text-2xl font-extrabold text-[#2D6A4F] mt-1 tabular-nums">
              {formatIdr(metrics.totalIncomeIdr)}
            </div>
            <div className="text-xs text-slate-600 mt-1 tabular-nums">
              {incomeTxCount} transaksi masuk · {blockHarvests.length} catatan panen TBS
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5">
            <div className="text-xs font-bold text-slate-600 uppercase">Total Pengeluaran</div>
            <div className="text-2xl font-extrabold text-[#9B2226] mt-1 tabular-nums">
              {formatIdr(metrics.totalExpenseIdr)}
            </div>
            <div className="text-xs text-slate-600 mt-1 tabular-nums">
              {expenseTxCount} transaksi keluar · Pupuk, upah &amp; perawatan
            </div>
          </div>

          <div
            className={`rounded-2xl border-[1.5px] p-5 ${
              isProfitPositive
                ? 'bg-emerald-50/70 border-[#2D6A4F]'
                : 'bg-[#FDECEC] border-[#9B2226]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-bold uppercase text-slate-700 flex items-center gap-1.5">
                <TrendingUp
                  className={`w-4 h-4 shrink-0 ${
                    isProfitPositive ? 'text-[#1B4332]' : 'text-[#9B2226]'
                  }`}
                  aria-hidden="true"
                />
                <span>Total Keuntungan Bersih</span>
              </div>
              <span
                className={`text-[11px] font-extrabold px-2 py-0.5 rounded-md ${
                  isProfitPositive
                    ? 'bg-[#1B4332] text-white'
                    : 'bg-[#9B2226] text-white'
                }`}
              >
                {metrics.netCashflowIdr > 0
                  ? 'Untung'
                  : metrics.netCashflowIdr < 0
                  ? 'Rugi'
                  : 'Impas'}
              </span>
            </div>

            <div
              className={`text-2xl font-extrabold mt-1.5 tabular-nums ${
                isProfitPositive ? 'text-[#1B4332]' : 'text-[#9B2226]'
              }`}
            >
              {formatIdr(metrics.netCashflowIdr)}
            </div>

            <div className="text-xs text-slate-700 mt-1 tabular-nums flex flex-wrap items-center justify-between gap-1">
              <span>Otomatis: Pemasukan − Pengeluaran</span>
              {metrics.totalIncomeIdr > 0 && (
                <span className="font-bold">
                  Margin {profitMarginPct.toFixed(1)}%
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Tier 2 Production & Unit Cost Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5">
            <div className="text-xs font-bold text-slate-600 uppercase">Total Berat TBS</div>
            <div className="text-2xl font-extrabold text-[#0F172A] mt-1 tabular-nums">
              {metrics.totalHarvestWeightKg.toLocaleString('id-ID')} kg
            </div>
            <div className="text-xs text-slate-600 mt-1 tabular-nums">
              BJR rata-rata: <span className="font-bold">{metrics.weightedAvgBjr.toFixed(2)} kg/jjg</span>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5">
            <div className="text-xs font-bold text-slate-600 uppercase">HPP per kg TBS</div>
            <div className="text-2xl font-extrabold text-[#1B4332] mt-1 tabular-nums">
              {formatIdr(metrics.hppPerKgTbsIdr)}/kg
            </div>
            <div className="text-xs text-slate-600 mt-1 tabular-nums">
              Harga jual rata-rata:{' '}
              <span className="font-bold text-[#0F172A]">{formatIdr(avgSellingPricePerKg)}/kg</span>
              {metrics.totalHarvestWeightKg > 0 && (
                <>
                  {' · '}Margin:{' '}
                  <span
                    className={`font-bold ${
                      netMarginPerKg >= 0 ? 'text-[#2D6A4F]' : 'text-[#9B2226]'
                    }`}
                  >
                    {formatIdr(netMarginPerKg)}/kg
                  </span>
                </>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* On-Demand Automatic Indicator Charts */}
      <PanenIndicatorCharts monthlyData={monthlyData} />

      {/* Mode Profesional: Rincian HPP per kg TBS */}
      {farmerMode === 'profesional' && (
        <section className="bg-white rounded-2xl border border-slate-200 p-5">
          <h2 className="text-base font-bold text-[#0F172A]">
            Rincian Struktur HPP per kg TBS (Mode Profesional)
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-3">
            <div className="p-3.5 rounded-xl bg-[#F8FAFC]">
              <div className="text-xs text-slate-600">Komponen Pupuk &amp; Tabur</div>
              <div className="text-lg font-extrabold text-[#0F172A] tabular-nums mt-0.5">
                {formatIdr(hppBreakdown.fertPerKg)} / kg TBS
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-[#F8FAFC]">
              <div className="text-xs text-slate-600">Upah Panen &amp; Langsir</div>
              <div className="text-lg font-extrabold text-[#0F172A] tabular-nums mt-0.5">
                {formatIdr(hppBreakdown.harvestOpPerKg)} / kg TBS
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-[#F8FAFC]">
              <div className="text-xs text-slate-600">Perawatan &amp; Pengendalian OPT</div>
              <div className="text-lg font-extrabold text-[#0F172A] tabular-nums mt-0.5">
                {formatIdr(hppBreakdown.otherPerKg)} / kg TBS
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Manual Expense Form */}
      {showExpenseForm && (
        <form
          onSubmit={handleSaveExpense}
          className="bg-white rounded-2xl border-[1.5px] border-[#1B4332] p-5 space-y-4"
        >
          <h2 className="text-base font-bold text-[#0F172A]">Tambah Pengeluaran Manual Kebun</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label htmlFor="exp-date" className="block text-xs font-bold text-slate-700 mb-1">
                Tanggal
              </label>
              <input
                id="exp-date"
                type="date"
                value={expDate}
                onChange={(e) => setExpDate(e.target.value)}
                required
                className="w-full min-h-[48px] px-3 py-2 rounded-xl border-[1.5px] border-[#CBD5E1] text-sm tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="exp-category" className="block text-xs font-bold text-slate-700 mb-1">
                Kategori Biaya
              </label>
              <select
                id="exp-category"
                value={expCategory}
                onChange={(e) =>
                  setExpCategory(e.target.value as Exclude<CashbookCategory, 'harvest'>)
                }
                className="w-full min-h-[48px] px-3 py-2 rounded-xl border-[1.5px] border-[#CBD5E1] text-sm font-medium bg-white"
              >
                {Object.entries(EXPENSE_CATEGORY_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="exp-desc" className="block text-xs font-bold text-slate-700 mb-1">
                Keterangan
              </label>
              <input
                id="exp-desc"
                type="text"
                maxLength={240}
                placeholder="Mis. Upah panen & langsir"
                value={expDesc}
                onChange={(e) => setExpDesc(e.target.value)}
                required
                className="w-full min-h-[48px] px-3 py-2 rounded-xl border-[1.5px] border-[#CBD5E1] text-sm"
              />
            </div>
            <div>
              <label htmlFor="exp-amount" className="block text-xs font-bold text-slate-700 mb-1">
                Nominal (Rp)
              </label>
              <input
                id="exp-amount"
                type="number"
                min={1}
                max={10000000000}
                step={1}
                placeholder="500000"
                value={expAmount}
                onChange={(e) => setExpAmount(e.target.value)}
                required
                className="w-full min-h-[48px] px-3 py-2 rounded-xl border-[1.5px] border-[#CBD5E1] text-sm font-semibold tabular-nums"
              />
            </div>
          </div>

          {expError && (
            <div role="alert" className="p-3 rounded-xl bg-[#FDECEC] text-[#9B2226] text-sm font-semibold">
              {expError}
            </div>
          )}

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowExpenseForm(false)}
              className="min-h-[48px] px-4 py-2 rounded-xl border-[1.5px] border-[#CBD5E1] text-sm font-semibold text-slate-700"
            >
              Tutup
            </button>
            <button
              type="submit"
              className="min-h-[48px] px-5 py-2 rounded-xl bg-[#1B4332] hover:bg-[#2D6A4F] text-white text-sm font-bold"
            >
              Simpan Pengeluaran
            </button>
          </div>
        </form>
      )}

      {/* Two-Column Split: Harvest History & Cashbook */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Harvest History */}
        <section className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-base font-bold text-[#0F172A]">Riwayat Panen TBS</h2>
            <span className="text-xs font-semibold text-slate-600 tabular-nums">
              {blockHarvests.length} catatan
            </span>
          </div>
          {blockHarvests.length === 0 ? (
            <div className="p-6 text-center space-y-3">
              <p className="text-sm text-slate-600">
                Belum ada riwayat panen pada blok ini.
              </p>
              <button
                type="button"
                onClick={onOpenQuickHarvest}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-[#1B4332] hover:bg-[#2D6A4F] text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Catat Panen Pertama</span>
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {blockHarvests.map((h) => (
                <div key={h.id} className="px-5 py-3.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 sm:gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-[#0F172A] tabular-nums">
                      {h.total_weight_kg.toLocaleString('id-ID')} kg · {h.bunches_count} janjang
                    </div>
                    <div className="text-xs text-slate-600 mt-0.5 tabular-nums">
                      {h.date} · BJR {h.bjr.toFixed(2)} kg ·{' '}
                      {h.rotation_days !== null ? `Rotasi ${h.rotation_days} hr` : 'Panen awal'}
                    </div>
                  </div>
                  <div className="text-left sm:text-right shrink-0">
                    <div className="text-sm font-extrabold text-[#2D6A4F] tabular-nums">
                      {formatIdr(h.gross_revenue_idr)}
                    </div>
                    <div className="text-xs text-slate-500 tabular-nums">
                      @ {formatIdr(h.price_per_kg_idr)}/kg
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Cashbook Ledger */}
        <section className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-base font-bold text-[#0F172A]">Buku Kas Terstruktur</h2>
            <span className="text-xs font-semibold text-slate-600 tabular-nums">
              {blockCash.length} transaksi
            </span>
          </div>
          {blockCash.length === 0 ? (
            <div className="p-6 text-center text-sm text-slate-600">
              Belum ada transaksi kas pada blok ini.
            </div>
          ) : (
            <div className="divide-y divide-slate-200 max-h-[480px] overflow-y-auto">
              {blockCash.map((c) => (
                <div
                  key={c.id}
                  className="px-4 sm:px-5 py-3.5 flex items-center justify-between gap-2 sm:gap-3 hover:bg-slate-50/70 transition-colors"
                >
                  <div className="flex items-start gap-2.5 min-w-0 flex-1">
                    {c.type === 'income' ? (
                      <ArrowUpRight className="w-5 h-5 text-[#2D6A4F] mt-0.5 shrink-0" aria-hidden="true" />
                    ) : (
                      <ArrowDownRight className="w-5 h-5 text-[#9B2226] mt-0.5 shrink-0" aria-hidden="true" />
                    )}
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#0F172A] break-words">{c.description}</div>
                      <div className="text-xs text-slate-600 mt-0.5 tabular-nums">
                        {c.date} · {c.category === 'harvest' ? 'Panen TBS' : EXPENSE_CATEGORY_LABELS[c.category]}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                    <div
                      className={`text-xs sm:text-sm font-extrabold tabular-nums text-right ${
                        c.type === 'income' ? 'text-[#2D6A4F]' : 'text-[#9B2226]'
                      }`}
                    >
                      {c.type === 'income' ? '+' : '-'} {formatIdr(c.amount_idr)}
                    </div>
                    <button
                      type="button"
                      onClick={() => openEditModal(c)}
                      aria-label={`Edit atau hapus transaksi ${c.description}`}
                      title="Edit atau hapus transaksi"
                      className="min-h-[40px] min-w-[40px] rounded-xl border border-slate-200 bg-white hover:bg-emerald-50 hover:border-[#2D6A4F]/50 text-slate-600 hover:text-[#1B4332] flex items-center justify-center shrink-0 transition-colors"
                    >
                      <Pencil className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Edit / Delete Cashbook Entry Modal */}
      {editingEntry && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setEditingEntry(null);
              setConfirmDeleteOpen(false);
            }
          }}
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cashbook-edit-modal-title"
        >
          <div className="bg-white w-full max-w-lg rounded-2xl border border-slate-200 shadow-xl overflow-hidden flex flex-col max-h-[92vh]">
            <div className="px-5 py-4 border-b border-slate-200 flex items-start justify-between gap-3">
              <div>
                <h2 id="cashbook-edit-modal-title" className="text-lg font-extrabold text-[#0F172A]">
                  Edit / Hapus Transaksi Kas
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  Perbaiki catatan atau hapus transaksi dari Buku Kas Terstruktur.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingEntry(null);
                  setConfirmDeleteOpen(false);
                }}
                aria-label="Tutup jendela edit transaksi"
                className="min-h-[40px] min-w-[40px] rounded-xl border border-slate-200 hover:bg-slate-100 flex items-center justify-center text-slate-600 shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSaveEditEntry} className="p-5 overflow-y-auto space-y-4">
              {editingEntry.linked_ref_id && (
                <div className="p-3 rounded-xl bg-amber-50/80 border border-[#B58328]/50 text-xs text-[#7A5512] leading-relaxed">
                  <strong>Catatan:</strong> Transaksi ini tercatat otomatis dari log panen/pemupukan. Mengubah atau menghapusnya di sini hanya memperbarui Buku Kas dan ringkasan arus kas.
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="edit-cash-date" className="block text-xs font-bold text-slate-700 mb-1">
                    Tanggal
                  </label>
                  <input
                    id="edit-cash-date"
                    type="date"
                    value={editDate}
                    onChange={(e) => setEditDate(e.target.value)}
                    required
                    className="w-full min-h-[46px] px-3 py-2 rounded-xl border-[1.5px] border-[#CBD5E1] text-sm tabular-nums"
                  />
                </div>

                <div>
                  <label htmlFor="edit-cash-type" className="block text-xs font-bold text-slate-700 mb-1">
                    Jenis Transaksi
                  </label>
                  <select
                    id="edit-cash-type"
                    value={editType}
                    onChange={(e) => {
                      const nextType = e.target.value as 'income' | 'expense';
                      setEditType(nextType);
                      if (nextType === 'income') {
                        setEditCategory('harvest');
                      } else if (editCategory === 'harvest') {
                        setEditCategory('harvest_labor');
                      }
                    }}
                    className="w-full min-h-[46px] px-3 py-2 rounded-xl border-[1.5px] border-[#CBD5E1] bg-white text-sm font-semibold"
                  >
                    <option value="expense">Pengeluaran (-)</option>
                    <option value="income">Pemasukan (+)</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="edit-cash-category" className="block text-xs font-bold text-slate-700 mb-1">
                    Kategori
                  </label>
                  {editType === 'income' ? (
                    <select
                      id="edit-cash-category"
                      value="harvest"
                      disabled
                      className="w-full min-h-[46px] px-3 py-2 rounded-xl border-[1.5px] border-[#CBD5E1] bg-slate-50 text-sm font-semibold text-slate-700"
                    >
                      <option value="harvest">Panen TBS / Pemasukan Kebun</option>
                    </select>
                  ) : (
                    <select
                      id="edit-cash-category"
                      value={editCategory === 'harvest' ? 'maintenance' : editCategory}
                      onChange={(e) => setEditCategory(e.target.value as CashbookCategory)}
                      className="w-full min-h-[46px] px-3 py-2 rounded-xl border-[1.5px] border-[#CBD5E1] bg-white text-sm font-semibold"
                    >
                      {Object.entries(EXPENSE_CATEGORY_LABELS).map(([k, label]) => (
                        <option key={k} value={k}>
                          {label}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="edit-cash-desc" className="block text-xs font-bold text-slate-700 mb-1">
                    Keterangan Transaksi
                  </label>
                  <input
                    id="edit-cash-desc"
                    type="text"
                    maxLength={240}
                    required
                    value={editDesc}
                    onChange={(e) => setEditDesc(e.target.value)}
                    className="w-full min-h-[46px] px-3 py-2 rounded-xl border-[1.5px] border-[#CBD5E1] text-sm"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="edit-cash-amount" className="block text-xs font-bold text-slate-700 mb-1">
                    Nominal (Rp)
                  </label>
                  <input
                    id="edit-cash-amount"
                    type="number"
                    min={1}
                    max={10000000000}
                    step={1}
                    required
                    value={editAmount}
                    onChange={(e) => setEditAmount(e.target.value)}
                    className="w-full min-h-[46px] px-3 py-2 rounded-xl border-[1.5px] border-[#CBD5E1] text-sm font-bold tabular-nums"
                  />
                </div>
              </div>

              {editError && (
                <div role="alert" className="p-3 rounded-xl bg-[#FDECEC] border border-[#9B2226] text-xs font-bold text-[#9B2226]">
                  {editError}
                </div>
              )}

              {confirmDeleteOpen ? (
                <div className="p-3.5 rounded-xl bg-[#FDECEC] border border-[#9B2226]/50 space-y-2.5">
                  <div className="text-xs font-bold text-[#9B2226]">
                    Hapus transaksi &ldquo;{editingEntry.description}&rdquo; secara permanen dari Buku Kas?
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteOpen(false)}
                      className="min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700"
                    >
                      Batal Hapus
                    </button>
                    <button
                      type="button"
                      onClick={handleConfirmDeleteEntry}
                      className="min-h-[42px] px-3 py-2 rounded-xl bg-[#9B2226] hover:bg-red-800 text-white text-xs font-bold flex items-center justify-center gap-1.5"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Ya, Hapus Permanen</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2.5 pt-2 border-t border-slate-200">
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteOpen(true)}
                    className="min-h-[46px] px-4 py-2.5 rounded-xl border border-[#9B2226]/50 bg-[#FDECEC]/80 hover:bg-[#FDECEC] text-xs sm:text-sm font-bold text-[#9B2226] flex items-center justify-center gap-1.5"
                  >
                    <Trash2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Hapus Transaksi</span>
                  </button>

                  <div className="flex items-center gap-2 justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingEntry(null);
                        setConfirmDeleteOpen(false);
                      }}
                      className="min-h-[46px] px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs sm:text-sm font-bold text-slate-700"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      className="min-h-[46px] px-5 py-2.5 rounded-xl bg-[#1B4332] hover:bg-[#2D6A4F] text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5"
                    >
                      <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Simpan Perubahan</span>
                    </button>
                  </div>
                </div>
              )}
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
