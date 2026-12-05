import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  Camera,
  CheckCircle2,
  Lock,
  ShieldAlert,
  Unlock,
} from 'lucide-react';
import {
  HAMA_COMPARISON_ROWS,
  HAMA_FARMER_MESSAGES,
  HAMA_VISUAL_DATA,
  OPT_DIAGNOSIS_DATA,
  type OptConditionId,
} from '../../data/dokterSawitKnowledge';
import type { BlockProfile, DiagnosticReport } from '../../types/agronomy';
import {
  addMonthsToIsoDate,
  evaluateOptScreening,
  getOptTreatmentCard,
  mapOptToReportBase,
  type ScreeningMode,
} from '../../utils/diagnosticEngine';
import { getLocalIsoDate } from '../../utils/formHelpers';
import { DiagnosticImage, FormattedRichText } from './FormattedRichText';

interface HamaPenyakitModuleProps {
  block: BlockProfile;
  mode: ScreeningMode;
  hasFertHistory12m: boolean;
  onChangeMode: (mode: ScreeningMode) => void;
  onSaveDiagnosticReport: (report: Omit<DiagnosticReport, 'id'>) => void;
}

export const HamaPenyakitModule: React.FC<HamaPenyakitModuleProps> = ({
  block,
  mode,
  hasFertHistory12m,
  onChangeMode,
  onSaveDiagnosticReport,
}) => {
  const optEntries = useMemo(
    () =>
      Object.entries(OPT_DIAGNOSIS_DATA) as Array<
        [OptConditionId, (typeof OPT_DIAGNOSIS_DATA)[OptConditionId]]
      >,
    []
  );

  const [selectedOpt, setSelectedOpt] = useState<OptConditionId>('pestalotiopsis');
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

  const evalResult = useMemo(
    () => evaluateOptScreening(selectedOpt, checkedIndices, mode),
    [selectedOpt, checkedIndices, mode]
  );

  const activeTreatment = useMemo(
    () => getOptTreatmentCard(selectedOpt),
    [selectedOpt]
  );

  const handleSelectOpt = (nextId: OptConditionId) => {
    setSelectedOpt(nextId);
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
    const base = mapOptToReportBase(selectedOpt);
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
      differential_checks_verified: checkedIndices.map((idx) => `opt_${selectedOpt}_${idx}`),
      evidence_score: evalResult.evidencePercent,
      gate_tier: evalResult.gateTier,
      recheck_date: recheckDate,
      source_module: 'hama',
      condition_code: selectedOpt,
      condition_title: base.title,
      severity_level: base.severity,
      notes: notes.trim() || `${evalResult.status}: ${evalResult.item.mainAction}`,
    });
    setSavedMsg(
      `Tersimpan ke Field Log (${evalResult.status}). Cek ulang dijadwalkan pada ${recheckDate}.`
    );
  };

  return (
    <div className="space-y-6">
      {/* Header & Image Reading Guide */}
      <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
        <div className="space-y-2">
          <h2 className="text-xl font-extrabold text-[#0F172A]">
            Pembeda Awal Defisiensi, Hama, dan Penyakit (13 OPT)
          </h2>
          <p className="text-sm text-slate-700 leading-relaxed">
            Bagian ini berfungsi sebagai alarm awal. Bila gejala cepat memburuk, menyebar dalam kelompok, menyerang pucuk, atau muncul tanda busuk dan tubuh buah jamur, jangan hanya menambah pupuk.
          </p>
        </div>

        <div className="pt-1 border-t border-slate-200">
          <div className="p-4 rounded-xl bg-[#F8FAFC] text-xs sm:text-sm text-slate-700 leading-relaxed">
            <strong className="text-[#0F172A] block mb-1">Cara membaca gambar</strong>
            Cocokkan bentuk kerusakan utama, lalu cek tanda pembeda lapang. Bila terlihat busuk, lubang gerekan, larva, kantong, rayap, atau tubuh buah jamur, jangan hanya menambah pupuk.
          </div>
        </div>
      </section>

      {/* 13 OPT Visual Cards */}
      <section aria-label="Galeri Visual 13 Hama dan Penyakit" className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h3 className="text-lg font-extrabold text-[#0F172A]">
            Referensi Visual Hama &amp; Penyakit ({HAMA_VISUAL_DATA.length} OPT)
          </h3>
          <span className="text-xs font-medium text-slate-600">
            Cocokkan bentuk kerusakan · Verifikasi tanda pembeda lapang
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {HAMA_VISUAL_DATA.map((card) => (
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
                {card.imgNote && (
                  <p className="mt-auto pt-2 border-t border-slate-200 text-xs text-slate-600 leading-relaxed">
                    <strong>Status gambar:</strong> {card.imgNote}
                  </p>
                )}
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Mode Switch & Tiered Diagnosis Checklist */}
      <section className="bg-white rounded-2xl border-[1.5px] border-[#CBD5E1] p-5 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-200">
          <div>
            <h3 className="text-lg font-extrabold text-[#0F172A]">
              Diagnosis Bertahap Sebelum Tindakan (Gembok Kimiawi PHT)
            </h3>
            <p className="text-sm text-slate-600 mt-0.5">
              Jawab checklist lapangan terlebih dahulu. Aplikasi hanya membuka saran kimiawi bila bukti minimum cukup kuat dan tanda wajib terpenuhi.
            </p>
          </div>

          <div
            role="group"
            aria-label="Mode tampilan hama dan penyakit"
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
          {/* Left: OPT Selector & Checklist */}
          <div className="lg:col-span-6 space-y-4">
            <div>
              <label
                htmlFor="diagSelect"
                className="block text-sm font-bold text-[#0F172A] mb-1.5"
              >
                Pilih hama atau penyakit
              </label>
              <select
                id="diagSelect"
                value={selectedOpt}
                onChange={(e) => handleSelectOpt(e.target.value as OptConditionId)}
                className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl border-[1.5px] border-[#CBD5E1] bg-white text-sm font-bold text-[#0F172A]"
              >
                {optEntries.map(([id, item]) => (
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
                const isRequiredSign = evalResult.item.requiredAny.includes(origIndex);
                return (
                  <label
                    key={`${selectedOpt}-${origIndex}`}
                    className={`flex items-start gap-3 min-h-[48px] p-3.5 rounded-xl border-[1.5px] cursor-pointer transition-colors ${
                      isChecked
                        ? 'bg-emerald-50/70 border-[#2D6A4F]'
                        : 'bg-[#F8FAFC] border-[#CBD5E1] hover:bg-slate-100/70'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => handleToggleCheck(origIndex)}
                      className="w-5 h-5 mt-0.5 shrink-0 accent-[#1B4332]"
                    />
                    <span className="text-sm text-[#0F172A] leading-snug">
                      <span className="font-semibold block">{chk.q}</span>
                      <span className="text-xs text-slate-600 block mt-1 tabular-nums">
                        {chk.sign} · Bobot: {chk.w}
                        {isRequiredSign ? ' · Salah satu tanda kunci wajib' : ''}
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Right: Live Result, Chemical Gate & Field Log */}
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

              <p className="text-sm font-medium">{evalResult.message}</p>
            </div>

            <div
              className={`p-4 rounded-xl border-[1.5px] space-y-3 text-sm ${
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
                  : 'Panel kimiawi terkunci secara keputusan. Gunakan monitoring, sanitasi, dan validasi ulang terlebih dahulu.'}
              </div>
            </div>

            {mode === 'expert' && (
              <div className="p-4 rounded-xl bg-sky-50 border border-sky-200 text-xs text-slate-800 leading-relaxed">
                <strong>Catatan pakar:</strong> {evalResult.item.expertNote}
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
              </div>

              <div>
                <label
                  htmlFor="opt-log-notes"
                  className="block text-xs font-bold text-slate-700 mb-1"
                >
                  Catatan pengamatan OPT blok (opsional)
                </label>
                <input
                  id="opt-log-notes"
                  type="text"
                  maxLength={1000}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Mis. 3 pokok di klaster baris 7 terindikasi"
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

      {/* PHT Action Card Synchronized with Selected OPT */}
      <section
        aria-labelledby="opt-pht-heading"
        data-testid="opt-synchronized-treatment"
        className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
          <div className="space-y-1">
            <h3 id="opt-pht-heading" className="text-lg font-extrabold text-[#0F172A]">
              Penanganan Terpadu (PHT) Setelah Diagnosis Terbukti Benar
            </h3>
            <p className="text-sm text-slate-600">
              Prinsip: monitoring, tindakan mekanis dan sanitasi, dukung pengendalian hayati, lalu kimiawi hanya sebagai opsi terakhir. Kandidat kontak/protektan dipisahkan dari sistemik/penetran.
            </p>
          </div>
          <div className="text-xs font-bold text-[#1B4332] bg-emerald-50 px-3 py-1.5 rounded-lg max-w-full whitespace-normal break-words self-start">
            Sinkron: {activeTreatment.title}
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-[#FDECEC] text-xs sm:text-sm text-[#9B2226] flex items-start gap-2.5">
          <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <strong>Catatan keamanan, dosis &amp; registrasi:</strong> rekomendasi merek dan dosis di bawah disusun sebagai opsi terakhir secara berurutan dari kelas <strong>Konservatif &rarr; Moderat &rarr; Tinggi</strong> berdasarkan literatur PPKS/MPOB dan label umum perkebunan sawit Indonesia. Sebelum aplikasi, wajib cek izin &amp; takaran pada label kemasan resmi, gunakan APD lengkap, patuhi interval panen (PHI), rotasikan kode IRAC/FRAC, serta lindungi serangga penyerbuk (<em>Elaeidobius kamerunicus</em>) dan musuh alami.
          </div>
        </div>

        <article
          key={activeTreatment.optId}
          aria-live="polite"
          data-testid={`opt-treatment-card-${activeTreatment.optId}`}
          className="p-5 rounded-xl bg-[#F8FAFC] border border-slate-200 space-y-4 text-xs sm:text-sm text-slate-700 leading-relaxed"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200">
            <div>
              <div className="flex flex-wrap items-center gap-2">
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
                <span className="text-xs font-semibold text-slate-600">
                  {activeTreatment.chemicalStatus}
                </span>
              </div>
              <h4 className="text-base sm:text-lg font-extrabold text-[#0F172A] mt-0.5">
                {activeTreatment.title}
              </h4>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <p>
              <strong className="text-[#0F172A]">Kapan dianggap terbukti:</strong>{' '}
              <FormattedRichText text={activeTreatment.confirm} />
            </p>
            <p>
              <strong className="text-[#0F172A]">Langkah cepat:</strong>{' '}
              <FormattedRichText text={activeTreatment.quick} />
            </p>
            <p>
              <strong className="text-[#0F172A]">Hayati / biologis (Prioritas 1):</strong>{' '}
              <FormattedRichText
                text={
                  mode === 'simple'
                    ? activeTreatment.bio
                    : activeTreatment.bioDetail || activeTreatment.bio
                }
              />
            </p>
            <p>
              <strong className="text-[#0F172A]">Fisik &amp; mekanis (Prioritas 2):</strong>{' '}
              <FormattedRichText text={activeTreatment.mech} />
            </p>
          </div>

          <div className="pt-4 border-t border-slate-200 space-y-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <strong className="text-sm text-[#9B2226]">
                  Kimiawi (Opsi Terakhir — Urutan Kelas: Konservatif &rarr; Moderat &rarr; Tinggi)
                </strong>
                <span className="text-[11px] font-bold text-slate-600">
                  {mode === 'simple' ? 'Panduan Langsung Mode Petani / Sederhana' : 'Panduan Lengkap + Rotasi MoA'}
                </span>
              </div>
              <p>
                <FormattedRichText text={activeTreatment.chem} />
              </p>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
              {/* Kontak / Protektan / Ingesti */}
              <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
                <div className="border-b border-slate-200 pb-2 space-y-1">
                  <h5 className="text-sm font-extrabold text-[#0F172A]">
                    1. Kontak / Protektan / Ingesti
                  </h5>
                  {activeTreatment.chemContact && (
                    <p className="text-xs text-slate-600 leading-relaxed">
                      <FormattedRichText text={activeTreatment.chemContact} />
                    </p>
                  )}
                </div>

                <div className="space-y-2.5">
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
                        className={`rounded-xl border p-3 space-y-1.5 ${tierStyles.card}`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-extrabold uppercase tracking-wide ${tierStyles.badge}`}
                          >
                            {idx + 1}. Kelas {item.tierLabel}
                          </span>
                          <span className="text-[11px] font-bold text-slate-600 tabular-nums">
                            {item.moaCode}
                          </span>
                        </div>
                        <div className="text-sm font-extrabold text-[#0F172A]">
                          {item.brandName}
                        </div>
                        <div className="text-xs text-slate-700">
                          <strong>Bahan aktif:</strong> {item.activeIngredient}
                        </div>
                        <div className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-xs text-[#0F172A] tabular-nums">
                          <strong>Dosis aplikasi:</strong> {item.dose}
                        </div>
                        <p className="text-xs text-slate-600 leading-relaxed">
                          <strong>Cara pakai:</strong>{' '}
                          <FormattedRichText text={item.applicationMethod} />
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Sistemik / Penetran */}
              <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
                <div className="border-b border-slate-200 pb-2 space-y-1">
                  <h5 className="text-sm font-extrabold text-[#0F172A]">
                    2. Sistemik / Penetran
                  </h5>
                  {activeTreatment.chemSystemic && (
                    <p className="text-xs text-slate-600 leading-relaxed">
                      <FormattedRichText text={activeTreatment.chemSystemic} />
                    </p>
                  )}
                </div>

                <div className="space-y-2.5">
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
                        className={`rounded-xl border p-3 space-y-1.5 ${tierStyles.card}`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-extrabold uppercase tracking-wide ${tierStyles.badge}`}
                          >
                            {idx + 1}. Kelas {item.tierLabel}
                          </span>
                          <span className="text-[11px] font-bold text-slate-600 tabular-nums">
                            {item.moaCode}
                          </span>
                        </div>
                        <div className="text-sm font-extrabold text-[#0F172A]">
                          {item.brandName}
                        </div>
                        <div className="text-xs text-slate-700">
                          <strong>Bahan aktif:</strong> {item.activeIngredient}
                        </div>
                        <div className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-xs text-[#0F172A] tabular-nums">
                          <strong>Dosis aplikasi:</strong> {item.dose}
                        </div>
                        <p className="text-xs text-slate-600 leading-relaxed">
                          <strong>Cara pakai:</strong>{' '}
                          <FormattedRichText text={item.applicationMethod} />
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {activeTreatment.chemCaution && (
              <div className="p-3 rounded-xl bg-[#FDF6E7] border border-[#B58328]/40 text-xs text-[#7A5512] leading-relaxed">
                <strong>Batasan penting:</strong>{' '}
                <FormattedRichText text={activeTreatment.chemCaution} />
              </div>
            )}
            {mode === 'expert' && (
              <>
                <div>
                  <strong className="text-[#0F172A]">Rotasi / MoA (IRAC / FRAC):</strong>{' '}
                  <FormattedRichText text={activeTreatment.moa || activeTreatment.irac} />. Jangan mengulang bahan aktif satu-situs terus-menerus dan jangan memakai produk tanpa label sah pada sawit.
                </div>
                {activeTreatment.sources && (
                  <div>
                    <strong className="text-[#0F172A]">Sumber ringkas:</strong>{' '}
                    <FormattedRichText text={activeTreatment.sources} />
                  </div>
                )}
              </>
            )}
          </div>

          <p>
            <strong className="text-[#0F172A]">Pencegahan:</strong>{' '}
            <FormattedRichText text={activeTreatment.prevent} />
          </p>
          {mode === 'expert' && activeTreatment.evidence && (
            <p className="text-[#1B4332]">
              <strong>Tingkat bukti:</strong>{' '}
              <FormattedRichText text={activeTreatment.evidence} />
            </p>
          )}
        </article>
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

      {/* Scientific Audit & Image Status Notes (after Key Messages) */}
      <section className="bg-white rounded-2xl border border-slate-200 p-5">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="p-4 rounded-xl bg-sky-50 text-xs sm:text-sm text-slate-800 leading-relaxed">
            <strong className="text-sky-950 block mb-1">Audit ilmiah v1.8</strong>
            Daftar OPT diperluas menjadi 13 organisme yang terdokumentasi di Indonesia. Nama penyakit berbasis gejala tidak dianggap sebagai identifikasi patogen. Untuk bercak daun dan busuk pucuk, konfirmasi etiologi diperlukan sebelum memilih fungisida.
          </div>

          <div className="p-4 rounded-xl bg-[#FDF6E7] text-xs sm:text-sm text-[#7A5512] leading-relaxed">
            <strong className="block mb-1">Status lima gambar OPT baru</strong>
            Gambar <em>Curvularia</em>, antraknosa, <em>Tirathaba</em>, tikus dan <em>Rhabdocelus</em> adalah ilustrasi diagnostik realistik untuk membantu pengenalan gejala. Gambar tidak boleh dipakai sebagai bukti tunggal identifikasi spesies atau etiologi.
          </div>
        </div>
      </section>
    </div>
  );
};
