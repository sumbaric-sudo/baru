import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Calculator,
  CheckCircle2,
  Coins,
  FlaskConical,
  RefreshCw,
} from 'lucide-react';
import type { OptConditionId } from '../../data/dokterSawitKnowledge';
import type {
  BlockProfile,
  CashbookEntry,
  DiagnosticReport,
} from '../../types/agronomy';
import { getLocalIsoDate, isValidIsoDate, parseLocaleNumber } from '../../utils/formHelpers';
import { formatIdr } from '../../utils/farmMetrics';
import {
  calculateTankMix,
  checkChemicalRotationConflict,
  getPesticideCalcOptions,
  type DoseLevelChoice,
  type PesticideCalcOption,
  type TankCalcBasis,
} from '../../utils/pesticideCalculator';

interface TankMixCalculatorPanelProps {
  block: BlockProfile;
  optId: OptConditionId;
  optTitle: string;
  diagnostics: DiagnosticReport[];
  chemicalUnlocked: boolean;
  selectedOptionId: string;
  onSelectOptionId: (optionId: string) => void;
  onSummaryChange?: (summary: {
    brandName: string;
    moaCode: string;
    tankSummary: string;
  }) => void;
  onAddCashEntry?: (entry: Omit<CashbookEntry, 'id'>) => void;
}

export const TankMixCalculatorPanel: React.FC<TankMixCalculatorPanelProps> = ({
  block,
  optId,
  optTitle,
  diagnostics,
  chemicalUnlocked,
  selectedOptionId,
  onSelectOptionId,
  onSummaryChange,
  onAddCashEntry,
}) => {
  const options = useMemo(() => getPesticideCalcOptions(optId), [optId]);
  const selectedOption: PesticideCalcOption = useMemo(
    () => options.find((o) => o.id === selectedOptionId) ?? options[0],
    [options, selectedOptionId]
  );

  const supportsWaterBasis =
    selectedOption.applicationMode === 'tank_spray' ||
    selectedOption.applicationMode === 'drench_per_palm' ||
    Boolean(selectedOption.allowTankFallbackRate);

  const [basis, setBasis] = useState<TankCalcBasis>('tanks');
  const [tankInput, setTankInput] = useState('');
  const [palmInput, setPalmInput] = useState('');
  const [litersPerPalmInput, setLitersPerPalmInput] = useState('');
  const [doseLevel, setDoseLevel] = useState<DoseLevelChoice>('mid');

  // Cashbook cost state
  const [costDate, setCostDate] = useState(() => getLocalIsoDate());
  const [costInput, setCostInput] = useState('');
  const [costDescInput, setCostDescInput] = useState('');
  const [costError, setCostError] = useState('');
  const [costSavedMsg, setCostSavedMsg] = useState('');

  // Sync water basis when selected product changes
  useEffect(() => {
    if (!supportsWaterBasis) {
      setBasis('palms');
    } else if (selectedOption.applicationMode === 'trunk_injection' && basis === 'tanks') {
      // Keep current choice if user explicitly toggled tank mist-blower fallback
    }
    setCostSavedMsg('');
    setCostError('');
  }, [selectedOption.id, selectedOption.applicationMode, supportsWaterBasis, basis]);

  // Reset form cleanly when OPT or block changes
  useEffect(() => {
    setTankInput('');
    setPalmInput('');
    setLitersPerPalmInput('');
    setDoseLevel('mid');
    setCostDate(getLocalIsoDate());
    setCostInput('');
    setCostDescInput('');
    setCostError('');
    setCostSavedMsg('');
  }, [optId, block.id]);

  const parsedTankCount = useMemo(() => {
    const val = parseLocaleNumber(tankInput);
    return Number.isFinite(val) && val > 0 ? val : null;
  }, [tankInput]);

  const parsedPalmCount = useMemo(() => {
    const val = parseLocaleNumber(palmInput);
    return Number.isFinite(val) && val >= 1 ? Math.round(val) : null;
  }, [palmInput]);

  const parsedLitersPerPalm = useMemo(() => {
    const val = parseLocaleNumber(litersPerPalmInput);
    return Number.isFinite(val) && val > 0 ? val : selectedOption.defaultLitersPerPalm || 1;
  }, [litersPerPalmInput, selectedOption.defaultLitersPerPalm]);

  const effectiveBasis: TankCalcBasis = supportsWaterBasis ? basis : 'palms';

  const hasValidQuantity =
    effectiveBasis === 'tanks' ? parsedTankCount !== null : parsedPalmCount !== null;

  const calcResult = useMemo(
    () =>
      calculateTankMix({
        option: selectedOption,
        basis: effectiveBasis,
        tankCount: parsedTankCount ?? 1,
        palmCount: parsedPalmCount ?? 1,
        litersPerPalm: parsedLitersPerPalm,
        doseLevel,
      }),
    [selectedOption, effectiveBasis, parsedTankCount, parsedPalmCount, parsedLitersPerPalm, doseLevel]
  );

  const onSummaryChangeRef = useRef(onSummaryChange);
  onSummaryChangeRef.current = onSummaryChange;

  useEffect(() => {
    onSummaryChangeRef.current?.({
      brandName: selectedOption.brandName,
      moaCode: selectedOption.moaCode,
      tankSummary: hasValidQuantity ? calcResult.summaryText : '',
    });
  }, [selectedOption.brandName, selectedOption.moaCode, calcResult.summaryText, hasValidQuantity]);

  const rotationCheck = useMemo(
    () =>
      checkChemicalRotationConflict({
        diagnostics,
        blockId: block.id,
        optId,
        selectedOption,
      }),
    [diagnostics, block.id, optId, selectedOption]
  );

  const contactOptions = useMemo(
    () => options.filter((o) => o.category === 'contact'),
    [options]
  );
  const systemicOptions = useMemo(
    () => options.filter((o) => o.category === 'systemic'),
    [options]
  );

  const handleSavePesticideCost = () => {
    if (!onAddCashEntry) return;
    setCostError('');
    setCostSavedMsg('');

    const cleanDigits = costInput.replace(/[^\d.,]/g, '');
    const parsedAmount = parseLocaleNumber(cleanDigits);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0 || parsedAmount > 1_000_000_000) {
      setCostError('Masukkan nominal biaya obat yang valid (Rp 1 – Rp 1.000.000.000).');
      return;
    }
    if (!isValidIsoDate(costDate)) {
      setCostError('Tanggal transaksi harus valid (YYYY-MM-DD).');
      return;
    }

    const roundedAmount = Math.round(parsedAmount);
    const defaultDesc = hasValidQuantity
      ? `Pestisida ${optTitle} — ${selectedOption.brandName} (${calcResult.summaryText})`
      : `Pestisida ${optTitle} — ${selectedOption.brandName}`;
    const finalDesc = (costDescInput.trim() || defaultDesc).slice(0, 240);

    onAddCashEntry({
      block_id: block.id,
      date: costDate,
      type: 'expense',
      category: 'pesticide',
      description: finalDesc,
      amount_idr: roundedAmount,
    });

    setCostSavedMsg(
      `Biaya obat ${formatIdr(roundedAmount)} tercatat ke Panen/Kas (Pengeluaran Pestisida).`
    );
    setCostInput('');
    setCostDescInput('');
  };

  const formatNum = (val: number) =>
    val.toLocaleString('id-ID', { minimumFractionDigits: 0, maximumFractionDigits: 2 });

  return (
    <section
      aria-labelledby="tank-calculator-heading"
      data-testid="tank-mix-calculator"
      className="rounded-2xl border-[1.5px] border-[#2D6A4F]/40 bg-white p-4 sm:p-5 space-y-4"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-200">
        <div className="flex items-start gap-2.5">
          <span className="w-9 h-9 rounded-xl bg-emerald-50 border border-[#2D6A4F]/25 text-[#1B4332] flex items-center justify-center shrink-0">
            <Calculator className="w-5 h-5" aria-hidden="true" />
          </span>
          <div>
            <h5
              id="tank-calculator-heading"
              className="text-sm sm:text-base font-extrabold text-[#0F172A]"
            >
              Kalkulator Campuran Tangki Otomatis &amp; Catat Biaya Obat
            </h5>
            <p className="text-xs text-slate-600 mt-0.5">
              Hitung takaran praktis (sdm, sdt, tutup botol, atau gram/blok) dari jumlah tangki 16 L atau jumlah pokok terserang.
            </p>
          </div>
        </div>
        {!chemicalUnlocked && (
          <span className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-[#FDF6E7] border border-[#B58328]/40 text-[#7A5512] self-start shrink-0">
            Mode Simulasi · Gembok PHT Belum Terbuka
          </span>
        )}
      </div>

      {/* Product Selector */}
      <div className="space-y-1.5">
        <label
          htmlFor={`tank-calc-product-${optId}`}
          className="block text-xs font-bold text-[#0F172A]"
        >
          1. Pilih Produk Pestisida / Bahan Aktif ({optTitle})
        </label>
        <select
          id={`tank-calc-product-${optId}`}
          value={selectedOption.id}
          onChange={(e) => onSelectOptionId(e.target.value)}
          className="w-full min-h-[44px] px-3 py-2 rounded-xl border-[1.5px] border-[#CBD5E1] bg-[#F8FAFC] text-sm font-semibold text-[#0F172A]"
        >
          {contactOptions.length > 0 && (
            <optgroup label="Kontak / Protektan / Ingesti">
              {contactOptions.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  [{opt.tierLabel}] {opt.brandName} — {opt.moaCode}
                </option>
              ))}
            </optgroup>
          )}
          {systemicOptions.length > 0 && (
            <optgroup label="Sistemik / Penetran">
              {systemicOptions.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  [{opt.tierLabel}] {opt.brandName} — {opt.moaCode}
                </option>
              ))}
            </optgroup>
          )}
        </select>
        <div className="text-[11px] text-slate-600 leading-relaxed">
          <strong>Golongan MoA:</strong>{' '}
          <span className="font-bold text-[#0F172A]">{selectedOption.moaCode}</span> ·{' '}
          {selectedOption.packagingNote}
        </div>
      </div>

      {/* Automatic IRAC / FRAC Consecutive Rotation Alert */}
      {rotationCheck.hasConflict && rotationCheck.previousReport && (
        <div
          role="alert"
          data-testid="rotation-conflict-warning"
          className="p-3.5 rounded-xl bg-[#FDECEC] border-[1.5px] border-[#9B2226] text-xs text-[#9B2226] space-y-2.5"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1">
              <div className="font-extrabold text-sm">
                Peringatan Rotasi Bahan Aktif ({rotationCheck.overlappingCodes.join(', ')})
              </div>
              <p className="leading-relaxed">
                Pada pencatatan <strong>{rotationCheck.previousReport.date}</strong>, blok ini memakai{' '}
                <strong>{rotationCheck.previousReport.brand}</strong> (
                <strong>{rotationCheck.previousReport.moaCode}</strong>). Memakai kode golongan
                yang sama berturut-turut berisiko memicu kekebalan (resistensi){' '}
                {rotationCheck.previousReport.sameOpt ? 'pada OPT ini' : 'di blok ini'}.
              </p>
            </div>
          </div>

          {rotationCheck.alternativeOptions.length > 0 && (
            <div className="pt-2 border-t border-[#9B2226]/20 space-y-1.5">
              <div className="font-bold text-[#0F172A]">
                Saran rotasi produk berbeda golongan (klik untuk ganti):
              </div>
              <div className="flex flex-wrap gap-1.5">
                {rotationCheck.alternativeOptions.map((alt) => (
                  <button
                    key={alt.id}
                    type="button"
                    onClick={() => onSelectOptionId(alt.id)}
                    className="min-h-[36px] px-2.5 py-1 rounded-lg bg-white border border-[#9B2226]/40 hover:bg-emerald-50 hover:border-[#1B4332] text-[#0F172A] text-xs font-bold flex items-center gap-1.5 transition-colors"
                  >
                    <RefreshCw className="w-3.5 h-3.5 text-[#1B4332] shrink-0" aria-hidden="true" />
                    <span>
                      {alt.brandName} ({alt.moaCode})
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {!rotationCheck.hasConflict && rotationCheck.previousReport && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-[#2D6A4F]/35 text-xs text-[#1B4332] flex items-start gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            <strong>Rotasi golongan aman:</strong> berbeda kode IRAC/FRAC dari aplikasi
            sebelumnya ({rotationCheck.previousReport.brand} ·{' '}
            {rotationCheck.previousReport.moaCode} pada {rotationCheck.previousReport.date}).
          </span>
        </div>
      )}

      {/* Calculation Basis & Inputs */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-6 space-y-3 bg-[#F8FAFC] rounded-xl border border-slate-200 p-3.5">
          {supportsWaterBasis ? (
            <div className="space-y-1.5">
              <div className="text-xs font-bold text-[#0F172A]">
                2. Hitung Berdasarkan
              </div>
              <div
                role="group"
                aria-label="Basis perhitungan kalkulator tangki"
                className="grid grid-cols-2 gap-1.5 bg-white border border-slate-300 rounded-xl p-1"
              >
                <button
                  type="button"
                  onClick={() => setBasis('tanks')}
                  aria-pressed={effectiveBasis === 'tanks'}
                  className={`min-h-[40px] px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                    effectiveBasis === 'tanks'
                      ? 'bg-[#1B4332] text-white'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  Jumlah Tangki 16 L
                </button>
                <button
                  type="button"
                  onClick={() => setBasis('palms')}
                  aria-pressed={effectiveBasis === 'palms'}
                  className={`min-h-[40px] px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                    effectiveBasis === 'palms'
                      ? 'bg-[#1B4332] text-white'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  Jumlah Pokok Terserang
                </button>
              </div>
            </div>
          ) : (
            <div className="text-xs font-bold text-[#0F172A]">
              2. Jumlah Pokok Terserang (Aplikasi Langsung Tanpa Tangki Air)
            </div>
          )}

          {effectiveBasis === 'tanks' ? (
            <div className="space-y-2">
              <label
                htmlFor={`tank-count-input-${optId}`}
                className="block text-xs font-bold text-slate-700"
              >
                Jumlah tangki semprot (kapasitas 16 liter/tangki)
              </label>
              <input
                id={`tank-count-input-${optId}`}
                type="text"
                inputMode="decimal"
                value={tankInput}
                onChange={(e) => setTankInput(e.target.value)}
                placeholder="Contoh: 2"
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#CBD5E1] bg-white text-sm font-bold tabular-nums"
              />
              <div className="flex flex-wrap gap-1.5">
                {['0,5', '1', '2', '3', '5'].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setTankInput(preset)}
                    className={`min-h-[34px] px-2.5 py-1 rounded-lg border text-xs font-bold tabular-nums ${
                      tankInput === preset
                        ? 'bg-[#1B4332] border-[#1B4332] text-white'
                        : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {preset} tangki
                  </button>
                ))}
              </div>
              {selectedOption.allowTankFallbackRate && (
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  {selectedOption.allowTankFallbackRate.note}
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-2.5">
              <div>
                <label
                  htmlFor={`palm-count-input-${optId}`}
                  className="block text-xs font-bold text-slate-700 mb-1"
                >
                  Jumlah pokok yang terserang
                </label>
                <input
                  id={`palm-count-input-${optId}`}
                  type="text"
                  inputMode="numeric"
                  value={palmInput}
                  onChange={(e) => setPalmInput(e.target.value)}
                  placeholder="Contoh: 15"
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#CBD5E1] bg-white text-sm font-bold tabular-nums"
                />
                <div className="flex flex-wrap gap-1.5 mt-1.5">
                  {['5', '10', '25', '50'].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setPalmInput(preset)}
                      className={`min-h-[34px] px-2.5 py-1 rounded-lg border text-xs font-bold tabular-nums ${
                        palmInput === preset
                          ? 'bg-[#1B4332] border-[#1B4332] text-white'
                          : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {preset} pokok
                    </button>
                  ))}
                </div>
              </div>

              {supportsWaterBasis && (
                <div>
                  <label
                    htmlFor={`liters-per-palm-input-${optId}`}
                    className="block text-xs font-bold text-slate-700 mb-1"
                  >
                    Kebutuhan larutan per pokok (liter)
                  </label>
                  <input
                    id={`liters-per-palm-input-${optId}`}
                    type="text"
                    inputMode="decimal"
                    value={litersPerPalmInput}
                    onChange={(e) => setLitersPerPalmInput(e.target.value)}
                    placeholder={`Contoh: ${selectedOption.defaultLitersPerPalm ? String(selectedOption.defaultLitersPerPalm).replace('.', ',') : '1,5'} (baku)`}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#CBD5E1] bg-white text-sm font-bold tabular-nums"
                  />
                  <div className="flex flex-wrap gap-1.5 mt-1.5">
                    {['0,2', '0,5', '1', '1,5', '3', '4'].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setLitersPerPalmInput(preset)}
                        className={`min-h-[32px] px-2 py-1 rounded-lg border text-[11px] font-bold tabular-nums ${
                          litersPerPalmInput === preset
                            ? 'bg-[#1B4332] border-[#1B4332] text-white'
                            : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {preset} L
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Dose level */}
          <div className="space-y-1.5 pt-1 border-t border-slate-200">
            <div className="text-xs font-bold text-[#0F172A]">
              3. Tingkat Dosis Rekomendasi
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'min', label: 'Minimal' },
                  { id: 'mid', label: 'Sedang' },
                  { id: 'max', label: 'Maksimal' },
                ] as const
              ).map((lvl) => (
                <button
                  key={lvl.id}
                  type="button"
                  onClick={() => setDoseLevel(lvl.id)}
                  aria-pressed={doseLevel === lvl.id}
                  className={`min-h-[38px] px-2 py-1.5 rounded-lg border text-xs font-bold transition-colors ${
                    doseLevel === lvl.id
                      ? 'bg-[#1B4332] border-[#1B4332] text-white'
                      : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {lvl.label}
                </button>
              ))}
            </div>
            <div className="text-[11px] text-slate-600 tabular-nums">
              Acuan terpilih:{' '}
              <strong>
                {formatNum(calcResult.selectedRate)}{' '}
                {selectedOption.rateUnit === 'per_liter'
                  ? `${selectedOption.unitLabel}/L air`
                  : selectedOption.rateUnit === 'blocks_per_palm'
                    ? 'blok/pokok'
                    : selectedOption.rateUnit === 'grams_bait_per_palm'
                      ? 'g umpan jadi/pokok'
                      : `${selectedOption.unitLabel}/pokok`}
              </strong>
            </div>
          </div>
        </div>

        {/* Live Output + Direct Cashbook Entry */}
        <div className="lg:col-span-6 space-y-3">
          <div
            data-testid="tank-mix-result"
            className="rounded-xl border-[1.5px] border-[#1B4332]/40 bg-emerald-50/60 p-4 space-y-2.5"
          >
            <div className="flex items-center gap-2 text-xs font-extrabold text-[#1B4332] uppercase tracking-wide">
              <FlaskConical className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Hasil Takaran Total</span>
            </div>

            {!hasValidQuantity ? (
              <div className="p-3 rounded-lg bg-white border border-emerald-200 text-xs text-slate-700 leading-relaxed">
                Masukkan jumlah{' '}
                <strong>{effectiveBasis === 'tanks' ? 'tangki 16 L' : 'pokok terserang'}</strong>{' '}
                di samping (atau tekan salah satu pintasan angka) untuk menampilkan hasil takaran otomatis.
              </div>
            ) : (
              <>
                {calcResult.totalLiters > 0 && (
                  <div className="flex flex-wrap items-baseline justify-between gap-2 pb-2 border-b border-[#1B4332]/15 text-xs text-slate-700 tabular-nums">
                    <span>Total larutan dibutuhkan:</span>
                    <strong className="text-sm font-extrabold text-[#0F172A]">
                      {formatNum(calcResult.totalLiters)} liter ({formatNum(calcResult.tankCountExact)} tangki 16 L)
                    </strong>
                  </div>
                )}

                <div className="flex flex-wrap items-baseline justify-between gap-2 pb-2 border-b border-[#1B4332]/15">
                  <span className="text-xs font-semibold text-slate-700">
                    Total {selectedOption.brandName}:
                  </span>
                  <span className="text-xl font-extrabold text-[#1B4332] tabular-nums">
                    {formatNum(calcResult.totalAmount)} {calcResult.amountUnit}
                  </span>
                </div>

                <div className="p-2.5 rounded-lg bg-white border border-emerald-200 text-xs text-[#0F172A] leading-relaxed tabular-nums">
                  <strong className="text-[#1B4332] block mb-0.5">
                    Takaran praktis lapangan:
                  </strong>
                  {calcResult.spoonsText}
                </div>
              </>
            )}
          </div>

          {/* Direct Expense Entry to Panen/Kas */}
          {onAddCashEntry && (
            <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-extrabold text-[#0F172A]">
                <Coins className="w-4 h-4 text-[#B58328] shrink-0" aria-hidden="true" />
                <span>Catat Biaya Obat Langsung ke Panen/Kas</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label
                    htmlFor={`tank-cost-amount-${optId}`}
                    className="block text-[11px] font-bold text-slate-700 mb-1"
                  >
                    Biaya Obat / Pestisida (Rp)
                  </label>
                  <input
                    id={`tank-cost-amount-${optId}`}
                    type="text"
                    inputMode="numeric"
                    value={costInput}
                    onChange={(e) => {
                      setCostInput(e.target.value);
                      setCostError('');
                    }}
                    placeholder="Contoh: 85000"
                    className="w-full min-h-[40px] px-3 py-1.5 rounded-lg border border-[#CBD5E1] bg-white text-sm font-semibold tabular-nums"
                  />
                </div>
                <div>
                  <label
                    htmlFor={`tank-cost-date-${optId}`}
                    className="block text-[11px] font-bold text-slate-700 mb-1"
                  >
                    Tanggal Pengeluaran
                  </label>
                  <input
                    id={`tank-cost-date-${optId}`}
                    type="date"
                    value={costDate}
                    onChange={(e) => {
                      setCostDate(e.target.value);
                      setCostError('');
                    }}
                    className="w-full min-h-[40px] px-3 py-1.5 rounded-lg border border-[#CBD5E1] bg-white text-xs sm:text-sm font-semibold tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor={`tank-cost-desc-${optId}`}
                  className="block text-[11px] font-bold text-slate-700 mb-1"
                >
                  Keterangan di Buku Kas (opsional, terisi otomatis)
                </label>
                <input
                  id={`tank-cost-desc-${optId}`}
                  type="text"
                  maxLength={240}
                  value={costDescInput}
                  onChange={(e) => setCostDescInput(e.target.value)}
                  placeholder={`Contoh: Pestisida ${optTitle} — ${selectedOption.brandName}${hasValidQuantity ? ` (${calcResult.summaryText})` : ''}`}
                  className="w-full min-h-[40px] px-3 py-1.5 rounded-lg border border-[#CBD5E1] bg-white text-xs"
                />
              </div>

              {costError && (
                <div className="p-2 rounded-lg bg-[#FDECEC] border border-[#9B2226]/50 text-xs font-bold text-[#9B2226]">
                  {costError}
                </div>
              )}

              {costSavedMsg && (
                <div className="p-2.5 rounded-lg bg-emerald-50 border border-[#2D6A4F]/50 text-xs font-bold text-[#1B4332] flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{costSavedMsg}</span>
                </div>
              )}

              <button
                type="button"
                onClick={handleSavePesticideCost}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#B58328] hover:bg-[#9B6D1D] text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-colors"
              >
                <Coins className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Simpan Biaya Obat ke Panen/Kas</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
