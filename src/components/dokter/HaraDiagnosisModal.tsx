import React, { useEffect, useMemo, useRef } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  Camera,
  CheckCircle2,
  FlaskConical,
  ImagePlus,
  Lock,
  ShieldAlert,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import {
  HARA_DIAGNOSIS_DATA,
  LEAF_SAMPLING_STEPS,
  type DefVisualCard,
  type HaraNutrientId,
} from '../../data/dokterSawitKnowledge';
import type { BlockProfile } from '../../types/agronomy';
import {
  evaluateHaraScreening,
  resolveHaraCardProtocol,
  type ScreeningMode,
} from '../../utils/diagnosticEngine';
import { DiagnosticImage, FormattedRichText } from './FormattedRichText';

interface HaraDiagnosisModalProps {
  isOpen: boolean;
  card: DefVisualCard | null;
  cardIndex: number | null;
  block: BlockProfile;
  mode: ScreeningMode;
  canAccessExpertMode?: boolean;
  activeNutrientId: HaraNutrientId;
  checkedIndices: number[];
  hasGpsPhoto: boolean;
  photoCoords: string;
  uploadedPhotoUrl: string | null;
  uploadedPhotoName: string;
  photoError?: string;
  notes: string;
  savedMsg: string;
  onSelectNutrient: (nutrientId: HaraNutrientId) => void;
  onChangeMode: (mode: ScreeningMode) => void;
  onToggleCheck: (origIndex: number) => void;
  onAttachPhotoGps: () => void;
  onSelectPhotoFile: (file: File | null) => void;
  onChangeNotes: (value: string) => void;
  onSaveToFieldLog: () => void;
  onCrossCheckOpt: () => void;
  onClose: () => void;
}

export const HaraDiagnosisModal: React.FC<HaraDiagnosisModalProps> = ({
  isOpen,
  card,
  cardIndex,
  block,
  mode,
  canAccessExpertMode = true,
  activeNutrientId,
  checkedIndices,
  hasGpsPhoto,
  photoCoords,
  uploadedPhotoUrl,
  uploadedPhotoName,
  photoError = '',
  notes,
  savedMsg,
  onSelectNutrient,
  onChangeMode,
  onToggleCheck,
  onAttachPhotoGps,
  onSelectPhotoFile,
  onChangeNotes,
  onSaveToFieldLog,
  onCrossCheckOpt,
  onClose,
}) => {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const diagnosisSectionRef = useRef<HTMLElement | null>(null);
  const treatmentSectionRef = useRef<HTMLElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose]);

  useEffect(() => {
    if (isOpen && scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
    }
  }, [isOpen, cardIndex]);

  const cardConfig = useMemo(
    () => resolveHaraCardProtocol(cardIndex ?? 0),
    [cardIndex]
  );

  const effectiveMode: ScreeningMode = canAccessExpertMode ? mode : 'simple';

  const evalResult = useMemo(
    () => evaluateHaraScreening(activeNutrientId, checkedIndices, effectiveMode),
    [activeNutrientId, checkedIndices, effectiveMode]
  );

  if (!isOpen || !card || cardIndex === null) return null;

  const showExpertNutrientSwitcher =
    effectiveMode === 'expert' && cardConfig.expertNutrientIds.length > 1;

  const scrollToSection = (target: 'diagnosis' | 'treatment') => {
    const el =
      target === 'diagnosis'
        ? diagnosisSectionRef.current
        : treatmentSectionRef.current;
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="hara-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-[2px] flex items-end md:items-center justify-center pt-[max(0.75rem,env(safe-area-inset-top))] px-0 md:p-4"
    >
      <div className="bg-white w-full md:max-w-4xl rounded-t-3xl md:rounded-2xl border border-slate-200 shadow-2xl overflow-hidden max-h-[92dvh] flex flex-col pb-[env(safe-area-inset-bottom)] md:pb-0">
        <div
          className="md:hidden w-10 h-1 bg-slate-300 rounded-full mx-auto mt-2.5 shrink-0"
          aria-hidden="true"
        />

        {/* Sticky Modal Header */}
        <div className="px-4 sm:px-6 py-3.5 border-b border-slate-200 bg-white space-y-3 shrink-0">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs font-bold text-[#2D6A4F]">
                Defisiensi Hara · {card.tag} · {block.block_name}
              </div>
              <h2
                id="hara-modal-title"
                className="text-lg sm:text-xl font-extrabold text-[#0F172A] leading-snug"
              >
                Diagnosis &amp; Penanganan: {card.title}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={`Tutup diagnosis ${card.title}`}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100 shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            {canAccessExpertMode ? (
              <div
                role="group"
                aria-label="Mode diagnosis defisiensi hara"
                className="inline-flex max-w-full overflow-x-auto bg-[#F8FAFC] border border-[#CBD5E1] rounded-xl p-1 self-start"
              >
                <button
                  type="button"
                  onClick={() => onChangeMode('simple')}
                  aria-pressed={effectiveMode === 'simple'}
                  className={`min-h-[40px] px-3 py-1.5 text-xs sm:text-sm font-bold rounded-lg whitespace-nowrap shrink-0 transition-colors ${
                    effectiveMode === 'simple'
                      ? 'bg-[#1B4332] text-white'
                      : 'text-slate-700 hover:bg-slate-200/70'
                  }`}
                >
                  Mode Sederhana
                </button>
                <button
                  type="button"
                  onClick={() => onChangeMode('expert')}
                  aria-pressed={effectiveMode === 'expert'}
                  className={`min-h-[40px] px-3 py-1.5 text-xs sm:text-sm font-bold rounded-lg whitespace-nowrap shrink-0 transition-colors ${
                    effectiveMode === 'expert'
                      ? 'bg-[#1B4332] text-white'
                      : 'text-slate-700 hover:bg-slate-200/70'
                  }`}
                >
                  Mode Pakar
                </button>
              </div>
            ) : (
              <span className="text-xs font-bold text-[#1B4332] bg-emerald-50 border border-[#2D6A4F]/25 px-3 py-1.5 rounded-lg self-start">
                Mode Skrining Petani (Sederhana)
              </span>
            )}

            {/* Quick Section Jump Controls */}
            <div className="flex items-center gap-2 overflow-x-auto">
              <button
                type="button"
                onClick={() => scrollToSection('diagnosis')}
                className="min-h-[40px] px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-[#0F172A] whitespace-nowrap shrink-0"
              >
                1. Diagnosis Bertahap
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('treatment')}
                className="min-h-[40px] px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-[#1B4332] whitespace-nowrap shrink-0"
              >
                2. Penanganan Tervalidasi
              </button>
            </div>
          </div>

          {/* Mode Pakar Differential Nutrient Sub-Selector */}
          {showExpertNutrientSwitcher && (
            <div className="pt-1 border-t border-slate-100 space-y-1.5">
              <div className="text-[11px] font-bold text-slate-600">
                Sub-protokol Mode Pakar (diferensial unsur):
              </div>
              <div className="flex flex-wrap gap-1.5">
                {cardConfig.expertNutrientIds.map((nid) => {
                  const active = activeNutrientId === nid;
                  return (
                    <button
                      key={nid}
                      type="button"
                      onClick={() => onSelectNutrient(nid)}
                      aria-pressed={active}
                      className={`min-h-[36px] px-3 py-1.5 rounded-lg border text-xs font-bold transition-colors ${
                        active
                          ? 'bg-[#1B4332] border-[#1B4332] text-white'
                          : 'bg-[#F8FAFC] border-[#CBD5E1] text-[#0F172A] hover:bg-slate-100'
                      }`}
                    >
                      {HARA_DIAGNOSIS_DATA[nid].name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Scrollable Modal Body */}
        <div
          ref={scrollContainerRef}
          className="p-4 sm:p-6 overflow-y-auto space-y-6 bg-[#F8FAFC]"
        >
          {/* Compact Card Visual Reference Summary */}
          <section className="bg-white rounded-2xl border border-slate-200 p-4 grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
            <div className="md:col-span-5 grid grid-cols-2 gap-1.5">
              <div>
                <DiagnosticImage
                  src={card.img}
                  alt={`Ilustrasi defisiensi ${card.title}`}
                  className="w-full h-28 object-cover rounded-lg"
                />
                <div className="text-[11px] font-semibold text-slate-600 mt-1">
                  Referensi visual
                </div>
              </div>
              <div>
                <DiagnosticImage
                  src={card.fieldImg}
                  alt={`Foto lapangan pengguna ${card.title}`}
                  className="w-full h-28 object-cover rounded-lg"
                />
                <div className="text-[11px] font-semibold text-[#1B4332] mt-1">
                  Foto lapangan pengguna
                </div>
              </div>
            </div>
            <div className="md:col-span-7 space-y-1.5 text-xs text-slate-700 leading-relaxed">
              <p>
                <strong className="text-[#0F172A]">Gejala awal:</strong> {card.symptom}
              </p>
              <p>
                <strong className="text-[#0F172A]">Pembeda wajib:</strong>{' '}
                <FormattedRichText text={card.caveat} />
              </p>
              {effectiveMode === 'expert' && (
                <p className="text-slate-600">
                  <strong className="text-[#0F172A]">Interpretasi foto lapangan:</strong>{' '}
                  <FormattedRichText text={card.fieldNote} />
                </p>
              )}
            </div>
          </section>

          {/* SECTION 1: Diagnosis Bertahap Sebelum Tindakan Hara */}
          <section
            ref={diagnosisSectionRef}
            aria-labelledby="hara-modal-diagnosis-heading"
            className="bg-white rounded-2xl border-[1.5px] border-[#CBD5E1] p-4 sm:p-5 space-y-5"
          >
            <div className="border-b border-slate-200 pb-3">
              <h3
                id="hara-modal-diagnosis-heading"
                className="text-base sm:text-lg font-extrabold text-[#0F172A]"
              >
                1. Diagnosis Bertahap Sebelum Tindakan Hara
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
                Protokol aktif: <strong>{evalResult.item.name}</strong> · Centang indikator yang teramati di blok untuk memvalidasi penilaian.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Checklist */}
              <div className="lg:col-span-6 space-y-2.5">
                {evalResult.item.checks.map((chk, origIndex) => {
                  if (effectiveMode !== 'expert' && chk.expert) return null;
                  const isChecked = checkedIndices.includes(origIndex);
                  return (
                    <label
                      key={`${activeNutrientId}-${origIndex}`}
                      className={`flex items-start gap-3 min-h-[48px] p-3.5 rounded-xl border-[1.5px] cursor-pointer transition-colors ${
                        isChecked
                          ? chk.red
                            ? 'bg-[#FDECEC] border-[#9B2226]'
                            : 'bg-emerald-50/70 border-[#2D6A4F]'
                          : 'bg-[#F8FAFC] border-[#CBD5E1] hover:bg-slate-100/70'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => onToggleCheck(origIndex)}
                        className={`w-5 h-5 mt-0.5 shrink-0 ${
                          chk.red ? 'accent-[#9B2226]' : 'accent-[#1B4332]'
                        }`}
                      />
                      <span className="text-sm text-[#0F172A] leading-snug">
                        <span className="font-semibold block">{chk.q}</span>
                        {chk.red ? (
                          <span className="text-xs font-bold text-[#9B2226] block mt-1">
                            Faktor pembeda/koeksis (bobot {chk.w}): bila dicentang, keputusan koreksi ditahan sampai faktor ini dievaluasi.
                          </span>
                        ) : (
                          <span className="text-xs text-slate-600 block mt-1 tabular-nums">
                            {chk.sign} · Bobot: {chk.w}
                            {chk.confirm ? ' · Butir konfirmasi teknis/analitik' : ''}
                          </span>
                        )}
                      </span>
                    </label>
                  );
                })}
              </div>

              {/* Validation Result, Documentation Upload, Notes & Save */}
              <div className="lg:col-span-6 space-y-4">
                <div
                  role="status"
                  aria-live="polite"
                  className={`p-4 rounded-xl border-[1.5px] space-y-2 ${
                    evalResult.tier === 'high'
                      ? 'bg-emerald-50 border-[#1B4332] text-[#1B4332]'
                      : evalResult.tier === 'mid'
                        ? 'bg-[#FDF6E7] border-[#B58328] text-[#7A5512]'
                        : 'bg-[#FDECEC] border-[#9B2226] text-[#9B2226]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      {evalResult.treatmentUnlocked ? (
                        <Unlock className="w-5 h-5 shrink-0" aria-hidden="true" />
                      ) : evalResult.tier === 'mid' ? (
                        <AlertTriangle className="w-5 h-5 shrink-0" aria-hidden="true" />
                      ) : (
                        <Lock className="w-5 h-5 shrink-0" aria-hidden="true" />
                      )}
                      <div>
                        <div className="text-base font-extrabold">{evalResult.status}</div>
                        <div className="text-xs font-bold">{evalResult.item.name}</div>
                      </div>
                    </div>

                    <div className="text-right tabular-nums shrink-0">
                      <div className="text-[11px] font-bold">
                        {effectiveMode === 'expert' ? 'Indeks Bukti' : 'Skor Penilaian'}
                      </div>
                      <div className="text-xl font-extrabold">
                        {evalResult.score} / {evalResult.threshold}
                      </div>
                    </div>
                  </div>

                  {evalResult.redScore > 0 && (
                    <div className="text-xs font-bold tabular-nums">
                      Faktor pembeda/koeksis aktif (bobot red flag: {evalResult.redScore})
                    </div>
                  )}

                  <p className="text-xs sm:text-sm font-medium">{evalResult.message}</p>

                  {effectiveMode === 'expert' && (
                    <p className="text-xs opacity-90">
                      Status ini adalah heuristik untuk menata observasi, bukan probabilitas diagnosis dan tidak menggantikan analisis jaringan/tanah atau evaluasi agronom.
                    </p>
                  )}
                </div>

                {/* Action & Treatment Lock Summary */}
                <div
                  className={`p-4 rounded-xl border-[1.5px] space-y-2.5 text-xs sm:text-sm ${
                    evalResult.treatmentUnlocked
                      ? 'bg-white border-[#2D6A4F] text-[#0F172A]'
                      : 'bg-[#F8FAFC] border-[#CBD5E1] text-slate-800'
                  }`}
                >
                  <div>
                    <strong className="text-[#0F172A]">Tindakan aman:</strong>{' '}
                    {evalResult.item.safeAction}
                  </div>
                  <div
                    className={`p-3 rounded-lg border text-xs font-bold ${
                      evalResult.treatmentUnlocked
                        ? 'bg-emerald-50 border-[#2D6A4F] text-[#1B4332]'
                        : 'bg-[#FDECEC] border-[#9B2226]/50 text-[#9B2226]'
                    }`}
                  >
                    Status keputusan koreksi:{' '}
                    {evalResult.treatmentUnlocked
                      ? 'Bukti lapang + konfirmasi tersedia, tetapi dosis tetap mengikuti SOP/lab/agronom.'
                      : 'Ditahan. Foto/checklist tidak membuka dosis atau aplikasi hara mikro secara otomatis.'}
                  </div>
                </div>

                {effectiveMode === 'expert' && (
                  <div className="p-4 rounded-xl bg-sky-50 border border-sky-200 space-y-2 text-xs text-slate-800 leading-relaxed">
                    <div>
                      <strong>Mode Pakar ({evalResult.item.mobility}):</strong>{' '}
                      {evalResult.item.expert}
                    </div>
                    <div>
                      <strong>Sering tertukar:</strong> {evalResult.item.differential}
                    </div>
                    <div>
                      <strong>Spesifisitas visual:</strong> {evalResult.item.specificity} ·{' '}
                      <strong>Keyakinan visual:</strong> {evalResult.item.visualConfidence}
                    </div>
                    <div>
                      <strong>Dua tingkat konfirmasi:</strong> Skrining —{' '}
                      {evalResult.item.screeningConfirmationRequired
                        ? 'perlu konfirmasi sebelum status skrining kuat'
                        : 'dugaan skrining dapat dibangun tanpa analisis bila pola klasik dan pembeda diperiksa'}
                      ; Tindakan —{' '}
                      {evalResult.item.treatmentConfirmationRequired
                        ? 'konfirmasi teknis/analitik wajib sebelum tindakan koreksi'
                        : 'ikuti SOP dan evaluasi agronom'}
                      .
                    </div>
                    <div>
                      <strong>Basis bukti:</strong> {evalResult.item.evidence}
                    </div>
                  </div>
                )}

                {/* Upload Dokumentasi + GPS + Notes + Save */}
                <div className="p-4 rounded-xl bg-[#F8FAFC] border border-slate-200 space-y-3">
                  <div className="text-xs font-extrabold text-[#0F172A]">
                    Dokumentasi Lapangan &amp; Catatan
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <input
                      ref={fileInputRef}
                      id={`hara-doc-upload-${activeNutrientId}`}
                      type="file"
                      accept="image/*"
                      onChange={(e) => {
                        const file = e.target.files?.[0] ?? null;
                        onSelectPhotoFile(file);
                        e.target.value = '';
                      }}
                      className="sr-only"
                    />
                    <label
                      htmlFor={`hara-doc-upload-${activeNutrientId}`}
                      className="min-h-[44px] px-3.5 py-2 rounded-xl border-[1.5px] border-[#CBD5E1] bg-white hover:bg-slate-50 text-xs font-bold text-[#0F172A] flex items-center gap-2 cursor-pointer"
                    >
                      <ImagePlus className="w-4 h-4 text-[#1B4332] shrink-0" aria-hidden="true" />
                      <span>
                        {uploadedPhotoUrl ? 'Ganti Foto Dokumentasi' : 'Upload Foto Dokumentasi'}
                      </span>
                    </label>

                    <button
                      type="button"
                      onClick={onAttachPhotoGps}
                      className={`min-h-[44px] px-3.5 py-2 rounded-xl border-[1.5px] text-xs font-bold flex items-center gap-2 max-w-full whitespace-normal text-left ${
                        hasGpsPhoto
                          ? 'bg-[#1B4332] border-[#1B4332] text-white'
                          : 'bg-white border-[#CBD5E1] text-[#0F172A] hover:bg-slate-50'
                      }`}
                    >
                      <Camera className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>
                        {hasGpsPhoto
                          ? `GPS Terlampir (${photoCoords})`
                          : 'Lampirkan Koordinat GPS Blok'}
                      </span>
                    </button>

                    {effectiveMode === 'expert' && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onCrossCheckOpt();
                        }}
                        className="min-h-[44px] px-3.5 py-2 rounded-xl border-[1.5px] border-[#CBD5E1] bg-white hover:bg-slate-50 text-xs font-bold text-[#0F172A] flex items-center gap-1.5 max-w-full whitespace-normal text-left"
                      >
                        <span>Cek Silang ke Hama &amp; Penyakit</span>
                        <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      </button>
                    )}
                  </div>

                  {photoError && (
                    <div
                      role="alert"
                      className="p-2.5 rounded-xl bg-[#FDECEC] border border-[#9B2226] text-xs font-semibold text-[#9B2226]"
                    >
                      {photoError}
                    </div>
                  )}

                  {uploadedPhotoUrl && (
                    <div className="p-2.5 rounded-xl bg-white border border-slate-200 flex items-center gap-3">
                      <img
                        src={uploadedPhotoUrl}
                        alt={`Dokumentasi lapangan ${evalResult.item.name}`}
                        className="w-16 h-16 rounded-lg object-cover shrink-0 border border-slate-200"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold text-[#0F172A] truncate">
                          {uploadedPhotoName || 'Foto dokumentasi terlampir'}
                        </div>
                        <div className="text-[11px] text-slate-600">
                          Terlampir untuk laporan blok ini
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onSelectPhotoFile(null)}
                        aria-label="Hapus foto dokumentasi"
                        className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#9B2226] hover:bg-[#FDECEC] shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="hara-modal-log-notes"
                      className="block text-xs font-bold text-slate-700 mb-1"
                    >
                      Catatan lapangan blok (opsional)
                    </label>
                    <input
                      id="hara-modal-log-notes"
                      type="text"
                      maxLength={1000}
                      value={notes}
                      onChange={(e) => onChangeNotes(e.target.value)}
                      placeholder="Mis. 6 pokok di baris 4 dekat parit drainase"
                      className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#CBD5E1] bg-white text-sm"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={onSaveToFieldLog}
                    disabled={checkedIndices.length === 0}
                    className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-[#1B4332] hover:bg-[#2D6A4F] disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-bold flex items-center justify-center gap-2"
                  >
                    <CalendarClock className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Simpan Arah Tindak Lanjut ke Field Log Blok</span>
                  </button>

                  {savedMsg && (
                    <div className="p-3 rounded-xl bg-emerald-50 border border-[#2D6A4F] text-xs font-bold text-[#1B4332] flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{savedMsg}</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </section>

          {/* SECTION 2: Penanganan Setelah Dugaan Hara Tervalidasi */}
          <section
            ref={treatmentSectionRef}
            aria-labelledby="hara-modal-handling-heading"
            data-testid="hara-synchronized-treatment"
            className="bg-white rounded-2xl border-[1.5px] border-[#CBD5E1] p-4 sm:p-5 space-y-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 pb-3 border-b border-slate-200">
              <div className="space-y-1">
                <h3
                  id="hara-modal-handling-heading"
                  className="text-base sm:text-lg font-extrabold text-[#0F172A]"
                >
                  2. Penanganan Setelah Dugaan Hara Tervalidasi
                </h3>
                {effectiveMode === 'expert' && (
                  <p className="text-xs sm:text-sm text-slate-600">
                    Koreksi harus spesifik lokasi. Pertimbangkan umur tanaman, target dan realisasi produksi, jenis tanah, pH, drainase, curah hujan, riwayat pemupukan, antagonisme antarhara, dan hasil analisis daun/tanah. Foto saja tidak membuka dosis.
                  </p>
                )}
              </div>
              <div
                className={`text-xs font-bold px-3 py-1.5 rounded-lg self-start shrink-0 ${
                  evalResult.treatmentUnlocked
                    ? 'text-[#1B4332] bg-emerald-50 border border-[#2D6A4F]/40'
                    : 'text-[#7A5512] bg-[#FDF6E7] border border-[#B58328]/40'
                }`}
              >
                {evalResult.treatmentUnlocked
                  ? `Tervalidasi: ${evalResult.item.name}`
                  : `Menunggu Validasi: ${evalResult.item.name}`}
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-[#FDECEC] text-xs sm:text-sm text-[#9B2226] flex items-start gap-2.5">
              <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <strong>Catatan dosis:</strong> Aplikasi ini tidak menetapkan dosis koreksi universal untuk defisiensi visual. Interpretasi hasil analisis dan dosis harus mengikuti metode laboratorium, umur tanaman, kondisi blok, SOP estate/perusahaan, rekomendasi agronom, dan label pupuk yang berlaku. Untuk hara mikro, pendekatan konservatif wajib karena risiko salah diagnosis dan toksisitas.
              </div>
            </div>

            <article
              key={activeNutrientId}
              aria-live="polite"
              data-testid={`hara-treatment-card-${activeNutrientId}`}
              className="p-4 sm:p-5 rounded-xl bg-[#F8FAFC] border border-slate-200 space-y-3 text-xs sm:text-sm text-slate-700 leading-relaxed"
            >
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-extrabold text-[#1B4332]">
                      {activeNutrientId}
                    </span>
                    <span aria-hidden="true" className="text-slate-400">
                      ·
                    </span>
                    <span className="text-xs font-semibold text-slate-600">
                      {evalResult.item.position}
                    </span>
                  </div>
                  <h4 className="text-base sm:text-lg font-extrabold text-[#0F172A] mt-0.5">
                    {evalResult.item.name}
                  </h4>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                <p>
                  <strong className="text-[#0F172A]">Gejala kunci:</strong>{' '}
                  <FormattedRichText text={evalResult.item.short} />
                </p>
                <p>
                  <strong className="text-[#0F172A]">Pembeda wajib:</strong>{' '}
                  <FormattedRichText text={evalResult.item.differential} />
                </p>
                <p>
                  <strong className="text-[#0F172A]">Tindakan aman:</strong>{' '}
                  <FormattedRichText text={evalResult.item.safeAction} />
                </p>
                <p>
                  <strong className="text-[#0F172A]">Bahan koreksi umum:</strong>{' '}
                  <FormattedRichText text={evalResult.item.materials} />
                </p>
                <p className="text-[#9B2226]">
                  <strong>Dosis:</strong> Tidak dihitung dari foto atau skor checklist. Gunakan hasil analisis sesuai SOP estate/lab &amp; rekomendasi agronom.
                </p>
                <p>
                  <strong className="text-[#0F172A]">Monitoring ulang:</strong>{' '}
                  <FormattedRichText text={evalResult.item.monitor} />
                </p>
              </div>
            </article>

            {/* Expert-only Nutrient Interactions & Leaf Sampling #17 Protocol */}
            {effectiveMode === 'expert' && (
              <div className="pt-2 space-y-4">
                <div className="p-4 rounded-xl bg-sky-50 text-xs sm:text-sm text-slate-800 leading-relaxed">
                  <strong>Interaksi hara — jangan membaca satu unsur secara terpisah:</strong> Percobaan pemupukan di Sumatra menunjukkan bahwa aplikasi N, P, dan K dapat mengubah konsentrasi Cu dan Zn daun. Karena itu Cu/Zn rendah harus dibaca bersama riwayat N-P-K, umur tanaman, jenis tanah, akar, drainase, dan profil hara keseluruhan. Temuan Tohiruddin et al. (2010) adalah bukti interaksi fisiologis, bukan aturan bahwa setiap aplikasi N/P/K pasti menyebabkan defisiensi mikro.
                </div>

                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-[#0F172A]">
                    <FlaskConical className="w-5 h-5 text-[#1B4332] shrink-0" aria-hidden="true" />
                    <h4 className="text-sm sm:text-base font-extrabold">
                      Protokol Leaf Sampling untuk Konfirmasi (Frond #17)
                    </h4>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-600">
                    Analisis laboratorium hanya sebaik kualitas sampelnya. Gunakan SOP estate/laboratorium yang dipilih dan dokumentasikan metode secara konsisten.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {LEAF_SAMPLING_STEPS.map((st) => (
                      <div
                        key={st.step}
                        className="p-3.5 rounded-xl bg-[#F8FAFC] border border-slate-200 space-y-1"
                      >
                        <div className="text-xs font-extrabold text-[#1B4332] tabular-nums">
                          Langkah 0{st.step}
                        </div>
                        <div className="text-sm font-bold text-[#0F172A]">{st.title}</div>
                        <p className="text-xs text-slate-700 leading-relaxed">{st.body}</p>
                      </div>
                    ))}
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#FDF6E7] text-xs sm:text-sm text-[#7A5512]">
                    <strong>Interpretasi hasil:</strong> Jangan menetapkan satu “critical level” universal untuk seluruh lokasi. Norma daun/tanah dapat berbeda antarlokasi. Pilih sumber interpretasi yang jelas, misalnya SOP perusahaan/laboratorium, PPKS, atau norma penelitian yang secara eksplisit Anda adopsi dan dokumentasikan.
                  </div>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
