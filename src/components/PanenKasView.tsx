import React, { useMemo, useState } from 'react';
import {
  Plus,
  ArrowUpRight,
  ArrowDownRight,
  TrendingUp,
  Lock,
  CheckCircle2,
  Pencil,
} from 'lucide-react';
import type {
  BlockProfile,
  CashbookEntry,
  DiagnosticReport,
  FarmerViewMode,
  FertilizationLog,
  HarvestLog,
  UserRole,
} from '../types/agronomy';
import { buildMonthlyChartData, calculateBlockMetrics, formatIdr } from '../utils/farmMetrics';
import type { HarvestEditPayload } from '../utils/cashbookSync';
import { round2 } from '../utils/formHelpers';
import { PanenIndicatorCharts } from './panen/PanenIndicatorCharts';
import {
  EditCashbookModal,
  EditHarvestModal,
  EXPENSE_CATEGORY_LABELS,
  ManualExpenseModal,
} from './panen/PanenKasModals';

export type CashbookEntryUpdates = Pick<
  CashbookEntry,
  'date' | 'type' | 'category' | 'description' | 'amount_idr'
>;

interface PanenKasViewProps {
  block: BlockProfile;
  role: UserRole;
  farmerMode: FarmerViewMode;
  canAccessExpertMode?: boolean;
  harvests: HarvestLog[];
  fertilizations: FertilizationLog[];
  cashbook: CashbookEntry[];
  diagnostics: DiagnosticReport[];
  onOpenQuickHarvest: () => void;
  onUpdateHarvest?: (harvestId: string, updates: HarvestEditPayload) => void;
  onDeleteHarvest?: (harvestId: string) => void;
  onAddCashEntry: (entry: Omit<CashbookEntry, 'id'>) => void;
  onUpdateCashEntry: (entryId: string, updates: CashbookEntryUpdates) => void;
  onDeleteCashEntry: (entryId: string) => void;
  onRequestResearcherAccess?: () => void;
}



export const PanenKasView: React.FC<PanenKasViewProps> = ({
  block,
  role,
  farmerMode,
  canAccessExpertMode,
  harvests,
  fertilizations,
  cashbook,
  diagnostics,
  onOpenQuickHarvest,
  onUpdateHarvest,
  onDeleteHarvest,
  onAddCashEntry,
  onUpdateCashEntry,
  onDeleteCashEntry,
  onRequestResearcherAccess,
}) => {
  const hasExpertAccess = canAccessExpertMode ?? role === 'researcher_admin';
  const [showExpenseForm, setShowExpenseForm] = useState(false);
  const [expSavedNotice, setExpSavedNotice] = useState('');

  // Filter & active modal targets
  const [cashFilter, setCashFilter] = useState<'all' | 'income' | 'expense'>('all');
  const [editingEntry, setEditingEntry] = useState<CashbookEntry | null>(null);
  const [editingHarvest, setEditingHarvest] = useState<HarvestLog | null>(null);

  React.useEffect(() => {
    setExpSavedNotice('');
    setCashFilter('all');
    setEditingEntry(null);
    setEditingHarvest(null);
  }, [block.id]);

  React.useEffect(() => {
    if (!expSavedNotice) return;
    const timer = window.setTimeout(() => setExpSavedNotice(''), 7000);
    return () => window.clearTimeout(timer);
  }, [expSavedNotice]);

  const openEditModal = (entry: CashbookEntry) => {
    setEditingEntry(entry);
  };

  const openEditHarvestModal = (h: HarvestLog) => {
    setEditingHarvest(h);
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

  const filteredCash = useMemo(() => {
    if (cashFilter === 'income') return blockCash.filter((c) => c.type === 'income');
    if (cashFilter === 'expense') return blockCash.filter((c) => c.type === 'expense');
    return blockCash;
  }, [blockCash, cashFilter]);

  const filteredSubtotalIdr = useMemo(
    () =>
      filteredCash.reduce(
        (sum, c) => sum + (c.type === 'income' ? c.amount_idr : -c.amount_idr),
        0
      ),
    [filteredCash]
  );

  const metrics = useMemo(
    () =>
      calculateBlockMetrics(block, harvests, fertilizations, cashbook, diagnostics, {
        applyLabCorrection: hasExpertAccess && farmerMode === 'profesional',
      }),
    [block, harvests, fertilizations, cashbook, diagnostics, hasExpertAccess, farmerMode]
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
      .filter(
        (c) =>
          c.type === 'expense' &&
          (c.category === 'pesticide' ||
            c.category === 'maintenance' ||
            c.category === 'planting_labor')
      )
      .reduce((s, c) => s + c.amount_idr, 0);
    if (metrics.totalHarvestWeightKg <= 0) {
      return { fertPerKg: 0, harvestOpPerKg: 0, otherPerKg: 0 };
    }
    const kg = metrics.totalHarvestWeightKg;
    return {
      fertPerKg: Math.round(fertCost / kg),
      harvestOpPerKg: Math.round(harvestOpCost / kg),
      otherPerKg: Math.round(otherCost / kg),
    };
  }, [blockCash, metrics.totalHarvestWeightKg]);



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
              setExpSavedNotice('');
              setShowExpenseForm(true);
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
            <span>Buka Mode Peneliti</span>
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

      {/* Mode Profesional: Rincian HPP per kg TBS (Admin/Owner Only) */}
      {hasExpertAccess && farmerMode === 'profesional' && (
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
              <div className="text-xs text-slate-600">Perawatan, Tanam &amp; Pengendalian OPT</div>
              <div className="text-lg font-extrabold text-[#0F172A] tabular-nums mt-0.5">
                {formatIdr(hppBreakdown.otherPerKg)} / kg TBS
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Manual Expense Modal moved to popup dialog below */}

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
              {blockHarvests.map((h) => {
                const deduction = h.sorting_deduction_kg ?? 0;
                const netKg = Math.max(0, round2(h.total_weight_kg - deduction));
                return (
                  <div key={h.id} className="px-4 sm:px-5 py-3.5 flex items-center justify-between gap-2 sm:gap-3 hover:bg-slate-50/70 transition-colors">
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="text-sm font-bold text-[#0F172A] tabular-nums">
                        {h.total_weight_kg.toLocaleString('id-ID')} kg · {h.bunches_count} janjang
                      </div>
                      <div className="text-xs text-slate-600 tabular-nums">
                        {h.date} · BJR {h.bjr.toFixed(2)} kg ·{' '}
                        {h.rotation_days !== null ? `Rotasi ${h.rotation_days} hr` : 'Panen awal'}
                      </div>
                      {(deduction > 0 || (h.loose_fruit_kg ?? 0) > 0) && (
                        <div className="flex flex-wrap gap-1.5 text-[11px] font-semibold tabular-nums">
                          {deduction > 0 && (
                            <span className="px-2 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-800">
                              Pot. {deduction.toLocaleString('id-ID')} kg · Netto {netKg.toLocaleString('id-ID')} kg
                            </span>
                          )}
                          {(h.loose_fruit_kg ?? 0) > 0 && (
                            <span className="px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-[#1B4332]">
                              Brondolan {h.loose_fruit_kg?.toLocaleString('id-ID')} kg
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <div className="text-right">
                        <div className="text-xs sm:text-sm font-extrabold text-[#2D6A4F] tabular-nums">
                          {formatIdr(h.gross_revenue_idr)}
                        </div>
                        <div className="text-[11px] text-slate-500 tabular-nums">
                          @ {formatIdr(h.price_per_kg_idr)}/kg
                        </div>
                      </div>
                      {(onUpdateHarvest || onDeleteHarvest) && (
                        <button
                          type="button"
                          onClick={() => openEditHarvestModal(h)}
                          aria-label={`Edit atau hapus panen ${h.date} ${h.total_weight_kg} kg`}
                          title="Edit atau hapus catatan panen"
                          className="min-h-[40px] min-w-[40px] rounded-xl border border-slate-200 bg-white hover:bg-emerald-50 hover:border-[#2D6A4F]/50 text-slate-600 hover:text-[#1B4332] flex items-center justify-center shrink-0 transition-colors"
                        >
                          <Pencil className="w-4 h-4" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Cashbook Ledger */}
        <section className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-[#0F172A]">Buku Kas Terstruktur</h2>
              <span className="text-xs font-semibold text-slate-600 tabular-nums">
                {cashFilter === 'all'
                  ? `${blockCash.length} transaksi`
                  : `${filteredCash.length} dari ${blockCash.length} transaksi`}
              </span>
            </div>

            {blockCash.length > 0 && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div
                  role="tablist"
                  aria-label="Filter kelompok transaksi buku kas"
                  className="inline-flex bg-[#F8FAFC] border border-slate-200 rounded-xl p-1 gap-1 self-start overflow-x-auto max-w-full"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={cashFilter === 'all'}
                    onClick={() => setCashFilter('all')}
                    className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-bold whitespace-nowrap transition-colors ${
                      cashFilter === 'all'
                        ? 'bg-[#1B4332] text-white'
                        : 'text-slate-700 hover:bg-slate-200/60'
                    }`}
                  >
                    Semua ({blockCash.length})
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={cashFilter === 'income'}
                    onClick={() => setCashFilter('income')}
                    className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-bold whitespace-nowrap transition-colors ${
                      cashFilter === 'income'
                        ? 'bg-[#2D6A4F] text-white'
                        : 'text-[#2D6A4F] hover:bg-emerald-50'
                    }`}
                  >
                    Pemasukan ({incomeTxCount})
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={cashFilter === 'expense'}
                    onClick={() => setCashFilter('expense')}
                    className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-bold whitespace-nowrap transition-colors ${
                      cashFilter === 'expense'
                        ? 'bg-[#9B2226] text-white'
                        : 'text-[#9B2226] hover:bg-red-50'
                    }`}
                  >
                    Pengeluaran ({expenseTxCount})
                  </button>
                </div>

                {cashFilter !== 'all' && (
                  <div
                    className={`text-xs font-extrabold tabular-nums ${
                      cashFilter === 'income' ? 'text-[#2D6A4F]' : 'text-[#9B2226]'
                    }`}
                  >
                    {cashFilter === 'income'
                      ? `Total Pemasukan: + ${formatIdr(Math.abs(filteredSubtotalIdr))}`
                      : `Total Pengeluaran: - ${formatIdr(Math.abs(filteredSubtotalIdr))}`}
                  </div>
                )}
              </div>
            )}
          </div>
          {blockCash.length === 0 ? (
            <div className="p-6 text-center text-sm text-slate-600">
              Belum ada transaksi kas pada blok ini.
            </div>
          ) : filteredCash.length === 0 ? (
            <div className="p-6 text-center text-sm text-slate-600">
              {cashFilter === 'income'
                ? 'Belum ada catatan pemasukan pada blok ini.'
                : 'Belum ada catatan pengeluaran pada blok ini.'}
            </div>
          ) : (
            <div className="divide-y divide-slate-200 max-h-[480px] overflow-y-auto">
              {filteredCash.map((c) => (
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
                        {c.date} ·{' '}
                        {c.category === 'harvest'
                          ? 'Panen TBS'
                          : (EXPENSE_CATEGORY_LABELS as Record<string, string>)[c.category] ?? c.category}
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

      {editingEntry && (
        <EditCashbookModal
          entry={editingEntry}
          harvests={harvests}
          fertilizations={fertilizations}
          onClose={() => setEditingEntry(null)}
          onUpdate={onUpdateCashEntry}
          onDelete={onDeleteCashEntry}
          onNotice={setExpSavedNotice}
        />
      )}

      {editingHarvest && (
        <EditHarvestModal
          harvest={editingHarvest}
          blockHarvests={blockHarvests}
          onClose={() => setEditingHarvest(null)}
          onUpdateHarvest={onUpdateHarvest}
          onDeleteHarvest={onDeleteHarvest}
          onNotice={setExpSavedNotice}
        />
      )}

      {showExpenseForm && (
        <ManualExpenseModal
          block={block}
          onClose={() => setShowExpenseForm(false)}
          onAddCashEntry={onAddCashEntry}
          onNotice={setExpSavedNotice}
        />
      )}
    </div>
  );
};
