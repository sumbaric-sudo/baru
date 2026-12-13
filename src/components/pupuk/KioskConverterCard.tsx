import React, { useMemo, useState } from 'react';
import { Calculator, CheckCircle2, RotateCcw, SlidersHorizontal } from 'lucide-react';
import type { SmartPmhPlan } from '../../types/agronomy';
import {
  convertSingleFertilizerByOption,
  convertToCompoundNpk,
  SINGLE_FERTILIZER_OPTIONS,
  type NpkFormulaCode,
  type SingleFertilizerOptionId,
} from '../../utils/agronomyEngine';
import {
  getDefaultKioskSackPrices,
  KIOSK_PRICED_ITEMS,
  mapSingleOptionToPriceKey,
  sanitizeCustomKioskPricesMap,
  type CustomKioskPriceMap,
} from '../../utils/customFertilizerPrices';
import { formatIdr } from '../../utils/farmMetrics';
import { parseLocaleNumber } from '../../utils/formHelpers';

interface KioskConverterCardProps {
  plan: SmartPmhPlan;
  kioskPrices: CustomKioskPriceMap;
  isOffline?: boolean;
  onUpdateLocalKioskPrices: (prices: CustomKioskPriceMap) => void;
  onSaveKioskPrices?: (prices: CustomKioskPriceMap) => void;
  onResetKioskPrices?: () => void;
}

export const KioskConverterCard: React.FC<KioskConverterCardProps> = ({
  plan,
  kioskPrices,
  isOffline = false,
  onUpdateLocalKioskPrices,
  onSaveKioskPrices,
  onResetKioskPrices,
}) => {
  const [showPriceEditor, setShowPriceEditor] = useState(false);
  const [draftPriceStrings, setDraftPriceStrings] = useState<Record<string, string>>({});
  const [priceSavedNotice, setPriceSavedNotice] = useState('');
  const [priceError, setPriceError] = useState('');

  const [converterMode, setConverterMode] = useState<'single' | 'npk'>('single');
  const [subSourceId, setSubSourceId] = useState<SingleFertilizerOptionId>('RP_28');
  const [subTargetId, setSubTargetId] = useState<SingleFertilizerOptionId>('TSP_46');
  const [subSourceKg, setSubSourceKg] = useState('');

  const isTbmBlock = plan.ageGroup.startsWith('TBM');
  const [npkFormula, setNpkFormula] = useState<NpkFormulaCode>('NPK_13_6_27_4');
  const [npkUseSplit, setNpkUseSplit] = useState(false);

  React.useEffect(() => {
    if (!priceSavedNotice) return;
    const timer = window.setTimeout(() => setPriceSavedNotice(''), 5000);
    return () => window.clearTimeout(timer);
  }, [priceSavedNotice]);

  const sourceSpec = SINGLE_FERTILIZER_OPTIONS[subSourceId];
  const compatibleTargets = useMemo(
    () =>
      Object.values(SINGLE_FERTILIZER_OPTIONS).filter(
        (opt) => opt.nutrientGroup === sourceSpec.nutrientGroup && opt.id !== subSourceId
      ),
    [sourceSpec.nutrientGroup, subSourceId]
  );

  const handleChangeSubSource = (nextSourceId: SingleFertilizerOptionId) => {
    setSubSourceId(nextSourceId);
    const nextGroup = SINGLE_FERTILIZER_OPTIONS[nextSourceId].nutrientGroup;
    const currentTarget = SINGLE_FERTILIZER_OPTIONS[subTargetId];
    if (currentTarget.nutrientGroup !== nextGroup || subTargetId === nextSourceId) {
      const fallbackTarget = Object.values(SINGLE_FERTILIZER_OPTIONS).find(
        (opt) => opt.nutrientGroup === nextGroup && opt.id !== nextSourceId
      );
      if (fallbackTarget) {
        setSubTargetId(fallbackTarget.id);
      }
    }
  };

  const parsedSubKg = parseLocaleNumber(subSourceKg);
  const singleConvResult = useMemo(
    () =>
      convertSingleFertilizerByOption(
        subSourceId,
        subTargetId,
        Number.isFinite(parsedSubKg) ? parsedSubKg : 0
      ),
    [subSourceId, subTargetId, parsedSubKg]
  );

  const npkInputKg = useMemo(() => {
    const div = npkUseSplit ? plan.splitsPerYear : 1;
    const findKg = (t: string) =>
      Math.round(((plan.doses.find((d) => d.type === t)?.totalKgYear ?? 0) / div) * 10) / 10;
    return {
      ureaKg: findKg('UREA'),
      rpKg: findKg('RP'),
      mopKg: findKg('MOP'),
      dolomitKg: findKg('DOLOMIT'),
    };
  }, [plan, npkUseSplit]);

  const npkResult = useMemo(
    () => convertToCompoundNpk(npkInputKg, npkFormula, { isTbm: isTbmBlock }),
    [npkInputKg, npkFormula, isTbmBlock]
  );

  const singleTargetPriceKey = mapSingleOptionToPriceKey(subTargetId);
  const singleTargetSackPrice = kioskPrices[singleTargetPriceKey] ?? 0;
  const singleEstimatedCostIdr = Math.round(singleConvResult.targetSacks * singleTargetSackPrice);

  const npkEstimatedCost = useMemo(() => {
    const mainCost = npkResult.npkSacks * (kioskPrices[npkFormula] ?? 0);
    const topUpCost =
      npkResult.topUpSacks.UREA * (kioskPrices.UREA ?? 0) +
      npkResult.topUpSacks.RP * (kioskPrices.RP ?? 0) +
      npkResult.topUpSacks.MOP * (kioskPrices.MOP ?? 0) +
      npkResult.topUpSacks.DOLOMIT * (kioskPrices.DOLOMIT ?? 0);
    return {
      mainCost,
      topUpCost,
      totalCost: mainCost + topUpCost,
    };
  }, [npkResult, npkFormula, kioskPrices]);

  const handleOpenPriceEditor = () => {
    const drafts: Record<string, string> = {};
    for (const item of KIOSK_PRICED_ITEMS) {
      drafts[item.key] = String(kioskPrices[item.key] ?? 0);
    }
    setDraftPriceStrings(drafts);
    setPriceError('');
    setShowPriceEditor((prev) => !prev);
  };

  const isOfflineNow =
    isOffline || (typeof navigator !== 'undefined' && navigator.onLine === false);

  const handleSaveKioskPrices = (e: React.FormEvent) => {
    e.preventDefault();
    setPriceError('');
    const updates: Partial<CustomKioskPriceMap> = {};
    for (const item of KIOSK_PRICED_ITEMS) {
      const raw = (draftPriceStrings[item.key] ?? '').trim();
      const num = parseLocaleNumber(raw);
      if (!Number.isFinite(num) || num < 100 || num > 10_000_000) {
        setPriceError(
          `Harga ${item.label} wajib antara Rp 100 sampai Rp 10.000.000 per sak.`
        );
        return;
      }
      updates[item.key] = Math.round(num);
    }
    const saved = sanitizeCustomKioskPricesMap(updates, kioskPrices);
    onUpdateLocalKioskPrices(saved);
    onSaveKioskPrices?.(saved);
    setShowPriceEditor(false);
    setPriceSavedNotice(
      !onSaveKioskPrices
        ? 'Harga pupuk kios lokal berhasil diperbarui.'
        : isOfflineNow
        ? 'Harga pupuk kios disimpan di perangkat ini (menunggu sinkronisasi saat online).'
        : 'Harga pupuk kios disimpan & disinkronkan ke akun cloud Anda.'
    );
  };

  const handleResetKioskPrices = () => {
    setPriceError('');
    const reset = getDefaultKioskSackPrices();
    onUpdateLocalKioskPrices(reset);
    onResetKioskPrices?.();
    const drafts: Record<string, string> = {};
    for (const item of KIOSK_PRICED_ITEMS) {
      drafts[item.key] = String(reset[item.key] ?? 0);
    }
    setDraftPriceStrings(drafts);
    setPriceSavedNotice(
      !onResetKioskPrices
        ? 'Harga pupuk kios dikembalikan ke harga acuan standar.'
        : isOfflineNow
        ? 'Harga pupuk kios dikembalikan ke standar (menunggu sinkronisasi saat online).'
        : 'Harga pupuk kios dikembalikan ke standar & disinkronkan ke akun Anda.'
    );
  };

  return (
    <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Calculator className="w-5 h-5 text-[#1B4332] shrink-0" aria-hidden="true" />
          <div>
            <h2 className="text-lg font-bold text-[#0F172A]">
              Kalkulator Konversi Pupuk Kios
            </h2>
            <p className="text-xs text-slate-600">
              Substitusi setara hara tunggal &amp; konversi majemuk NPK tanpa overdosis hara
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleOpenPriceEditor}
            aria-expanded={showPriceEditor}
            className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[#2D6A4F]/40 bg-emerald-50/70 hover:bg-emerald-100/80 text-xs font-bold text-[#1B4332] inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{showPriceEditor ? 'Tutup Harga Kios' : 'Atur Harga Kios Lokal'}</span>
          </button>

          <div className="inline-flex max-w-full overflow-x-auto bg-[#F8FAFC] border border-slate-300 rounded-xl p-1 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setConverterMode('single')}
              className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 ${
                converterMode === 'single' ? 'bg-[#1B4332] text-white' : 'text-slate-700'
              }`}
            >
              Substitusi Tunggal
            </button>
            <button
              type="button"
              onClick={() => setConverterMode('npk')}
              className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 ${
                converterMode === 'npk' ? 'bg-[#1B4332] text-white' : 'text-slate-700'
              }`}
            >
              Konversi ke Majemuk NPK
            </button>
          </div>
        </div>
      </div>

      {priceSavedNotice && (
        <div role="status" className="p-3 rounded-xl bg-emerald-50 border border-[#2D6A4F]/40 text-xs font-bold text-[#1B4332] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{priceSavedNotice}</span>
        </div>
      )}

      {showPriceEditor && (
        <form onSubmit={handleSaveKioskPrices} className="p-4 rounded-xl border border-slate-200 bg-[#F8FAFC] space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-extrabold text-[#0F172A]">
                Harga Pupuk Kios Lokal (Rp / Sak)
              </h3>
              <p className="text-xs text-slate-600">
                Sesuaikan harga per sak di kios sekitar kebun Anda agar estimasi biaya substitusi &amp; NPK lebih tepat.
              </p>
            </div>
            <button
              type="button"
              onClick={handleResetKioskPrices}
              className="min-h-[36px] px-3 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 inline-flex items-center gap-1.5 self-start sm:self-auto shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Reset Harga Standar</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {KIOSK_PRICED_ITEMS.map((item) => (
              <div key={item.key} className="bg-white rounded-xl border border-slate-200 p-2.5">
                <label htmlFor={`kiosk-price-${item.key}`} className="block text-[11px] font-bold text-slate-700 mb-1 truncate">
                  {item.label} ({item.sackKg} kg)
                </label>
                <input
                  id={`kiosk-price-${item.key}`}
                  type="number"
                  min={100}
                  max={10000000}
                  step={1}
                  value={draftPriceStrings[item.key] ?? String(kioskPrices[item.key] ?? 0)}
                  onChange={(e) =>
                    setDraftPriceStrings((prev) => ({
                      ...prev,
                      [item.key]: e.target.value,
                    }))
                  }
                  className="w-full min-h-[38px] px-2.5 rounded-lg border border-slate-300 text-xs font-bold tabular-nums"
                />
              </div>
            ))}
          </div>

          {priceError && (
            <div role="alert" className="p-2.5 rounded-xl bg-[#FDECEC] border border-[#9B2226]/40 text-xs font-semibold text-[#9B2226]">
              {priceError}
            </div>
          )}

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowPriceEditor(false)}
              className="min-h-[40px] px-3.5 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700"
            >
              Tutup
            </button>
            <button
              type="submit"
              className="min-h-[40px] px-4 py-1.5 rounded-xl bg-[#1B4332] hover:bg-[#2D6A4F] text-white text-xs font-bold inline-flex items-center gap-1.5"
            >
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Simpan Harga Kios</span>
            </button>
          </div>
        </form>
      )}

      {converterMode === 'single' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
          <div className="space-y-3">
            <div>
              <div className="text-xs font-bold text-slate-700 mb-1.5">Pintasan Substitusi Populer</div>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    ['RP_28', 'TSP_46', 'RP 28% → TSP'],
                    ['RP_28', 'RP_27', 'RP 28% → RP 27%'],
                    ['RP_28', 'RP_26', 'RP 28% → RP 26%'],
                    ['SP36_36', 'TSP_46', 'SP-36 → TSP'],
                    ['UREA_46', 'ZA_21', 'Urea → ZA'],
                  ] as Array<[SingleFertilizerOptionId, SingleFertilizerOptionId, string]>
                ).map(([src, tgt, label]) => {
                  const active = subSourceId === src && subTargetId === tgt;
                  return (
                    <button
                      key={`${src}-${tgt}`}
                      type="button"
                      onClick={() => {
                        setSubSourceId(src);
                        setSubTargetId(tgt);
                      }}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition-colors ${
                        active
                          ? 'bg-[#1B4332] text-white border-[#1B4332]'
                          : 'bg-[#F8FAFC] text-slate-700 border-slate-300 hover:bg-slate-100'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="sub-source" className="block text-xs font-bold text-slate-700 mb-1">
                  Pupuk Tunggal Acuan (Asal)
                </label>
                <select
                  id="sub-source"
                  value={subSourceId}
                  onChange={(e) => handleChangeSubSource(e.target.value as SingleFertilizerOptionId)}
                  className="w-full min-h-[48px] px-3 rounded-xl border border-slate-300 bg-white text-sm font-semibold"
                >
                  <optgroup label="Pupuk Fosfat (P₂O₅)">
                    <option value="RP_28">{SINGLE_FERTILIZER_OPTIONS.RP_28.label}</option>
                    <option value="RP_27">{SINGLE_FERTILIZER_OPTIONS.RP_27.label}</option>
                    <option value="RP_26">{SINGLE_FERTILIZER_OPTIONS.RP_26.label}</option>
                    <option value="SP36_36">{SINGLE_FERTILIZER_OPTIONS.SP36_36.label}</option>
                    <option value="TSP_46">{SINGLE_FERTILIZER_OPTIONS.TSP_46.label}</option>
                  </optgroup>
                  <optgroup label="Pupuk Nitrogen (N)">
                    <option value="UREA_46">{SINGLE_FERTILIZER_OPTIONS.UREA_46.label}</option>
                    <option value="ZA_21">{SINGLE_FERTILIZER_OPTIONS.ZA_21.label}</option>
                  </optgroup>
                </select>
              </div>

              <div>
                <label htmlFor="sub-target" className="block text-xs font-bold text-slate-700 mb-1">
                  Pupuk Pengganti di Kios ({sourceSpec.nutrientName})
                </label>
                <select
                  id="sub-target"
                  value={subTargetId}
                  onChange={(e) => setSubTargetId(e.target.value as SingleFertilizerOptionId)}
                  className="w-full min-h-[48px] px-3 rounded-xl border border-slate-300 bg-white text-sm font-semibold"
                >
                  {compatibleTargets.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="sub-kg" className="block text-xs font-bold text-slate-700 mb-1">
                Jumlah Pupuk Asal (kg)
              </label>
              <input
                id="sub-kg"
                type="number"
                min={0}
                step="any"
                placeholder="Contoh: 250"
                value={subSourceKg}
                onChange={(e) => setSubSourceKg(e.target.value)}
                className="w-full min-h-[48px] px-3 rounded-xl border border-slate-300 text-sm font-bold tabular-nums"
              />
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#F8FAFC] border border-slate-200 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-bold uppercase text-slate-600">
                Hasil Konversi Setara {singleConvResult.nutrientName}
              </div>
              {subSourceKg.trim() !== '' && singleConvResult.isCompatibleGroup && (
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-emerald-100 text-[#1B4332] tabular-nums">
                  Rasio {singleConvResult.equivalenceRatio.toFixed(3)}×
                </span>
              )}
            </div>
            {subSourceKg.trim() === '' ? (
              <p className="text-xs text-slate-600 py-3">
                Masukkan jumlah pupuk asal (kg) di sebelah kiri untuk melihat kesetaraan hara murni, jumlah sak, dan perkiraan biaya kios.
              </p>
            ) : (
              <>
                <div className="text-sm text-slate-700 tabular-nums">
                  Hara murni {singleConvResult.nutrientName}:{' '}
                  <strong className="text-[#0F172A]">{singleConvResult.pureNutrientKg} kg</strong>
                </div>
                <div className="text-xl font-extrabold text-[#1B4332] tabular-nums break-words">
                  {singleConvResult.targetKg.toLocaleString('id-ID')} kg {singleConvResult.targetLabel}
                </div>
                <div className="text-sm font-bold text-[#2D6A4F] tabular-nums">
                  Kebutuhan Kios: {singleConvResult.targetSacks} sak (@ {singleConvResult.sackWeightKg} kg)
                </div>
                <div className="p-2.5 rounded-lg bg-white border border-slate-200 text-xs tabular-nums flex flex-wrap items-center justify-between gap-2">
                  <span className="text-slate-600">
                    Estimasi Belanja Kios (@ {formatIdr(singleTargetSackPrice)}/sak):
                  </span>
                  <strong className="text-sm font-extrabold text-[#1B4332]">
                    {formatIdr(singleEstimatedCostIdr)}
                  </strong>
                </div>
                <p className="text-xs text-slate-700 pt-1 border-t border-slate-200 leading-relaxed">
                  {singleConvResult.agronomicNote}
                </p>
              </>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-end gap-3">
            <div className="w-full sm:w-auto sm:min-w-[300px]">
              <label htmlFor="npk-formula" className="block text-xs font-bold text-slate-700 mb-1">
                Formula NPK Tersedia di Kios
              </label>
              <select
                id="npk-formula"
                value={npkFormula}
                onChange={(e) => setNpkFormula(e.target.value as NpkFormulaCode)}
                className="w-full min-h-[48px] px-3 rounded-xl border border-slate-300 bg-white text-sm font-semibold"
              >
                <option value="NPK_13_6_27_4">NPK 13-6-27-4 + 0,65% B (Standar Sawit TM)</option>
                <option value="NPK_16_16_16">NPK 16-16-16 (Substitusi NPK 13-6-27-4 + 0,65% B)</option>
                <option value="NPK_15_15_6_4">NPK 15-15-6-4 (Khusus TBM / Evaluasi Jalur TM)</option>
              </select>
            </div>

            <div>
              <span className="block text-xs font-bold text-slate-700 mb-1">Periode Hitung</span>
              <div className="inline-flex max-w-full overflow-x-auto bg-[#F8FAFC] border border-slate-300 rounded-xl p-1">
                <button
                  type="button"
                  onClick={() => setNpkUseSplit(false)}
                  className={`min-h-[38px] px-3 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 ${
                    !npkUseSplit ? 'bg-[#2D6A4F] text-white' : 'text-slate-700'
                  }`}
                >
                  1 Tahun Penuh
                </button>
                <button
                  type="button"
                  onClick={() => setNpkUseSplit(true)}
                  className={`min-h-[38px] px-3 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 ${
                    npkUseSplit ? 'bg-[#2D6A4F] text-white' : 'text-slate-700'
                  }`}
                >
                  Per 1× Aplikasi ({plan.splitsPerYear}×)
                </button>
              </div>
            </div>
          </div>

          <div
            className={`p-4 rounded-xl border-[1.5px] space-y-1.5 ${
              npkResult.evaluation.suitability === 'optimal'
                ? 'bg-emerald-50/70 border-[#2D6A4F] text-[#1B4332]'
                : npkResult.evaluation.suitability === 'partial_substitution'
                ? 'bg-[#FDF6E7] border-[#B58328] text-[#7A5512]'
                : 'bg-[#FDECEC] border-[#9B2226] text-[#9B2226]'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm font-extrabold">{npkResult.evaluation.pathwayTitle}</div>
              <span
                className={`text-[11px] font-extrabold px-2 py-0.5 rounded-md ${
                  npkResult.evaluation.suitability === 'optimal'
                    ? 'bg-[#1B4332] text-white'
                    : npkResult.evaluation.suitability === 'partial_substitution'
                    ? 'bg-[#B58328] text-white'
                    : 'bg-[#9B2226] text-white'
                }`}
              >
                {npkResult.evaluation.badgeLabel}
              </span>
            </div>
            <p className="text-xs leading-relaxed text-[#0F172A]">{npkResult.evaluation.summary}</p>
            <p className="text-xs font-semibold leading-relaxed text-[#0F172A]">
              Rekomendasi: {npkResult.evaluation.recommendation}
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl bg-[#F8FAFC] border border-slate-200 space-y-2.5">
              <div className="text-xs font-bold uppercase text-slate-600">
                Jangkar Unsur Pembatas Terkecil (Zero Overdose)
              </div>
              <div className="text-xl sm:text-2xl font-extrabold text-[#1B4332] tabular-nums break-words">
                {npkResult.npkKg} kg {npkResult.formulaLabel} ({npkResult.npkSacks} sak)
              </div>
              <p className="text-xs text-slate-700 leading-relaxed">
                Unsur pembatas terkecil: <strong>{npkResult.limitingNutrient}</strong>. Dosis NPK dikunci agar tidak ada hara yang melampaui target Dosis Presisi.
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-xs tabular-nums">
                <div className="bg-white rounded-lg p-2 border border-slate-200">
                  <div className="text-slate-500">Cakupan N</div>
                  <div className="font-extrabold text-[#0F172A]">{npkResult.coveragePct.N}%</div>
                </div>
                <div className="bg-white rounded-lg p-2 border border-slate-200">
                  <div className="text-slate-500">Cakupan P₂O₅</div>
                  <div className="font-extrabold text-[#0F172A]">{npkResult.coveragePct.P2O5}%</div>
                </div>
                <div className="bg-white rounded-lg p-2 border border-slate-200">
                  <div className="text-slate-500">Cakupan K₂O</div>
                  <div className="font-extrabold text-[#0F172A]">{npkResult.coveragePct.K2O}%</div>
                </div>
                <div className="bg-white rounded-lg p-2 border border-slate-200">
                  <div className="text-slate-500">Cakupan MgO</div>
                  <div className="font-extrabold text-[#0F172A]">{npkResult.coveragePct.MgO}%</div>
                </div>
              </div>
              <div className="text-[11px] font-semibold text-slate-700 tabular-nums">
                {npkResult.suppliedByNpkKg.B2O3 > 0
                  ? `Suplai Boron bawaan NPK: ±${npkResult.suppliedByNpkKg.B2O3} kg setara B₂O₃.`
                  : 'Formula ini tidak mengandung Boron (0% B) — kebutuhan Borat/HGFB wajib ditambah terpisah.'}
              </div>
            </div>

            <div className="p-4 rounded-xl bg-[#F8FAFC] border border-slate-200 space-y-2.5">
              <div className="text-xs font-bold uppercase text-slate-600">
                Kekurangan Hara Wajib Tambah (Top-Up Pupuk Tunggal)
              </div>
              <div className="grid grid-cols-2 gap-2 text-sm tabular-nums">
                <div>
                  Urea: <strong>{npkResult.topUpSingleKg.UREA} kg</strong> ({npkResult.topUpSacks.UREA} sak)
                </div>
                <div>
                  RP: <strong>{npkResult.topUpSingleKg.RP} kg</strong> ({npkResult.topUpSacks.RP} sak)
                </div>
                <div>
                  MOP: <strong>{npkResult.topUpSingleKg.MOP} kg</strong> ({npkResult.topUpSacks.MOP} sak)
                </div>
                <div>
                  Dolomit: <strong>{npkResult.topUpSingleKg.DOLOMIT} kg</strong> ({npkResult.topUpSacks.DOLOMIT} sak)
                </div>
              </div>
              <p className="text-xs text-slate-600 pt-1 border-t border-slate-200">
                Catatan jeda kimia: aplikasikan top-up Dolomit minimal ≥21 hari terpisah dari Urea maupun NPK majemuk agar Nitrogen tidak menguap.
              </p>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-emerald-50/70 border border-[#2D6A4F]/35 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs tabular-nums">
            <div className="text-[#1B4332]">
              <strong>Estimasi Total Belanja Paket NPK + Top-Up (Harga Kios Tersimpan):</strong>{' '}
              <span>
                NPK {formatIdr(npkEstimatedCost.mainCost)} + Top-Up {formatIdr(npkEstimatedCost.topUpCost)}
              </span>
            </div>
            <div className="text-base sm:text-lg font-extrabold text-[#1B4332] shrink-0">
              {formatIdr(npkEstimatedCost.totalCost)}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
