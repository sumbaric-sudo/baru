import blueprint from '../../firebase-blueprint.json';
import type {
  BlockProfile,
  CashbookEntry,
  CustomNutrientProfile,
  DiagnosticReport,
  FertilizationLog,
  HarvestLog,
  LabCorrection,
} from '../types/agronomy';
import { sanitizeCustomNutrients } from '../utils/agronomyEngine';
import { getLocalIsoDate, isValidIsoDate, round2 } from '../utils/formHelpers';

type BlueprintProp = {
  maxLength?: number;
  minLength?: number;
  pattern?: string;
  enum?: string[];
};

const entities = blueprint.entities;

function getMaxLen(
  entityKey: keyof typeof entities,
  field: string,
  fallback: number
): number {
  const props = entities[entityKey].properties as Record<string, BlueprintProp>;
  return props[field]?.maxLength ?? fallback;
}

function getPattern(
  entityKey: keyof typeof entities,
  field: string,
  fallback: string
): RegExp {
  const props = entities[entityKey].properties as Record<string, BlueprintProp>;
  return new RegExp(props[field]?.pattern ?? fallback);
}

const ID_REGEX = getPattern('BlockProfile', 'id', '^[a-zA-Z0-9_\\-]+$');
const DATE_REGEX = getPattern('BlockProfile', 'created_at', '^\\d{4}-\\d{2}-\\d{2}$');

export function sanitizeDocId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, getMaxLen('BlockProfile', 'id', 128));
  if (!ID_REGEX.test(cleaned) || cleaned.length === 0) {
    return `doc-${Date.now()}`;
  }
  return cleaned;
}

function clampString(val: string | undefined, maxLen: number, fallback = '-'): string {
  const trimmed = (val ?? '').trim();
  if (!trimmed) return fallback.slice(0, maxLen);
  return trimmed.slice(0, maxLen);
}

function optionalString(val: string | undefined, maxLen: number): string | null {
  const trimmed = (val ?? '').trim();
  if (!trimmed) return null;
  return trimmed.slice(0, maxLen);
}

function normalizeDate(raw: string): string {
  if (DATE_REGEX.test(raw) && isValidIsoDate(raw)) return raw;
  return getLocalIsoDate();
}

function sanitizeLabCorrection(lab?: LabCorrection): LabCorrection | null {
  if (!lab) return null;
  const out: LabCorrection = {};
  if (typeof lab.lsuNPercent === 'number' && Number.isFinite(lab.lsuNPercent)) {
    out.lsuNPercent = Math.min(10, Math.max(0, lab.lsuNPercent));
  }
  if (typeof lab.lsuPPercent === 'number' && Number.isFinite(lab.lsuPPercent)) {
    out.lsuPPercent = Math.min(5, Math.max(0, lab.lsuPPercent));
  }
  if (typeof lab.lsuKPercent === 'number' && Number.isFinite(lab.lsuKPercent)) {
    out.lsuKPercent = Math.min(10, Math.max(0, lab.lsuKPercent));
  }
  if (typeof lab.lsuMgPercent === 'number' && Number.isFinite(lab.lsuMgPercent)) {
    out.lsuMgPercent = Math.min(5, Math.max(0, lab.lsuMgPercent));
  }
  if (typeof lab.ssuPh === 'number' && Number.isFinite(lab.ssuPh)) {
    out.ssuPh = Math.min(14, Math.max(0, lab.ssuPh));
  }
  return Object.keys(out).length > 0 ? out : null;
}

export function buildFirestoreBlockPayload(
  block: BlockProfile,
  ownerUid: string
): Record<string, unknown> {
  return {
    id: sanitizeDocId(block.id),
    ownerUid: sanitizeDocId(ownerUid),
    farmer_name: clampString(block.farmer_name, getMaxLen('BlockProfile', 'farmer_name', 120)),
    village_name: clampString(block.village_name, getMaxLen('BlockProfile', 'village_name', 120)),
    farmer_group_code: clampString(
      block.farmer_group_code,
      getMaxLen('BlockProfile', 'farmer_group_code', 64)
    ),
    treatment_cohort: block.treatment_cohort,
    block_name: clampString(block.block_name, getMaxLen('BlockProfile', 'block_name', 120)),
    area_ha: Math.min(10000, Math.max(0.01, round2(Number(block.area_ha) || 1))),
    planting_year: Math.min(2100, Math.max(1970, Math.round(Number(block.planting_year) || 2018))),
    planting_month:
      typeof block.planting_month === 'number' &&
      Number.isFinite(block.planting_month) &&
      block.planting_month >= 1 &&
      block.planting_month <= 12
        ? Math.round(block.planting_month)
        : null,
    total_palms: Math.min(1000000, Math.max(1, Math.round(Number(block.total_palms) || 136))),
    soil_type: block.soil_type,
    topography: block.topography,
    seed_status: block.seed_status,
    center_lat:
      typeof block.center_lat === 'number' && Number.isFinite(block.center_lat)
        ? Math.min(90, Math.max(-90, block.center_lat))
        : null,
    center_lng:
      typeof block.center_lng === 'number' && Number.isFinite(block.center_lng)
        ? Math.min(180, Math.max(-180, block.center_lng))
        : null,
    lab_correction: sanitizeLabCorrection(block.lab_correction),
    created_at: normalizeDate(block.created_at),
  };
}

export function buildFirestoreHarvestPayload(
  h: HarvestLog,
  ownerUid: string
): Record<string, unknown> {
  return {
    id: sanitizeDocId(h.id),
    block_id: sanitizeDocId(h.block_id),
    ownerUid: sanitizeDocId(ownerUid),
    date: normalizeDate(h.date),
    bunches_count: Math.min(1000000, Math.max(1, Math.round(Number(h.bunches_count) || 1))),
    total_weight_kg: Math.min(10000000, Math.max(0.5, round2(Number(h.total_weight_kg) || 1))),
    sorting_deduction_kg:
      typeof h.sorting_deduction_kg === 'number' && Number.isFinite(h.sorting_deduction_kg)
        ? Math.min(10000000, Math.max(0, round2(h.sorting_deduction_kg)))
        : null,
    loose_fruit_kg:
      typeof h.loose_fruit_kg === 'number' && Number.isFinite(h.loose_fruit_kg)
        ? Math.min(10000000, Math.max(0, round2(h.loose_fruit_kg)))
        : null,
    price_per_kg_idr: Math.min(1000000, Math.max(1, Math.round(Number(h.price_per_kg_idr) || 1))),
    bjr: Math.min(200, Math.max(0, round2(Number(h.bjr) || 0))),
    rotation_days:
      typeof h.rotation_days === 'number' && Number.isFinite(h.rotation_days)
        ? Math.min(3650, Math.max(0, Math.round(h.rotation_days)))
        : null,
    gross_revenue_idr: Math.max(0, Math.round(Number(h.gross_revenue_idr) || 0)),
    notes: optionalString(h.notes, getMaxLen('HarvestLog', 'notes', 500)),
  };
}

export function buildFirestoreFertilizationPayload(
  f: FertilizationLog,
  ownerUid: string
): Record<string, unknown> {
  const cleanNutrients: CustomNutrientProfile | null =
    f.fertilizer_type === 'PUPUK_LAIN' ? sanitizeCustomNutrients(f.custom_nutrients) ?? null : null;
  return {
    id: sanitizeDocId(f.id),
    block_id: sanitizeDocId(f.block_id),
    ownerUid: sanitizeDocId(ownerUid),
    date: normalizeDate(f.date),
    fertilizer_type: f.fertilizer_type,
    total_kg: Math.min(1000000, Math.max(0.1, round2(Number(f.total_kg) || 1))),
    sacks_used: Math.min(100000, Math.max(0.01, round2(Number(f.sacks_used) || 1))),
    fertilizer_cost_idr: Math.max(0, Math.round(Number(f.fertilizer_cost_idr) || 0)),
    labor_cost_idr: Math.max(0, Math.round(Number(f.labor_cost_idr) || 0)),
    split_phase: clampString(f.split_phase, getMaxLen('FertilizationLog', 'split_phase', 100)),
    risk_override_confirmed: Boolean(f.risk_override_confirmed),
    risk_override_reason: f.risk_override_confirmed
      ? optionalString(f.risk_override_reason, getMaxLen('FertilizationLog', 'risk_override_reason', 240))
      : null,
    custom_nutrients: cleanNutrients,
    notes: optionalString(f.notes, getMaxLen('FertilizationLog', 'notes', 500)),
  };
}

export function buildFirestoreCashbookPayload(
  c: CashbookEntry,
  ownerUid: string
): Record<string, unknown> {
  return {
    id: sanitizeDocId(c.id),
    block_id: sanitizeDocId(c.block_id),
    ownerUid: sanitizeDocId(ownerUid),
    date: normalizeDate(c.date),
    type: c.type,
    category: c.category,
    description: clampString(c.description, getMaxLen('CashbookEntry', 'description', 240)),
    amount_idr: Math.max(0, Math.round(Number(c.amount_idr) || 0)),
    linked_ref_id: c.linked_ref_id ? sanitizeDocId(c.linked_ref_id) : null,
  };
}

export function buildFirestoreDiagnosticPayload(
  d: DiagnosticReport,
  ownerUid: string
): Record<string, unknown> {
  const checks = Array.isArray(d.differential_checks_verified)
    ? d.differential_checks_verified.slice(0, 10).map((s) => String(s).slice(0, 100))
    : [];

  return {
    id: sanitizeDocId(d.id),
    block_id: sanitizeDocId(d.block_id),
    ownerUid: sanitizeDocId(ownerUid),
    date: normalizeDate(d.date),
    zone: d.zone,
    symptom: d.symptom,
    spread_pattern: d.spread_pattern,
    has_gps_photo: Boolean(d.has_gps_photo),
    photo_coords: optionalString(
      d.photo_coords,
      getMaxLen('DiagnosticReport', 'photo_coords', 64)
    ),
    photo_id: d.photo_id ? sanitizeDocId(d.photo_id) : null,
    has_fertilizer_history_12m: Boolean(d.has_fertilizer_history_12m),
    differential_checks_verified: checks,
    evidence_score: Math.min(100, Math.max(0, Number(d.evidence_score) || 0)),
    gate_tier: d.gate_tier,
    recheck_date: normalizeDate(d.recheck_date),
    notes: optionalString(d.notes, getMaxLen('DiagnosticReport', 'notes', 1000)),
    source_module: d.source_module ?? null,
    condition_code: optionalString(
      d.condition_code,
      getMaxLen('DiagnosticReport', 'condition_code', 64)
    ),
    condition_title: optionalString(
      d.condition_title,
      getMaxLen('DiagnosticReport', 'condition_title', 160)
    ),
    severity_level: d.severity_level ?? null,
    applied_chemical_brand: optionalString(
      d.applied_chemical_brand,
      getMaxLen('DiagnosticReport', 'applied_chemical_brand', 120)
    ),
    applied_moa_code: optionalString(
      d.applied_moa_code,
      getMaxLen('DiagnosticReport', 'applied_moa_code', 64)
    ),
    applied_tank_summary: optionalString(
      d.applied_tank_summary,
      getMaxLen('DiagnosticReport', 'applied_tank_summary', 160)
    ),
    follow_up_days:
      typeof d.follow_up_days === 'number' && Number.isFinite(d.follow_up_days)
        ? Math.min(365, Math.max(1, Math.round(d.follow_up_days)))
        : null,
    follow_up_status: d.follow_up_status ?? null,
    hotspot_row:
      typeof d.hotspot_row === 'number' && Number.isFinite(d.hotspot_row) && d.hotspot_row >= 1
        ? Math.min(500, Math.round(d.hotspot_row))
        : null,
    hotspot_palm:
      typeof d.hotspot_palm === 'number' && Number.isFinite(d.hotspot_palm) && d.hotspot_palm >= 1
        ? Math.min(500, Math.round(d.hotspot_palm))
        : null,
    hotspot_lat:
      typeof d.hotspot_lat === 'number' &&
      Number.isFinite(d.hotspot_lat) &&
      d.hotspot_lat >= -90 &&
      d.hotspot_lat <= 90
        ? Number(d.hotspot_lat.toFixed(6))
        : null,
    hotspot_lng:
      typeof d.hotspot_lng === 'number' &&
      Number.isFinite(d.hotspot_lng) &&
      d.hotspot_lng >= -180 &&
      d.hotspot_lng <= 180
        ? Number(d.hotspot_lng.toFixed(6))
        : null,
    hotspot_status: d.hotspot_status ?? null,
  };
}

const PHOTO_DATA_URL_REGEX = /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/;
const ALLOWED_PHOTO_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

export function buildFirestoreFieldPhotoPayload(
  photo: {
    id: string;
    dataUrl: string;
    mimeType: string;
    sizeBytes: number;
    originalName: string;
    createdAt: string;
  },
  blockId: string,
  ownerUid: string
): Record<string, unknown> {
  const maxDataUrlLen = getMaxLen('FieldPhoto', 'data_url', 260000);
  const maxNameLen = getMaxLen('FieldPhoto', 'original_name', 120);
  const cleanedDataUrl = String(photo.dataUrl ?? '').trim();
  if (
    cleanedDataUrl.length < 30 ||
    cleanedDataUrl.length > maxDataUrlLen ||
    !PHOTO_DATA_URL_REGEX.test(cleanedDataUrl)
  ) {
    throw new Error('Ukuran atau format foto melebihi batas sinkronisasi cloud (maks ~160 KB JPEG).');
  }
  const lowerMime = String(photo.mimeType ?? 'image/jpeg').trim().toLowerCase();
  const mimeType = ALLOWED_PHOTO_MIME_TYPES.has(lowerMime) ? lowerMime : 'image/jpeg';
  const rawDate = typeof photo.createdAt === 'string' ? photo.createdAt.slice(0, 10) : '';
  const sizeBytes = Math.min(200000, Math.max(1, Math.round(Number(photo.sizeBytes) || 1)));

  return {
    id: sanitizeDocId(photo.id),
    block_id: sanitizeDocId(blockId),
    ownerUid: sanitizeDocId(ownerUid),
    data_url: cleanedDataUrl,
    mime_type: mimeType,
    size_bytes: sizeBytes,
    original_name: String(photo.originalName ?? 'foto-lapangan.jpg').trim().slice(0, maxNameLen),
    created_at: normalizeDate(rawDate),
  };
}


export { sanitizeLabCorrection };
