import type { FertilizerType } from '../types/agronomy';
import {
  ESTIMATED_PRICE_PER_KG_IDR,
  getSackWeightKg,
  type SingleFertilizerOptionId,
} from './agronomyEngine';

export type KioskPriceKey = FertilizerType | 'TSP_46';

export type CustomKioskPriceMap = Record<KioskPriceKey, number>;

export const KIOSK_PRICED_ITEMS: Array<{
  key: KioskPriceKey;
  label: string;
  sackKg: number;
  category: 'single' | 'npk' | 'amelioran';
}> = [
  { key: 'UREA', label: 'Urea (46% N)', sackKg: 50, category: 'single' },
  { key: 'ZA', label: 'ZA (21% N)', sackKg: 50, category: 'single' },
  { key: 'RP', label: 'RP (28% P₂O₅)', sackKg: 50, category: 'single' },
  { key: 'RP_27', label: 'RP (27% P₂O₅)', sackKg: 50, category: 'single' },
  { key: 'RP_26', label: 'RP (26% P₂O₅)', sackKg: 50, category: 'single' },
  { key: 'SP36', label: 'SP-36 (36% P₂O₅)', sackKg: 50, category: 'single' },
  { key: 'TSP_46', label: 'TSP (46% P₂O₅)', sackKg: 50, category: 'single' },
  { key: 'MOP', label: 'MOP / KCl (60% K₂O)', sackKg: 50, category: 'single' },
  { key: 'DOLOMIT', label: 'Dolomit (18–22% MgO)', sackKg: 50, category: 'amelioran' },
  { key: 'BORAT', label: 'Borate 46 (25 kg/sak)', sackKg: 25, category: 'amelioran' },
  { key: 'NPK_13_6_27_4', label: 'NPK 13-6-27-4 + 0,65% B', sackKg: 50, category: 'npk' },
  { key: 'NPK_16_16_16', label: 'NPK 16-16-16', sackKg: 50, category: 'npk' },
  { key: 'NPK_15_15_6_4', label: 'NPK 15-15-6-4', sackKg: 50, category: 'npk' },
];

export const CUSTOM_KIOSK_PRICES_STORAGE_KEY = 'bps_custom_kiosk_sack_prices_v1';

export function getCustomKioskPricesStorageKey(uid?: string | null): string | null {
  const cleanUid = typeof uid === 'string' ? uid.trim() : '';
  return cleanUid ? `${CUSTOM_KIOSK_PRICES_STORAGE_KEY}_${cleanUid}` : null;
}

export function getDefaultSackPriceIdr(key: KioskPriceKey): number {
  if (key === 'TSP_46') {
    return 11000 * 50; // Estimasi TSP 46% per sak 50 kg
  }
  return Math.round(ESTIMATED_PRICE_PER_KG_IDR[key] * getSackWeightKg(key));
}

export function getDefaultKioskSackPrices(): CustomKioskPriceMap {
  return {
    UREA: getDefaultSackPriceIdr('UREA'),
    ZA: getDefaultSackPriceIdr('ZA'),
    RP: getDefaultSackPriceIdr('RP'),
    RP_27: getDefaultSackPriceIdr('RP_27'),
    RP_26: getDefaultSackPriceIdr('RP_26'),
    SP36: getDefaultSackPriceIdr('SP36'),
    TSP_46: getDefaultSackPriceIdr('TSP_46'),
    MOP: getDefaultSackPriceIdr('MOP'),
    DOLOMIT: getDefaultSackPriceIdr('DOLOMIT'),
    KIESERITE_25: getDefaultSackPriceIdr('KIESERITE_25'),
    BORAT: getDefaultSackPriceIdr('BORAT'),
    NPK_13_6_27_4: getDefaultSackPriceIdr('NPK_13_6_27_4'),
    NPK_13_8_27_4_05B: getDefaultSackPriceIdr('NPK_13_8_27_4_05B'),
    NPK_15_10_12: getDefaultSackPriceIdr('NPK_15_10_12'),
    NPK_12_12_17_TE: getDefaultSackPriceIdr('NPK_12_12_17_TE'),
    NPK_16_16_16: getDefaultSackPriceIdr('NPK_16_16_16'),
    NPK_15_15_6_4: getDefaultSackPriceIdr('NPK_15_15_6_4'),
    PUPUK_LAIN: getDefaultSackPriceIdr('PUPUK_LAIN'),
  };
}

export function sanitizeCustomKioskPricesMap(
  raw: unknown,
  base?: CustomKioskPriceMap
): CustomKioskPriceMap {
  const defaults = getDefaultKioskSackPrices();
  const next: CustomKioskPriceMap = { ...(base ?? defaults) };
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return next;
  }
  const source = raw as Record<string, unknown>;
  for (const key of Object.keys(defaults) as KioskPriceKey[]) {
    const val = source[key];
    if (typeof val === 'number' && Number.isFinite(val) && val >= 100 && val <= 10_000_000) {
      next[key] = Math.round(val);
    }
  }
  return next;
}

export function loadCustomKioskSackPrices(uid?: string | null): CustomKioskPriceMap {
  const defaults = getDefaultKioskSackPrices();
  const storageKey = getCustomKioskPricesStorageKey(uid);
  if (!storageKey || typeof window === 'undefined' || !window.localStorage) {
    return defaults;
  }
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return defaults;
    return sanitizeCustomKioskPricesMap(JSON.parse(raw), defaults);
  } catch {
    return defaults;
  }
}

export function saveCustomKioskSackPrices(
  prices: Partial<CustomKioskPriceMap>,
  uid?: string | null
): CustomKioskPriceMap {
  const next = sanitizeCustomKioskPricesMap(prices, loadCustomKioskSackPrices(uid));
  const storageKey = getCustomKioskPricesStorageKey(uid);
  if (storageKey && typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      // Ignore quota errors
    }
  }
  return next;
}

export function resetCustomKioskSackPrices(uid?: string | null): CustomKioskPriceMap {
  const defaults = getDefaultKioskSackPrices();
  const storageKey = getCustomKioskPricesStorageKey(uid);
  if (storageKey && typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.removeItem(storageKey);
    } catch {
      // Ignore storage error
    }
  }
  return defaults;
}

export function mapSingleOptionToPriceKey(optionId: SingleFertilizerOptionId): KioskPriceKey {
  switch (optionId) {
    case 'UREA_46':
      return 'UREA';
    case 'ZA_21':
      return 'ZA';
    case 'RP_28':
      return 'RP';
    case 'RP_27':
      return 'RP_27';
    case 'RP_26':
      return 'RP_26';
    case 'SP36_36':
      return 'SP36';
    case 'TSP_46':
      return 'TSP_46';
  }
}
