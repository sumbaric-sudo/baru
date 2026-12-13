import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Stethoscope } from 'lucide-react';
import {
  DEF_CARD_DATA,
  HARA_DIAGNOSIS_DATA,
  HARA_SPECIFIC_ROWS,
  type HaraNutrientId,
} from '../../data/dokterSawitKnowledge';
import type { BlockProfile, DiagnosticReport } from '../../types/agronomy';
import {
  addMonthsToIsoDate,
  buildDiagnosticLogNotes,
  evaluateHaraScreening,
  mapHaraToReportBase,
  resolveEffectiveHaraNutrient,
  resolveHaraCardProtocol,
  resolveHaraTableRowTarget,
  sanitizeHaraCheckedMapForMode,
  type ScreeningMode,
} from '../../utils/diagnosticEngine';
import { getLocalIsoDate } from '../../utils/formHelpers';
import {
  filterHaraVisualCards,
  HARA_PART_FILTER_OPTIONS,
  type HaraPartCategory,
} from '../../utils/haraFilter';
import { compressFieldPhotoFile, saveCompressedPhoto } from '../../utils/photoStorage';
import { DiagnosticImage, FormattedRichText } from './FormattedRichText';
import { HaraDiagnosisModal } from './HaraDiagnosisModal';

interface DefisiensiHaraModuleProps {
  block: BlockProfile;
  mode: ScreeningMode;
  canAccessExpertMode?: boolean;
  hasFertHistory12m: boolean;
  onChangeMode: (mode: ScreeningMode) => void;
  onCrossCheckOpt: () => void;
  onSaveDiagnosticReport: (report: Omit<DiagnosticReport, 'id'>) => void;
}

interface UploadedPhotoDraft {
  id: string;
  url: string;
  name: string;
  dataUrl: string;
  mimeType: string;
  sizeBytes: number;
}

export const DefisiensiHaraModule: React.FC<DefisiensiHaraModuleProps> = ({
  block,
  mode,
  canAccessExpertMode = false,
  hasFertHistory12m,
  onChangeMode,
  onCrossCheckOpt,
  onSaveDiagnosticReport,
}) => {
  const [activeModalCardIndex, setActiveModalCardIndex] = useState<number | null>(null);
  const [partFilter, setPartFilter] = useState<HaraPartCategory>('all');
  const [selectedNutrient, setSelectedNutrient] = useState<HaraNutrientId>('N');
  const [lastNutrientByCard, setLastNutrientByCard] = useState<
    Partial<Record<number, HaraNutrientId>>
  >({});
  const [checkedByNutrient, setCheckedByNutrient] = useState<
    Partial<Record<HaraNutrientId, number[]>>
  >({});
  const [hasGpsPhoto, setHasGpsPhoto] = useState(false);
  const [photoCoords, setPhotoCoords] = useState('');
  const [uploadedPhotoByNutrient, setUploadedPhotoByNutrient] = useState<
    Partial<Record<HaraNutrientId, UploadedPhotoDraft>>
  >({});
  const [notesByNutrient, setNotesByNutrient] = useState<
    Partial<Record<HaraNutrientId, string>>
  >({});
  const [savedMsgByNutrient, setSavedMsgByNutrient] = useState<
    Partial<Record<HaraNutrientId, string>>
  >({});
  const [photoErrorByNutrient, setPhotoErrorByNutrient] = useState<
    Partial<Record<HaraNutrientId, string>>
  >({});

  const photoUrlsRef = useRef<string[]>([]);

  const revokeAllPhotos = (map: Partial<Record<HaraNutrientId, UploadedPhotoDraft>>) => {
    Object.values(map).forEach((entry) => {
      if (entry?.url?.startsWith('blob:')) {
        URL.revokeObjectURL(entry.url);
      }
    });
  };

  useEffect(() => {
    photoUrlsRef.current = Object.values(uploadedPhotoByNutrient)
      .map((entry) => entry?.url)
      .filter((u): u is string => Boolean(u && u.startsWith('blob:')));
  }, [uploadedPhotoByNutrient]);

  useEffect(() => {
    return () => {
      photoUrlsRef.current.forEach((url) => {
        if (url.startsWith('blob:')) {
          URL.revokeObjectURL(url);
        }
      });
    };
  }, []);

  // Reset block-scoped drafts cleanly when active block changes
  useEffect(() => {
    setActiveModalCardIndex(null);
    setLastNutrientByCard({});
    setHasGpsPhoto(false);
    setPhotoCoords('');
    setCheckedByNutrient({});
    setNotesByNutrient({});
    setSavedMsgByNutrient({});
    setPhotoErrorByNutrient({});
    setUploadedPhotoByNutrient((prev) => {
      revokeAllPhotos(prev);
      return {};
    });
  }, [block.id]);

  const effectiveMode: ScreeningMode = canAccessExpertMode ? mode : 'simple';

  // Synchronize checked indicators & active protocol whenever mode switches between Simple <-> Pakar
  useEffect(() => {
    if (effectiveMode === 'expert') return;
    setCheckedByNutrient((prev) => sanitizeHaraCheckedMapForMode(prev, 'simple'));
    if (activeModalCardIndex !== null) {
      const cfg = resolveHaraCardProtocol(activeModalCardIndex);
      setSelectedNutrient((prev) => resolveEffectiveHaraNutrient(prev, cfg, 'simple'));
    } else if (HARA_DIAGNOSIS_DATA[selectedNutrient]?.simpleHidden) {
      setSelectedNutrient('N');
    }
    setSavedMsgByNutrient({});
  }, [effectiveMode, activeModalCardIndex, selectedNutrient]);

  const activeCardConfig = useMemo(
    () => resolveHaraCardProtocol(activeModalCardIndex ?? 0),
    [activeModalCardIndex]
  );

  const effectiveNutrientId = useMemo(
    () => resolveEffectiveHaraNutrient(selectedNutrient, activeCardConfig, effectiveMode),
    [selectedNutrient, activeCardConfig, effectiveMode]
  );

  const activeCheckedIndices = checkedByNutrient[effectiveNutrientId] ?? [];

  const handleOpenCardDiagnosis = (cardIdx: number, explicitNutrient?: HaraNutrientId) => {
    const cfg = resolveHaraCardProtocol(cardIdx);
    const candidate = explicitNutrient ?? lastNutrientByCard[cardIdx] ?? cfg.defaultNutrientId;
    const nextNutrient = resolveEffectiveHaraNutrient(candidate, cfg, effectiveMode);
    setActiveModalCardIndex(cardIdx);
    setSelectedNutrient(nextNutrient);
    if (explicitNutrient) {
      setLastNutrientByCard((prev) => ({ ...prev, [cardIdx]: nextNutrient }));
    }
  };

  const handleCloseModal = () => {
    setActiveModalCardIndex(null);
  };

  const handleToggleCheck = (origIndex: number) => {
    setCheckedByNutrient((prev) => {
      const current = prev[effectiveNutrientId] ?? [];
      const nextList = current.includes(origIndex)
        ? current.filter((i) => i !== origIndex)
        : [...current, origIndex];
      return { ...prev, [effectiveNutrientId]: nextList };
    });
    setSavedMsgByNutrient((prev) => ({ ...prev, [effectiveNutrientId]: '' }));
  };

  const handleAttachPhotoGps = () => {
    const targetNutrient = effectiveNutrientId;
    setPhotoErrorByNutrient((prev) => ({ ...prev, [targetNutrient]: '' }));

    if (
      typeof block.center_lat === 'number' &&
      Number.isFinite(block.center_lat) &&
      typeof block.center_lng === 'number' &&
      Number.isFinite(block.center_lng)
    ) {
      setHasGpsPhoto(true);
      setPhotoCoords(`${block.center_lat.toFixed(5)}, ${block.center_lng.toFixed(5)}`);
      setSavedMsgByNutrient((prev) => ({
        ...prev,
        [targetNutrient]: 'Koordinat menggunakan titik pusat blok kebun yang tersimpan.',
      }));
      return;
    }

    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setHasGpsPhoto(false);
      setPhotoCoords('');
      setPhotoErrorByNutrient((prev) => ({
        ...prev,
        [targetNutrient]:
          'Koordinat blok belum diisi dan GPS perangkat tidak tersedia. Isi koordinat pusat blok terlebih dahulu di profil blok.',
      }));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setHasGpsPhoto(true);
        setPhotoCoords(`${pos.coords.latitude.toFixed(5)}, ${pos.coords.longitude.toFixed(5)}`);
        setSavedMsgByNutrient((prev) => ({
          ...prev,
          [targetNutrient]: 'Koordinat GPS perangkat berhasil dilampirkan.',
        }));
      },
      () => {
        setHasGpsPhoto(false);
        setPhotoCoords('');
        setPhotoErrorByNutrient((prev) => ({
          ...prev,
          [targetNutrient]:
            'Gagal mengambil GPS perangkat (izin ditolak atau sinyal lemah). Isi koordinat pusat blok secara manual atau aktifkan izin lokasi.',
        }));
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleSelectPhotoFile = (file: File | null) => {
    const targetNutrient = effectiveNutrientId;
    setPhotoErrorByNutrient((prev) => ({ ...prev, [targetNutrient]: '' }));
    if (!file) {
      setUploadedPhotoByNutrient((prev) => {
        const existing = prev[targetNutrient];
        if (existing?.url?.startsWith('blob:')) {
          URL.revokeObjectURL(existing.url);
        }
        const next = { ...prev };
        delete next[targetNutrient];
        return next;
      });
      setSavedMsgByNutrient((prev) => ({ ...prev, [targetNutrient]: '' }));
      return;
    }

    void (async () => {
      try {
        const compressed = await compressFieldPhotoFile(file);
        const photoId = `photo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        setUploadedPhotoByNutrient((prev) => {
          const existing = prev[targetNutrient];
          if (existing?.url?.startsWith('blob:')) {
            URL.revokeObjectURL(existing.url);
          }
          return {
            ...prev,
            [targetNutrient]: {
              id: photoId,
              url: compressed.dataUrl,
              name: file.name,
              dataUrl: compressed.dataUrl,
              mimeType: compressed.mimeType,
              sizeBytes: compressed.sizeBytes,
            },
          };
        });
        setSavedMsgByNutrient((prev) => ({ ...prev, [targetNutrient]: '' }));
      } catch (err) {
        setPhotoErrorByNutrient((prev) => ({
          ...prev,
          [targetNutrient]:
            err instanceof Error
              ? err.message
              : 'Gagal membaca atau mengompres foto lapangan.',
        }));
      }
    })();
  };

  const handleChangeNotes = (value: string) => {
    setNotesByNutrient((prev) => ({ ...prev, [effectiveNutrientId]: value }));
  };

  const handleSaveToFieldLog = async () => {
    const evalResult = evaluateHaraScreening(
      effectiveNutrientId,
      activeCheckedIndices,
      effectiveMode
    );
    const base = mapHaraToReportBase(effectiveNutrientId);
    const today = getLocalIsoDate();
    const recheckDate = addMonthsToIsoDate(today, 3);
    const uploadedDoc = uploadedPhotoByNutrient[effectiveNutrientId];
    const currentNotes = notesByNutrient[effectiveNutrientId] ?? '';

    let persistedPhotoId: string | undefined;
    if (uploadedDoc) {
      const targetNutrient = effectiveNutrientId;
      try {
        await saveCompressedPhoto({
          id: uploadedDoc.id,
          dataUrl: uploadedDoc.dataUrl,
          mimeType: uploadedDoc.mimeType,
          sizeBytes: uploadedDoc.sizeBytes,
          originalName: uploadedDoc.name,
          createdAt: new Date().toISOString(),
          blockId: block.id,
          ownerUid: block.ownerUid,
        });
        persistedPhotoId = uploadedDoc.id;
      } catch (err) {
        setPhotoErrorByNutrient((prev) => ({
          ...prev,
          [targetNutrient]:
            err instanceof Error
              ? `Foto gagal disimpan ke perangkat (${err.message}). Laporan hara disimpan tanpa lampiran foto agar tidak rusak.`
              : 'Foto gagal disimpan ke memori lokal perangkat (penuh/diblokir). Laporan hara disimpan tanpa lampiran foto agar tidak rusak.',
        }));
      }
    }

    onSaveDiagnosticReport({
      block_id: block.id,
      date: today,
      zone: base.zone,
      symptom: base.symptom,
      spread_pattern: 'clustered',
      has_gps_photo: Boolean(persistedPhotoId) || Boolean(photoCoords),
      photo_coords: photoCoords || undefined,
      photo_id: persistedPhotoId,
      has_fertilizer_history_12m: hasFertHistory12m,
      differential_checks_verified: activeCheckedIndices.map(
        (idx) => `hara_${effectiveNutrientId}_${idx}`
      ),
      evidence_score: evalResult.evidencePercent,
      gate_tier: evalResult.gateTier,
      recheck_date: recheckDate,
      source_module: 'hara',
      condition_code: effectiveNutrientId,
      condition_title: base.title,
      severity_level: base.severity,
      notes: buildDiagnosticLogNotes(
        currentNotes,
        `${evalResult.status}: ${evalResult.item.safeAction}`,
        persistedPhotoId ? uploadedDoc?.name : undefined
      ),
    });

    setSavedMsgByNutrient((prev) => ({
      ...prev,
      [effectiveNutrientId]: `Tersimpan ke Field Log (${evalResult.status}).${uploadedDoc ? ' Foto terkompres tersimpan di perangkat & dijadwalkan sinkron ke cloud.' : ''} Cek ulang dijadwalkan pada ${recheckDate}.`,
    }));
  };

  const visibleTableRows = useMemo(
    () => HARA_SPECIFIC_ROWS.filter((row) => effectiveMode === 'expert' || !row[7]),
    [effectiveMode]
  );

  const activeModalCard =
    activeModalCardIndex !== null ? DEF_CARD_DATA[activeModalCardIndex] ?? null : null;

  return (
    <div className="space-y-6">
      {/* Module Header + Synced 2-Mode Switch */}
      <section className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-xl font-extrabold text-[#0F172A]">
            Defisiensi Hara: Visual, Diagnosis Bertahap, dan Tindakan Aman
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            Bandingkan gejala di kebun dengan 7 kartu hara di bawah, lalu tekan tombol <strong>Diagnosis</strong> pada kartu yang sesuai untuk melakukan penilaian bertahap dan membuka panduan penanganan tervalidasi.
          </p>
        </div>

        {canAccessExpertMode && (
          <div
            role="group"
            aria-label="Mode tampilan defisiensi hara"
            className="inline-flex max-w-full overflow-x-auto bg-[#F8FAFC] border-[1.5px] border-[#CBD5E1] rounded-xl p-1 shrink-0 self-start"
          >
            <button
              type="button"
              onClick={() => onChangeMode('simple')}
              aria-pressed={effectiveMode === 'simple'}
              className={`min-h-[44px] px-4 py-2 text-sm font-bold rounded-lg whitespace-nowrap shrink-0 transition-colors ${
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
              className={`min-h-[44px] px-4 py-2 text-sm font-bold rounded-lg whitespace-nowrap shrink-0 transition-colors ${
                effectiveMode === 'expert'
                  ? 'bg-[#1B4332] text-white'
                  : 'text-slate-700 hover:bg-slate-200/70'
              }`}
            >
              Mode Pakar
            </button>
          </div>
        )}
      </section>

      {/* 7 Visual Comparison Cards with Per-Card Diagnosis Button */}
      <section aria-label="Galeri Visual Pembanding Defisiensi Hara" className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h3 className="text-lg font-extrabold text-[#0F172A]">
            Pembanding Visual Gejala dan Foto Lapangan Pengguna (
            {filterHaraVisualCards(DEF_CARD_DATA, partFilter).length} dari {DEF_CARD_DATA.length} Kartu)
          </h3>
          <span className="text-xs font-medium text-slate-600">
            Ilustrasi referensi · Foto lapangan aktual
          </span>
        </div>

        {/* Filter Cepat Bagian Tanaman (Defisiensi Hara) */}
        <div
          role="group"
          aria-label="Filter cepat bagian tanaman defisiensi hara"
          className="flex flex-wrap gap-1.5"
        >
          {HARA_PART_FILTER_OPTIONS.map((opt) => {
            const count =
              opt.id === 'all'
                ? DEF_CARD_DATA.length
                : filterHaraVisualCards(DEF_CARD_DATA, opt.id).length;
            const active = partFilter === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={active}
                onClick={() => setPartFilter(opt.id)}
                className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                  active
                    ? 'bg-[#1B4332] text-white border-[#1B4332]'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                }`}
              >
                {opt.label} ({count})
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filterHaraVisualCards(
            DEF_CARD_DATA.map((card, cardIdx) => ({ ...card, cardIdx })),
            partFilter
          ).map((card) => {
            const cardIdx = card.cardIdx;
            const cfg = resolveHaraCardProtocol(cardIdx);
            const candidateIds =
              effectiveMode === 'expert' ? cfg.expertNutrientIds : [cfg.defaultNutrientId];
            const preferredId = lastNutrientByCard[cardIdx];
            const displayNutrientId =
              preferredId &&
              candidateIds.includes(preferredId) &&
              (checkedByNutrient[preferredId]?.length ?? 0) > 0
                ? preferredId
                : candidateIds.find(
                    (id) => (checkedByNutrient[id]?.length ?? 0) > 0
                  ) ?? cfg.defaultNutrientId;
            const primaryChecked = checkedByNutrient[displayNutrientId] ?? [];
            const cardEval =
              primaryChecked.length > 0
                ? evaluateHaraScreening(displayNutrientId, primaryChecked, effectiveMode)
                : null;

            return (
              <article
                key={card.title}
                className="bg-white rounded-2xl border-[1.5px] border-[#CBD5E1] overflow-hidden flex flex-col"
              >
                <div className="grid grid-cols-2 gap-1 bg-slate-100 p-1">
                  <div className="space-y-1">
                    <DiagnosticImage
                      src={card.img}
                      alt={`Ilustrasi defisiensi ${card.title}`}
                      className="w-full h-36 object-cover rounded-lg"
                    />
                    <div className="text-[11px] font-semibold text-slate-600 px-1 leading-tight break-words">
                      Referensi visual
                    </div>
                  </div>
                  <div className="space-y-1">
                    <DiagnosticImage
                      src={card.fieldImg}
                      alt={`Foto lapangan pengguna ${card.title}`}
                      className="w-full h-36 object-cover rounded-lg"
                    />
                    <div className="text-[11px] font-semibold text-[#1B4332] px-1 leading-tight break-words">
                      Foto lapangan pengguna
                    </div>
                  </div>
                </div>

                <div className="p-4 space-y-2.5 flex-1 flex flex-col">
                  <div className="text-xs font-bold text-[#2D6A4F]">{card.tag}</div>
                  <h4 className="text-base font-extrabold text-[#0F172A] leading-snug">
                    {card.title}
                  </h4>
                  <p className="text-xs text-slate-700 leading-relaxed">
                    <strong>Gejala awal:</strong> {card.symptom}
                  </p>
                  <p className="text-xs text-slate-700 leading-relaxed">
                    <strong>Pembeda wajib:</strong> <FormattedRichText text={card.caveat} />
                  </p>
                  <p className="text-xs text-[#1B4332] leading-relaxed">
                    <strong>Tindakan aman:</strong> {card.action}
                  </p>
                  {effectiveMode === 'expert' && (
                    <div className="pt-2 border-t border-slate-200 text-xs text-slate-600 leading-relaxed">
                      <strong className="text-[#0F172A]">Interpretasi foto lapangan:</strong>{' '}
                      <FormattedRichText text={card.fieldNote} />
                    </div>
                  )}

                  <div className="mt-auto pt-3 border-t border-slate-100 space-y-2">
                    {cardEval && (
                      <div
                        className={`text-xs font-bold tabular-nums ${
                          cardEval.tier === 'high'
                            ? 'text-[#1B4332]'
                            : cardEval.tier === 'mid'
                              ? 'text-[#B58328]'
                              : 'text-[#9B2226]'
                        }`}
                      >
                        {primaryChecked.length} indikator diperiksa · {cardEval.status}
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => handleOpenCardDiagnosis(cardIdx)}
                      aria-label={`Diagnosis ${card.title}`}
                      className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#1B4332] hover:bg-[#2D6A4F] text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors"
                    >
                      <Stethoscope className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Diagnosis</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Specificity Comparison Table */}
      <section className="bg-white rounded-2xl border-[1.5px] border-[#CBD5E1] overflow-hidden">
        <div className="p-5 border-b border-slate-200 space-y-1">
          <h3 className="text-lg font-extrabold text-[#0F172A]">
            Tabel Ciri Spesifik Defisiensi Hara Kelapa Sawit
          </h3>
          <p className="text-xs sm:text-sm text-slate-600">
            {canAccessExpertMode
              ? 'Mode Sederhana memprioritaskan N, P, K, Mg, B, dan sindrom Cu/Zn. Pemisahan Cu dari Zn serta diagnosis Fe dan S hanya ditampilkan pada Mode Pakar karena spesifisitas visualnya rendah.'
              : 'Skrining lapangan memprioritaskan N, P, K, Mg, B, dan sindrom Cu/Zn. Pemisahan Cu dari Zn serta evaluasi Fe dan S dilakukan melalui verifikasi lanjutan pengelola/peneliti karena spesifisitas visualnya rendah.'}
          </p>
        </div>
        <div className="px-4 py-2 text-[11px] font-medium text-slate-500 bg-slate-50 border-b border-slate-200 sm:hidden">
          Geser tabel ke samping untuk melihat seluruh kolom &rarr;
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="bg-[#F8FAFC] border-b border-slate-200 text-xs font-bold text-slate-600 uppercase">
                <th className="px-4 py-3">Unsur</th>
                <th className="px-4 py-3">Gejala utama</th>
                <th className="px-4 py-3">Posisi awal</th>
                <th className="px-4 py-3">Tanda pembeda</th>
                <th className="px-4 py-3">Sering tertukar dengan</th>
                <th className="px-4 py-3">Spesifisitas visual</th>
                <th className="px-4 py-3">Keyakinan visual</th>
                <th className="px-4 py-3 text-right">Skrining</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {visibleTableRows.map((row) => {
                const target = resolveHaraTableRowTarget(row[0]);
                return (
                  <tr key={row[0]} className="hover:bg-slate-50/75 align-top">
                    <td className="px-4 py-3 font-extrabold text-[#1B4332] whitespace-nowrap">
                      {row[0]}
                    </td>
                    <td className="px-4 py-3 text-[#0F172A]">{row[1]}</td>
                    <td className="px-4 py-3 text-slate-700 whitespace-nowrap">{row[2]}</td>
                    <td className="px-4 py-3 text-slate-700">{row[3]}</td>
                    <td className="px-4 py-3 text-slate-700">{row[4]}</td>
                    <td className="px-4 py-3 text-slate-700">{row[5]}</td>
                    <td className="px-4 py-3 text-slate-700">{row[6]}</td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() =>
                          handleOpenCardDiagnosis(target.cardIndex, target.nutrientId)
                        }
                        className="min-h-[36px] px-3 py-1.5 rounded-lg border border-[#1B4332] text-[#1B4332] hover:bg-emerald-50 text-xs font-bold transition-colors"
                      >
                        Diagnosis
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Field Reading, Differential Warnings & Photo Notes (before References) */}
      <section className="bg-white rounded-2xl border border-slate-200 p-5">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
          <div className="p-4 rounded-xl bg-[#F8FAFC] text-xs sm:text-sm text-slate-700 leading-relaxed">
            <strong className="text-[#0F172A] block mb-1">Cara membaca gejala</strong>
            Mulai dari umur/posisi pelepah. N, K, dan Mg umumnya lebih nyata pada pelepah tua karena unsur tersebut relatif mobile. P <strong>tidak memiliki gejala daun yang diagnostik</strong>; pertumbuhan tertahan hanya menjadi petunjuk konteks. B dapat cukup khas untuk skrining bila deformasi pucuk dan pembeda biotik diperiksa. Pada gambut, Cu dan Zn diperlakukan sebagai <strong>sindrom mikronutrien Cu/Zn</strong> pada tahap visual.{' '}
            {canAccessExpertMode
              ? 'Fe dan S hanya ditampilkan sebagai diagnosis lanjutan di Mode Pakar.'
              : 'Fe dan S dievaluasi melalui verifikasi lanjutan pengelola/peneliti.'}
          </div>

          <div className="p-4 rounded-xl bg-[#FDECEC] text-xs sm:text-sm text-[#9B2226] leading-relaxed">
            <strong className="block mb-1">Peringatan diferensial</strong>
            Deformasi pucuk seperti hook leaf, crinkle leaf, fishbone leaf, atau little-leaf-like dapat sesuai dengan defisiensi B, tetapi kerusakan titik tumbuh oleh <em>Oryctes rhinoceros</em>, busuk pucuk, trauma mekanis, atau gangguan pertumbuhan lain dapat memberi tampilan serupa. Daun kuning juga dapat muncul akibat genangan, akar rusak, kekeringan, penyakit pangkal batang, atau stres kronis.
          </div>

          <div className="p-4 rounded-xl bg-sky-50 text-xs sm:text-sm text-slate-800 leading-relaxed">
            <strong className="text-sky-950 block mb-1">Status foto lapangan pengguna</strong>
            Seluruh foto digunakan sebagai pembanding fenotipik, bukan bukti tunggal diagnosis. Tingkat spesifisitas berbeda antarhara. Foto P diperlakukan sebagai <em>growth-depression comparator</em>; foto K sebagai kasus diferensial K versus leaf spot/orange-spotting lain; foto Mg sebagai contoh skrining yang relatif representatif; foto B tetap memerlukan pemeriksaan growing point; sedangkan foto Cu dan Zn masuk kelompok diferensial mikronutrien Cu/Zn.
          </div>
        </div>
      </section>

      {/* Per-Card Diagnosis & Post-Validation Handling Modal */}
      <HaraDiagnosisModal
        isOpen={activeModalCardIndex !== null}
        card={activeModalCard}
        cardIndex={activeModalCardIndex}
        block={block}
        mode={effectiveMode}
        canAccessExpertMode={canAccessExpertMode}
        activeNutrientId={effectiveNutrientId}
        checkedIndices={activeCheckedIndices}
        hasGpsPhoto={hasGpsPhoto}
        photoCoords={photoCoords}
        uploadedPhotoUrl={uploadedPhotoByNutrient[effectiveNutrientId]?.url ?? null}
        uploadedPhotoName={uploadedPhotoByNutrient[effectiveNutrientId]?.name ?? ''}
        photoError={photoErrorByNutrient[effectiveNutrientId] ?? ''}
        notes={notesByNutrient[effectiveNutrientId] ?? ''}
        savedMsg={savedMsgByNutrient[effectiveNutrientId] ?? ''}
        onSelectNutrient={(nextId) => {
          setSelectedNutrient(nextId);
          if (activeModalCardIndex !== null) {
            setLastNutrientByCard((prev) => ({
              ...prev,
              [activeModalCardIndex]: nextId,
            }));
          }
        }}
        onChangeMode={onChangeMode}
        onToggleCheck={handleToggleCheck}
        onAttachPhotoGps={handleAttachPhotoGps}
        onSelectPhotoFile={handleSelectPhotoFile}
        onChangeNotes={handleChangeNotes}
        onSaveToFieldLog={handleSaveToFieldLog}
        onCrossCheckOpt={onCrossCheckOpt}
        onClose={handleCloseModal}
      />
    </div>
  );
};
