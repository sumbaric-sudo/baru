import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileJson,
  HardDriveUpload,
  Loader2,
  X,
} from 'lucide-react';
import {
  parseAndValidateLocalBackup,
  type BackupRestoreMode,
  type ValidatedLocalBackupResult,
} from '../utils/localBackup';

interface RestoreBackupModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirmRestore: (
    result: ValidatedLocalBackupResult,
    mode: BackupRestoreMode
  ) => Promise<void>;
}

function formatIsoDateTime(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const RestoreBackupModal: React.FC<RestoreBackupModalProps> = ({
  isOpen,
  onClose,
  onConfirmRestore,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFileName, setSelectedFileName] = useState('');
  const [validated, setValidated] = useState<ValidatedLocalBackupResult | null>(null);
  const [mode, setMode] = useState<BackupRestoreMode>('merge');
  const [reading, setReading] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setSelectedFileName('');
    setValidated(null);
    setMode('merge');
    setReading(false);
    setRestoring(false);
    setErrorMsg('');
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !restoring) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose, restoring]);

  if (!isOpen) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    setErrorMsg('');
    setValidated(null);
    if (!file) return;

    if (file.size === 0) {
      setErrorMsg('Berkas yang dipilih kosong.');
      return;
    }
    if (file.size > 25 * 1024 * 1024) {
      setErrorMsg('Ukuran berkas melebihi batas maksimal 25 MB.');
      return;
    }

    setSelectedFileName(file.name);
    setReading(true);
    try {
      const text = await file.text();
      const result = parseAndValidateLocalBackup(text);
      if (!result.valid || !result.payload) {
        setErrorMsg(result.error || 'Berkas cadangan tidak valid.');
        return;
      }
      setValidated(result);
    } catch {
      setErrorMsg('Gagal membaca isi berkas cadangan.');
    } finally {
      setReading(false);
    }
  };

  const handleSubmitRestore = async () => {
    if (!validated?.valid || !validated.payload) return;
    setErrorMsg('');
    setRestoring(true);
    try {
      await onConfirmRestore(validated, mode);
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal memulihkan data dari berkas cadangan.'
      );
    } finally {
      setRestoring(false);
    }
  };

  const payload = validated?.payload;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="restore-backup-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !restoring) onClose();
      }}
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div className="bg-white w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl border border-slate-200 shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        <div className="px-5 py-4 border-b border-slate-200 bg-[#F8FAFC] flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#1B4332] text-white flex items-center justify-center shrink-0">
              <HardDriveUpload className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2
                id="restore-backup-modal-title"
                className="text-base sm:text-lg font-extrabold text-[#0F172A]"
              >
                Pulihkan Cadangan Data (.json)
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Kembalikan blok kebun, panen, pemupukan, kas, diagnosis, foto, dan harga pupuk kios.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={restoring}
            onClick={onClose}
            aria-label="Tutup dialog pulihkan cadangan"
            className="min-h-[40px] min-w-[40px] rounded-xl border border-slate-200 bg-white hover:bg-slate-100 flex items-center justify-center text-slate-600 shrink-0 disabled:opacity-50"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={(e) => {
              void handleFileChange(e);
            }}
            className="sr-only"
            aria-label="Pilih berkas cadangan JSON Buku Pakar Sawit"
          />

          <button
            type="button"
            disabled={reading || restoring}
            onClick={() => fileInputRef.current?.click()}
            className="w-full min-h-[72px] p-4 rounded-xl border-2 border-dashed border-[#2D6A4F]/50 bg-emerald-50/40 hover:bg-emerald-50/80 transition-colors flex flex-col items-center justify-center gap-1.5 text-center disabled:opacity-60"
          >
            {reading ? (
              <Loader2 className="w-5 h-5 animate-spin text-[#1B4332]" aria-hidden="true" />
            ) : (
              <FileJson className="w-6 h-6 text-[#1B4332]" aria-hidden="true" />
            )}
            <span className="text-sm font-bold text-[#1B4332]">
              {selectedFileName
                ? `Berkas: ${selectedFileName} (ketuk untuk ganti)`
                : 'Pilih Berkas Cadangan (.json) dari Perangkat'}
            </span>
            <span className="text-[11px] text-slate-600">
              Format resmi ekspor Buku Pakar Sawit (maks. 25 MB)
            </span>
          </button>

          {errorMsg && (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-[#FDECEC] border border-[#9B2226] text-xs sm:text-sm font-semibold text-[#9B2226] flex items-start gap-2"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
          )}

          {payload && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl border border-[#2D6A4F]/40 bg-emerald-50/60 space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-extrabold text-[#1B4332] uppercase tracking-wide">
                  <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Berkas Cadangan Valid — Siap Dipulihkan</span>
                </div>
                <div className="text-xs text-slate-700 space-y-0.5">
                  <div>
                    Diekspor pada: <strong>{formatIsoDateTime(payload.exported_at)}</strong>
                  </div>
                  {payload.account_label && (
                    <div>
                      Akun asal: <strong>{payload.account_label}</strong>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-2 pt-1 text-center tabular-nums">
                  {[
                    { label: 'Blok', val: payload.counts.blocks },
                    { label: 'Panen', val: payload.counts.harvests },
                    { label: 'Pupuk', val: payload.counts.fertilizations },
                    { label: 'Buku Kas', val: payload.counts.cashbook },
                    { label: 'Dokter Sawit', val: payload.counts.diagnostics },
                    { label: 'Foto', val: payload.counts.photos },
                  ].map((item) => (
                    <div
                      key={item.label}
                      className="rounded-lg bg-white border border-slate-200 px-2 py-2"
                    >
                      <div className="text-base font-extrabold text-[#1B4332]">{item.val}</div>
                      <div className="text-[11px] font-semibold text-slate-600">{item.label}</div>
                    </div>
                  ))}
                </div>

                {(validated?.customKioskPriceCount ?? 0) > 0 && (
                  <div className="text-[11px] font-semibold text-[#1B4332]">
                    Termasuk {validated?.customKioskPriceCount} harga pupuk kios kustom.
                  </div>
                )}
                {(validated?.skippedInvalidCount ?? 0) > 0 && (
                  <div className="text-[11px] font-semibold text-[#7A5512]">
                    Catatan: {validated?.skippedInvalidCount} baris rusak/duplikat akan dilewati otomatis.
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <div className="text-xs font-extrabold text-slate-700 uppercase tracking-wide">
                  Pilih Cara Pemulihan
                </div>
                <label
                  className={`flex items-start gap-2.5 p-3 rounded-xl border-[1.5px] cursor-pointer transition-colors ${
                    mode === 'merge'
                      ? 'border-[#1B4332] bg-emerald-50/60'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <input
                    type="radio"
                    name="restore-mode"
                    value="merge"
                    checked={mode === 'merge'}
                    onChange={() => setMode('merge')}
                    className="mt-1 accent-[#1B4332]"
                  />
                  <div className="text-xs space-y-0.5">
                    <div className="font-bold text-[#0F172A]">
                      Gabungkan dengan Data Saat Ini (Disarankan)
                    </div>
                    <div className="text-slate-600">
                      Menambahkan catatan dari berkas cadangan tanpa menghapus data kebun yang sudah ada di perangkat.
                    </div>
                  </div>
                </label>

                <label
                  className={`flex items-start gap-2.5 p-3 rounded-xl border-[1.5px] cursor-pointer transition-colors ${
                    mode === 'replace'
                      ? 'border-[#9B2226] bg-[#FDECEC]/60'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <input
                    type="radio"
                    name="restore-mode"
                    value="replace"
                    checked={mode === 'replace'}
                    onChange={() => setMode('replace')}
                    className="mt-1 accent-[#9B2226]"
                  />
                  <div className="text-xs space-y-0.5">
                    <div className="font-bold text-[#9B2226]">
                      Ganti Seluruh Data Lokal dengan Cadangan
                    </div>
                    <div className="text-slate-600">
                      Cocok untuk perangkat baru/kosong. Data lokal akun ini, foto diagnosis lama, dan harga kios kustom yang tidak ada pada cadangan akan diganti/direset sesuai berkas cadangan.
                    </div>
                  </div>
                </label>
              </div>
            </div>
          )}
        </div>

        <div className="px-5 py-4 border-t border-slate-200 bg-[#F8FAFC] flex items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={restoring}
            onClick={onClose}
            className="min-h-[46px] px-4 py-2 rounded-xl border-[1.5px] border-slate-300 bg-white hover:bg-slate-100 text-xs sm:text-sm font-bold text-slate-700 disabled:opacity-50"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={!payload || restoring}
            onClick={() => {
              void handleSubmitRestore();
            }}
            className="min-h-[46px] px-5 py-2 rounded-xl bg-[#1B4332] hover:bg-[#2D6A4F] disabled:opacity-50 text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2"
          >
            {restoring ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                <span>Memulihkan...</span>
              </>
            ) : (
              <>
                <HardDriveUpload className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Pulihkan Sekarang</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
