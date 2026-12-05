import React, { useMemo, useState } from 'react';
import { X, Scale, Sprout, Camera, Check } from 'lucide-react';
import type { BlockProfile, HarvestLog } from '../types/agronomy';
import { calculateHarvestPreview, formatIdr } from '../utils/farmMetrics';

export type QuickModalMode = 'menu' | 'harvest';

interface QuickActionModalProps {
  isOpen: boolean;
  initialMode: QuickModalMode;
  blocks: BlockProfile[];
  selectedBlockId: string;
  harvests: HarvestLog[];
  onClose: () => void;
  onSaveHarvest: (harvest: Omit<HarvestLog, 'id'>) => void;
  onGoToFertilization: () => void;
  onGoToDoctor: () => void;
}

export const QuickActionModal: React.FC<QuickActionModalProps> = ({
  isOpen,
  initialMode,
  blocks,
  selectedBlockId,
  harvests,
  onClose,
  onSaveHarvest,
  onGoToFertilization,
  onGoToDoctor,
}) => {
  const [mode, setMode] = useState<QuickModalMode>(initialMode);
  const [blockId, setBlockId] = useState<string>(selectedBlockId);
  const [date, setDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [bunchesCount, setBunchesCount] = useState<string>('120');
  const [totalWeightKg, setTotalWeightKg] = useState<string>('2400');
  const [pricePerKgIdr, setPricePerKgIdr] = useState<string>('2850');
  const [errorMsg, setErrorMsg] = useState<string>('');

  React.useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
      setBlockId(selectedBlockId);
      setErrorMsg('');
    }
  }, [isOpen, initialMode, selectedBlockId]);

  const blockHistory = useMemo(
    () => harvests.filter((h) => h.block_id === blockId),
    [harvests, blockId]
  );

  const bunchesNum = Number(bunchesCount);
  const weightNum = Number(totalWeightKg);
  const priceNum = Number(pricePerKgIdr);

  const preview = useMemo(
    () =>
      calculateHarvestPreview(
        Number.isFinite(bunchesNum) ? bunchesNum : 0,
        Number.isFinite(weightNum) ? weightNum : 0,
        Number.isFinite(priceNum) ? priceNum : 0,
        date,
        blockHistory
      ),
    [bunchesNum, weightNum, priceNum, date, blockHistory]
  );

  if (!isOpen) return null;

  const handleSubmitHarvest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!blockId) {
      setErrorMsg('Pilih blok kebun terlebih dahulu.');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setErrorMsg('Format tanggal panen tidak valid.');
      return;
    }
    const roundedBunches = Math.round(bunchesNum);
    if (!Number.isFinite(bunchesNum) || roundedBunches < 1 || roundedBunches > 1000000) {
      setErrorMsg('Jumlah janjang wajib antara 1 sampai 1.000.000 janjang.');
      return;
    }
    if (!Number.isFinite(weightNum) || weightNum < 0.5 || weightNum > 10000000) {
      setErrorMsg('Berat TBS (kg) wajib antara 0,5 sampai 10.000.000 kg.');
      return;
    }
    const roundedPrice = Math.round(priceNum);
    if (!Number.isFinite(priceNum) || roundedPrice < 1 || roundedPrice > 1000000) {
      setErrorMsg('Harga jual TBS (Rp/kg) wajib antara Rp 1 sampai Rp 1.000.000/kg.');
      return;
    }
    onSaveHarvest({
      block_id: blockId,
      date,
      bunches_count: roundedBunches,
      total_weight_kg: weightNum,
      price_per_kg_idr: roundedPrice,
      bjr: preview.bjr,
      rotation_days: preview.rotationDays,
      gross_revenue_idr: preview.grossRevenueIdr,
    });
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-modal-title"
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-[2px] flex items-end md:items-center justify-center p-0 md:p-4"
    >
      <div className="bg-white w-full md:max-w-lg rounded-t-3xl md:rounded-2xl border border-slate-200 overflow-hidden max-h-[90vh] flex flex-col">
        <div className="md:hidden w-10 h-1 bg-slate-300 rounded-full mx-auto mt-2.5" aria-hidden="true" />
        <div className="px-5 py-3.5 md:py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 id="quick-modal-title" className="text-lg font-bold text-[#0F172A]">
            {mode === 'menu' ? 'Aksi Cepat Lapangan' : 'Catat Panen Cepat (<30 Detik)'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup jendela aksi cepat"
            className="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto">
          {mode === 'menu' ? (
            <div className="space-y-3">
              <button
                type="button"
                onClick={() => setMode('harvest')}
                className="w-full min-h-[56px] p-4 rounded-xl border-[1.5px] border-[#1B4332] bg-[#1B4332] text-white flex items-center gap-3 text-left"
              >
                <Scale className="w-6 h-6 shrink-0" aria-hidden="true" />
                <div>
                  <div className="font-bold text-base">Catat Panen TBS (&lt;30 Detik)</div>
                  <div className="text-xs text-emerald-100">
                    Hitung otomatis BJR, rotasi panen, dan masuk ke Buku Kas
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onGoToFertilization();
                }}
                className="w-full min-h-[56px] p-4 rounded-xl border-[1.5px] border-[#CBD5E1] bg-white hover:bg-slate-50 text-[#0F172A] flex items-center gap-3 text-left"
              >
                <Sprout className="w-6 h-6 text-[#2D6A4F] shrink-0" aria-hidden="true" />
                <div>
                  <div className="font-bold text-base">Catat Pemupukan Blok</div>
                  <div className="text-xs text-slate-600">
                    Dilengkapi penjaga jeda minimal 14 hari inkompatibilitas pupuk
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onGoToDoctor();
                }}
                className="w-full min-h-[56px] p-4 rounded-xl border-[1.5px] border-[#CBD5E1] bg-white hover:bg-slate-50 text-[#0F172A] flex items-center gap-3 text-left"
              >
                <Camera className="w-6 h-6 text-[#B58328] shrink-0" aria-hidden="true" />
                <div>
                  <div className="font-bold text-base">Foto & Skrining Gejala OPT</div>
                  <div className="text-xs text-slate-600">
                    Buka Dokter Sawit v1.9 dengan gembok skor bukti 0–100%
                  </div>
                </div>
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmitHarvest} className="space-y-4">
              <div>
                <label htmlFor="harvest-block" className="block text-sm font-semibold text-[#0F172A] mb-1">
                  Pilih Blok Kebun
                </label>
                <select
                  id="harvest-block"
                  value={blockId}
                  onChange={(e) => setBlockId(e.target.value)}
                  className="w-full min-h-[48px] px-3 py-2 rounded-xl border-[1.5px] border-[#CBD5E1] bg-white text-sm font-medium"
                >
                  {blocks.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.farmer_name} — {b.block_name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="harvest-date" className="block text-sm font-semibold text-[#0F172A] mb-1">
                    Tanggal Panen
                  </label>
                  <input
                    id="harvest-date"
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    required
                    className="w-full min-h-[48px] px-3 py-2 rounded-xl border-[1.5px] border-[#CBD5E1] bg-white text-sm font-medium tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="harvest-bunches" className="block text-sm font-semibold text-[#0F172A] mb-1">
                    Jumlah Janjang
                  </label>
                  <input
                    id="harvest-bunches"
                    type="number"
                    min={1}
                    step={1}
                    value={bunchesCount}
                    onChange={(e) => setBunchesCount(e.target.value)}
                    required
                    className="w-full min-h-[48px] px-3 py-2 rounded-xl border-[1.5px] border-[#CBD5E1] bg-white text-sm font-semibold tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="harvest-weight" className="block text-sm font-semibold text-[#0F172A] mb-1">
                    Berat TBS (kg)
                  </label>
                  <input
                    id="harvest-weight"
                    type="number"
                    min={1}
                    step="0.5"
                    value={totalWeightKg}
                    onChange={(e) => setTotalWeightKg(e.target.value)}
                    required
                    className="w-full min-h-[48px] px-3 py-2 rounded-xl border-[1.5px] border-[#CBD5E1] bg-white text-sm font-semibold tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="harvest-price" className="block text-sm font-semibold text-[#0F172A] mb-1">
                    Harga Jual (Rp/kg)
                  </label>
                  <input
                    id="harvest-price"
                    type="number"
                    min={1}
                    step={10}
                    value={pricePerKgIdr}
                    onChange={(e) => setPricePerKgIdr(e.target.value)}
                    required
                    className="w-full min-h-[48px] px-3 py-2 rounded-xl border-[1.5px] border-[#CBD5E1] bg-white text-sm font-semibold tabular-nums"
                  />
                </div>
              </div>

              {/* Live Preview Box */}
              <div className="p-4 rounded-xl bg-[#F8FAFC] border-[1.5px] border-[#CBD5E1] space-y-2">
                <div className="text-xs font-bold uppercase tracking-wide text-slate-600">
                  Pratinjau Otomatis Sebelum Simpan
                </div>
                <div className="grid grid-cols-3 gap-2 pt-1">
                  <div>
                    <div className="text-xs text-slate-600">BJR</div>
                    <div className="text-base font-bold text-[#1B4332] tabular-nums">
                      {preview.bjr.toFixed(2)} kg
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-600">Rotasi Panen</div>
                    <div className="text-base font-bold text-[#0F172A] tabular-nums">
                      {preview.rotationDays !== null ? `${preview.rotationDays} hari` : 'Panen awal'}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-600">Pendapatan Kotor</div>
                    <div className="text-base font-bold text-[#2D6A4F] tabular-nums">
                      {formatIdr(preview.grossRevenueIdr)}
                    </div>
                  </div>
                </div>
              </div>

              {errorMsg && (
                <div role="alert" className="p-3 rounded-xl bg-[#FDECEC] border border-[#9B2226] text-sm font-medium text-[#9B2226]">
                  {errorMsg}
                </div>
              )}

              <div className="flex items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[48px] px-4 py-2 rounded-xl border-[1.5px] border-[#CBD5E1] text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="flex-1 min-h-[48px] px-4 py-2 rounded-xl bg-[#1B4332] hover:bg-[#2D6A4F] text-white text-sm font-bold flex items-center justify-center gap-2"
                >
                  <Check className="w-4 h-4" aria-hidden="true" />
                  <span>Simpan Panen & Masuk Kas</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
