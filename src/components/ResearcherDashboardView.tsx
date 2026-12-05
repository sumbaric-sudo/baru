import React, { useMemo, useState } from 'react';
import { Download, AlertOctagon, RotateCcw, Lock, RefreshCw } from 'lucide-react';
import type {
  BlockProfile,
  CashbookEntry,
  DiagnosticReport,
  FertilizationLog,
  HarvestLog,
  TreatmentCohort,
} from '../types/agronomy';
import {
  aggregateResearchMetrics,
  COHORT_LABELS,
  generateResearchCsv,
  type ResearchFilter,
} from '../utils/farmMetrics';
import { getLocalIsoDate } from '../utils/formHelpers';

interface ResearcherDashboardViewProps {
  blocks: BlockProfile[];
  harvests: HarvestLog[];
  fertilizations: FertilizationLog[];
  cashbook: CashbookEntry[];
  diagnostics: DiagnosticReport[];
  refreshing?: boolean;
  onRefreshData?: () => void;
  onInspectBlock: (blockId: string) => void;
  onLockResearcher?: () => void;
}

export const ResearcherDashboardView: React.FC<ResearcherDashboardViewProps> = ({
  blocks,
  harvests,
  fertilizations,
  cashbook,
  diagnostics,
  refreshing = false,
  onRefreshData,
  onInspectBlock,
  onLockResearcher,
}) => {
  const [villageFilter, setVillageFilter] = useState<string>('ALL');
  const [groupCodeFilter, setGroupCodeFilter] = useState<string>('ALL');
  const [cohortFilter, setCohortFilter] = useState<'ALL' | TreatmentCohort>('ALL');

  const villageOptions = useMemo(
    () => Array.from(new Set(blocks.map((b) => b.village_name))).sort(),
    [blocks]
  );

  const groupCodeOptions = useMemo(
    () => Array.from(new Set(blocks.map((b) => b.farmer_group_code))).sort(),
    [blocks]
  );

  const filter: ResearchFilter = {
    village_name: villageFilter,
    farmer_group_code: groupCodeFilter,
    treatment_cohort: cohortFilter,
  };

  const agg = useMemo(
    () =>
      aggregateResearchMetrics(
        blocks,
        harvests,
        fertilizations,
        cashbook,
        diagnostics,
        filter
      ),
    [blocks, harvests, fertilizations, cashbook, diagnostics, villageFilter, groupCodeFilter, cohortFilter]
  );

  const handleDownloadCsv = () => {
    const csvContent = generateResearchCsv(agg.rows);
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `dataset_penelitian_sawit_${getLocalIsoDate()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleResetFilters = () => {
    setVillageFilter('ALL');
    setGroupCodeFilter('ALL');
    setCohortFilter('ALL');
  };

  return (
    <div className="space-y-6">
      {/* Header & CSV Download CTA */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-extrabold text-[#0F172A] tracking-tight">
            Dasbor Monitoring Penelitian &amp; Pengabdian
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Evaluasi kepatuhan pemupukan Smart PMH, produktivitas TBS, BJR, dan peringatan dini OPT lintas kelompok binaan
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          {onRefreshData && (
            <button
              type="button"
              onClick={onRefreshData}
              disabled={refreshing}
              className="flex-1 sm:flex-none min-h-[48px] px-4 py-2.5 rounded-xl border-[1.5px] border-[#CBD5E1] bg-white hover:bg-slate-50 text-[#0F172A] text-sm font-bold flex items-center justify-center gap-2 whitespace-normal sm:whitespace-nowrap text-center disabled:opacity-60"
            >
              <RefreshCw
                className={`w-4 h-4 shrink-0 ${refreshing ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>{refreshing ? 'Memuat...' : 'Muat Ulang Data Petani'}</span>
            </button>
          )}
          {onLockResearcher && (
            <button
              type="button"
              onClick={onLockResearcher}
              className="flex-1 sm:flex-none min-h-[48px] px-4 py-2.5 rounded-xl border-[1.5px] border-[#9B2226]/40 bg-[#FDECEC] hover:bg-red-100 text-[#9B2226] text-sm font-bold flex items-center justify-center gap-2 whitespace-normal sm:whitespace-nowrap text-center"
            >
              <Lock className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Kunci Mode Peneliti</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleDownloadCsv}
            disabled={agg.rows.length === 0}
            className="w-full sm:w-auto min-h-[48px] px-5 py-2.5 rounded-xl bg-[#1B4332] hover:bg-[#2D6A4F] disabled:opacity-50 text-white text-sm font-bold flex items-center justify-center gap-2 whitespace-normal sm:whitespace-nowrap text-center"
          >
            <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Unduh Dataset Penelitian (.CSV)</span>
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <section
        aria-label="Filter Variabel Penelitian"
        className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end"
      >
        <div>
          <label htmlFor="res-village" className="block text-xs font-bold text-slate-700 mb-1">
            Filter Desa
          </label>
          <select
            id="res-village"
            value={villageFilter}
            onChange={(e) => setVillageFilter(e.target.value)}
            className="w-full min-h-[48px] px-3 rounded-xl border-[1.5px] border-[#CBD5E1] bg-white text-sm font-semibold"
          >
            <option value="ALL">Semua Desa ({villageOptions.length})</option>
            {villageOptions.map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="res-group" className="block text-xs font-bold text-slate-700 mb-1">
            Filter Kode Kelompok Tani
          </label>
          <select
            id="res-group"
            value={groupCodeFilter}
            onChange={(e) => setGroupCodeFilter(e.target.value)}
            className="w-full min-h-[48px] px-3 rounded-xl border-[1.5px] border-[#CBD5E1] bg-white text-sm font-semibold"
          >
            <option value="ALL">Semua Kode Kelompok ({groupCodeOptions.length})</option>
            {groupCodeOptions.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="res-cohort" className="block text-xs font-bold text-slate-700 mb-1">
            Filter Kelompok Perlakuan
          </label>
          <select
            id="res-cohort"
            value={cohortFilter}
            onChange={(e) => setCohortFilter(e.target.value as 'ALL' | TreatmentCohort)}
            className="w-full min-h-[48px] px-3 rounded-xl border-[1.5px] border-[#CBD5E1] bg-white text-sm font-semibold"
          >
            <option value="ALL">Semua Kelompok Perlakuan</option>
            <option value="PERLAKUAN_PMH_UTAMA">Perlakuan PMH Utama</option>
            <option value="DEMPLOT_PENDAMPINGAN">Demplot Pendampingan</option>
            <option value="BLOK_KONTROL_SWADAYA">Blok Kontrol Swadaya</option>
          </select>
        </div>

        <button
          type="button"
          onClick={handleResetFilters}
          className="min-h-[48px] px-4 py-2 rounded-xl border-[1.5px] border-[#CBD5E1] bg-[#F8FAFC] hover:bg-slate-100 text-sm font-bold text-[#0F172A] flex items-center justify-center gap-2"
        >
          <RotateCcw className="w-4 h-4" aria-hidden="true" />
          <span>Reset Filter</span>
        </button>
      </section>

      {/* Program Aggregation KPI Cards */}
      <section aria-label="Kartu Agregasi Program Pengabdian" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5">
          <div className="text-xs font-bold text-slate-600 uppercase">
            Petani Binaan &amp; Luas Lahan
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-[#1B4332] tabular-nums">
              {agg.totalFarmers}
            </span>
            <span className="text-sm font-semibold text-slate-600">petani/blok</span>
          </div>
          <div className="mt-2 text-xs text-slate-600 tabular-nums">
            Total luas terpantau: <strong className="text-[#0F172A]">{agg.totalAreaHa} ha</strong>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5">
          <div className="text-xs font-bold text-slate-600 uppercase">
            Rata-rata Produktivitas &amp; BJR
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-[#0F172A] tabular-nums">
              {agg.avgProductivityTonHaYr.toFixed(1)}
            </span>
            <span className="text-sm font-semibold text-slate-600">ton/ha/thn</span>
          </div>
          <div className="mt-2 text-xs text-slate-600 tabular-nums">
            BJR rata-rata tertimbang: <strong className="text-[#0F172A]">{agg.avgWeightedBjr.toFixed(2)} kg</strong>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5">
          <div className="text-xs font-bold text-slate-600 uppercase">
            Kepatuhan Pemupukan PMH
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-[#2D6A4F] tabular-nums">
              {agg.avgFertilizerCompliancePct}%
            </span>
            <span className="text-sm font-semibold text-slate-600">realisasi sak</span>
          </div>
          <div className="mt-3 w-full h-2.5 bg-slate-200 rounded-full overflow-hidden">
            <div
              className="h-full bg-[#2D6A4F] rounded-full"
              style={{ width: `${agg.avgFertilizerCompliancePct}%` }}
            />
          </div>
        </div>

        <div
          className={`rounded-2xl border p-5 shadow-xs ${
            agg.criticalOptCasesCount > 0
              ? 'bg-[#FDECEC] border-[#9B2226]/60 text-[#9B2226]'
              : 'bg-white border-slate-200/90 text-[#1B4332]'
          }`}
        >
          <div className="text-xs font-bold uppercase">Peringatan Dini OPT Kritis</div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold tabular-nums">
              {agg.criticalOptCasesCount}
            </span>
            <span className="text-sm font-semibold">kasus terverifikasi</span>
          </div>
          <div className="mt-2 text-xs font-medium">
            {agg.criticalOptCasesCount > 0
              ? 'Ganoderma / Ulat Api lintas desa memerlukan pendampingan PHT'
              : 'Tidak ada kasus OPT kritis terverifikasi pada filter aktif'}
          </div>
        </div>
      </section>

      {/* Cohort Comparison Strip */}
      <section className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 space-y-3">
        <h2 className="text-base font-bold text-[#0F172A]">
          Perbandingan Kinerja per Kelompok Perlakuan Riset
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {agg.cohortSummaries.map((cs) => (
            <div
              key={cs.cohort}
              className="p-4 rounded-xl bg-[#F8FAFC] space-y-2"
            >
              <div className="text-sm font-extrabold text-[#1B4332]">{cs.label}</div>
              <div className="grid grid-cols-2 gap-2 text-xs tabular-nums">
                <div>
                  <span className="text-slate-600 block">Blok / Luas</span>
                  <strong className="text-sm text-[#0F172A]">
                    {cs.blockCount} blok ({cs.totalAreaHa} ha)
                  </strong>
                </div>
                <div>
                  <span className="text-slate-600 block">Produktivitas</span>
                  <strong className="text-sm text-[#0F172A]">
                    {cs.avgProductivityTonHaYr.toFixed(1)} t/ha/thn
                  </strong>
                </div>
                <div>
                  <span className="text-slate-600 block">BJR Tertimbang</span>
                  <strong className="text-sm text-[#0F172A]">{cs.avgWeightedBjr.toFixed(2)} kg</strong>
                </div>
                <div>
                  <span className="text-slate-600 block">Kepatuhan Pupuk</span>
                  <strong className="text-sm text-[#2D6A4F]">{cs.avgCompliancePct}%</strong>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Critical OPT Early Warning List (when any) */}
      {agg.criticalOptReports.length > 0 && (
        <section className="rounded-2xl border-[1.5px] border-[#9B2226] bg-[#FDECEC] p-5 space-y-3">
          <div className="flex items-center gap-2 text-[#9B2226]">
            <AlertOctagon className="w-5 h-5 shrink-0" aria-hidden="true" />
            <h2 className="text-base font-extrabold">
              Daftar Kasus OPT Kritis Terverifikasi (Lintas Desa)
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {agg.criticalOptReports.map(({ report, block, symptomTitle }) => (
              <div
                key={report.id}
                className="p-4 rounded-xl bg-white border border-[#9B2226] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="text-sm font-extrabold text-[#9B2226]">{symptomTitle}</div>
                  <div className="text-xs font-semibold text-[#0F172A] mt-0.5">
                    {block.farmer_name} · {block.village_name} ({block.farmer_group_code})
                  </div>
                  <div className="text-xs text-slate-600 mt-0.5 tabular-nums">
                    Skor Bukti {report.evidence_score}% · Cek ulang: {report.recheck_date}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onInspectBlock(block.id)}
                  className="min-h-[48px] px-3.5 py-2 rounded-xl bg-[#9B2226] text-white text-xs font-bold whitespace-nowrap shrink-0"
                >
                  Tinjau Blok
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Farmer Comparison Table */}
      <section className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h2 className="text-base font-bold text-[#0F172A]">
            Tabel Evaluasi &amp; Perbandingan Antar-Petani Binaan
          </h2>
          <span className="text-xs font-semibold text-slate-600 tabular-nums">
            Menampilkan {agg.rows.length} dari {blocks.length} blok
          </span>
        </div>

        {agg.rows.length === 0 ? (
          <div className="p-8 text-center space-y-3">
            <div className="text-sm font-semibold text-slate-700">
              {blocks.length === 0
                ? 'Belum ada data kebun petani yang terdaftar di cloud saat ini.'
                : 'Tidak ada petani binaan yang sesuai dengan kombinasi filter saat ini.'}
            </div>
            {blocks.length > 0 && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="min-h-[48px] px-4 py-2 rounded-xl bg-[#1B4332] text-white text-sm font-bold"
              >
                Tampilkan Semua Data
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="px-4 py-2 text-[11px] font-medium text-slate-500 bg-slate-50 border-b border-slate-200 sm:hidden">
              Geser tabel ke samping untuk melihat seluruh kolom &rarr;
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[920px] text-left border-collapse">
              <thead>
                <tr className="bg-[#F8FAFC] border-b border-slate-200 text-xs font-bold text-slate-600 uppercase">
                  <th className="px-4 py-3">Nama Petani</th>
                  <th className="px-4 py-3">Desa</th>
                  <th className="px-4 py-3">Kode Kelompok</th>
                  <th className="px-4 py-3">Perlakuan Riset</th>
                  <th className="px-3 py-3 text-center">Lahan</th>
                  <th className="px-4 py-3 text-right">Target PMH</th>
                  <th className="px-4 py-3 text-right">Realisasi</th>
                  <th className="px-4 py-3 text-right">BJR</th>
                  <th className="px-4 py-3 text-right">Kepatuhan</th>
                  <th className="px-4 py-3">Status Kesehatan</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {agg.rows.map(({ block, metrics }) => (
                  <tr key={block.id} className="hover:bg-slate-50/75">
                    <td className="px-4 py-3.5 font-bold text-[#0F172A] whitespace-nowrap">
                      {block.farmer_name}
                      <div className="text-xs font-normal text-slate-500">{block.block_name}</div>
                    </td>
                    <td className="px-4 py-3.5 text-slate-700 whitespace-nowrap">
                      {block.village_name}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs font-bold text-[#0F172A] whitespace-nowrap">
                      {block.farmer_group_code}
                    </td>
                    <td className="px-4 py-3.5 text-xs font-semibold text-slate-700 whitespace-nowrap">
                      {COHORT_LABELS[block.treatment_cohort]}
                    </td>
                    <td className="px-3 py-3.5 text-center font-bold text-[#1B4332] whitespace-nowrap">
                      {metrics.landClass}
                    </td>
                    <td className="px-4 py-3.5 text-right tabular-nums whitespace-nowrap">
                      {metrics.targetYieldTonHaYr.toFixed(1)} t/ha
                    </td>
                    <td className="px-4 py-3.5 text-right font-bold tabular-nums whitespace-nowrap">
                      {metrics.annualizedProductivityTonHaYr.toFixed(1)} t/ha
                    </td>
                    <td className="px-4 py-3.5 text-right font-semibold tabular-nums whitespace-nowrap">
                      {metrics.weightedAvgBjr.toFixed(2)} kg
                    </td>
                    <td className="px-4 py-3.5 text-right font-extrabold text-[#2D6A4F] tabular-nums whitespace-nowrap">
                      {metrics.fertilizerCompliancePct}%
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <span
                        className={`text-xs font-extrabold ${
                          metrics.healthStatus === 'HIJAU'
                            ? 'text-[#1B4332]'
                            : metrics.healthStatus === 'KUNING'
                            ? 'text-[#B58328]'
                            : 'text-[#9B2226]'
                        }`}
                      >
                        {metrics.healthStatus} · {metrics.healthLabel}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onInspectBlock(block.id)}
                        className="min-h-[40px] px-3 py-1.5 rounded-lg border border-[#CBD5E1] hover:bg-slate-100 text-xs font-bold text-[#0F172A]"
                      >
                        Buka Blok
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          </>
        )}
      </section>
    </div>
  );
};
