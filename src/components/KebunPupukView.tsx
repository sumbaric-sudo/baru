import React, { useMemo, useState } from 'react';
import {
  MapPin,
  Plus,
  AlertTriangle,
  ShieldAlert,
  CheckCircle2,
  FlaskConical,
  Pencil,
  Trash2,
  X,
} from 'lucide-react';
import type {
  BlockProfile,
  CustomNutrientProfile,
  FarmerViewMode,
  FertilizationLog,
  FertilizerType,
  HarvestLog,
  LabCorrection,
  SoilType,
  Topography,
  UserRole,
} from '../types/agronomy';
import {
  calculateAnnualFertilizationProgress,
  calculateSmartPmhPlan,
  checkFertilizerIncompatibility,
  CUSTOM_FERTILIZER_PRESETS,
  ESTIMATED_PRICE_PER_KG_IDR,
  FERTILIZER_LABELS,
  formatCustomNutrientsSummary,
  getSackWeightKg,
  sanitizeCustomNutrients,
  summarizeActiveBlockGapRisks,
} from '../utils/agronomyEngine';
import type { FertilizationEditPayload } from '../utils/cashbookSync';
import {
  getDefaultKioskSackPrices,
  type CustomKioskPriceMap,
} from '../utils/customFertilizerPrices';
import { COHORT_LABELS, formatIdr } from '../utils/farmMetrics';
import { getLocalIsoDate, isValidIsoDate, parseLocaleNumber, round2 } from '../utils/formHelpers';
import { DualModeFertilizerSection } from './pupuk/DualModeFertilizerSection';
import { KioskConverterCard } from './pupuk/KioskConverterCard';
import { AnnualFertilizationProgressCard } from './pupuk/AnnualFertilizationProgressCard';
import { AddBlockModal } from './pupuk/AddBlockModal';

interface KebunPupukViewProps {
  block: BlockProfile;
  role?: UserRole;
  farmerMode: FarmerViewMode;
  canAccessExpertMode?: boolean;
  fertilizations: FertilizationLog[];
  harvests?: HarvestLog[];
  initialKebunTab?: 'dual_mode' | 'pmh_kios' | 'riwayat';
  openFertFormSignal?: number;
  onConsumeFertFormSignal?: () => void;
  onAddBlock: (block: Omit<BlockProfile, 'id' | 'created_at'>) => void;
  onOpenProfile?: () => void;
  onUpdateLab: (blockId: string, lab: LabCorrection) => void;
  onAddFertilization: (log: Omit<FertilizationLog, 'id'>) => void;
  onUpdateFertilization?: (fertId: string, updates: FertilizationEditPayload) => void;
  onDeleteFertilization?: (fertId: string) => void;
  kioskPrices?: CustomKioskPriceMap;
  isOffline?: boolean;
  onSaveKioskPrices?: (prices: CustomKioskPriceMap) => void;
  onResetKioskPrices?: () => void;
}

const SOIL_LABELS: Record<SoilType, string> = {
  mineral_fertile: 'Mineral Subur',
  pmk: 'Podsolik Merah Kuning (PMK)',
  sandy: 'Berpasir',
  peat: 'Gambut',
};

const TOPO_LABELS: Record<Topography, string> = {
  flat: 'Datar (<8°)',
  undulating: 'Bergelombang (8–15°)',
  hilly: 'Berbukit (>15°)',
};

const MONTH_SHORT_ID = [
  'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
  'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
];

export const KebunPupukView: React.FC<KebunPupukViewProps> = ({
  block,
  role = 'farmer_binaan',
  farmerMode,
  canAccessExpertMode,
  fertilizations,
  harvests = [],
  initialKebunTab = 'dual_mode',
  openFertFormSignal = 0,
  onConsumeFertFormSignal,
  onAddBlock,
  onOpenProfile,
  onUpdateLab,
  onAddFertilization,
  onUpdateFertilization,
  onDeleteFertilization,
  kioskPrices: kioskPricesProp,
  isOffline = false,
  onSaveKioskPrices,
  onResetKioskPrices,
}) => {
  const isResearcherView = role === 'researcher_admin';
  const hasExpertAccess = canAccessExpertMode ?? isResearcherView;
  const applyLab = hasExpertAccess && farmerMode === 'profesional';
  const plan = useMemo(
    () => calculateSmartPmhPlan(block, { applyLabCorrection: applyLab, harvests }),
    [block, applyLab, harvests]
  );

  const annualProgress = useMemo(
    () =>
      calculateAnnualFertilizationProgress(block, fertilizations, {
        applyLabCorrection: applyLab,
        harvests,
      }),
    [block, fertilizations, applyLab, harvests]
  );

  const blockFerts = useMemo(
    () =>
      fertilizations
        .filter((f) => f.block_id === block.id)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [fertilizations, block.id]
  );

  // Add Block Modal visibility
  const [showAddBlockModal, setShowAddBlockModal] = useState(false);

  // Kebun Workspace Sub-Tabs to avoid endless vertical stacking
  const [activeKebunTab, setActiveKebunTab] = useState<'dual_mode' | 'pmh_kios' | 'riwayat'>(
    initialKebunTab
  );
  const [fertSavedNotice, setFertSavedNotice] = useState('');

  // Fertilization Log Form State (empty until farmer types; optional quick-price button available)
  const [showFertForm, setShowFertForm] = useState(false);
  const [fertDate, setFertDate] = useState(() => getLocalIsoDate());
  const [fertType, setFertType] = useState<FertilizerType>('UREA');
  const [fertCustomName, setFertCustomName] = useState('');
  const [fertCustomN, setFertCustomN] = useState('');
  const [fertCustomP, setFertCustomP] = useState('');
  const [fertCustomK, setFertCustomK] = useState('');
  const [fertCustomMg, setFertCustomMg] = useState('');
  const [fertCustomB, setFertCustomB] = useState('');
  const [fertSacks, setFertSacks] = useState('');
  const [fertPricePerSack, setFertPricePerSack] = useState('');
  const [fertLaborCost, setFertLaborCost] = useState('');
  const [fertSplitPhase, setFertSplitPhase] = useState(plan.scheduleLabels[0]);
  const [riskConfirmed, setRiskConfirmed] = useState(false);
  const [riskOverrideReason, setRiskOverrideReason] = useState('');
  const [fertError, setFertError] = useState('');

  // Edit / Delete Fertilization Log Modal State
  const [editingFert, setEditingFert] = useState<FertilizationLog | null>(null);
  const [editFertDate, setEditFertDate] = useState('');
  const [editFertType, setEditFertType] = useState<FertilizerType>('UREA');
  const [editFertCustomName, setEditFertCustomName] = useState('');
  const [editFertCustomN, setEditFertCustomN] = useState('');
  const [editFertCustomP, setEditFertCustomP] = useState('');
  const [editFertCustomK, setEditFertCustomK] = useState('');
  const [editFertCustomMg, setEditFertCustomMg] = useState('');
  const [editFertCustomB, setEditFertCustomB] = useState('');
  const [editFertSacks, setEditFertSacks] = useState('1');
  const [editFertPricePerSack, setEditFertPricePerSack] = useState('0');
  const [editFertLaborCost, setEditFertLaborCost] = useState('0');
  const [editFertSplitPhase, setEditFertSplitPhase] = useState('');
  const [editRiskConfirmed, setEditRiskConfirmed] = useState(false);
  const [editRiskOverrideReason, setEditRiskOverrideReason] = useState('');
  const [editFertError, setEditFertError] = useState('');
  const [confirmDeleteFertOpen, setConfirmDeleteFertOpen] = useState(false);

  const parseOptionalNutrientPct = (raw: string): number | undefined => {
    const trimmed = raw.trim();
    if (!trimmed) return undefined;
    const n = parseLocaleNumber(trimmed);
    return Number.isFinite(n) && n > 0 ? n : undefined;
  };

  const buildCustomNutrientProfileFromStrings = (
    n: string,
    p: string,
    k: string,
    mg: string,
    b: string
  ): CustomNutrientProfile | undefined =>
    sanitizeCustomNutrients({
      n_pct: parseOptionalNutrientPct(n),
      p_pct: parseOptionalNutrientPct(p),
      k_pct: parseOptionalNutrientPct(k),
      mg_pct: parseOptionalNutrientPct(mg),
      b_pct: parseOptionalNutrientPct(b),
    });

  const getFertDateSanityNotice = (isoDate: string): string => {
    if (!isValidIsoDate(isoDate)) return '';
    const today = getLocalIsoDate();
    if (isoDate > today) {
      return 'Tanggal berada di masa depan — pastikan bukan salah pilih tahun/bulan agar deteksi jeda pupuk akurat.';
    }
    const msDiff = Date.parse(`${today}T00:00:00Z`) - Date.parse(`${isoDate}T00:00:00Z`);
    const daysAgo = Math.round(msDiff / 86400000);
    if (daysAgo > 90) {
      return `Pencatatan mundur (${daysAgo} hari lalu). Pastikan tanggal sesuai nota/realisasi lapangan agar perhitungan jeda kimiawi akurat.`;
    }
    return '';
  };

  const OVERRIDE_REASON_PRESETS = [
    'Sudah terlanjur ditabur di lapangan',
    'Berbeda sub-petak dalam blok yang sama',
    'Koreksi / pencatatan mundur sesuai nota',
    'Mengikuti arahan penyuluh/agronom kebun',
  ] as const;

  // Custom Kiosk Fertilizer Sack Prices State (cloud-synced when parent provides props)
  const [kioskPrices, setKioskPrices] = useState<CustomKioskPriceMap>(() =>
    kioskPricesProp ?? getDefaultKioskSackPrices()
  );

  React.useEffect(() => {
    if (kioskPricesProp) {
      setKioskPrices(kioskPricesProp);
    }
  }, [kioskPricesProp]);

  const consumeSignalRef = React.useRef(onConsumeFertFormSignal);
  consumeSignalRef.current = onConsumeFertFormSignal;
  const fertTypeRef = React.useRef(fertType);
  fertTypeRef.current = fertType;
  const kioskPricesRef = React.useRef(kioskPrices);
  kioskPricesRef.current = kioskPrices;

  React.useEffect(() => {
    if (!plan.scheduleLabels.includes(fertSplitPhase)) {
      setFertSplitPhase(plan.scheduleLabels[0]);
    }
  }, [plan.scheduleLabels, fertSplitPhase]);

  React.useEffect(() => {
    setFertError('');
    setRiskConfirmed(false);
    setFertSavedNotice('');
    setEditingFert(null);
    setConfirmDeleteFertOpen(false);
  }, [block.id]);

  React.useEffect(() => {
    if (!fertSavedNotice) return;
    const timer = window.setTimeout(() => setFertSavedNotice(''), 7000);
    return () => window.clearTimeout(timer);
  }, [fertSavedNotice]);


  React.useEffect(() => {
    if (openFertFormSignal > 0) {
      setFertDate(getLocalIsoDate());
      setFertSacks('');
      setFertPricePerSack('');
      setFertLaborCost('');
      setFertCustomName('');
      setFertError('');
      setRiskConfirmed(false);
      setFertSavedNotice('');
      setShowFertForm(true);
      consumeSignalRef.current?.();
    }
  }, [openFertFormSignal]);

  React.useEffect(() => {
    if (!showFertForm) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowFertForm(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showFertForm]);

  React.useEffect(() => {
    if (!editingFert) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setEditingFert(null);
        setConfirmDeleteFertOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [editingFert]);


  const sackWeight = getSackWeightKg(fertType);
  const referenceKioskPriceForSelected =
    kioskPrices[fertType] ?? Math.round(ESTIMATED_PRICE_PER_KG_IDR[fertType] * sackWeight);
  const parsedSacks = parseLocaleNumber(fertSacks);
  const fertSacksNum = Number.isFinite(parsedSacks) && parsedSacks > 0 ? round2(parsedSacks) : 0;
  const fertTotalKg = round2(fertSacksNum * sackWeight);
  const parsedPricePerSack =
    fertPricePerSack.trim() === '' ? Number.NaN : parseLocaleNumber(fertPricePerSack);
  const validPricePerSack =
    Number.isFinite(parsedPricePerSack) && parsedPricePerSack >= 0
      ? Math.round(parsedPricePerSack)
      : 0;
  const fertActualCost = Math.round(fertSacksNum * validPricePerSack);
  const fertPricePerKgActual = sackWeight > 0 ? Math.round(validPricePerSack / sackWeight) : 0;
  const parsedLaborPreview =
    fertLaborCost.trim() === '' ? 0 : parseLocaleNumber(fertLaborCost);
  const validLaborPreview =
    Number.isFinite(parsedLaborPreview) && parsedLaborPreview >= 0
      ? Math.round(parsedLaborPreview)
      : 0;
  const fertTotalExpensePreview = fertActualCost + validLaborPreview;

  const incompatWarning = useMemo(
    () => checkFertilizerIncompatibility(fertType, fertDate, blockFerts),
    [fertType, fertDate, blockFerts]
  );

  const activeBlockGapRisks = useMemo(
    () => summarizeActiveBlockGapRisks(blockFerts, fertDate),
    [blockFerts, fertDate]
  );

  const editOtherBlockFerts = useMemo(
    () => (editingFert ? blockFerts.filter((f) => f.id !== editingFert.id) : blockFerts),
    [blockFerts, editingFert]
  );

  const editSackWeight = getSackWeightKg(editFertType);
  const editParsedSacks = parseLocaleNumber(editFertSacks);
  const editFertSacksNum =
    Number.isFinite(editParsedSacks) && editParsedSacks > 0 ? round2(editParsedSacks) : 0;
  const editFertTotalKg = round2(editFertSacksNum * editSackWeight);
  const editParsedPricePerSack =
    editFertPricePerSack.trim() === '' ? Number.NaN : parseLocaleNumber(editFertPricePerSack);
  const editValidPricePerSack =
    Number.isFinite(editParsedPricePerSack) && editParsedPricePerSack >= 0
      ? Math.round(editParsedPricePerSack)
      : 0;
  const editFertActualCost = Math.round(editFertSacksNum * editValidPricePerSack);
  const editParsedLabor =
    editFertLaborCost.trim() === '' ? 0 : parseLocaleNumber(editFertLaborCost);
  const editValidLabor =
    Number.isFinite(editParsedLabor) && editParsedLabor >= 0 ? Math.round(editParsedLabor) : 0;

  const editIncompatWarning = useMemo(
    () => checkFertilizerIncompatibility(editFertType, editFertDate, editOtherBlockFerts),
    [editFertType, editFertDate, editOtherBlockFerts]
  );

  const editBlockGapRisks = useMemo(
    () => summarizeActiveBlockGapRisks(editOtherBlockFerts, editFertDate),
    [editOtherBlockFerts, editFertDate]
  );


  // Lab Correction Form State (Mode Profesional) — leave blank unless already recorded
  const [labN, setLabN] = useState(
    block.lab_correction?.lsuNPercent !== undefined ? String(block.lab_correction.lsuNPercent) : ''
  );
  const [labP, setLabP] = useState(
    block.lab_correction?.lsuPPercent !== undefined ? String(block.lab_correction.lsuPPercent) : ''
  );
  const [labK, setLabK] = useState(
    block.lab_correction?.lsuKPercent !== undefined ? String(block.lab_correction.lsuKPercent) : ''
  );
  const [labMg, setLabMg] = useState(
    block.lab_correction?.lsuMgPercent !== undefined ? String(block.lab_correction.lsuMgPercent) : ''
  );
  const [labPh, setLabPh] = useState(
    block.lab_correction?.ssuPh !== undefined ? String(block.lab_correction.ssuPh) : ''
  );
  const [labSavedNotice, setLabSavedNotice] = useState(false);
  const [labError, setLabError] = useState('');

  React.useEffect(() => {
    setLabN(
      block.lab_correction?.lsuNPercent !== undefined ? String(block.lab_correction.lsuNPercent) : ''
    );
    setLabP(
      block.lab_correction?.lsuPPercent !== undefined ? String(block.lab_correction.lsuPPercent) : ''
    );
    setLabK(
      block.lab_correction?.lsuKPercent !== undefined ? String(block.lab_correction.lsuKPercent) : ''
    );
    setLabMg(
      block.lab_correction?.lsuMgPercent !== undefined ? String(block.lab_correction.lsuMgPercent) : ''
    );
    setLabPh(block.lab_correction?.ssuPh !== undefined ? String(block.lab_correction.ssuPh) : '');
    setLabSavedNotice(false);
    setLabError('');
  }, [block.id, block.lab_correction]);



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
    if (
      fertPricePerSack.trim() === '' ||
      !Number.isFinite(parsedPricePerSack) ||
      parsedPricePerSack < 0 ||
      parsedPricePerSack > 100000000
    ) {
      setFertError('Harga pupuk per sak wajib diisi antara Rp 0 sampai Rp 100.000.000.');
      return;
    }
    const trimmedLabor = fertLaborCost.trim();
    const laborNum = trimmedLabor === '' ? 0 : parseLocaleNumber(trimmedLabor);
    if (!Number.isFinite(laborNum) || laborNum < 0 || laborNum > 1000000000) {
      setFertError('Upah tabur harus berupa angka antara Rp 0 sampai Rp 1.000.000.000.');
      return;
    }
    const isHighBlockConflict =
      incompatWarning.hasConflict && incompatWarning.riskLevel === 'HIGH_BLOCK';
    const trimmedOverrideReason = riskOverrideReason.trim().slice(0, 240);
    if (incompatWarning.hasConflict && !riskConfirmed) {
      const gap = incompatWarning.requiredMinGapDays ?? 14;
      setFertError(
        `Peringatan inkompatibilitas aktif (< ${gap} hari). Geser ke tanggal aman atau centang kotak konfirmasi risiko.`
      );
      return;
    }
    if (isHighBlockConflict && trimmedOverrideReason.length < 10) {
      setFertError(
        'Untuk jeda kritis HIGH_BLOCK (< 21 hari), wajib pilih/isi alasan pengecualian minimal 10 karakter demi audit agronomi.'
      );
      return;
    }
    const cleanCustomName =
      fertType === 'PUPUK_LAIN' ? fertCustomName.trim().slice(0, 500) : '';
    const customNutrients =
      fertType === 'PUPUK_LAIN'
        ? buildCustomNutrientProfileFromStrings(
            fertCustomN,
            fertCustomP,
            fertCustomK,
            fertCustomMg,
            fertCustomB
          )
        : undefined;
    onAddFertilization({
      block_id: block.id,
      date: fertDate,
      fertilizer_type: fertType,
      total_kg: fertTotalKg,
      sacks_used: fertSacksNum,
      fertilizer_cost_idr: fertActualCost,
      labor_cost_idr: Math.round(laborNum),
      split_phase: fertSplitPhase || plan.scheduleLabels[0] || '-',
      risk_override_confirmed: incompatWarning.hasConflict ? riskConfirmed : false,
      risk_override_reason:
        incompatWarning.hasConflict && riskConfirmed && trimmedOverrideReason
          ? trimmedOverrideReason
          : undefined,
      custom_nutrients: customNutrients,
      notes: cleanCustomName || undefined,
    });
    const displayLabel = cleanCustomName
      ? `${FERTILIZER_LABELS[fertType]} (${cleanCustomName})`
      : FERTILIZER_LABELS[fertType];
    setRiskConfirmed(false);
    setRiskOverrideReason('');
    setFertCustomName('');
    setFertCustomN('');
    setFertCustomP('');
    setFertCustomK('');
    setFertCustomMg('');
    setFertCustomB('');
    setFertSacks('');
    setFertPricePerSack('');
    setFertLaborCost('');
    setFertError('');
    setShowFertForm(false);
    setFertSavedNotice(
      customNutrients
        ? `Catatan pemupukan ${displayLabel} (${fertSacksNum} sak / ${fertTotalKg} kg) tersimpan dan dihitung ke Target Tahunan berdasarkan komposisi hara.`
        : `Catatan pemupukan ${displayLabel} (${fertSacksNum} sak / ${fertTotalKg} kg) tersimpan ke Riwayat & Buku Kas.`
    );
    setActiveKebunTab('riwayat');
  };

  const openEditFertModal = (f: FertilizationLog) => {
    const sw = getSackWeightKg(f.fertilizer_type);
    const inferredSacks = f.sacks_used > 0 ? f.sacks_used : Math.max(0.1, round2(f.total_kg / Math.max(1, sw)));
    const inferredPricePerSack =
      inferredSacks > 0
        ? Math.round(f.fertilizer_cost_idr / inferredSacks)
        : kioskPrices[f.fertilizer_type] ?? 0;

    setEditingFert(f);
    setEditFertDate(f.date);
    setEditFertType(f.fertilizer_type);
    setEditFertCustomName(f.notes ?? '');
    setEditFertCustomN(f.custom_nutrients?.n_pct ? String(f.custom_nutrients.n_pct) : '');
    setEditFertCustomP(f.custom_nutrients?.p_pct ? String(f.custom_nutrients.p_pct) : '');
    setEditFertCustomK(f.custom_nutrients?.k_pct ? String(f.custom_nutrients.k_pct) : '');
    setEditFertCustomMg(f.custom_nutrients?.mg_pct ? String(f.custom_nutrients.mg_pct) : '');
    setEditFertCustomB(f.custom_nutrients?.b_pct ? String(f.custom_nutrients.b_pct) : '');
    setEditFertSacks(String(f.sacks_used));
    setEditFertPricePerSack(String(inferredPricePerSack));
    setEditFertLaborCost(String(f.labor_cost_idr));
    setEditFertSplitPhase(f.split_phase || plan.scheduleLabels[0] || '');
    setEditRiskConfirmed(Boolean(f.risk_override_confirmed));
    setEditRiskOverrideReason(f.risk_override_reason ?? '');
    setEditFertError('');
    setConfirmDeleteFertOpen(false);
  };

  const handleSaveEditFertilization = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingFert || !onUpdateFertilization) return;
    setEditFertError('');

    if (!isValidIsoDate(editFertDate)) {
      setEditFertError('Tanggal pemupukan tidak valid.');
      return;
    }
    if (
      !Number.isFinite(editParsedSacks) ||
      editFertSacksNum < 0.1 ||
      editFertSacksNum > 100000 ||
      editFertTotalKg < 0.1
    ) {
      setEditFertError('Jumlah sak pupuk wajib antara 0,1 sampai 100.000 sak.');
      return;
    }
    if (
      editFertPricePerSack.trim() === '' ||
      !Number.isFinite(editParsedPricePerSack) ||
      editParsedPricePerSack < 0 ||
      editParsedPricePerSack > 100000000
    ) {
      setEditFertError('Harga pupuk per sak wajib antara Rp 0 sampai Rp 100.000.000.');
      return;
    }
    if (!Number.isFinite(editParsedLabor) || editParsedLabor < 0 || editParsedLabor > 1000000000) {
      setEditFertError('Upah tabur harus berupa angka antara Rp 0 sampai Rp 1.000.000.000.');
      return;
    }
    const isEditHighBlock =
      editIncompatWarning.hasConflict && editIncompatWarning.riskLevel === 'HIGH_BLOCK';
    const trimmedEditReason = editRiskOverrideReason.trim().slice(0, 240);
    if (editIncompatWarning.hasConflict && !editRiskConfirmed) {
      const gap = editIncompatWarning.requiredMinGapDays ?? 14;
      setEditFertError(
        `Peringatan inkompatibilitas aktif (< ${gap} hari). Geser ke tanggal aman atau centang kotak konfirmasi risiko.`
      );
      return;
    }
    if (isEditHighBlock && trimmedEditReason.length < 10) {
      setEditFertError(
        'Untuk jeda kritis HIGH_BLOCK (< 21 hari), wajib pilih/isi alasan pengecualian minimal 10 karakter demi audit agronomi.'
      );
      return;
    }

    const cleanNotes = editFertCustomName.trim().slice(0, 500) || undefined;
    const editCustomNutrients =
      editFertType === 'PUPUK_LAIN'
        ? buildCustomNutrientProfileFromStrings(
            editFertCustomN,
            editFertCustomP,
            editFertCustomK,
            editFertCustomMg,
            editFertCustomB
          )
        : undefined;
    onUpdateFertilization(editingFert.id, {
      date: editFertDate,
      fertilizer_type: editFertType,
      total_kg: editFertTotalKg,
      sacks_used: editFertSacksNum,
      fertilizer_cost_idr: editFertActualCost,
      labor_cost_idr: editValidLabor,
      split_phase: editFertSplitPhase || plan.scheduleLabels[0] || '-',
      risk_override_confirmed: editIncompatWarning.hasConflict ? editRiskConfirmed : false,
      risk_override_reason:
        editIncompatWarning.hasConflict && editRiskConfirmed && trimmedEditReason
          ? trimmedEditReason
          : undefined,
      custom_nutrients: editCustomNutrients,
      notes: cleanNotes,
    });

    const label = FERTILIZER_LABELS[editFertType] ?? editFertType;
    setEditingFert(null);
    setConfirmDeleteFertOpen(false);
    setFertSavedNotice(
      `Pemupukan ${label} (${editFertSacksNum} sak / ${editFertTotalKg} kg) diperbarui & disinkronkan ke Buku Kas.`
    );
  };

  const handleConfirmDeleteFertilization = () => {
    if (!editingFert || !onDeleteFertilization) return;
    const label = FERTILIZER_LABELS[editingFert.fertilizer_type] ?? editingFert.fertilizer_type;
    onDeleteFertilization(editingFert.id);
    setEditingFert(null);
    setConfirmDeleteFertOpen(false);
    setFertSavedNotice(`Catatan pemupukan ${label} (${editingFert.date}) & biaya kas terkait telah dihapus.`);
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
          <h1 className="text-2xl font-extrabold text-[#0F172A]">Kebun &amp; Dosis Presisi Pupuk</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Klasifikasi kesesuaian lahan otomatis, rekomendasi dosis terkalibrasi, dan konversi kios
          </p>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-nowrap items-center gap-2 w-full sm:w-auto shrink-0">
          <button
            type="button"
            onClick={() => {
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
              setFertCustomName('');
              setFertSacks('');
              setFertPricePerSack('');
              setFertLaborCost('');
              setFertDate(getLocalIsoDate());
              setShowFertForm(true);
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
              <div className="text-xs font-semibold text-slate-600">Target Hasil Dosis Presisi</div>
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
              {block.planting_month && block.planting_month >= 1 && block.planting_month <= 12
                ? `${MONTH_SHORT_ID[block.planting_month - 1]} ${block.planting_year}`
                : block.planting_year}{' '}
              · {plan.ageLabel}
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

      {/* Mode Profesional: LSU #17 & SSU Lab Correction + K-Mg Antagonism (Admin/Owner Only) */}
      {hasExpertAccess && farmerMode === 'profesional' && (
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
                placeholder="Contoh: 2,6"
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
                placeholder="Contoh: 0,16"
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
                placeholder="Contoh: 1,05"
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
                placeholder="Contoh: 0,25"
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
                placeholder="Contoh: 5,0"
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

      {/* Inline Fertilization Form moved to modal popup below */}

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
            {isResearcherView ? 'Matriks Dosis Presisi & Konversi Kios' : 'Konversi Pupuk'}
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
        <DualModeFertilizerSection
          block={block}
          farmerMode={farmerMode}
          canAccessExpertMode={hasExpertAccess}
        />
      )}

      {/* Tab 2: Dosis Presisi Matrix (Researcher Only) & Kiosk Converter */}
      {activeKebunTab === 'pmh_kios' && (
        <div className="space-y-6">
          {/* Dosis Presisi Matrix & Split Schedule — hidden in Farmer mode */}
          {isResearcherView && (
            <section className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <div className="px-4 sm:px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2 className="text-base sm:text-lg font-bold text-[#0F172A]">
                    Matriks Rekomendasi Dosis Presisi ({plan.splitsPerYear}× Aplikasi/Tahun)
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
          )}

      {/* Kiosk Fertilizer Converter */}
      <KioskConverterCard
        plan={plan}
        kioskPrices={kioskPrices}
        isOffline={isOffline}
        onUpdateLocalKioskPrices={setKioskPrices}
        onSaveKioskPrices={onSaveKioskPrices}
        onResetKioskPrices={onResetKioskPrices}
      />
        </div>
      )}

      {/* Tab 3: Fertilization Progress & History */}
      {activeKebunTab === 'riwayat' && (
      <div className="space-y-6">
        {/* Detailed Annual Target vs Realization Section */}
        <AnnualFertilizationProgressCard annualProgress={annualProgress} plan={plan} />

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
              <div key={f.id} className="px-4 sm:px-5 py-3.5 flex items-center justify-between gap-2 sm:gap-3 hover:bg-slate-50/70 transition-colors">
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-bold text-[#0F172A] break-words">
                    {FERTILIZER_LABELS[f.fertilizer_type] ?? f.fertilizer_type}
                    {f.notes && (
                      <span className="font-semibold text-slate-600"> — {f.notes}</span>
                    )}
                  </div>
                  <div className="text-xs text-slate-600 mt-0.5 tabular-nums">
                    {f.date} · {f.split_phase}
                    {f.fertilizer_type === 'PUPUK_LAIN' && formatCustomNutrientsSummary(f.custom_nutrients) && (
                      <span className="text-[#1B4332] font-semibold">
                        {' '}· {formatCustomNutrientsSummary(f.custom_nutrients)}
                      </span>
                    )}
                    {f.risk_override_confirmed && (
                      <span className="text-[#9B2226] font-bold">
                        {' '}· Override Jeda Kimiawi
                        {f.risk_override_reason ? ` (${f.risk_override_reason})` : ''}
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <div className="text-right tabular-nums">
                    <div className="text-xs sm:text-sm font-extrabold text-[#1B4332]">
                      {f.sacks_used} sak ({f.total_kg} kg)
                    </div>
                    <div className="text-[11px] text-slate-600">
                      Biaya: {formatIdr(f.fertilizer_cost_idr + f.labor_cost_idr)}
                    </div>
                  </div>
                  {(onUpdateFertilization || onDeleteFertilization) && (
                    <button
                      type="button"
                      onClick={() => openEditFertModal(f)}
                      aria-label={`Edit atau hapus pemupukan ${FERTILIZER_LABELS[f.fertilizer_type] ?? f.fertilizer_type} ${f.date}`}
                      title="Edit atau hapus catatan pemupukan"
                      className="min-h-[40px] min-w-[40px] rounded-xl border border-slate-200 bg-white hover:bg-emerald-50 hover:border-[#2D6A4F]/50 text-slate-600 hover:text-[#1B4332] flex items-center justify-center shrink-0 transition-colors"
                    >
                      <Pencil className="w-4 h-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
      </div>
      )}

      {/* Add Block Modal */}
      {showAddBlockModal && (
        <AddBlockModal
          onClose={() => setShowAddBlockModal(false)}
          onAddBlock={onAddBlock}
        />
      )}

      {/* Catat Realisasi Pemupukan Blok Modal */}
      {showFertForm && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="fert-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowFertForm(false);
          }}
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-[2px] flex items-end md:items-center justify-center p-0 md:p-4"
        >
          <div className="bg-white w-full md:max-w-2xl rounded-t-3xl md:rounded-2xl border border-slate-200 shadow-xl overflow-hidden max-h-[92vh] flex flex-col">
            <div className="md:hidden w-10 h-1 bg-slate-300 rounded-full mx-auto mt-2.5" aria-hidden="true" />
            <div className="px-5 py-3.5 md:py-4 border-b border-slate-200 flex items-center justify-between gap-3">
              <div>
                <h2 id="fert-modal-title" className="text-lg font-bold text-[#0F172A]">
                  Catat Realisasi Pemupukan Blok
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  {block.farmer_name} · {block.block_name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowFertForm(false)}
                className="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100 shrink-0"
                aria-label="Tutup form catat pemupukan"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveFertilization} className="p-5 overflow-y-auto space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
                      setRiskOverrideReason('');
                    }}
                    required
                    className="w-full min-h-[48px] px-3 rounded-xl border-[1.5px] border-[#CBD5E1] text-sm tabular-nums"
                  />
                  {getFertDateSanityNotice(fertDate) && (
                    <p className="mt-1 text-[11px] font-semibold text-amber-800 leading-snug">
                      {getFertDateSanityNotice(fertDate)}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="fert-type" className="block text-xs font-bold text-slate-700 mb-1">
                    Jenis Pupuk
                  </label>
                  <select
                    id="fert-type"
                    value={fertType}
                    onChange={(e) => {
                      const nextType = e.target.value as FertilizerType;
                      setFertType(nextType);
                      if (nextType !== 'PUPUK_LAIN') {
                        setFertCustomName('');
                      }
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

                {fertType === 'PUPUK_LAIN' && (
                  <div className="sm:col-span-2 space-y-2.5 p-3.5 rounded-xl bg-emerald-50/50 border border-[#2D6A4F]/30">
                    <div>
                      <label htmlFor="fert-custom-name" className="block text-xs font-bold text-slate-700 mb-1">
                        Nama / Keterangan Pupuk Lain (Opsional)
                      </label>
                      <input
                        id="fert-custom-name"
                        type="text"
                        maxLength={120}
                        value={fertCustomName}
                        onChange={(e) => setFertCustomName(e.target.value)}
                        placeholder="Contoh: NPK Formula Khusus / Pupuk Hayati / Kompos Organik"
                        className="w-full min-h-[44px] px-3 rounded-xl border-[1.5px] border-[#CBD5E1] bg-white text-sm font-medium"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <div className="text-[11px] font-bold text-[#1B4332]">
                        Kandungan Hara % (Opsional — agar dihitung ke Target Pemupukan Tahunan)
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {CUSTOM_FERTILIZER_PRESETS.map((preset) => (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => {
                              if (!fertCustomName.trim()) setFertCustomName(preset.sampleName);
                              setFertCustomN(preset.nutrients.n_pct ? String(preset.nutrients.n_pct) : '');
                              setFertCustomP(preset.nutrients.p_pct ? String(preset.nutrients.p_pct) : '');
                              setFertCustomK(preset.nutrients.k_pct ? String(preset.nutrients.k_pct) : '');
                              setFertCustomMg(preset.nutrients.mg_pct ? String(preset.nutrients.mg_pct) : '');
                              setFertCustomB(preset.nutrients.b_pct ? String(preset.nutrients.b_pct) : '');
                            }}
                            className="px-2.5 py-1 rounded-lg bg-white border border-[#2D6A4F]/35 text-[11px] font-bold text-[#1B4332] hover:bg-emerald-100 transition-colors"
                          >
                            {preset.label}
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={() => {
                            setFertCustomN('');
                            setFertCustomP('');
                            setFertCustomK('');
                            setFertCustomMg('');
                            setFertCustomB('');
                          }}
                          className="px-2 py-1 rounded-lg bg-white border border-slate-300 text-[11px] font-semibold text-slate-600 hover:bg-slate-100"
                        >
                          Kosongkan
                        </button>
                      </div>
                      <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 pt-1">
                        {[
                          { id: 'fert-c-n', label: '% N', val: fertCustomN, set: setFertCustomN, max: 100 },
                          { id: 'fert-c-p', label: '% P₂O₅', val: fertCustomP, set: setFertCustomP, max: 100 },
                          { id: 'fert-c-k', label: '% K₂O', val: fertCustomK, set: setFertCustomK, max: 100 },
                          { id: 'fert-c-mg', label: '% MgO', val: fertCustomMg, set: setFertCustomMg, max: 100 },
                          { id: 'fert-c-b', label: '% B', val: fertCustomB, set: setFertCustomB, max: 50 },
                        ].map((field) => (
                          <div key={field.id}>
                            <label htmlFor={field.id} className="block text-[10px] font-bold text-slate-600 mb-0.5">
                              {field.label}
                            </label>
                            <input
                              id={field.id}
                              type="number"
                              min={0}
                              max={field.max}
                              step="any"
                              placeholder="0"
                              value={field.val}
                              onChange={(e) => field.set(e.target.value)}
                              className="w-full min-h-[38px] px-2 rounded-lg border border-slate-300 bg-white text-xs font-bold tabular-nums"
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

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
                    placeholder="Contoh: 7"
                    value={fertSacks}
                    onChange={(e) => setFertSacks(e.target.value)}
                    required
                    className="w-full min-h-[48px] px-3 rounded-xl border-[1.5px] border-[#CBD5E1] text-sm font-bold tabular-nums"
                  />
                </div>

                <div>
                  <label htmlFor="fert-unit-price" className="block text-xs font-bold text-slate-700 mb-1">
                    Harga Pupuk per Sak (Rp)
                  </label>
                  <input
                    id="fert-unit-price"
                    type="number"
                    min={0}
                    max={100000000}
                    step={1}
                    value={fertPricePerSack}
                    onChange={(e) => setFertPricePerSack(e.target.value)}
                    placeholder={`Contoh: ${referenceKioskPriceForSelected}`}
                    required
                    className="w-full min-h-[48px] px-3 rounded-xl border-[1.5px] border-[#CBD5E1] text-sm font-bold tabular-nums"
                  />
                  <button
                    type="button"
                    onClick={() => setFertPricePerSack(String(referenceKioskPriceForSelected))}
                    className="mt-1 text-[11px] font-bold text-[#1B4332] hover:underline tabular-nums"
                  >
                    Pakai harga kios tersimpan ({formatIdr(referenceKioskPriceForSelected)}/sak)
                  </button>
                </div>

                <div>
                  <label htmlFor="fert-labor" className="block text-xs font-bold text-slate-700 mb-1">
                    Upah Tabur (Rp, opsional)
                  </label>
                  <input
                    id="fert-labor"
                    type="number"
                    min={0}
                    max={1000000000}
                    step={1}
                    placeholder="Contoh: 250000"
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

              <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-slate-200 grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs text-slate-700 tabular-nums">
                <div>
                  <span className="text-slate-500 block">Total Berat</span>
                  <strong className="text-sm text-[#0F172A]">{fertTotalKg} kg</strong>
                </div>
                <div>
                  <span className="text-slate-500 block">Harga Aktual / kg</span>
                  <strong className="text-sm text-[#0F172A]">{formatIdr(fertPricePerKgActual)}/kg</strong>
                </div>
                <div>
                  <span className="text-slate-500 block">Biaya Pupuk Aktual</span>
                  <strong className="text-sm text-[#1B4332]">{formatIdr(fertActualCost)}</strong>
                </div>
                <div>
                  <span className="text-slate-500 block">Total (Pupuk + Upah)</span>
                  <strong className="text-sm text-[#1B4332]">{formatIdr(fertTotalExpensePreview)}</strong>
                </div>
              </div>

              {/* Date-Log Proactive Chemical Gap Reminder */}
              {activeBlockGapRisks.length > 0 && !incompatWarning.hasConflict && (
                <div className="p-3.5 rounded-xl bg-[#FDF6E7] border border-[#B58328]/60 text-[#7A5512] text-xs space-y-2">
                  <div className="font-extrabold flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Pantauan Jeda Tanggal Log Pupuk Blok ({fertDate})</span>
                  </div>
                  {activeBlockGapRisks.slice(0, 3).map((risk, idx) => (
                    <div key={idx} className="leading-relaxed">
                      <p>
                        Blok ini baru menerima <strong>{risk.latestFertilizerLabel}</strong> pada{' '}
                        <strong>{risk.latestLogDate}</strong> ({risk.daysElapsed} hari lalu). Hindari{' '}
                        <strong>{risk.affectedTargetLabel}</strong> sebelum{' '}
                        <strong>{risk.earliestSafeDate}</strong> (jeda min. {risk.requiredGapDays} hari).
                      </p>
                      {risk.scientificNote && (
                        <p className="text-[11px] opacity-90">{risk.scientificNote}</p>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Chemical Incompatibility Guardrail (21d/14d/7d Multi-Pair Agronomy Rules) */}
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
                          ? `HIGH_BLOCK · PERINGATAN KERAS INKOMPATIBILITAS PUPUK (JEDA < ${incompatWarning.requiredMinGapDays ?? 21} HARI)`
                          : `MEDIUM_WARN · PERINGATAN INKOMPATIBILITAS PUPUK (JEDA < ${incompatWarning.requiredMinGapDays ?? 14} HARI)`}
                      </div>
                      <p className="text-sm mt-1">{incompatWarning.summary}</p>
                      {incompatWarning.conflictingLogs[0]?.scientificBasis && (
                        <p className="text-xs mt-1 font-medium text-[#7A191D]">
                          Dasar ilmiah: {incompatWarning.conflictingLogs[0].scientificBasis}
                        </p>
                      )}
                      <p className="text-xs mt-1">
                        Acuan Jeda Kimiawi PPKS &amp; Agronomi Sawit: Dolomit ↔ Urea/ZA/NPK (≥21 hr); Dolomit ↔ RP/SP-36/Borat &amp; Kieserite ↔ MOP/Fosfat (≥14 hr); Urea/ZA ↔ SP-36 &amp; Urea ↔ MOP (≥7 hr).
                      </p>
                      {incompatWarning.earliestSafeDate && (
                        <button
                          type="button"
                          onClick={() => {
                            setFertDate(incompatWarning.earliestSafeDate!);
                            setRiskConfirmed(false);
                            setRiskOverrideReason('');
                            setFertError('');
                          }}
                          className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1B4332] hover:bg-[#2D6A4F] text-white text-xs font-bold transition-colors"
                        >
                          Geser ke Tanggal Aman ({incompatWarning.earliestSafeDate})
                        </button>
                      )}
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
                      Saya memahami risiko kimiawi/antagonisme hara (&lt;{' '}
                      {incompatWarning.requiredMinGapDays ?? 14} hari) dan tetap ingin mencatat aplikasi ini.
                    </span>
                  </label>

                  {incompatWarning.riskLevel === 'HIGH_BLOCK' && (
                    <div className="p-2.5 rounded-lg bg-white border border-[#9B2226]/70 space-y-2 text-[#0F172A]">
                      <label htmlFor="fert-override-reason" className="block text-xs font-extrabold text-[#9B2226]">
                        Wajib: Alasan Pengecualian HIGH_BLOCK (min. 10 karakter untuk audit riset)
                      </label>
                      <div className="flex flex-wrap gap-1.5">
                        {OVERRIDE_REASON_PRESETS.map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => setRiskOverrideReason(preset)}
                            className={`px-2 py-1 rounded-md border text-[11px] font-semibold transition-colors ${
                              riskOverrideReason === preset
                                ? 'bg-[#9B2226] text-white border-[#9B2226]'
                                : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100'
                            }`}
                          >
                            {preset}
                          </button>
                        ))}
                      </div>
                      <input
                        id="fert-override-reason"
                        type="text"
                        maxLength={240}
                        value={riskOverrideReason}
                        onChange={(e) => setRiskOverrideReason(e.target.value)}
                        placeholder="Tuliskan alasan singkat mengapa tetap dicatat kurang dari 21 hari..."
                        className="w-full min-h-[40px] px-3 rounded-lg border border-slate-300 text-xs"
                      />
                    </div>
                  )}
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

              <div className="flex items-center justify-end gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setShowFertForm(false)}
                  className="min-h-[48px] px-4 py-2 rounded-xl border-[1.5px] border-[#CBD5E1] text-sm font-semibold text-slate-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={
                    incompatWarning.hasConflict &&
                    (!riskConfirmed ||
                      (incompatWarning.riskLevel === 'HIGH_BLOCK' &&
                        riskOverrideReason.trim().length < 10))
                  }
                  className={`min-h-[48px] px-5 py-2 rounded-xl text-sm font-bold flex items-center gap-2 ${
                    incompatWarning.hasConflict &&
                    (!riskConfirmed ||
                      (incompatWarning.riskLevel === 'HIGH_BLOCK' &&
                        riskOverrideReason.trim().length < 10))
                      ? 'bg-slate-300 text-slate-600 cursor-not-allowed'
                      : 'bg-[#1B4332] hover:bg-[#2D6A4F] text-white'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  <span>Simpan Pemupukan</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit / Delete Fertilization Modal */}
      {editingFert && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="fert-edit-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setEditingFert(null);
              setConfirmDeleteFertOpen(false);
            }
          }}
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-[2px] flex items-end md:items-center justify-center p-0 md:p-4"
        >
          <div className="bg-white w-full md:max-w-2xl rounded-t-3xl md:rounded-2xl border border-slate-200 shadow-xl overflow-hidden max-h-[92vh] flex flex-col">
            <div className="md:hidden w-10 h-1 bg-slate-300 rounded-full mx-auto mt-2.5" aria-hidden="true" />
            <div className="px-5 py-3.5 md:py-4 border-b border-slate-200 flex items-center justify-between gap-3">
              <div>
                <h2 id="fert-edit-modal-title" className="text-lg font-extrabold text-[#0F172A]">
                  Edit / Hapus Catatan Pemupukan Blok
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  Koreksi tanggal, jenis pupuk, jumlah sak, atau hapus aplikasi keliru — otomatis tersinkron ke Buku Kas.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingFert(null);
                  setConfirmDeleteFertOpen(false);
                }}
                aria-label="Tutup jendela edit pemupukan"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100 shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEditFertilization} className="p-5 overflow-y-auto space-y-4">
              <div className="p-3 rounded-xl bg-emerald-50/80 border border-[#2D6A4F]/40 text-xs text-[#1B4332] leading-relaxed">
                <strong>Sinkronisasi Buku Kas Otomatis:</strong> Perubahan harga pupuk, upah tabur, atau penghapusan log ini otomatis memperbarui/menghapus pos <em>Pembelian Pupuk</em> dan <em>Upah Tabur Pupuk</em> di tab Panen &amp; Kas.
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="edit-fert-date" className="block text-xs font-bold text-slate-700 mb-1">
                    Tanggal Aplikasi
                  </label>
                  <input
                    id="edit-fert-date"
                    type="date"
                    value={editFertDate}
                    onChange={(e) => {
                      setEditFertDate(e.target.value);
                      setEditRiskConfirmed(false);
                      setEditRiskOverrideReason('');
                    }}
                    required
                    className="w-full min-h-[46px] px-3 rounded-xl border-[1.5px] border-[#CBD5E1] text-sm tabular-nums"
                  />
                  {getFertDateSanityNotice(editFertDate) && (
                    <p className="mt-1 text-[11px] font-semibold text-amber-800 leading-snug">
                      {getFertDateSanityNotice(editFertDate)}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="edit-fert-type" className="block text-xs font-bold text-slate-700 mb-1">
                    Jenis Pupuk
                  </label>
                  <select
                    id="edit-fert-type"
                    value={editFertType}
                    onChange={(e) => {
                      const nextType = e.target.value as FertilizerType;
                      setEditFertType(nextType);
                      setEditFertPricePerSack(
                        String(
                          kioskPrices[nextType] ??
                            Math.round(ESTIMATED_PRICE_PER_KG_IDR[nextType] * getSackWeightKg(nextType))
                        )
                      );
                      setEditRiskConfirmed(false);
                    }}
                    className="w-full min-h-[46px] px-3 rounded-xl border-[1.5px] border-[#CBD5E1] bg-white text-sm font-semibold"
                  >
                    {Object.entries(FERTILIZER_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="edit-fert-notes" className="block text-xs font-bold text-slate-700 mb-1">
                    Nama Pupuk Lain / Catatan (Opsional)
                  </label>
                  <input
                    id="edit-fert-notes"
                    type="text"
                    maxLength={500}
                    value={editFertCustomName}
                    onChange={(e) => setEditFertCustomName(e.target.value)}
                    placeholder="Keterangan tambahan jika ada"
                    className="w-full min-h-[46px] px-3 rounded-xl border-[1.5px] border-[#CBD5E1] text-sm"
                  />
                </div>

                {editFertType === 'PUPUK_LAIN' && (
                  <div className="sm:col-span-2 space-y-2 p-3 rounded-xl bg-emerald-50/50 border border-[#2D6A4F]/30">
                    <div className="text-[11px] font-bold text-[#1B4332]">
                      Kandungan Hara % (Opsional — agar dihitung ke Target Pemupukan Tahunan)
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {CUSTOM_FERTILIZER_PRESETS.map((preset) => (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => {
                            setEditFertCustomN(preset.nutrients.n_pct ? String(preset.nutrients.n_pct) : '');
                            setEditFertCustomP(preset.nutrients.p_pct ? String(preset.nutrients.p_pct) : '');
                            setEditFertCustomK(preset.nutrients.k_pct ? String(preset.nutrients.k_pct) : '');
                            setEditFertCustomMg(preset.nutrients.mg_pct ? String(preset.nutrients.mg_pct) : '');
                            setEditFertCustomB(preset.nutrients.b_pct ? String(preset.nutrients.b_pct) : '');
                          }}
                          className="px-2 py-1 rounded-lg bg-white border border-[#2D6A4F]/35 text-[11px] font-bold text-[#1B4332] hover:bg-emerald-100"
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                    <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                      {[
                        { id: 'edit-c-n', label: '% N', val: editFertCustomN, set: setEditFertCustomN, max: 100 },
                        { id: 'edit-c-p', label: '% P₂O₅', val: editFertCustomP, set: setEditFertCustomP, max: 100 },
                        { id: 'edit-c-k', label: '% K₂O', val: editFertCustomK, set: setEditFertCustomK, max: 100 },
                        { id: 'edit-c-mg', label: '% MgO', val: editFertCustomMg, set: setEditFertCustomMg, max: 100 },
                        { id: 'edit-c-b', label: '% B', val: editFertCustomB, set: setEditFertCustomB, max: 50 },
                      ].map((field) => (
                        <div key={field.id}>
                          <label htmlFor={field.id} className="block text-[10px] font-bold text-slate-600 mb-0.5">
                            {field.label}
                          </label>
                          <input
                            id={field.id}
                            type="number"
                            min={0}
                            max={field.max}
                            step="any"
                            placeholder="0"
                            value={field.val}
                            onChange={(e) => field.set(e.target.value)}
                            className="w-full min-h-[36px] px-2 rounded-lg border border-slate-300 bg-white text-xs font-bold tabular-nums"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <label htmlFor="edit-fert-sacks" className="block text-xs font-bold text-slate-700 mb-1">
                    Jumlah Sak ({editSackWeight} kg/sak)
                  </label>
                  <input
                    id="edit-fert-sacks"
                    type="number"
                    min={0.1}
                    max={100000}
                    step="any"
                    value={editFertSacks}
                    onChange={(e) => setEditFertSacks(e.target.value)}
                    required
                    className="w-full min-h-[46px] px-3 rounded-xl border-[1.5px] border-[#CBD5E1] text-sm font-bold tabular-nums"
                  />
                </div>

                <div>
                  <label htmlFor="edit-fert-price" className="block text-xs font-bold text-slate-700 mb-1">
                    Harga Pupuk per Sak (Rp)
                  </label>
                  <input
                    id="edit-fert-price"
                    type="number"
                    min={0}
                    max={100000000}
                    step={1}
                    value={editFertPricePerSack}
                    onChange={(e) => setEditFertPricePerSack(e.target.value)}
                    required
                    className="w-full min-h-[46px] px-3 rounded-xl border-[1.5px] border-[#CBD5E1] text-sm font-bold tabular-nums"
                  />
                </div>

                <div>
                  <label htmlFor="edit-fert-labor" className="block text-xs font-bold text-slate-700 mb-1">
                    Upah Tabur (Rp)
                  </label>
                  <input
                    id="edit-fert-labor"
                    type="number"
                    min={0}
                    max={1000000000}
                    step={1}
                    value={editFertLaborCost}
                    onChange={(e) => setEditFertLaborCost(e.target.value)}
                    className="w-full min-h-[46px] px-3 rounded-xl border-[1.5px] border-[#CBD5E1] text-sm font-semibold tabular-nums"
                  />
                </div>

                <div>
                  <label htmlFor="edit-fert-phase" className="block text-xs font-bold text-slate-700 mb-1">
                    Tahap Jadwal
                  </label>
                  <select
                    id="edit-fert-phase"
                    value={editFertSplitPhase}
                    onChange={(e) => setEditFertSplitPhase(e.target.value)}
                    className="w-full min-h-[46px] px-3 rounded-xl border-[1.5px] border-[#CBD5E1] bg-white text-sm"
                  >
                    {plan.scheduleLabels.map((lbl) => (
                      <option key={lbl} value={lbl}>
                        {lbl}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-slate-200 grid grid-cols-3 gap-2 text-xs tabular-nums">
                <div>
                  <span className="text-slate-500 block">Total Berat</span>
                  <strong className="text-sm text-[#0F172A]">{editFertTotalKg} kg</strong>
                </div>
                <div>
                  <span className="text-slate-500 block">Biaya Pupuk</span>
                  <strong className="text-sm text-[#1B4332]">{formatIdr(editFertActualCost)}</strong>
                </div>
                <div>
                  <span className="text-slate-500 block">Total Kas</span>
                  <strong className="text-sm text-[#1B4332]">
                    {formatIdr(editFertActualCost + editValidLabor)}
                  </strong>
                </div>
              </div>

              {editBlockGapRisks.length > 0 && !editIncompatWarning.hasConflict && (
                <div className="p-3 rounded-xl bg-[#FDF6E7] border border-[#B58328]/60 text-[#7A5512] text-xs space-y-1">
                  <div className="font-extrabold">Pantauan Jeda Tanggal Log ({editFertDate})</div>
                  {editBlockGapRisks.slice(0, 3).map((risk, idx) => (
                    <p key={idx}>
                      Log <strong>{risk.latestFertilizerLabel}</strong> pada {risk.latestLogDate} ({risk.daysElapsed} hr lalu). Hindari {risk.affectedTargetLabel} s.d. {risk.earliestSafeDate} (min. {risk.requiredGapDays} hr).
                    </p>
                  ))}
                </div>
              )}

              {editIncompatWarning.hasConflict && (
                <div role="alert" className="p-3.5 rounded-xl bg-[#FDECEC] border-[1.5px] border-[#9B2226] text-[#9B2226] space-y-2.5 text-xs">
                  <div className="font-extrabold">{editIncompatWarning.summary}</div>
                  {editIncompatWarning.conflictingLogs[0]?.scientificBasis && (
                    <p className="text-[11px] font-medium text-[#7A191D]">
                      Dasar ilmiah: {editIncompatWarning.conflictingLogs[0].scientificBasis}
                    </p>
                  )}
                  {editIncompatWarning.earliestSafeDate && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditFertDate(editIncompatWarning.earliestSafeDate!);
                        setEditRiskConfirmed(false);
                        setEditRiskOverrideReason('');
                        setEditFertError('');
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1B4332] hover:bg-[#2D6A4F] text-white text-xs font-bold"
                    >
                      Geser ke Tanggal Aman ({editIncompatWarning.earliestSafeDate})
                    </button>
                  )}
                  <label className="flex items-center gap-2 min-h-[42px] p-2 rounded-lg bg-white border border-[#9B2226] cursor-pointer font-bold text-[#0F172A]">
                    <input
                      type="checkbox"
                      checked={editRiskConfirmed}
                      onChange={(e) => setEditRiskConfirmed(e.target.checked)}
                      className="w-4 h-4 accent-[#9B2226]"
                    />
                    <span>Saya memahami risiko jeda kimiawi (&lt; {editIncompatWarning.requiredMinGapDays ?? 14} hari) dan tetap menyimpan perubahan ini.</span>
                  </label>
                  {editIncompatWarning.riskLevel === 'HIGH_BLOCK' && (
                    <div className="p-2.5 rounded-lg bg-white border border-[#9B2226]/70 space-y-1.5 text-[#0F172A]">
                      <label htmlFor="edit-override-reason" className="block text-[11px] font-extrabold text-[#9B2226]">
                        Wajib: Alasan Pengecualian HIGH_BLOCK (min. 10 karakter)
                      </label>
                      <div className="flex flex-wrap gap-1.5">
                        {OVERRIDE_REASON_PRESETS.map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => setEditRiskOverrideReason(preset)}
                            className={`px-2 py-1 rounded-md border text-[11px] font-semibold ${
                              editRiskOverrideReason === preset
                                ? 'bg-[#9B2226] text-white border-[#9B2226]'
                                : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100'
                            }`}
                          >
                            {preset}
                          </button>
                        ))}
                      </div>
                      <input
                        id="edit-override-reason"
                        type="text"
                        maxLength={240}
                        value={editRiskOverrideReason}
                        onChange={(e) => setEditRiskOverrideReason(e.target.value)}
                        placeholder="Tuliskan alasan pengecualian..."
                        className="w-full min-h-[38px] px-3 rounded-lg border border-slate-300 text-xs"
                      />
                    </div>
                  )}
                </div>
              )}

              {editFertError && (
                <div role="alert" className="p-3 rounded-xl bg-[#FDECEC] text-[#9B2226] text-xs font-bold">
                  {editFertError}
                </div>
              )}

              {confirmDeleteFertOpen ? (
                <div className="p-3.5 rounded-xl bg-[#FDECEC] border border-[#9B2226]/50 space-y-2.5">
                  <div className="text-xs font-bold text-[#9B2226]">
                    Hapus catatan pemupukan {FERTILIZER_LABELS[editingFert.fertilizer_type] ?? editingFert.fertilizer_type} ({editingFert.date}) beserta transaksi biaya terkait di Buku Kas?
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteFertOpen(false)}
                      className="min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700"
                    >
                      Batal Hapus
                    </button>
                    <button
                      type="button"
                      onClick={handleConfirmDeleteFertilization}
                      className="min-h-[42px] px-3 py-2 rounded-xl bg-[#9B2226] hover:bg-red-800 text-white text-xs font-bold flex items-center justify-center gap-1.5"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Ya, Hapus Permanen</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2.5 pt-2 border-t border-slate-200">
                  {onDeleteFertilization ? (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteFertOpen(true)}
                      className="min-h-[46px] px-4 py-2.5 rounded-xl border border-[#9B2226]/50 bg-[#FDECEC]/80 hover:bg-[#FDECEC] text-xs sm:text-sm font-bold text-[#9B2226] flex items-center justify-center gap-1.5"
                    >
                      <Trash2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Hapus Pemupukan</span>
                    </button>
                  ) : (
                    <div />
                  )}

                  <div className="flex items-center gap-2 justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingFert(null);
                        setConfirmDeleteFertOpen(false);
                      }}
                      className="min-h-[46px] px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs sm:text-sm font-bold text-slate-700"
                    >
                      Batal
                    </button>
                    {onUpdateFertilization && (
                      <button
                        type="submit"
                        disabled={
                          editIncompatWarning.hasConflict &&
                          (!editRiskConfirmed ||
                            (editIncompatWarning.riskLevel === 'HIGH_BLOCK' &&
                              editRiskOverrideReason.trim().length < 10))
                        }
                        className={`min-h-[46px] px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 ${
                          editIncompatWarning.hasConflict &&
                          (!editRiskConfirmed ||
                            (editIncompatWarning.riskLevel === 'HIGH_BLOCK' &&
                              editRiskOverrideReason.trim().length < 10))
                            ? 'bg-slate-300 text-slate-600 cursor-not-allowed'
                            : 'bg-[#1B4332] hover:bg-[#2D6A4F] text-white'
                        }`}
                      >
                        <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>Simpan Perubahan</span>
                      </button>
                    )}
                  </div>
                </div>
              )}
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
