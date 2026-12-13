import {
  HAMA_TREATMENT_DATA,
  type OptConditionId,
  type PesticideBrandRecommendation,
  type PesticideClassTier,
} from '../data/dokterSawitKnowledge';
import type { DiagnosticReport } from '../types/agronomy';

export type TankCalcBasis = 'tanks' | 'palms';
export type DoseLevelChoice = 'min' | 'mid' | 'max';

export type ApplicationModeType =
  | 'tank_spray'
  | 'drench_per_palm'
  | 'trunk_injection'
  | 'granule_palm'
  | 'bait_block'
  | 'bait_mix';

export type ProductFormType =
  | 'liquid'
  | 'powder_light'
  | 'powder_copper'
  | 'granule'
  | 'bait_block';

export interface PesticideCalcOption {
  id: string;
  optId: OptConditionId;
  category: 'contact' | 'systemic';
  tier: PesticideClassTier;
  tierLabel: 'Konservatif' | 'Moderat' | 'Tinggi';
  brandName: string;
  parentBrandName: string;
  activeIngredient: string;
  moaCode: string;
  canonicalMoaCodes: string[];
  originalDoseText: string;
  applicationMode: ApplicationModeType;
  formType: ProductFormType;
  unitLabel: 'ml' | 'g' | 'blok';
  minRate: number;
  maxRate: number;
  rateUnit: 'per_liter' | 'per_palm' | 'blocks_per_palm' | 'grams_bait_per_palm';
  defaultLitersPerPalm: number;
  allowTankFallbackRate?: {
    minPerLiter: number;
    maxPerLiter: number;
    note: string;
  };
  packagingNote: string;
}

export interface TankMixCalculationResult {
  option: PesticideCalcOption;
  basis: TankCalcBasis;
  doseLevel: DoseLevelChoice;
  selectedRate: number;
  tankCountExact: number;
  tankCountWhole: number;
  palmCount: number;
  litersPerPalm: number;
  totalLiters: number;
  totalAmount: number;
  amountUnit: 'ml' | 'g' | 'blok';
  spoonsText: string;
  sdmCount: number | null;
  sdtCount: number | null;
  bottleCapSmallCount: number | null;
  bottleCapLargeCount: number | null;
  baitCarrierRiceGrams: number | null;
  baitOilMl: number | null;
  summaryText: string;
}

export interface RotationConflictResult {
  hasConflict: boolean;
  overlappingCodes: string[];
  previousReport: {
    id: string;
    date: string;
    brand: string;
    moaCode: string;
    canonicalCodes: string[];
    recheckDate: string;
    conditionTitle: string;
    sameOpt: boolean;
  } | null;
  alternativeOptions: PesticideCalcOption[];
}

export function extractCanonicalMoaCodes(rawMoa: string | undefined): string[] {
  if (!rawMoa) return [];
  const text = rawMoa.toUpperCase();
  const codes = new Set<string>();

  const fracMatch = /FRAC\s+([A-Z0-9+\/\s,·]+)/i.exec(text);
  if (fracMatch) {
    const body = fracMatch[1].split('(')[0];
    const tokens = body.match(/M0\d|P0\d|\d+[A-Z]?/g) ?? [];
    tokens.forEach((tok) => codes.add(`FRAC ${tok}`));
  }

  const iracMatch = /IRAC\s+([A-Z0-9+\/\s,·]+)/i.exec(text);
  if (iracMatch) {
    const body = iracMatch[1].split('(')[0];
    const tokens = body.match(/\d+[A-Z]?/g) ?? [];
    tokens.forEach((tok) => codes.add(`IRAC ${tok}`));
  }

  if (text.includes('GEN. II') || text.includes('GEN II')) {
    codes.add('ANTIKOAGULAN GEN II');
  } else if (text.includes('GEN. I') || text.includes('GEN I')) {
    codes.add('ANTIKOAGULAN GEN I');
  }

  return Array.from(codes);
}

function roundNice(val: number): number {
  if (!Number.isFinite(val)) return 0;
  return Math.round(val * 100) / 100;
}

function formatIdNumber(val: number): string {
  const rounded = roundNice(val);
  return rounded.toLocaleString('id-ID', {
    minimumFractionDigits: 0,
    maximumFractionDigits: rounded < 10 ? 2 : 1,
  });
}

function formatHalfStep(val: number): string {
  if (val <= 0) return '0';
  const snapped = Math.max(0.25, Math.round(val * 4) / 4);
  if (Math.abs(snapped - 0.25) < 0.01) return '¼';
  if (Math.abs(snapped - 0.5) < 0.01) return '½';
  if (Math.abs(snapped - 0.75) < 0.01) return '¾';
  const whole = Math.floor(snapped);
  const frac = snapped - whole;
  if (Math.abs(frac - 0.5) < 0.05) return `${whole},5`;
  if (Math.abs(frac - 0.25) < 0.05) return `${whole},25`;
  if (Math.abs(frac - 0.75) < 0.05) return `${whole},75`;
  return String(Math.round(snapped));
}

function inferDefaultLitersPerPalm(optId: OptConditionId, brandName: string): number {
  if (optId === 'ganoderma') {
    return brandName.toLowerCase().includes('anvil') ? 1 : 3;
  }
  if (optId === 'rayap') return 4;
  if (optId === 'oryctes') return 0.2;
  if (optId === 'busuk_pucuk') return 0.3;
  if (optId === 'penyakit_tajuk' || optId === 'tirathaba' || optId === 'rhabdocelus') return 0.5;
  if (optId === 'layu_fusarium') return 2;
  return 1.5;
}

function inferFormType(name: string, doseText: string): ProductFormType {
  const upper = name.toUpperCase();
  const doseLower = doseText.toLowerCase();
  if (upper.includes('0.005 BB') || upper.includes('0.005 RMB') || upper.includes('WAX BLOCK')) {
    return 'bait_block';
  }
  if (upper.includes('5 G') || upper.includes('3 G')) {
    return 'granule';
  }
  if (upper.includes('KOCIDE') || upper.includes('NORDOX')) {
    return 'powder_copper';
  }
  if (
    upper.includes('WP') ||
    upper.includes('WG') ||
    upper.includes('WDG') ||
    upper.includes('SG') ||
    upper.includes('SP') ||
    upper.includes('TP') ||
    doseLower.includes('g/l') ||
    doseLower.includes('g/pokok') ||
    doseLower.includes('g per pokok')
  ) {
    return 'powder_light';
  }
  return 'liquid';
}

function parseFirstRatePair(segment: string): {
  min: number;
  max: number;
  isGram: boolean;
  isPerPalm: boolean;
} {
  const normalized = segment.replace(/,/g, '.');
  const rangeMatch = /(\d+(?:\.\d+)?)\s*[–-]\s*(\d+(?:\.\d+)?)\s*(ml\/l|g\/l|g\/pokok|g per pokok|g\/lubang|ml dalam 1 l)/i.exec(
    normalized
  );
  if (rangeMatch) {
    const unit = rangeMatch[3].toLowerCase();
    return {
      min: Number(rangeMatch[1]),
      max: Number(rangeMatch[2]),
      isGram: unit.startsWith('g'),
      isPerPalm: unit.includes('pokok') || unit.includes('lubang'),
    };
  }
  const singleMatch = /(\d+(?:\.\d+)?)\s*(ml\/l|g\/l|g\/pokok|g per pokok|g\/lubang)/i.exec(
    normalized
  );
  if (singleMatch) {
    const val = Number(singleMatch[1]);
    const unit = singleMatch[2].toLowerCase();
    return {
      min: val,
      max: val,
      isGram: unit.startsWith('g'),
      isPerPalm: unit.includes('pokok') || unit.includes('lubang'),
    };
  }
  return { min: 1, max: 2, isGram: false, isPerPalm: false };
}

function expandBrandVariants(
  optId: OptConditionId,
  category: 'contact' | 'systemic',
  item: PesticideBrandRecommendation,
  idx: number
): PesticideCalcOption[] {
  const canonicalMoaCodes = extractCanonicalMoaCodes(item.moaCode);
  const defaultLitersPerPalm = inferDefaultLitersPerPalm(optId, item.brandName);
  const baseId = `${optId}-${category}-${idx}`;

  const makeOpt = (overrides: Partial<PesticideCalcOption> & { idSuffix?: string }): PesticideCalcOption => {
    const formType = overrides.formType ?? inferFormType(overrides.brandName ?? item.brandName, item.dose);
    const packagingNote =
      formType === 'liquid'
        ? 'Cair (1 sdm ≈ 15 ml · 1 sdt ≈ 5 ml · 1 tutup botol 100–250 ml ≈ 10 ml · botol 500 ml–1 L ≈ 15–20 ml)'
        : formType === 'powder_copper'
          ? 'Tepung padat tembaga (1 sdm peres ≈ 13 g · 1 sdt peres ≈ 4,5 g · kemasan kantong, tanpa tutup botol)'
          : formType === 'powder_light'
            ? 'Tepung/butiran larut (1 sdm peres ≈ 10 g · 1 sdt peres ≈ 3,5 g · kemasan saset/kantong, tanpa tutup botol)'
            : formType === 'granule'
              ? 'Butiran tabur langsung ke pucuk/lubang (1 sdm peres ≈ 12 g · 1 sdt peres ≈ 4 g · tanpa tangki air)'
              : 'Umpan blok siap pakai (langsung pasang per pokok dengan sarung tangan, tanpa air & tanpa sendok)';

    return {
      id: overrides.idSuffix ? `${baseId}-${overrides.idSuffix}` : baseId,
      optId,
      category,
      tier: item.tier,
      tierLabel: item.tierLabel,
      brandName: item.brandName,
      parentBrandName: item.brandName,
      activeIngredient: item.activeIngredient,
      moaCode: item.moaCode,
      canonicalMoaCodes,
      originalDoseText: item.dose,
      applicationMode: optId === 'rayap' || optId === 'ganoderma' ? 'drench_per_palm' : 'tank_spray',
      formType,
      unitLabel: formType === 'liquid' ? 'ml' : formType === 'bait_block' ? 'blok' : 'g',
      minRate: 1,
      maxRate: 2,
      rateUnit: 'per_liter',
      defaultLitersPerPalm,
      packagingNote,
      ...overrides,
    };
  };

  const bName = item.brandName;
  const doseNorm = item.dose.replace(/,/g, '.');

  // 1. Bait blocks for Tikus
  if (optId === 'tikus') {
    if (bName.includes('Racumin 0.75 TP')) {
      const options: PesticideCalcOption[] = [
        makeOpt({
          idSuffix: 'tp',
          brandName: bName.includes('Wax Block') ? 'Racumin 0.75 TP (Serbuk Umpan)' : bName,
          applicationMode: 'bait_mix',
          formType: 'powder_light',
          unitLabel: 'g',
          minRate: 20,
          maxRate: 40,
          rateUnit: 'grams_bait_per_palm',
          defaultLitersPerPalm: 0,
        }),
      ];
      if (bName.includes('Wax Block')) {
        options.push(
          makeOpt({
            idSuffix: 'wb',
            brandName: 'Racumin Wax Block',
            applicationMode: 'bait_block',
            formType: 'bait_block',
            unitLabel: 'blok',
            minRate: 1,
            maxRate: 2,
            rateUnit: 'blocks_per_palm',
            defaultLitersPerPalm: 0,
          })
        );
      }
      return options;
    }

    const singleBlockOnly = doseNorm.includes('1 blok per pokok') && !doseNorm.includes('1 – 2 blok');
    return [
      makeOpt({
        applicationMode: 'bait_block',
        formType: 'bait_block',
        unitLabel: 'blok',
        minRate: 1,
        maxRate: singleBlockOnly ? 1 : 2,
        rateUnit: 'blocks_per_palm',
        defaultLitersPerPalm: 0,
      }),
    ];
  }

  // 2. Orthene trunk injection / mist blower
  if (bName.includes('Orthene 75 SP')) {
    const hasMistRate = doseNorm.includes('0.25 – 0.5 g/l');
    return [
      makeOpt({
        applicationMode: 'trunk_injection',
        formType: 'powder_light',
        unitLabel: 'g',
        minRate: 10,
        maxRate: 15,
        rateUnit: 'per_palm',
        defaultLitersPerPalm: 0,
        allowTankFallbackRate: {
          minPerLiter: hasMistRate ? 0.25 : 0.3,
          maxPerLiter: hasMistRate ? 0.5 : 0.5,
          note: 'Jika dipakai semprot/mist blower TBM: ±0,25–0,5 g/L (4–8 g atau ½–¾ sdm peres per tangki 16 L).',
        },
      }),
    ];
  }

  // 3. Oryctes Granule
  if (optId === 'oryctes' && bName.includes('Marshal 5 G')) {
    return [
      makeOpt({
        applicationMode: 'granule_palm',
        formType: 'granule',
        unitLabel: 'g',
        minRate: 10,
        maxRate: 15,
        rateUnit: 'per_palm',
        defaultLitersPerPalm: 0,
      }),
    ];
  }

  // 4. Rayap Marshal 200 EC / Marshal 5 G split
  if (optId === 'rayap' && bName === 'Marshal 200 EC / Marshal 5 G') {
    return [
      makeOpt({
        idSuffix: 'ec',
        brandName: 'Marshal 200 EC (Kocor)',
        applicationMode: 'drench_per_palm',
        formType: 'liquid',
        unitLabel: 'ml',
        minRate: 2,
        maxRate: 3,
        rateUnit: 'per_liter',
        defaultLitersPerPalm: 4,
      }),
      makeOpt({
        idSuffix: 'g',
        brandName: 'Marshal 5 G (Tabur Lubang)',
        applicationMode: 'granule_palm',
        formType: 'granule',
        unitLabel: 'g',
        minRate: 15,
        maxRate: 25,
        rateUnit: 'per_palm',
        defaultLitersPerPalm: 0,
      }),
    ];
  }

  // 5. Ganoderma Anvil 50 SC special 13.5 - 15 ml in 1 L/palm
  if (optId === 'ganoderma' && bName === 'Anvil 50 SC') {
    return [
      makeOpt({
        applicationMode: 'drench_per_palm',
        formType: 'liquid',
        unitLabel: 'ml',
        minRate: 13.5,
        maxRate: 15,
        rateUnit: 'per_liter',
        defaultLitersPerPalm: 1,
      }),
    ];
  }

  // 6. Dual-brand cards with distinct concentrations or distinct formulation (liquid vs WP/WG)
  if (bName === 'Dithane M-45 80 WP / Daconil 75 WP') {
    return [
      makeOpt({ idSuffix: 'dithane', brandName: 'Dithane M-45 80 WP', formType: 'powder_light', unitLabel: 'g', minRate: 2, maxRate: 3 }),
      makeOpt({ idSuffix: 'daconil', brandName: 'Daconil 75 WP', formType: 'powder_light', unitLabel: 'g', minRate: 1.5, maxRate: 2 }),
    ];
  }
  if (bName === 'Score 250 EC / Anvil 50 SC') {
    return [
      makeOpt({ idSuffix: 'score', brandName: 'Score 250 EC', formType: 'liquid', unitLabel: 'ml', minRate: 0.5, maxRate: 1 }),
      makeOpt({ idSuffix: 'anvil', brandName: 'Anvil 50 SC', formType: 'liquid', unitLabel: 'ml', minRate: 1, maxRate: 2 }),
    ];
  }
  if (bName === 'Folicur 250 EW / Score 250 EC') {
    return [
      makeOpt({ idSuffix: 'folicur', brandName: 'Folicur 250 EW', formType: 'liquid', unitLabel: 'ml', minRate: 1, maxRate: 1.5 }),
      makeOpt({ idSuffix: 'score', brandName: 'Score 250 EC', formType: 'liquid', unitLabel: 'ml', minRate: 0.5, maxRate: 1 }),
    ];
  }
  if (bName === 'Amistar Top 325 SC / Cabrio Top 60 WG') {
    return [
      makeOpt({ idSuffix: 'amistar', brandName: 'Amistar Top 325 SC', formType: 'liquid', unitLabel: 'ml', minRate: 0.5, maxRate: 1 }),
      makeOpt({ idSuffix: 'cabrio', brandName: 'Cabrio Top 60 WG', formType: 'powder_light', unitLabel: 'g', minRate: 1.5, maxRate: 2 }),
    ];
  }
  if (bName === 'Bavistin 50 WP / Derosal 500 SC' || bName === 'Derosal 500 SC / Bavistin 50 WP') {
    return [
      makeOpt({ idSuffix: 'bavistin', brandName: 'Bavistin 50 WP', formType: 'powder_light', unitLabel: 'g', minRate: 1, maxRate: 2 }),
      makeOpt({ idSuffix: 'derosal', brandName: 'Derosal 500 SC', formType: 'liquid', unitLabel: 'ml', minRate: 1, maxRate: 2 }),
    ];
  }
  if (bName === 'Ripcord 50 EC / Cyperin 250 EC' || bName === 'Cyperin 250 EC / Ripcord 50 EC') {
    return [
      makeOpt({ idSuffix: 'ripcord', brandName: 'Ripcord 50 EC', formType: 'liquid', unitLabel: 'ml', minRate: 1, maxRate: 2 }),
      makeOpt({ idSuffix: 'cyperin', brandName: 'Cyperin 250 EC', formType: 'liquid', unitLabel: 'ml', minRate: 0.5, maxRate: 1 }),
    ];
  }
  if (bName === 'Decis 25 EC / Cyperin 250 EC' && optId === 'tirathaba') {
    return [
      makeOpt({ idSuffix: 'decis', brandName: 'Decis 25 EC', formType: 'liquid', unitLabel: 'ml', minRate: 1, maxRate: 2 }),
      makeOpt({ idSuffix: 'cyperin', brandName: 'Cyperin 250 EC', formType: 'liquid', unitLabel: 'ml', minRate: 0.5, maxRate: 1 }),
    ];
  }
  if (bName === 'DiPel SC / Turing 80 WP') {
    return [
      makeOpt({ idSuffix: 'dipel', brandName: 'DiPel SC', formType: 'liquid', unitLabel: 'ml', minRate: 1, maxRate: 2 }),
      makeOpt({ idSuffix: 'turing', brandName: 'Turing 80 WP', formType: 'powder_light', unitLabel: 'g', minRate: 1, maxRate: 2 }),
    ];
  }
  if (bName === 'Prevathon 50 SC / Steward 150 EC') {
    return [
      makeOpt({ idSuffix: 'prevathon', brandName: 'Prevathon 50 SC', formType: 'liquid', unitLabel: 'ml', minRate: 0.5, maxRate: 1 }),
      makeOpt({ idSuffix: 'steward', brandName: 'Steward 150 EC', formType: 'liquid', unitLabel: 'ml', minRate: 1, maxRate: 2 }),
    ];
  }
  if (bName === 'Termiban 400 EC / Dursban 200 EC') {
    return [
      makeOpt({ idSuffix: 'termiban', brandName: 'Termiban 400 EC', formType: 'liquid', unitLabel: 'ml', minRate: 2, maxRate: 4 }),
      makeOpt({ idSuffix: 'dursban', brandName: 'Dursban 200 EC', formType: 'liquid', unitLabel: 'ml', minRate: 4, maxRate: 5 }),
    ];
  }

  // 7. Standard single-rate or shared-rate cards
  const parsed = parseFirstRatePair(item.dose);
  const formType = inferFormType(bName, item.dose);
  return [
    makeOpt({
      formType,
      unitLabel: parsed.isGram || formType !== 'liquid' ? 'g' : 'ml',
      minRate: parsed.min,
      maxRate: parsed.max,
      rateUnit: parsed.isPerPalm ? 'per_palm' : 'per_liter',
    }),
  ];
}

export function getPesticideCalcOptions(optId: OptConditionId): PesticideCalcOption[] {
  const card = HAMA_TREATMENT_DATA.find((t) => t.optId === optId) ?? HAMA_TREATMENT_DATA[0];
  const options: PesticideCalcOption[] = [];
  card.contactBrands.forEach((b, idx) => {
    options.push(...expandBrandVariants(card.optId, 'contact', b, idx));
  });
  card.systemicBrands.forEach((b, idx) => {
    options.push(...expandBrandVariants(card.optId, 'systemic', b, idx));
  });
  return options;
}

export function calculateTankMix(params: {
  option: PesticideCalcOption;
  basis: TankCalcBasis;
  tankCount: number;
  palmCount: number;
  litersPerPalm?: number;
  doseLevel: DoseLevelChoice;
}): TankMixCalculationResult {
  const { option, basis, doseLevel } = params;
  const safeTanks = Math.min(500, Math.max(0.25, Number(params.tankCount) || 1));
  const safePalms = Math.min(50000, Math.max(1, Math.round(Number(params.palmCount) || 1)));
  const safeLitersPerPalm = Math.min(
    20,
    Math.max(
      0.05,
      Number(params.litersPerPalm) || option.defaultLitersPerPalm || 1
    )
  );

  // Pick rate based on doseLevel
  const effectiveMin =
    basis === 'tanks' && option.allowTankFallbackRate
      ? option.allowTankFallbackRate.minPerLiter
      : option.minRate;
  const effectiveMax =
    basis === 'tanks' && option.allowTankFallbackRate
      ? option.allowTankFallbackRate.maxPerLiter
      : option.maxRate;

  const selectedRate =
    doseLevel === 'min'
      ? effectiveMin
      : doseLevel === 'max'
        ? effectiveMax
        : roundNice((effectiveMin + effectiveMax) / 2);

  // Non-water per-palm applications (granule, bait block, bait mix, trunk injection in palms mode)
  if (option.applicationMode === 'bait_block') {
    const totalBlocks = Math.ceil(safePalms * selectedRate);
    const summaryText = `${totalBlocks} blok umpan siap pakai untuk ${safePalms} pokok (${formatIdNumber(selectedRate)} blok/pokok)`;
    return {
      option,
      basis: 'palms',
      doseLevel,
      selectedRate,
      tankCountExact: 0,
      tankCountWhole: 0,
      palmCount: safePalms,
      litersPerPalm: 0,
      totalLiters: 0,
      totalAmount: totalBlocks,
      amountUnit: 'blok',
      spoonsText: `${totalBlocks} blok umpan siap pakai (pasang langsung dengan sarung tangan, tanpa tangki air)`,
      sdmCount: null,
      sdtCount: null,
      bottleCapSmallCount: null,
      bottleCapLargeCount: null,
      baitCarrierRiceGrams: null,
      baitOilMl: null,
      summaryText,
    };
  }

  if (option.applicationMode === 'bait_mix') {
    const totalBaitGrams = roundNice(safePalms * selectedRate); // 20-40 g bait per palm
    const activePowderGrams = roundNice(totalBaitGrams * 0.05); // 1 : 19 ratio -> 5% Racumin TP
    const carrierRiceGrams = roundNice(totalBaitGrams * 0.95);
    const oilMl = roundNice(totalBaitGrams * 0.01); // 4 ml per 400 g bait
    const sdmCount = roundNice(activePowderGrams / 10);
    const sdtCount = roundNice(activePowderGrams / 3.5);
    const spoonsText = `Serbuk TP: ${formatIdNumber(activePowderGrams)} g (±${formatHalfStep(sdmCount)} sdm peres / ${formatHalfStep(sdtCount)} sdt peres) + ${formatIdNumber(carrierRiceGrams)} g beras/jagung + ±${formatIdNumber(oilMl)} ml minyak goreng`;
    return {
      option,
      basis: 'palms',
      doseLevel,
      selectedRate,
      tankCountExact: 0,
      tankCountWhole: 0,
      palmCount: safePalms,
      litersPerPalm: 0,
      totalLiters: 0,
      totalAmount: activePowderGrams,
      amountUnit: 'g',
      spoonsText,
      sdmCount,
      sdtCount,
      bottleCapSmallCount: null,
      bottleCapLargeCount: null,
      baitCarrierRiceGrams: carrierRiceGrams,
      baitOilMl: oilMl,
      summaryText: `${formatIdNumber(activePowderGrams)} g serbuk + ${formatIdNumber(carrierRiceGrams)} g umpan (${safePalms} pokok)`,
    };
  }

  if (
    option.applicationMode === 'granule_palm' ||
    (option.applicationMode === 'trunk_injection' && basis === 'palms')
  ) {
    const totalGrams = roundNice(safePalms * selectedRate);
    const divSdm = option.applicationMode === 'granule_palm' ? 12 : 10;
    const divSdt = option.applicationMode === 'granule_palm' ? 4 : 3.5;
    const sdmCount = roundNice(totalGrams / divSdm);
    const sdtCount = roundNice(totalGrams / divSdt);
    const actionWord =
      option.applicationMode === 'granule_palm' ? 'tabur butiran' : 'injeksi batang';
    const spoonsText = `${formatIdNumber(totalGrams)} g (±${formatHalfStep(sdmCount)} sdm peres atau ${formatHalfStep(sdtCount)} sdt peres) untuk ${safePalms} pokok (${actionWord}, tanpa tangki air)`;
    return {
      option,
      basis: 'palms',
      doseLevel,
      selectedRate,
      tankCountExact: 0,
      tankCountWhole: 0,
      palmCount: safePalms,
      litersPerPalm: 0,
      totalLiters: 0,
      totalAmount: totalGrams,
      amountUnit: 'g',
      spoonsText,
      sdmCount,
      sdtCount,
      bottleCapSmallCount: null,
      bottleCapLargeCount: null,
      baitCarrierRiceGrams: null,
      baitOilMl: null,
      summaryText: `${formatIdNumber(totalGrams)} g (±${formatHalfStep(sdmCount)} sdm peres) untuk ${safePalms} pokok`,
    };
  }

  // Water-mixed applications (tank_spray, drench_per_palm, or trunk_injection mist blower fallback)
  const totalLiters =
    basis === 'tanks'
      ? roundNice(safeTanks * 16)
      : roundNice(safePalms * safeLitersPerPalm);
  const tankCountExact = roundNice(totalLiters / 16);
  const tankCountWhole = Math.max(1, Math.ceil(tankCountExact));
  const totalAmount = roundNice(totalLiters * selectedRate);

  if (option.formType === 'liquid') {
    const sdmCount = roundNice(totalAmount / 15);
    const sdtCount = roundNice(totalAmount / 5);
    const capSmall = roundNice(totalAmount / 10);
    const capLarge = roundNice(totalAmount / 17.5);
    const spoonsText = `${formatHalfStep(sdmCount)} sdm (${formatHalfStep(sdtCount)} sdt) · ±${formatHalfStep(capSmall)} tutup botol kecil (100–250 ml) / ±${formatHalfStep(capLarge)} tutup botol besar (500 ml–1 L)`;
    const basisDesc =
      basis === 'tanks'
        ? `${formatIdNumber(safeTanks)} tangki 16 L (${formatIdNumber(totalLiters)} L)`
        : `${safePalms} pokok (${formatIdNumber(totalLiters)} L ≈ ${formatIdNumber(tankCountExact)} tangki 16 L)`;
    return {
      option,
      basis,
      doseLevel,
      selectedRate,
      tankCountExact,
      tankCountWhole,
      palmCount: safePalms,
      litersPerPalm: safeLitersPerPalm,
      totalLiters,
      totalAmount,
      amountUnit: 'ml',
      spoonsText,
      sdmCount,
      sdtCount,
      bottleCapSmallCount: capSmall,
      bottleCapLargeCount: capLarge,
      baitCarrierRiceGrams: null,
      baitOilMl: null,
      summaryText: `${formatIdNumber(totalAmount)} ml (±${formatHalfStep(sdmCount)} sdm) · ${basisDesc}`,
    };
  }

  // Powder (WP / WG / SG / SP)
  const sdmDivisor = option.formType === 'powder_copper' ? 13 : 10;
  const sdtDivisor = option.formType === 'powder_copper' ? 4.5 : 3.5;
  const sdmCount = roundNice(totalAmount / sdmDivisor);
  const sdtCount = roundNice(totalAmount / sdtDivisor);
  const spoonsText = `${formatHalfStep(sdmCount)} sdm peres (${formatHalfStep(sdtCount)} sdt peres) · kemasan kantong/saset (tanpa tutup botol)`;
  const basisDesc =
    basis === 'tanks'
      ? `${formatIdNumber(safeTanks)} tangki 16 L (${formatIdNumber(totalLiters)} L)`
      : `${safePalms} pokok (${formatIdNumber(totalLiters)} L ≈ ${formatIdNumber(tankCountExact)} tangki 16 L)`;

  return {
    option,
    basis,
    doseLevel,
    selectedRate,
    tankCountExact,
    tankCountWhole,
    palmCount: safePalms,
    litersPerPalm: safeLitersPerPalm,
    totalLiters,
    totalAmount,
    amountUnit: 'g',
    spoonsText,
    sdmCount,
    sdtCount,
    bottleCapSmallCount: null,
    bottleCapLargeCount: null,
    baitCarrierRiceGrams: null,
    baitOilMl: null,
    summaryText: `${formatIdNumber(totalAmount)} g (±${formatHalfStep(sdmCount)} sdm peres) · ${basisDesc}`,
  };
}

export function checkChemicalRotationConflict(params: {
  diagnostics: DiagnosticReport[];
  blockId: string;
  optId: OptConditionId;
  selectedOption: PesticideCalcOption | null;
}): RotationConflictResult {
  const { diagnostics, blockId, optId, selectedOption } = params;
  const allOptionsForOpt = getPesticideCalcOptions(optId);

  if (!selectedOption || selectedOption.canonicalMoaCodes.length === 0) {
    return {
      hasConflict: false,
      overlappingCodes: [],
      previousReport: null,
      alternativeOptions: [],
    };
  }

  // Sort block chemical Hama reports newest first (preserve array recency for same-date tie-break)
  const blockChemReports = diagnostics
    .map((report, index) => ({ report, index }))
    .filter(
      ({ report }) =>
        report.block_id === blockId &&
        report.source_module === 'hama' &&
        Boolean(report.applied_moa_code && report.applied_chemical_brand)
    )
    .sort((a, b) => {
      const dateCmp = b.report.date.localeCompare(a.report.date);
      if (dateCmp !== 0) return dateCmp;
      return a.index - b.index;
    })
    .map((entry) => entry.report);

  // Primary check: most recent chemical application for this same OPT
  const sameOptLatest = blockChemReports.find((r) => r.condition_code === optId);
  // Secondary fallback check: most recent chemical application anywhere on this block if same MoA
  const targetReport =
    sameOptLatest ??
    blockChemReports.find((r) => {
      const prevCodes = extractCanonicalMoaCodes(r.applied_moa_code);
      return selectedOption.canonicalMoaCodes.some((c) => prevCodes.includes(c));
    });

  if (!targetReport) {
    return {
      hasConflict: false,
      overlappingCodes: [],
      previousReport: null,
      alternativeOptions: [],
    };
  }

  const prevCodes = extractCanonicalMoaCodes(targetReport.applied_moa_code);
  const overlappingCodes = selectedOption.canonicalMoaCodes.filter((code) =>
    prevCodes.includes(code)
  );

  const alternativeOptions = allOptionsForOpt
    .filter((opt) => {
      if (opt.id === selectedOption.id) return false;
      if (opt.canonicalMoaCodes.length === 0) return true;
      return !opt.canonicalMoaCodes.some((c) => prevCodes.includes(c));
    })
    .slice(0, 4);

  return {
    hasConflict: overlappingCodes.length > 0,
    overlappingCodes,
    previousReport: {
      id: targetReport.id,
      date: targetReport.date,
      brand: targetReport.applied_chemical_brand || '-',
      moaCode: targetReport.applied_moa_code || '-',
      canonicalCodes: prevCodes,
      recheckDate: targetReport.recheck_date,
      conditionTitle: targetReport.condition_title || optId,
      sameOpt: targetReport.condition_code === optId,
    },
    alternativeOptions,
  };
}
