import React from 'react';
import type { SmartPmhPlan } from '../../types/agronomy';
import type { AnnualFertilizationProgress } from '../../utils/agronomyEngine';

interface AnnualFertilizationProgressCardProps {
  annualProgress: AnnualFertilizationProgress;
  plan: SmartPmhPlan;
}

export const AnnualFertilizationProgressCard: React.FC<AnnualFertilizationProgressCardProps> = ({
  annualProgress,
  plan,
}) => (
  <section
    data-testid="kebun-annual-fert-progress"
    aria-label="Rincian Target vs Realisasi Pemupukan Tahunan"
    className="bg-white rounded-2xl border border-slate-200 overflow-hidden"
  >
    <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-base sm:text-lg font-extrabold text-[#0F172A]">
            Target vs Realisasi Pemupukan Tahun {annualProgress.year}
          </h2>
          <span className="px-2.5 py-0.5 rounded-lg bg-emerald-50 border border-[#2D6A4F]/30 text-xs font-extrabold text-[#1B4332] tabular-nums">
            {annualProgress.overallPct}% Terealisasi
          </span>
        </div>
        <p className="text-xs text-slate-600 mt-0.5 tabular-nums">
          Periode berjalan: <strong>{annualProgress.activePeriodLabel}</strong> ({annualProgress.toDateSharePct}% porsi tahunan) ·{' '}
          {annualProgress.splitsPerYear}× aplikasi/tahun · {plan.ageLabel}
        </p>
      </div>
      <div className="text-xs font-bold text-[#1B4332] tabular-nums shrink-0">
        {annualProgress.applicationsCountYear} aplikasi di {annualProgress.year}
      </div>
    </div>

    <div className="p-5 space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs tabular-nums">
        <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-3">
          <div className="text-slate-600">Target Anjuran Setahun</div>
          <div className="text-base font-extrabold text-[#0F172A] mt-0.5">
            {annualProgress.targetKgYear.toLocaleString('id-ID')} kg
          </div>
          <div className="text-[11px] text-slate-500">
            {annualProgress.targetSacksYear} sak total blok
          </div>
        </div>
        <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-3">
          <div className="text-slate-600">Kewajiban s.d. {annualProgress.activePeriodLabel}</div>
          <div className="text-base font-extrabold text-[#2D6A4F] mt-0.5">
            {annualProgress.targetKgToDate.toLocaleString('id-ID')} kg
          </div>
          <div className="text-[11px] text-slate-500">
            Capaian periode berjalan: {annualProgress.toDatePct}%
          </div>
        </div>
        <div className="rounded-xl bg-emerald-50/70 border border-[#2D6A4F]/35 p-3">
          <div className="text-[#1B4332] font-semibold">Realisasi Setara Hara</div>
          <div className="text-base font-extrabold text-[#1B4332] mt-0.5">
            {annualProgress.realizedEquivalentKg.toLocaleString('id-ID')} kg
          </div>
          <div className="text-[11px] text-[#2D6A4F]">
            {annualProgress.realizedSacksTotal} sak ({annualProgress.realizedRawKg.toLocaleString('id-ID')} kg fisik)
          </div>
        </div>
        <div className="rounded-xl bg-[#FDECEC]/60 border border-[#9B2226]/30 p-3">
          <div className="text-[#9B2226] font-semibold">Sisa Kewajiban Setahun</div>
          <div className="text-base font-extrabold text-[#9B2226] mt-0.5">
            {annualProgress.remainingKgYear.toLocaleString('id-ID')} kg
          </div>
          <div className="text-[11px] text-slate-600">
            Sisa s.d. periode berjalan: {annualProgress.remainingToDateKg.toLocaleString('id-ID')} kg
          </div>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200">
        <table className="w-full min-w-[680px] text-left border-collapse text-xs sm:text-sm tabular-nums">
          <thead>
            <tr className="bg-[#F8FAFC] border-b border-slate-200 text-xs font-bold text-slate-600 uppercase">
              <th className="px-4 py-3">Unsur / Jenis Pupuk</th>
              <th className="px-3 py-3 text-right">Realisasi</th>
              <th className="px-3 py-3 text-right">Target Tahun</th>
              <th className="px-3 py-3 text-right">Target s.d. Periode Ini</th>
              <th className="px-3 py-3 text-right">Sisa Kewajiban</th>
              <th className="px-4 py-3">Progres &amp; Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {annualProgress.items.map((item) => {
              const statusBadge =
                item.status === 'SELESAI'
                  ? { text: 'Tercapai', cls: 'bg-[#1B4332] text-white' }
                  : item.status === 'SESUAI_JADWAL'
                  ? { text: 'Sesuai Jadwal', cls: 'bg-emerald-100 text-[#1B4332]' }
                  : item.status === 'TERTINGGAL'
                  ? { text: 'Perlu Kejar', cls: 'bg-[#FDF6E7] text-[#7A5512]' }
                  : { text: 'Belum Mulai', cls: 'bg-slate-100 text-slate-700' };
              return (
                <tr key={item.type} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-bold text-[#0F172A]">
                    {item.label}
                    <div className="text-[11px] font-normal text-slate-500">
                      Kemasan standar {item.sackWeightKg} kg/sak
                    </div>
                  </td>
                  <td className="px-3 py-3 text-right font-bold text-[#1B4332]">
                    {item.realizedKg.toLocaleString('id-ID')} kg
                    <div className="text-[11px] font-normal text-slate-500">
                      ~{item.realizedSacksEquivalent} sak
                    </div>
                  </td>
                  <td className="px-3 py-3 text-right font-semibold text-[#0F172A]">
                    {item.targetKgYear.toLocaleString('id-ID')} kg
                    <div className="text-[11px] font-normal text-slate-500">
                      {item.targetSacksYear} sak
                    </div>
                  </td>
                  <td className="px-3 py-3 text-right text-slate-700 font-semibold">
                    {item.targetKgToDate.toLocaleString('id-ID')} kg
                    <div className="text-[11px] font-normal text-slate-500">
                      ({item.toDateCompletionPct}%)
                    </div>
                  </td>
                  <td className="px-3 py-3 text-right font-bold text-[#9B2226]">
                    {item.remainingKgYear > 0
                      ? `${item.remainingKgYear.toLocaleString('id-ID')} kg`
                      : '0 kg'}
                    <div className="text-[11px] font-normal text-slate-500">
                      {item.remainingSacksYear > 0
                        ? `${item.remainingSacksYear} sak lagi`
                        : 'Lunas'}
                    </div>
                  </td>
                  <td className="px-4 py-3 min-w-[160px]">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="font-extrabold text-[#0F172A]">
                        {item.completionPct}%
                      </span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${statusBadge.cls}`}
                      >
                        {statusBadge.text}
                      </span>
                    </div>
                    <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          item.completionPct >= 100 ? 'bg-[#1B4332]' : 'bg-[#2D6A4F]'
                        }`}
                        style={{ width: `${item.completionPct}%` }}
                      />
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="text-xs text-slate-600 leading-relaxed flex flex-col gap-1">
        <span>
          Catatan perhitungan: Aplikasi pupuk substitusi (ZA, SP-36, RP 26–27%, Kieserite) dan NPK majemuk (seperti NPK 13-6-27-4, NPK 16-16-16, NPK 15-10-12) otomatis dikonversi ke kesetaraan hara N, P₂O₅, K₂O, MgO, dan Borat.
        </span>
        {annualProgress.mappedCustomOtherKg > 0 && (
          <span className="font-semibold text-[#1B4332]">
            {annualProgress.mappedCustomOtherKg.toLocaleString('id-ID')} kg ({annualProgress.mappedCustomOtherSacks} sak) kategori Pupuk Lain dengan komposisi hara telah dihitung ke progres tahunan.
          </span>
        )}
        {annualProgress.unmappedOtherKg > 0 && (
          <span className="font-semibold text-amber-800">
            Tercatat pula {annualProgress.unmappedOtherKg.toLocaleString('id-ID')} kg ({annualProgress.unmappedOtherSacks} sak) Pupuk Lain tanpa komposisi N/P/K/Mg/B (belum terhitung ke target tahunan — edit log untuk mengisi kandungan hara).
          </span>
        )}
        {annualProgress.nutrientRemoval && (
          <div className="mt-2 p-3 rounded-xl bg-emerald-50/70 border border-[#2D6A4F]/30 text-[#1B4332] space-y-1">
            <div className="font-extrabold">
              Neraca Hara Terangkut Panen (Estimasi {annualProgress.nutrientRemoval.actualYieldTonHaYr} t/ha/thn vs Target {annualProgress.nutrientRemoval.targetYieldTonHaYr} t/ha/thn)
            </div>
            <p className="text-[11px] leading-relaxed">
              {annualProgress.nutrientRemoval.explanation}
            </p>
            <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] font-semibold tabular-nums">
              <span>Terangkut/ha/thn:</span>
              <span>N {annualProgress.nutrientRemoval.exportedKgHaYr.N} kg</span>
              <span>P₂O₅ {annualProgress.nutrientRemoval.exportedKgHaYr.P2O5} kg</span>
              <span>K₂O {annualProgress.nutrientRemoval.exportedKgHaYr.K2O} kg</span>
              <span>MgO {annualProgress.nutrientRemoval.exportedKgHaYr.MgO} kg</span>
              <span>B₂O₃ {annualProgress.nutrientRemoval.exportedKgHaYr.B2O3} kg</span>
            </div>
          </div>
        )}
      </div>
    </div>
  </section>
);
