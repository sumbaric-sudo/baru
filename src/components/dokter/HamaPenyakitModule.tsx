import React, { useEffect, useRef, useState } from 'react';
import { Stethoscope } from 'lucide-react';
import {
  HAMA_COMPARISON_ROWS,
  HAMA_FARMER_MESSAGES,
  HAMA_VISUAL_DATA,
  type OptConditionId,
} from '../../data/dokterSawitKnowledge';
import type { BlockProfile, CashbookEntry, DiagnosticReport } from '../../types/agronomy';
import {
  addDaysToIsoDate,
  buildDiagnosticLogNotes,
  evaluateOptScreening,
  mapOptToReportBase,
  resolveOptIdForHamaCard,
  sanitizeOptCheckedMapForMode,
  type ScreeningMode,
} from '../../utils/diagnosticEngine';
import { getLocalIsoDate } from '../../utils/formHelpers';
import {
  filterOptVisualCards,
  OPT_PART_FILTER_OPTIONS,
  type OptPartCategory,
} from '../../utils/optFilter';
import { compressFieldPhotoFile, saveCompressedPhoto } from '../../utils/photoStorage';
import { DiagnosticImage } from './FormattedRichText';
import { HamaDiagnosisModal, type HamaChemicalFieldLogMeta } from './HamaDiagnosisModal';

interface HamaPenyakitModuleProps {
  block: BlockProfile;
  mode: ScreeningMode;
  canAccessExpertMode?: boolean;
  hasFertHistory12m: boolean;
  diagnostics?: DiagnosticReport[];
  openOptSignal?: { optId: OptConditionId; nonce: number } | null;
  onChangeMode: (mode: ScreeningMode) => void;
  onSaveDiagnosticReport: (report: Omit<DiagnosticReport, 'id'>) => void;
  onAddCashEntry?: (entry: Omit<CashbookEntry, 'id'>) => void;
}

interface UploadedPhotoDraft {
  id: string;
  url: string;
  name: string;
  dataUrl: string;
  mimeType: string;
  sizeBytes: number;
}

export const HamaPenyakitModule: React.FC<HamaPenyakitModuleProps> = ({
  block,
  mode,
  canAccessExpertMode = false,
  hasFertHistory12m,
  diagnostics = [],
  openOptSignal = null,
  onChangeMode,
  onSaveDiagnosticReport,
  onAddCashEntry,
}) => {
  const [optPartFilter, setOptPartFilter] = useState<OptPartCategory>('all');
  const [activeModalCardIndex, setActiveModalCardIndex] = useState<number | null>(null);
  const [checkedByOpt, setCheckedByOpt] = useState<
    Partial<Record<OptConditionId, number[]>>
  >({});
  const [hasGpsPhoto, setHasGpsPhoto] = useState(false);
  const [photoCoords, setPhotoCoords] = useState('');
  const [uploadedPhotoByOpt, setUploadedPhotoByOpt] = useState<
    Partial<Record<OptConditionId, UploadedPhotoDraft>>
  >({});
  const [notesByOpt, setNotesByOpt] = useState<Partial<Record<OptConditionId, string>>>(
    {}
  );
  const [savedMsgByOpt, setSavedMsgByOpt] = useState<
    Partial<Record<OptConditionId, string>>
  >({});
  const [photoErrorByOpt, setPhotoErrorByOpt] = useState<
    Partial<Record<OptConditionId, string>>
  >({});

  const photoUrlsRef = useRef<string[]>([]);

  const revokeAllPhotos = (map: Partial<Record<OptConditionId, UploadedPhotoDraft>>) => {
    Object.values(map).forEach((entry) => {
      if (entry?.url?.startsWith('blob:')) {
        URL.revokeObjectURL(entry.url);
      }
    });
  };

  useEffect(() => {
    photoUrlsRef.current = Object.values(uploadedPhotoByOpt)
      .map((entry) => entry?.url)
      .filter((u): u is string => Boolean(u && u.startsWith('blob:')));
  }, [uploadedPhotoByOpt]);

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
    setHasGpsPhoto(false);
    setPhotoCoords('');
    setCheckedByOpt({});
    setNotesByOpt({});
    setSavedMsgByOpt({});
    setPhotoErrorByOpt({});
    setUploadedPhotoByOpt((prev) => {
      revokeAllPhotos(prev);
      return {};
    });
  }, [block.id]);

  const effectiveMode: ScreeningMode = canAccessExpertMode ? mode : 'simple';

  // Synchronize checked indicators when toggling Mode Sederhana <-> Mode Pakar
  useEffect(() => {
    if (effectiveMode === 'expert') return;
    setCheckedByOpt((prev) => sanitizeOptCheckedMapForMode(prev, 'simple'));
    setSavedMsgByOpt({});
  }, [effectiveMode]);

  useEffect(() => {
    if (!openOptSignal) return;
    const idx = HAMA_VISUAL_DATA.findIndex(
      (_, cardIdx) => resolveOptIdForHamaCard(cardIdx) === openOptSignal.optId
    );
    if (idx >= 0) {
      setActiveModalCardIndex(idx);
    }
  }, [openOptSignal]);

  const activeOptId: OptConditionId | null =
    activeModalCardIndex !== null ? resolveOptIdForHamaCard(activeModalCardIndex) : null;

  const activeCheckedIndices = activeOptId ? checkedByOpt[activeOptId] ?? [] : [];

  const handleToggleCheck = (origIndex: number) => {
    if (!activeOptId) return;
    setCheckedByOpt((prev) => {
      const current = prev[activeOptId] ?? [];
      const nextList = current.includes(origIndex)
        ? current.filter((i) => i !== origIndex)
        : [...current, origIndex];
      return { ...prev, [activeOptId]: nextList };
    });
    setSavedMsgByOpt((prev) => ({ ...prev, [activeOptId]: '' }));
  };

  const handleAttachPhotoGps = () => {
    if (!activeOptId) return;
    const targetOptId = activeOptId;
    setPhotoErrorByOpt((prev) => ({ ...prev, [targetOptId]: '' }));

    if (
      typeof block.center_lat === 'number' &&
      Number.isFinite(block.center_lat) &&
      typeof block.center_lng === 'number' &&
      Number.isFinite(block.center_lng)
    ) {
      setHasGpsPhoto(true);
      setPhotoCoords(`${block.center_lat.toFixed(5)}, ${block.center_lng.toFixed(5)}`);
      setSavedMsgByOpt((prev) => ({
        ...prev,
        [targetOptId]: 'Koordinat menggunakan titik pusat blok kebun yang tersimpan.',
      }));
      return;
    }

    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setHasGpsPhoto(false);
      setPhotoCoords('');
      setPhotoErrorByOpt((prev) => ({
        ...prev,
        [targetOptId]:
          'Koordinat blok belum diisi dan GPS perangkat tidak tersedia. Isi koordinat pusat blok terlebih dahulu di profil blok.',
      }));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setHasGpsPhoto(true);
        setPhotoCoords(`${pos.coords.latitude.toFixed(5)}, ${pos.coords.longitude.toFixed(5)}`);
        setSavedMsgByOpt((prev) => ({
          ...prev,
          [targetOptId]: 'Koordinat GPS perangkat berhasil dilampirkan.',
        }));
      },
      () => {
        setHasGpsPhoto(false);
        setPhotoCoords('');
        setPhotoErrorByOpt((prev) => ({
          ...prev,
          [targetOptId]:
            'Gagal mengambil GPS perangkat (izin ditolak atau sinyal lemah). Isi koordinat pusat blok secara manual atau aktifkan izin lokasi.',
        }));
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleSelectPhotoFile = (file: File | null) => {
    if (!activeOptId) return;
    const targetOptId = activeOptId;
    setPhotoErrorByOpt((prev) => ({ ...prev, [targetOptId]: '' }));
    if (!file) {
      setUploadedPhotoByOpt((prev) => {
        const existing = prev[targetOptId];
        if (existing?.url?.startsWith('blob:')) {
          URL.revokeObjectURL(existing.url);
        }
        const next = { ...prev };
        delete next[targetOptId];
        return next;
      });
      setSavedMsgByOpt((prev) => ({ ...prev, [targetOptId]: '' }));
      return;
    }

    void (async () => {
      try {
        const compressed = await compressFieldPhotoFile(file);
        const photoId = `photo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        setUploadedPhotoByOpt((prev) => {
          const existing = prev[targetOptId];
          if (existing?.url?.startsWith('blob:')) {
            URL.revokeObjectURL(existing.url);
          }
          return {
            ...prev,
            [targetOptId]: {
              id: photoId,
              url: compressed.dataUrl,
              name: file.name,
              dataUrl: compressed.dataUrl,
              mimeType: compressed.mimeType,
              sizeBytes: compressed.sizeBytes,
            },
          };
        });
        setSavedMsgByOpt((prev) => ({ ...prev, [targetOptId]: '' }));
      } catch (err) {
        setPhotoErrorByOpt((prev) => ({
          ...prev,
          [targetOptId]:
            err instanceof Error
              ? err.message
              : 'Gagal membaca atau mengompres foto lapangan.',
        }));
      }
    })();
  };

  const handleChangeNotes = (value: string) => {
    if (!activeOptId) return;
    setNotesByOpt((prev) => ({ ...prev, [activeOptId]: value }));
  };

  const handleSaveToFieldLog = async (meta?: HamaChemicalFieldLogMeta) => {
    if (!activeOptId) return;
    const evalResult = evaluateOptScreening(activeOptId, activeCheckedIndices, effectiveMode);
    const base = mapOptToReportBase(activeOptId);
    const today = getLocalIsoDate();
    const followUpDays: 7 | 10 | 14 = meta?.followUpDays ?? 14;
    const recheckDate = addDaysToIsoDate(today, followUpDays);
    const uploadedDoc = uploadedPhotoByOpt[activeOptId];
    const currentNotes = notesByOpt[activeOptId] ?? '';

    let persistedPhotoId: string | undefined;
    let photoSaveWarning = '';
    if (uploadedDoc) {
      const targetOptId = activeOptId;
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
        photoSaveWarning =
          err instanceof Error
            ? `Foto gagal disimpan ke perangkat (${err.message}). Laporan disimpan tanpa lampiran foto agar tidak rusak.`
            : 'Foto gagal disimpan ke memori lokal perangkat (penuh/diblokir). Laporan disimpan tanpa lampiran foto agar tidak rusak.';
        setPhotoErrorByOpt((prev) => ({
          ...prev,
          [targetOptId]: photoSaveWarning,
        }));
      }
    }

    const summaryParts: string[] = [`${evalResult.status}: ${evalResult.item.mainAction}`];
    if (meta?.hotspotRow && meta?.hotspotPalm) {
      summaryParts.push(`Titik Baris ${meta.hotspotRow} · Pokok ${meta.hotspotPalm}`);
    }
    if (meta?.chemicalBrand) {
      summaryParts.push(
        `Aplikasi: ${meta.chemicalBrand}${meta.moaCode ? ` (${meta.moaCode})` : ''}`
      );
    }

    const effectiveCoords =
      meta?.hotspotLat !== undefined && meta?.hotspotLng !== undefined
        ? `${meta.hotspotLat.toFixed(5)}, ${meta.hotspotLng.toFixed(5)}`
        : photoCoords || undefined;

    onSaveDiagnosticReport({
      block_id: block.id,
      date: today,
      zone: base.zone,
      symptom: base.symptom,
      spread_pattern: 'clustered',
      has_gps_photo: Boolean(persistedPhotoId) || Boolean(effectiveCoords),
      photo_coords: effectiveCoords,
      photo_id: persistedPhotoId,
      has_fertilizer_history_12m: hasFertHistory12m,
      differential_checks_verified: activeCheckedIndices.map(
        (idx) => `opt_${activeOptId}_${idx}`
      ),
      evidence_score: evalResult.evidencePercent,
      gate_tier: evalResult.gateTier,
      recheck_date: recheckDate,
      source_module: 'hama',
      condition_code: activeOptId,
      condition_title: base.title,
      severity_level: base.severity,
      applied_chemical_brand: meta?.chemicalBrand || undefined,
      applied_moa_code: meta?.moaCode || undefined,
      applied_tank_summary: meta?.tankSummary || undefined,
      follow_up_days: followUpDays,
      follow_up_status: 'pending',
      hotspot_row: meta?.hotspotRow,
      hotspot_palm: meta?.hotspotPalm,
      hotspot_lat: meta?.hotspotLat,
      hotspot_lng: meta?.hotspotLng,
      hotspot_status: meta?.hotspotStatus,
      notes: buildDiagnosticLogNotes(
        currentNotes,
        summaryParts.join(' · '),
        uploadedDoc?.name
      ),
    });

    const hotspotSavedInfo =
      meta?.hotspotRow && meta?.hotspotPalm
        ? ` Titik Baris ${meta.hotspotRow}·Pokok ${meta.hotspotPalm} dipetakan.`
        : '';
    const chemSavedInfo = meta?.chemicalBrand
      ? ` Produk ${meta.chemicalBrand}${meta.moaCode ? ` (${meta.moaCode})` : ''} dicatat.`
      : '';
    const photoSavedInfo = uploadedDoc
      ? ' Foto terkompres tersimpan & dijadwalkan sinkron ke cloud.'
      : '';
    setSavedMsgByOpt((prev) => ({
      ...prev,
      [activeOptId]: `Tersimpan ke Field Log (${evalResult.status}).${hotspotSavedInfo}${chemSavedInfo}${photoSavedInfo} Cek ulang dijadwalkan ${followUpDays} hari lagi (${recheckDate}).`,
    }));
  };

  const filteredOptCards = filterOptVisualCards(
    HAMA_VISUAL_DATA.map((card, cardIdx) => ({
      card,
      cardIdx,
      title: card.title,
      badge: card.badge,
    })),
    optPartFilter
  );

  const activeModalCard =
    activeModalCardIndex !== null ? HAMA_VISUAL_DATA[activeModalCardIndex] ?? null : null;

  return (
    <div className="space-y-6">
      {/* Header + Synced 2-Mode Switch + Image Reading Guide */}
      <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <h2 className="text-xl font-extrabold text-[#0F172A]">
              Pembeda Awal Defisiensi, Hama, dan Penyakit ({HAMA_VISUAL_DATA.length} OPT)
            </h2>
            <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
              Bagian ini berfungsi sebagai alarm awal. Pilih kartu OPT yang sesuai lalu tekan tombol <strong>Diagnosis</strong> untuk membuka checklist Gembok Kimiawi PHT dan panduan penanganan terpadu.
            </p>
          </div>

        {canAccessExpertMode && (
          <div
            role="group"
            aria-label="Mode tampilan hama dan penyakit"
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
        </div>

        <div className="pt-1 border-t border-slate-200">
          <div className="p-4 rounded-xl bg-[#F8FAFC] text-xs sm:text-sm text-slate-700 leading-relaxed">
            <strong className="text-[#0F172A] block mb-1">Cara membaca gambar</strong>
            Cocokkan bentuk kerusakan utama, lalu cek tanda pembeda lapang. Bila terlihat busuk, lubang gerekan, larva, kantong, rayap, atau tubuh buah jamur, jangan hanya menambah pupuk.
          </div>
        </div>
      </section>

      {/* OPT Visual Cards with Plant-Part Filter & Per-Card Diagnosis Button */}
      <section aria-label={`Galeri Visual ${HAMA_VISUAL_DATA.length} Hama dan Penyakit`} className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h3 className="text-lg font-extrabold text-[#0F172A]">
            Referensi Visual Hama &amp; Penyakit ({filteredOptCards.length} dari {HAMA_VISUAL_DATA.length} OPT)
          </h3>
          <span className="text-xs font-medium text-slate-600">
            Cocokkan bentuk kerusakan · Verifikasi tanda pembeda lapang
          </span>
        </div>

        {/* Plant-Part Quick Filter Bar */}
        <div
          role="group"
          aria-label="Filter bagian tanaman terdampak"
          className="flex items-center gap-1.5 overflow-x-auto pb-1"
        >
          {OPT_PART_FILTER_OPTIONS.map((opt) => {
            const count =
              opt.id === 'all'
                ? HAMA_VISUAL_DATA.length
                : filterOptVisualCards(HAMA_VISUAL_DATA, opt.id).length;
            const active = optPartFilter === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={active}
                onClick={() => setOptPartFilter(opt.id)}
                className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-bold whitespace-nowrap shrink-0 tabular-nums transition-colors ${
                  active
                    ? 'bg-[#1B4332] border-[#1B4332] text-white'
                    : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                }`}
              >
                {opt.label} ({count})
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredOptCards.map(({ card, cardIdx }) => {
            const optId = resolveOptIdForHamaCard(cardIdx);
            const checked = checkedByOpt[optId] ?? [];
            const cardEval =
              checked.length > 0 ? evaluateOptScreening(optId, checked, effectiveMode) : null;

            return (
              <article
                key={card.title}
                className="bg-white rounded-2xl border-[1.5px] border-[#CBD5E1] overflow-hidden flex flex-col"
              >
                <DiagnosticImage
                  src={card.img}
                  alt={`Visual ${card.title}`}
                  className="w-full h-44 object-cover bg-slate-100"
                />
                <div className="p-4 space-y-2 flex-1 flex flex-col">
                  <div className="text-xs font-bold text-[#9B2226]">{card.badge}</div>
                  <h4 className="text-base font-extrabold text-[#0F172A] leading-snug">
                    {card.title}
                  </h4>
                  <p className="text-xs text-slate-700 leading-relaxed">
                    <strong>Gejala terlihat:</strong> {card.gejala}
                  </p>
                  <p className="text-xs text-slate-700 leading-relaxed">
                    <strong>Cek pembeda:</strong> {card.cek}
                  </p>
                  {effectiveMode === 'expert' && card.imgNote && (
                    <p className="pt-2 border-t border-slate-200 text-xs text-slate-600 leading-relaxed">
                      <strong>Status gambar:</strong> {card.imgNote}
                    </p>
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
                        Skor {cardEval.score}/{cardEval.threshold} · {cardEval.status}
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => setActiveModalCardIndex(cardIdx)}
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

      {/* Differential Comparison Table */}
      <section className="bg-white rounded-2xl border-[1.5px] border-[#CBD5E1] overflow-hidden">
        <div className="p-5 border-b border-slate-200">
          <h3 className="text-lg font-extrabold text-[#0F172A]">
            Tabel Pembeda Gejala: Hara vs Hama atau Penyakit
          </h3>
        </div>
        <div className="px-4 py-2 text-[11px] font-medium text-slate-500 bg-slate-50 border-b border-slate-200 sm:hidden">
          Geser tabel ke samping untuk melihat seluruh kolom &rarr;
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="bg-[#F8FAFC] border-b border-slate-200 text-xs font-bold text-slate-600 uppercase">
                <th className="px-4 py-3">Gejala terlihat</th>
                <th className="px-4 py-3">Dugaan hara</th>
                <th className="px-4 py-3">Dugaan hama atau penyakit</th>
                <th className="px-4 py-3">Pembeda lapang yang lebih aman</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {HAMA_COMPARISON_ROWS.map((row) => (
                <tr key={row[0]} className="hover:bg-slate-50/75 align-top">
                  <td className="px-4 py-3 font-bold text-[#0F172A]">{row[0]}</td>
                  <td className="px-4 py-3 text-slate-700">{row[1]}</td>
                  <td className="px-4 py-3 text-[#9B2226] font-semibold">{row[2]}</td>
                  <td className="px-4 py-3 text-slate-700">{row[3]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Key Messages for Farmers */}
      <section className="bg-white rounded-2xl border-[1.5px] border-[#CBD5E1] p-5 space-y-3">
        <h3 className="text-lg font-extrabold text-[#0F172A]">
          Pesan Penting untuk Petani
        </h3>
        <ul className="space-y-2 list-disc list-inside text-sm text-slate-700 leading-relaxed">
          {HAMA_FARMER_MESSAGES.map((msg, i) => (
            <li key={i}>{msg}</li>
          ))}
        </ul>
      </section>

      {/* Per-Card Diagnosis & PHT Treatment Modal */}
      <HamaDiagnosisModal
        isOpen={activeModalCardIndex !== null}
        card={activeModalCard}
        optId={activeOptId}
        block={block}
        mode={effectiveMode}
        canAccessExpertMode={canAccessExpertMode}
        diagnostics={diagnostics}
        checkedIndices={activeCheckedIndices}
        hasGpsPhoto={hasGpsPhoto}
        photoCoords={photoCoords}
        uploadedPhotoUrl={activeOptId ? uploadedPhotoByOpt[activeOptId]?.url ?? null : null}
        uploadedPhotoName={activeOptId ? uploadedPhotoByOpt[activeOptId]?.name ?? '' : ''}
        photoError={activeOptId ? photoErrorByOpt[activeOptId] ?? '' : ''}
        notes={activeOptId ? notesByOpt[activeOptId] ?? '' : ''}
        savedMsg={activeOptId ? savedMsgByOpt[activeOptId] ?? '' : ''}
        onChangeMode={onChangeMode}
        onToggleCheck={handleToggleCheck}
        onAttachPhotoGps={handleAttachPhotoGps}
        onSelectPhotoFile={handleSelectPhotoFile}
        onChangeNotes={handleChangeNotes}
        onSaveToFieldLog={handleSaveToFieldLog}
        onAddCashEntry={onAddCashEntry}
        onClose={() => setActiveModalCardIndex(null)}
      />
    </div>
  );
};
