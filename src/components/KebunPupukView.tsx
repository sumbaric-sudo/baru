import React, { useMemo, useRef, useState } from 'react';
import {
  MapPin,
  Plus,
  AlertTriangle,
  ShieldAlert,
  Calculator,
  CheckCircle2,
  FlaskConical,
  Pencil,
  X,
} from 'lucide-react';
import type {
  BlockProfile,
  FarmerViewMode,
  FertilizationLog,
  FertilizerType,
  LabCorrection,
  SeedStatus,
  SoilType,
  Topography,
  TreatmentCohort,
} from '../types/agronomy';
import {
  calculateSmartPmhPlan,
  checkFertilizerIncompatibility,
  convertSingleFertilizerByOption,
  convertToCompoundNpk,
  ESTIMATED_PRICE_PER_KG_IDR,
  FERTILIZER_LABELS,
  getSackWeightKg,
  SINGLE_FERTILIZER_OPTIONS,
  type NpkFormulaCode,
  type SingleFertilizerOptionId,
} from '../utils/agronomyEngine';
import { COHORT_LABELS, formatIdr } from '../utils/farmMetrics';
import { getLocalIsoDate, isValidIsoDate, parseLocaleNumber, round2 } from '../utils/formHelpers';
import { DualModeFertilizerSection } from './pupuk/DualModeFertilizerSection';
import { GardenLocationPicker } from './GardenLocationPicker';

interface KebunPupukViewProps {
  block: BlockProfile;
  farmerMode: FarmerViewMode;
  fertilizations: FertilizationLog[];
  openFertFormSignal?: number;
  onAddBlock: (block: Omit<BlockProfile, 'id' | 'created_at'>) => void;
  onOpenProfile?: () => void;
  onUpdateLab: (blockId: string, lab: LabCorrection) => void;
  onAddFertilization: (log: Omit<FertilizationLog, 'id'>) => void;
}

const SOIL_LABELS: Record<SoilType, string> = {
  mineral_fertile: 'Mineral Subur',
  pmk: 'Podsolik Merah Kuning (PMK)',
  sandy: 'Berpasir',
  peat: 'Gambut',
};

const TOPO_LABELS: Record<Topography, string> = {
  flat: 'Datar (<8%)',
  undulating: 'Bergelombang (8–15%)',
  hilly: 'Berbukit (>15%)',
};

export const KebunPupukView: React.FC<KebunPupukViewProps> = ({
  block,
  farmerMode,
  fertilizations,
  openFertFormSignal = 0,
  onAddBlock,
  onOpenProfile,
  onUpdateLab,
  onAddFertilization,
}) => {
  const applyLab = farmerMode === 'profesional';
  const plan = useMemo(
    () => calculateSmartPmhPlan(block, { applyLabCorrection: applyLab }),
    [block, applyLab]
  );

  const blockFerts = useMemo(
    () =>
      fertilizations
        .filter((f) => f.block_id === block.id)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [fertilizations, block.id]
  );

  // Add Block Modal State
  const [showAddBlockModal, setShowAddBlockModal] = useState(false);
  const [newFarmerName, setNewFarmerName] = useState('');
  const [newVillageName, setNewVillageName] = useState('Desa Sukamaju');
  const [newGroupCode, setNewGroupCode] = useState('KT-MAKMUR-01');
  const [newCohort, setNewCohort] = useState<TreatmentCohort>('PERLAKUAN_PMH_UTAMA');
  const [newBlockName, setNewBlockName] = useState('');
  const [newAreaHa, setNewAreaHa] = useState('2.0');
  const [newPlantingYear, setNewPlantingYear] = useState('2017');
  const [newTotalPalms, setNewTotalPalms] = useState('272');
  const [newSoilType, setNewSoilType] = useState<SoilType>('pmk');
  const [newTopography, setNewTopography] = useState<Topography>('flat');
  const [newSeedStatus, setNewSeedStatus] = useState<SeedStatus>('certified');
  const [newLat, setNewLat] = useState<number | null>(null);
  const [newLng, setNewLng] = useState<number | null>(null);
  const [blockError, setBlockError] = useState('');

  // Kebun Workspace Sub-Tabs to avoid endless vertical stacking
  const [activeKebunTab, setActiveKebunTab] = useState<'dual_mode' | 'pmh_kios' | 'riwayat'>('dual_mode');
  const [fertSavedNotice, setFertSavedNotice] = useState('');

  // Fertilization Log Form State
  const [showFertForm, setShowFertForm] = useState(false);
  const [fertDate, setFertDate] = useState(() => getLocalIsoDate());
  const [fertType, setFertType] = useState<FertilizerType>('UREA');
  const [fertSacks, setFertSacks] = useState('7');
  const [fertLaborCost, setFertLaborCost] = useState('250000');
  const [fertSplitPhase, setFertSplitPhase] = useState(plan.scheduleLabels[0]);
  const [riskConfirmed, setRiskConfirmed] = useState(false);
  const [fertError, setFertError] = useState('');

  React.useEffect(() => {
    if (!plan.scheduleLabels.includes(fertSplitPhase)) {
      setFertSplitPhase(plan.scheduleLabels[0]);
    }
  }, [plan.scheduleLabels, fertSplitPhase]);

  React.useEffect(() => {
    setFertError('');
    setRiskConfirmed(false);
    setFertSavedNotice('');
  }, [block.id]);

  const fertFormRef = useRef<HTMLElement | null>(null);

  React.useEffect(() => {
    if (openFertFormSignal > 0) {
      setFertDate(getLocalIsoDate());
      setFertError('');
      setRiskConfirmed(false);
      setFertSavedNotice('');
      setShowFertForm(true);
      const rafId = window.requestAnimationFrame(() => {
        fertFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
      return () => window.cancelAnimationFrame(rafId);
    }
  }, [openFertFormSignal]);

  React.useEffect(() => {
    if (!showAddBlockModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowAddBlockModal(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showAddBlockModal]);

  const sackWeight = getSackWeightKg(fertType);
  const parsedSacks = parseLocaleNumber(fertSacks);
  const fertSacksNum = Number.isFinite(parsedSacks) && parsedSacks > 0 ? round2(parsedSacks) : 0;
  const fertTotalKg = round2(fertSacksNum * sackWeight);
  const fertEstCost = Math.round(fertTotalKg * ESTIMATED_PRICE_PER_KG_IDR[fertType]);

  const incompatWarning = useMemo(
    () => checkFertilizerIncompatibility(fertType, fertDate, blockFerts),
    [fertType, fertDate, blockFerts]
  );

  // Kiosk Converter State
  const [converterMode, setConverterMode] = useState<'single' | 'npk'>('single');
  const [subSourceId, setSubSourceId] = useState<SingleFertilizerOptionId>('RP_28');
  const [subTargetId, setSubTargetId] = useState<SingleFertilizerOptionId>('TSP_46');
  const [subSourceKg, setSubSourceKg] = useState('250');

  const sourceSpec = SINGLE_FERTILIZER_OPTIONS[subSourceId];
  const compatibleTargets = useMemo(
    () =>
      Object.values(SINGLE_FERTILIZER_OPTIONS).filter(
        (opt) => opt.nutrientGroup === sourceSpec.nutrientGroup && opt.id !== subSourceId
      ),
    [sourceSpec.nutrientGroup, subSourceId]
  );

  const handleChangeSubSource = (nextSourceId: SingleFertilizerOptionId) => {
    setSubSourceId(nextSourceId);
    const nextGroup = SINGLE_FERTILIZER_OPTIONS[nextSourceId].nutrientGroup;
    const currentTarget = SINGLE_FERTILIZER_OPTIONS[subTargetId];
    if (currentTarget.nutrientGroup !== nextGroup || subTargetId === nextSourceId) {
      const fallbackTarget = Object.values(SINGLE_FERTILIZER_OPTIONS).find(
        (opt) => opt.nutrientGroup === nextGroup && opt.id !== nextSourceId
      );
      if (fallbackTarget) {
        setSubTargetId(fallbackTarget.id);
      }
    }
  };

  const parsedSubKg = parseLocaleNumber(subSourceKg);
  const singleConvResult = useMemo(
    () =>
      convertSingleFertilizerByOption(
        subSourceId,
        subTargetId,
        Number.isFinite(parsedSubKg) ? parsedSubKg : 0
      ),
    [subSourceId, subTargetId, parsedSubKg]
  );

  const isTbmBlock = plan.ageGroup.startsWith('TBM');
  const [npkFormula, setNpkFormula] = useState<NpkFormulaCode>('NPK_13_6_27_4');
  const [npkUseSplit, setNpkUseSplit] = useState(false);
  const npkInputKg = useMemo(() => {
    const div = npkUseSplit ? plan.splitsPerYear : 1;
    const findKg = (t: string) =>
      Math.round(((plan.doses.find((d) => d.type === t)?.totalKgYear ?? 0) / div) * 10) / 10;
    return {
      ureaKg: findKg('UREA'),
      rpKg: findKg('RP'),
      mopKg: findKg('MOP'),
      dolomitKg: findKg('DOLOMIT'),
    };
  }, [plan, npkUseSplit]);

  const npkResult = useMemo(
    () => convertToCompoundNpk(npkInputKg, npkFormula, { isTbm: isTbmBlock }),
    [npkInputKg, npkFormula, isTbmBlock]
  );

  // Lab Correction Form State (Mode Profesional)
  const [labN, setLabN] = useState(String(block.lab_correction?.lsuNPercent ?? 2.6));
  const [labP, setLabP] = useState(String(block.lab_correction?.lsuPPercent ?? 0.16));
  const [labK, setLabK] = useState(String(block.lab_correction?.lsuKPercent ?? 1.05));
  const [labMg, setLabMg] = useState(String(block.lab_correction?.lsuMgPercent ?? 0.25));
  const [labPh, setLabPh] = useState(String(block.lab_correction?.ssuPh ?? 5.0));
  const [labSavedNotice, setLabSavedNotice] = useState(false);
  const [labError, setLabError] = useState('');

  React.useEffect(() => {
    setLabN(String(block.lab_correction?.lsuNPercent ?? 2.6));
    setLabP(String(block.lab_correction?.lsuPPercent ?? 0.16));
    setLabK(String(block.lab_correction?.lsuKPercent ?? 1.05));
    setLabMg(String(block.lab_correction?.lsuMgPercent ?? 0.25));
    setLabPh(String(block.lab_correction?.ssuPh ?? 5.0));
    setLabSavedNotice(false);
    setLabError('');
  }, [block.id, block.lab_correction]);

  const handleResetBlockCoords = () => {
    setNewLat(null);
    setNewLng(null);
  };

  const handleCreateBlock = (e: React.FormEvent) => {
    e.preventDefault();
    const areaNumRaw = parseLocaleNumber(newAreaHa);
    const areaNum = Number.isFinite(areaNumRaw) ? round2(areaNumRaw) : Number.NaN;
    const palmsRaw = parseLocaleNumber(newTotalPalms);
    const palmsNum = Math.round(palmsRaw);
    const yearRaw = parseLocaleNumber(newPlantingYear);
    const yearNum = Math.round(yearRaw);

    const cleanFarmer = newFarmerName.trim();
    const cleanVillage = newVillageName.trim();
    const cleanGroup = newGroupCode.trim().toUpperCase();
    const cleanBlock = newBlockName.trim();

    if (!cleanFarmer || !cleanVillage || !cleanGroup || !cleanBlock) {
      setBlockError('Lengkapi nama petani, desa, kode kelompok, dan nama blok.');
      return;
    }
    if (cleanFarmer.length > 120 || cleanVillage.length > 120 || cleanBlock.length > 120) {
      setBlockError('Nama petani, desa, dan nama blok masing-masing maksimal 120 karakter.');
      return;
    }
    if (cleanGroup.length > 64) {
      setBlockError('Kode kelompok tani maksimal 64 karakter.');
      return;
    }
    if (!Number.isFinite(areaNum) || areaNum < 0.01 || areaNum > 10000) {
      setBlockError('Luas lahan wajib antara 0,01 sampai 10.000 ha.');
      return;
    }
    if (!Number.isFinite(palmsRaw) || palmsNum < 1 || palmsNum > 1000000) {
      setBlockError('Jumlah pokok hidup wajib antara 1 sampai 1.000.000 pokok.');
      return;
    }
    if (!Number.isFinite(yearRaw) || yearNum < 1970 || yearNum > 2100) {
      setBlockError('Tahun tanam wajib berada di rentang 1970–2100.');
      return;
    }

    onAddBlock({
      farmer_name: newFarmerName.trim().slice(0, 120),
      village_name: newVillageName.trim().slice(0, 120),
      farmer_group_code: newGroupCode.trim().toUpperCase().slice(0, 64),
      treatment_cohort: newCohort,
      block_name: newBlockName.trim().slice(0, 120),
      area_ha: areaNum,
      planting_year: yearNum,
      total_palms: palmsNum,
      soil_type: newSoilType,
      topography: newTopography,
      seed_status: newSeedStatus,
      center_lat: newLat,
      center_lng: newLng,
    });
    setShowAddBlockModal(false);
    setNewFarmerName('');
    setNewBlockName('');
    setBlockError('');
    handleResetBlockCoords();
  };

  const handleSaveFertilization = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidIsoDate(fertDate)) {
      setFertError('Tanggal pemupukan tidak valid.');
      return;
    }
    if (
      !Number.isFinite(parsedSacks) ||
      fertSacksNum < 0.1 ||
      fertSacksNum > 100000 ||
      fertTotalKg < 0.1
    ) {
      setFertError('Jumlah sak pupuk wajib antara 0,1 sampai 100.000 sak.');
      return;
    }
    const trimmedLabor = fertLaborCost.trim();
    const laborNum = trimmedLabor === '' ? 0 : parseLocaleNumber(trimmedLabor);
    if (!Number.isFinite(laborNum) || laborNum < 0 || laborNum > 1000000000) {
      setFertError('Upah tabur harus berupa angka antara Rp 0 sampai Rp 1.000.000.000.');
      return;
    }
    if (incompatWarning.hasConflict && !riskConfirmed) {
      const gap = incompatWarning.requiredMinGapDays ?? 14;
      setFertError(
        `Peringatan inkompatibilitas aktif (< ${gap} hari). Centang kotak konfirmasi risiko jika tetap ingin mencatat.`
      );
      return;
    }
    onAddFertilization({
      block_id: block.id,
      date: fertDate,
      fertilizer_type: fertType,
      total_kg: fertTotalKg,
      sacks_used: fertSacksNum,
      fertilizer_cost_idr: fertEstCost,
      labor_cost_idr: Math.round(laborNum),
      split_phase: fertSplitPhase || plan.scheduleLabels[0] || '-',
      risk_override_confirmed: incompatWarning.hasConflict ? riskConfirmed : false,
    });
    setRiskConfirmed(false);
    setFertError('');
    setShowFertForm(false);
    setFertSavedNotice(
      `Catatan pemupukan ${FERTILIZER_LABELS[fertType]} (${fertSacksNum} sak / ${fertTotalKg} kg) tersimpan ke Riwayat & Buku Kas.`
    );
    setActiveKebunTab('riwayat');
  };

  const handleSaveLab = (e: React.FormEvent) => {
    e.preventDefault();
    const parseLabField = (raw: string, min: number, max: number, label: string) => {
      const trimmed = raw.trim();
      if (!trimmed) return { valid: true as const, value: undefined };
      const num = parseLocaleNumber(trimmed);
      if (!Number.isFinite(num) || num < min || num > max) {
        return {
          valid: false as const,
          error: `Nilai ${label} harus berada pada rentang ${min}–${max}.`,
        };
      }
      return { valid: true as const, value: num };
    };

    const rN = parseLabField(labN, 0, 10, 'LSU N (%)');
    const rP = parseLabField(labP, 0, 5, 'LSU P (%)');
    const rK = parseLabField(labK, 0, 10, 'LSU K (%)');
    const rMg = parseLabField(labMg, 0, 5, 'LSU Mg (%)');
    const rPh = parseLabField(labPh, 0, 14, 'SSU pH Tanah');

    const firstInvalid = [rN, rP, rK, rMg, rPh].find((r) => !r.valid);
    if (firstInvalid && !firstInvalid.valid) {
      setLabError(firstInvalid.error);
      setLabSavedNotice(false);
      return;
    }

    setLabError('');
    onUpdateLab(block.id, {
      lsuNPercent: rN.valid ? rN.value : undefined,
      lsuPPercent: rP.valid ? rP.value : undefined,
      lsuKPercent: rK.valid ? rK.value : undefined,
      lsuMgPercent: rMg.valid ? rMg.value : undefined,
      ssuPh: rPh.valid ? rPh.value : undefined,
    });
    setLabSavedNotice(true);
  };

  return (
    <div className="space-y-6">
      {/* Header & Add Block / Fertilization Buttons */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[#0F172A]">Kebun &amp; Smart PMH Pupuk</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Klasifikasi kesesuaian lahan otomatis, rekomendasi dosis terkalibrasi, dan konversi kios
          </p>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-nowrap items-center gap-2 w-full sm:w-auto shrink-0">
          <button
            type="button"
            onClick={() => {
              setBlockError('');
              setShowAddBlockModal(true);
            }}
            className="min-h-[48px] px-2.5 sm:px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-[11px] min-[375px]:text-xs sm:text-sm font-bold text-[#0F172A] flex items-center justify-center gap-1 sm:gap-1.5 whitespace-nowrap transition-colors"
          >
            <Plus className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true" />
            <span className="truncate">Tambah Blok Baru</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setFertError('');
              setFertSavedNotice('');
              setRiskConfirmed(false);
              setShowFertForm((v) => !v);
            }}
            className="min-h-[48px] px-2.5 sm:px-4 py-2 rounded-xl bg-[#1B4332] hover:bg-[#2D6A4F] text-white text-[11px] min-[375px]:text-xs sm:text-sm font-bold flex items-center justify-center gap-1 sm:gap-1.5 whitespace-nowrap transition-colors"
          >
            <Plus className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true" />
            <span className="truncate">Catat Pemupukan</span>
          </button>
        </div>
      </div>

      {/* Block Profile & Automatic Land Classification Card */}
      <section className="bg-white rounded-2xl border border-slate-200 p-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <div className="text-xs font-bold text-slate-600 flex flex-wrap items-center gap-2">
              <span>{block.farmer_name}</span>
              <span aria-hidden="true">·</span>
              <span>{block.village_name}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{block.farmer_group_code}</span>
              <span aria-hidden="true">·</span>
              <span>{COHORT_LABELS[block.treatment_cohort]}</span>
            </div>
            <h2 className="text-xl font-extrabold text-[#0F172A] mt-1">{block.block_name}</h2>
          </div>

          <div className="flex flex-wrap items-center gap-4 sm:gap-5">
            {onOpenProfile && (
              <button
                type="button"
                onClick={onOpenProfile}
                className="min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-emerald-50 text-xs font-bold text-[#1B4332] flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Pencil className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Edit Profil Kebun</span>
              </button>
            )}
            <div className="text-left md:text-right">
              <div className="text-xs font-semibold text-slate-600">Kelas Lahan</div>
              <div className="text-xl sm:text-2xl font-extrabold text-[#1B4332] tabular-nums">
                {plan.landClass}
              </div>
            </div>
            <div className="h-10 w-px bg-slate-200 shrink-0" />
            <div className="text-left md:text-right">
              <div className="text-xs font-semibold text-slate-600">Target Hasil PMH</div>
              <div className="text-xl sm:text-2xl font-extrabold text-[#2D6A4F] tabular-nums whitespace-nowrap">
                {plan.targetYieldTonHaYr.toFixed(1)}{' '}
                <span className="text-sm font-bold">t/ha/thn</span>
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 pt-4 text-sm">
          <div>
            <div className="text-xs text-slate-600">Luas &amp; Pokok</div>
            <div className="font-bold text-[#0F172A] tabular-nums mt-0.5">
              {block.area_ha} ha · {block.total_palms} pk
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-600">Kerapatan (SPH)</div>
            <div className="font-bold text-[#0F172A] tabular-nums mt-0.5">{plan.sph} pokok/ha</div>
          </div>
          <div>
            <div className="text-xs text-slate-600">Tahun Tanam / Umur</div>
            <div className="font-bold text-[#0F172A] tabular-nums mt-0.5">
              {block.planting_year} · {plan.ageLabel}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-600">Tanah &amp; Topografi</div>
            <div className="font-bold text-[#0F172A] mt-0.5">
              {SOIL_LABELS[block.soil_type]} · {TOPO_LABELS[block.topography]}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-600">Asal Bibit</div>
            <div className="font-bold text-[#0F172A] mt-0.5">
              {block.seed_status === 'certified' ? 'Unggul Bersertifikat' : 'Non-Sertifikat (75%)'}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-600">Koordinat GPS</div>
            <div className="font-mono text-xs font-semibold text-[#0F172A] mt-1 tabular-nums">
              {block.center_lat !== null && block.center_lng !== null
                ? `${block.center_lat.toFixed(4)}, ${block.center_lng.toFixed(4)}`
                : 'Belum direkam'}
            </div>
          </div>
        </div>
      </section>

      {/* Non-Certified Seed Warning Banner */}
      {plan.isHypotheticalBlanket && (
        <div className="rounded-2xl border-[1.5px] border-[#B58328] bg-[#FDF6E7] p-4 flex items-start gap-3 text-[#7A5512]">
          <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <div className="text-sm font-extrabold">
              Rekomendasi Hipotesis — Blanket Terkalibrasi (75%)
            </div>
            <p className="text-sm mt-0.5">
              Karena asal bahan tanam bukan bibit unggul bersertifikat PPKS, seluruh dosis pupuk dikalikan faktor 0,75 untuk menghindari dosis berlebih yang tidak terserap genetik tanaman.
            </p>
          </div>
        </div>
      )}

      {/* Mode Profesional: LSU #17 & SSU Lab Correction + K-Mg Antagonism */}
      {farmerMode === 'profesional' && (
        <section className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 space-y-4">
          <div className="flex items-center gap-2">
            <FlaskConical className="w-5 h-5 text-[#1B4332]" aria-hidden="true" />
            <h2 className="text-base font-bold text-[#0F172A]">
              Koreksi Uji Lab Daun Pelepah #17 (LSU) &amp; Tanah (SSU) — Mode Profesional
            </h2>
          </div>

          <form onSubmit={handleSaveLab} className="grid grid-cols-2 sm:grid-cols-6 gap-3 items-end">
            <div>
              <label htmlFor="lab-n" className="block text-xs font-bold text-slate-700 mb-1">
                LSU N (%)
              </label>
              <input
                id="lab-n"
                type="number"
                min="0"
                max="10"
                step="any"
                value={labN}
                onChange={(e) => setLabN(e.target.value)}
                className="w-full min-h-[48px] px-3 rounded-xl border-[1.5px] border-[#CBD5E1] text-sm font-semibold tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="lab-p" className="block text-xs font-bold text-slate-700 mb-1">
                LSU P (%)
              </label>
              <input
                id="lab-p"
                type="number"
                min="0"
                max="5"
                step="any"
                value={labP}
                onChange={(e) => setLabP(e.target.value)}
                className="w-full min-h-[48px] px-3 rounded-xl border-[1.5px] border-[#CBD5E1] text-sm font-semibold tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="lab-k" className="block text-xs font-bold text-slate-700 mb-1">
                LSU K (%)
              </label>
              <input
                id="lab-k"
                type="number"
                min="0"
                max="10"
                step="any"
                value={labK}
                onChange={(e) => setLabK(e.target.value)}
                className="w-full min-h-[48px] px-3 rounded-xl border-[1.5px] border-[#CBD5E1] text-sm font-semibold tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="lab-mg" className="block text-xs font-bold text-slate-700 mb-1">
                LSU Mg (%)
              </label>
              <input
                id="lab-mg"
                type="number"
                min="0"
                max="5"
                step="any"
                value={labMg}
                onChange={(e) => setLabMg(e.target.value)}
                className="w-full min-h-[48px] px-3 rounded-xl border-[1.5px] border-[#CBD5E1] text-sm font-semibold tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="lab-ph" className="block text-xs font-bold text-slate-700 mb-1">
                SSU pH Tanah
              </label>
              <input
                id="lab-ph"
                type="number"
                min="0"
                max="14"
                step="any"
                value={labPh}
                onChange={(e) => setLabPh(e.target.value)}
                className="w-full min-h-[48px] px-3 rounded-xl border-[1.5px] border-[#CBD5E1] text-sm font-semibold tabular-nums"
              />
            </div>
            <button
              type="submit"
              className="min-h-[48px] px-4 py-2 rounded-xl bg-[#2D6A4F] hover:bg-[#1B4332] text-white text-sm font-bold"
            >
              Terapkan Koreksi
            </button>
          </form>

          {labError && (
            <div role="alert" className="p-3 rounded-xl bg-[#FDECEC] text-[#9B2226] text-xs font-semibold">
              {labError}
            </div>
          )}

          {labSavedNotice && (
            <div className="text-xs font-bold text-[#2D6A4F]">
              Data LSU/SSU tersimpan dan matriks dosis di bawah telah dikalibrasi ulang.
            </div>
          )}

          {plan.antagonismAlerts.map((alert, i) => (
            <div
              key={i}
              className="p-3.5 rounded-xl bg-[#FDECEC] border-[1.5px] border-[#9B2226] text-sm font-semibold text-[#9B2226]"
            >
              {alert}
            </div>
          ))}

          {plan.labAdjustmentNotes.length > 0 && (
            <ul className="space-y-1 text-xs text-slate-700 list-disc list-inside">
              {plan.labAdjustmentNotes.map((note, idx) => (
                <li key={idx}>{note}</li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* Fertilization Log Form (with 14-day Incompatibility Guard) */}
      {showFertForm && (
        <section
          ref={fertFormRef}
          className="scroll-mt-24 bg-white rounded-2xl border-[1.5px] border-[#1B4332] p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-[#0F172A]">Catat Realisasi Pemupukan Blok</h2>
            <button
              type="button"
              onClick={() => setShowFertForm(false)}
              className="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100"
              aria-label="Tutup form catat pemupukan"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <form onSubmit={handleSaveFertilization} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <div>
                <label htmlFor="fert-date" className="block text-xs font-bold text-slate-700 mb-1">
                  Tanggal Aplikasi
                </label>
                <input
                  id="fert-date"
                  type="date"
                  value={fertDate}
                  onChange={(e) => {
                    setFertDate(e.target.value);
                    setRiskConfirmed(false);
                  }}
                  required
                  className="w-full min-h-[48px] px-3 rounded-xl border-[1.5px] border-[#CBD5E1] text-sm tabular-nums"
                />
              </div>

              <div>
                <label htmlFor="fert-type" className="block text-xs font-bold text-slate-700 mb-1">
                  Jenis Pupuk
                </label>
                <select
                  id="fert-type"
                  value={fertType}
                  onChange={(e) => {
                    setFertType(e.target.value as FertilizerType);
                    setRiskConfirmed(false);
                  }}
                  className="w-full min-h-[48px] px-3 rounded-xl border-[1.5px] border-[#CBD5E1] bg-white text-sm font-semibold"
                >
                  {Object.entries(FERTILIZER_LABELS).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="fert-sacks" className="block text-xs font-bold text-slate-700 mb-1">
                  Jumlah Sak ({sackWeight} kg/sak)
                </label>
                <input
                  id="fert-sacks"
                  type="number"
                  min={0.1}
                  max={100000}
                  step="any"
                  value={fertSacks}
                  onChange={(e) => setFertSacks(e.target.value)}
                  required
                  className="w-full min-h-[48px] px-3 rounded-xl border-[1.5px] border-[#CBD5E1] text-sm font-bold tabular-nums"
                />
              </div>

              <div>
                <label htmlFor="fert-labor" className="block text-xs font-bold text-slate-700 mb-1">
                  Upah Tabur (Rp)
                </label>
                <input
                  id="fert-labor"
                  type="number"
                  min={0}
                  max={1000000000}
                  step={1}
                  value={fertLaborCost}
                  onChange={(e) => setFertLaborCost(e.target.value)}
                  className="w-full min-h-[48px] px-3 rounded-xl border-[1.5px] border-[#CBD5E1] text-sm font-semibold tabular-nums"
                />
              </div>

              <div>
                <label htmlFor="fert-phase" className="block text-xs font-bold text-slate-700 mb-1">
                  Tahap Jadwal
                </label>
                <select
                  id="fert-phase"
                  value={fertSplitPhase}
                  onChange={(e) => setFertSplitPhase(e.target.value)}
                  className="w-full min-h-[48px] px-3 rounded-xl border-[1.5px] border-[#CBD5E1] bg-white text-sm"
                >
                  {plan.scheduleLabels.map((lbl) => (
                    <option key={lbl} value={lbl}>
                      {lbl}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-[#F8FAFC] border border-slate-200 text-xs text-slate-700 flex flex-wrap gap-4 tabular-nums">
              <span>
                Total Berat: <strong className="text-[#0F172A]">{fertTotalKg} kg</strong>
              </span>
              <span>
                Estimasi Biaya Pupuk: <strong className="text-[#0F172A]">{formatIdr(fertEstCost)}</strong>
              </span>
              <span>Otomatis tercatat ke Buku Kas</span>
            </div>

            {/* Chemical Incompatibility Guardrail (21d Dolomit-Urea/ZA, 14d Dolomit-RP/SP36) */}
            {incompatWarning.hasConflict && (
              <div
                role="alert"
                className="p-4 rounded-xl bg-[#FDECEC] border-[1.5px] border-[#9B2226] text-[#9B2226] space-y-3"
              >
                <div className="flex items-start gap-2.5">
                  <ShieldAlert className="w-6 h-6 shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <div className="text-sm font-extrabold">
                      {incompatWarning.riskLevel === 'HIGH_BLOCK'
                        ? 'HIGH_BLOCK · PERINGATAN KERAS INKOMPATIBILITAS PUPUK (JEDA < 21 HARI)'
                        : 'MEDIUM_WARN · PERINGATAN INKOMPATIBILITAS PUPUK (JEDA < 14 HARI)'}
                    </div>
                    <p className="text-sm mt-1">{incompatWarning.summary}</p>
                    <p className="text-xs mt-1">
                      Aturan Jeda Kimiawi: Dolomit–Urea/ZA wajib minimal 21 hari (HIGH_BLOCK); Dolomit–RP/SP-36 wajib minimal 14 hari (MEDIUM_WARN).
                    </p>
                  </div>
                </div>

                <label className="flex items-center gap-2.5 min-h-[48px] p-2.5 rounded-lg bg-white border border-[#9B2226] cursor-pointer text-xs font-bold text-[#0F172A]">
                  <input
                    type="checkbox"
                    checked={riskConfirmed}
                    onChange={(e) => setRiskConfirmed(e.target.checked)}
                    className="w-5 h-5 accent-[#9B2226]"
                  />
                  <span>
                    Saya memahami risiko volatilisasi NH₃ / hambatan pelarutan fosfat (&lt;{' '}
                    {incompatWarning.requiredMinGapDays ?? 14} hari) dan tetap ingin mencatat aplikasi ini.
                  </span>
                </label>
              </div>
            )}

            {/* NO_PHYSICAL_MIX Notice for Urea / Borate 46 / Samhumat */}
            {(incompatWarning.noPhysicalMixNotices?.length ?? 0) > 0 && (
              <div className="p-3.5 rounded-xl bg-[#FDF6E7] border-[1.5px] border-[#B58328] text-[#7A5512] text-xs space-y-1">
                <div className="font-extrabold">NO_PHYSICAL_MIX · Larangan Pencampuran Kering</div>
                {incompatWarning.noPhysicalMixNotices?.map((msg, i) => (
                  <p key={i}>{msg}</p>
                ))}
              </div>
            )}

            {fertError && (
              <div role="alert" className="p-3 rounded-xl bg-[#FDECEC] text-[#9B2226] text-sm font-semibold">
                {fertError}
              </div>
            )}

            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowFertForm(false)}
                className="min-h-[48px] px-4 py-2 rounded-xl border-[1.5px] border-[#CBD5E1] text-sm font-semibold text-slate-700"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={incompatWarning.hasConflict && !riskConfirmed}
                className={`min-h-[48px] px-5 py-2 rounded-xl text-sm font-bold flex items-center gap-2 ${
                  incompatWarning.hasConflict && !riskConfirmed
                    ? 'bg-slate-300 text-slate-600 cursor-not-allowed'
                    : 'bg-[#1B4332] hover:bg-[#2D6A4F] text-white'
                }`}
              >
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                <span>Simpan Pemupukan</span>
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Dual-Mode Workspace Tab Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Sub-bagian Kebun dan Pupuk"
          className="flex w-full sm:w-auto overflow-x-auto bg-white border border-slate-300 rounded-xl p-1 gap-1 self-start"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeKebunTab === 'dual_mode'}
            onClick={() => setActiveKebunTab('dual_mode')}
            className={`min-h-[44px] px-3.5 py-2 rounded-lg text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 transition-colors ${
              activeKebunTab === 'dual_mode'
                ? 'bg-[#1B4332] text-white'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            Rekomendasi Dosis Dual-Mode
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeKebunTab === 'pmh_kios'}
            onClick={() => setActiveKebunTab('pmh_kios')}
            className={`min-h-[44px] px-3.5 py-2 rounded-lg text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 transition-colors ${
              activeKebunTab === 'pmh_kios'
                ? 'bg-[#1B4332] text-white'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            Matriks PMH &amp; Konversi Kios
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeKebunTab === 'riwayat'}
            onClick={() => setActiveKebunTab('riwayat')}
            className={`min-h-[44px] px-3.5 py-2 rounded-lg text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 tabular-nums transition-colors ${
              activeKebunTab === 'riwayat'
                ? 'bg-[#1B4332] text-white'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            Riwayat Pemupukan ({blockFerts.length})
          </button>
        </div>

        {fertSavedNotice && (
          <div className="text-xs font-bold text-[#1B4332] flex items-start sm:items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
            <span className="break-words">{fertSavedNotice}</span>
          </div>
        )}
      </div>

      {/* Tab 1: Dual-Mode Fertilizer Dose Recommendation (Mode Sederhana PPKS 2025 vs Mode Pakar Precision) */}
      {activeKebunTab === 'dual_mode' && (
        <DualModeFertilizerSection block={block} farmerMode={farmerMode} />
      )}

      {/* Tab 2: Smart PMH Dose Matrix & Kiosk Converter */}
      {activeKebunTab === 'pmh_kios' && (
        <div className="space-y-6">
          {/* Smart PMH Dose Matrix & Split Schedule */}
          <section className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="px-4 sm:px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-[#0F172A]">
              Matriks Dosis Rekomendasi Smart PMH ({plan.splitsPerYear}× Aplikasi/Tahun)
            </h2>
            <p className="text-xs text-slate-600 mt-0.5 break-words">{plan.splitReason}</p>
          </div>
          <div className="text-xs font-bold text-[#1B4332] break-words">
            {plan.scheduleLabels.join(' · ')}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] text-left border-collapse">
            <thead>
              <tr className="bg-[#F8FAFC] border-b border-slate-200 text-xs font-bold text-slate-600 uppercase">
                <th className="px-5 py-3">Jenis Pupuk</th>
                <th className="px-4 py-3 text-right">Dosis/Pokok/Thn</th>
                <th className="px-4 py-3 text-right">Per Aplikasi ({plan.splitsPerYear}×)</th>
                <th className="px-4 py-3 text-right">Total Blok/Thn</th>
                <th className="px-5 py-3 text-right">Kebutuhan Sak Kios</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {plan.doses.map((d) => (
                <tr key={d.type} className="hover:bg-slate-50/70">
                  <td className="px-5 py-3.5 font-bold text-[#0F172A]">
                    {d.name}
                    <div className="text-xs font-normal text-slate-500 tabular-nums">
                      Kemasan {d.sackWeightKg} kg/sak
                    </div>
                  </td>
                  <td className="px-4 py-3.5 text-right font-semibold tabular-nums">
                    {d.kgPerPalmPerYear.toFixed(2)} kg
                  </td>
                  <td className="px-4 py-3.5 text-right font-semibold tabular-nums text-[#2D6A4F]">
                    {d.kgPerApplication.toFixed(2)} kg/pk ({d.sacksPerApplication} sak)
                  </td>
                  <td className="px-4 py-3.5 text-right font-semibold tabular-nums">
                    {d.totalKgYear.toLocaleString('id-ID')} kg
                  </td>
                  <td className="px-5 py-3.5 text-right font-extrabold text-[#1B4332] tabular-nums">
                    {d.totalSacksYear} sak
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Kiosk Fertilizer Converter */}
      <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Calculator className="w-5 h-5 text-[#1B4332] shrink-0" aria-hidden="true" />
            <div>
              <h2 className="text-lg font-bold text-[#0F172A]">
                Kalkulator Konversi Pupuk Kios
              </h2>
              <p className="text-xs text-slate-600">
                Substitusi setara hara tunggal &amp; konversi majemuk NPK tanpa overdosis hara
              </p>
            </div>
          </div>

          <div className="inline-flex max-w-full overflow-x-auto bg-[#F8FAFC] border border-slate-300 rounded-xl p-1 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setConverterMode('single')}
              className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 ${
                converterMode === 'single' ? 'bg-[#1B4332] text-white' : 'text-slate-700'
              }`}
            >
              Substitusi Tunggal
            </button>
            <button
              type="button"
              onClick={() => setConverterMode('npk')}
              className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 ${
                converterMode === 'npk' ? 'bg-[#1B4332] text-white' : 'text-slate-700'
              }`}
            >
              Konversi ke Majemuk NPK
            </button>
          </div>
        </div>

        {converterMode === 'single' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
            <div className="space-y-3">
              <div>
                <div className="text-xs font-bold text-slate-700 mb-1.5">Pintasan Substitusi Populer</div>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      ['RP_28', 'TSP_46', 'RP 28% → TSP'],
                      ['RP_28', 'RP_27', 'RP 28% → RP 27%'],
                      ['RP_28', 'RP_26', 'RP 28% → RP 26%'],
                      ['SP36_36', 'TSP_46', 'SP-36 → TSP'],
                      ['UREA_46', 'ZA_21', 'Urea → ZA'],
                    ] as Array<[SingleFertilizerOptionId, SingleFertilizerOptionId, string]>
                  ).map(([src, tgt, label]) => {
                    const active = subSourceId === src && subTargetId === tgt;
                    return (
                      <button
                        key={`${src}-${tgt}`}
                        type="button"
                        onClick={() => {
                          setSubSourceId(src);
                          setSubTargetId(tgt);
                        }}
                        className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition-colors ${
                          active
                            ? 'bg-[#1B4332] text-white border-[#1B4332]'
                            : 'bg-[#F8FAFC] text-slate-700 border-slate-300 hover:bg-slate-100'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="sub-source" className="block text-xs font-bold text-slate-700 mb-1">
                    Pupuk Tunggal Acuan (Asal)
                  </label>
                  <select
                    id="sub-source"
                    value={subSourceId}
                    onChange={(e) => handleChangeSubSource(e.target.value as SingleFertilizerOptionId)}
                    className="w-full min-h-[48px] px-3 rounded-xl border border-slate-300 bg-white text-sm font-semibold"
                  >
                    <optgroup label="Pupuk Fosfat (P₂O₅)">
                      <option value="RP_28">{SINGLE_FERTILIZER_OPTIONS.RP_28.label}</option>
                      <option value="RP_27">{SINGLE_FERTILIZER_OPTIONS.RP_27.label}</option>
                      <option value="RP_26">{SINGLE_FERTILIZER_OPTIONS.RP_26.label}</option>
                      <option value="SP36_36">{SINGLE_FERTILIZER_OPTIONS.SP36_36.label}</option>
                      <option value="TSP_46">{SINGLE_FERTILIZER_OPTIONS.TSP_46.label}</option>
                    </optgroup>
                    <optgroup label="Pupuk Nitrogen (N)">
                      <option value="UREA_46">{SINGLE_FERTILIZER_OPTIONS.UREA_46.label}</option>
                      <option value="ZA_21">{SINGLE_FERTILIZER_OPTIONS.ZA_21.label}</option>
                    </optgroup>
                  </select>
                </div>

                <div>
                  <label htmlFor="sub-target" className="block text-xs font-bold text-slate-700 mb-1">
                    Pupuk Pengganti di Kios ({sourceSpec.nutrientName})
                  </label>
                  <select
                    id="sub-target"
                    value={subTargetId}
                    onChange={(e) => setSubTargetId(e.target.value as SingleFertilizerOptionId)}
                    className="w-full min-h-[48px] px-3 rounded-xl border border-slate-300 bg-white text-sm font-semibold"
                  >
                    {compatibleTargets.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="sub-kg" className="block text-xs font-bold text-slate-700 mb-1">
                  Jumlah Pupuk Asal (kg)
                </label>
                <input
                  id="sub-kg"
                  type="number"
                  min={0}
                  step="any"
                  value={subSourceKg}
                  onChange={(e) => setSubSourceKg(e.target.value)}
                  className="w-full min-h-[48px] px-3 rounded-xl border border-slate-300 text-sm font-bold tabular-nums"
                />
              </div>
            </div>

            <div className="p-4 rounded-xl bg-[#F8FAFC] border border-slate-200 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-bold uppercase text-slate-600">
                  Hasil Konversi Setara {singleConvResult.nutrientName}
                </div>
                {singleConvResult.isCompatibleGroup && (
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-emerald-100 text-[#1B4332] tabular-nums">
                    Rasio {singleConvResult.equivalenceRatio.toFixed(3)}×
                  </span>
                )}
              </div>
              <div className="text-sm text-slate-700 tabular-nums">
                Hara murni {singleConvResult.nutrientName}:{' '}
                <strong className="text-[#0F172A]">{singleConvResult.pureNutrientKg} kg</strong>
              </div>
              <div className="text-xl font-extrabold text-[#1B4332] tabular-nums break-words">
                {singleConvResult.targetKg.toLocaleString('id-ID')} kg {singleConvResult.targetLabel}
              </div>
              <div className="text-sm font-bold text-[#2D6A4F] tabular-nums">
                Kebutuhan Kios: {singleConvResult.targetSacks} sak (@ {singleConvResult.sackWeightKg} kg)
              </div>
              <p className="text-xs text-slate-700 pt-1 border-t border-slate-200 leading-relaxed">
                {singleConvResult.agronomicNote}
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-end gap-3">
              <div className="w-full sm:w-auto sm:min-w-[300px]">
                <label htmlFor="npk-formula" className="block text-xs font-bold text-slate-700 mb-1">
                  Formula NPK Tersedia di Kios
                </label>
                <select
                  id="npk-formula"
                  value={npkFormula}
                  onChange={(e) => setNpkFormula(e.target.value as NpkFormulaCode)}
                  className="w-full min-h-[48px] px-3 rounded-xl border border-slate-300 bg-white text-sm font-semibold"
                >
                  <option value="NPK_13_6_27_4">NPK 13-6-27-4 + 0,65% B (Standar Sawit TM)</option>
                  <option value="NPK_16_16_16">NPK 16-16-16 (Substitusi NPK 13-6-27-4 + 0,65% B)</option>
                  <option value="NPK_15_15_6_4">NPK 15-15-6-4 (Khusus TBM / Evaluasi Jalur TM)</option>
                </select>
              </div>

              <div>
                <span className="block text-xs font-bold text-slate-700 mb-1">Periode Hitung</span>
                <div className="inline-flex max-w-full overflow-x-auto bg-[#F8FAFC] border border-slate-300 rounded-xl p-1">
                  <button
                    type="button"
                    onClick={() => setNpkUseSplit(false)}
                    className={`min-h-[38px] px-3 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 ${
                      !npkUseSplit ? 'bg-[#2D6A4F] text-white' : 'text-slate-700'
                    }`}
                  >
                    1 Tahun Penuh
                  </button>
                  <button
                    type="button"
                    onClick={() => setNpkUseSplit(true)}
                    className={`min-h-[38px] px-3 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 ${
                      npkUseSplit ? 'bg-[#2D6A4F] text-white' : 'text-slate-700'
                    }`}
                  >
                    Per 1× Aplikasi ({plan.splitsPerYear}×)
                  </button>
                </div>
              </div>
            </div>

            {/* Evaluasi Jalur Substitusi NPK */}
            <div
              className={`p-4 rounded-xl border-[1.5px] space-y-1.5 ${
                npkResult.evaluation.suitability === 'optimal'
                  ? 'bg-emerald-50/70 border-[#2D6A4F] text-[#1B4332]'
                  : npkResult.evaluation.suitability === 'partial_substitution'
                  ? 'bg-[#FDF6E7] border-[#B58328] text-[#7A5512]'
                  : 'bg-[#FDECEC] border-[#9B2226] text-[#9B2226]'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-sm font-extrabold">{npkResult.evaluation.pathwayTitle}</div>
                <span
                  className={`text-[11px] font-extrabold px-2 py-0.5 rounded-md ${
                    npkResult.evaluation.suitability === 'optimal'
                      ? 'bg-[#1B4332] text-white'
                      : npkResult.evaluation.suitability === 'partial_substitution'
                      ? 'bg-[#B58328] text-white'
                      : 'bg-[#9B2226] text-white'
                  }`}
                >
                  {npkResult.evaluation.badgeLabel}
                </span>
              </div>
              <p className="text-xs leading-relaxed text-[#0F172A]">{npkResult.evaluation.summary}</p>
              <p className="text-xs font-semibold leading-relaxed text-[#0F172A]">
                Rekomendasi: {npkResult.evaluation.recommendation}
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-[#F8FAFC] border border-slate-200 space-y-2.5">
                <div className="text-xs font-bold uppercase text-slate-600">
                  Jangkar Unsur Pembatas Terkecil (Zero Overdose)
                </div>
                <div className="text-xl sm:text-2xl font-extrabold text-[#1B4332] tabular-nums break-words">
                  {npkResult.npkKg} kg {npkResult.formulaLabel} ({npkResult.npkSacks} sak)
                </div>
                <p className="text-xs text-slate-700 leading-relaxed">
                  Unsur pembatas terkecil: <strong>{npkResult.limitingNutrient}</strong>. Dosis NPK dikunci agar tidak ada hara yang melampaui target Smart PMH.
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-xs tabular-nums">
                  <div className="bg-white rounded-lg p-2 border border-slate-200">
                    <div className="text-slate-500">Cakupan N</div>
                    <div className="font-extrabold text-[#0F172A]">{npkResult.coveragePct.N}%</div>
                  </div>
                  <div className="bg-white rounded-lg p-2 border border-slate-200">
                    <div className="text-slate-500">Cakupan P₂O₅</div>
                    <div className="font-extrabold text-[#0F172A]">{npkResult.coveragePct.P2O5}%</div>
                  </div>
                  <div className="bg-white rounded-lg p-2 border border-slate-200">
                    <div className="text-slate-500">Cakupan K₂O</div>
                    <div className="font-extrabold text-[#0F172A]">{npkResult.coveragePct.K2O}%</div>
                  </div>
                  <div className="bg-white rounded-lg p-2 border border-slate-200">
                    <div className="text-slate-500">Cakupan MgO</div>
                    <div className="font-extrabold text-[#0F172A]">{npkResult.coveragePct.MgO}%</div>
                  </div>
                </div>
                <div className="text-[11px] font-semibold text-slate-700 tabular-nums">
                  {npkResult.suppliedByNpkKg.B2O3 > 0
                    ? `Suplai Boron bawaan NPK: ±${npkResult.suppliedByNpkKg.B2O3} kg setara B₂O₃.`
                    : 'Formula ini tidak mengandung Boron (0% B) — kebutuhan Borat/HGFB wajib ditambah terpisah.'}
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[#F8FAFC] border border-slate-200 space-y-2.5">
                <div className="text-xs font-bold uppercase text-slate-600">
                  Kekurangan Hara Wajib Tambah (Top-Up Pupuk Tunggal)
                </div>
                <div className="grid grid-cols-2 gap-2 text-sm tabular-nums">
                  <div>
                    Urea: <strong>{npkResult.topUpSingleKg.UREA} kg</strong> ({npkResult.topUpSacks.UREA} sak)
                  </div>
                  <div>
                    RP: <strong>{npkResult.topUpSingleKg.RP} kg</strong> ({npkResult.topUpSacks.RP} sak)
                  </div>
                  <div>
                    MOP: <strong>{npkResult.topUpSingleKg.MOP} kg</strong> ({npkResult.topUpSacks.MOP} sak)
                  </div>
                  <div>
                    Dolomit: <strong>{npkResult.topUpSingleKg.DOLOMIT} kg</strong> ({npkResult.topUpSacks.DOLOMIT} sak)
                  </div>
                </div>
                <p className="text-xs text-slate-600 pt-1 border-t border-slate-200">
                  Catatan jeda kimia: aplikasikan top-up Dolomit minimal ≥21 hari terpisah dari Urea maupun NPK majemuk agar Nitrogen tidak menguap.
                </p>
              </div>
            </div>
          </div>
        )}
      </section>
        </div>
      )}

      {/* Tab 3: Fertilization History */}
      {activeKebunTab === 'riwayat' && (
      <section className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-base font-bold text-[#0F172A]">Riwayat Realisasi Pemupukan Blok</h2>
          <span className="text-xs font-semibold text-slate-600 tabular-nums">
            {blockFerts.length} aplikasi tercatat
          </span>
        </div>
        {blockFerts.length === 0 ? (
          <div className="p-6 text-center text-sm text-slate-600">
            Belum ada catatan pemupukan untuk blok ini.
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {blockFerts.map((f) => (
              <div key={f.id} className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-bold text-[#0F172A]">
                    {FERTILIZER_LABELS[f.fertilizer_type]}
                  </div>
                  <div className="text-xs text-slate-600 mt-0.5 tabular-nums">
                    {f.date} · {f.split_phase}
                    {f.risk_override_confirmed && (
                      <span className="text-[#9B2226] font-bold"> · Override Jeda Kimiawi</span>
                    )}
                  </div>
                </div>
                <div className="text-left sm:text-right tabular-nums">
                  <div className="text-sm font-extrabold text-[#1B4332]">
                    {f.sacks_used} sak ({f.total_kg} kg)
                  </div>
                  <div className="text-xs text-slate-600">
                    Biaya total: {formatIdr(f.fertilizer_cost_idr + f.labor_cost_idr)}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
      )}

      {/* Add Block Modal */}
      {showAddBlockModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-block-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowAddBlockModal(false);
          }}
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-[2px] flex items-end md:items-center justify-center p-0 md:p-4"
        >
          <div className="bg-white w-full md:max-w-2xl rounded-t-2xl md:rounded-2xl border border-slate-200 shadow-xl overflow-hidden max-h-[92vh] flex flex-col">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 id="add-block-title" className="text-lg font-bold text-[#0F172A]">
                Daftarkan Blok Kebun &amp; Identitas Pengabdian Baru
              </h2>
              <button
                type="button"
                onClick={() => setShowAddBlockModal(false)}
                aria-label="Tutup form tambah blok"
                className="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateBlock} className="p-5 overflow-y-auto space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="nb-farmer" className="block text-xs font-bold text-slate-700 mb-1">
                    Nama Petani Binaan
                  </label>
                  <input
                    id="nb-farmer"
                    type="text"
                    maxLength={120}
                    placeholder="Mis. Agus Santoso"
                    value={newFarmerName}
                    onChange={(e) => setNewFarmerName(e.target.value)}
                    required
                    className="w-full min-h-[48px] px-3 rounded-xl border-[1.5px] border-[#CBD5E1] text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="nb-village" className="block text-xs font-bold text-slate-700 mb-1">
                    Nama Desa / Kecamatan
                  </label>
                  <input
                    id="nb-village"
                    type="text"
                    maxLength={120}
                    value={newVillageName}
                    onChange={(e) => setNewVillageName(e.target.value)}
                    required
                    className="w-full min-h-[48px] px-3 rounded-xl border-[1.5px] border-[#CBD5E1] text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="nb-group" className="block text-xs font-bold text-slate-700 mb-1">
                    Kode Kelompok Tani / Wilayah
                  </label>
                  <input
                    id="nb-group"
                    type="text"
                    maxLength={64}
                    placeholder="KT-MAKMUR-01"
                    value={newGroupCode}
                    onChange={(e) => setNewGroupCode(e.target.value)}
                    required
                    className="w-full min-h-[48px] px-3 rounded-xl border-[1.5px] border-[#CBD5E1] text-sm font-mono uppercase"
                  />
                </div>
                <div>
                  <label htmlFor="nb-cohort" className="block text-xs font-bold text-slate-700 mb-1">
                    Kelompok Perlakuan Riset
                  </label>
                  <select
                    id="nb-cohort"
                    value={newCohort}
                    onChange={(e) => setNewCohort(e.target.value as TreatmentCohort)}
                    className="w-full min-h-[48px] px-3 rounded-xl border-[1.5px] border-[#CBD5E1] bg-white text-sm font-semibold"
                  >
                    <option value="PERLAKUAN_PMH_UTAMA">Perlakuan PMH Utama</option>
                    <option value="DEMPLOT_PENDAMPINGAN">Demplot Pendampingan</option>
                    <option value="BLOK_KONTROL_SWADAYA">Blok Kontrol Swadaya</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div className="sm:col-span-2">
                  <label htmlFor="nb-block" className="block text-xs font-bold text-slate-700 mb-1">
                    Nama Blok
                  </label>
                  <input
                    id="nb-block"
                    type="text"
                    maxLength={120}
                    placeholder="Blok E - Sungai Jernih"
                    value={newBlockName}
                    onChange={(e) => setNewBlockName(e.target.value)}
                    required
                    className="w-full min-h-[48px] px-3 rounded-xl border-[1.5px] border-[#CBD5E1] text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="nb-area" className="block text-xs font-bold text-slate-700 mb-1">
                    Luas (ha)
                  </label>
                  <input
                    id="nb-area"
                    type="number"
                    step="any"
                    min="0.01"
                    max="10000"
                    value={newAreaHa}
                    onChange={(e) => setNewAreaHa(e.target.value)}
                    required
                    className="w-full min-h-[48px] px-3 rounded-xl border-[1.5px] border-[#CBD5E1] text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="nb-palms" className="block text-xs font-bold text-slate-700 mb-1">
                    Pokok Hidup
                  </label>
                  <input
                    id="nb-palms"
                    type="number"
                    min="1"
                    max="1000000"
                    step={1}
                    value={newTotalPalms}
                    onChange={(e) => setNewTotalPalms(e.target.value)}
                    required
                    className="w-full min-h-[48px] px-3 rounded-xl border-[1.5px] border-[#CBD5E1] text-sm tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label htmlFor="nb-year" className="block text-xs font-bold text-slate-700 mb-1">
                    Tahun Tanam
                  </label>
                  <input
                    id="nb-year"
                    type="number"
                    min={1970}
                    max={2100}
                    step={1}
                    value={newPlantingYear}
                    onChange={(e) => setNewPlantingYear(e.target.value)}
                    required
                    className="w-full min-h-[48px] px-3 rounded-xl border-[1.5px] border-[#CBD5E1] text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="nb-soil" className="block text-xs font-bold text-slate-700 mb-1">
                    Jenis Tanah
                  </label>
                  <select
                    id="nb-soil"
                    value={newSoilType}
                    onChange={(e) => setNewSoilType(e.target.value as SoilType)}
                    className="w-full min-h-[48px] px-3 rounded-xl border-[1.5px] border-[#CBD5E1] bg-white text-sm"
                  >
                    <option value="mineral_fertile">Mineral Subur</option>
                    <option value="pmk">PMK (Podsolik)</option>
                    <option value="sandy">Berpasir</option>
                    <option value="peat">Gambut</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="nb-topo" className="block text-xs font-bold text-slate-700 mb-1">
                    Topografi
                  </label>
                  <select
                    id="nb-topo"
                    value={newTopography}
                    onChange={(e) => setNewTopography(e.target.value as Topography)}
                    className="w-full min-h-[48px] px-3 rounded-xl border-[1.5px] border-[#CBD5E1] bg-white text-sm"
                  >
                    <option value="flat">Datar (&lt;8%)</option>
                    <option value="undulating">Bergelombang (8–15%)</option>
                    <option value="hilly">Berbukit (&gt;15%)</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="nb-seed" className="block text-xs font-bold text-slate-700 mb-1">
                    Status Bibit
                  </label>
                  <select
                    id="nb-seed"
                    value={newSeedStatus}
                    onChange={(e) => setNewSeedStatus(e.target.value as SeedStatus)}
                    className="w-full min-h-[48px] px-3 rounded-xl border-[1.5px] border-[#CBD5E1] bg-white text-sm"
                  >
                    <option value="certified">Bersertifikat PPKS</option>
                    <option value="non_certified">Non-Sertifikat (75%)</option>
                  </select>
                </div>
              </div>

              <GardenLocationPicker
                coords={newLat !== null && newLng !== null ? { lat: newLat, lng: newLng } : null}
                onChangeCoords={(picked) => {
                  setNewLat(picked?.lat ?? null);
                  setNewLng(picked?.lng ?? null);
                }}
                helperText="Pilih titik blok kebun melalui GPS, Google Maps, atau masukkan koordinat lahan langsung."
              />

              {blockError && (
                <div role="alert" className="p-3 rounded-xl bg-[#FDECEC] text-[#9B2226] text-sm font-semibold">
                  {blockError}
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddBlockModal(false)}
                  className="min-h-[48px] px-4 py-2 rounded-xl border-[1.5px] border-[#CBD5E1] text-sm font-semibold text-slate-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="min-h-[48px] px-5 py-2 rounded-xl bg-[#1B4332] hover:bg-[#2D6A4F] text-white text-sm font-bold"
                >
                  Simpan Blok &amp; Hitung PMH
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
