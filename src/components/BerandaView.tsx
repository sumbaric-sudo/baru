import React, { useMemo, useState } from 'react';
import {
  CloudRain,
  Sun,
  CheckCircle2,
  AlertTriangle,
  ShieldAlert,
  Plus,
  Sprout,
  Scale,
  Coins,
  TrendingUp,
  ArrowRight,
  MapPin,
} from 'lucide-react';
import type {
  BlockProfile,
  CashbookEntry,
  DiagnosticReport,
  FarmerViewMode,
  FertilizationLog,
  HarvestLog,
  WeatherState,
  WeatherWindowStatus,
} from '../types/agronomy';
import {
  buildMonthlyChartData,
  calculateBlockMetrics,
  formatIdr,
} from '../utils/farmMetrics';
import { calculateSmartPmhPlan } from '../utils/agronomyEngine';

interface BerandaViewProps {
  block: BlockProfile;
  farmerMode: FarmerViewMode;
  weather: WeatherState;
  harvests: HarvestLog[];
  fertilizations: FertilizationLog[];
  cashbook: CashbookEntry[];
  diagnostics: DiagnosticReport[];
  onChangeWeather: (status: WeatherWindowStatus, rainfall7d: number, dryDays: number) => void;
  onOpenQuickHarvest: () => void;
  onGoToTab: (tab: 'kebun' | 'dokter' | 'panen') => void;
}

export const BerandaView: React.FC<BerandaViewProps> = ({
  block,
  farmerMode,
  weather,
  harvests,
  fertilizations,
  cashbook,
  diagnostics,
  onChangeWeather,
  onOpenQuickHarvest,
  onGoToTab,
}) => {
  const applyLab = farmerMode === 'profesional';
  const plan = useMemo(
    () => calculateSmartPmhPlan(block, { applyLabCorrection: applyLab }),
    [block, applyLab]
  );

  const metrics = useMemo(
    () =>
      calculateBlockMetrics(block, harvests, fertilizations, cashbook, diagnostics, {
        applyLabCorrection: applyLab,
      }),
    [block, harvests, fertilizations, cashbook, diagnostics, applyLab]
  );

  const monthlyData = useMemo(
    () => buildMonthlyChartData(block.id, harvests, cashbook),
    [block.id, harvests, cashbook]
  );

  const [hoveredMonthKey, setHoveredMonthKey] = useState<string | null>(null);

  React.useEffect(() => {
    setHoveredMonthKey(null);
  }, [block.id]);

  const activePoint = useMemo(() => {
    if (monthlyData.length === 0) return null;
    if (hoveredMonthKey) {
      return monthlyData.find((m) => m.monthKey === hoveredMonthKey) ?? monthlyData[monthlyData.length - 1];
    }
    return monthlyData[monthlyData.length - 1];
  }, [monthlyData, hoveredMonthKey]);

  const maxWeight = Math.max(1, ...monthlyData.map((d) => d.weightTons));
  const maxBjr = Math.max(22, ...monthlyData.map((d) => d.avgBjr));
  const maxCash = Math.max(
    1000000,
    ...monthlyData.map((d) => Math.max(d.incomeIdr, d.expenseIdr))
  );

  const targetMonthlyTon = Math.round(((plan.targetYieldTonHaYr * block.area_ha) / 12) * 100) / 100;
  const chartSvgWidth = Math.max(420, 64 + monthlyData.length * 52);
  const chartPlotSpan = chartSvgWidth - 57;
  const chartPlotRight = chartSvgWidth - 15;

  return (
    <div className="space-y-6">
      {/* Block Summary Header (Clean editorial metadata, zero-pill discipline) */}
      <section className="rounded-2xl bg-gradient-to-br from-white via-white to-emerald-50/40 border border-slate-200/90 shadow-xs p-5 md:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold text-slate-600">
            <span className="inline-flex items-center gap-1 text-[#1B4332]">
              <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{block.village_name}</span>
            </span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span className="text-slate-700">{block.farmer_name}</span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span className="font-mono text-slate-700">{block.farmer_group_code}</span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span className="text-slate-700 tabular-nums">
              Kelas {metrics.landClass} · {plan.ageLabel} · {block.area_ha} ha
            </span>
          </div>
          <h1 className="text-2xl md:text-3xl font-extrabold text-[#0F172A] tracking-tight">
            {block.block_name}
          </h1>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-nowrap items-center gap-2 sm:gap-2.5 w-full md:w-auto shrink-0">
          <button
            type="button"
            onClick={() => onGoToTab('kebun')}
            className="min-h-[46px] px-2.5 sm:px-4 py-2 rounded-xl border border-slate-200/90 bg-white hover:bg-slate-50 hover:border-slate-300 text-[11px] min-[375px]:text-xs sm:text-sm font-semibold text-[#0F172A] shadow-2xs flex items-center justify-center gap-1 sm:gap-1.5 whitespace-nowrap transition-all duration-150"
          >
            <span className="truncate">Lihat Dosis Pupuk</span>
            <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-400 shrink-0" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onOpenQuickHarvest}
            className="min-h-[46px] px-2.5 sm:px-4 py-2 rounded-xl bg-[#1B4332] hover:bg-[#2D6A4F] text-white text-[11px] min-[375px]:text-xs sm:text-sm font-bold shadow-xs hover:shadow-sm flex items-center justify-center gap-1 sm:gap-1.5 whitespace-nowrap transition-all duration-150"
          >
            <Plus className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true" />
            <span className="truncate">Catat Panen Cepat</span>
          </button>
        </div>
      </section>

      {/* Banner Weather Gatekeeper */}
      <section
        aria-label="Weather Gatekeeper Jendela Pemupukan"
        className={`rounded-2xl border p-4 md:p-5 shadow-xs transition-colors ${
          weather.status === 'OPTIMAL'
            ? 'bg-gradient-to-r from-emerald-50/80 to-white border-[#2D6A4F]/35 text-[#1B4332]'
            : weather.status === 'DELAY_HEAVY_RAIN'
            ? 'bg-gradient-to-r from-[#FDECEC] to-white border-[#9B2226]/40 text-[#9B2226]'
            : 'bg-gradient-to-r from-[#FDF6E7] to-white border-[#B58328]/45 text-[#7A5512]'
        }`}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                weather.status === 'OPTIMAL'
                  ? 'bg-[#1B4332]/10 text-[#1B4332]'
                  : weather.status === 'DELAY_HEAVY_RAIN'
                  ? 'bg-[#9B2226]/10 text-[#9B2226]'
                  : 'bg-[#B58328]/15 text-[#B58328]'
              }`}
            >
              {weather.status === 'OPTIMAL' ? (
                <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
              ) : weather.status === 'DELAY_HEAVY_RAIN' ? (
                <ShieldAlert className="w-5 h-5" aria-hidden="true" />
              ) : (
                <AlertTriangle className="w-5 h-5" aria-hidden="true" />
              )}
            </div>
            <div>
              <div className="text-sm font-extrabold">
                Weather Gatekeeper:{' '}
                {weather.status === 'OPTIMAL'
                  ? 'Jendela Pemupukan Optimal'
                  : weather.status === 'DELAY_HEAVY_RAIN'
                  ? 'TUNDA PEMUPUKAN — Hujan Lebat (>120 mm)'
                  : 'TUNDA PEMUPUKAN — Kekeringan Lahan'}
              </div>
              <p className="text-sm mt-1 opacity-90 tabular-nums leading-relaxed">
                {weather.status === 'OPTIMAL' &&
                  `Curah hujan 7 hari terakhir ${weather.rainfall_7d_mm} mm (${weather.dry_days_consecutive} hari kering). Tanah lembap ideal untuk penaburan pupuk.`}
                {weather.status === 'DELAY_HEAVY_RAIN' &&
                  `Curah hujan 7 hari mencapai ${weather.rainfall_7d_mm} mm (>120 mm). Risiko tinggi pencucian hara (run-off & leaching). Tunda tabur hingga hujan mereda.`}
                {weather.status === 'DELAY_DROUGHT' &&
                  `Sudah ${weather.dry_days_consecutive} hari tanpa hujan memadai (curah hujan ${weather.rainfall_7d_mm} mm). Risiko penguapan Urea & pupuk tidak larut.`}
              </p>
            </div>
          </div>

          <div
            role="group"
            aria-label="Simulasi Kondisi Cuaca Kebun"
            className="inline-flex flex-wrap items-center gap-1.5 bg-white/80 p-1 rounded-xl border border-slate-200/80 shrink-0"
          >
            <button
              type="button"
              onClick={() => onChangeWeather('OPTIMAL', 54, 2)}
              className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all ${
                weather.status === 'OPTIMAL'
                  ? 'bg-[#1B4332] text-white shadow-xs'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Optimal (54 mm)</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeWeather('DELAY_HEAVY_RAIN', 148, 0)}
              className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all ${
                weather.status === 'DELAY_HEAVY_RAIN'
                  ? 'bg-[#9B2226] text-white shadow-xs'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <CloudRain className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Hujan &gt;120 mm</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeWeather('DELAY_DROUGHT', 4, 16)}
              className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all ${
                weather.status === 'DELAY_DROUGHT'
                  ? 'bg-[#B58328] text-white shadow-xs'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Sun className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Kekeringan (16 hr)</span>
            </button>
          </div>
        </div>
      </section>

      {/* Non-Certified Seed Warning Banner (if applicable) */}
      {plan.isHypotheticalBlanket && (
        <div className="rounded-2xl border border-[#B58328]/45 bg-[#FDF6E7]/90 p-4 text-[#7A5512] shadow-2xs">
          <div className="text-sm font-bold">
            Rekomendasi Hipotesis — Blanket Terkalibrasi (75%)
          </div>
          <p className="text-sm mt-1">
            Blok ini menggunakan bibit non-sertifikat / asal tidak diketahui. Dosis pupuk dan target produktivitas dikalibrasi sebesar 75% untuk mencegah pemborosan biaya.
          </p>
        </div>
      )}

      {/* Grid KPI 2x2 (Soft shadows, tinted icon badges, clean spacing) */}
      <section aria-label="Indikator Kinerja Utama Kebun" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs hover:shadow-md hover:border-slate-300/80 transition-all duration-200 p-5 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2">
            <div className="text-xs font-bold text-slate-500 uppercase tracking-wide">
              Proyeksi Produktivitas
            </div>
            <span className="w-8 h-8 rounded-xl bg-emerald-50 text-[#1B4332] flex items-center justify-center shrink-0">
              <TrendingUp className="w-4 h-4" aria-hidden="true" />
            </span>
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-[#1B4332] tabular-nums">
              {metrics.annualizedProductivityTonHaYr.toFixed(1)}
            </span>
            <span className="text-sm font-semibold text-slate-500">ton/ha/thn</span>
          </div>
          <div className="mt-3 pt-2.5 border-t border-slate-100 text-xs text-slate-600 tabular-nums">
            Target PMH ({metrics.landClass}):{' '}
            <span className="font-bold text-[#0F172A]">{metrics.targetYieldTonHaYr.toFixed(1)} ton/ha/thn</span>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs hover:shadow-md hover:border-slate-300/80 transition-all duration-200 p-5 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2">
            <div className="text-xs font-bold text-slate-500 uppercase tracking-wide">
              BJR Rata-rata Tertimbang
            </div>
            <span className="w-8 h-8 rounded-xl bg-amber-50 text-[#B58328] flex items-center justify-center shrink-0">
              <Scale className="w-4 h-4" aria-hidden="true" />
            </span>
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-[#0F172A] tabular-nums">
              {metrics.weightedAvgBjr.toFixed(2)}
            </span>
            <span className="text-sm font-semibold text-slate-500">kg/janjang</span>
          </div>
          <div className="mt-3 pt-2.5 border-t border-slate-100 text-xs text-slate-600 tabular-nums">
            Total terukur:{' '}
            <span className="font-bold text-[#0F172A]">{metrics.totalBunches.toLocaleString('id-ID')} janjang</span>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs hover:shadow-md hover:border-slate-300/80 transition-all duration-200 p-5 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2">
            <div className="text-xs font-bold text-slate-500 uppercase tracking-wide">
              HPP per kg TBS
            </div>
            <span className="w-8 h-8 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
              <Coins className="w-4 h-4" aria-hidden="true" />
            </span>
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-[#0F172A] tabular-nums">
              {formatIdr(metrics.hppPerKgTbsIdr)}
            </span>
            <span className="text-sm font-semibold text-slate-500">/kg</span>
          </div>
          <div className="mt-3 pt-2.5 border-t border-slate-100 text-xs text-slate-600 tabular-nums">
            Arus Kas Bersih:{' '}
            <span
              className={`font-bold ${
                metrics.netCashflowIdr >= 0 ? 'text-[#2D6A4F]' : 'text-[#9B2226]'
              }`}
            >
              {formatIdr(metrics.netCashflowIdr)}
            </span>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs hover:shadow-md hover:border-slate-300/80 transition-all duration-200 p-5 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2">
            <div className="text-xs font-bold text-slate-500 uppercase tracking-wide">
              Realisasi Pupuk Tahun Ini
            </div>
            <span className="w-8 h-8 rounded-xl bg-emerald-50 text-[#2D6A4F] flex items-center justify-center shrink-0">
              <Sprout className="w-4 h-4" aria-hidden="true" />
            </span>
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-[#2D6A4F] tabular-nums">
              {metrics.fertilizerCompliancePct}%
            </span>
            <span className="text-sm font-semibold text-slate-500 tabular-nums">
              ({metrics.realizedSacksYear}/{metrics.recommendedSacksYear} sak)
            </span>
          </div>
          <div className="mt-3 pt-2.5 border-t border-slate-100">
            <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#1B4332] to-[#2D6A4F] rounded-full transition-all duration-300"
                style={{ width: `${metrics.fertilizerCompliancePct}%` }}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Synchronized Charts Section */}
      <section aria-label="Grafik Tersinkronisasi Kinerja Kebun" className="space-y-3.5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2">
          <h2 className="text-lg font-extrabold text-[#0F172A] tracking-tight">
            Grafik Tersinkronisasi Bulanan
          </h2>
          {activePoint && (
            <div className="inline-flex flex-wrap items-center gap-x-2 gap-y-1 text-xs md:text-sm font-semibold text-slate-700 bg-white border border-slate-200/90 rounded-xl px-3.5 py-2 shadow-2xs tabular-nums">
              <span className="text-[#1B4332] font-bold">Sorotan {activePoint.monthLabel}:</span>
              <span>{activePoint.weightTons.toFixed(2)} ton</span>
              <span className="text-slate-300">·</span>
              <span>BJR {activePoint.avgBjr.toFixed(2)} kg</span>
              <span className="text-slate-300">·</span>
              <span>
                Masuk <span className="text-[#2D6A4F] font-bold">{formatIdr(activePoint.incomeIdr)}</span>
              </span>
              <span className="text-slate-300">·</span>
              <span>
                Keluar <span className="text-[#9B2226] font-bold">{formatIdr(activePoint.expenseIdr)}</span>
              </span>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Chart 1: Tonase Bulanan & Tren BJR vs Target PMH */}
          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div>
                <h3 className="text-base font-bold text-[#0F172A]">
                  Tonase Bulanan &amp; Tren BJR
                </h3>
                <p className="text-xs text-slate-500 tabular-nums mt-0.5">
                  Target bulanan setara PMH: {targetMonthlyTon.toFixed(2)} ton/bln
                </p>
              </div>
              <div className="flex items-center gap-3 text-xs font-semibold">
                <span className="flex items-center gap-1.5 text-[#1B4332]">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#1B4332] inline-block" /> Tonase
                </span>
                <span className="flex items-center gap-1.5 text-[#B58328]">
                  <span className="w-3 h-0.5 bg-[#B58328] inline-block rounded-full" /> BJR (kg)
                </span>
              </div>
            </div>

            {monthlyData.length === 0 ? (
              <div className="h-48 flex flex-col items-center justify-center gap-3 text-center px-4 text-sm text-slate-500 bg-slate-50/70 rounded-xl border border-dashed border-slate-200">
                <span>Belum ada riwayat panen untuk grafik.</span>
                <button
                  type="button"
                  onClick={onOpenQuickHarvest}
                  className="min-h-[40px] px-3.5 py-1.5 rounded-lg bg-[#1B4332] hover:bg-[#2D6A4F] text-white text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Catat Panen Pertama</span>
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <svg
                  viewBox={`0 0 ${chartSvgWidth} 200`}
                  width={chartSvgWidth}
                  className="min-w-full h-52 select-none"
                  role="img"
                  aria-label="Grafik Tonase Bulanan dan Tren BJR"
                >
                  {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                    const y = 165 - t * 135;
                    return (
                      <line
                        key={t}
                        x1={36}
                        y1={y}
                        x2={chartPlotRight}
                        y2={y}
                        stroke="#F1F5F9"
                        strokeWidth={1}
                      />
                    );
                  })}

                  {targetMonthlyTon > 0 && targetMonthlyTon <= maxWeight * 1.4 && (
                    <line
                      x1={36}
                      y1={165 - Math.min(1, targetMonthlyTon / (maxWeight * 1.35)) * 135}
                      x2={chartPlotRight}
                      y2={165 - Math.min(1, targetMonthlyTon / (maxWeight * 1.35)) * 135}
                      stroke="#2D6A4F"
                      strokeDasharray="4 4"
                      strokeWidth={1.5}
                    />
                  )}

                  {monthlyData.map((pt, idx) => {
                    const step = chartPlotSpan / monthlyData.length;
                    const barW = Math.min(36, step * 0.56);
                    const cx = 42 + idx * step + step / 2;
                    const barH = pt.weightTons > 0 ? Math.max(2, (pt.weightTons / (maxWeight * 1.35)) * 135) : 0;
                    const isSelected = activePoint?.monthKey === pt.monthKey;
                    const labelInside = barH >= 22;

                    return (
                      <g
                        key={pt.monthKey}
                        tabIndex={0}
                        role="button"
                        aria-label={`${pt.monthLabel}: ${pt.weightTons.toFixed(2)} ton TBS, BJR ${pt.avgBjr.toFixed(2)} kg`}
                        className="cursor-pointer focus:outline-none"
                        onMouseEnter={() => setHoveredMonthKey(pt.monthKey)}
                        onFocus={() => setHoveredMonthKey(pt.monthKey)}
                        onClick={() => setHoveredMonthKey(pt.monthKey)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setHoveredMonthKey(pt.monthKey);
                          }
                        }}
                      >
                        {pt.weightTons > 0 && (
                          <rect
                            x={cx - barW / 2}
                            y={165 - barH}
                            width={barW}
                            height={barH}
                            rx={6}
                            fill={isSelected ? '#1B4332' : '#749C8B'}
                            className="transition-colors duration-150"
                          />
                        )}
                        <text
                          x={cx}
                          y={184}
                          textAnchor="middle"
                          fontSize={10}
                          fontWeight={isSelected ? 700 : 500}
                          fill={isSelected ? '#0F172A' : '#64748B'}
                        >
                          {pt.monthLabel}
                        </text>
                        {pt.weightTons > 0 && (
                          <text
                            x={cx}
                            y={labelInside ? 165 - barH + 13 : 160 - barH}
                            textAnchor="middle"
                            fontSize={9}
                            fontWeight={700}
                            fill={labelInside ? '#FFFFFF' : '#0F172A'}
                          >
                            {pt.weightTons.toFixed(1)}t
                          </text>
                        )}
                      </g>
                    );
                  })}

                  {monthlyData.filter((d) => d.avgBjr > 0).length > 1 && (
                    <polyline
                      fill="none"
                      stroke="#B58328"
                      strokeWidth={2.5}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      points={monthlyData
                        .map((pt, idx) => ({ pt, idx }))
                        .filter(({ pt }) => pt.avgBjr > 0)
                        .map(({ pt, idx }) => {
                          const step = chartPlotSpan / monthlyData.length;
                          const cx = 42 + idx * step + step / 2;
                          const y = 165 - (pt.avgBjr / (maxBjr * 1.15)) * 135;
                          return `${cx},${y}`;
                        })
                        .join(' ')}
                    />
                  )}
                  {monthlyData.map((pt, idx) => {
                    if (pt.avgBjr <= 0) return null;
                    const step = chartPlotSpan / monthlyData.length;
                    const cx = 42 + idx * step + step / 2;
                    const y = 165 - (pt.avgBjr / (maxBjr * 1.15)) * 135;
                    return (
                      <circle
                        key={`bjr-${pt.monthKey}`}
                        cx={cx}
                        cy={y}
                        r={4}
                        fill="#FDF6E7"
                        stroke="#B58328"
                        strokeWidth={2}
                      />
                    );
                  })}
                </svg>
              </div>
            )}
          </div>

          {/* Chart 2: Pendapatan vs Pengeluaran */}
          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div>
                <h3 className="text-base font-bold text-[#0F172A]">
                  Pendapatan vs Pengeluaran
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Klik atau arahkan ke bulan untuk menyinkronkan grafik
                </p>
              </div>
              <div className="flex items-center gap-3 text-xs font-semibold">
                <span className="flex items-center gap-1.5 text-[#2D6A4F]">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#2D6A4F] inline-block" /> Masuk
                </span>
                <span className="flex items-center gap-1.5 text-[#9B2226]">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#9B2226] inline-block" /> Keluar
                </span>
              </div>
            </div>

            {monthlyData.length === 0 ? (
              <div className="h-48 flex flex-col items-center justify-center gap-3 text-center px-4 text-sm text-slate-500 bg-slate-50/70 rounded-xl border border-dashed border-slate-200">
                <span>Belum ada transaksi kas pada blok ini.</span>
                <button
                  type="button"
                  onClick={() => onGoToTab('panen')}
                  className="min-h-[40px] px-3.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-[#1B4332] text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <span>Buka Buku Kas</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <svg
                  viewBox={`0 0 ${chartSvgWidth} 200`}
                  width={chartSvgWidth}
                  className="min-w-full h-52 select-none"
                  role="img"
                  aria-label="Grafik Pendapatan vs Pengeluaran Bulanan"
                >
                  {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                    const y = 165 - t * 135;
                    return (
                      <line
                        key={t}
                        x1={36}
                        y1={y}
                        x2={chartPlotRight}
                        y2={y}
                        stroke="#F1F5F9"
                        strokeWidth={1}
                      />
                    );
                  })}

                  {monthlyData.map((pt, idx) => {
                    const step = chartPlotSpan / monthlyData.length;
                    const barW = Math.min(18, step * 0.32);
                    const cx = 42 + idx * step + step / 2;
                    const incH = pt.incomeIdr > 0 ? Math.max(2, (pt.incomeIdr / (maxCash * 1.15)) * 135) : 0;
                    const expH = pt.expenseIdr > 0 ? Math.max(2, (pt.expenseIdr / (maxCash * 1.15)) * 135) : 0;
                    const isSelected = activePoint?.monthKey === pt.monthKey;

                    return (
                      <g
                        key={pt.monthKey}
                        tabIndex={0}
                        role="button"
                        aria-label={`${pt.monthLabel}: masuk ${formatIdr(pt.incomeIdr)}, keluar ${formatIdr(pt.expenseIdr)}`}
                        className="cursor-pointer focus:outline-none"
                        onMouseEnter={() => setHoveredMonthKey(pt.monthKey)}
                        onFocus={() => setHoveredMonthKey(pt.monthKey)}
                        onClick={() => setHoveredMonthKey(pt.monthKey)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setHoveredMonthKey(pt.monthKey);
                          }
                        }}
                      >
                        {isSelected && (
                          <rect
                            x={cx - step * 0.42}
                            y={18}
                            width={step * 0.84}
                            height={152}
                            rx={8}
                            fill="#F8FAFC"
                            stroke="#E2E8F0"
                            strokeWidth={1}
                          />
                        )}
                        {incH > 0 && (
                          <rect
                            x={cx - barW - 2}
                            y={165 - incH}
                            width={barW}
                            height={incH}
                            rx={4}
                            fill="#2D6A4F"
                          />
                        )}
                        {expH > 0 && (
                          <rect
                            x={cx + 2}
                            y={165 - expH}
                            width={barW}
                            height={expH}
                            rx={4}
                            fill="#9B2226"
                          />
                        )}
                        <text
                          x={cx}
                          y={184}
                          textAnchor="middle"
                          fontSize={10}
                          fontWeight={isSelected ? 700 : 500}
                          fill={isSelected ? '#0F172A' : '#64748B'}
                        >
                          {pt.monthLabel}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Mode Profesional Extra Diagnostic & Cost Card */}
      {farmerMode === 'profesional' && (
        <section className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-[#0F172A]">
                Ringkasan Agronomi Profesional — {block.block_name}
              </h3>
              <p className="text-xs text-slate-600 mt-0.5 tabular-nums">
                Evaluasi kerapatan tegakan, status kesehatan OPT, dan efisiensi biaya blok aktif.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onGoToTab('panen')}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200/90 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-bold transition-colors whitespace-nowrap"
              >
                Rincian HPP &amp; Kas
              </button>
              <button
                type="button"
                onClick={() => onGoToTab('dokter')}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-[#1B4332]/40 bg-emerald-50/50 text-[#1B4332] hover:bg-emerald-50 text-xs sm:text-sm font-bold transition-colors whitespace-nowrap"
              >
                Buka Dokter Sawit v1.9
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1 border-t border-slate-100 text-xs sm:text-sm tabular-nums">
            <div className="pt-2">
              <div className="text-xs text-slate-500 font-semibold">Kerapatan Tegakan (SPH)</div>
              <div className="font-extrabold text-[#0F172A] mt-0.5">{plan.sph} pokok/ha</div>
            </div>
            <div className="pt-2">
              <div className="text-xs text-slate-500 font-semibold">Status Kesehatan Blok</div>
              <div className="font-extrabold text-[#1B4332] mt-0.5">{metrics.healthLabel}</div>
            </div>
            <div className="pt-2">
              <div className="text-xs text-slate-500 font-semibold">Total Berat TBS Tercatat</div>
              <div className="font-extrabold text-[#0F172A] mt-0.5">
                {metrics.totalHarvestWeightKg.toLocaleString('id-ID')} kg
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
