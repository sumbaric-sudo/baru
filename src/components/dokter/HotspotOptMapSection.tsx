import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Compass,
  Download,
  Grid3X3,
  History,
  Layers,
  MapPin,
  Printer,
  ShieldAlert,
  Wrench,
  X,
} from 'lucide-react';
import type { BlockProfile, DiagnosticReport, HotspotStatus } from '../../types/agronomy';
import { addDaysToIsoDate } from '../../utils/agronomyEngine';
import { getLocalIsoDate, isValidIsoDate } from '../../utils/formHelpers';
import {
  buildBlockHotspotAnalysis,
  CHRONIC_OPT_FILTER_OPTIONS,
  generateHotspotMapCsv,
  generateHotspotMapPrintableHtml,
  parseBatchHotspotLines,
  type HotspotGridPin,
} from '../../utils/hotspotMapEngine';

interface HotspotOptMapSectionProps {
  block: BlockProfile;
  diagnostics: DiagnosticReport[];
  onUpdateHotspotStatus?: (reportId: string, status: HotspotStatus) => void;
  onAddBatchReports?: (reports: Array<Omit<DiagnosticReport, 'id'>>) => void;
  onQuickOpenChronicOpt?: (optCode: 'ganoderma' | 'layu_fusarium' | 'rayap') => void;
}

const STATUS_META: Record<
  HotspotStatus,
  {
    label: string;
    shortCode: string;
    cellCls: string;
    badgeCls: string;
  }
> = {
  active: {
    label: 'Aktif Menular',
    shortCode: 'AKT',
    cellCls: 'bg-[#FDECEC] border-[#9B2226] text-[#9B2226] hover:bg-red-100',
    badgeCls: 'bg-[#FDECEC] border-[#9B2226]/50 text-[#9B2226]',
  },
  treated: {
    label: 'Dalam Penanganan',
    shortCode: 'RAWAT',
    cellCls: 'bg-[#FDF6E7] border-[#B58328] text-[#7A5512] hover:bg-amber-100',
    badgeCls: 'bg-[#FDF6E7] border-[#B58328]/50 text-[#7A5512]',
  },
  controlled: {
    label: 'Terkendali / Sanitasi',
    shortCode: 'AMAN',
    cellCls: 'bg-emerald-50 border-[#2D6A4F] text-[#1B4332] hover:bg-emerald-100',
    badgeCls: 'bg-emerald-50 border-[#2D6A4F]/40 text-[#1B4332]',
  },
};

function getOptShortCode(optCode: string): string {
  if (optCode === 'ganoderma') return 'GAN';
  if (optCode === 'layu_fusarium') return 'FUS';
  if (optCode === 'rayap') return 'RAY';
  return optCode.slice(0, 3).toUpperCase();
}

export const HotspotOptMapSection: React.FC<HotspotOptMapSectionProps> = ({
  block,
  diagnostics,
  onUpdateHotspotStatus,
  onAddBatchReports,
  onQuickOpenChronicOpt,
}) => {
  const [optFilter, setOptFilter] = useState<string>('ALL');
  const [selectedMonth, setSelectedMonth] = useState<string>('');
  const [selectedCellKey, setSelectedCellKey] = useState<string | null>(null);
  const [mapNotice, setMapNotice] = useState<string>('');

  // Batch census modal state
  const [batchModalOpen, setBatchModalOpen] = useState(false);
  const [batchOptCode, setBatchOptCode] = useState<'ganoderma' | 'layu_fusarium' | 'rayap'>('ganoderma');
  const [batchStatus, setBatchStatus] = useState<HotspotStatus>('active');
  const [batchDate, setBatchDate] = useState<string>(() => getLocalIsoDate());
  const [batchLinesText, setBatchLinesText] = useState<string>('');
  const [batchNotes, setBatchNotes] = useState<string>('');
  const [batchError, setBatchError] = useState<string>('');

  const analysis = useMemo(
    () =>
      buildBlockHotspotAnalysis(diagnostics, block.id, {
        optFilter,
        upToMonth: selectedMonth || undefined,
      }),
    [diagnostics, block.id, optFilter, selectedMonth]
  );

  // Reset block/filter selection cleanly
  useEffect(() => {
    setSelectedMonth('');
    setSelectedCellKey(null);
    setMapNotice('');
  }, [block.id]);

  useEffect(() => {
    if (!mapNotice) return;
    const t = window.setTimeout(() => setMapNotice(''), 6000);
    return () => window.clearTimeout(t);
  }, [mapNotice]);

  useEffect(() => {
    if (!batchModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setBatchModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [batchModalOpen]);

  // Auto-select the first active or latest mapped cell for immediate inspection
  useEffect(() => {
    if (selectedCellKey && analysis.gridPinByKey[selectedCellKey]) return;
    const firstActive =
      analysis.gridPins.find((p) => p.status === 'active') ?? analysis.gridPins[0] ?? null;
    setSelectedCellKey(firstActive ? firstActive.key : null);
  }, [analysis.gridPins, analysis.gridPinByKey, selectedCellKey]);

  const activePin: HotspotGridPin | null = selectedCellKey
    ? analysis.gridPinByKey[selectedCellKey] ?? null
    : null;

  const effectiveMonth = analysis.selectedMonth;
  const activeMonthIndex = analysis.availableMonths.indexOf(effectiveMonth);

  const parsedBatch = useMemo(() => parseBatchHotspotLines(batchLinesText), [batchLinesText]);

  const triggerBlobDownload = (content: string, filename: string, mimeType: string) => {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleDownloadCsv = () => {
    const csv = generateHotspotMapCsv(block, analysis);
    const safeSlug = block.block_name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40) || 'blok';
    triggerBlobDownload(
      csv,
      `peta-hotspot-opt-${safeSlug}-${effectiveMonth || getLocalIsoDate()}.csv`,
      'text/csv;charset=utf-8'
    );
    setMapNotice('Berkas CSV peta sebaran Baris × Pokok berhasil diunduh.');
  };

  const handleDownloadPrintableGrid = () => {
    const html = generateHotspotMapPrintableHtml(block, analysis);
    const safeSlug = block.block_name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40) || 'blok';
    triggerBlobDownload(
      html,
      `peta-cetak-hotspot-${safeSlug}-${effectiveMonth || getLocalIsoDate()}.html`,
      'text/html;charset=utf-8'
    );
    setMapNotice('Peta grid siap cetak (.html) berhasil diunduh — buka berkas untuk dicetak/simpan PDF.');
  };

  const handleSubmitBatchCensus = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onAddBatchReports) return;
    setBatchError('');

    if (!isValidIsoDate(batchDate)) {
      setBatchError('Tanggal sensus tidak valid.');
      return;
    }
    if (parsedBatch.entries.length === 0) {
      setBatchError('Masukkan minimal 1 baris × pokok valid dengan format "NoBaris: 1-5, 8".');
      return;
    }

    const optTitle =
      batchOptCode === 'ganoderma'
        ? 'Busuk Pangkal Batang (Ganoderma boninense)'
        : batchOptCode === 'layu_fusarium'
          ? 'Layu Fusarium (Fusarium oxysporum)'
          : 'Serangan Rayap (Coptotermes curvignathus)';
    const symptom = batchOptCode === 'ganoderma' ? 'ganoderma_bsr' : 'oryctes_v_cut';
    const zone = batchOptCode === 'layu_fusarium' ? 'middle_fronds' : 'trunk_base_roots';
    const recheckDate = addDaysToIsoDate(batchDate, 14);
    const cleanNotes = batchNotes.trim().slice(0, 500) || undefined;

    const batchReports: Array<Omit<DiagnosticReport, 'id'>> = parsedBatch.entries.map((entry) => ({
      block_id: block.id,
      date: batchDate,
      zone,
      symptom,
      spread_pattern: 'clustered',
      has_gps_photo: false,
      has_fertilizer_history_12m: true,
      differential_checks_verified: ['sensus_massal_hotspot'],
      evidence_score: 85,
      gate_tier: 'VERIFIED_FIELD_SCREENING',
      recheck_date: recheckDate,
      notes: cleanNotes,
      source_module: 'hama',
      condition_code: batchOptCode,
      condition_title: optTitle,
      severity_level: 'critical',
      follow_up_days: 14,
      follow_up_status: 'pending',
      hotspot_row: entry.row,
      hotspot_palm: entry.palm,
      hotspot_status: batchStatus,
    }));

    onAddBatchReports(batchReports);
    setBatchModalOpen(false);
    setBatchNotes('');
    setMapNotice(`${batchReports.length} titik sensus ${optTitle} berhasil ditambahkan ke Peta Hotspot.`);
  };

  return (
    <section
      aria-label="Pemetaan Titik Pokok Terserang OPT Kronis"
      data-testid="hotspot-opt-map-section"
      className="bg-white rounded-2xl border-[1.5px] border-[#CBD5E1] p-5 space-y-5"
    >
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 border-b border-slate-200 pb-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#1B4332] uppercase tracking-wide">
            <Grid3X3 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Peta Lahan Offline (Tanpa Sinyal) + GPS Satelit</span>
          </div>
          <h3 className="text-lg sm:text-xl font-extrabold text-[#0F172A]">
            Pemetaan Titik Pokok Terserang (Hotspot OPT Kronis) — {block.block_name}
          </h3>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed max-w-3xl">
            Lacak persebaran <strong>Ganoderma</strong>, <strong>Layu Fusarium</strong>, dan{' '}
            <strong>Rayap</strong> berdasarkan nomor <strong>Baris &amp; Pokok</strong> secara
            100% offline di bawah kanopi, dilengkapi perbandingan kumulatif bulan ke bulan untuk
            melihat apakah penularan ke pokok tetangga berhasil dicegah.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onAddBatchReports && (
            <button
              type="button"
              onClick={() => {
                setBatchDate(getLocalIsoDate());
                setBatchError('');
                setBatchModalOpen(true);
              }}
              className="min-h-[40px] px-3 py-1.5 rounded-xl bg-[#1B4332] hover:bg-[#2D6A4F] text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <Layers className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Input Massal Sensus</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleDownloadCsv}
            disabled={analysis.stats.totalMappedPalms === 0}
            className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-45 text-[#0F172A] text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
          >
            <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Unduh CSV</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadPrintableGrid}
            disabled={analysis.stats.totalMappedPalms === 0}
            className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[#1B4332]/40 bg-emerald-50/70 hover:bg-emerald-100 disabled:opacity-45 text-[#1B4332] text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
          >
            <Printer className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Unduh Peta Cetak</span>
          </button>
          {onQuickOpenChronicOpt && (
            <>
              <button
                type="button"
                onClick={() => onQuickOpenChronicOpt('ganoderma')}
                className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-[#0F172A] text-xs font-bold whitespace-nowrap transition-colors"
              >
                + Tandai Ganoderma
              </button>
              <button
                type="button"
                onClick={() => onQuickOpenChronicOpt('layu_fusarium')}
                className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-[#0F172A] text-xs font-bold whitespace-nowrap transition-colors"
              >
                + Tandai Layu Fusarium
              </button>
              <button
                type="button"
                onClick={() => onQuickOpenChronicOpt('rayap')}
                className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-[#0F172A] text-xs font-bold whitespace-nowrap transition-colors"
              >
                + Tandai Rayap
              </button>
            </>
          )}
        </div>
      </div>

      {mapNotice && (
        <div
          role="status"
          className="rounded-xl bg-emerald-50 border border-[#2D6A4F]/40 px-4 py-2.5 flex items-center gap-2 text-xs font-bold text-[#1B4332]"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{mapNotice}</span>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 tabular-nums">
        <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-slate-200">
          <div className="text-[11px] font-bold text-slate-600 uppercase">
            Titik Pokok Terpetakan
          </div>
          <div className="text-2xl font-extrabold text-[#0F172A] mt-1">
            {analysis.stats.totalMappedPalms}
          </div>
          <div className="text-xs text-slate-600 mt-0.5">
            +{analysis.stats.newInSelectedMonth} baru di bulan{' '}
            {effectiveMonth || 'ini'}
          </div>
        </div>

        <div
          className={`p-3.5 rounded-xl border ${
            analysis.stats.activeCount > 0
              ? 'bg-[#FDECEC] border-[#9B2226]/50 text-[#9B2226]'
              : 'bg-[#F8FAFC] border-slate-200 text-[#0F172A]'
          }`}
        >
          <div className="text-[11px] font-bold uppercase">Aktif Menular</div>
          <div className="text-2xl font-extrabold mt-1">{analysis.stats.activeCount}</div>
          <div className="text-xs mt-0.5 opacity-90">
            {analysis.stats.neighborClusterPairs > 0
              ? `${analysis.stats.neighborClusterPairs} pasang klaster berdekatan`
              : 'Belum ada klaster menempel'}
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-emerald-50/60 border border-emerald-200 text-[#1B4332]">
          <div className="text-[11px] font-bold uppercase">Terkendali / Dirawat</div>
          <div className="text-2xl font-extrabold mt-1">
            {analysis.stats.controlledCount} / {analysis.stats.treatedCount}
          </div>
          <div className="text-xs mt-0.5">
            {analysis.stats.controlledCount} terkendali · {analysis.stats.treatedCount} dirawat
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-[#FDF6E7] border border-[#B58328]/45 text-[#7A5512]">
          <div className="text-[11px] font-bold uppercase">Tetangga Terancam (8-Arah)</div>
          <div className="text-2xl font-extrabold mt-1">
            {analysis.stats.adjacentRiskCount}
          </div>
          <div className="text-xs mt-0.5">
            Pokok sehat di sebelah titik aktif/dirawat
          </div>
        </div>
      </div>

      {/* Filters & Month-by-Month Timeline */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-[#F8FAFC] border border-slate-200 rounded-xl p-3.5">
        <div
          role="group"
          aria-label="Filter OPT Kronis Hotspot"
          className="flex flex-wrap items-center gap-1.5"
        >
          {CHRONIC_OPT_FILTER_OPTIONS.map((opt) => {
            const active = optFilter === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setOptFilter(opt.id)}
                aria-pressed={active}
                className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  active
                    ? 'bg-[#1B4332] text-white'
                    : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        {analysis.availableMonths.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <label
              htmlFor="hotspot-month-timeline"
              className="text-xs font-bold text-[#0F172A] inline-flex items-center gap-1.5"
            >
              <History className="w-3.5 h-3.5 text-[#1B4332]" aria-hidden="true" />
              <span>Kumulatif s.d. Bulan:</span>
            </label>
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Bulan sebelumnya"
                disabled={activeMonthIndex <= 0}
                onClick={() => {
                  if (activeMonthIndex > 0) {
                    setSelectedMonth(analysis.availableMonths[activeMonthIndex - 1]);
                  }
                }}
                className="min-h-[36px] px-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-40 text-xs font-bold"
              >
                &larr;
              </button>
              <select
                id="hotspot-month-timeline"
                value={effectiveMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="min-h-[36px] px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-xs font-bold text-[#0F172A] tabular-nums"
              >
                {analysis.availableMonths.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
              <button
                type="button"
                aria-label="Bulan berikutnya"
                disabled={
                  activeMonthIndex < 0 ||
                  activeMonthIndex >= analysis.availableMonths.length - 1
                }
                onClick={() => {
                  if (
                    activeMonthIndex >= 0 &&
                    activeMonthIndex < analysis.availableMonths.length - 1
                  ) {
                    setSelectedMonth(analysis.availableMonths[activeMonthIndex + 1]);
                  }
                }}
                className="min-h-[36px] px-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-40 text-xs font-bold"
              >
                &rarr;
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Interactive Grid + Inspector */}
      {analysis.stats.totalMappedPalms === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-[#F8FAFC] p-6 text-center space-y-3">
          <div className="text-sm font-bold text-[#0F172A]">
            Belum ada titik Baris × Pokok atau GPS hotspot yang ditandai untuk blok ini.
          </div>
          <p className="text-xs text-slate-600 max-w-xl mx-auto leading-relaxed">
            Saat membuka tombol <strong>Diagnosis</strong> pada kartu OPT (terutama{' '}
            <strong>Ganoderma</strong>, <strong>Layu Fusarium</strong>, atau <strong>Rayap</strong>),
            isi nomor <strong>Baris &amp; Pokok</strong> (atau kunci GPS satelit HP) agar lokasi
            serangan muncul di peta ini dan bisa dipantau penyebarannya dari bulan ke bulan.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* Matrix Grid */}
          <div className="xl:col-span-7 space-y-3">
            <div className="overflow-x-auto rounded-xl border border-slate-200 bg-[#F8FAFC] p-3">
              <table className="border-separate border-spacing-1.5 text-center text-xs tabular-nums">
                <thead>
                  <tr>
                    <th className="px-2 py-1 text-[11px] font-extrabold text-slate-600 text-left whitespace-nowrap">
                      Baris \ Pokok
                    </th>
                    {analysis.palmIndices.map((palmNo) => (
                      <th
                        key={`col-${palmNo}`}
                        className="px-2 py-1 text-[11px] font-bold text-slate-600 min-w-[48px]"
                      >
                        P{palmNo}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {analysis.rowIndices.map((rowNo) => (
                    <tr key={`row-${rowNo}`}>
                      <th className="px-2 py-1 text-[11px] font-extrabold text-[#0F172A] text-left whitespace-nowrap">
                        Baris {rowNo}
                      </th>
                      {analysis.palmIndices.map((palmNo) => {
                        const cellKey = `${rowNo}-${palmNo}`;
                        const pin = analysis.gridPinByKey[cellKey];
                        const isAdjacentRisk = !pin && analysis.adjacentRiskKeys.has(cellKey);
                        const isSelected = selectedCellKey === cellKey;

                        if (pin) {
                          const meta = STATUS_META[pin.status];
                          return (
                            <td key={cellKey}>
                              <button
                                type="button"
                                onClick={() => setSelectedCellKey(cellKey)}
                                aria-label={`Baris ${rowNo} Pokok ${palmNo}: ${pin.optTitle} - ${meta.label}`}
                                aria-pressed={isSelected}
                                className={`w-full min-w-[48px] min-h-[46px] px-1.5 py-1 rounded-lg border-2 font-extrabold flex flex-col items-center justify-center leading-tight transition-all ${
                                  meta.cellCls
                                } ${isSelected ? 'ring-2 ring-offset-1 ring-[#0F172A]' : ''}`}
                              >
                                <span className="text-[10px]">
                                  {getOptShortCode(pin.optCode)}
                                </span>
                                <span className="text-[9px] font-bold opacity-90">
                                  {meta.shortCode}
                                </span>
                              </button>
                            </td>
                          );
                        }

                        if (isAdjacentRisk) {
                          return (
                            <td key={cellKey}>
                              <div
                                title={`Baris ${rowNo} Pokok ${palmNo}: Pokok tetangga berisiko penularan`}
                                className="w-full min-w-[48px] min-h-[46px] rounded-lg border border-dashed border-[#B58328] bg-[#FDF6E7]/70 text-[#7A5512] flex flex-col items-center justify-center text-[10px] font-bold"
                              >
                                <span>!</span>
                                <span className="text-[9px]">Pantau</span>
                              </div>
                            </td>
                          );
                        }

                        return (
                          <td key={cellKey}>
                            <div
                              aria-hidden="true"
                              className="w-full min-w-[48px] min-h-[46px] rounded-lg border border-slate-200/80 bg-white text-slate-300 flex items-center justify-center text-[11px]"
                            >
                              ·
                            </div>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Grid Legend */}
            <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold text-slate-700">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3.5 h-3.5 rounded bg-[#FDECEC] border-2 border-[#9B2226] inline-block" />
                Aktif Menular (GAN/FUS/RAY)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3.5 h-3.5 rounded bg-[#FDF6E7] border-2 border-[#B58328] inline-block" />
                Dalam Penanganan
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3.5 h-3.5 rounded bg-emerald-50 border-2 border-[#2D6A4F] inline-block" />
                Terkendali
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3.5 h-3.5 rounded bg-[#FDF6E7] border border-dashed border-[#B58328] inline-block" />
                Tetangga Berisiko (Parit Isolasi / Trichoderma)
              </span>
            </div>
          </div>

          {/* Selected Pin Details + Status Control */}
          <div className="xl:col-span-5 space-y-4">
            {activePin ? (
              <div
                data-testid="hotspot-pin-inspector"
                className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-extrabold text-[#1B4332] tabular-nums">
                      Titik Baris {activePin.row} · Pokok {activePin.palm}
                    </div>
                    <h4 className="text-base font-extrabold text-[#0F172A] mt-0.5">
                      {activePin.optTitle}
                    </h4>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-lg border text-[11px] font-extrabold ${
                      STATUS_META[activePin.status].badgeCls
                    }`}
                  >
                    {STATUS_META[activePin.status].label}
                  </span>
                </div>

                <div className="text-xs text-slate-600 space-y-1 tabular-nums">
                  <div>
                    Tanggal lapor terbaru: <strong className="text-[#0F172A]">{activePin.report.date}</strong> ·
                    Riwayat titik ini: <strong>{activePin.historyCount}× catat</strong>
                  </div>
                  {activePin.lat !== undefined && activePin.lng !== undefined && (
                    <div className="inline-flex items-center gap-1 text-slate-700">
                      <MapPin className="w-3.5 h-3.5 text-[#1B4332]" aria-hidden="true" />
                      <span>
                        GPS Satelit: {activePin.lat.toFixed(5)}, {activePin.lng.toFixed(5)}
                      </span>
                    </div>
                  )}
                </div>

                {activePin.hasNeighborSpread && (
                  <div className="p-2.5 rounded-lg bg-[#FDECEC] border border-[#9B2226]/50 text-xs font-bold text-[#9B2226] flex items-start gap-2">
                    <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      Peringatan Klaster Menyebar: Terdapat {activePin.neighborActiveCount} pokok
                      terserang tepat di sebelahnya. Prioritaskan parit isolasi &amp; pengawasan
                      pokok sehat di sekelilingnya.
                    </span>
                  </div>
                )}

                {activePin.report.notes && (
                  <p className="text-xs text-slate-700 bg-white rounded-lg border border-slate-200 p-2.5 leading-relaxed">
                    {activePin.report.notes}
                  </p>
                )}

                {onUpdateHotspotStatus && (
                  <div className="pt-2 border-t border-slate-200 space-y-1.5">
                    <div className="text-[11px] font-bold text-slate-600 uppercase">
                      Perbarui Status Pengendalian Titik Ini
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      <button
                        type="button"
                        onClick={() => onUpdateHotspotStatus(activePin.report.id, 'active')}
                        className={`min-h-[38px] px-2 py-1.5 rounded-lg border text-[11px] font-bold flex items-center justify-center gap-1 transition-colors ${
                          activePin.status === 'active'
                            ? 'bg-[#9B2226] border-[#9B2226] text-white'
                            : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden="true" />
                        <span>Aktif</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onUpdateHotspotStatus(activePin.report.id, 'treated')}
                        className={`min-h-[38px] px-2 py-1.5 rounded-lg border text-[11px] font-bold flex items-center justify-center gap-1 transition-colors ${
                          activePin.status === 'treated'
                            ? 'bg-[#B58328] border-[#B58328] text-white'
                            : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <Wrench className="w-3 h-3 shrink-0" aria-hidden="true" />
                        <span>Ditangani</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onUpdateHotspotStatus(activePin.report.id, 'controlled')}
                        className={`min-h-[38px] px-2 py-1.5 rounded-lg border text-[11px] font-bold flex items-center justify-center gap-1 transition-colors ${
                          activePin.status === 'controlled'
                            ? 'bg-[#1B4332] border-[#1B4332] text-white'
                            : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <CheckCircle2 className="w-3 h-3 shrink-0" aria-hidden="true" />
                        <span>Terkendali</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 text-xs text-slate-600">
                Pilih kotak pokok pada peta grid di samping untuk melihat riwayat serangan dan memperbarui status pengendaliannya.
              </div>
            )}

            {/* GPS-Only Satellite Pins without Row/Palm */}
            {analysis.gpsOnlyPins.length > 0 && (
              <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2.5">
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#0F172A]">
                  <Compass className="w-4 h-4 text-[#1B4332] shrink-0" aria-hidden="true" />
                  <span>Titik GPS Satelit Tanpa Nomor Baris ({analysis.gpsOnlyPins.length})</span>
                </div>
                <div className="space-y-2">
                  {analysis.gpsOnlyPins.map((pin) => (
                    <div
                      key={pin.report.id}
                      className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-2.5 text-xs space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[#0F172A]">{pin.optTitle}</span>
                        <span
                          className={`px-2 py-0.5 rounded border text-[10px] font-bold ${
                            STATUS_META[pin.status].badgeCls
                          }`}
                        >
                          {STATUS_META[pin.status].label}
                        </span>
                      </div>
                      <div className="text-slate-600 tabular-nums">
                        {pin.report.date} · GPS: {pin.lat.toFixed(5)}, {pin.lng.toFixed(5)}
                        {pin.nearbyAlertCount > 0 && (
                          <span className="text-[#9B2226] font-bold">
                            {' '}
                            · {pin.nearbyAlertCount} titik lain &le;15 m
                          </span>
                        )}
                      </div>
                      {onUpdateHotspotStatus && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {(['active', 'treated', 'controlled'] as const).map((st) => (
                            <button
                              key={st}
                              type="button"
                              onClick={() => onUpdateHotspotStatus(pin.report.id, st)}
                              className={`min-h-[30px] px-2 py-0.5 rounded border text-[11px] font-bold ${
                                pin.status === st
                                  ? 'bg-[#1B4332] border-[#1B4332] text-white'
                                  : 'bg-white border-slate-300 text-slate-700'
                              }`}
                            >
                              {st === 'active'
                                ? 'Aktif'
                                : st === 'treated'
                                  ? 'Ditangani'
                                  : 'Terkendali'}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {batchModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="batch-hotspot-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setBatchModalOpen(false);
          }}
          className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-[2px] flex items-end md:items-center justify-center p-0 md:p-4"
        >
          <div className="bg-white w-full md:max-w-xl rounded-t-3xl md:rounded-2xl border border-slate-200 shadow-xl overflow-hidden max-h-[92vh] flex flex-col">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
              <div>
                <h4 id="batch-hotspot-title" className="text-base sm:text-lg font-extrabold text-[#0F172A]">
                  Input Massal Sensus Baris × Pokok
                </h4>
                <p className="text-xs text-slate-600 mt-0.5">
                  Tandai banyak pokok terserang sekaligus pada {block.block_name} (maks. 200 titik/input)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBatchModalOpen(false)}
                aria-label="Tutup jendela input massal sensus"
                className="min-h-[42px] min-w-[42px] rounded-xl border border-slate-200 hover:bg-slate-100 flex items-center justify-center text-slate-600 shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSubmitBatchCensus} className="p-5 overflow-y-auto space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="batch-opt" className="block text-xs font-bold text-slate-700 mb-1">
                    Jenis OPT Kronis
                  </label>
                  <select
                    id="batch-opt"
                    value={batchOptCode}
                    onChange={(e) =>
                      setBatchOptCode(e.target.value as 'ganoderma' | 'layu_fusarium' | 'rayap')
                    }
                    className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm font-semibold"
                  >
                    <option value="ganoderma">Ganoderma (BSR)</option>
                    <option value="layu_fusarium">Layu Fusarium</option>
                    <option value="rayap">Rayap Sawit</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="batch-status" className="block text-xs font-bold text-slate-700 mb-1">
                    Status Awal
                  </label>
                  <select
                    id="batch-status"
                    value={batchStatus}
                    onChange={(e) => setBatchStatus(e.target.value as HotspotStatus)}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm font-semibold"
                  >
                    <option value="active">Aktif Menular</option>
                    <option value="treated">Sudah Ditangani</option>
                    <option value="controlled">Terkendali / Sanitasi</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="batch-date" className="block text-xs font-bold text-slate-700 mb-1">
                    Tanggal Sensus
                  </label>
                  <input
                    id="batch-date"
                    type="date"
                    value={batchDate}
                    onChange={(e) => setBatchDate(e.target.value)}
                    required
                    className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 text-xs sm:text-sm tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="batch-lines" className="block text-xs font-bold text-slate-700 mb-1">
                  Daftar Baris &amp; Pokok (1 baris teks = 1 baris tanaman)
                </label>
                <textarea
                  id="batch-lines"
                  rows={4}
                  value={batchLinesText}
                  onChange={(e) => setBatchLinesText(e.target.value)}
                  placeholder={'Contoh:\n1: 1-5, 8\n2: 3, 4\nBaris 4: 10-12'}
                  className="w-full p-3 rounded-xl border border-slate-300 font-mono text-xs sm:text-sm"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  Format: <code>NoBaris: NoPokok</code> (dukung koma atau rentang tanda hubung, misal <code>3: 10-14, 18</code>).
                </p>
              </div>

              <div>
                <label htmlFor="batch-notes" className="block text-xs font-bold text-slate-700 mb-1">
                  Catatan Sensus (Opsional)
                </label>
                <input
                  id="batch-notes"
                  type="text"
                  maxLength={500}
                  value={batchNotes}
                  onChange={(e) => setBatchNotes(e.target.value)}
                  placeholder="Contoh: Sensus blok selatan parit isolasi + aplikasi Trichoderma"
                  className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 text-xs sm:text-sm"
                />
              </div>

              <div className="p-3 rounded-xl bg-[#F8FAFC] border border-slate-200 text-xs space-y-1">
                <div className="font-bold text-[#1B4332] tabular-nums">
                  Terdeteksi {parsedBatch.entries.length} titik pokok valid
                </div>
                {parsedBatch.entries.length > 0 && (
                  <div className="text-slate-600 break-words">
                    Pratinjau:{' '}
                    {parsedBatch.entries
                      .slice(0, 10)
                      .map((e) => `B${e.row}·P${e.palm}`)
                      .join(', ')}
                    {parsedBatch.entries.length > 10
                      ? ` … (+${parsedBatch.entries.length - 10} lainnya)`
                      : ''}
                  </div>
                )}
                {parsedBatch.errors.length > 0 && (
                  <div className="text-[#B58328] font-semibold">
                    {parsedBatch.errors.join(' ')}
                  </div>
                )}
              </div>

              {batchError && (
                <div role="alert" className="p-3 rounded-xl bg-[#FDECEC] border border-[#9B2226] text-xs font-bold text-[#9B2226]">
                  {batchError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setBatchModalOpen(false)}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs sm:text-sm font-bold text-slate-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={parsedBatch.entries.length === 0}
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-[#1B4332] hover:bg-[#2D6A4F] disabled:opacity-45 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Simpan {parsedBatch.entries.length} Titik Hotspot</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
};
