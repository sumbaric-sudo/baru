import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Trash2, X } from 'lucide-react';
import type {
  BlockProfile,
  CashbookCategory,
  CashbookEntry,
  FertilizationLog,
  HarvestLog,
} from '../../types/agronomy';
import { calculateHarvestPreview, formatIdr } from '../../utils/farmMetrics';
import type { HarvestEditPayload } from '../../utils/cashbookSync';
import { getLocalIsoDate, isValidIsoDate, parseLocaleNumber, round2 } from '../../utils/formHelpers';

export type ModalCashbookUpdates = Pick<
  CashbookEntry,
  'date' | 'type' | 'category' | 'description' | 'amount_idr'
>;

export const EXPENSE_CATEGORY_LABELS: Record<Exclude<CashbookCategory, 'harvest'>, string> = {
  fertilizer: 'Pembelian Pupuk',
  fertilizer_labor: 'Upah Tabur Pupuk',
  pesticide: 'Pestisida / Pengendalian OPT',
  harvest_labor: 'Upah Panen',
  planting_labor: 'Upah Tanam',
  maintenance: 'Perawatan Piringan / Pruning',
  transport: 'Langsir / Angkut TBS',
};

interface EditCashbookModalProps {
  entry: CashbookEntry;
  harvests: HarvestLog[];
  fertilizations: FertilizationLog[];
  onClose: () => void;
  onUpdate: (entryId: string, updates: ModalCashbookUpdates) => void;
  onDelete: (entryId: string) => void;
  onNotice: (message: string) => void;
}

export const EditCashbookModal: React.FC<EditCashbookModalProps> = ({
  entry,
  harvests,
  fertilizations,
  onClose,
  onUpdate,
  onDelete,
  onNotice,
}) => {
  const [editDate, setEditDate] = useState(entry.date);
  const [editType, setEditType] = useState<'income' | 'expense'>(entry.type);
  const [editCategory, setEditCategory] = useState<CashbookCategory>(entry.category);
  const [editDesc, setEditDesc] = useState(entry.description);
  const [editAmount, setEditAmount] = useState(String(entry.amount_idr));
  const [editError, setEditError] = useState('');
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const linkedHarvestForEdit = useMemo(
    () =>
      entry.linked_ref_id ? harvests.find((h) => h.id === entry.linked_ref_id) ?? null : null,
    [entry.linked_ref_id, harvests]
  );

  const linkedFertForEdit = useMemo(
    () =>
      entry.linked_ref_id
        ? fertilizations.find((f) => f.id === entry.linked_ref_id) ?? null
        : null,
    [entry.linked_ref_id, fertilizations]
  );

  const isLinkedEntry = Boolean(linkedHarvestForEdit || linkedFertForEdit);

  const handleSaveEditEntry = (e: React.FormEvent) => {
    e.preventDefault();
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

    onUpdate(entry.id, {
      date: editDate,
      type: editType,
      category: normalizedCategory,
      description: cleanDesc.slice(0, 240),
      amount_idr: roundedAmount,
    });
    const syncSuffix = linkedHarvestForEdit
      ? ' & Riwayat Panen TBS diperbarui'
      : linkedFertForEdit
      ? ' & Riwayat Pemupukan diperbarui'
      : '';
    onClose();
    onNotice(
      `Transaksi "${cleanDesc}" (${formatIdr(roundedAmount)}) berhasil diperbarui${syncSuffix}.`
    );
  };

  const handleConfirmDeleteEntry = () => {
    const deletedTitle = entry.description;
    const syncSuffix = linkedHarvestForEdit
      ? ' & catatan panen terkait ikut dihapus'
      : linkedFertForEdit
      ? ' & catatan pemupukan terkait telah disinkronkan'
      : '';
    onDelete(entry.id);
    onClose();
    onNotice(`Transaksi "${deletedTitle}" telah dihapus dari Buku Kas${syncSuffix}.`);
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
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
            onClick={onClose}
            aria-label="Tutup jendela edit transaksi"
            className="min-h-[40px] min-w-[40px] rounded-xl border border-slate-200 hover:bg-slate-100 flex items-center justify-center text-slate-600 shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSaveEditEntry} className="p-5 overflow-y-auto space-y-4">
          {entry.linked_ref_id && (
            <div className="p-3 rounded-xl bg-emerald-50/80 border border-[#2D6A4F]/40 text-xs text-[#1B4332] leading-relaxed">
              {linkedHarvestForEdit ? (
                <>
                  <strong>Tersinkron Otomatis ke Panen TBS:</strong> Perubahan tanggal atau nominal di sini otomatis memperbarui Riwayat Panen TBS, harga jual/kg rata-rata, grafik, dan Beranda. Menghapus transaksi ini juga menghapus catatan panen terkait.
                </>
              ) : linkedFertForEdit ? (
                <>
                  <strong>Tersinkron Otomatis ke Pemupukan Blok:</strong> Perubahan tanggal atau nominal di sini otomatis memperbarui Riwayat Realisasi Pemupukan Blok di tab Kebun. Menghapus seluruh pos biaya terkait akan menghapus catatan pemupukan tersebut.
                </>
              ) : (
                <>
                  <strong>Tersinkron Otomatis:</strong> Perubahan atau penghapusan pada transaksi ini akan langsung disinkronkan ke ringkasan keuangan dan catatan terkait.
                </>
              )}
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
                disabled={isLinkedEntry}
                onChange={(e) => {
                  const nextType = e.target.value as 'income' | 'expense';
                  setEditType(nextType);
                  if (nextType === 'income') {
                    setEditCategory('harvest');
                  } else if (editCategory === 'harvest') {
                    setEditCategory('harvest_labor');
                  }
                }}
                className={`w-full min-h-[46px] px-3 py-2 rounded-xl border-[1.5px] border-[#CBD5E1] text-sm font-semibold ${
                  isLinkedEntry ? 'bg-slate-50 text-slate-600' : 'bg-white'
                }`}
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
                  disabled={Boolean(linkedFertForEdit)}
                  onChange={(e) => setEditCategory(e.target.value as CashbookCategory)}
                  className={`w-full min-h-[46px] px-3 py-2 rounded-xl border-[1.5px] border-[#CBD5E1] text-sm font-semibold ${
                    linkedFertForEdit ? 'bg-slate-50 text-slate-600' : 'bg-white'
                  }`}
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
                Hapus transaksi &ldquo;{entry.description}&rdquo; secara permanen dari Buku Kas
                {linkedHarvestForEdit
                  ? ' beserta catatan panen TBS terkait'
                  : linkedFertForEdit
                  ? ' dan sinkronkan ke catatan pemupukan terkait'
                  : ''}
                ?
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
                  onClick={onClose}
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
  );
};

interface EditHarvestModalProps {
  harvest: HarvestLog;
  blockHarvests: HarvestLog[];
  onClose: () => void;
  onUpdateHarvest?: (harvestId: string, updates: HarvestEditPayload) => void;
  onDeleteHarvest?: (harvestId: string) => void;
  onNotice: (message: string) => void;
}

export const EditHarvestModal: React.FC<EditHarvestModalProps> = ({
  harvest,
  blockHarvests,
  onClose,
  onUpdateHarvest,
  onDeleteHarvest,
  onNotice,
}) => {
  const [editHDate, setEditHDate] = useState(harvest.date);
  const [editHBunches, setEditHBunches] = useState(String(harvest.bunches_count));
  const [editHWeight, setEditHWeight] = useState(String(harvest.total_weight_kg));
  const [editHSortingDeduction, setEditHSortingDeduction] = useState(
    harvest.sorting_deduction_kg && harvest.sorting_deduction_kg > 0
      ? String(harvest.sorting_deduction_kg)
      : ''
  );
  const [editHLooseFruit, setEditHLooseFruit] = useState(
    typeof harvest.loose_fruit_kg === 'number' && harvest.loose_fruit_kg > 0
      ? String(harvest.loose_fruit_kg)
      : ''
  );
  const [editHPrice, setEditHPrice] = useState(String(harvest.price_per_kg_idr));
  const [editHNotes, setEditHNotes] = useState(harvest.notes ?? '');
  const [editHError, setEditHError] = useState('');
  const [confirmDeleteHarvestOpen, setConfirmDeleteHarvestOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const editHPreview = useMemo(() => {
    const bunches = parseLocaleNumber(editHBunches);
    const weight = parseLocaleNumber(editHWeight);
    const deduction =
      editHSortingDeduction.trim() === '' ? 0 : parseLocaleNumber(editHSortingDeduction);
    const price = parseLocaleNumber(editHPrice);
    const otherHarvests = blockHarvests.filter((h) => h.id !== harvest.id);
    return calculateHarvestPreview(
      Number.isFinite(bunches) ? Math.round(bunches) : 0,
      Number.isFinite(weight) ? round2(weight) : 0,
      Number.isFinite(price) ? Math.round(price) : 0,
      editHDate || harvest.date,
      otherHarvests,
      Number.isFinite(deduction) ? Math.max(0, round2(deduction)) : 0
    );
  }, [
    harvest,
    editHBunches,
    editHWeight,
    editHSortingDeduction,
    editHPrice,
    editHDate,
    blockHarvests,
  ]);

  const handleSaveEditHarvest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onUpdateHarvest) return;
    setEditHError('');

    if (!isValidIsoDate(editHDate)) {
      setEditHError('Tanggal panen tidak valid.');
      return;
    }
    const bunchesRaw = parseLocaleNumber(editHBunches);
    const roundedBunches = Math.round(bunchesRaw);
    if (!Number.isFinite(bunchesRaw) || roundedBunches < 1 || roundedBunches > 1_000_000) {
      setEditHError('Jumlah janjang wajib antara 1 sampai 1.000.000 janjang.');
      return;
    }
    const weightRaw = parseLocaleNumber(editHWeight);
    const weightRounded = Number.isFinite(weightRaw) ? round2(weightRaw) : Number.NaN;
    if (!Number.isFinite(weightRounded) || weightRounded < 0.5 || weightRounded > 10_000_000) {
      setEditHError('Berat TBS (kg) wajib antara 0,5 sampai 10.000.000 kg.');
      return;
    }
    const deductionRaw =
      editHSortingDeduction.trim() === '' ? 0 : parseLocaleNumber(editHSortingDeduction);
    const deductionRounded = Number.isFinite(deductionRaw) ? round2(deductionRaw) : Number.NaN;
    if (!Number.isFinite(deductionRounded) || deductionRounded < 0 || deductionRounded > weightRounded) {
      setEditHError('Potongan sortasi/refaksi harus antara 0 sampai tidak melebihi berat TBS.');
      return;
    }
    const looseRaw =
      editHLooseFruit.trim() === '' ? undefined : parseLocaleNumber(editHLooseFruit);
    const looseRounded =
      looseRaw === undefined ? undefined : Number.isFinite(looseRaw) ? round2(looseRaw) : Number.NaN;
    if (
      looseRounded !== undefined &&
      (!Number.isFinite(looseRounded) || looseRounded < 0 || looseRounded > 10_000_000)
    ) {
      setEditHError('Berat brondolan wajib berupa angka positif (maks. 10.000.000 kg).');
      return;
    }
    const priceRaw = parseLocaleNumber(editHPrice);
    const roundedPrice = Math.round(priceRaw);
    if (!Number.isFinite(priceRaw) || roundedPrice < 1 || roundedPrice > 1_000_000) {
      setEditHError('Harga jual TBS wajib antara Rp 1 sampai Rp 1.000.000/kg.');
      return;
    }
    const cleanNotes = editHNotes.trim().slice(0, 500) || undefined;

    onUpdateHarvest(harvest.id, {
      date: editHDate,
      bunches_count: roundedBunches,
      total_weight_kg: weightRounded,
      sorting_deduction_kg: deductionRounded > 0 ? deductionRounded : undefined,
      loose_fruit_kg: looseRounded !== undefined && looseRounded > 0 ? looseRounded : undefined,
      price_per_kg_idr: roundedPrice,
      notes: cleanNotes,
    });

    onClose();
    onNotice(
      `Catatan panen ${weightRounded.toLocaleString('id-ID')} kg (${editHDate}) berhasil diperbarui & disinkronkan ke Buku Kas.`
    );
  };

  const handleConfirmDeleteHarvest = () => {
    if (!onDeleteHarvest) return;
    const summaryLabel = `${harvest.total_weight_kg.toLocaleString('id-ID')} kg (${harvest.date})`;
    onDeleteHarvest(harvest.id);
    onClose();
    onNotice(`Catatan panen ${summaryLabel} & pemasukan kas terkait telah dihapus.`);
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="harvest-edit-modal-title"
    >
      <div className="bg-white w-full max-w-lg rounded-2xl border border-slate-200 shadow-xl overflow-hidden flex flex-col max-h-[92vh]">
        <div className="px-5 py-4 border-b border-slate-200 flex items-start justify-between gap-3">
          <div>
            <h2 id="harvest-edit-modal-title" className="text-lg font-extrabold text-[#0F172A]">
              Edit / Hapus Catatan Panen TBS
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Perbaiki timbangan, sortasi, harga TBS, atau hapus catatan panen keliru.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup jendela edit catatan panen"
            className="min-h-[40px] min-w-[40px] rounded-xl border border-slate-200 hover:bg-slate-100 flex items-center justify-center text-slate-600 shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSaveEditHarvest} className="p-5 overflow-y-auto space-y-4">
          <div className="p-3 rounded-xl bg-emerald-50/80 border border-[#2D6A4F]/40 text-xs text-[#1B4332] leading-relaxed">
            <strong>Tersinkron Otomatis ke Buku Kas:</strong> Perubahan berat netto, harga jual, tanggal, atau penghapusan panen di sini otomatis memperbarui transaksi pemasukan di Buku Kas, BJR, dan rotasi panen blok.
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="edit-h-date" className="block text-xs font-bold text-slate-700 mb-1">
                Tanggal Panen
              </label>
              <input
                id="edit-h-date"
                type="date"
                value={editHDate}
                onChange={(e) => setEditHDate(e.target.value)}
                required
                className="w-full min-h-[46px] px-3 py-2 rounded-xl border-[1.5px] border-[#CBD5E1] text-sm tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="edit-h-bunches" className="block text-xs font-bold text-slate-700 mb-1">
                Jumlah Janjang
              </label>
              <input
                id="edit-h-bunches"
                type="number"
                min={1}
                max={1000000}
                step={1}
                value={editHBunches}
                onChange={(e) => setEditHBunches(e.target.value)}
                required
                className="w-full min-h-[46px] px-3 py-2 rounded-xl border-[1.5px] border-[#CBD5E1] text-sm font-bold tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="edit-h-weight" className="block text-xs font-bold text-slate-700 mb-1">
                Berat TBS Kotor (kg)
              </label>
              <input
                id="edit-h-weight"
                type="number"
                min={0.5}
                max={10000000}
                step="any"
                value={editHWeight}
                onChange={(e) => setEditHWeight(e.target.value)}
                required
                className="w-full min-h-[46px] px-3 py-2 rounded-xl border-[1.5px] border-[#CBD5E1] text-sm font-bold tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="edit-h-price" className="block text-xs font-bold text-slate-700 mb-1">
                Harga Jual (Rp/kg)
              </label>
              <input
                id="edit-h-price"
                type="number"
                min={1}
                max={1000000}
                step={1}
                value={editHPrice}
                onChange={(e) => setEditHPrice(e.target.value)}
                required
                className="w-full min-h-[46px] px-3 py-2 rounded-xl border-[1.5px] border-[#CBD5E1] text-sm font-bold tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="edit-h-deduction" className="block text-xs font-bold text-slate-700 mb-1">
                Potongan / Refaksi (kg, opsional)
              </label>
              <input
                id="edit-h-deduction"
                type="number"
                min={0}
                max={10000000}
                step="any"
                placeholder="Contoh: 50"
                value={editHSortingDeduction}
                onChange={(e) => setEditHSortingDeduction(e.target.value)}
                className="w-full min-h-[46px] px-3 py-2 rounded-xl border-[1.5px] border-[#CBD5E1] text-sm font-semibold tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="edit-h-loose" className="block text-xs font-bold text-slate-700 mb-1">
                Brondolan (kg, opsional)
              </label>
              <input
                id="edit-h-loose"
                type="number"
                min={0}
                max={10000000}
                step="any"
                placeholder="Contoh: 25"
                value={editHLooseFruit}
                onChange={(e) => setEditHLooseFruit(e.target.value)}
                className="w-full min-h-[46px] px-3 py-2 rounded-xl border-[1.5px] border-[#CBD5E1] text-sm font-semibold tabular-nums"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="edit-h-notes" className="block text-xs font-bold text-slate-700 mb-1">
                Catatan Sortasi / Pabrik (Opsional)
              </label>
              <input
                id="edit-h-notes"
                type="text"
                maxLength={500}
                value={editHNotes}
                onChange={(e) => setEditHNotes(e.target.value)}
                placeholder="Contoh: Potongan buah mentah 3% di RAM/PKS"
                className="w-full min-h-[46px] px-3 py-2 rounded-xl border-[1.5px] border-[#CBD5E1] text-sm"
              />
            </div>
          </div>

          {editHPreview && (
            <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-slate-200 grid grid-cols-3 gap-2 text-xs tabular-nums">
              <div>
                <div className="text-slate-500">BJR Terbaru</div>
                <div className="font-extrabold text-[#1B4332]">{editHPreview.bjr.toFixed(2)} kg</div>
              </div>
              <div>
                <div className="text-slate-500">Berat Netto</div>
                <div className="font-extrabold text-[#0F172A]">{editHPreview.netWeightKg.toLocaleString('id-ID')} kg</div>
              </div>
              <div>
                <div className="text-slate-500">Pendapatan Kas</div>
                <div className="font-extrabold text-[#2D6A4F]">{formatIdr(editHPreview.grossRevenueIdr)}</div>
              </div>
            </div>
          )}

          {editHError && (
            <div role="alert" className="p-3 rounded-xl bg-[#FDECEC] border border-[#9B2226] text-xs font-bold text-[#9B2226]">
              {editHError}
            </div>
          )}

          {confirmDeleteHarvestOpen ? (
            <div className="p-3.5 rounded-xl bg-[#FDECEC] border border-[#9B2226]/50 space-y-2.5">
              <div className="text-xs font-bold text-[#9B2226]">
                Hapus catatan panen {harvest.total_weight_kg.toLocaleString('id-ID')} kg ({harvest.date}) beserta transaksi pemasukan di Buku Kas?
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDeleteHarvestOpen(false)}
                  className="min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700"
                >
                  Batal Hapus
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDeleteHarvest}
                  className="min-h-[42px] px-3 py-2 rounded-xl bg-[#9B2226] hover:bg-red-800 text-white text-xs font-bold flex items-center justify-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Ya, Hapus Permanen</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2.5 pt-2 border-t border-slate-200">
              {onDeleteHarvest ? (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteHarvestOpen(true)}
                  className="min-h-[46px] px-4 py-2.5 rounded-xl border border-[#9B2226]/50 bg-[#FDECEC]/80 hover:bg-[#FDECEC] text-xs sm:text-sm font-bold text-[#9B2226] flex items-center justify-center gap-1.5"
                >
                  <Trash2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Hapus Panen</span>
                </button>
              ) : (
                <div />
              )}

              <div className="flex items-center gap-2 justify-end">
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[46px] px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs sm:text-sm font-bold text-slate-700"
                >
                  Batal
                </button>
                {onUpdateHarvest && (
                  <button
                    type="submit"
                    className="min-h-[46px] px-5 py-2.5 rounded-xl bg-[#1B4332] hover:bg-[#2D6A4F] text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5"
                  >
                    <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Simpan Perubahan</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </form>
      </div>
    </div>
  );
};

interface ManualExpenseModalProps {
  block: BlockProfile;
  onClose: () => void;
  onAddCashEntry: (entry: Omit<CashbookEntry, 'id'>) => void;
  onNotice: (message: string) => void;
}

export const ManualExpenseModal: React.FC<ManualExpenseModalProps> = ({
  block,
  onClose,
  onAddCashEntry,
  onNotice,
}) => {
  const [expDate, setExpDate] = useState(() => getLocalIsoDate());
  const [expCategory, setExpCategory] = useState<Exclude<CashbookCategory, 'harvest'>>('harvest_labor');
  const [expDesc, setExpDesc] = useState('');
  const [expAmount, setExpAmount] = useState('');
  const [expError, setExpError] = useState('');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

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
    onClose();
    onNotice(`Pengeluaran "${cleanDesc}" (${formatIdr(roundedAmount)}) tersimpan ke Buku Kas.`);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="expense-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-[2px] flex items-end md:items-center justify-center p-0 md:p-4"
    >
      <div className="bg-white w-full md:max-w-lg rounded-t-3xl md:rounded-2xl border border-slate-200 shadow-xl overflow-hidden max-h-[90vh] flex flex-col">
        <div className="md:hidden w-10 h-1 bg-slate-300 rounded-full mx-auto mt-2.5" aria-hidden="true" />
        <div className="px-5 py-3.5 md:py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div>
            <h2 id="expense-modal-title" className="text-lg font-bold text-[#0F172A]">
              Tambah Pengeluaran Manual Kebun
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              {block.farmer_name} · {block.block_name}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup jendela catat pengeluaran"
            className="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSaveExpense} className="p-5 overflow-y-auto space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
            <div className="sm:col-span-2">
              <label htmlFor="exp-desc" className="block text-xs font-bold text-slate-700 mb-1">
                Keterangan
              </label>
              <input
                id="exp-desc"
                type="text"
                maxLength={240}
                placeholder="Contoh: Upah tanam bibit / Upah panen & langsir"
                value={expDesc}
                onChange={(e) => setExpDesc(e.target.value)}
                required
                className="w-full min-h-[48px] px-3 py-2 rounded-xl border-[1.5px] border-[#CBD5E1] text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="exp-amount" className="block text-xs font-bold text-slate-700 mb-1">
                Nominal (Rp)
              </label>
              <input
                id="exp-amount"
                type="number"
                min={1}
                max={10000000000}
                step={1}
                placeholder="Contoh: 500000"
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

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[48px] px-4 py-2 rounded-xl border-[1.5px] border-[#CBD5E1] text-sm font-semibold text-slate-700"
            >
              Tutup
            </button>
            <button
              type="submit"
              className="min-h-[48px] px-5 py-2 rounded-xl bg-[#1B4332] hover:bg-[#2D6A4F] text-white text-sm font-bold flex items-center gap-1.5"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Simpan Pengeluaran</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
