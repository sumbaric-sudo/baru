import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bug,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Image as ImageIcon,
  Leaf,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import type {
  BlockProfile,
  CashbookEntry,
  DiagnosticReport,
  FarmerViewMode,
  FertilizationLog,
  HotspotStatus,
} from '../types/agronomy';
import type { OptConditionId } from '../data/dokterSawitKnowledge';
import {
  evaluateBlockFollowUps,
  resolveDiagnosticDisplay,
  type ScreeningMode,
} from '../utils/diagnosticEngine';
import { getLocalIsoDate } from '../utils/formHelpers';
import { getAllCompressedPhotos, type StoredFieldPhoto } from '../utils/photoStorage';
import { fetchFieldPhotoFromFirestore } from '../firebase/fieldPhotosSync';
import { DefisiensiHaraModule } from './dokter/DefisiensiHaraModule';
import { HamaPenyakitModule } from './dokter/HamaPenyakitModule';
import { HotspotOptMapSection } from './dokter/HotspotOptMapSection';
import { ValidasiLapanganModule } from './dokter/ValidasiLapanganModule';

export type DokterSubTab = 'hara' | 'hama' | 'validasi';

interface DokterSawitViewProps {
  block: BlockProfile;
  farmerMode: FarmerViewMode;
  canAccessExpertMode?: boolean;
  fertilizations: FertilizationLog[];
  diagnostics: DiagnosticReport[];
  onChangeFarmerMode: (mode: FarmerViewMode) => void;
  onSaveDiagnosticReport: (report: Omit<DiagnosticReport, 'id'>) => void;
  onAddBatchDiagnosticReports?: (reports: Array<Omit<DiagnosticReport, 'id'>>) => void;
  onAddCashEntry?: (entry: Omit<CashbookEntry, 'id'>) => void;
  onUpdateFollowUp?: (reportId: string, status: 'pending' | 'completed') => void;
  onUpdateHotspotStatus?: (reportId: string, status: HotspotStatus) => void;
  onDeleteDiagnosticReport?: (reportId: string) => void;
  initialSubTab?: DokterSubTab;
}

export const DokterSawitView: React.FC<DokterSawitViewProps> = ({
  block,
  farmerMode,
  canAccessExpertMode = false,
  fertilizations,
  diagnostics,
  onChangeFarmerMode,
  onSaveDiagnosticReport,
  onAddBatchDiagnosticReports,
  onAddCashEntry,
  onUpdateFollowUp,
  onUpdateHotspotStatus,
  onDeleteDiagnosticReport,
  initialSubTab = 'hara',
}) => {
  const [activeSubTab, setActiveSubTab] = useState<DokterSubTab>(initialSubTab);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [openOptSignal, setOpenOptSignal] = useState<{
    optId: OptConditionId;
    nonce: number;
  } | null>(null);
  const [storedPhotos, setStoredPhotos] = useState<Record<string, StoredFieldPhoto>>({});
  const [cloudLoadingPhotoIds, setCloudLoadingPhotoIds] = useState<Record<string, boolean>>({});
  const [cloudMissingPhotoIds, setCloudMissingPhotoIds] = useState<Record<string, boolean>>({});
  const [lightboxPhoto, setLightboxPhoto] = useState<{
    photo: StoredFieldPhoto;
    title: string;
    date: string;
    coords?: string;
  } | null>(null);

  const screeningMode: ScreeningMode =
    canAccessExpertMode && farmerMode === 'profesional' ? 'expert' : 'simple';

  const handleChangeScreeningMode = (nextMode: ScreeningMode) => {
    if (!canAccessExpertMode) {
      onChangeFarmerMode('sederhana');
      return;
    }
    onChangeFarmerMode(nextMode === 'expert' ? 'profesional' : 'sederhana');
  };

  const blockHasFertHistory = useMemo(
    () => fertilizations.some((f) => f.block_id === block.id),
    [fertilizations, block.id]
  );

  const blockReports = useMemo(
    () =>
      diagnostics
        .filter((d) => d.block_id === block.id)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [diagnostics, block.id]
  );

  const photoSignature = useMemo(
    () =>
      blockReports
        .map((r) => r.photo_id ?? '')
        .filter(Boolean)
        .join(','),
    [blockReports]
  );

  useEffect(() => {
    let cancelled = false;
    if (!photoSignature) {
      setStoredPhotos({});
      setCloudLoadingPhotoIds({});
      setCloudMissingPhotoIds({});
      return;
    }
    const neededIds = Array.from(new Set(photoSignature.split(',').filter(Boolean)));
    void getAllCompressedPhotos()
      .then(async (map) => {
        if (cancelled) return;
        setStoredPhotos(map);

        const missingIds = neededIds.filter((id) => !map[id]);
        if (missingIds.length === 0) return;

        setCloudLoadingPhotoIds((prev) => {
          const next = { ...prev };
          for (const id of missingIds) next[id] = true;
          return next;
        });

        await Promise.all(
          missingIds.slice(0, 20).map(async (pid) => {
            const remote = await fetchFieldPhotoFromFirestore(block.id, pid);
            if (cancelled) return;
            if (remote) {
              setStoredPhotos((prev) => ({ ...prev, [pid]: remote }));
              setCloudMissingPhotoIds((prev) => {
                if (!prev[pid]) return prev;
                const next = { ...prev };
                delete next[pid];
                return next;
              });
            } else {
              setCloudMissingPhotoIds((prev) => ({ ...prev, [pid]: true }));
            }
            setCloudLoadingPhotoIds((prev) => {
              const next = { ...prev };
              delete next[pid];
              return next;
            });
          })
        );
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [photoSignature, block.id]);

  useEffect(() => {
    if (!lightboxPhoto) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxPhoto(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxPhoto]);

  const todayIso = getLocalIsoDate();
  const followUpItems = useMemo(
    () => evaluateBlockFollowUps(diagnostics, block.id, todayIso),
    [diagnostics, block.id, todayIso]
  );

  const activeHamaReminders = useMemo(
    () =>
      followUpItems.filter(
        (item) =>
          item.urgency !== 'completed' &&
          (item.report.source_module === 'hama' || Boolean(item.report.applied_moa_code))
      ),
    [followUpItems]
  );

  const followUpStatusById = useMemo(() => {
    const map = new Map<string, (typeof followUpItems)[number]>();
    followUpItems.forEach((item) => map.set(item.report.id, item));
    return map;
  }, [followUpItems]);

  const subTabs: Array<{
    id: DokterSubTab;
    label: string;
    icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
  }> = [
    { id: 'hara', label: 'Defisiensi Hara', icon: Leaf },
    { id: 'hama', label: 'Hama & Penyakit', icon: Bug },
    { id: 'validasi', label: 'Validasi Lapangan', icon: ClipboardCheck },
  ];

  const formatUrgencyBadge = (urgency: (typeof followUpItems)[number]['urgency'], daysRemaining: number | null) => {
    if (urgency === 'completed') {
      return {
        label: 'Sudah Dicek Ulang',
        cls: 'bg-emerald-50 text-[#1B4332] border-emerald-200',
      };
    }
    if (urgency === 'overdue') {
      const lateDays = Math.abs(daysRemaining ?? 1);
      return {
        label: `Terlewat ${lateDays} hari`,
        cls: 'bg-[#FDECEC] text-[#9B2226] border-[#9B2226]/40',
      };
    }
    if (urgency === 'due_today') {
      return {
        label: 'Jatuh Tempo Hari Ini',
        cls: 'bg-[#FDF6E7] text-[#7A5512] border-[#B58328]/50',
      };
    }
    if (urgency === 'upcoming_soon') {
      return {
        label: `${daysRemaining} hari lagi`,
        cls: 'bg-[#FDF6E7] text-[#7A5512] border-[#B58328]/40',
      };
    }
    return {
      label: daysRemaining !== null ? `Cek ${daysRemaining} hari lagi` : 'Terjadwal',
      cls: 'bg-slate-100 text-slate-700 border-slate-200',
    };
  };

  return (
    <div className="space-y-6">
      {/* Header & 3 Sub-Tabs Navigation */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#0F172A]">
            Dokter Sawit — Klinik Skrining &amp; Validasi Lapangan
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            {block.farmer_name} · {block.block_name}
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Modul Dokter Sawit"
          className="flex w-full lg:w-auto overflow-x-auto bg-white border border-slate-300 rounded-xl p-1 gap-1 self-start lg:self-auto"
        >
          {subTabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeSubTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveSubTab(tab.id)}
                className={`min-h-[44px] px-3.5 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-bold flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-[#1B4332] text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden={true} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Active 7-14 Day OPT Follow-Up & Chemical Rotation Reminder */}
      {activeHamaReminders.length > 0 && (
        <section
          aria-label="Pengingat Cek Ulang OPT dan Rotasi Bahan Aktif"
          data-testid="dokter-followup-reminder"
          className="rounded-2xl border border-[#B58328]/45 bg-[#FDF6E7]/85 p-4 sm:p-5 space-y-3"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-extrabold text-[#7A5512]">
              <CalendarClock className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                Pengingat Cek Ulang OPT (7–14 Hari) &amp; Rotasi Bahan Aktif — {block.block_name}
              </span>
            </div>
            <span className="text-xs font-bold text-[#7A5512] tabular-nums">
              {activeHamaReminders.length} jadwal pantau aktif
            </span>
          </div>

          <div className="space-y-2">
            {activeHamaReminders.slice(0, 3).map((item) => {
              const badge = formatUrgencyBadge(item.urgency, item.daysRemaining);
              return (
                <div
                  key={item.report.id}
                  className="rounded-xl bg-white border border-slate-200 p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3"
                >
                  <div className="space-y-1 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-extrabold text-[#0F172A]">
                        {item.title}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-md border text-[11px] font-bold tabular-nums ${badge.cls}`}
                      >
                        {badge.label}
                      </span>
                    </div>
                    <div className="text-slate-600 tabular-nums">
                      Catat: <strong>{item.report.date}</strong> · Jadwal pantau ulang:{' '}
                      <strong className="text-[#0F172A]">{item.report.recheck_date}</strong>
                      {item.report.follow_up_days ? ` (${item.report.follow_up_days} hari)` : ''}
                    </div>
                    {item.report.applied_chemical_brand && (
                      <div className="text-slate-700 flex items-center gap-1.5 flex-wrap">
                        <AlertTriangle
                          className="w-3.5 h-3.5 text-[#B58328] shrink-0"
                          aria-hidden="true"
                        />
                        <span>
                          Aplikasi terakhir: <strong>{item.report.applied_chemical_brand}</strong>
                          {item.report.applied_moa_code
                            ? ` (${item.report.applied_moa_code}) — hindari memakai golongan ini berturut-turut.`
                            : '.'}
                        </span>
                      </div>
                    )}
                  </div>

                  {onUpdateFollowUp && (
                    <button
                      type="button"
                      onClick={() => onUpdateFollowUp(item.report.id, 'completed')}
                      className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#1B4332] hover:bg-[#2D6A4F] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shrink-0 transition-colors"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Tandai Sudah Dicek</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Active Sub-Module (Strictly 3 Modules Only) */}
      <div role="tabpanel">
        {activeSubTab === 'hara' && (
          <DefisiensiHaraModule
            block={block}
            mode={screeningMode}
            canAccessExpertMode={canAccessExpertMode}
            hasFertHistory12m={blockHasFertHistory}
            onChangeMode={handleChangeScreeningMode}
            onCrossCheckOpt={() => setActiveSubTab('hama')}
            onSaveDiagnosticReport={onSaveDiagnosticReport}
          />
        )}

        {activeSubTab === 'hama' && (
          <HamaPenyakitModule
            block={block}
            mode={screeningMode}
            canAccessExpertMode={canAccessExpertMode}
            hasFertHistory12m={blockHasFertHistory}
            diagnostics={diagnostics}
            openOptSignal={openOptSignal}
            onChangeMode={handleChangeScreeningMode}
            onSaveDiagnosticReport={onSaveDiagnosticReport}
            onAddCashEntry={onAddCashEntry}
          />
        )}

        {activeSubTab === 'validasi' && (
          <div className="space-y-6">
            <HotspotOptMapSection
              block={block}
              diagnostics={diagnostics}
              onUpdateHotspotStatus={onUpdateHotspotStatus}
              onAddBatchReports={onAddBatchDiagnosticReports}
              onQuickOpenChronicOpt={(optCode) => {
                setActiveSubTab('hama');
                setOpenOptSignal({ optId: optCode, nonce: Date.now() });
              }}
            />
            <ValidasiLapanganModule />
          </div>
        )}
      </div>

      {/* Integrated Block Field Log History (from App Store) */}
      <section className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
          <h2 className="text-base font-extrabold text-[#0F172A]">
            Riwayat Field Log Blok — {block.block_name}
          </h2>
          <span className="text-xs font-semibold text-slate-600 tabular-nums">
            {blockReports.length} laporan
          </span>
        </div>

        {blockReports.length === 0 ? (
          <div className="p-5 text-sm text-slate-600 text-center">
            Belum ada laporan skrining tersimpan untuk blok ini. Gunakan menu simpan pada modul Defisiensi Hara atau Hama &amp; Penyakit untuk mencatat ke Field Log.
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {blockReports.map((rep) => {
              const disp = resolveDiagnosticDisplay(rep);
              const followInfo = followUpStatusById.get(rep.id);
              const isCompleted = rep.follow_up_status === 'completed';
              const badge = followInfo
                ? formatUrgencyBadge(followInfo.urgency, followInfo.daysRemaining)
                : null;

              return (
                <div key={rep.id} className="px-5 py-3.5 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-[#0F172A]">
                        {disp.title}
                      </span>
                      {badge && (rep.source_module === 'hama' || rep.applied_moa_code || isCompleted) && (
                        <span
                          className={`px-2 py-0.5 rounded-md border text-[11px] font-bold tabular-nums ${badge.cls}`}
                        >
                          {badge.label}
                        </span>
                      )}
                    </div>
                    <span
                      className={`text-xs font-extrabold tabular-nums ${
                        rep.gate_tier === 'VERIFIED_FIELD_SCREENING'
                          ? 'text-[#1B4332]'
                          : rep.gate_tier === 'PROVISIONAL_HYPOTHESIS'
                            ? 'text-[#B58328]'
                            : 'text-[#9B2226]'
                      }`}
                    >
                      {rep.gate_tier === 'VERIFIED_FIELD_SCREENING'
                        ? 'Terverifikasi'
                        : rep.gate_tier === 'PROVISIONAL_HYPOTHESIS'
                          ? 'Terduga / Skrining'
                          : 'Observasi Awal'}{' '}
                      ({rep.evidence_score}%)
                    </span>
                  </div>

                  <div className="text-xs text-slate-600 tabular-nums flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span>
                        Tgl: {rep.date} · Cek ulang: <strong>{rep.recheck_date}</strong>
                        {rep.follow_up_days ? ` (${rep.follow_up_days} hr)` : ''}
                        {rep.photo_coords ? ` · GPS: ${rep.photo_coords}` : ''}
                      </span>
                      {rep.hotspot_row && rep.hotspot_palm && (
                        <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 font-bold text-[#0F172A]">
                          Baris {rep.hotspot_row} · Pokok {rep.hotspot_palm}
                        </span>
                      )}
                      {rep.hotspot_status && (
                        <span
                          className={`px-2 py-0.5 rounded border text-[11px] font-bold ${
                            rep.hotspot_status === 'controlled'
                              ? 'bg-emerald-50 border-[#2D6A4F]/40 text-[#1B4332]'
                              : rep.hotspot_status === 'treated'
                                ? 'bg-[#FDF6E7] border-[#B58328]/45 text-[#7A5512]'
                                : 'bg-[#FDECEC] border-[#9B2226]/45 text-[#9B2226]'
                          }`}
                        >
                          {rep.hotspot_status === 'controlled'
                            ? 'Hotspot Terkendali'
                            : rep.hotspot_status === 'treated'
                              ? 'Hotspot Ditangani'
                              : 'Hotspot Aktif'}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {onUpdateFollowUp && (rep.source_module === 'hama' || rep.applied_moa_code || isCompleted) && (
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateFollowUp(rep.id, isCompleted ? 'pending' : 'completed')
                          }
                          className={`min-h-[34px] px-2.5 py-1 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1 transition-colors ${
                            isCompleted
                              ? 'border-slate-300 bg-white hover:bg-slate-50 text-slate-700'
                              : 'border-[#2D6A4F]/40 bg-emerald-50/70 hover:bg-emerald-100/70 text-[#1B4332]'
                          }`}
                        >
                          {isCompleted ? (
                            <>
                              <RotateCcw className="w-3 h-3 shrink-0" aria-hidden="true" />
                              <span>Aktifkan Ulang</span>
                            </>
                          ) : (
                            <>
                              <CheckCircle2 className="w-3 h-3 shrink-0" aria-hidden="true" />
                              <span>Tandai Sudah Dicek</span>
                            </>
                          )}
                        </button>
                      )}

                      {onDeleteDiagnosticReport && (
                        confirmDeleteId === rep.id ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="min-h-[34px] px-2 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-[11px] font-bold text-slate-700"
                            >
                              Batal
                            </button>
                            <button
                              type="button"
                              data-testid={`confirm-delete-diag-${rep.id}`}
                              onClick={() => {
                                onDeleteDiagnosticReport(rep.id);
                                setConfirmDeleteId(null);
                              }}
                              className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#9B2226] hover:bg-red-800 text-white text-[11px] font-bold inline-flex items-center gap-1"
                            >
                              <Trash2 className="w-3 h-3 shrink-0" aria-hidden="true" />
                              <span>Hapus</span>
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(rep.id)}
                            aria-label={`Hapus laporan ${disp.title} (${rep.date})`}
                            className="min-h-[34px] px-2.5 py-1 rounded-lg border border-[#9B2226]/35 bg-white hover:bg-[#FDECEC] text-[11px] font-bold text-[#9B2226] inline-flex items-center gap-1 transition-colors"
                          >
                            <Trash2 className="w-3 h-3 shrink-0" aria-hidden="true" />
                            <span>Hapus</span>
                          </button>
                        )
                      )}
                    </div>
                  </div>

                  {(rep.applied_chemical_brand || rep.applied_tank_summary) && (
                    <div className="text-xs text-slate-700 bg-[#F8FAFC] border border-slate-200 rounded-lg px-2.5 py-1.5">
                      {rep.applied_chemical_brand && (
                        <span>
                          Produk: <strong>{rep.applied_chemical_brand}</strong>
                          {rep.applied_moa_code ? ` (${rep.applied_moa_code})` : ''}
                        </span>
                      )}
                      {rep.applied_tank_summary && (
                        <span>
                          {rep.applied_chemical_brand ? ' · ' : ''}
                          Takaran: {rep.applied_tank_summary}
                        </span>
                      )}
                    </div>
                  )}

                  {rep.photo_id && (
                    (() => {
                      const savedPhoto = storedPhotos[rep.photo_id];
                      if (savedPhoto) {
                        return (
                          <div className="pt-1 flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() =>
                                setLightboxPhoto({
                                  photo: savedPhoto,
                                  title: disp.title,
                                  date: rep.date,
                                  coords: rep.photo_coords,
                                })
                              }
                              aria-label={`Lihat foto dokumentasi ${disp.title} (${rep.date})`}
                              className="group relative w-16 h-16 rounded-xl overflow-hidden border border-slate-200 hover:border-[#1B4332] shrink-0 transition-colors"
                            >
                              <img
                                src={savedPhoto.dataUrl}
                                alt={`Dokumentasi ${disp.title} (${rep.date})`}
                                className="w-full h-full object-cover"
                              />
                            </button>
                            <div className="text-[11px] text-slate-600 space-y-0.5 min-w-0">
                              <div className="font-bold text-[#1B4332] flex items-center gap-1">
                                <ImageIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                <span>Foto lapangan tersedia (perangkat &amp; cloud)</span>
                              </div>
                              <div className="truncate">
                                {savedPhoto.originalName} ({Math.max(1, Math.round(savedPhoto.sizeBytes / 1024))} KB) — ketuk gambar untuk perbesar
                              </div>
                            </div>
                          </div>
                        );
                      }
                      if (cloudLoadingPhotoIds[rep.photo_id]) {
                        return (
                          <div className="text-[11px] text-[#1B4332] flex items-center gap-1.5 pt-0.5 font-semibold">
                            <ImageIcon className="w-3.5 h-3.5 shrink-0 animate-pulse" aria-hidden="true" />
                            <span>Memuat foto lapangan dari cloud...</span>
                          </div>
                        );
                      }
                      return (
                        <div className="text-[11px] text-slate-500 flex items-center gap-1.5 pt-0.5">
                          <ImageIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>
                            {cloudMissingPhotoIds[rep.photo_id]
                              ? `Foto belum ditemukan di cloud (tersimpan di perangkat asal · ID: ${rep.photo_id.slice(0, 18)})`
                              : `Foto dokumentasi tercatat (ID: ${rep.photo_id.slice(0, 18)})`}
                          </span>
                        </div>
                      );
                    })()
                  )}

                  {rep.notes && <p className="text-xs text-slate-700">{rep.notes}</p>}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {lightboxPhoto && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="field-photo-lightbox-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setLightboxPhoto(null);
          }}
          className="fixed inset-0 z-50 bg-slate-900/75 backdrop-blur-[2px] flex items-center justify-center p-4"
        >
          <div className="bg-white w-full max-w-2xl rounded-2xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h3 id="field-photo-lightbox-title" className="text-base font-extrabold text-[#0F172A] truncate">
                  {lightboxPhoto.title}
                </h3>
                <div className="text-xs text-slate-600 tabular-nums">
                  {lightboxPhoto.date}
                  {lightboxPhoto.coords ? ` · GPS: ${lightboxPhoto.coords}` : ''}
                  {` · ${Math.max(1, Math.round(lightboxPhoto.photo.sizeBytes / 1024))} KB`}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setLightboxPhoto(null)}
                aria-label="Tutup pratinjau foto lapangan"
                className="min-h-[42px] min-w-[42px] rounded-xl border border-slate-200 hover:bg-slate-100 flex items-center justify-center text-slate-700 shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <div className="p-4 bg-slate-950/90 flex items-center justify-center overflow-auto">
              <img
                src={lightboxPhoto.photo.dataUrl}
                alt={`Foto lapangan ${lightboxPhoto.title}`}
                className="max-h-[70vh] w-auto rounded-lg object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
