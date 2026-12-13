import type { CashbookEntry, FertilizationLog, HarvestLog, OutboxItem } from '../types/agronomy';

function getOutboxFlushPriority(item: OutboxItem): number {
  if (item.action === 'create') {
    if (item.entity_type === 'block') return 0;
    if (item.entity_type === 'harvest' || item.entity_type === 'fertilization' || item.entity_type === 'diagnostic') {
      return 1;
    }
    return 2; // cashbook create
  }
  if (item.action === 'update') {
    if (item.entity_type === 'block') return 3;
    return 4;
  }
  // delete actions last: child records before parent block
  if (item.entity_type === 'block') return 6;
  return 5;
}

export function sortOutboxItemsForFlush(items: OutboxItem[]): OutboxItem[] {
  return [...items].sort((a, b) => {
    const pDiff = getOutboxFlushPriority(a) - getOutboxFlushPriority(b);
    if (pDiff !== 0) return pDiff;
    return a.created_at.localeCompare(b.created_at);
  });
}

function diffDaysBetweenIso(prevIso: string, nextIso: string): number {
  const prevMs = Date.parse(`${prevIso}T00:00:00Z`);
  const nextMs = Date.parse(`${nextIso}T00:00:00Z`);
  if (!Number.isFinite(prevMs) || !Number.isFinite(nextMs)) return 0;
  return Math.max(0, Math.round((nextMs - prevMs) / 86400000));
}

export function recomputeBlockHarvestRotations(
  harvests: HarvestLog[],
  blockId: string
): { harvests: HarvestLog[]; changedHarvests: HarvestLog[] } {
  const blockList = harvests
    .filter((h) => h.block_id === blockId)
    .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));

  const updatedRotationById = new Map<string, number | null>();
  blockList.forEach((h, idx) => {
    const nextRotation =
      idx === 0 ? null : diffDaysBetweenIso(blockList[idx - 1].date, h.date);
    updatedRotationById.set(h.id, nextRotation);
  });

  const changedHarvests: HarvestLog[] = [];
  const nextHarvests = harvests.map((h) => {
    if (h.block_id !== blockId) return h;
    const nextRot = updatedRotationById.get(h.id) ?? null;
    if (h.rotation_days === nextRot) return h;
    const updated: HarvestLog = { ...h, rotation_days: nextRot };
    changedHarvests.push(updated);
    return updated;
  });

  return { harvests: nextHarvests, changedHarvests };
}

export type CashbookEditPayload = Pick<
  CashbookEntry,
  'date' | 'type' | 'category' | 'description' | 'amount_idr'
>;

export interface SyncCashbookEditResult {
  updatedEntry: CashbookEntry;
  siblingUpdatedCashEntry: CashbookEntry | null;
  cashbook: CashbookEntry[];
  harvests: HarvestLog[];
  fertilizations: FertilizationLog[];
  changedHarvests: HarvestLog[];
  deletedHarvestId: string | null;
  updatedFertilization: FertilizationLog | null;
  deletedFertilizationId: string | null;
}

export function syncCashbookEdit(params: {
  entryId: string;
  updates: CashbookEditPayload;
  harvests: HarvestLog[];
  fertilizations: FertilizationLog[];
  cashbook: CashbookEntry[];
}): SyncCashbookEditResult | null {
  const { entryId, updates, harvests, fertilizations, cashbook } = params;
  const existing = cashbook.find((c) => c.id === entryId);
  if (!existing) return null;

  const cleanDesc = updates.description.trim().slice(0, 240) || existing.description;
  const safeAmount = Math.max(0, Math.round(Number(updates.amount_idr) || 0));
  const safeDate = updates.date || existing.date;

  const updatedEntry: CashbookEntry = {
    ...existing,
    date: safeDate,
    type: updates.type,
    category: updates.category,
    description: cleanDesc,
    amount_idr: safeAmount,
  };

  let nextCashbook = cashbook.map((c) => (c.id === entryId ? updatedEntry : c));
  let nextHarvests = harvests;
  let nextFertilizations = fertilizations;
  let changedHarvests: HarvestLog[] = [];
  let deletedHarvestId: string | null = null;
  let updatedFertilization: FertilizationLog | null = null;
  let deletedFertilizationId: string | null = null;
  let siblingUpdatedCashEntry: CashbookEntry | null = null;

  const linkedId = existing.linked_ref_id;
  if (linkedId) {
    const linkedHarvest = harvests.find((h) => h.id === linkedId);
    if (linkedHarvest) {
      if (updates.type === 'income') {
        const rawNetWeight =
          linkedHarvest.total_weight_kg - (linkedHarvest.sorting_deduction_kg ?? 0);
        const nextPrice =
          rawNetWeight > 0
            ? Math.min(1_000_000, Math.max(1, Math.round(safeAmount / rawNetWeight)))
            : linkedHarvest.price_per_kg_idr;
        const patchedHarvest: HarvestLog = {
          ...linkedHarvest,
          date: safeDate,
          gross_revenue_idr: safeAmount,
          price_per_kg_idr: nextPrice,
        };
        const afterPatch = harvests.map((h) => (h.id === linkedId ? patchedHarvest : h));
        const rotRes = recomputeBlockHarvestRotations(afterPatch, linkedHarvest.block_id);
        nextHarvests = rotRes.harvests;

        const finalPatched = nextHarvests.find((h) => h.id === linkedId);
        const changedIds = new Set(rotRes.changedHarvests.map((h) => h.id));
        changedHarvests = [...rotRes.changedHarvests];
        if (
          finalPatched &&
          !changedIds.has(linkedId) &&
          (finalPatched.date !== linkedHarvest.date ||
            finalPatched.gross_revenue_idr !== linkedHarvest.gross_revenue_idr ||
            finalPatched.price_per_kg_idr !== linkedHarvest.price_per_kg_idr)
        ) {
          changedHarvests.push(finalPatched);
        }
      } else {
        // Converted away from income: remove linked harvest & unlink cash entry
        updatedEntry.linked_ref_id = undefined;
        nextCashbook = nextCashbook.map((c) => (c.id === entryId ? updatedEntry : c));
        deletedHarvestId = linkedHarvest.id;
        const remaining = harvests.filter((h) => h.id !== linkedId);
        const rotRes = recomputeBlockHarvestRotations(remaining, linkedHarvest.block_id);
        nextHarvests = rotRes.harvests;
        changedHarvests = rotRes.changedHarvests;
      }
    }

    const linkedFert = fertilizations.find((f) => f.id === linkedId);
    if (linkedFert) {
      const isLaborEntry = existing.id.startsWith('csh-fl-')
        ? true
        : existing.id.startsWith('csh-f-')
        ? false
        : existing.category === 'fertilizer_labor';

      if (updates.type === 'expense') {
        const patchedFert: FertilizationLog = {
          ...linkedFert,
          date: safeDate,
          fertilizer_cost_idr: isLaborEntry ? linkedFert.fertilizer_cost_idr : safeAmount,
          labor_cost_idr: isLaborEntry ? safeAmount : linkedFert.labor_cost_idr,
        };
        updatedFertilization = patchedFert;
        nextFertilizations = fertilizations.map((f) => (f.id === linkedId ? patchedFert : f));

        // Keep sibling fertilization cashbook entry date aligned
        const sibling = nextCashbook.find(
          (c) => c.linked_ref_id === linkedId && c.id !== entryId && c.date !== safeDate
        );
        if (sibling) {
          siblingUpdatedCashEntry = { ...sibling, date: safeDate };
          nextCashbook = nextCashbook.map((c) =>
            c.id === sibling.id ? siblingUpdatedCashEntry! : c
          );
        }
      } else {
        // Converted away from expense: unlink and zero/remove linked fertilization log
        updatedEntry.linked_ref_id = undefined;
        nextCashbook = nextCashbook.map((c) => (c.id === entryId ? updatedEntry : c));
        const remainingLinkedCash = nextCashbook.filter((c) => c.linked_ref_id === linkedId);
        if (remainingLinkedCash.length === 0) {
          deletedFertilizationId = linkedFert.id;
          nextFertilizations = fertilizations.filter((f) => f.id !== linkedId);
        } else {
          const patchedFert: FertilizationLog = {
            ...linkedFert,
            fertilizer_cost_idr: isLaborEntry ? linkedFert.fertilizer_cost_idr : 0,
            labor_cost_idr: isLaborEntry ? 0 : linkedFert.labor_cost_idr,
          };
          updatedFertilization = patchedFert;
          nextFertilizations = fertilizations.map((f) => (f.id === linkedId ? patchedFert : f));
        }
      }
    }
  }

  return {
    updatedEntry,
    siblingUpdatedCashEntry,
    cashbook: nextCashbook,
    harvests: nextHarvests,
    fertilizations: nextFertilizations,
    changedHarvests,
    deletedHarvestId,
    updatedFertilization,
    deletedFertilizationId,
  };
}

export interface SyncCashbookDeleteResult {
  deletedEntry: CashbookEntry;
  cashbook: CashbookEntry[];
  harvests: HarvestLog[];
  fertilizations: FertilizationLog[];
  deletedHarvestId: string | null;
  changedHarvests: HarvestLog[];
  deletedFertilizationId: string | null;
  updatedFertilization: FertilizationLog | null;
}

export function syncCashbookDelete(params: {
  entryId: string;
  harvests: HarvestLog[];
  fertilizations: FertilizationLog[];
  cashbook: CashbookEntry[];
}): SyncCashbookDeleteResult | null {
  const { entryId, harvests, fertilizations, cashbook } = params;
  const existing = cashbook.find((c) => c.id === entryId);
  if (!existing) return null;

  const nextCashbook = cashbook.filter((c) => c.id !== entryId);
  let nextHarvests = harvests;
  let nextFertilizations = fertilizations;
  let deletedHarvestId: string | null = null;
  let changedHarvests: HarvestLog[] = [];
  let deletedFertilizationId: string | null = null;
  let updatedFertilization: FertilizationLog | null = null;

  const linkedId = existing.linked_ref_id;
  if (linkedId) {
    const linkedHarvest = harvests.find((h) => h.id === linkedId);
    if (linkedHarvest) {
      deletedHarvestId = linkedHarvest.id;
      const remaining = harvests.filter((h) => h.id !== linkedId);
      const rotRes = recomputeBlockHarvestRotations(remaining, linkedHarvest.block_id);
      nextHarvests = rotRes.harvests;
      changedHarvests = rotRes.changedHarvests;
    }

    const linkedFert = fertilizations.find((f) => f.id === linkedId);
    if (linkedFert) {
      const remainingLinkedCash = nextCashbook.filter((c) => c.linked_ref_id === linkedId);
      if (remainingLinkedCash.length === 0) {
        deletedFertilizationId = linkedFert.id;
        nextFertilizations = fertilizations.filter((f) => f.id !== linkedId);
      } else {
        const isLaborEntry = existing.id.startsWith('csh-fl-')
          ? true
          : existing.id.startsWith('csh-f-')
          ? false
          : existing.category === 'fertilizer_labor';
        const patchedFert: FertilizationLog = {
          ...linkedFert,
          fertilizer_cost_idr: isLaborEntry ? linkedFert.fertilizer_cost_idr : 0,
          labor_cost_idr: isLaborEntry ? 0 : linkedFert.labor_cost_idr,
        };
        updatedFertilization = patchedFert;
        nextFertilizations = fertilizations.map((f) => (f.id === linkedId ? patchedFert : f));
      }
    }
  }

  return {
    deletedEntry: existing,
    cashbook: nextCashbook,
    harvests: nextHarvests,
    fertilizations: nextFertilizations,
    deletedHarvestId,
    changedHarvests,
    deletedFertilizationId,
    updatedFertilization,
  };
}

export type HarvestEditPayload = Pick<
  HarvestLog,
  | 'date'
  | 'bunches_count'
  | 'total_weight_kg'
  | 'sorting_deduction_kg'
  | 'loose_fruit_kg'
  | 'price_per_kg_idr'
  | 'notes'
>;

export interface SyncHarvestEditResult {
  updatedHarvest: HarvestLog;
  harvests: HarvestLog[];
  changedHarvests: HarvestLog[];
  cashbook: CashbookEntry[];
  updatedCashEntry: CashbookEntry | null;
}

export function syncHarvestEdit(params: {
  harvestId: string;
  updates: HarvestEditPayload;
  harvests: HarvestLog[];
  cashbook: CashbookEntry[];
}): SyncHarvestEditResult | null {
  const { harvestId, updates, harvests, cashbook } = params;
  const existing = harvests.find((h) => h.id === harvestId);
  if (!existing) return null;

  const safeDate = updates.date || existing.date;
  const safeBunches = Math.min(1_000_000, Math.max(1, Math.round(Number(updates.bunches_count) || 1)));
  const safeWeight = Math.min(10_000_000, Math.max(0.5, Math.round((Number(updates.total_weight_kg) || 0.5) * 100) / 100));
  const rawDeduction = Number(updates.sorting_deduction_kg ?? 0);
  const safeDeduction =
    Number.isFinite(rawDeduction) && rawDeduction > 0
      ? Math.min(safeWeight, Math.round(rawDeduction * 100) / 100)
      : 0;
  const rawLoose = updates.loose_fruit_kg;
  const safeLooseFruit =
    typeof rawLoose === 'number' && Number.isFinite(rawLoose) && rawLoose >= 0
      ? Math.min(10_000_000, Math.round(rawLoose * 100) / 100)
      : undefined;
  const safePrice = Math.min(1_000_000, Math.max(1, Math.round(Number(updates.price_per_kg_idr) || 1)));
  const netWeight = Math.max(0, Math.round((safeWeight - safeDeduction) * 100) / 100);
  const bjr = Math.round((safeWeight / safeBunches) * 100) / 100;
  const grossRevenueIdr = Math.round(netWeight * safePrice);
  const cleanNotes = updates.notes?.trim() ? updates.notes.trim().slice(0, 500) : undefined;

  const patchedHarvest: HarvestLog = {
    ...existing,
    date: safeDate,
    bunches_count: safeBunches,
    total_weight_kg: safeWeight,
    sorting_deduction_kg: safeDeduction > 0 ? safeDeduction : undefined,
    loose_fruit_kg: safeLooseFruit,
    price_per_kg_idr: safePrice,
    bjr,
    gross_revenue_idr: grossRevenueIdr,
    notes: cleanNotes,
  };

  const afterPatch = harvests.map((h) => (h.id === harvestId ? patchedHarvest : h));
  const rotRes = recomputeBlockHarvestRotations(afterPatch, existing.block_id);
  const nextHarvests = rotRes.harvests;
  const finalUpdated = nextHarvests.find((h) => h.id === harvestId) ?? patchedHarvest;

  const changedIds = new Set(rotRes.changedHarvests.map((h) => h.id));
  const changedHarvests: HarvestLog[] = [...rotRes.changedHarvests];
  if (!changedIds.has(harvestId)) {
    changedHarvests.push(finalUpdated);
  }

  let updatedCashEntry: CashbookEntry | null = null;
  const linkedCash = cashbook.find((c) => c.linked_ref_id === harvestId && c.type === 'income');
  let nextCashbook = cashbook;
  if (linkedCash) {
    const descSuffix = safeDeduction > 0 ? ` (netto ${netWeight} kg, pot. ${safeDeduction} kg)` : '';
    updatedCashEntry = {
      ...linkedCash,
      date: safeDate,
      amount_idr: grossRevenueIdr,
      description: `Panen TBS (${safeWeight} kg, ${safeBunches} jjg)${descSuffix}`.slice(0, 240),
    };
    nextCashbook = cashbook.map((c) => (c.id === linkedCash.id ? updatedCashEntry! : c));
  }

  return {
    updatedHarvest: finalUpdated,
    harvests: nextHarvests,
    changedHarvests,
    cashbook: nextCashbook,
    updatedCashEntry,
  };
}

export interface SyncHarvestDeleteResult {
  deletedHarvest: HarvestLog;
  harvests: HarvestLog[];
  changedHarvests: HarvestLog[];
  cashbook: CashbookEntry[];
  deletedCashIds: string[];
}

export function syncHarvestDelete(params: {
  harvestId: string;
  harvests: HarvestLog[];
  cashbook: CashbookEntry[];
}): SyncHarvestDeleteResult | null {
  const { harvestId, harvests, cashbook } = params;
  const existing = harvests.find((h) => h.id === harvestId);
  if (!existing) return null;

  const remaining = harvests.filter((h) => h.id !== harvestId);
  const rotRes = recomputeBlockHarvestRotations(remaining, existing.block_id);
  const deletedCashIds = cashbook
    .filter((c) => c.linked_ref_id === harvestId)
    .map((c) => c.id);
  const nextCashbook = cashbook.filter((c) => c.linked_ref_id !== harvestId);

  return {
    deletedHarvest: existing,
    harvests: rotRes.harvests,
    changedHarvests: rotRes.changedHarvests,
    cashbook: nextCashbook,
    deletedCashIds,
  };
}

export type FertilizationEditPayload = Pick<
  FertilizationLog,
  | 'date'
  | 'fertilizer_type'
  | 'total_kg'
  | 'sacks_used'
  | 'fertilizer_cost_idr'
  | 'labor_cost_idr'
  | 'split_phase'
  | 'risk_override_confirmed'
  | 'risk_override_reason'
  | 'custom_nutrients'
  | 'notes'
>;

export interface SyncFertilizationEditResult {
  updatedFert: FertilizationLog;
  fertilizations: FertilizationLog[];
  cashbook: CashbookEntry[];
  updatedCashEntries: CashbookEntry[];
  createdCashEntries: CashbookEntry[];
  deletedCashIds: string[];
}

export function syncFertilizationEdit(params: {
  fertId: string;
  updates: FertilizationEditPayload;
  fertilizations: FertilizationLog[];
  cashbook: CashbookEntry[];
  fertilizerLabel?: string;
}): SyncFertilizationEditResult | null {
  const { fertId, updates, fertilizations, cashbook, fertilizerLabel } = params;
  const existing = fertilizations.find((f) => f.id === fertId);
  if (!existing) return null;

  const safeDate = updates.date || existing.date;
  const safeTotalKg = Math.min(1_000_000, Math.max(0.1, Math.round((Number(updates.total_kg) || 0.1) * 100) / 100));
  const safeSacks = Math.min(100_000, Math.max(0.01, Math.round((Number(updates.sacks_used) || 0.01) * 100) / 100));
  const safeFertCost = Math.max(0, Math.round(Number(updates.fertilizer_cost_idr) || 0));
  const safeLaborCost = Math.max(0, Math.round(Number(updates.labor_cost_idr) || 0));
  const safeSplitPhase = updates.split_phase.trim().slice(0, 100) || existing.split_phase;
  const cleanNotes = updates.notes?.trim() ? updates.notes.trim().slice(0, 500) : undefined;
  const cleanOverrideReason = updates.risk_override_confirmed && updates.risk_override_reason?.trim()
    ? updates.risk_override_reason.trim().slice(0, 240)
    : undefined;
  const typeLabel = fertilizerLabel || updates.fertilizer_type;

  const updatedFert: FertilizationLog = {
    ...existing,
    date: safeDate,
    fertilizer_type: updates.fertilizer_type,
    total_kg: safeTotalKg,
    sacks_used: safeSacks,
    fertilizer_cost_idr: safeFertCost,
    labor_cost_idr: safeLaborCost,
    split_phase: safeSplitPhase,
    risk_override_confirmed: Boolean(updates.risk_override_confirmed),
    risk_override_reason: cleanOverrideReason,
    custom_nutrients: updates.fertilizer_type === 'PUPUK_LAIN' ? updates.custom_nutrients : undefined,
    notes: cleanNotes,
  };

  const nextFertilizations = fertilizations.map((f) => (f.id === fertId ? updatedFert : f));

  let nextCashbook = [...cashbook];
  const updatedCashEntries: CashbookEntry[] = [];
  const createdCashEntries: CashbookEntry[] = [];
  const deletedCashIds: string[] = [];

  const syncCostEntry = (
    amount: number,
    category: 'fertilizer' | 'fertilizer_labor',
    preferredId: string,
    description: string
  ) => {
    const idx = nextCashbook.findIndex(
      (c) =>
        c.linked_ref_id === fertId &&
        (c.id === preferredId || c.category === category)
    );
    if (amount > 0) {
      if (idx >= 0) {
        const updatedEntry: CashbookEntry = {
          ...nextCashbook[idx],
          date: safeDate,
          type: 'expense',
          category,
          description: description.slice(0, 240),
          amount_idr: amount,
        };
        nextCashbook[idx] = updatedEntry;
        updatedCashEntries.push(updatedEntry);
      } else {
        const createdEntry: CashbookEntry = {
          id: preferredId,
          block_id: existing.block_id,
          date: safeDate,
          type: 'expense',
          category,
          description: description.slice(0, 240),
          amount_idr: amount,
          linked_ref_id: fertId,
        };
        nextCashbook = [createdEntry, ...nextCashbook];
        createdCashEntries.push(createdEntry);
      }
    } else if (idx >= 0) {
      const removed = nextCashbook[idx];
      deletedCashIds.push(removed.id);
      nextCashbook.splice(idx, 1);
    }
  };

  syncCostEntry(
    safeFertCost,
    'fertilizer',
    `csh-f-${fertId}`,
    `Pembelian pupuk ${typeLabel} (${safeTotalKg} kg / ${safeSacks} sak)`
  );
  syncCostEntry(
    safeLaborCost,
    'fertilizer_labor',
    `csh-fl-${fertId}`,
    `Upah tabur pupuk ${typeLabel}`
  );

  return {
    updatedFert,
    fertilizations: nextFertilizations,
    cashbook: nextCashbook,
    updatedCashEntries,
    createdCashEntries,
    deletedCashIds,
  };
}

export interface SyncFertilizationDeleteResult {
  deletedFert: FertilizationLog;
  fertilizations: FertilizationLog[];
  cashbook: CashbookEntry[];
  deletedCashIds: string[];
}

export function syncFertilizationDelete(params: {
  fertId: string;
  fertilizations: FertilizationLog[];
  cashbook: CashbookEntry[];
}): SyncFertilizationDeleteResult | null {
  const { fertId, fertilizations, cashbook } = params;
  const existing = fertilizations.find((f) => f.id === fertId);
  if (!existing) return null;

  const nextFertilizations = fertilizations.filter((f) => f.id !== fertId);
  const deletedCashIds = cashbook
    .filter((c) => c.linked_ref_id === fertId)
    .map((c) => c.id);
  const nextCashbook = cashbook.filter((c) => c.linked_ref_id !== fertId);

  return {
    deletedFert: existing,
    fertilizations: nextFertilizations,
    cashbook: nextCashbook,
    deletedCashIds,
  };
}
