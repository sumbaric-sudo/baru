import React, { useMemo, useState } from 'react';
import { CloudRain, Sun, CheckCircle2, AlertTriangle, ShieldAlert, UserCog } from 'lucide-react';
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
  onOpenProfile?: () => void;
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
  onOpenProfile,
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

  return (
    <div className="space-y-6">
      {/* Block Summary Header */}
      <section className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="text-xs font-semibold text-slate-600 flex flex-wrap items-center gap-2">
            <span>{block.farmer_name}</span>
            <span aria-hidden="true">·</span>
            <span>{block.village_name}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">{block.farmer_group_code}</span>
            <span aria-hidden="true">·</span>
            <span>
              Kelas Lahan {metrics.landClass} · {plan.ageLabel}
            </span>
          </div>
          <h1 className="text-2xl md:text-3xl font-extrabold text-[#0F172A] tracking-tight mt-1">
            {block.block_name}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onOpenProfile && (
            <button
              type="button"
              onClick={onOpenProfile}
              className="min-h-[48px] px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-emerald-50 text-sm font-semibold text-[#1B4332] flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <UserCog className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Edit Profil / Lahan</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onGoToTab('kebun')}
            className="min-h-[48px] px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-sm font-semibold text-[#0F172A] whitespace-nowrap shrink-0"
          >
            Lihat Dosis Pupuk
          </button>
          <button
            type="button"
            onClick={onOpenQuickHarvest}
            className="min-h-[48px] px-4 py-2 rounded-xl bg-[#1B4332] hover:bg-[#2D6A4F] text-white text-sm font-bold whitespace-nowrap shrink-0"
          >
            + Catat Panen Cepat
          </button>
        </div>
      </section>

      {/* Banner Weather Gatekeeper */}
      <section
        aria-label="Weather Gatekeeper Jendela Pemupukan"
        className={`rounded-2xl border-[1.5px] p-4 md:p-5 ${
          weather.status === 'OPTIMAL'
            ? 'bg-emerald-50/70 border-[#2D6A4F] text-[#1B4332]'
            : weather.status === 'DELAY_HEAVY_RAIN'
            ? 'bg-[#FDECEC] border-[#9B2226] text-[#9B2226]'
            : 'bg-[#FDF6E7] border-[#B58328] text-[#7A5512]'
        }`}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 shrink-0">
              {weather.status === 'OPTIMAL' ? (
                <CheckCircle2 className="w-6 h-6 text-[#1B4332]" aria-hidden="true" />
              ) : weather.status === 'DELAY_HEAVY_RAIN' ? (
                <ShieldAlert className="w-6 h-6 text-[#9B2226]" aria-hidden="true" />
              ) : (
                <AlertTriangle className="w-6 h-6 text-[#B58328]" aria-hidden="true" />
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
              <p className="text-sm mt-1 opacity-90 tabular-nums">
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
            className="flex flex-wrap items-center gap-1.5 shrink-0"
          >
            <button
              type="button"
              onClick={() => onChangeWeather('OPTIMAL', 54, 2)}
              className={`min-h-[44px] md:min-h-[48px] px-3 py-2 rounded-xl text-xs font-bold border flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                weather.status === 'OPTIMAL'
                  ? 'bg-[#1B4332] text-white border-[#1B4332]'
                  : 'bg-white text-[#0F172A] border-slate-300'
              }`}
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Optimal (54 mm)</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeWeather('DELAY_HEAVY_RAIN', 148, 0)}
              className={`min-h-[44px] md:min-h-[48px] px-3 py-2 rounded-xl text-xs font-bold border flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                weather.status === 'DELAY_HEAVY_RAIN'
                  ? 'bg-[#9B2226] text-white border-[#9B2226]'
                  : 'bg-white text-[#0F172A] border-slate-300'
              }`}
            >
              <CloudRain className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Hujan &gt;120 mm</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeWeather('DELAY_DROUGHT', 4, 16)}
              className={`min-h-[44px] md:min-h-[48px] px-3 py-2 rounded-xl text-xs font-bold border flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                weather.status === 'DELAY_DROUGHT'
                  ? 'bg-[#B58328] text-white border-[#B58328]'
                  : 'bg-white text-[#0F172A] border-slate-300'
              }`}
            >
              <Sun className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Kekeringan (16 hr)</span>
            </button>
          </div>
        </div>
      </section>

      {/* Non-Certified Seed Warning Banner (if applicable) */}
      {plan.isHypotheticalBlanket && (
        <div className="rounded-2xl border-[1.5px] border-[#B58328] bg-[#FDF6E7] p-4 text-[#7A5512]">
          <div className="text-sm font-bold">
            Rekomendasi Hipotesis — Blanket Terkalibrasi (75%)
          </div>
          <p className="text-sm mt-1">
            Blok ini menggunakan bibit non-sertifikat / asal tidak diketahui. Dosis pupuk dan target produktivitas dikalibrasi sebesar 75% untuk mencegah pemborosan biaya.
          </p>
        </div>
      )}

      {/* Grid KPI 2x2 (Always clean, tabular-nums, high contrast) */}
      <section aria-label="Indikator Kinerja Utama Kebun" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border-[1.5px] border-[#CBD5E1] p-5">
          <div className="text-xs font-bold text-slate-600 uppercase tracking-wide">
            Proyeksi Produktivitas
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-[#1B4332] tabular-nums">
              {metrics.annualizedProductivityTonHaYr.toFixed(1)}
            </span>
            <span className="text-sm font-semibold text-slate-600">ton/ha/thn</span>
          </div>
          <div className="mt-2 text-xs text-slate-600 tabular-nums">
            Target PMH ({metrics.landClass}):{' '}
            <span className="font-bold text-[#0F172A]">{metrics.targetYieldTonHaYr.toFixed(1)} ton/ha/thn</span>
          </div>
        </div>

        <div className="bg-white rounded-2xl border-[1.5px] border-[#CBD5E1] p-5">
          <div className="text-xs font-bold text-slate-600 uppercase tracking-wide">
            BJR Rata-rata Tertimbang
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-[#0F172A] tabular-nums">
              {metrics.weightedAvgBjr.toFixed(2)}
            </span>
            <span className="text-sm font-semibold text-slate-600">kg/janjang</span>
          </div>
          <div className="mt-2 text-xs text-slate-600 tabular-nums">
            Total terukur:{' '}
            <span className="font-bold text-[#0F172A]">{metrics.totalBunches.toLocaleString('id-ID')} janjang</span>
          </div>
        </div>

        <div className="bg-white rounded-2xl border-[1.5px] border-[#CBD5E1] p-5">
          <div className="text-xs font-bold text-slate-600 uppercase tracking-wide">
            HPP per kg TBS
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-[#0F172A] tabular-nums">
              {formatIdr(metrics.hppPerKgTbsIdr)}
            </span>
            <span className="text-sm font-semibold text-slate-600">/kg</span>
          </div>
          <div className="mt-2 text-xs text-slate-600 tabular-nums">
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

        <div className="bg-white rounded-2xl border-[1.5px] border-[#CBD5E1] p-5">
          <div className="text-xs font-bold text-slate-600 uppercase tracking-wide">
            Realisasi Pupuk Tahun Ini
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-[#2D6A4F] tabular-nums">
              {metrics.fertilizerCompliancePct}%
            </span>
            <span className="text-sm font-semibold text-slate-600 tabular-nums">
              ({metrics.realizedSacksYear}/{metrics.recommendedSacksYear} sak)
            </span>
          </div>
          <div className="mt-3 w-full h-2.5 bg-slate-200 rounded-full overflow-hidden">
            <div
              className="h-full bg-[#2D6A4F] rounded-full transition-all"
              style={{ width: `${metrics.fertilizerCompliancePct}%` }}
            />
          </div>
        </div>
      </section>

      {/* Synchronized Charts Section */}
      <section aria-label="Grafik Tersinkronisasi Kinerja Kebun" className="space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-baseline justify-between gap-1.5 border-b border-slate-200 pb-2.5">
          <h2 className="text-lg font-bold text-[#0F172A]">
            Grafik Tersinkronisasi Bulanan
          </h2>
          {activePoint && (
            <div className="text-xs md:text-sm font-semibold text-slate-700 tabular-nums">
              <span className="text-[#1B4332] font-bold">Sorotan {activePoint.monthLabel}:</span>{' '}
              {activePoint.weightTons.toFixed(2)} ton · BJR {activePoint.avgBjr.toFixed(2)} kg · Masuk{' '}
              <span className="text-[#2D6A4F]">{formatIdr(activePoint.incomeIdr)}</span> · Keluar{' '}
              <span className="text-[#9B2226]">{formatIdr(activePoint.expenseIdr)}</span>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Chart 1: Tonase Bulanan & Tren BJR vs Target PMH */}
          <div className="bg-white rounded-2xl border-[1.5px] border-[#CBD5E1] p-5">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div>
                <h3 className="text-base font-bold text-[#0F172A]">
                  Tonase Bulanan &amp; Tren BJR
                </h3>
                <p className="text-xs text-slate-600 tabular-nums">
                  Target bulanan setara PMH: {targetMonthlyTon.toFixed(2)} ton/bln
                </p>
              </div>
              <div className="flex items-center gap-3 text-xs font-semibold">
                <span className="flex items-center gap-1 text-[#1B4332]">
                  <span className="w-3 h-3 rounded-sm bg-[#1B4332] inline-block" /> Tonase
                </span>
                <span className="flex items-center gap-1 text-[#B58328]">
                  <span className="w-3 h-0.5 bg-[#B58328] inline-block" /> BJR (kg)
                </span>
              </div>
            </div>

            {monthlyData.length === 0 ? (
              <div className="h-48 flex items-center justify-center text-sm text-slate-500">
                Belum ada riwayat panen untuk grafik.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <svg
                  viewBox="0 0 420 200"
                  className="w-full h-52 select-none"
                  role="img"
                  aria-label="Grafik Tonase Bulanan dan Tren BJR"
                >
                  {/* Grid lines */}
                  {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                    const y = 165 - t * 135;
                    return (
                      <line
                        key={t}
                        x1={36}
                        y1={y}
                        x2={405}
                        y2={y}
                        stroke="#E2E8F0"
                        strokeWidth={1}
                      />
                    );
                  })}

                  {/* Target PMH horizontal dashed reference */}
                  {targetMonthlyTon > 0 && targetMonthlyTon <= maxWeight * 1.4 && (
                    <line
                      x1={36}
                      y1={165 - Math.min(1, targetMonthlyTon / (maxWeight * 1.35)) * 135}
                      x2={405}
                      y2={165 - Math.min(1, targetMonthlyTon / (maxWeight * 1.35)) * 135}
                      stroke="#2D6A4F"
                      strokeDasharray="4 4"
                      strokeWidth={1.5}
                    />
                  )}

                  {/* Bars */}
                  {monthlyData.map((pt, idx) => {
                    const step = 360 / monthlyData.length;
                    const barW = Math.min(36, step * 0.56);
                    const cx = 42 + idx * step + step / 2;
                    const barH = (pt.weightTons / (maxWeight * 1.35)) * 135;
                    const isSelected = activePoint?.monthKey === pt.monthKey;
                    const labelInside = barH >= 22;

                    return (
                      <g
                        key={pt.monthKey}
                        className="cursor-pointer"
                        onMouseEnter={() => setHoveredMonthKey(pt.monthKey)}
                        onClick={() => setHoveredMonthKey(pt.monthKey)}
                      >
                        <rect
                          x={cx - barW / 2}
                          y={165 - barH}
                          width={barW}
                          height={Math.max(2, barH)}
                          rx={4}
                          fill={isSelected ? '#1B4332' : '#52796F'}
                        />
                        <text
                          x={cx}
                          y={184}
                          textAnchor="middle"
                          fontSize={10}
                          fontWeight={isSelected ? 700 : 500}
                          fill="#334155"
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

                  {/* BJR Trend Polyline (only across months with actual harvests) */}
                  {monthlyData.filter((d) => d.avgBjr > 0).length > 1 && (
                    <polyline
                      fill="none"
                      stroke="#B58328"
                      strokeWidth={2.5}
                      points={monthlyData
                        .map((pt, idx) => ({ pt, idx }))
                        .filter(({ pt }) => pt.avgBjr > 0)
                        .map(({ pt, idx }) => {
                          const step = 360 / monthlyData.length;
                          const cx = 42 + idx * step + step / 2;
                          const y = 165 - (pt.avgBjr / (maxBjr * 1.15)) * 135;
                          return `${cx},${y}`;
                        })
                        .join(' ')}
                    />
                  )}
                  {monthlyData.map((pt, idx) => {
                    if (pt.avgBjr <= 0) return null;
                    const step = 360 / monthlyData.length;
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
          <div className="bg-white rounded-2xl border-[1.5px] border-[#CBD5E1] p-5">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div>
                <h3 className="text-base font-bold text-[#0F172A]">
                  Pendapatan vs Pengeluaran
                </h3>
                <p className="text-xs text-slate-600">
                  Klik atau arahkan ke bulan untuk menyinkronkan grafik
                </p>
              </div>
              <div className="flex items-center gap-3 text-xs font-semibold">
                <span className="flex items-center gap-1 text-[#2D6A4F]">
                  <span className="w-3 h-3 rounded-sm bg-[#2D6A4F] inline-block" /> Masuk
                </span>
                <span className="flex items-center gap-1 text-[#9B2226]">
                  <span className="w-3 h-3 rounded-sm bg-[#9B2226] inline-block" /> Keluar
                </span>
              </div>
            </div>

            {monthlyData.length === 0 ? (
              <div className="h-48 flex items-center justify-center text-sm text-slate-500">
                Belum ada transaksi kas pada blok ini.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <svg
                  viewBox="0 0 420 200"
                  className="w-full h-52 select-none"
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
                        x2={405}
                        y2={y}
                        stroke="#E2E8F0"
                        strokeWidth={1}
                      />
                    );
                  })}

                  {monthlyData.map((pt, idx) => {
                    const step = 360 / monthlyData.length;
                    const barW = Math.min(18, step * 0.32);
                    const cx = 42 + idx * step + step / 2;
                    const incH = (pt.incomeIdr / (maxCash * 1.15)) * 135;
                    const expH = (pt.expenseIdr / (maxCash * 1.15)) * 135;
                    const isSelected = activePoint?.monthKey === pt.monthKey;

                    return (
                      <g
                        key={pt.monthKey}
                        className="cursor-pointer"
                        onMouseEnter={() => setHoveredMonthKey(pt.monthKey)}
                        onClick={() => setHoveredMonthKey(pt.monthKey)}
                      >
                        {isSelected && (
                          <rect
                            x={cx - step * 0.42}
                            y={18}
                            width={step * 0.84}
                            height={152}
                            rx={6}
                            fill="#F1F5F9"
                          />
                        )}
                        <rect
                          x={cx - barW - 2}
                          y={165 - incH}
                          width={barW}
                          height={Math.max(2, incH)}
                          rx={3}
                          fill="#2D6A4F"
                        />
                        <rect
                          x={cx + 2}
                          y={165 - expH}
                          width={barW}
                          height={Math.max(2, expH)}
                          rx={3}
                          fill="#9B2226"
                        />
                        <text
                          x={cx}
                          y={184}
                          textAnchor="middle"
                          fontSize={10}
                          fontWeight={isSelected ? 700 : 500}
                          fill="#334155"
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
        <section className="bg-white rounded-2xl border-[1.5px] border-[#CBD5E1] p-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-[#0F172A]">
                Ringkasan Agronomi Profesional — {block.block_name}
              </h3>
              <p className="text-xs text-slate-600 mt-0.5 tabular-nums">
                Kerapatan SPH: {plan.sph} pokok/ha · Status Kesehatan: {metrics.healthLabel}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onGoToTab('dokter')}
              className="min-h-[48px] px-4 py-2 rounded-xl border-[1.5px] border-[#1B4332] text-[#1B4332] hover:bg-emerald-50 text-sm font-bold"
            >
              Buka Dokter Sawit v1.9
            </button>
          </div>
        </section>
      )}
    </div>
  );
};
