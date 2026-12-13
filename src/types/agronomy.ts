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
  | 'RP_27'
  | 'RP_26'
  | 'SP36'
  | 'MOP'
  | 'DOLOMIT'
  | 'KIESERITE_25'
  | 'BORAT'
  | 'NPK_13_6_27_4'
  | 'NPK_13_8_27_4_05B'
  | 'NPK_15_10_12'
  | 'NPK_12_12_17_TE'
  | 'NPK_16_16_16'
  | 'NPK_15_15_6_4'
  | 'PUPUK_LAIN';

export type WeatherWindowStatus = 'OPTIMAL' | 'DELAY_HEAVY_RAIN' | 'DELAY_DROUGHT' | 'UNKNOWN';
export type WeatherDataSource = 'auto_gps' | 'cached_offline' | 'manual' | 'unavailable';
export type SprayWindowStatus =
  | 'AMAN_SEMPROT'
  | 'WASPADA_HUJAN'
  | 'TUNDA_SEMPROT'
  | 'BELUM_TERVERIFIKASI';

export interface DailyWeatherForecastPoint {
  date: string; // YYYY-MM-DD
  rain_mm: number;
  rain_prob_pct: number | null;
}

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
  planting_month?: number | null; // Optional 1..12 for exact TBM age in months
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

export interface NutrientRemovalSummary {
  actualYieldTonHaYr: number;
  targetYieldTonHaYr: number;
  surplusYieldTonHaYr: number;
  adjustmentFactorApplied: number; // e.g. 1.0..1.25
  adjustmentApplied: boolean;
  isProvisionalEstimate: boolean;
  harvestSamplesCount: number;
  observationSpanDays: number;
  exportedKgHaYr: {
    N: number;
    P2O5: number;
    K2O: number;
    MgO: number;
    B2O3: number;
  };
  surplusKgPalmYr: {
    UREA: number;
    RP: number;
    MOP: number;
    DOLOMIT: number;
    BORAT: number;
  };
  explanation: string;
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
  nutrientRemoval?: NutrientRemovalSummary;
}

export interface CustomNutrientProfile {
  n_pct?: number;  // % N (0..100)
  p_pct?: number;  // % P2O5 (0..100)
  k_pct?: number;  // % K2O (0..100)
  mg_pct?: number; // % MgO (0..100)
  b_pct?: number;  // % B elemental (0..50)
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
  risk_override_reason?: string;
  custom_nutrients?: CustomNutrientProfile;
  notes?: string;
}

export interface IncompatibilityWarning {
  hasConflict: boolean;
  severity: 'danger' | 'none';
  riskLevel?: 'HIGH_BLOCK' | 'MEDIUM_WARN' | 'NO_PHYSICAL_MIX' | 'NONE';
  requiredMinGapDays?: 7 | 14 | 21;
  earliestSafeDate?: string;
  conflictingLogs: Array<{
    logId: string;
    date: string;
    fertilizerType: FertilizerType;
    daysApart: number;
    riskLevel?: 'HIGH_BLOCK' | 'MEDIUM_WARN';
    minGapDays?: 7 | 14 | 21;
    reason: string;
    scientificBasis?: string;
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
  sorting_deduction_kg?: number;
  loose_fruit_kg?: number;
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
  | 'planting_labor'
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

export type HotspotStatus = 'active' | 'treated' | 'controlled';

export interface DiagnosticReport {
  id: string;
  block_id: string;
  date: string;
  zone: FrondZone;
  symptom: VisualSymptomId;
  spread_pattern: SpreadPattern;
  has_gps_photo: boolean;
  photo_coords?: string;
  photo_id?: string;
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
  applied_chemical_brand?: string;
  applied_moa_code?: string;
  applied_tank_summary?: string;
  follow_up_days?: number;
  follow_up_status?: 'pending' | 'completed';
  hotspot_row?: number;
  hotspot_palm?: number;
  hotspot_lat?: number;
  hotspot_lng?: number;
  hotspot_status?: HotspotStatus;
}

export interface OutboxItem {
  id: string;
  entity_type: 'block' | 'fertilization' | 'harvest' | 'cashbook' | 'diagnostic';
  action: 'create' | 'update' | 'delete';
  payload_id: string;
  block_id?: string;
  photo_id?: string;
  summary: string;
  created_at: string;
  status: 'pending' | 'synced';
}

export interface WeatherState {
  status: WeatherWindowStatus;
  rainfall_7d_mm: number;
  dry_days_consecutive: number;
  source?: WeatherDataSource;
  last_fetched_at?: string;
  forecast_today_mm?: number;
  forecast_next_3d_mm?: number;
  forecast_next_7d_mm?: number;
  spray_window_status?: SprayWindowStatus;
  daily_forecast?: DailyWeatherForecastPoint[];
  coords_label?: string;
}

export type CoopDuesStatus = 'paid' | 'unpaid';

export interface CoopDuesRecord {
  id: string;
  uid: string;
  year: number;
  month: number; // 1..12
  status: CoopDuesStatus;
  amount_idr: number;
  paid_date?: string | null; // YYYY-MM-DD
  notes?: string | null;
  recorded_by: string;
}

export interface CoopSettings {
  id: 'dues_config';
  default_monthly_amount_idr: number;
  due_day_of_month: number; // 1..28
  coop_name?: string | null;
  updated_by: string;
}

export type AnnouncementCategory =
  | 'pupuk_subsidi'
  | 'penyuluhan'
  | 'iuran_kas'
  | 'umum';

export type AnnouncementPriority = 'normal' | 'penting';

export interface CoopAnnouncement {
  id: string;
  title: string;
  category: AnnouncementCategory;
  priority: AnnouncementPriority;
  event_date?: string | null; // YYYY-MM-DD
  location?: string | null;
  target_group?: string | null; // 'ALL' or specific farmer_group_code / village
  body: string;
  is_active: boolean;
  author_uid: string;
  author_name: string;
  created_at: string; // YYYY-MM-DD
  updated_at_iso?: string;
}

