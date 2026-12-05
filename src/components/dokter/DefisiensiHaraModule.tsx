import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CalendarClock,
  Camera,
  CheckCircle2,
  ExternalLink,
  FlaskConical,
  Lock,
  ShieldAlert,
  Unlock,
} from 'lucide-react';
import {
  DEF_CARD_DATA,
  HARA_DIAGNOSIS_DATA,
  HARA_REFERENCES,
  HARA_SPECIFIC_ROWS,
  LEAF_SAMPLING_STEPS,
  type HaraNutrientId,
} from '../../data/dokterSawitKnowledge';
import type { BlockProfile, DiagnosticReport } from '../../types/agronomy';
import {
  addMonthsToIsoDate,
  evaluateHaraScreening,
  mapHaraToReportBase,
  type ScreeningMode,
} from '../../utils/diagnosticEngine';
import { getLocalIsoDate } from '../../utils/formHelpers';
import { DiagnosticImage, FormattedRichText } from './FormattedRichText';

interface DefisiensiHaraModuleProps {
  block: BlockProfile;
  mode: ScreeningMode;
  hasFertHistory12m: boolean;
  onChangeMode: (mode: ScreeningMode) => void;
  onCrossCheckOpt: () => void;
  onSaveDiagnosticReport: (report: Omit<DiagnosticReport, 'id'>) => void;
}

export const DefisiensiHaraModule: React.FC<DefisiensiHaraModuleProps> = ({
  block,
  mode,
  hasFertHistory12m,
  onChangeMode,
  onCrossCheckOpt,
  onSaveDiagnosticReport,
}) => {
  const nutrientEntries = useMemo(
    () =>
      (Object.entries(HARA_DIAGNOSIS_DATA) as Array<
        [HaraNutrientId, (typeof HARA_DIAGNOSIS_DATA)[HaraNutrientId]]
      >).filter(([, item]) => mode === 'expert' || !item.simpleHidden),
    [mode]
  );

  const [selectedNutrient, setSelectedNutrient] = useState<HaraNutrientId>('N');
  const [checkedIndices, setCheckedIndices] = useState<number[]>([]);
  const [hasGpsPhoto, setHasGpsPhoto] = useState(false);
  const [photoCoords, setPhotoCoords] = useState('');
  const [notes, setNotes] = useState('');
  const [savedMsg, setSavedMsg] = useState('');

  useEffect(() => {
    setHasGpsPhoto(false);
    setPhotoCoords('');
    setNotes('');
    setSavedMsg('');
  }, [block.id]);

  // Ensure selected nutrient remains valid if switching from Expert -> Simple
  const activeNutrientId: HaraNutrientId = nutrientEntries.some(
    ([id]) => id === selectedNutrient
  )
    ? selectedNutrient
    : 'N';

  const evalResult = useMemo(
    () => evaluateHaraScreening(activeNutrientId, checkedIndices, mode),
    [activeNutrientId, checkedIndices, mode]
  );

  const handleSelectNutrient = (nextId: HaraNutrientId) => {
    setSelectedNutrient(nextId);
    setCheckedIndices([]);
    setSavedMsg('');
  };

  const handleToggleCheck = (origIndex: number) => {
    setCheckedIndices((prev) =>
      prev.includes(origIndex)
        ? prev.filter((i) => i !== origIndex)
        : [...prev, origIndex]
    );
    setSavedMsg('');
  };

  const handleAttachPhotoGps = () => {
    const lat = block.center_lat ?? 0.4612;
    const lng = block.center_lng ?? 100.8145;
    setHasGpsPhoto(true);
    setPhotoCoords(`${lat.toFixed(5)}, ${lng.toFixed(5)}`);
  };

  const handleSaveToFieldLog = () => {
    const base = mapHaraToReportBase(activeNutrientId);
    const today = getLocalIsoDate();
    const recheckDate = addMonthsToIsoDate(today, 3);
    onSaveDiagnosticReport({
      block_id: block.id,
      date: today,
      zone: base.zone,
      symptom: base.symptom,
      spread_pattern: 'clustered',
      has_gps_photo: hasGpsPhoto,
      photo_coords: photoCoords || undefined,
      has_fertilizer_history_12m: hasFertHistory12m,
      differential_checks_verified: checkedIndices.map((idx) => `hara_${activeNutrientId}_${idx}`),
      evidence_score: evalResult.evidencePercent,
      gate_tier: evalResult.gateTier,
      recheck_date: recheckDate,
      source_module: 'hara',
      condition_code: activeNutrientId,
      condition_title: base.title,
      severity_level: base.severity,
      notes:
        notes.trim() ||
        `${evalResult.status}: ${evalResult.item.safeAction}`,
    });
    setSavedMsg(
      `Tersimpan ke Field Log (${evalResult.status}). Cek ulang dijadwalkan pada ${recheckDate}.`
    );
  };

  const visibleTableRows = useMemo(
    () => HARA_SPECIFIC_ROWS.filter((row) => mode === 'expert' || !row[7]),
    [mode]
  );

  return (
    <div className="space-y-6">
      {/* Module Header */}
      <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2">
        <h2 className="text-xl font-extrabold text-[#0F172A]">
          Defisiensi Hara: Visual, Diagnosis Bertahap, dan Tindakan Aman
        </h2>
        <p className="text-sm text-slate-700 leading-relaxed">
          Modul ini merupakan alat skrining lapangan, bukan alat diagnosis tunggal. Foto dan gejala dipakai untuk membangun dugaan, kemudian harus diuji terhadap posisi pelepah, pola sebaran blok, kondisi akar dan drainase, riwayat pemupukan, serta bila memungkinkan analisis daun dan tanah.
        </p>
      </section>

      {/* 7 Visual Comparison Cards (Reference Illustration + User Field Photo) */}
      <section aria-label="Galeri Visual Pembanding Defisiensi Hara" className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h3 className="text-lg font-extrabold text-[#0F172A]">
            Pembanding Visual Gejala dan Foto Lapangan Pengguna ({DEF_CARD_DATA.length} Kartu)
          </h3>
          <span className="text-xs font-medium text-slate-600">
            Ilustrasi referensi · Foto lapangan aktual
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {DEF_CARD_DATA.map((card) => (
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
                <div className="text-xs font-bold text-[#2D6A4F]">
                  {card.tag}
                </div>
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
                <div className="mt-auto pt-2.5 border-t border-slate-200 text-xs text-slate-600 leading-relaxed">
                  <strong className="text-[#0F172A]">Interpretasi foto lapangan:</strong>{' '}
                  <FormattedRichText text={card.fieldNote} />
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Mode Switch + Gradual Diagnosis Checklist */}
      <section className="bg-white rounded-2xl border-[1.5px] border-[#CBD5E1] p-5 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-200">
          <div>
            <h3 className="text-lg font-extrabold text-[#0F172A]">
              Diagnosis Bertahap Sebelum Tindakan Hara
            </h3>
            <p className="text-sm text-slate-600 mt-0.5">
              Mode Sederhana menampilkan gejala inti tanpa angka indeks. Mode Pakar membuka Cu, Zn, Fe, S, <em>Indeks Kelengkapan Bukti</em>, interaksi hara, dan protokol leaf sampling.
            </p>
          </div>

          <div
            role="group"
            aria-label="Mode tampilan defisiensi hara"
            className="inline-flex max-w-full overflow-x-auto bg-[#F8FAFC] border-[1.5px] border-[#CBD5E1] rounded-xl p-1 shrink-0 self-start"
          >
            <button
              type="button"
              onClick={() => onChangeMode('simple')}
              aria-pressed={mode === 'simple'}
              className={`min-h-[44px] px-4 py-2 text-sm font-bold rounded-lg whitespace-nowrap shrink-0 transition-colors ${
                mode === 'simple'
                  ? 'bg-[#1B4332] text-white'
                  : 'text-slate-700 hover:bg-slate-200/70'
              }`}
            >
              Mode Sederhana
            </button>
            <button
              type="button"
              onClick={() => onChangeMode('expert')}
              aria-pressed={mode === 'expert'}
              className={`min-h-[44px] px-4 py-2 text-sm font-bold rounded-lg whitespace-nowrap shrink-0 transition-colors ${
                mode === 'expert'
                  ? 'bg-[#1B4332] text-white'
                  : 'text-slate-700 hover:bg-slate-200/70'
              }`}
            >
              Mode Pakar
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Nutrient Selector & Checklist */}
          <div className="lg:col-span-6 space-y-4">
            <div>
              <label
                htmlFor="haraDiagSelect"
                className="block text-sm font-bold text-[#0F172A] mb-1.5"
              >
                Pilih dugaan unsur hara
              </label>
              <select
                id="haraDiagSelect"
                value={activeNutrientId}
                onChange={(e) => handleSelectNutrient(e.target.value as HaraNutrientId)}
                className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl border-[1.5px] border-[#CBD5E1] bg-white text-sm font-bold text-[#0F172A]"
              >
                {nutrientEntries.map(([id, item]) => (
                  <option key={id} value={id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2.5">
              {evalResult.item.checks.map((chk, origIndex) => {
                if (mode !== 'expert' && chk.expert) return null;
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
                      onChange={() => handleToggleCheck(origIndex)}
                      className={`w-5 h-5 mt-0.5 shrink-0 ${
                        chk.red ? 'accent-[#9B2226]' : 'accent-[#1B4332]'
                      }`}
                    />
                    <span className="text-sm text-[#0F172A] leading-snug">
                      <span className="font-semibold block">{chk.q}</span>
                      {chk.red ? (
                        <span className="text-xs font-bold text-[#9B2226] block mt-1">
                          Faktor pembeda/koeksis: bila dicentang, keputusan koreksi ditahan sampai faktor ini dievaluasi.
                        </span>
                      ) : (
                        <span className="text-xs text-slate-600 block mt-1 tabular-nums">
                          {chk.sign}
                          {mode === 'expert' ? ` · Indeks internal: ${chk.w}` : ''}
                          {chk.confirm ? ' · Butir konfirmasi teknis/analitik' : ''}
                        </span>
                      )}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Right: Live Result, Decision Gate, GPS Photo & Save to Field Log */}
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

                {mode === 'expert' && (
                  <div className="text-right tabular-nums shrink-0">
                    <div className="text-[11px] font-bold">Indeks Bukti</div>
                    <div className="text-xl font-extrabold">
                      {evalResult.score} / {evalResult.threshold}
                    </div>
                  </div>
                )}
              </div>

              {mode === 'expert' && evalResult.redScore > 0 && (
                <div className="text-xs font-bold tabular-nums">
                  Faktor pembeda/koeksis aktif (bobot red flag: {evalResult.redScore})
                </div>
              )}

              <p className="text-sm font-medium">{evalResult.message}</p>
              <p className="text-xs opacity-90">
                Status ini adalah heuristic untuk menata observasi, bukan probabilitas diagnosis dan tidak menggantikan analisis jaringan/tanah atau evaluasi agronom.
              </p>
            </div>

            {/* Action & Treatment Lock Box */}
            <div
              className={`p-4 rounded-xl border-[1.5px] space-y-3 text-sm ${
                evalResult.treatmentUnlocked
                  ? 'bg-white border-[#2D6A4F] text-[#0F172A]'
                  : 'bg-[#F8FAFC] border-[#CBD5E1] text-slate-800'
              }`}
            >
              <div>
                <strong className="text-[#0F172A]">Tindakan aman:</strong>{' '}
                {evalResult.item.safeAction}
              </div>
              <div>
                <strong className="text-[#0F172A]">
                  Bahan koreksi umum (hanya bila penyebab tervalidasi):
                </strong>{' '}
                {evalResult.item.materials}
              </div>
              <div>
                <strong className="text-[#0F172A]">Monitoring:</strong>{' '}
                {evalResult.item.monitor}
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

            {/* Expert-only Breakdown */}
            {mode === 'expert' && (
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
                    ? 'konfirmasi teknis/analitik wajib sebelum corrective treatment'
                    : 'ikuti SOP dan evaluasi agronom'}
                  .
                </div>
                <div>
                  <strong>Basis bukti:</strong> {evalResult.item.evidence}
                </div>
              </div>
            )}

            {/* Integrated GPS Photo + Save to Block Field Log */}
            <div className="p-4 rounded-xl bg-[#F8FAFC] border border-slate-200 space-y-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleAttachPhotoGps}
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

                {mode === 'expert' && (
                  <button
                    type="button"
                    onClick={onCrossCheckOpt}
                    className="min-h-[44px] px-3.5 py-2 rounded-xl border-[1.5px] border-[#CBD5E1] bg-white hover:bg-slate-50 text-xs font-bold text-[#0F172A] flex items-center gap-1.5 max-w-full whitespace-normal text-left"
                  >
                    <span>Cek Silang ke Hama &amp; Penyakit</span>
                    <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  </button>
                )}
              </div>

              <div>
                <label
                  htmlFor="hara-log-notes"
                  className="block text-xs font-bold text-slate-700 mb-1"
                >
                  Catatan lapangan blok (opsional)
                </label>
                <input
                  id="hara-log-notes"
                  type="text"
                  maxLength={1000}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Mis. 6 pokok di baris 4 dekat parit drainase"
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#CBD5E1] bg-white text-sm"
                />
              </div>

              <button
                type="button"
                onClick={handleSaveToFieldLog}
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

      {/* Expert-only Nutrient Interactions & Leaf Sampling #17 Protocol */}
      {mode === 'expert' && (
        <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-5">
          <div className="p-4 rounded-xl bg-sky-50 text-sm text-slate-800 leading-relaxed">
            <strong>Interaksi hara — jangan membaca satu unsur secara terpisah:</strong> percobaan pemupukan di Sumatra menunjukkan bahwa aplikasi N, P, dan K dapat mengubah konsentrasi Cu dan Zn daun. Karena itu Cu/Zn rendah harus dibaca bersama riwayat N-P-K, umur tanaman, jenis tanah, akar, drainase, dan profil hara keseluruhan. Temuan Tohiruddin et al. (2010) adalah bukti interaksi fisiologis, bukan aturan bahwa setiap aplikasi N/P/K pasti menyebabkan defisiensi mikro.
          </div>

          <div className="space-y-3">
            <div className="flex items-center gap-2 text-[#0F172A]">
              <FlaskConical className="w-5 h-5 text-[#1B4332] shrink-0" aria-hidden="true" />
              <h3 className="text-lg font-extrabold">
                Protokol Leaf Sampling untuk Konfirmasi (Frond #17)
              </h3>
            </div>
            <p className="text-sm text-slate-600">
              Analisis laboratorium hanya sebaik kualitas sampelnya. Gunakan SOP estate/laboratorium yang dipilih dan dokumentasikan metode secara konsisten.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {LEAF_SAMPLING_STEPS.map((st) => (
                <div
                  key={st.step}
                  className="p-4 rounded-xl bg-[#F8FAFC] space-y-1.5"
                >
                  <div className="text-xs font-extrabold text-[#1B4332] tabular-nums">
                    Langkah 0{st.step}
                  </div>
                  <h4 className="text-sm font-bold text-[#0F172A]">{st.title}</h4>
                  <p className="text-xs text-slate-700 leading-relaxed">{st.body}</p>
                </div>
              ))}
            </div>
            <div className="p-3.5 rounded-xl bg-[#FDF6E7] text-xs sm:text-sm text-[#7A5512]">
              <strong>Interpretasi hasil:</strong> jangan menanam satu “critical level” universal untuk seluruh lokasi. Norma daun/tanah dapat berbeda antarlokasi. Pilih sumber interpretasi yang jelas, misalnya SOP perusahaan/laboratorium, PPKS, atau norma penelitian yang secara eksplisit Anda adopsi dan dokumentasikan.
            </div>
          </div>
        </section>
      )}

      {/* Safe Handling Action Card Synchronized with Selected Nutrient */}
      <section
        aria-labelledby="hara-handling-heading"
        data-testid="hara-synchronized-treatment"
        className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
          <div className="space-y-1">
            <h3 id="hara-handling-heading" className="text-lg font-extrabold text-[#0F172A]">
              Penanganan Setelah Dugaan Hara Tervalidasi
            </h3>
            <p className="text-sm text-slate-600">
              Koreksi harus spesifik lokasi. Pertimbangkan umur tanaman, target dan realisasi produksi, jenis tanah, pH, drainase, curah hujan, riwayat pemupukan, antagonisme antarhara, dan hasil analisis daun/tanah. Foto saja tidak membuka dosis.
            </p>
          </div>
          <div className="text-xs font-bold text-[#1B4332] bg-emerald-50 px-3 py-1.5 rounded-lg max-w-full whitespace-normal break-words self-start">
            Sinkron: {evalResult.item.name}
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-[#FDECEC] text-xs sm:text-sm text-[#9B2226] flex items-start gap-2.5">
          <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <strong>Catatan dosis:</strong> aplikasi ini tidak menetapkan dosis koreksi universal untuk defisiensi visual. Interpretasi hasil analisis dan dosis harus mengikuti metode laboratorium, umur tanaman, kondisi blok, SOP estate/perusahaan, rekomendasi agronom, dan label pupuk yang berlaku. Untuk hara mikro, pendekatan konservatif wajib karena risiko salah diagnosis dan toksisitas.
          </div>
        </div>

        <article
          key={activeNutrientId}
          aria-live="polite"
          data-testid={`hara-treatment-card-${activeNutrientId}`}
          className="p-5 rounded-xl bg-[#F8FAFC] border border-slate-200 space-y-3 text-xs sm:text-sm text-slate-700 leading-relaxed"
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
      </section>

      {/* Specificity Comparison Table */}
      <section className="bg-white rounded-2xl border-[1.5px] border-[#CBD5E1] overflow-hidden">
        <div className="p-5 border-b border-slate-200 space-y-1">
          <h3 className="text-lg font-extrabold text-[#0F172A]">
            Tabel Ciri Spesifik Defisiensi Hara Kelapa Sawit
          </h3>
          <p className="text-xs sm:text-sm text-slate-600">
            Mode Sederhana memprioritaskan N, P, K, Mg, B, dan sindrom Cu/Zn. Pemisahan Cu dari Zn serta diagnosis Fe dan S hanya ditampilkan pada Mode Pakar karena spesifisitas visualnya rendah.
          </p>
        </div>
        <div className="px-4 py-2 text-[11px] font-medium text-slate-500 bg-slate-50 border-b border-slate-200 sm:hidden">
          Geser tabel ke samping untuk melihat seluruh kolom &rarr;
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[740px] text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="bg-[#F8FAFC] border-b border-slate-200 text-xs font-bold text-slate-600 uppercase">
                <th className="px-4 py-3">Unsur</th>
                <th className="px-4 py-3">Gejala utama</th>
                <th className="px-4 py-3">Posisi awal</th>
                <th className="px-4 py-3">Tanda pembeda</th>
                <th className="px-4 py-3">Sering tertukar dengan</th>
                <th className="px-4 py-3">Spesifisitas visual</th>
                <th className="px-4 py-3">Keyakinan visual</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {visibleTableRows.map((row) => (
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
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Field Reading, Differential Warnings & Photo Notes (before References) */}
      <section className="bg-white rounded-2xl border border-slate-200 p-5">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
          <div className="p-4 rounded-xl bg-[#F8FAFC] text-xs sm:text-sm text-slate-700 leading-relaxed">
            <strong className="text-[#0F172A] block mb-1">Cara membaca gejala</strong>
            Mulai dari umur/posisi pelepah. N, K, dan Mg umumnya lebih nyata pada pelepah tua karena unsur tersebut relatif mobile. P <strong>tidak memiliki gejala daun yang diagnostik</strong>; pertumbuhan tertahan hanya menjadi petunjuk konteks. B dapat cukup khas untuk skrining bila deformasi pucuk dan pembeda biotik diperiksa. Pada gambut, Cu dan Zn diperlakukan sebagai <strong>sindrom mikronutrien Cu/Zn</strong> pada tahap visual. Fe dan S hanya ditampilkan sebagai diagnosis lanjutan di Mode Pakar.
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

      {/* Academic References */}
      <section className="bg-white rounded-2xl border-[1.5px] border-[#CBD5E1] p-5 space-y-3">
        <div className="flex items-center gap-2 text-[#0F172A]">
          <BookOpen className="w-5 h-5 text-[#1B4332]" aria-hidden="true" />
          <h3 className="text-base font-extrabold">Referensi Audit Defisiensi Hara</h3>
        </div>
        <p className="text-xs text-slate-600">
          Rujukan dibatasi pada literatur internasional bereputasi dan lembaga Indonesia yang kredibel.
        </p>
        <ol className="list-decimal list-inside space-y-2 text-xs sm:text-sm text-slate-700">
          {HARA_REFERENCES.map((ref, idx) => (
            <li key={idx} className="leading-relaxed">
              <FormattedRichText text={ref.citation} />
              {ref.url && (
                <>
                  {' '}
                  <a
                    href={ref.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[#1B4332] font-semibold underline hover:text-[#2D6A4F]"
                  >
                    <span>{ref.linkLabel || 'Tautan'}</span>
                    <ExternalLink className="w-3 h-3" aria-hidden="true" />
                  </a>
                </>
              )}
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
};
