export type UserRole = 'farmer_binaan' | 'researcher_admin';
export type FarmerViewMode = 'sederhana' | 'profesional';
export type ActiveTab = 'beranda' | 'kebun' | 'dokter' | 'panen' | 'peneliti';

export type SoilType = 'mineral_fertile' | 'pmk' | 'sandy' | 'peat';
export type Topography = 'flat' | 'undulating' | 'hilly';
export type SeedStatus = 'certified' | 'non_certified';
export type LandClass = 'S1' | 'S2' | 'S3' | 'GAMBUT';

export type TreatmentCohort =
  | 'PERLAKUAN_PMH_UTAMA'
  | 'DEMPLOT_PENDAMPINGAN'
  | 'BLOK_KONTROL_SWADAYA';

export type AgeGroupCode =
  | 'TBM_1'
  | 'TBM_2'
  | 'TBM_3'
  | 'TM_MUDA'
  | 'TM_PRIMA'
  | 'TM_TUA';

export type FertilizerType =
  | 'UREA'
  | 'ZA'
  | 'RP'
  | 'SP36'
  | 'MOP'
  | 'DOLOMIT'
  | 'BORAT'
  | 'NPK_13_6_27_4'
  | 'NPK_15_15_6_4';

export type WeatherWindowStatus = 'OPTIMAL' | 'DELAY_HEAVY_RAIN' | 'DELAY_DROUGHT';

export interface LabCorrection {
  lsuNPercent?: number; // Optimal leaf #17 ~ 2.5-2.8%
  lsuPPercent?: number; // Optimal ~ 0.15-0.18%
  lsuKPercent?: number; // Optimal ~ 1.0-1.3%
  lsuMgPercent?: number; // Optimal ~ 0.25-0.35%
  ssuPh?: number; // Soil pH
}

export interface BlockProfile {
  id: string;
  farmer_name: string;
  village_name: string;
  farmer_group_code: string;
  treatment_cohort: TreatmentCohort;
  block_name: string;
  area_ha: number;
  planting_year: number;
  total_palms: number;
  soil_type: SoilType;
  topography: Topography;
  seed_status: SeedStatus;
  center_lat: number | null;
  center_lng: number | null;
  lab_correction?: LabCorrection;
  ownerUid?: string;
  created_at: string;
}

export interface FertilizerDoseItem {
  type: 'UREA' | 'RP' | 'MOP' | 'DOLOMIT' | 'BORAT';
  name: string;
  kgPerPalmPerYear: number;
  kgPerApplication: number;
  totalKgYear: number;
  totalSacksYear: number;
  sacksPerApplication: number;
  sackWeightKg: number;
  estimatedUnitCostIdr: number;
}

export interface SmartPmhPlan {
  landClass: LandClass;
  sph: number;
  ageYears: number;
  ageGroup: AgeGroupCode;
  ageLabel: string;
  targetYieldTonHaYr: number;
  calibrationFactor: number;
  isHypotheticalBlanket: boolean;
  splitsPerYear: 2 | 3;
  splitReason: string;
  scheduleLabels: string[];
  doses: FertilizerDoseItem[];
  antagonismAlerts: string[];
  labAdjustmentNotes: string[];
}

export interface FertilizationLog {
  id: string;
  block_id: string;
  date: string; // YYYY-MM-DD
  fertilizer_type: FertilizerType;
  total_kg: number;
  sacks_used: number;
  fertilizer_cost_idr: number;
  labor_cost_idr: number;
  split_phase: string;
  risk_override_confirmed: boolean;
  notes?: string;
}

export interface IncompatibilityWarning {
  hasConflict: boolean;
  severity: 'danger' | 'none';
  riskLevel?: 'HIGH_BLOCK' | 'MEDIUM_WARN' | 'NO_PHYSICAL_MIX' | 'NONE';
  requiredMinGapDays?: 14 | 21;
  conflictingLogs: Array<{
    logId: string;
    date: string;
    fertilizerType: FertilizerType;
    daysApart: number;
    riskLevel?: 'HIGH_BLOCK' | 'MEDIUM_WARN';
    minGapDays?: 14 | 21;
    reason: string;
  }>;
  summary: string;
  noPhysicalMixNotices?: string[];
}

export interface HarvestLog {
  id: string;
  block_id: string;
  date: string; // YYYY-MM-DD
  bunches_count: number;
  total_weight_kg: number;
  price_per_kg_idr: number;
  bjr: number;
  rotation_days: number | null;
  gross_revenue_idr: number;
  notes?: string;
}

export type CashbookCategory =
  | 'harvest'
  | 'fertilizer'
  | 'fertilizer_labor'
  | 'pesticide'
  | 'harvest_labor'
  | 'maintenance'
  | 'transport';

export interface CashbookEntry {
  id: string;
  block_id: string;
  date: string;
  type: 'income' | 'expense';
  category: CashbookCategory;
  description: string;
  amount_idr: number;
  linked_ref_id?: string;
}

export type FrondZone =
  | 'lower_old_fronds'
  | 'middle_fronds'
  | 'spear_young_fronds'
  | 'trunk_base_roots';

export type VisualSymptomId =
  | 'k_deficiency_orange_spots'
  | 'mg_deficiency_ochre_yellow'
  | 'b_deficiency_hook_leaf'
  | 'oryctes_v_cut'
  | 'ganoderma_bsr'
  | 'nettle_caterpillar_ulat_api';

export type SpreadPattern = 'single_random' | 'clustered' | 'uniform';

export type DiagnosticGateTier =
  | 'LOCKED_SAFE_MODE'
  | 'PROVISIONAL_HYPOTHESIS'
  | 'VERIFIED_FIELD_SCREENING';

export interface DiagnosticInput {
  block_id: string;
  zone: FrondZone | null;
  symptom: VisualSymptomId | null;
  spread_pattern: SpreadPattern | null;
  has_gps_photo: boolean;
  photo_coords?: string;
  photo_preview_label?: string;
  has_fertilizer_history_12m: boolean;
  differential_checks_verified: string[];
}

export interface DiagnosticReport {
  id: string;
  block_id: string;
  date: string;
  zone: FrondZone;
  symptom: VisualSymptomId;
  spread_pattern: SpreadPattern;
  has_gps_photo: boolean;
  photo_coords?: string;
  has_fertilizer_history_12m: boolean;
  differential_checks_verified: string[];
  evidence_score: number;
  gate_tier: DiagnosticGateTier;
  recheck_date: string;
  notes?: string;
  source_module?: 'hara' | 'hama';
  condition_code?: string;
  condition_title?: string;
  severity_level?: 'critical' | 'moderate';
}

export interface OutboxItem {
  id: string;
  entity_type: 'block' | 'fertilization' | 'harvest' | 'cashbook' | 'diagnostic';
  action: 'create' | 'update' | 'delete';
  payload_id: string;
  block_id?: string;
  summary: string;
  created_at: string;
  status: 'pending' | 'synced';
}

export interface WeatherState {
  status: WeatherWindowStatus;
  rainfall_7d_mm: number;
  dry_days_consecutive: number;
}
