import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Lock,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import type { BlockProfile, FarmerViewMode, LandClass, SeedStatus } from '../../types/agronomy';
import {
  COMPOUND_FORMULA_SPECS,
  EXPERT_EVIDENCE_ITEMS,
  EXPERT_PHASE_LABELS,
  PILOT_BLOCK_BENCHMARKS,
  PPKS_2025_PRODUCTION_STANDARDS,
  isExpertPhaseTm,
  isSimpleStageTm,
  type CompoundFormulaOption,
  type ExpertPhaseCode,
  type ExpertSlopeKind,
  type FertilizerScheme,
  type LsuProStatus,
  type PhosphateSource,
  type SimpleSoilKind,
  type SimpleStageCode,
  type SimpleTopographyKind,
} from '../../data/fertilizerKnowledge';
import { classifyLand, deriveBlockStageDefaults } from '../../utils/agronomyEngine';
import {
  calculateExpertPrecisionPlan,
  calculateSimplePpksPlan,
  convertElementalBoronToB2O3,
  routeFertilizerMode,
  type FertilizerAdvisoryMode,
  type NutrientBalanceVerification,
} from '../../utils/dualModeFertilizerEngine';
import {
  loadBlockEvidenceVerifications,
  saveBlockEvidenceVerifications,
  validateEvidenceRecord,
  type EvidenceVerificationMap,
  type EvidenceVerificationRecord,
} from '../../utils/evidenceGate';
import { parseLocaleNumber } from '../../utils/formHelpers';

interface DualModeFertilizerSectionProps {
  block: BlockProfile;
  farmerMode: FarmerViewMode;
  canAccessExpertMode?: boolean;
}

function deriveDefaultsFromBlock(block: BlockProfile, currentYear = new Date().getFullYear()) {
  const stageDefaults = deriveBlockStageDefaults(
    block.planting_year,
    currentYear,
    block.planting_month
  );
  const simpleStage: SimpleStageCode = stageDefaults.simpleStage;
  const expertPhase: ExpertPhaseCode = stageDefaults.expertPhase;

  const simpleSoil: SimpleSoilKind = block.soil_type === 'peat' ? 'gambut' : 'mineral';
  const simpleTopo: SimpleTopographyKind =
    block.topography === 'hilly' || block.topography === 'undulating' || block.soil_type === 'sandy'
      ? 'bukit_teras_pasir'
      : 'datar';

  const landClass: LandClass = classifyLand(block.soil_type, block.topography);
  const slopeKind: ExpertSlopeKind =
    block.soil_type === 'sandy'
      ? 'pasir_spodosol'
      : block.topography === 'hilly'
      ? 'teras_gt15'
      : block.topography === 'undulating'
      ? 'bukit_8_15'
      : 'datar_lt8';

  const sph = block.area_ha > 0 ? Math.round(block.total_palms / block.area_ha) : 136;

  // Derive LSU status if lab correction is recorded
  let lsuNStatus: LsuProStatus = 'normal';
  if (block.lab_correction?.lsuNPercent !== undefined) {
    if (block.lab_correction.lsuNPercent < 2.5) lsuNStatus = 'defisit';
    else if (block.lab_correction.lsuNPercent > 2.8) lsuNStatus = 'surplus';
  }
  let lsuKStatus: LsuProStatus = 'normal';
  if (block.lab_correction?.lsuKPercent !== undefined) {
    if (block.lab_correction.lsuKPercent < 1.0) lsuKStatus = 'defisit';
    else if (block.lab_correction.lsuKPercent > 1.3) lsuKStatus = 'surplus';
  }

  const dataAvailableIds: string[] = [];
  if (block.lab_correction?.ssuPh !== undefined) dataAvailableIds.push('soil_ssu_0_60');
  if (block.lab_correction?.lsuNPercent !== undefined) dataAvailableIds.push('leaf_lsu_17');
  if (block.seed_status === 'certified') dataAvailableIds.push('seed_cert_doc');
  if (block.center_lat !== null && block.center_lng !== null) dataAvailableIds.push('slope_spatial_gis');

  return {
    simpleStage,
    expertPhase,
    isCurrentYearPlanting: stageDefaults.isCurrentYearPlanting,
    isFuturePlanting: stageDefaults.isFuturePlanting,
    simpleSoil,
    simpleTopo,
    landClass,
    slopeKind,
    sph,
    lsuNStatus,
    lsuKStatus,
    dataAvailableIds,
    lsuProActive:
      block.lab_correction?.lsuNPercent !== undefined ||
      block.lab_correction?.lsuKPercent !== undefined,
  };
}

export const DualModeFertilizerSection: React.FC<DualModeFertilizerSectionProps> = ({
  block,
  farmerMode,
  canAccessExpertMode = false,
}) => {
  const initial = useMemo(() => deriveDefaultsFromBlock(block), [block]);

  // Mode selector synced initially with farmerMode; Mode Pakar restricted to Admin/Owner
  const [advisoryMode, setAdvisoryMode] = useState<FertilizerAdvisoryMode>(
    canAccessExpertMode && farmerMode === 'profesional' ? 'pakar' : 'sederhana'
  );
  const [autoSyncFarmerMode, setAutoSyncFarmerMode] = useState(true);

  useEffect(() => {
    if (!canAccessExpertMode) {
      setAdvisoryMode('sederhana');
      return;
    }
    if (autoSyncFarmerMode) {
      setAdvisoryMode(farmerMode === 'profesional' ? 'pakar' : 'sederhana');
    }
  }, [farmerMode, autoSyncFarmerMode, canAccessExpertMode]);

  const effectiveAdvisoryMode: FertilizerAdvisoryMode = canAccessExpertMode
    ? advisoryMode
    : 'sederhana';

  // Mode Sederhana State
  const [simpleStage, setSimpleStage] = useState<SimpleStageCode>(initial.simpleStage);
  const [simpleSoil, setSimpleSoil] = useState<SimpleSoilKind>(initial.simpleSoil);
  const [simpleTopo, setSimpleTopo] = useState<SimpleTopographyKind>(initial.simpleTopo);
  const [simpleScheme, setSimpleScheme] = useState<FertilizerScheme>('tunggal');
  const [simpleCompoundFormula, setSimpleCompoundFormula] =
    useState<CompoundFormulaOption>('STANDARD_PPKS');
  const [simpleAreaHa, setSimpleAreaHa] = useState<string>(String(block.area_ha));
  const [simpleSph, setSimpleSph] = useState<string>(String(initial.sph));
  const [showPpksYieldRef, setShowPpksYieldRef] = useState(false);

  // Mode Pakar State
  const [pilotCode, setPilotCode] = useState<string>('');
  const [expertPhase, setExpertPhase] = useState<ExpertPhaseCode>(initial.expertPhase);
  const [expertLandClass, setExpertLandClass] = useState<LandClass>(initial.landClass);
  const [expertSlopeKind, setExpertSlopeKind] = useState<ExpertSlopeKind>(initial.slopeKind);
  const [expertSlopePct, setExpertSlopePct] = useState<string>(
    initial.slopeKind === 'teras_gt15' ? '18' : initial.slopeKind === 'bukit_8_15' ? '12' : '4'
  );
  const [expertSeedStatus, setExpertSeedStatus] = useState<SeedStatus>(block.seed_status);
  const [expertVariety, setExpertVariety] = useState<
    'PPKS Yangambi' | 'PPKS Simalungun' | 'BL1 (Lonsum)' | 'BL7 (Lonsum)'
  >('PPKS Yangambi');
  const [expertTargetTbs, setExpertTargetTbs] = useState<string>('');
  const [expertJangkos, setExpertJangkos] = useState<boolean>(false);
  const [expertLsuPro, setExpertLsuPro] = useState<boolean>(initial.lsuProActive);
  const [expertLsuN, setExpertLsuN] = useState<LsuProStatus>(initial.lsuNStatus);
  const [expertLsuK, setExpertLsuK] = useState<LsuProStatus>(initial.lsuKStatus);
  const [expertPhosphateSource, setExpertPhosphateSource] = useState<PhosphateSource>('RP');
  const [expertScheme, setExpertScheme] = useState<FertilizerScheme>('tunggal');
  const [expertCompoundFormula, setExpertCompoundFormula] =
    useState<CompoundFormulaOption>('STANDARD_PPKS');
  const [expertAreaHa, setExpertAreaHa] = useState<string>(String(block.area_ha));
  const [expertSph, setExpertSph] = useState<string>(String(initial.sph));
  const [evidenceVerifications, setEvidenceVerifications] = useState<EvidenceVerificationMap>(() =>
    loadBlockEvidenceVerifications(block.id)
  );
  const [editingEvidenceId, setEditingEvidenceId] = useState<string | null>(null);
  const [evidenceDraft, setEvidenceDraft] = useState<EvidenceVerificationRecord>({
    docRef: '',
    testDate: '',
    issuer: '',
    verifier: '',
  });
  const [evidenceFormError, setEvidenceFormError] = useState('');
  const [showSpatialGovernance, setShowSpatialGovernance] = useState(false);

  // Auto-reset NPK 13.8.27.4 + 0.5% B if user switches back to TBM stages
  const simpleIsTm = isSimpleStageTm(simpleStage);
  const expertIsTm = isExpertPhaseTm(expertPhase);

  useEffect(() => {
    if (!simpleIsTm && simpleCompoundFormula === 'NPK_13_8_27_4_B05') {
      setSimpleCompoundFormula('STANDARD_PPKS');
    }
  }, [simpleIsTm, simpleCompoundFormula]);

  useEffect(() => {
    if (!expertIsTm && expertCompoundFormula === 'NPK_13_8_27_4_B05') {
      setExpertCompoundFormula('STANDARD_PPKS');
    }
  }, [expertIsTm, expertCompoundFormula]);

  // Re-sync inputs when user changes active block
  const syncFromActiveBlock = () => {
    const d = deriveDefaultsFromBlock(block);
    setSimpleStage(d.simpleStage);
    setSimpleSoil(d.simpleSoil);
    setSimpleTopo(d.simpleTopo);
    setSimpleAreaHa(String(block.area_ha));
    setSimpleSph(String(d.sph));

    setPilotCode('');
    setExpertPhase(d.expertPhase);
    setExpertLandClass(d.landClass);
    setExpertSlopeKind(d.slopeKind);
    setExpertSlopePct(d.slopeKind === 'teras_gt15' ? '18' : d.slopeKind === 'bukit_8_15' ? '12' : '4');
    setExpertSeedStatus(block.seed_status);
    setExpertVariety('PPKS Yangambi');
    setExpertTargetTbs('');
    setExpertLsuPro(d.lsuProActive);
    setExpertLsuN(d.lsuNStatus);
    setExpertLsuK(d.lsuKStatus);
    setExpertPhosphateSource('RP');
    setExpertAreaHa(String(block.area_ha));
    setExpertSph(String(d.sph));
    setEvidenceVerifications(loadBlockEvidenceVerifications(block.id));
    setEditingEvidenceId(null);
    setEvidenceFormError('');
  };

  useEffect(() => {
    syncFromActiveBlock();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    block.id,
    block.area_ha,
    block.total_palms,
    block.planting_year,
    block.soil_type,
    block.topography,
    block.seed_status,
    block.center_lat,
    block.center_lng,
    block.lab_correction?.lsuNPercent,
    block.lab_correction?.lsuPPercent,
    block.lab_correction?.lsuKPercent,
    block.lab_correction?.lsuMgPercent,
    block.lab_correction?.ssuPh,
  ]);

  const handleSelectPilotBlock = (code: string) => {
    setPilotCode(code);
    const pilot = PILOT_BLOCK_BENCHMARKS.find((b) => b.code === code);
    if (!pilot) {
      syncFromActiveBlock();
      return;
    }
    setExpertVariety(pilot.variety);
    setExpertSlopeKind(pilot.slopeKind);
    setExpertSlopePct(
      pilot.slopeKind === 'teras_gt15' ? '18' : pilot.slopeKind === 'bukit_8_15' ? '12' : '4'
    );
    setExpertLandClass('S1');
    setExpertPhase('TM_DEWASA');
    setExpertSeedStatus('certified');
    setExpertTargetTbs(String(pilot.targetTbsTonHaYr));
    setExpertPhosphateSource('TSP');
  };

  const openEvidenceEditor = (id: string) => {
    const existing = evidenceVerifications[id];
    setEditingEvidenceId(id);
    setEvidenceDraft({
      docRef: existing?.docRef ?? '',
      testDate: existing?.testDate ?? '',
      issuer: existing?.issuer ?? '',
      verifier: existing?.verifier ?? '',
    });
    setEvidenceFormError('');
  };

  const handleSaveEvidenceRecord = (id: string) => {
    const check = validateEvidenceRecord(evidenceDraft);
    if (!check.complete) {
      setEvidenceFormError(`Lengkapi: ${check.missingFields.join(', ')}.`);
      return;
    }
    const next: EvidenceVerificationMap = {
      ...evidenceVerifications,
      [id]: {
        docRef: evidenceDraft.docRef.trim(),
        testDate: evidenceDraft.testDate.trim(),
        issuer: evidenceDraft.issuer.trim(),
        verifier: evidenceDraft.verifier.trim(),
        updatedAt: new Date().toISOString(),
      },
    };
    setEvidenceVerifications(next);
    saveBlockEvidenceVerifications(block.id, next);
    setEditingEvidenceId(null);
    setEvidenceFormError('');
  };

  const handleClearEvidenceRecord = (id: string) => {
    const next: EvidenceVerificationMap = { ...evidenceVerifications };
    delete next[id];
    setEvidenceVerifications(next);
    saveBlockEvidenceVerifications(block.id, next);
    if (editingEvidenceId === id) {
      setEditingEvidenceId(null);
      setEvidenceFormError('');
    }
  };

  const routingInfo = useMemo(
    () =>
      routeFertilizerMode({
        explicitPreference: effectiveAdvisoryMode,
        hasLandClassS1S3: effectiveAdvisoryMode === 'pakar',
        hasSlopeOrSpodosol:
          effectiveAdvisoryMode === 'pakar' &&
          (expertSlopeKind === 'teras_gt15' || expertSlopeKind === 'pasir_spodosol'),
        hasSeedCertificationOrVariety: effectiveAdvisoryMode === 'pakar',
        hasTargetTbs: effectiveAdvisoryMode === 'pakar' && Boolean(expertTargetTbs),
        hasJangkos: effectiveAdvisoryMode === 'pakar' && expertJangkos,
        hasLsuPro: effectiveAdvisoryMode === 'pakar' && expertLsuPro,
        hasPilotBlockEvaluation: effectiveAdvisoryMode === 'pakar' && Boolean(pilotCode),
        hasEvidenceScoreEval: effectiveAdvisoryMode === 'pakar',
      }),
    [effectiveAdvisoryMode, expertSlopeKind, expertTargetTbs, expertJangkos, expertLsuPro, pilotCode]
  );

  const parsedSimpleArea = parseLocaleNumber(simpleAreaHa);
  const parsedSimpleSph = parseLocaleNumber(simpleSph);
  const simplePlan = useMemo(
    () =>
      calculateSimplePpksPlan({
        stage: simpleStage,
        soilKind: simpleSoil,
        topography: simpleTopo,
        scheme: simpleScheme,
        compoundFormula: simpleCompoundFormula,
        areaHa: Number.isFinite(parsedSimpleArea) && parsedSimpleArea > 0 ? parsedSimpleArea : 1,
        sph: Number.isFinite(parsedSimpleSph) && parsedSimpleSph > 0 ? Math.round(parsedSimpleSph) : 136,
      }),
    [simpleStage, simpleSoil, simpleTopo, simpleScheme, simpleCompoundFormula, parsedSimpleArea, parsedSimpleSph]
  );

  const parsedExpertSlope = parseLocaleNumber(expertSlopePct);
  const parsedExpertTarget = parseLocaleNumber(expertTargetTbs);
  const parsedExpertArea = parseLocaleNumber(expertAreaHa);
  const parsedExpertSph = parseLocaleNumber(expertSph);
  const expertPlan = useMemo(
    () =>
      calculateExpertPrecisionPlan({
        phase: expertPhase,
        landClass: expertLandClass,
        slopeKind: expertSlopeKind,
        slopePct: Number.isFinite(parsedExpertSlope) ? parsedExpertSlope : 4,
        seedStatus: expertSeedStatus,
        variety: expertVariety,
        targetTbsOverrideTonHaYr:
          expertTargetTbs.trim() !== '' && Number.isFinite(parsedExpertTarget)
            ? parsedExpertTarget
            : undefined,
        jangkosActive: expertJangkos,
        lsuProActive: expertLsuPro,
        lsuNStatus: expertLsuN,
        lsuKStatus: expertLsuK,
        phosphateSource: expertPhosphateSource,
        scheme: expertScheme,
        compoundFormula: expertCompoundFormula,
        areaHa: Number.isFinite(parsedExpertArea) && parsedExpertArea > 0 ? parsedExpertArea : 1,
        sph: Number.isFinite(parsedExpertSph) && parsedExpertSph > 0 ? Math.round(parsedExpertSph) : 136,
        evidenceChecklistIds: [],
        evidenceDataAvailableIds: initial.dataAvailableIds,
        evidenceVerifications,
        pilotBlockCode: pilotCode || null,
      }),
    [
      expertPhase,
      expertLandClass,
      expertSlopeKind,
      parsedExpertSlope,
      expertSeedStatus,
      expertVariety,
      expertTargetTbs,
      parsedExpertTarget,
      expertJangkos,
      expertLsuPro,
      expertLsuN,
      expertLsuK,
      expertPhosphateSource,
      expertScheme,
      expertCompoundFormula,
      parsedExpertArea,
      parsedExpertSph,
      initial.dataAvailableIds,
      evidenceVerifications,
      pilotCode,
    ]
  );

  const activeFrequency =
    effectiveAdvisoryMode === 'sederhana' ? simplePlan.frequency : expertPlan.frequency;

  return (
    <section
      aria-labelledby="dual-mode-pupuk-heading"
      className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-5"
    >
      {/* Header & Dual-Mode Selector */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div className="flex-1 min-w-0">
          <div className="flex items-start sm:items-center gap-2">
            <SlidersHorizontal className="w-5 h-5 text-[#1B4332] shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
            <h2 id="dual-mode-pupuk-heading" className="text-base sm:text-lg font-extrabold text-[#0F172A] break-words">
              {canAccessExpertMode
                ? 'Rekomendasi Dosis Pupuk Dual-Mode (PPKS 2025 vs Mode Pakar)'
                : 'Rekomendasi Dosis Pupuk Standar (PPKS 2025)'}
            </h2>
          </div>
          <p className="text-xs text-slate-600 mt-1 break-words">{routingInfo.reason}</p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 min-w-0 xl:shrink-0">
          {canAccessExpertMode && (
            <div
              role="group"
              aria-label="Pilih mode rekomendasi dosis pupuk"
              className="grid grid-cols-2 sm:inline-flex w-full sm:w-auto bg-[#F8FAFC] border border-slate-300 rounded-xl p-1 gap-1 sm:gap-0 min-w-0"
            >
              <button
                type="button"
                data-testid="mode-btn-sederhana"
                onClick={() => {
                  setAutoSyncFarmerMode(false);
                  setAdvisoryMode('sederhana');
                }}
                className={`min-h-[44px] px-2 sm:px-3.5 py-1.5 rounded-lg text-[11px] sm:text-xs font-bold leading-tight transition-colors text-center break-words ${
                  effectiveAdvisoryMode === 'sederhana'
                    ? 'bg-[#1B4332] text-white'
                    : 'text-slate-700 hover:bg-slate-200/70'
                }`}
              >
                Mode Sederhana (PPKS 2025)
              </button>
              <button
                type="button"
                data-testid="mode-btn-pakar"
                onClick={() => {
                  setAutoSyncFarmerMode(false);
                  setAdvisoryMode('pakar');
                }}
                className={`min-h-[44px] px-2 sm:px-3.5 py-1.5 rounded-lg text-[11px] sm:text-xs font-bold leading-tight transition-colors text-center break-words ${
                  effectiveAdvisoryMode === 'pakar'
                    ? 'bg-[#1B4332] text-white'
                    : 'text-slate-700 hover:bg-slate-200/70'
                }`}
              >
                Mode Pakar (Presisi)
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={syncFromActiveBlock}
            className="w-full sm:w-auto min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-[#0F172A] sm:shrink-0 text-center"
          >
            Muat dari Blok Aktif
          </button>
        </div>
      </div>

      {/* Smart Frequency Banner (2x vs 3x) */}
      <div className="px-4 py-3 rounded-xl bg-[#F8FAFC] flex flex-col md:flex-row md:items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-xs font-bold uppercase tracking-wide text-[#1B4332] break-words">
            Smart Frequency: {activeFrequency.splitsPerYear}× Aplikasi / Tahun (
            {activeFrequency.splitRatioLabel})
          </div>
          <p className="text-xs text-slate-700 mt-0.5 break-words">{activeFrequency.agronomicReason}</p>
        </div>
        <div className="text-xs font-bold text-[#0F172A] tabular-nums break-words md:shrink-0">
          {activeFrequency.calendarLabels.join(' · ')}
        </div>
      </div>

      {effectiveAdvisoryMode === 'sederhana' ? (
        <div className="space-y-5">
          {/* Quick Inputs Mode Sederhana (3-column wide layout so no select label truncates) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            <div className="min-w-0">
              <label htmlFor="simple-stage" className="block text-xs font-bold text-slate-700 mb-1">
                Umur / Fase Tanaman (PPKS 2025)
              </label>
              <select
                id="simple-stage"
                value={simpleStage}
                onChange={(e) => setSimpleStage(e.target.value as SimpleStageCode)}
                className="w-full min-h-[48px] px-3 rounded-xl border border-slate-300 bg-white text-sm font-semibold"
              >
                <option value="LUBANG_TANAM">Lubang Tanam (TBM 0)</option>
                <option value="TBM_1">TBM-I (1–12 Bulan)</option>
                <option value="TBM_2">TBM-II (16–24 Bulan)</option>
                <option value="TBM_3">TBM-III (28–36 Bulan)</option>
                <option value="TM_3_4">TM 3–4 Tahun</option>
                <option value="TM_5_8">TM 5–8 Tahun</option>
                <option value="TM_9_15">TM 9–15 Tahun</option>
                <option value="TM_16_20">TM 16–20 Tahun</option>
                <option value="TM_GT_20">TM &gt;20 Tahun</option>
              </select>
              {initial.isCurrentYearPlanting && (
                <p className="text-[11px] text-[#2D6A4F] font-medium mt-1 leading-snug">
                  Tanam {block.planting_year} pada tahun berjalan otomatis memakai acuan TBM 1 (≤1 thn); pilih Lubang Tanam hanya untuk persiapan tanam awal.
                </p>
              )}
            </div>

            <div className="min-w-0">
              <label htmlFor="simple-soil" className="block text-xs font-bold text-slate-700 mb-1">
                Jenis Tanah
              </label>
              <select
                id="simple-soil"
                value={simpleSoil}
                onChange={(e) => setSimpleSoil(e.target.value as SimpleSoilKind)}
                className="w-full min-h-[48px] px-3 rounded-xl border border-slate-300 bg-white text-sm font-semibold"
              >
                <option value="mineral">Tanah Mineral</option>
                <option value="gambut">Tanah Gambut</option>
              </select>
            </div>

            <div className="min-w-0">
              <label htmlFor="simple-topo" className="block text-xs font-bold text-slate-700 mb-1">
                Kondisi Topografi
              </label>
              <select
                id="simple-topo"
                value={simpleTopo}
                onChange={(e) => setSimpleTopo(e.target.value as SimpleTopographyKind)}
                className="w-full min-h-[48px] px-3 rounded-xl border border-slate-300 bg-white text-sm font-semibold"
              >
                <option value="datar">Datar (&lt;8°) → 2×/thn</option>
                <option value="bukit_teras_pasir">Berbukit / Teras / Pasir → 3×/thn</option>
              </select>
            </div>

            <div className="min-w-0">
              <label htmlFor="simple-scheme" className="block text-xs font-bold text-slate-700 mb-1">
                Skema Pupuk
              </label>
              <select
                id="simple-scheme"
                value={simpleScheme}
                onChange={(e) => setSimpleScheme(e.target.value as FertilizerScheme)}
                className="w-full min-h-[48px] px-3 rounded-xl border border-slate-300 bg-white text-sm font-semibold"
              >
                <option value="tunggal">Pupuk Tunggal</option>
                <option value="majemuk">Pupuk Majemuk NPK</option>
              </select>
            </div>

            <div className="min-w-0">
              <label htmlFor="simple-area" className="block text-xs font-bold text-slate-700 mb-1">
                Luas Blok (ha)
              </label>
              <input
                id="simple-area"
                type="number"
                step="any"
                min="0.01"
                value={simpleAreaHa}
                onChange={(e) => setSimpleAreaHa(e.target.value)}
                className="w-full min-h-[48px] px-3 rounded-xl border border-slate-300 text-sm font-bold tabular-nums"
              />
            </div>

            <div className="min-w-0">
              <label htmlFor="simple-sph" className="block text-xs font-bold text-slate-700 mb-1">
                Kerapatan Pokok (SPH)
              </label>
              <select
                id="simple-sph"
                value={simpleSph}
                onChange={(e) => setSimpleSph(e.target.value)}
                className="w-full min-h-[48px] px-3 rounded-xl border border-slate-300 bg-white text-sm font-bold tabular-nums"
              >
                <option value="136">136 pokok/ha</option>
                <option value="143">143 pokok/ha</option>
                {simpleSph !== '136' && simpleSph !== '143' && (
                  <option value={simpleSph}>{simpleSph} pokok/ha</option>
                )}
              </select>
            </div>
            {simpleScheme === 'majemuk' && (
              <div className="min-w-0 sm:col-span-2 lg:col-span-3">
                <label htmlFor="simple-compound-formula" className="block text-xs font-bold text-slate-700 mb-1">
                  Pilihan Pupuk Majemuk NPK
                </label>
                <select
                  id="simple-compound-formula"
                  value={simpleCompoundFormula}
                  onChange={(e) => setSimpleCompoundFormula(e.target.value as CompoundFormulaOption)}
                  className="w-full min-h-[48px] px-3 rounded-xl border border-slate-300 bg-white text-sm font-semibold"
                >
                  <option value="STANDARD_PPKS">
                    {simpleIsTm
                      ? 'NPK 13-6-27-4 + 0,65% B (Standar TM)'
                      : simpleSoil === 'gambut'
                      ? 'NPK 12.12.17.2 + 1TE (Standar TBM Gambut)'
                      : 'NPK 12.12.17.2 + TE (Standar TBM Mineral)'}
                  </option>
                  <option value="NPK_15_10_12">
                    {COMPOUND_FORMULA_SPECS.NPK_15_10_12.label}
                  </option>
                  {simpleIsTm && (
                    <option value="NPK_13_8_27_4_B05">
                      {COMPOUND_FORMULA_SPECS.NPK_13_8_27_4_B05.label}
                    </option>
                  )}
                </select>
                <p className="text-[11px] text-slate-600 mt-1 break-words">
                  {simpleCompoundFormula === 'NPK_15_10_12'
                    ? COMPOUND_FORMULA_SPECS.NPK_15_10_12.description
                    : simpleCompoundFormula === 'NPK_13_8_27_4_B05'
                    ? COMPOUND_FORMULA_SPECS.NPK_13_8_27_4_B05.description
                    : 'Formulasi standar PPKS 2025. Opsi NPK 13.8.27.4 + 0,5% B aktif khusus umur TM 3–4 Tahun hingga TM >20 Tahun.'}
                </p>
              </div>
            )}
          </div>

          {/* Note: Hypothesis & Active Compound Banner intentionally omitted in Mode Sederhana */}

          {/* PPKS 2025 Output Table */}
          <div className="space-y-1.5">
            <div className="text-[11px] text-slate-500 sm:hidden">
              Geser tabel ke kanan/kiri untuk melihat seluruh kolom rotasi &amp; sak.
            </div>
            <div className="overflow-x-auto rounded-xl border-[1.5px] border-[#CBD5E1]">
              <table className="w-full min-w-[640px] text-left border-collapse">
              <thead>
                <tr className="bg-[#F8FAFC] border-b border-slate-200 text-xs font-bold text-slate-600 uppercase">
                  <th className="px-4 py-3">Jenis Pupuk ({simplePlan.stageLabel})</th>
                  <th className="px-3 py-3 text-right">Total/Pokok/Thn</th>
                  <th className="px-3 py-3 text-right">
                    {simplePlan.frequency.splitsPerYear === 2 ? 'R1 / Sem I' : 'R1 (35%)'}
                  </th>
                  <th className="px-3 py-3 text-right">
                    {simplePlan.frequency.splitsPerYear === 2 ? 'R2 / Sem II' : 'R2 (35%)'}
                  </th>
                  {simplePlan.frequency.splitsPerYear === 3 && (
                    <th className="px-3 py-3 text-right">R3 (Sisa 30%)</th>
                  )}
                  <th className="px-3 py-3 text-right">Total Blok ({simplePlan.totalPalms} pkk)</th>
                  <th className="px-4 py-3 text-right">Sak 50 kg</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {simplePlan.doses.map((d) => (
                  <tr key={d.fertilizerName} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-bold text-[#0F172A]">{d.fertilizerName}</td>
                    <td className="px-3 py-3 text-right font-bold tabular-nums">
                      {d.annualPerPalm} {d.unit}
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums text-[#2D6A4F] font-semibold">
                      {d.r1PerPalm} {d.unit}
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums text-[#2D6A4F] font-semibold">
                      {d.r2PerPalm} {d.unit}
                    </td>
                    {simplePlan.frequency.splitsPerYear === 3 && (
                      <td className="px-3 py-3 text-right tabular-nums text-[#1B4332] font-bold">
                        {d.r3PerPalm !== null ? `${d.r3PerPalm} ${d.unit}` : '—'}
                      </td>
                    )}
                    <td className="px-3 py-3 text-right tabular-nums font-semibold">
                      {d.totalBlockKg.toLocaleString('id-ID')} kg
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums font-extrabold text-[#1B4332]">
                      {d.totalSacks50kg} sak
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-[#F8FAFC] border-t-2 border-slate-300 text-sm font-extrabold text-[#0F172A]">
                  <td
                    colSpan={simplePlan.frequency.splitsPerYear === 3 ? 5 : 4}
                    className="px-4 py-3"
                  >
                    TOTAL KEBUTUHAN PUPUK BLOK ({simplePlan.areaHa} ha · {simplePlan.totalPalms} pokok)
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums">
                    {simplePlan.grandTotalKgBlock.toLocaleString('id-ID')} kg
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-[#1B4332]">
                    {simplePlan.grandTotalSacks50kg} sak
                  </td>
                </tr>
              </tfoot>
                </table>
              </div>
            </div>

          {/* Nutrient Balance Verification for Majemuk */}
          {simplePlan.scheme === 'majemuk' && simplePlan.nutrientBalance && (
            <NutrientBalanceCard balance={simplePlan.nutrientBalance} />
          )}

          {/* TBM Monthly Breakdown when TBM is selected */}
          {simplePlan.isTbm && (simplePlan.tbmSingleSchedule || simplePlan.tbmCompoundSchedule) && (() => {
            const hasMopOrBorax = Boolean(
              simplePlan.tbmCompoundSchedule?.some((r) => (r.mopG ?? 0) > 0 || (r.boraxG ?? 0) > 0)
            );
            return (
              <div className="p-4 rounded-xl bg-[#F8FAFC] border-[1.5px] border-[#CBD5E1] space-y-2">
                <div className="text-xs font-extrabold uppercase text-[#0F172A] break-words">
                  Rincian Jadwal Umur Bulan PPKS 2025 — {simplePlan.stageLabel} (gram/pohon)
                </div>
                <div className="overflow-x-auto">
                  {simplePlan.tbmSingleSchedule ? (
                    <table className="w-full min-w-[520px] text-xs text-left tabular-nums">
                      <thead>
                        <tr className="border-b border-slate-300 text-slate-600 font-bold">
                          <th className="py-2 pr-3">Umur (bln)</th>
                          <th className="py-2 px-2 text-right">Urea</th>
                          <th className="py-2 px-2 text-right">RP</th>
                          <th className="py-2 px-2 text-right">MOP</th>
                          <th className="py-2 px-2 text-right">Dolomit</th>
                          <th className="py-2 px-2 text-right">Borax</th>
                          {simpleSoil === 'gambut' && (
                            <>
                              <th className="py-2 px-2 text-right">CuEDTA</th>
                              <th className="py-2 pl-2 text-right">ZnEDTA</th>
                            </>
                          )}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {simplePlan.tbmSingleSchedule.map((row, idx) => (
                          <tr key={idx}>
                            <td className="py-2 pr-3 font-bold whitespace-nowrap">
                              {row.month ? `Bulan ${row.month}` : row.stageLabel}
                            </td>
                            <td className="py-2 px-2 text-right">{row.ureaG || '—'}</td>
                            <td className="py-2 px-2 text-right">{row.rpG || '—'}</td>
                            <td className="py-2 px-2 text-right">{row.mopG || '—'}</td>
                            <td className="py-2 px-2 text-right">{row.dolomitG || '—'}</td>
                            <td className="py-2 px-2 text-right">{row.boraxG || '—'}</td>
                            {simpleSoil === 'gambut' && (
                              <>
                                <td className="py-2 px-2 text-right">{row.cuEdtaG || '—'}</td>
                                <td className="py-2 pl-2 text-right">{row.znEdtaG || '—'}</td>
                              </>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  ) : (
                    <table className="w-full min-w-[520px] text-xs text-left tabular-nums">
                      <thead>
                        <tr className="border-b border-slate-300 text-slate-600 font-bold">
                          <th className="py-2 pr-3">Umur (bln)</th>
                          <th className="py-2 px-2 text-right">Urea</th>
                          <th className="py-2 px-2 text-right">
                            {simpleCompoundFormula === 'NPK_15_10_12' ? 'NPK 15.10.12' : 'NPK Majemuk'}
                          </th>
                          {hasMopOrBorax && <th className="py-2 px-2 text-right">MOP</th>}
                          <th className="py-2 px-2 text-right">Dolomit</th>
                          <th className="py-2 px-2 text-right">RP</th>
                          {hasMopOrBorax && <th className="py-2 px-2 text-right">Borax</th>}
                          {simpleSoil === 'gambut' && (
                            <>
                              <th className="py-2 px-2 text-right">CuEDTA</th>
                              <th className="py-2 pl-2 text-right">ZnEDTA</th>
                            </>
                          )}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {simplePlan.tbmCompoundSchedule?.map((row, idx) => (
                          <tr key={idx}>
                            <td className="py-2 pr-3 font-bold whitespace-nowrap">
                              {row.month ? `Bulan ${row.month}` : row.stageLabel}
                            </td>
                            <td className="py-2 px-2 text-right">{row.ureaG || '—'}</td>
                            <td className="py-2 px-2 text-right">{row.npkG || '—'}</td>
                            {hasMopOrBorax && <td className="py-2 px-2 text-right">{row.mopG || '—'}</td>}
                            <td className="py-2 px-2 text-right">{row.dolomitG || '—'}</td>
                            <td className="py-2 px-2 text-right">{row.rpG || '—'}</td>
                            {hasMopOrBorax && <td className="py-2 px-2 text-right">{row.boraxG || '—'}</td>}
                            {simpleSoil === 'gambut' && (
                              <>
                                <td className="py-2 px-2 text-right">{row.cuEdtaG || '—'}</td>
                                <td className="py-2 pl-2 text-right">{row.znEdtaG || '—'}</td>
                              </>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>
            );
          })()}

          {/* Collapsible PPKS 2025 S1/S2/S3 Production Table */}
          <div>
            <button
              type="button"
              onClick={() => setShowPpksYieldRef((v) => !v)}
              className="min-h-[48px] px-4 py-2 rounded-xl border-[1.5px] border-[#CBD5E1] bg-white hover:bg-slate-50 text-xs font-bold text-[#0F172A] flex items-center gap-2"
            >
              <span>Standar Produksi TBS PPKS 2025 (Kelas S1 / S2 / S3, Umur 3–25 Thn)</span>
              {showPpksYieldRef ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>

            {showPpksYieldRef && (
              <div className="mt-3 overflow-x-auto rounded-xl border-[1.5px] border-[#CBD5E1] max-h-72">
                <table className="w-full text-xs text-left tabular-nums">
                  <thead className="bg-[#F8FAFC] sticky top-0 border-b border-slate-200 font-bold text-slate-700">
                    <tr>
                      <th className="px-3 py-2">Umur (Thn)</th>
                      <th className="px-3 py-2 text-right">TBS S1 (t/ha)</th>
                      <th className="px-3 py-2 text-right">TBS S2 (t/ha)</th>
                      <th className="px-3 py-2 text-right">TBS S3 (t/ha)</th>
                      <th className="px-3 py-2 text-right">Tandan S1/S2/S3</th>
                      <th className="px-3 py-2 text-right">Bobot Tandan (kg)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {PPKS_2025_PRODUCTION_STANDARDS.map((r) => (
                      <tr key={r.ageYears} className="hover:bg-slate-50">
                        <td className="px-3 py-1.5 font-bold">{r.ageYears}</td>
                        <td className="px-3 py-1.5 text-right">{r.tbsTonHa.S1.toFixed(2)}</td>
                        <td className="px-3 py-1.5 text-right">{r.tbsTonHa.S2.toFixed(2)}</td>
                        <td className="px-3 py-1.5 text-right">{r.tbsTonHa.S3.toFixed(2)}</td>
                        <td className="px-3 py-1.5 text-right">
                          {r.bunchesPerPalm.S1.toFixed(1)} / {r.bunchesPerPalm.S2.toFixed(1)} /{' '}
                          {r.bunchesPerPalm.S3.toFixed(1)}
                        </td>
                        <td className="px-3 py-1.5 text-right">
                          {r.bunchWeightKg.S1.toFixed(1)} / {r.bunchWeightKg.S2.toFixed(1)} /{' '}
                          {r.bunchWeightKg.S3.toFixed(1)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Guardrail Notices */}
          <div className="p-4 rounded-xl bg-[#F8FAFC] border border-slate-200 space-y-1.5">
            <div className="text-xs font-extrabold uppercase text-[#0F172A]">
              Guardrails Agronomi &amp; Jeda Kimiawi Wajib
            </div>
            <ul className="list-disc list-inside text-xs text-slate-700 space-y-1">
              {simplePlan.guardrailNotices.map((msg, idx) => (
                <li key={idx}>{msg}</li>
              ))}
            </ul>
          </div>
        </div>
      ) : (
        /* ================= MODE PAKAR (PRECISION AGRONOMY ENGINE) ================= */
        <div className="space-y-5">
          {/* Pilot Block Benchmark Preset Bar */}
          <div className="p-4 rounded-xl bg-[#F8FAFC] flex flex-col md:flex-row md:items-end justify-between gap-3">
            <div className="flex-1 min-w-0">
              <label htmlFor="expert-pilot" className="block text-xs font-bold text-slate-700 mb-1">
                Evaluasi Blok Pilot / Benchmark Target Tinggi (BLK-01 s.d. BLK-12)
              </label>
              <select
                id="expert-pilot"
                value={pilotCode}
                onChange={(e) => handleSelectPilotBlock(e.target.value)}
                className="w-full min-h-[48px] px-3 rounded-xl border border-slate-300 bg-white text-sm font-semibold"
              >
                <option value="">Input Kustom / Blok Kebun Aktif ({block.block_name})</option>
                {PILOT_BLOCK_BENCHMARKS.map((pb) => (
                  <option key={pb.code} value={pb.code}>
                    {pb.code} · {pb.variety} · {pb.typology} · Target {pb.targetTbsTonHaYr.toFixed(1)} t/ha ({pb.splitLabel})
                  </option>
                ))}
              </select>
            </div>
            <div className="text-xs text-slate-600 tabular-nums shrink-0">
              Target TBS Model:{' '}
              <strong className="text-[#1B4332] text-sm">
                {expertPlan.targetTbsTonHaYr.toFixed(1)} t/ha/thn
              </strong>
            </div>
          </div>

          {/* Precision Controls Grid (3-column balanced width to prevent select truncation) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            <div className="min-w-0">
              <label htmlFor="exp-phase" className="block text-xs font-bold text-slate-700 mb-1">
                Fase Umur Sawit
              </label>
              <select
                id="exp-phase"
                value={expertPhase}
                onChange={(e) => setExpertPhase(e.target.value as ExpertPhaseCode)}
                className="w-full min-h-[48px] px-3 rounded-xl border border-slate-300 bg-white text-sm font-semibold"
              >
                {Object.entries(EXPERT_PHASE_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div className="min-w-0">
              <label htmlFor="exp-class" className="block text-xs font-bold text-slate-700 mb-1">
                Kelas Lahan
              </label>
              <select
                id="exp-class"
                value={expertLandClass}
                onChange={(e) => setExpertLandClass(e.target.value as LandClass)}
                className="w-full min-h-[48px] px-3 rounded-xl border border-slate-300 bg-white text-sm font-semibold"
              >
                <option value="S1">S1 (Mineral Subur Datar)</option>
                <option value="S2">S2 (PMK / Bergelombang)</option>
                <option value="S3">S3 (Marginal / Curam / Pasir)</option>
                <option value="GAMBUT">GAMBUT (Otomatis Kieserite 27% &amp; 3×)</option>
              </select>
            </div>

            <div className="min-w-0">
              <label htmlFor="exp-slope-kind" className="block text-xs font-bold text-slate-700 mb-1">
                Tipologi Lereng &amp; Tekstur
              </label>
              <select
                id="exp-slope-kind"
                value={expertSlopeKind}
                onChange={(e) => {
                  const val = e.target.value as ExpertSlopeKind;
                  setExpertSlopeKind(val);
                  if (val === 'datar_lt8') setExpertSlopePct('4');
                  else if (val === 'bukit_8_15') setExpertSlopePct('12');
                  else if (val === 'teras_gt15') setExpertSlopePct('18');
                  else setExpertSlopePct('6');
                }}
                className="w-full min-h-[48px] px-3 rounded-xl border border-slate-300 bg-white text-sm font-semibold"
              >
                <option value="datar_lt8">Datar (&lt;8°) — 2× (50:50)</option>
                <option value="bukit_8_15">Berbukit (8–15°) — 3× (35:35:30)</option>
                <option value="teras_gt15">Berteras (&gt;15°) — 3× + F_leach 1,10</option>
                <option value="pasir_spodosol">PASIR_SPODOSOL — 3× + F_leach 1,10</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="exp-slope-pct" className="block text-xs font-bold text-slate-700 mb-1">
                  Lereng (°)
                </label>
                <input
                  id="exp-slope-pct"
                  type="number"
                  min={0}
                  max={60}
                  step="any"
                  value={expertSlopePct}
                  onChange={(e) => setExpertSlopePct(e.target.value)}
                  className="w-full min-h-[48px] px-2.5 rounded-xl border-[1.5px] border-[#CBD5E1] text-sm font-bold tabular-nums"
                />
                <p className="mt-1 text-[11px] leading-snug text-slate-500">
                  Dalam derajat (°), selaras batas &lt;8°, 8–15°, &gt;15°.
                </p>
              </div>
              <div>
                <label htmlFor="exp-seed" className="block text-xs font-bold text-slate-700 mb-1">
                  Sertifikasi Bibit
                </label>
                <select
                  id="exp-seed"
                  value={expertSeedStatus}
                  onChange={(e) => setExpertSeedStatus(e.target.value as SeedStatus)}
                  className="w-full min-h-[48px] px-2 rounded-xl border-[1.5px] border-[#CBD5E1] bg-white text-xs font-bold"
                >
                  <option value="certified">Sertifikat (1,00)</option>
                  <option value="non_certified">Non-Sertif (0,75)</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="exp-variety" className="block text-xs font-bold text-slate-700 mb-1">
                Varietas Unggul <span className="font-normal text-slate-500">(konteks)</span>
              </label>
              <select
                id="exp-variety"
                value={expertVariety}
                onChange={(e) =>
                  setExpertVariety(
                    e.target.value as
                      | 'PPKS Yangambi'
                      | 'PPKS Simalungun'
                      | 'BL1 (Lonsum)'
                      | 'BL7 (Lonsum)'
                  )
                }
                className="w-full min-h-[48px] px-3 rounded-xl border-[1.5px] border-[#CBD5E1] bg-white text-sm font-semibold"
              >
                <option value="PPKS Yangambi">PPKS Yangambi</option>
                <option value="PPKS Simalungun">PPKS Simalungun</option>
                <option value="BL1 (Lonsum)">BL1 (Lonsum)</option>
                <option value="BL7 (Lonsum)">BL7 (Lonsum)</option>
              </select>
              <p className="mt-1 text-[11px] leading-snug text-slate-500">
                Referensi konteks blok; tidak mengubah faktor pengali dosis.
              </p>
            </div>

            <div>
              <label htmlFor="exp-scheme" className="block text-xs font-bold text-slate-700 mb-1">
                Skema &amp; Sumber P
              </label>
              <div className="grid grid-cols-2 gap-2">
                <select
                  id="exp-scheme"
                  value={expertScheme}
                  onChange={(e) => setExpertScheme(e.target.value as FertilizerScheme)}
                  className="w-full min-h-[48px] px-2 rounded-xl border-[1.5px] border-[#CBD5E1] bg-white text-xs font-bold"
                >
                  <option value="tunggal">Tunggal</option>
                  <option value="majemuk">Majemuk NPK</option>
                </select>
                <select
                  aria-label="Sumber Fosfat"
                  value={expertPhosphateSource}
                  onChange={(e) => setExpertPhosphateSource(e.target.value as PhosphateSource)}
                  className="w-full min-h-[48px] px-2 rounded-xl border-[1.5px] border-[#CBD5E1] bg-white text-xs font-bold"
                >
                  <option value="RP">RP (28%)</option>
                  <option value="TSP">TSP (46%)</option>
                </select>
              </div>
            </div>

            {expertScheme === 'majemuk' && (
              <div className="sm:col-span-2 lg:col-span-3 min-w-0">
                <label htmlFor="expert-compound-formula" className="block text-xs font-bold text-slate-700 mb-1">
                  Pilihan Formulasi Pupuk Majemuk NPK (Mode Pakar)
                </label>
                <select
                  id="expert-compound-formula"
                  value={expertCompoundFormula}
                  onChange={(e) => setExpertCompoundFormula(e.target.value as CompoundFormulaOption)}
                  className="w-full min-h-[48px] px-3 rounded-xl border-[1.5px] border-[#CBD5E1] bg-white text-sm font-semibold"
                >
                  <option value="STANDARD_PPKS">NPK 13-6-27-4 + 0,65% B (Standar DGW / Pakar)</option>
                  <option value="NPK_15_10_12">{COMPOUND_FORMULA_SPECS.NPK_15_10_12.label}</option>
                  {expertIsTm && (
                    <option value="NPK_13_8_27_4_B05">
                      {COMPOUND_FORMULA_SPECS.NPK_13_8_27_4_B05.label}
                    </option>
                  )}
                </select>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="exp-area" className="block text-xs font-bold text-slate-700 mb-1">
                  Luas (ha)
                </label>
                <input
                  id="exp-area"
                  type="number"
                  step="any"
                  min="0.01"
                  value={expertAreaHa}
                  onChange={(e) => setExpertAreaHa(e.target.value)}
                  className="w-full min-h-[48px] px-2.5 rounded-xl border-[1.5px] border-[#CBD5E1] text-sm font-bold tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="exp-sph" className="block text-xs font-bold text-slate-700 mb-1">
                  SPH
                </label>
                <input
                  id="exp-sph"
                  type="number"
                  min="80"
                  max="180"
                  value={expertSph}
                  onChange={(e) => setExpertSph(e.target.value)}
                  className="w-full min-h-[48px] px-2.5 rounded-xl border-[1.5px] border-[#CBD5E1] text-sm font-bold tabular-nums"
                />
              </div>
            </div>

            <div>
              <label htmlFor="exp-target-tbs" className="block text-xs font-bold text-slate-700 mb-1">
                Target TBS (t/ha/thn) <span className="font-normal text-slate-500">(acuan)</span>
              </label>
              <input
                id="exp-target-tbs"
                type="number"
                step="any"
                min="0"
                placeholder="Default kelas lahan"
                value={expertTargetTbs}
                onChange={(e) => setExpertTargetTbs(e.target.value)}
                className="w-full min-h-[48px] px-3 rounded-xl border-[1.5px] border-[#CBD5E1] text-sm font-semibold tabular-nums"
              />
              <p className="mt-1 text-[11px] leading-snug text-slate-500">
                Target referensi evaluasi hasil; tidak otomatis mengubah dosis pupuk.
              </p>
            </div>
          </div>

          {/* Jangkos & Mode Pro LSU Controls */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <label className="min-h-[48px] p-3.5 rounded-xl border-[1.5px] border-[#CBD5E1] bg-[#F8FAFC] flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={expertJangkos}
                onChange={(e) => setExpertJangkos(e.target.checked)}
                className="w-5 h-5 accent-[#1B4332]"
              />
              <div>
                <div className="text-sm font-bold text-[#0F172A]">
                  Aplikasi Mulsa Jangkos / EFB ≥ 30 ton/ha
                </div>
                <div className="text-xs text-slate-600 tabular-nums">
                  Kredit hara otomatis: −0,18 kg N · −0,72 kg K₂O · −0,09 kg MgO /pkk/thn
                </div>
              </div>
            </label>

            <div className="p-3.5 rounded-xl border-[1.5px] border-[#CBD5E1] bg-[#F8FAFC] space-y-2.5">
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={expertLsuPro}
                  onChange={(e) => setExpertLsuPro(e.target.checked)}
                  className="w-5 h-5 accent-[#1B4332]"
                />
                <div>
                  <div className="text-sm font-bold text-[#0F172A]">
                    Aktifkan Mode Pro LSU Pelepah #17
                  </div>
                  <div className="text-xs text-slate-600">
                    Otomatis beralih ke Kieserite (27% MgO) &amp; kalibrasi M_LSU (1,00 / 1,25 / 0,80)
                  </div>
                </div>
              </label>

              {expertLsuPro && (
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <div>
                    <label htmlFor="lsu-n-stat" className="block text-[11px] font-bold text-slate-700 mb-1">
                      Status LSU Nitrogen (N)
                    </label>
                    <select
                      id="lsu-n-stat"
                      value={expertLsuN}
                      onChange={(e) => setExpertLsuN(e.target.value as LsuProStatus)}
                      className="w-full min-h-[42px] px-2.5 rounded-lg border-[1.5px] border-[#CBD5E1] bg-white text-xs font-bold"
                    >
                      <option value="normal">Normal (1,00)</option>
                      <option value="defisit">Defisit LSU (1,25)</option>
                      <option value="surplus">Surplus LSU (0,80)</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="lsu-k-stat" className="block text-[11px] font-bold text-slate-700 mb-1">
                      Status LSU Kalium (K)
                    </label>
                    <select
                      id="lsu-k-stat"
                      value={expertLsuK}
                      onChange={(e) => setExpertLsuK(e.target.value as LsuProStatus)}
                      className="w-full min-h-[42px] px-2.5 rounded-lg border-[1.5px] border-[#CBD5E1] bg-white text-xs font-bold"
                    >
                      <option value="normal">Normal (1,00)</option>
                      <option value="defisit">Defisit LSU (1,25)</option>
                      <option value="surplus">Surplus LSU (0,80)</option>
                    </select>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Evidence-Gated Chemical Lock Panel */}
          <div
            data-testid="evidence-gate-panel"
            className={`p-4 rounded-xl border-[1.5px] space-y-3 ${
              expertPlan.gateTier === 'LOCKED_SAFE_MODE'
                ? 'bg-[#FDECEC] border-[#9B2226] text-[#9B2226]'
                : expertPlan.gateTier === 'PROVISIONAL_HYPOTHESIS'
                ? 'bg-[#FDF6E7] border-[#B58328] text-[#7A5512]'
                : 'bg-[#ECFDF5] border-[#1B4332] text-[#1B4332]'
            }`}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {expertPlan.gateTier === 'LOCKED_SAFE_MODE' ? (
                  <Lock className="w-5 h-5 shrink-0" aria-hidden="true" />
                ) : expertPlan.gateTier === 'PROVISIONAL_HYPOTHESIS' ? (
                  <AlertTriangle className="w-5 h-5 shrink-0" aria-hidden="true" />
                ) : (
                  <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
                )}
                <div className="text-sm font-extrabold">
                  Evidence-Gated Chemical Lock: {expertPlan.gateTier} ({expertPlan.evidenceScore}%)
                </div>
              </div>
              <div className="text-xs font-bold tabular-nums flex flex-wrap gap-x-3 gap-y-1">
                <span>
                  Data Tersedia:{' '}
                  <strong>{expertPlan.evidenceBreakdown?.dataAvailableScore ?? 0}%</strong>
                </span>
                <span>
                  Bukti Terverifikasi: <strong>{expertPlan.evidenceScore}/100%</strong>
                </span>
              </div>
            </div>

            <p className="text-xs font-semibold">{expertPlan.gateSummary}</p>
            <p className="text-[11px] font-medium opacity-90">
              Data yang terisi pada profil blok tidak otomatis membuka kunci dosis. Setiap bukti wajib memiliki Nomor/Referensi Dokumen, Tanggal Uji, Lab/Penerbit, dan Nama Pemeriksa. Tersimpan lokal pada perangkat ini.
            </p>

            {expertPlan.hypothesisLabel && (
              <div className="text-xs font-extrabold underline">{expertPlan.hypothesisLabel}</div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5 pt-1">
              {EXPERT_EVIDENCE_ITEMS.map((item) => {
                const status = expertPlan.evidenceBreakdown?.itemStatuses[item.id] ?? 'missing';
                const rec = evidenceVerifications[item.id];
                const isEditing = editingEvidenceId === item.id;
                const statusLabel =
                  status === 'verified'
                    ? 'Terverifikasi'
                    : status === 'data_only'
                    ? 'Data Ada · Perlu Bukti'
                    : 'Belum Ada Data';
                const statusTone =
                  status === 'verified'
                    ? 'bg-emerald-50 text-[#1B4332] border-[#2D6A4F]/40'
                    : status === 'data_only'
                    ? 'bg-amber-50 text-[#7A5512] border-[#B58328]/40'
                    : 'bg-slate-100 text-slate-600 border-slate-300';

                return (
                  <div
                    key={item.id}
                    className="p-3 rounded-lg bg-white border border-slate-300 text-[#0F172A] text-xs space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 space-y-1">
                        <div className="font-bold leading-snug">
                          {item.label} <span className="tabular-nums text-slate-500">(+{item.weight}%)</span>
                        </div>
                        <span
                          className={`inline-block px-2 py-0.5 rounded border text-[10px] font-bold ${statusTone}`}
                        >
                          {statusLabel}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          isEditing ? setEditingEvidenceId(null) : openEvidenceEditor(item.id)
                        }
                        className="min-h-[34px] px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-[11px] font-bold text-[#1B4332] shrink-0"
                      >
                        {isEditing ? 'Tutup' : rec ? 'Ubah Bukti' : 'Lengkapi Bukti'}
                      </button>
                    </div>

                    {status === 'verified' && rec && !isEditing && (
                      <div className="text-[11px] text-slate-600 bg-slate-50 rounded-md px-2.5 py-1.5 space-y-0.5 tabular-nums">
                        <div>
                          Ref: <strong>{rec.docRef}</strong> · Tgl: <strong>{rec.testDate}</strong>
                        </div>
                        <div>
                          Penerbit: {rec.issuer} · Pemeriksa: {rec.verifier}
                        </div>
                      </div>
                    )}

                    {isEditing && (
                      <div className="pt-2 border-t border-slate-200 space-y-2">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <div>
                            <label
                              htmlFor={`ev-ref-${item.id}`}
                              className="block text-[11px] font-bold text-slate-700 mb-0.5"
                            >
                              No. / Ref. Dokumen
                            </label>
                            <input
                              id={`ev-ref-${item.id}`}
                              type="text"
                              maxLength={120}
                              value={evidenceDraft.docRef}
                              onChange={(e) =>
                                setEvidenceDraft((prev) => ({ ...prev, docRef: e.target.value }))
                              }
                              placeholder="Contoh: LAB-LSU-2026-014"
                              className="w-full min-h-[38px] px-2.5 rounded-lg border border-slate-300 text-xs font-medium"
                            />
                          </div>
                          <div>
                            <label
                              htmlFor={`ev-date-${item.id}`}
                              className="block text-[11px] font-bold text-slate-700 mb-0.5"
                            >
                              Tanggal Uji / Verifikasi
                            </label>
                            <input
                              id={`ev-date-${item.id}`}
                              type="date"
                              value={evidenceDraft.testDate}
                              onChange={(e) =>
                                setEvidenceDraft((prev) => ({ ...prev, testDate: e.target.value }))
                              }
                              className="w-full min-h-[38px] px-2.5 rounded-lg border border-slate-300 text-xs font-medium tabular-nums"
                            />
                          </div>
                          <div>
                            <label
                              htmlFor={`ev-issuer-${item.id}`}
                              className="block text-[11px] font-bold text-slate-700 mb-0.5"
                            >
                              Lab / Penerbit Dokumen
                            </label>
                            <input
                              id={`ev-issuer-${item.id}`}
                              type="text"
                              maxLength={120}
                              value={evidenceDraft.issuer}
                              onChange={(e) =>
                                setEvidenceDraft((prev) => ({ ...prev, issuer: e.target.value }))
                              }
                              placeholder="Contoh: Lab PPKS Medan"
                              className="w-full min-h-[38px] px-2.5 rounded-lg border border-slate-300 text-xs font-medium"
                            />
                          </div>
                          <div>
                            <label
                              htmlFor={`ev-verifier-${item.id}`}
                              className="block text-[11px] font-bold text-slate-700 mb-0.5"
                            >
                              Nama Pemeriksa
                            </label>
                            <input
                              id={`ev-verifier-${item.id}`}
                              type="text"
                              maxLength={120}
                              value={evidenceDraft.verifier}
                              onChange={(e) =>
                                setEvidenceDraft((prev) => ({ ...prev, verifier: e.target.value }))
                              }
                              placeholder="Contoh: Ir. Budi Santoso"
                              className="w-full min-h-[38px] px-2.5 rounded-lg border border-slate-300 text-xs font-medium"
                            />
                          </div>
                        </div>

                        {evidenceFormError && (
                          <div role="alert" className="text-[11px] font-semibold text-[#9B2226]">
                            {evidenceFormError}
                          </div>
                        )}

                        <div className="flex flex-wrap items-center justify-end gap-2">
                          {rec && (
                            <button
                              type="button"
                              onClick={() => handleClearEvidenceRecord(item.id)}
                              className="min-h-[34px] px-2.5 py-1 rounded-lg border border-[#9B2226]/40 text-[#9B2226] hover:bg-[#FDECEC] text-[11px] font-bold"
                            >
                              Hapus Bukti
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleSaveEvidenceRecord(item.id)}
                            className="min-h-[34px] px-3 py-1 rounded-lg bg-[#1B4332] hover:bg-[#2D6A4F] text-white text-[11px] font-bold"
                          >
                            Simpan Bukti
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {expertPlan.unverifiedItems.length > 0 && (
              <div className="pt-2.5 border-t border-black/10 text-xs space-y-1">
                <div className="font-bold">Daftar Bukti Dokumen yang Belum Terverifikasi:</div>
                <ul className="list-disc list-inside opacity-90">
                  {expertPlan.unverifiedItems.map((u) => (
                    <li key={u}>{u}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Hypothesis & Active Compound Notice (Shown ONLY in Mode Pakar) */}
          {(expertPlan.hypothesisLabel || expertScheme === 'majemuk') && (
            <div className="p-3.5 rounded-xl bg-[#FDF6E7] border-[1.5px] border-[#B58328] text-xs font-bold text-[#7A5512] flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="min-w-0 break-words">
                <span>
                  {expertPlan.hypothesisLabel ??
                    'Rekomendasi Awal / Hipotesis Kerja — Perlu Validasi Uji Tanah & Daun (LSU) per Blok'}
                </span>
                {expertScheme === 'majemuk' && (
                  <span className="block font-semibold mt-0.5 text-[#0F172A]">
                    Formulasi Majemuk Aktif: {expertPlan.npkGradeLabel}
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Pure Nutrient Deterministic Output Summary (Flattened hairline section) */}
          <div className="pt-4 border-t border-slate-200 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="text-xs font-extrabold uppercase text-[#0F172A]">
                Hara Murni Final (kg/pokok/thn, dibulatkan 3 desimal) &amp; Pengali Aktif
              </div>
              <div className="text-xs font-bold text-[#1B4332]">
                Sumber Mg Otomatis: {expertPlan.magnesiumSource}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-center tabular-nums">
              <div className="p-3 rounded-xl bg-[#F8FAFC]">
                <div className="text-[11px] font-bold text-slate-600">N_Final</div>
                <div className="text-lg font-extrabold text-[#1B4332]">
                  {expertPlan.pureNutrientsFinal.N_Final.toFixed(3)}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[#F8FAFC]">
                <div className="text-[11px] font-bold text-slate-600">P₂O₅_Final</div>
                <div className="text-lg font-extrabold text-[#1B4332]">
                  {expertPlan.pureNutrientsFinal.P2O5_Final.toFixed(3)}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[#F8FAFC]">
                <div className="text-[11px] font-bold text-slate-600">K₂O_Final</div>
                <div className="text-lg font-extrabold text-[#1B4332]">
                  {expertPlan.pureNutrientsFinal.K2O_Final.toFixed(3)}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[#F8FAFC]">
                <div className="text-[11px] font-bold text-slate-600">MgO_Final</div>
                <div className="text-lg font-extrabold text-[#1B4332]">
                  {expertPlan.pureNutrientsFinal.MgO_Final.toFixed(3)}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[#F8FAFC] col-span-2 sm:col-span-1">
                <div className="text-[11px] font-bold text-slate-600">B₂O₃_Final</div>
                <div className="text-lg font-extrabold text-[#1B4332]">
                  {expertPlan.pureNutrientsFinal.B2O3_Final.toFixed(3)}
                </div>
              </div>
            </div>

            <div className="text-xs text-slate-700 flex flex-wrap gap-x-4 gap-y-1 tabular-nums">
              <span>
                F_leach: <strong>{expertPlan.multipliers.fLeach.toFixed(2)}</strong>
              </span>
              <span>
                M_LSU_N: <strong>{expertPlan.multipliers.mLsuN.toFixed(2)}</strong>
              </span>
              <span>
                M_LSU_K: <strong>{expertPlan.multipliers.mLsuK.toFixed(2)}</strong>
              </span>
              <span>
                Kredit Jangkos (N/K/Mg):{' '}
                <strong>
                  {expertPlan.multipliers.kreditN}/{expertPlan.multipliers.kreditK}/
                  {expertPlan.multipliers.kreditMg}
                </strong>
              </span>
              <span>
                F_bibit: <strong>{expertPlan.multipliers.fBibit.toFixed(2)}</strong>
              </span>
            </div>

            {expertScheme === 'majemuk' && (
              <div className="text-xs font-semibold text-[#1B4332]">
                {expertPlan.npkElementalBoronConversionInfo}
              </div>
            )}
          </div>

          {/* Physical Fertilizer Conversion & 3x R3 Remainder Table */}
          <div className="space-y-1.5">
            <div className="text-[11px] text-slate-500 sm:hidden">
              Geser tabel ke kanan/kiri untuk melihat seluruh kolom rotasi &amp; sak.
            </div>
            <div className="overflow-x-auto rounded-xl border-[1.5px] border-[#CBD5E1]">
              <table className="w-full min-w-[640px] text-left border-collapse">
              <thead>
                <tr className="bg-[#F8FAFC] border-b border-slate-200 text-xs font-bold text-slate-600 uppercase">
                  <th className="px-4 py-3">Pupuk Fisik (Mode Pakar)</th>
                  <th className="px-3 py-3 text-right">Dosis/Pokok/Thn</th>
                  <th className="px-3 py-3 text-right">
                    {expertPlan.frequency.splitsPerYear === 2 ? 'R1 (50%)' : 'R1 (35%)'}
                  </th>
                  <th className="px-3 py-3 text-right">
                    {expertPlan.frequency.splitsPerYear === 2 ? 'R2 (50%)' : 'R2 (35%)'}
                  </th>
                  {expertPlan.frequency.splitsPerYear === 3 && (
                    <th className="px-3 py-3 text-right">R3 (Sisa 30%)</th>
                  )}
                  <th className="px-3 py-3 text-right">Total Blok ({expertPlan.totalPalms} pkk)</th>
                  <th className="px-4 py-3 text-right">Sak 50 kg (ROUNDUP)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {expertPlan.physicalDoses.map((line) => (
                  <tr key={line.key} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-bold text-[#0F172A]">{line.name}</td>
                    <td className="px-3 py-3 text-right font-bold tabular-nums">
                      {line.kgPerPalmYear} kg
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums text-[#2D6A4F] font-semibold">
                      {line.r1KgPerPalm} kg
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums text-[#2D6A4F] font-semibold">
                      {line.r2KgPerPalm} kg
                    </td>
                    {expertPlan.frequency.splitsPerYear === 3 && (
                      <td className="px-3 py-3 text-right tabular-nums text-[#1B4332] font-bold">
                        {line.r3KgPerPalm !== null ? `${line.r3KgPerPalm} kg` : '—'}
                      </td>
                    )}
                    <td className="px-3 py-3 text-right tabular-nums font-semibold">
                      {line.totalKgBlock.toLocaleString('id-ID')} kg
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums font-extrabold text-[#1B4332]">
                      {line.totalSacks50kg} sak
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-[#F8FAFC] border-t-2 border-slate-300 text-sm font-extrabold text-[#0F172A]">
                  <td className="px-4 py-3">TOTAL KESELURUHAN BLOK</td>
                  <td className="px-3 py-3 text-right tabular-nums">
                    {expertPlan.grandTotalKgPerPalm} kg/pkk
                  </td>
                  <td
                    colSpan={expertPlan.frequency.splitsPerYear === 3 ? 3 : 2}
                    className="px-3 py-3 text-right text-xs text-slate-600"
                  >
                    Total sak per produk (Borat 25 kg/sak, lainnya 50 kg/sak)
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums">
                    {expertPlan.grandTotalKgBlock.toLocaleString('id-ID')} kg
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-[#1B4332]">
                    {expertPlan.grandTotalSacks50kg} sak
                  </td>
                </tr>
              </tfoot>
            </table>
            </div>
          </div>

          {expertScheme === 'majemuk' && expertPlan.nutrientBalance && (
            <NutrientBalanceCard balance={expertPlan.nutrientBalance} />
          )}

          {/* Pilot Block Benchmark Comparison if Selected */}
          {expertPlan.pilotBenchmark && (
            <div className="p-4 rounded-xl bg-white border-[1.5px] border-[#1B4332] space-y-3">
              <div className="flex items-center gap-2 text-sm font-extrabold text-[#1B4332]">
                <Sparkles className="w-4 h-4" aria-hidden="true" />
                <span>
                  Referensi Benchmark Target Tinggi: {expertPlan.pilotBenchmark.code} (
                  {expertPlan.pilotBenchmark.variety} · {expertPlan.pilotBenchmark.typology} ·{' '}
                  {expertPlan.pilotBenchmark.splitLabel})
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs tabular-nums">
                <div className="p-3 rounded-lg bg-[#F8FAFC] border border-slate-200 space-y-1">
                  <div className="font-bold text-[#0F172A]">
                    Skema Pupuk Tunggal (Urea / TSP / MOP / Dolomit / Borax)
                  </div>
                  <div>
                    Tahunan: {expertPlan.pilotBenchmark.single.annual.urea} /{' '}
                    {expertPlan.pilotBenchmark.single.annual.tsp} /{' '}
                    {expertPlan.pilotBenchmark.single.annual.mop} /{' '}
                    {expertPlan.pilotBenchmark.single.annual.dolomit} kg ·{' '}
                    {expertPlan.pilotBenchmark.single.annual.boraxG} g
                  </div>
                  <div>
                    R1: {expertPlan.pilotBenchmark.single.r1.urea} /{' '}
                    {expertPlan.pilotBenchmark.single.r1.tsp} /{' '}
                    {expertPlan.pilotBenchmark.single.r1.mop} /{' '}
                    {expertPlan.pilotBenchmark.single.r1.dolomit} kg ·{' '}
                    {expertPlan.pilotBenchmark.single.r1.boraxG} g
                  </div>
                  {expertPlan.pilotBenchmark.single.r3 && (
                    <div className="font-bold text-[#1B4332]">
                      R3 (Sisa 30%): {expertPlan.pilotBenchmark.single.r3.urea} /{' '}
                      {expertPlan.pilotBenchmark.single.r3.tsp} /{' '}
                      {expertPlan.pilotBenchmark.single.r3.mop} /{' '}
                      {expertPlan.pilotBenchmark.single.r3.dolomit} kg ·{' '}
                      {expertPlan.pilotBenchmark.single.r3.boraxG} g
                    </div>
                  )}
                </div>
                <div className="p-3 rounded-lg bg-[#F8FAFC] border border-slate-200 space-y-1">
                  <div className="font-bold text-[#0F172A]">
                    Skema NPK 13-6-27-4+0,65B + Pelengkap (kg/pkk/thn)
                  </div>
                  <div>
                    Tahunan: NPK {expertPlan.pilotBenchmark.compoundNpk.annual.npk13627} · Urea{' '}
                    {expertPlan.pilotBenchmark.compoundNpk.annual.ureaAdd} · TSP{' '}
                    {expertPlan.pilotBenchmark.compoundNpk.annual.tspAdd} · MOP{' '}
                    {expertPlan.pilotBenchmark.compoundNpk.annual.mopAdd} · Dol{' '}
                    {expertPlan.pilotBenchmark.compoundNpk.annual.dolomit}
                  </div>
                  <div>
                    R1: NPK {expertPlan.pilotBenchmark.compoundNpk.r1.npk13627} · Urea{' '}
                    {expertPlan.pilotBenchmark.compoundNpk.r1.ureaAdd} · TSP{' '}
                    {expertPlan.pilotBenchmark.compoundNpk.r1.tspAdd} · MOP{' '}
                    {expertPlan.pilotBenchmark.compoundNpk.r1.mopAdd} · Dol{' '}
                    {expertPlan.pilotBenchmark.compoundNpk.r1.dolomit}
                  </div>
                  {expertPlan.pilotBenchmark.compoundNpk.r3 && (
                    <div className="font-bold text-[#1B4332]">
                      R3 (Sisa 30%): NPK {expertPlan.pilotBenchmark.compoundNpk.r3.npk13627} · Urea{' '}
                      {expertPlan.pilotBenchmark.compoundNpk.r3.ureaAdd} · TSP{' '}
                      {expertPlan.pilotBenchmark.compoundNpk.r3.tspAdd} · MOP{' '}
                      {expertPlan.pilotBenchmark.compoundNpk.r3.mopAdd} · Dol{' '}
                      {expertPlan.pilotBenchmark.compoundNpk.r3.dolomit}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Spatial Pilot, BMKG, PEI Phase 3 Governance & Anti-Hallucination Panel */}
          <div className="space-y-3">
            <button
              type="button"
              onClick={() => setShowSpatialGovernance((v) => !v)}
              className="min-h-[48px] px-4 py-2 rounded-xl border-[1.5px] border-[#CBD5E1] bg-white hover:bg-slate-50 text-xs font-bold text-[#0F172A] flex items-center gap-2"
            >
              <span>
                Tata Kelola Spasial (KAMANG_L1/L2, BMKG SUMBAR_09/10) &amp; Status PEI Tahap 3 (0 Aktif)
              </span>
              {showSpatialGovernance ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
            </button>

            {showSpatialGovernance && (
              <div className="p-4 rounded-xl bg-[#F8FAFC] border border-slate-200 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div className="space-y-1.5">
                  <div className="font-bold text-[#0F172A]">Topografi Pilot &amp; Stasiun BMKG</div>
                  {expertPlan.spatialGovernance.topographyPilots.map((tp) => (
                    <div key={tp.code} className="text-slate-700 tabular-nums">
                      <strong>{tp.code}</strong> ({tp.areaHa} ha, mean slope {tp.meanSlopeDeg}°):{' '}
                      {tp.breakdown} → <strong>{tp.recommendedSplits}×/thn</strong>
                    </div>
                  ))}
                  {expertPlan.spatialGovernance.bmkgStations.map((st) => (
                    <div key={st.code} className="text-slate-700 tabular-nums">
                      <strong>{st.code}</strong>: {st.rainfallMmYr.toLocaleString('id-ID')} mm/thn ({st.note})
                    </div>
                  ))}
                </div>
                <div className="space-y-1.5">
                  <div className="font-bold text-[#9B2226]">
                    Status Koefisien Losses PEI Tahap 3 (0 Aktif)
                  </div>
                  <div className="text-slate-700 tabular-nums">
                    Dari {expertPlan.spatialGovernance.peiPhase3LossesGovernance.totalHypotheses}{' '}
                    hipotesis:{' '}
                    <strong>
                      {expertPlan.spatialGovernance.peiPhase3LossesGovernance.provisionalContextOnly}{' '}
                      provisional/context only
                    </strong>
                    ,{' '}
                    <strong>
                      {expertPlan.spatialGovernance.peiPhase3LossesGovernance.evidenceGapBlocked}{' '}
                      evidence gap/blocked
                    </strong>
                    ,{' '}
                    <strong className="text-[#9B2226]">
                      {expertPlan.spatialGovernance.peiPhase3LossesGovernance.activeCoefficients}{' '}
                      koefisien aktif
                    </strong>
                    .
                  </div>
                  <p className="text-slate-700">
                    {expertPlan.spatialGovernance.peiPhase3LossesGovernance.rule}
                  </p>
                </div>
              </div>
            )}

            <div className="p-4 rounded-xl bg-[#FDECEC] border-[1.5px] border-[#9B2226] text-[#9B2226] space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-extrabold uppercase">
                <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Pengaman Anti-Halusinasi, Jeda Kimiawi &amp; Produk Khusus</span>
              </div>
              <ul className="list-disc list-inside text-xs space-y-1 text-[#0F172A]">
                {expertPlan.guardrailNotices.map((notice, idx) => (
                  <li key={idx}>{notice}</li>
                ))}
                <li>
                  Konversi Boron Elemental ke Oksida: B₂O₃ = B_elemental × 3,22 (contoh 0,65% B ={' '}
                  {convertElementalBoronToB2O3(0.65)}% B₂O₃).
                </li>
              </ul>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};

const NutrientBalanceCard: React.FC<{ balance: NutrientBalanceVerification }> = ({ balance }) => {
  const rows: Array<{
    label: string;
    target: number;
    delivered: number;
  }> = [
    { label: 'N', target: balance.target.N, delivered: balance.delivered.N },
    { label: 'P₂O₅', target: balance.target.P2O5, delivered: balance.delivered.P2O5 },
    { label: 'K₂O', target: balance.target.K2O, delivered: balance.delivered.K2O },
    { label: 'MgO', target: balance.target.MgO, delivered: balance.delivered.MgO },
    { label: 'B₂O₃', target: balance.target.B2O3, delivered: balance.delivered.B2O3 },
  ];

  return (
    <div className="p-3.5 sm:p-4 rounded-xl bg-emerald-50/70 border border-[#2D6A4F]/30 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs font-extrabold uppercase text-[#1B4332]">
          Verifikasi Kesesuaian Hara Target vs Hara Terpenuhi ({balance.unit}/thn)
        </div>
        <span className="text-[11px] font-semibold text-slate-600">
          NPK Majemuk + Pelengkap Tunggal
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[440px] text-xs text-left tabular-nums">
          <thead>
            <tr className="border-b border-[#2D6A4F]/20 text-slate-600 font-bold">
              <th className="py-1.5 pr-3">Hara Murni</th>
              {rows.map((r) => (
                <th key={r.label} className="py-1.5 px-2 text-right">
                  {r.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#2D6A4F]/10">
            <tr>
              <td className="py-1.5 pr-3 font-bold text-slate-700">Target Ditetapkan</td>
              {rows.map((r) => (
                <td key={r.label} className="py-1.5 px-2 text-right font-semibold">
                  {r.target}
                </td>
              ))}
            </tr>
            <tr>
              <td className="py-1.5 pr-3 font-bold text-[#1B4332]">Total Terpenuhi</td>
              {rows.map((r) => (
                <td key={r.label} className="py-1.5 px-2 text-right font-extrabold text-[#1B4332]">
                  {r.delivered}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>

      {balance.boronNote && (
        <p className="text-[11px] font-medium text-[#1B4332] break-words">{balance.boronNote}</p>
      )}
    </div>
  );
};
