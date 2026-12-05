import React, { useMemo, useState } from 'react';
import { Plus, ArrowUpRight, ArrowDownRight, TrendingUp, Lock } from 'lucide-react';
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
import { PanenIndicatorCharts } from './panen/PanenIndicatorCharts';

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
  onRequestResearcherAccess,
}) => {
  const [showExpenseForm, setShowExpenseForm] = useState(false);
  const [expDate, setExpDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [expCategory, setExpCategory] = useState<Exclude<CashbookCategory, 'harvest'>>('harvest_labor');
  const [expDesc, setExpDesc] = useState('');
  const [expAmount, setExpAmount] = useState('');
  const [expError, setExpError] = useState('');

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
    const amountNum = Number(expAmount);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(expDate)) {
      setExpError('Format tanggal pengeluaran tidak valid.');
      return;
    }
    if (!expDesc.trim()) {
      setExpError('Isi keterangan pengeluaran terlebih dahulu.');
      return;
    }
    if (!Number.isFinite(amountNum) || amountNum <= 0 || amountNum > 10_000_000_000) {
      setExpError('Nominal pengeluaran harus antara Rp 1 sampai Rp 10.000.000.000.');
      return;
    }
    onAddCashEntry({
      block_id: block.id,
      date: expDate,
      type: 'expense',
      category: expCategory,
      description: expDesc.trim(),
      amount_idr: Math.round(amountNum),
    });
    setExpDesc('');
    setExpAmount('');
    setExpError('');
    setShowExpenseForm(false);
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

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowExpenseForm((v) => !v)}
            className="min-h-[48px] px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-sm font-bold text-[#0F172A] flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Catat Pengeluaran</span>
          </button>
          <button
            type="button"
            onClick={onOpenQuickHarvest}
            className="min-h-[48px] px-4 py-2 rounded-xl bg-[#1B4332] hover:bg-[#2D6A4F] text-white text-sm font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Catat Panen Cepat</span>
          </button>
        </div>
      </div>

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
          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <div className="text-xs font-bold text-slate-600 uppercase">Total Pemasukan</div>
            <div className="text-2xl font-extrabold text-[#2D6A4F] mt-1 tabular-nums">
              {formatIdr(metrics.totalIncomeIdr)}
            </div>
            <div className="text-xs text-slate-600 mt-1 tabular-nums">
              {blockHarvests.length} kali transaksi panen TBS
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <div className="text-xs font-bold text-slate-600 uppercase">Total Pengeluaran</div>
            <div className="text-2xl font-extrabold text-[#9B2226] mt-1 tabular-nums">
              {formatIdr(metrics.totalExpenseIdr)}
            </div>
            <div className="text-xs text-slate-600 mt-1 tabular-nums">
              Pupuk, upah, perawatan &amp; langsir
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
          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <div className="text-xs font-bold text-slate-600 uppercase">Total Berat TBS</div>
            <div className="text-2xl font-extrabold text-[#0F172A] mt-1 tabular-nums">
              {metrics.totalHarvestWeightKg.toLocaleString('id-ID')} kg
            </div>
            <div className="text-xs text-slate-600 mt-1 tabular-nums">
              BJR rata-rata: <span className="font-bold">{metrics.weightedAvgBjr.toFixed(2)} kg/jjg</span>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5">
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
                min={1000}
                step={1000}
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
        <section className="bg-white rounded-2xl border-[1.5px] border-[#CBD5E1] overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-base font-bold text-[#0F172A]">Riwayat Panen TBS</h2>
            <span className="text-xs font-semibold text-slate-600 tabular-nums">
              {blockHarvests.length} catatan
            </span>
          </div>
          {blockHarvests.length === 0 ? (
            <div className="p-6 text-center text-sm text-slate-600">
              Belum ada riwayat panen. Tekan &ldquo;Catat Panen Cepat&rdquo; untuk memulai.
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
        <section className="bg-white rounded-2xl border-[1.5px] border-[#CBD5E1] overflow-hidden">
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
                <div key={c.id} className="px-5 py-3.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 sm:gap-3">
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
                  <div
                    className={`text-sm font-extrabold tabular-nums shrink-0 ${
                      c.type === 'income' ? 'text-[#2D6A4F]' : 'text-[#9B2226]'
                    }`}
                  >
                    {c.type === 'income' ? '+' : '-'} {formatIdr(c.amount_idr)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
