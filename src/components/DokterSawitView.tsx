import React, { useMemo, useState } from 'react';
import { Bug, ClipboardCheck, Leaf } from 'lucide-react';
import type {
  BlockProfile,
  DiagnosticReport,
  FarmerViewMode,
  FertilizationLog,
} from '../types/agronomy';
import { resolveDiagnosticDisplay, type ScreeningMode } from '../utils/diagnosticEngine';
import { DefisiensiHaraModule } from './dokter/DefisiensiHaraModule';
import { HamaPenyakitModule } from './dokter/HamaPenyakitModule';
import { ValidasiLapanganModule } from './dokter/ValidasiLapanganModule';

export type DokterSubTab = 'hara' | 'hama' | 'validasi';

interface DokterSawitViewProps {
  block: BlockProfile;
  farmerMode: FarmerViewMode;
  fertilizations: FertilizationLog[];
  diagnostics: DiagnosticReport[];
  onChangeFarmerMode: (mode: FarmerViewMode) => void;
  onSaveDiagnosticReport: (report: Omit<DiagnosticReport, 'id'>) => void;
}

export const DokterSawitView: React.FC<DokterSawitViewProps> = ({
  block,
  farmerMode,
  fertilizations,
  diagnostics,
  onChangeFarmerMode,
  onSaveDiagnosticReport,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<DokterSubTab>('hara');

  const screeningMode: ScreeningMode =
    farmerMode === 'profesional' ? 'expert' : 'simple';

  const handleChangeScreeningMode = (nextMode: ScreeningMode) => {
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

  const subTabs: Array<{
    id: DokterSubTab;
    label: string;
    icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
  }> = [
    { id: 'hara', label: 'Defisiensi Hara', icon: Leaf },
    { id: 'hama', label: 'Hama & Penyakit', icon: Bug },
    { id: 'validasi', label: 'Validasi Lapangan', icon: ClipboardCheck },
  ];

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

      {/* Active Sub-Module (Strictly 3 Modules Only) */}
      <div role="tabpanel">
        {activeSubTab === 'hara' && (
          <DefisiensiHaraModule
            block={block}
            mode={screeningMode}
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
            hasFertHistory12m={blockHasFertHistory}
            onChangeMode={handleChangeScreeningMode}
            onSaveDiagnosticReport={onSaveDiagnosticReport}
          />
        )}

        {activeSubTab === 'validasi' && <ValidasiLapanganModule />}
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
              return (
                <div key={rep.id} className="px-5 py-3.5 space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-bold text-[#0F172A]">
                      {disp.title}
                    </span>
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
                  <div className="text-xs text-slate-600 tabular-nums">
                    Tgl: {rep.date} · Cek ulang: <strong>{rep.recheck_date}</strong>
                    {rep.photo_coords ? ` · GPS: ${rep.photo_coords}` : ''}
                  </div>
                  {rep.notes && <p className="text-xs text-slate-700">{rep.notes}</p>}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
