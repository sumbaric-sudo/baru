import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Calculator,
  CalendarClock,
  Camera,
  CheckCircle2,
  ChevronDown,
  Compass,
  ImagePlus,
  Lock,
  MapPin,
  RefreshCw,
  ShieldAlert,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import type { HamaVisualCard, OptConditionId } from '../../data/dokterSawitKnowledge';
import type {
  BlockProfile,
  CashbookEntry,
  DiagnosticReport,
  HotspotStatus,
} from '../../types/agronomy';
import {
  addDaysToIsoDate,
  evaluateOptScreening,
  getOptTreatmentCard,
  type ScreeningMode,
} from '../../utils/diagnosticEngine';
import { getLocalIsoDate } from '../../utils/formHelpers';
import { CHRONIC_OPT_CODES } from '../../utils/hotspotMapEngine';
import {
  checkChemicalRotationConflict,
  getPesticideCalcOptions,
} from '../../utils/pesticideCalculator';
import { DiagnosticImage, FormattedRichText } from './FormattedRichText';
import { TankMixCalculatorPanel } from './TankMixCalculatorPanel';

export interface HamaChemicalFieldLogMeta {
  chemicalBrand?: string;
  moaCode?: string;
  tankSummary?: string;
  followUpDays: 7 | 10 | 14;
  hotspotRow?: number;
  hotspotPalm?: number;
  hotspotLat?: number;
  hotspotLng?: number;
  hotspotStatus?: HotspotStatus;
}

interface HamaDiagnosisModalProps {
  isOpen: boolean;
  card: HamaVisualCard | null;
  optId: OptConditionId | null;
  block: BlockProfile;
  mode: ScreeningMode;
  canAccessExpertMode?: boolean;
  diagnostics?: DiagnosticReport[];
  checkedIndices: number[];
  hasGpsPhoto: boolean;
  photoCoords: string;
  uploadedPhotoUrl: string | null;
  uploadedPhotoName: string;
  photoError?: string;
  notes: string;
  savedMsg: string;
  onChangeMode: (mode: ScreeningMode) => void;
  onToggleCheck: (origIndex: number) => void;
  onAttachPhotoGps: () => void;
  onSelectPhotoFile: (file: File | null) => void;
  onChangeNotes: (value: string) => void;
  onSaveToFieldLog: (meta?: HamaChemicalFieldLogMeta) => void;
  onAddCashEntry?: (entry: Omit<CashbookEntry, 'id'>) => void;
  onClose: () => void;
}

export const HamaDiagnosisModal: React.FC<HamaDiagnosisModalProps> = ({
  isOpen,
  card,
  optId,
  block,
  mode,
  canAccessExpertMode = true,
  diagnostics = [],
  checkedIndices,
  hasGpsPhoto,
  photoCoords,
  uploadedPhotoUrl,
  uploadedPhotoName,
  photoError = '',
  notes,
  savedMsg,
  onChangeMode,
  onToggleCheck,
  onAttachPhotoGps,
  onSelectPhotoFile,
  onChangeNotes,
  onSaveToFieldLog,
  onAddCashEntry,
  onClose,
}) => {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const diagnosisSectionRef = useRef<HTMLElement | null>(null);
  const treatmentSectionRef = useRef<HTMLElement | null>(null);
  const calculatorRef = useRef<HTMLDetailsElement | null>(null);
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
  }, [isOpen, optId]);

  const activeOptId: OptConditionId = optId ?? 'pestalotiopsis';

  const calcOptions = useMemo(() => getPesticideCalcOptions(activeOptId), [activeOptId]);
  const [calcOptionId, setCalcOptionId] = useState<string>(() => calcOptions[0]?.id ?? '');
  const [calcDrawerOpen, setCalcDrawerOpen] = useState(false);
  const [loggedChemOptionId, setLoggedChemOptionId] = useState<string>('');
  const [tankSummaryDraft, setTankSummaryDraft] = useState<string>('');
  const [hotspotRowInput, setHotspotRowInput] = useState<string>('');
  const [hotspotPalmInput, setHotspotPalmInput] = useState<string>('');
  const [hotspotLat, setHotspotLat] = useState<number | null>(null);
  const [hotspotLng, setHotspotLng] = useState<number | null>(null);
  const [hotspotStatus, setHotspotStatus] = useState<HotspotStatus>('active');
  const [gpsLocking, setGpsLocking] = useState(false);
  const [gpsLockNotice, setGpsLockNotice] = useState('');
  const [followUpDays, setFollowUpDays] = useState<7 | 10 | 14>(() =>
    activeOptId === 'ulat_api' ||
    activeOptId === 'ulat_kantong' ||
    activeOptId === 'tikus' ||
    activeOptId === 'tirathaba' ||
    activeOptId === 'rhabdocelus'
      ? 7
      : 14
  );

  useEffect(() => {
    setCalcOptionId(calcOptions[0]?.id ?? '');
    setCalcDrawerOpen(false);
    setLoggedChemOptionId('');
    setTankSummaryDraft('');
    setHotspotRowInput('');
    setHotspotPalmInput('');
    setHotspotLat(null);
    setHotspotLng(null);
    setHotspotStatus('active');
    setGpsLocking(false);
    setGpsLockNotice('');
    setFollowUpDays(
      activeOptId === 'ulat_api' ||
        activeOptId === 'ulat_kantong' ||
        activeOptId === 'tikus' ||
        activeOptId === 'tirathaba' ||
        activeOptId === 'rhabdocelus'
        ? 7
        : 14
    );
  }, [activeOptId, block.id, calcOptions]);

  const effectiveMode: ScreeningMode = canAccessExpertMode ? mode : 'simple';

  const evalResult = useMemo(
    () => evaluateOptScreening(activeOptId, checkedIndices, effectiveMode),
    [activeOptId, checkedIndices, effectiveMode]
  );

  const activeTreatment = useMemo(
    () => getOptTreatmentCard(activeOptId),
    [activeOptId]
  );

  const loggedChemOption = useMemo(
    () => calcOptions.find((o) => o.id === loggedChemOptionId) ?? null,
    [calcOptions, loggedChemOptionId]
  );

  const fieldLogRotationCheck = useMemo(
    () =>
      checkChemicalRotationConflict({
        diagnostics,
        blockId: block.id,
        optId: activeOptId,
        selectedOption: loggedChemOption,
      }),
    [diagnostics, block.id, activeOptId, loggedChemOption]
  );

  if (!isOpen || !card || !optId) return null;

  const isChronicOpt = CHRONIC_OPT_CODES.has(activeOptId);
  const hasRowInput = hotspotRowInput.trim() !== '';
  const hasPalmInput = hotspotPalmInput.trim() !== '';
  const parsedRow = Number(hotspotRowInput);
  const parsedPalm = Number(hotspotPalmInput);
  const validHotspotRow =
    hasRowInput && Number.isInteger(parsedRow) && parsedRow >= 1 && parsedRow <= 500
      ? parsedRow
      : undefined;
  const validHotspotPalm =
    hasPalmInput && Number.isInteger(parsedPalm) && parsedPalm >= 1 && parsedPalm <= 500
      ? parsedPalm
      : undefined;
  const hotspotValidationError =
    (hasRowInput && validHotspotRow === undefined) || (hasPalmInput && validHotspotPalm === undefined)
      ? 'Nomor Baris dan Nomor Pokok hotspot wajib bilangan bulat antara 1 sampai 500.'
      : hasRowInput !== hasPalmInput
        ? 'Lengkapi kedua kolom Nomor Baris dan Nomor Pokok jika menandai titik hotspot.'
        : '';

  const handleLockSatelliteGps = () => {
    const useBlockFallback = (reason: string) => {
      if (block.center_lat !== null && block.center_lng !== null) {
        setHotspotLat(Number(block.center_lat.toFixed(6)));
        setHotspotLng(Number(block.center_lng.toFixed(6)));
        setGpsLockNotice(`${reason} Menggunakan titik pusat blok sebagai acuan awal.`);
      } else {
        setGpsLockNotice(reason);
      }
    };

    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      useBlockFallback('Sensor GPS browser tidak tersedia.');
      return;
    }

    setGpsLocking(true);
    setGpsLockNotice('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setHotspotLat(Number(pos.coords.latitude.toFixed(6)));
        setHotspotLng(Number(pos.coords.longitude.toFixed(6)));
        setGpsLocking(false);
        setGpsLockNotice('Koordinat GPS satelit HP berhasil dikunci.');
      },
      () => {
        setGpsLocking(false);
        useBlockFallback('Izin GPS tidak aktif.');
      },
      { enableHighAccuracy: true, timeout: 6000, maximumAge: 60000 }
    );
  };

  const todayIso = getLocalIsoDate();
  const previewRecheckDate = addDaysToIsoDate(todayIso, followUpDays);

  const handleChooseBrandForCalculator = (category: 'contact' | 'systemic', idx: number) => {
    const prefix = `${activeOptId}-${category}-${idx}`;
    const matched = calcOptions.find((o) => o.id === prefix || o.id.startsWith(`${prefix}-`));
    if (matched) {
      setCalcOptionId(matched.id);
      if (evalResult.chemicalUnlocked) {
        setLoggedChemOptionId(matched.id);
      }
      setCalcDrawerOpen(true);
      window.setTimeout(() => {
        calculatorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 40);
    }
  };

  const scrollToSection = (target: 'diagnosis' | 'treatment' | 'calculator') => {
    if (target === 'calculator') {
      setCalcDrawerOpen(true);
      window.setTimeout(() => {
        calculatorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 40);
      return;
    }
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
      aria-labelledby="hama-modal-title"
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

        {/* Sticky Modal Header (Compact for Mobile Viewport Ergonomics) */}
        <div className="px-4 sm:px-6 py-2.5 sm:py-3 border-b border-slate-200 bg-white flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="text-[11px] sm:text-xs font-bold text-[#9B2226] truncate">
              {card.badge} · {block.block_name}
            </div>
            <h2
              id="hama-modal-title"
              className="text-base sm:text-lg font-extrabold text-[#0F172A] leading-snug line-clamp-2"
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

        {/* Scrollable Modal Body */}
        <div
          ref={scrollContainerRef}
          className="p-3.5 sm:p-5 overflow-y-auto space-y-3.5 sm:space-y-4 bg-[#F8FAFC]"
        >
          {/* Mode Switch & Quick Section Jump Bar */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 bg-white rounded-2xl border border-slate-200 p-2.5 sm:p-3">
            {canAccessExpertMode ? (
              <div
                role="group"
                aria-label="Mode diagnosis hama dan penyakit"
                className="inline-flex max-w-full overflow-x-auto bg-[#F8FAFC] border border-[#CBD5E1] rounded-xl p-1 self-start"
              >
                <button
                  type="button"
                  onClick={() => onChangeMode('simple')}
                  aria-pressed={effectiveMode === 'simple'}
                  className={`min-h-[38px] px-3 py-1.5 text-xs sm:text-sm font-bold rounded-lg whitespace-nowrap shrink-0 transition-colors ${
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
                  className={`min-h-[38px] px-3 py-1.5 text-xs sm:text-sm font-bold rounded-lg whitespace-nowrap shrink-0 transition-colors ${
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
            <div className="flex items-center gap-1.5 overflow-x-auto">
              <button
                type="button"
                onClick={() => scrollToSection('diagnosis')}
                className="min-h-[38px] px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-[#0F172A] whitespace-nowrap shrink-0"
              >
                1. Diagnosis
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('treatment')}
                className="min-h-[38px] px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-[#1B4332] whitespace-nowrap shrink-0"
              >
                2. PHT &amp; Obat
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('calculator')}
                className="min-h-[38px] px-2.5 py-1 rounded-lg border border-[#2D6A4F]/40 bg-emerald-50/70 hover:bg-emerald-100/70 text-xs font-bold text-[#1B4332] whitespace-nowrap shrink-0"
              >
                3. Kalkulator Tangki
              </button>
            </div>
          </div>
          {/* Compact Card Visual Context */}
          <section className="bg-white rounded-2xl border border-slate-200 p-3.5 flex items-start gap-3.5">
            <DiagnosticImage
              src={card.img}
              alt={`Visual ${card.title}`}
              className="w-20 h-20 sm:w-24 sm:h-24 object-cover rounded-xl bg-slate-100 shrink-0"
            />
            <div className="min-w-0 flex-1 space-y-1 text-xs text-slate-700 leading-relaxed">
              <p>
                <strong className="text-[#0F172A]">Gejala terlihat:</strong> {card.gejala}
              </p>
              <p>
                <strong className="text-[#0F172A]">Cek pembeda:</strong> {card.cek}
              </p>
              {effectiveMode === 'expert' && card.imgNote && (
                <p className="text-slate-600 text-[11px]">
                  <strong className="text-[#0F172A]">Status gambar:</strong> {card.imgNote}
                </p>
              )}
            </div>
          </section>

          {/* SECTION 1: Diagnosis Bertahap Sebelum Tindakan (Gembok Kimiawi PHT) */}
          <section
            ref={diagnosisSectionRef}
            aria-labelledby="hama-modal-diagnosis-heading"
            className="bg-white rounded-2xl border-[1.5px] border-[#CBD5E1] p-4 sm:p-5 space-y-5"
          >
            <div className="border-b border-slate-200 pb-3">
              <h3
                id="hama-modal-diagnosis-heading"
                className="text-base sm:text-lg font-extrabold text-[#0F172A]"
              >
                1. Diagnosis Bertahap Sebelum Tindakan (Gembok Kimiawi PHT)
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
                Jawab checklist lapangan untuk <strong>{evalResult.item.name}</strong>. Panel kimiawi hanya terbuka bila bukti minimum cukup kuat dan tanda wajib terpenuhi.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              {/* Checklist */}
              <div className="lg:col-span-6 space-y-2">
                {evalResult.item.checks.map((chk, origIndex) => {
                  if (effectiveMode !== 'expert' && chk.expert) return null;
                  const isChecked = checkedIndices.includes(origIndex);
                  const isRequiredSign = evalResult.item.requiredAny.includes(origIndex);
                  return (
                    <label
                      key={`${activeOptId}-${origIndex}`}
                      className={`flex items-start gap-2.5 min-h-[44px] p-2.5 sm:p-3 rounded-xl border-[1.5px] cursor-pointer transition-colors ${
                        isChecked
                          ? 'bg-emerald-50/70 border-[#2D6A4F]'
                          : 'bg-[#F8FAFC] border-[#CBD5E1] hover:bg-slate-100/70'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => onToggleCheck(origIndex)}
                        className="w-5 h-5 mt-0.5 shrink-0 accent-[#1B4332]"
                      />
                      <span className="text-xs sm:text-sm text-[#0F172A] leading-snug">
                        <span className="font-semibold block">{chk.q}</span>
                        <span className="text-[11px] text-slate-600 block mt-0.5 tabular-nums">
                          {chk.sign} · Bobot: {chk.w}
                          {isRequiredSign ? ' · Tanda kunci wajib' : ''}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>

              {/* Validation Result, Chemical Gate, Collapsible Docs/Hotspot/Rotation & Save */}
              <div className="lg:col-span-6 space-y-3">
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
                      {evalResult.chemicalUnlocked ? (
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
                      <div className="text-[11px] font-bold">Skor / Ambang</div>
                      <div className="text-xl font-extrabold">
                        {evalResult.score} / {evalResult.threshold}
                      </div>
                    </div>
                  </div>

                  <p className="text-xs sm:text-sm font-medium">{evalResult.message}</p>
                </div>

                <div
                  className={`p-4 rounded-xl border-[1.5px] space-y-3 text-xs sm:text-sm ${
                    evalResult.chemicalUnlocked
                      ? 'bg-white border-[#2D6A4F] text-[#0F172A]'
                      : 'bg-[#F8FAFC] border-[#CBD5E1] text-slate-800'
                  }`}
                >
                  <div>
                    <strong className="text-[#0F172A]">Tindakan utama:</strong>{' '}
                    {evalResult.item.mainAction}
                  </div>
                  <div
                    className={`p-3 rounded-lg border text-xs font-bold ${
                      evalResult.chemicalUnlocked
                        ? 'bg-emerald-50 border-[#2D6A4F] text-[#1B4332]'
                        : 'bg-[#FDECEC] border-[#9B2226]/50 text-[#9B2226]'
                    }`}
                  >
                    <strong>Status kimiawi:</strong>{' '}
                    {evalResult.chemicalUnlocked
                      ? 'Panel kimiawi boleh dibaca sebagai opsi terakhir. Tetap wajib mengikuti label resmi produk yang berlaku.'
                      : 'Panel kimiawi masih terkunci. Gunakan monitoring, sanitasi, dan validasi ulang terlebih dahulu.'}
                  </div>
                </div>

                {effectiveMode === 'expert' && (
                  <div className="p-4 rounded-xl bg-sky-50 border border-sky-200 text-xs text-slate-800 leading-relaxed">
                    <strong>Catatan pakar:</strong> {evalResult.item.expertNote}
                  </div>
                )}

                {/* Collapsible Drawers for Docs/Hotspot & Chemical Log + Primary Save Button */}
                <div className="space-y-2.5">
                  <details className="group rounded-xl bg-[#F8FAFC] border border-slate-200 overflow-hidden">
                    <summary className="min-h-[44px] px-3.5 py-2.5 flex items-center justify-between gap-2 cursor-pointer list-none select-none hover:bg-slate-100/70">
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold text-[#0F172A]">
                          Dokumentasi Foto, GPS &amp; Titik Hotspot Offline
                        </div>
                        <div className="text-[11px] text-slate-600 truncate">
                          {uploadedPhotoUrl ? 'Foto siap' : 'Opsional: upload foto'},{' '}
                          {hasGpsPhoto || hotspotLat !== null ? 'GPS terlampir' : 'GPS blok'},{' '}
                          {validHotspotRow && validHotspotPalm
                            ? `Baris ${validHotspotRow} · Pokok ${validHotspotPalm}`
                            : 'nomor Baris & Pokok'}
                        </div>
                      </div>
                      <ChevronDown
                        className="w-4 h-4 text-slate-500 shrink-0 transition-transform group-open:rotate-180"
                        aria-hidden="true"
                      />
                    </summary>

                    <div className="px-3.5 pb-3.5 pt-2 border-t border-slate-200 space-y-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          ref={fileInputRef}
                          id={`opt-doc-upload-${activeOptId}`}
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
                          htmlFor={`opt-doc-upload-${activeOptId}`}
                          className="min-h-[42px] px-3 py-1.5 rounded-xl border-[1.5px] border-[#CBD5E1] bg-white hover:bg-slate-50 text-xs font-bold text-[#0F172A] flex items-center gap-2 cursor-pointer"
                        >
                          <ImagePlus className="w-4 h-4 text-[#1B4332] shrink-0" aria-hidden="true" />
                          <span>
                            {uploadedPhotoUrl ? 'Ganti Foto Dokumentasi' : 'Upload Foto Dokumentasi'}
                          </span>
                        </label>

                        <button
                          type="button"
                          onClick={onAttachPhotoGps}
                          className={`min-h-[42px] px-3 py-1.5 rounded-xl border-[1.5px] text-xs font-bold flex items-center gap-2 max-w-full whitespace-normal text-left ${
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
                            className="w-14 h-14 rounded-lg object-cover shrink-0 border border-slate-200"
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
                          htmlFor="opt-modal-log-notes"
                          className="block text-xs font-bold text-slate-700 mb-1"
                        >
                          Catatan pengamatan OPT blok (opsional)
                        </label>
                        <input
                          id="opt-modal-log-notes"
                          type="text"
                          maxLength={1000}
                          value={notes}
                          onChange={(e) => onChangeNotes(e.target.value)}
                          placeholder="Mis. 3 pokok di klaster baris 7 terindikasi"
                          className="w-full min-h-[42px] px-3 py-1.5 rounded-xl border border-[#CBD5E1] bg-white text-sm"
                        />
                      </div>

                      {/* Offline Hotspot Row/Palm & Satellite GPS Tagging */}
                      <div className="p-3 rounded-xl bg-white border border-slate-200 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-extrabold text-[#0F172A] inline-flex items-center gap-1.5">
                            <MapPin className="w-3.5 h-3.5 text-[#1B4332]" aria-hidden="true" />
                            <span>
                              Penandaan Titik Pokok Terserang (Hotspot Offline)
                            </span>
                          </span>
                          {isChronicOpt && (
                            <span className="px-2 py-0.5 rounded bg-[#FDF6E7] border border-[#B58328]/45 text-[10px] font-bold text-[#7A5512]">
                              Prioritas OPT Kronis Menular
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-600 leading-relaxed">
                          Isi nomor <strong>Baris</strong> &amp; <strong>Pokok</strong> agar titik serangan
                          tergambar di peta kebun offline meskipun di bawah kanopi tanpa sinyal internet.
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <div>
                            <label
                              htmlFor="opt-hotspot-row"
                              className="block text-[11px] font-bold text-slate-700 mb-1"
                            >
                              Nomor Baris
                            </label>
                            <input
                              id="opt-hotspot-row"
                              type="number"
                              min={1}
                              max={500}
                              value={hotspotRowInput}
                              onChange={(e) => setHotspotRowInput(e.target.value)}
                              placeholder="Mis. 4"
                              className="w-full min-h-[40px] px-2.5 py-1.5 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] text-xs font-bold tabular-nums"
                            />
                          </div>
                          <div>
                            <label
                              htmlFor="opt-hotspot-palm"
                              className="block text-[11px] font-bold text-slate-700 mb-1"
                            >
                              Nomor Pokok
                            </label>
                            <input
                              id="opt-hotspot-palm"
                              type="number"
                              min={1}
                              max={500}
                              value={hotspotPalmInput}
                              onChange={(e) => setHotspotPalmInput(e.target.value)}
                              placeholder="Mis. 8"
                              className="w-full min-h-[40px] px-2.5 py-1.5 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] text-xs font-bold tabular-nums"
                            />
                          </div>
                          <div>
                            <label
                              htmlFor="opt-hotspot-status"
                              className="block text-[11px] font-bold text-slate-700 mb-1"
                            >
                              Status Titik
                            </label>
                            <select
                              id="opt-hotspot-status"
                              value={hotspotStatus}
                              onChange={(e) => setHotspotStatus(e.target.value as HotspotStatus)}
                              className="w-full min-h-[40px] px-2 py-1.5 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] text-xs font-bold text-[#0F172A]"
                            >
                              <option value="active">Aktif Menular</option>
                              <option value="treated">Dalam Penanganan</option>
                              <option value="controlled">Terkendali</option>
                            </select>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                          <button
                            type="button"
                            onClick={handleLockSatelliteGps}
                            disabled={gpsLocking}
                            className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-300 bg-[#F8FAFC] hover:bg-slate-100 text-xs font-bold text-[#0F172A] inline-flex items-center gap-1.5 disabled:opacity-60"
                          >
                            <Compass className="w-3.5 h-3.5 text-[#1B4332] shrink-0" aria-hidden="true" />
                            <span>
                              {gpsLocking
                                ? 'Mengunci GPS Satelit...'
                                : hotspotLat !== null && hotspotLng !== null
                                  ? `GPS Dikunci (${hotspotLat.toFixed(4)}, ${hotspotLng.toFixed(4)})`
                                  : 'Kunci GPS Satelit HP (Tanpa Kuota)'}
                            </span>
                          </button>
                          {gpsLockNotice && (
                            <span className="text-[11px] font-medium text-slate-600">
                              {gpsLockNotice}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </details>

                  {/* Collapsible Chemical Action Selection & 7-14 Day Follow-Up Schedule */}
                  <details
                    open={fieldLogRotationCheck.hasConflict || Boolean(loggedChemOptionId)}
                    className="group rounded-xl bg-[#F8FAFC] border border-slate-200 overflow-hidden"
                  >
                    <summary className="min-h-[44px] px-3.5 py-2.5 flex items-center justify-between gap-2 cursor-pointer list-none select-none hover:bg-slate-100/70">
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold text-[#0F172A]">
                          Tindakan Kimiawi, Cek Rotasi &amp; Jadwal Pantau ({followUpDays} Hari)
                        </div>
                        <div className="text-[11px] text-slate-600 truncate tabular-nums">
                          {loggedChemOption
                            ? `${loggedChemOption.brandName} (${loggedChemOption.moaCode})`
                            : 'Tanpa kimiawi (Hayati/Mekanis)'}{' '}
                          · Cek ulang: {previewRecheckDate}
                        </div>
                      </div>
                      <ChevronDown
                        className="w-4 h-4 text-slate-500 shrink-0 transition-transform group-open:rotate-180"
                        aria-hidden="true"
                      />
                    </summary>

                    <div className="px-3.5 pb-3.5 pt-2 border-t border-slate-200 space-y-3 bg-white">
                      <div>
                        <label
                          htmlFor="opt-modal-chem-select"
                          className="block text-xs font-bold text-[#0F172A] mb-1"
                        >
                          Produk kimiawi yang diaplikasikan (untuk cek rotasi IRAC/FRAC)
                        </label>
                        <select
                          id="opt-modal-chem-select"
                          value={loggedChemOptionId}
                          onChange={(e) => {
                            const nextId = e.target.value;
                            setLoggedChemOptionId(nextId);
                            if (nextId) {
                              setCalcOptionId(nextId);
                            }
                          }}
                          className="w-full min-h-[42px] px-3 py-1.5 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] text-xs font-semibold text-[#0F172A]"
                        >
                          <option value="">Tanpa kimiawi (Hayati / Mekanis / Pemantauan saja)</option>
                          {calcOptions.map((opt) => (
                            <option key={opt.id} value={opt.id}>
                              {opt.brandName} ({opt.moaCode})
                            </option>
                          ))}
                        </select>
                      </div>

                      {fieldLogRotationCheck.hasConflict && fieldLogRotationCheck.previousReport && (
                        <div
                          role="alert"
                          className="p-2.5 rounded-lg bg-[#FDECEC] border border-[#9B2226] text-xs text-[#9B2226] space-y-2"
                        >
                          <div className="flex items-start gap-2">
                            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                            <div>
                              <strong>Peringatan Rotasi ({fieldLogRotationCheck.overlappingCodes.join(', ')}):</strong>{' '}
                              Pada <strong>{fieldLogRotationCheck.previousReport.date}</strong> blok ini memakai{' '}
                              <strong>{fieldLogRotationCheck.previousReport.brand}</strong> (
                              {fieldLogRotationCheck.previousReport.moaCode}). Disarankan ganti golongan agar OPT tidak kebal obat.
                            </div>
                          </div>
                          {fieldLogRotationCheck.alternativeOptions.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {fieldLogRotationCheck.alternativeOptions.slice(0, 2).map((alt) => (
                                <button
                                  key={alt.id}
                                  type="button"
                                  onClick={() => {
                                    setLoggedChemOptionId(alt.id);
                                    setCalcOptionId(alt.id);
                                  }}
                                  className="min-h-[32px] px-2.5 py-1 rounded-md bg-white border border-[#9B2226]/40 hover:bg-emerald-50 text-[11px] font-bold text-[#0F172A] flex items-center gap-1"
                                >
                                  <RefreshCw className="w-3 h-3 text-[#1B4332]" aria-hidden="true" />
                                  <span>Ganti: {alt.brandName} ({alt.moaCode})</span>
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      )}

                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-bold text-[#0F172A]">
                            Jadwal pengingat cek ulang blok (7–14 hari)
                          </span>
                          <span className="font-bold text-[#1B4332] tabular-nums">
                            {previewRecheckDate}
                          </span>
                        </div>
                        <div className="grid grid-cols-3 gap-1.5">
                          {([7, 10, 14] as const).map((days) => (
                            <button
                              key={days}
                              type="button"
                              onClick={() => setFollowUpDays(days)}
                              aria-pressed={followUpDays === days}
                              className={`min-h-[36px] px-2 py-1 rounded-lg border text-xs font-bold tabular-nums transition-colors ${
                                followUpDays === days
                                  ? 'bg-[#1B4332] border-[#1B4332] text-white'
                                  : 'bg-[#F8FAFC] border-slate-300 text-slate-700 hover:bg-slate-100'
                              }`}
                            >
                              {days} Hari
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </details>

                  {hotspotValidationError && (
                    <div
                      role="alert"
                      className="p-2.5 rounded-xl bg-[#FDECEC] border border-[#9B2226] text-xs font-semibold text-[#9B2226]"
                    >
                      {hotspotValidationError}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() =>
                      onSaveToFieldLog({
                        chemicalBrand: loggedChemOption?.brandName,
                        moaCode: loggedChemOption?.moaCode,
                        tankSummary:
                          loggedChemOption && loggedChemOption.id === calcOptionId
                            ? tankSummaryDraft || undefined
                            : undefined,
                        followUpDays,
                        hotspotRow: validHotspotRow,
                        hotspotPalm: validHotspotPalm,
                        hotspotLat: hotspotLat ?? undefined,
                        hotspotLng: hotspotLng ?? undefined,
                        hotspotStatus:
                          validHotspotRow ||
                          validHotspotPalm ||
                          (hotspotLat !== null && hotspotLng !== null) ||
                          isChronicOpt
                            ? hotspotStatus
                            : undefined,
                      })
                    }
                    disabled={checkedIndices.length === 0 || Boolean(hotspotValidationError)}
                    className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-[#1B4332] hover:bg-[#2D6A4F] disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-bold flex items-center justify-center gap-2"
                  >
                    <CalendarClock className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Simpan Temuan OPT ke Field Log Blok</span>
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

          {/* SECTION 2: Penanganan Terpadu (PHT) Setelah Diagnosis Terbukti Benar */}
          <section
            ref={treatmentSectionRef}
            aria-labelledby="hama-modal-pht-heading"
            data-testid="opt-synchronized-treatment"
            className="bg-white rounded-2xl border-[1.5px] border-[#CBD5E1] p-4 sm:p-5 space-y-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 pb-3 border-b border-slate-200">
              <h3
                id="hama-modal-pht-heading"
                className="text-base sm:text-lg font-extrabold text-[#0F172A]"
              >
                2. Penanganan Terpadu (PHT) Setelah Diagnosis Terbukti Benar
              </h3>
              <div
                className={`text-xs font-bold px-3 py-1.5 rounded-lg self-start shrink-0 ${
                  evalResult.chemicalUnlocked
                    ? 'text-[#1B4332] bg-emerald-50 border border-[#2D6A4F]/40'
                    : 'text-[#7A5512] bg-[#FDF6E7] border border-[#B58328]/40'
                }`}
              >
                {evalResult.chemicalUnlocked
                  ? 'Terbukti Kuat · Opsi Kimiawi Terbuka'
                  : 'Gembok Kimiawi Terkunci · Prioritas Hayati & Mekanis'}
              </div>
            </div>

            {/* Collapsible Safety Disclaimer */}
            <details className="group rounded-xl bg-[#FDECEC] border border-[#9B2226]/25 text-xs text-[#9B2226] overflow-hidden">
              <summary className="min-h-[42px] px-3.5 py-2 flex items-center justify-between gap-2 cursor-pointer list-none select-none font-bold">
                <span className="inline-flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Catatan Keamanan, Label Resmi, APD &amp; Penyerbuk (Ketuk untuk baca)</span>
                </span>
                <ChevronDown
                  className="w-4 h-4 shrink-0 transition-transform group-open:rotate-180"
                  aria-hidden="true"
                />
              </summary>
              <div className="px-3.5 pb-3 pt-1 leading-relaxed border-t border-[#9B2226]/15">
                Rekomendasi merek dan dosis disusun sebagai opsi terakhir secara berurutan dari kelas <strong>Konservatif &rarr; Moderat &rarr; Tinggi</strong> berdasarkan literatur PPKS/MPOB dan label umum perkebunan sawit Indonesia. Sebelum aplikasi, wajib cek izin &amp; takaran pada label kemasan resmi, gunakan APD lengkap, patuhi interval panen (PHI), rotasikan kode IRAC/FRAC, serta lindungi serangga penyerbuk (<em>Elaeidobius kamerunicus</em>) dan musuh alami.
              </div>
            </details>

            <article
              key={activeTreatment.optId}
              aria-live="polite"
              data-testid={`opt-treatment-card-${activeTreatment.optId}`}
              className="p-3.5 sm:p-4 rounded-xl bg-[#F8FAFC] border border-slate-200 space-y-4 text-xs sm:text-sm text-slate-700 leading-relaxed"
            >
              <div className="pb-2 border-b border-slate-200">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span
                    className={`font-extrabold ${
                      activeTreatment.type === 'Hama' ? 'text-[#B58328]' : 'text-[#9B2226]'
                    }`}
                  >
                    {activeTreatment.type}
                  </span>
                  <span aria-hidden="true" className="text-slate-400">
                    ·
                  </span>
                  <span className="font-semibold text-slate-600">
                    {activeTreatment.chemicalStatus}
                  </span>
                </div>
                <h4 className="text-base font-extrabold text-[#0F172A] mt-0.5">
                  {activeTreatment.title}
                </h4>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-white border border-slate-200 space-y-1">
                  <strong className="text-[#0F172A] block">Kapan dianggap terbukti</strong>
                  <p><FormattedRichText text={activeTreatment.confirm} /></p>
                </div>
                <div className="p-3 rounded-xl bg-white border border-slate-200 space-y-1">
                  <strong className="text-[#0F172A] block">Langkah cepat</strong>
                  <p><FormattedRichText text={activeTreatment.quick} /></p>
                </div>
                <div className="p-3 rounded-xl bg-white border border-slate-200 space-y-1">
                  <strong className="text-[#1B4332] block">Hayati / biologis (Prioritas 1)</strong>
                  <p>
                    <FormattedRichText
                      text={
                        effectiveMode === 'simple'
                          ? activeTreatment.bio
                          : activeTreatment.bioDetail || activeTreatment.bio
                      }
                    />
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-white border border-slate-200 space-y-1">
                  <strong className="text-[#0F172A] block">Fisik &amp; mekanis (Prioritas 2)</strong>
                  <p><FormattedRichText text={activeTreatment.mech} /></p>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 space-y-3">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <strong className="text-xs sm:text-sm text-[#9B2226]">
                      Kimiawi (Opsi Terakhir — Konservatif &rarr; Moderat &rarr; Tinggi)
                    </strong>
                    {effectiveMode === 'expert' && (
                      <span className="text-[11px] font-bold text-slate-600">
                        Panduan Lengkap + Rotasi MoA
                      </span>
                    )}
                  </div>
                  {!evalResult.chemicalUnlocked && (
                    <div className="p-2.5 rounded-lg bg-[#FDF6E7] border border-[#B58328]/40 text-xs font-semibold text-[#7A5512]">
                      Catatan Gembok PHT: bukti pada checklist di atas belum memenuhi ambang kunci wajib (Skor {evalResult.score}/{evalResult.threshold}). Selesaikan verifikasi tanda kunci di atas sebelum memakai opsi kimiawi.
                    </div>
                  )}
                  {activeTreatment.chem && (
                    <p className="text-xs">
                      <FormattedRichText text={activeTreatment.chem} />
                    </p>
                  )}
                  <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-[11px] sm:text-xs text-slate-700 leading-relaxed">
                    <strong className="text-[#0F172A]">Acuan takaran praktis lapangan:</strong> 1 sdm &asymp; 15 ml (cair) atau &plusmn;10 g (tepung/butiran ringan; &plusmn;13 g untuk WP tembaga); 1 sdt &asymp; 5 ml (cair) atau &plusmn;3,5 g (tepung); 1 tutup botol kecil kemasan 100–250 ml umumnya &plusmn;10 ml (kemasan 500 ml–1 L &plusmn;15–20 ml). Selalu sesuaikan dengan tutup botol masing-masing produk sebelum mencampur ke tangki 16 L.
                  </div>
                </div>

                {/* Collapsible Chemical Brand Accordions (Kontak vs Sistemik) */}
                <div className="space-y-2.5">
                  <details className="group bg-white rounded-xl border border-slate-200 overflow-hidden">
                    <summary className="min-h-[46px] px-4 py-2.5 flex items-center justify-between gap-2 cursor-pointer list-none select-none hover:bg-slate-50">
                      <div className="min-w-0">
                        <h5 className="text-xs sm:text-sm font-extrabold text-[#0F172A]">
                          1. Kontak / Protektan / Ingesti
                        </h5>
                        <p className="text-[11px] text-slate-600 truncate">
                          {activeTreatment.contactBrands.length} pilihan kelas (Konservatif, Moderat, Tinggi) · ketuk untuk lihat dosis &amp; takaran praktis
                        </p>
                      </div>
                      <ChevronDown
                        className="w-4 h-4 text-slate-500 shrink-0 transition-transform group-open:rotate-180"
                        aria-hidden="true"
                      />
                    </summary>

                    <div className="px-4 pb-4 pt-2 border-t border-slate-200 space-y-3">
                      {activeTreatment.chemContact && (
                        <p className="text-xs text-slate-600 leading-relaxed">
                          <FormattedRichText text={activeTreatment.chemContact} />
                        </p>
                      )}

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                        {activeTreatment.contactBrands.map((item, idx) => {
                          const tierStyles =
                            item.tier === 'konservatif'
                              ? {
                                  card: 'border-emerald-200 bg-emerald-50/45',
                                  badge: 'bg-[#1B4332] text-white',
                                }
                              : item.tier === 'moderat'
                                ? {
                                    card: 'border-amber-200 bg-amber-50/45',
                                    badge: 'bg-[#B58328] text-white',
                                  }
                                : {
                                    card: 'border-red-200 bg-red-50/45',
                                    badge: 'bg-[#9B2226] text-white',
                                  };
                          return (
                            <div
                              key={`contact-${activeTreatment.optId}-${item.tier}-${idx}`}
                              className={`rounded-xl border p-3 flex flex-col justify-between space-y-2 ${tierStyles.card}`}
                            >
                              <div className="space-y-1.5">
                                <div className="flex flex-wrap items-center justify-between gap-1.5">
                                  <span
                                    className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase tracking-wide ${tierStyles.badge}`}
                                  >
                                    {idx + 1}. {item.tierLabel}
                                  </span>
                                  <span className="text-[11px] font-bold text-slate-600 tabular-nums">
                                    {item.moaCode}
                                  </span>
                                </div>
                                <div className="text-xs sm:text-sm font-extrabold text-[#0F172A]">
                                  {item.brandName}
                                </div>
                                <div className="text-[11px] text-slate-700">
                                  <strong>Bahan aktif:</strong> {item.activeIngredient}
                                </div>
                                <div className="px-2.5 py-2 rounded-lg bg-white border border-slate-200 text-[11px] text-[#0F172A] space-y-1 tabular-nums">
                                  <div>
                                    <strong>Dosis aplikasi:</strong> {item.dose}
                                  </div>
                                  <div className="pt-1 border-t border-slate-100 text-slate-700 leading-relaxed">
                                    <strong className="text-[#1B4332]">Dosis praktis:</strong>{' '}
                                    {item.practicalDose}
                                  </div>
                                </div>
                                <p className="text-[11px] text-slate-600 leading-relaxed">
                                  <strong>Cara pakai:</strong>{' '}
                                  <FormattedRichText text={item.applicationMethod} />
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleChooseBrandForCalculator('contact', idx)}
                                className="w-full min-h-[38px] px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-emerald-50 hover:border-[#1B4332] text-xs font-bold text-[#1B4332] flex items-center justify-center gap-1.5 transition-colors"
                              >
                                <Calculator className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                <span>Hitung di Kalkulator Tangki</span>
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </details>

                  <details className="group bg-white rounded-xl border border-slate-200 overflow-hidden">
                    <summary className="min-h-[46px] px-4 py-2.5 flex items-center justify-between gap-2 cursor-pointer list-none select-none hover:bg-slate-50">
                      <div className="min-w-0">
                        <h5 className="text-xs sm:text-sm font-extrabold text-[#0F172A]">
                          2. Sistemik / Penetran
                        </h5>
                        <p className="text-[11px] text-slate-600 truncate">
                          {activeTreatment.systemicBrands.length} pilihan kelas (Konservatif, Moderat, Tinggi) · ketuk untuk lihat dosis &amp; takaran praktis
                        </p>
                      </div>
                      <ChevronDown
                        className="w-4 h-4 text-slate-500 shrink-0 transition-transform group-open:rotate-180"
                        aria-hidden="true"
                      />
                    </summary>

                    <div className="px-4 pb-4 pt-2 border-t border-slate-200 space-y-3">
                      {activeTreatment.chemSystemic && (
                        <p className="text-xs text-slate-600 leading-relaxed">
                          <FormattedRichText text={activeTreatment.chemSystemic} />
                        </p>
                      )}

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                        {activeTreatment.systemicBrands.map((item, idx) => {
                          const tierStyles =
                            item.tier === 'konservatif'
                              ? {
                                  card: 'border-emerald-200 bg-emerald-50/45',
                                  badge: 'bg-[#1B4332] text-white',
                                }
                              : item.tier === 'moderat'
                                ? {
                                    card: 'border-amber-200 bg-amber-50/45',
                                    badge: 'bg-[#B58328] text-white',
                                  }
                                : {
                                    card: 'border-red-200 bg-red-50/45',
                                    badge: 'bg-[#9B2226] text-white',
                                  };
                          return (
                            <div
                              key={`systemic-${activeTreatment.optId}-${item.tier}-${idx}`}
                              className={`rounded-xl border p-3 flex flex-col justify-between space-y-2 ${tierStyles.card}`}
                            >
                              <div className="space-y-1.5">
                                <div className="flex flex-wrap items-center justify-between gap-1.5">
                                  <span
                                    className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase tracking-wide ${tierStyles.badge}`}
                                  >
                                    {idx + 1}. {item.tierLabel}
                                  </span>
                                  <span className="text-[11px] font-bold text-slate-600 tabular-nums">
                                    {item.moaCode}
                                  </span>
                                </div>
                                <div className="text-xs sm:text-sm font-extrabold text-[#0F172A]">
                                  {item.brandName}
                                </div>
                                <div className="text-[11px] text-slate-700">
                                  <strong>Bahan aktif:</strong> {item.activeIngredient}
                                </div>
                                <div className="px-2.5 py-2 rounded-lg bg-white border border-slate-200 text-[11px] text-[#0F172A] space-y-1 tabular-nums">
                                  <div>
                                    <strong>Dosis aplikasi:</strong> {item.dose}
                                  </div>
                                  <div className="pt-1 border-t border-slate-100 text-slate-700 leading-relaxed">
                                    <strong className="text-[#1B4332]">Dosis praktis:</strong>{' '}
                                    {item.practicalDose}
                                  </div>
                                </div>
                                <p className="text-[11px] text-slate-600 leading-relaxed">
                                  <strong>Cara pakai:</strong>{' '}
                                  <FormattedRichText text={item.applicationMethod} />
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleChooseBrandForCalculator('systemic', idx)}
                                className="w-full min-h-[38px] px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-emerald-50 hover:border-[#1B4332] text-xs font-bold text-[#1B4332] flex items-center justify-center gap-1.5 transition-colors"
                              >
                                <Calculator className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                <span>Hitung di Kalkulator Tangki</span>
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </details>
                  {/* Integrated Automatic Tank Mixer Calculator + Rotation Check + Direct Expense Entry */}
                  <details
                    ref={calculatorRef}
                    open={calcDrawerOpen}
                    className="group bg-white rounded-xl border border-[#2D6A4F]/40 overflow-hidden"
                  >
                    <summary
                      onClick={(e) => {
                        e.preventDefault();
                        setCalcDrawerOpen((prev) => !prev);
                      }}
                      className="min-h-[46px] px-4 py-2.5 flex items-center justify-between gap-2 cursor-pointer list-none select-none hover:bg-emerald-50/40"
                    >
                      <div className="min-w-0">
                        <h5 className="text-xs sm:text-sm font-extrabold text-[#0F172A]">
                          3. Kalkulator Campuran Tangki Otomatis &amp; Catat Biaya Obat
                        </h5>
                        <p className="text-[11px] text-slate-600 truncate">
                          Hitung takaran praktis (sdm, sdt, tutup botol, gram), cek rotasi IRAC/FRAC &amp; catat biaya ke kas · ketuk untuk buka
                        </p>
                      </div>
                      <ChevronDown
                        className="w-4 h-4 text-slate-500 shrink-0 transition-transform group-open:rotate-180"
                        aria-hidden="true"
                      />
                    </summary>

                    <div className="px-4 pb-4 pt-3 border-t border-slate-200">
                      <TankMixCalculatorPanel
                        block={block}
                        optId={activeOptId}
                        optTitle={activeTreatment.title}
                        diagnostics={diagnostics}
                        chemicalUnlocked={evalResult.chemicalUnlocked}
                        selectedOptionId={calcOptionId}
                        onSelectOptionId={(nextId) => {
                          setCalcOptionId(nextId);
                          if (loggedChemOptionId) {
                            setLoggedChemOptionId(nextId);
                          }
                        }}
                        onSummaryChange={(summary) => {
                          setTankSummaryDraft(summary.tankSummary);
                        }}
                        onAddCashEntry={onAddCashEntry}
                      />
                    </div>
                  </details>
                </div>

                {(activeTreatment.chemCaution || activeTreatment.prevent || effectiveMode === 'expert') && (
                  <details className="group rounded-xl bg-white border border-slate-200 overflow-hidden text-xs">
                    <summary className="min-h-[42px] px-3.5 py-2 flex items-center justify-between gap-2 cursor-pointer list-none select-none font-bold text-[#0F172A] hover:bg-slate-50">
                      <span>Batasan Penting, Pencegahan &amp; Referensi Ilmiah</span>
                      <ChevronDown
                        className="w-4 h-4 text-slate-500 shrink-0 transition-transform group-open:rotate-180"
                        aria-hidden="true"
                      />
                    </summary>
                    <div className="px-3.5 pb-3.5 pt-2 border-t border-slate-200 space-y-2.5">
                      {activeTreatment.chemCaution && (
                        <div className="p-2.5 rounded-lg bg-[#FDF6E7] border border-[#B58328]/40 text-[#7A5512] leading-relaxed">
                          <strong>Batasan penting:</strong>{' '}
                          <FormattedRichText text={activeTreatment.chemCaution} />
                        </div>
                      )}
                      <p className="text-slate-700 leading-relaxed">
                        <strong className="text-[#0F172A]">Pencegahan:</strong>{' '}
                        <FormattedRichText text={activeTreatment.prevent} />
                      </p>
                      {effectiveMode === 'expert' && (
                        <>
                          <p className="text-slate-700 leading-relaxed">
                            <strong className="text-[#0F172A]">Rotasi / MoA (IRAC / FRAC):</strong>{' '}
                            <FormattedRichText text={activeTreatment.moa || activeTreatment.irac} />. Jangan mengulang bahan aktif satu situs secara terus-menerus dan jangan memakai produk tanpa label sah pada sawit.
                          </p>
                          {activeTreatment.evidence && (
                            <p className="text-[#1B4332]">
                              <strong>Tingkat bukti:</strong>{' '}
                              <FormattedRichText text={activeTreatment.evidence} />
                            </p>
                          )}
                          {activeTreatment.sources && (
                            <p className="text-slate-700">
                              <strong className="text-[#0F172A]">Sumber ringkas:</strong>{' '}
                              <FormattedRichText text={activeTreatment.sources} />
                            </p>
                          )}
                        </>
                      )}
                    </div>
                  </details>
                )}
              </div>
            </article>
          </section>
        </div>
      </div>
    </div>
  );
};
