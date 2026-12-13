import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  startAfter,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
  type Query,
  type QueryConstraint,
  type QueryDocumentSnapshot,
  type QuerySnapshot,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from './firebaseApp';
import {
  handleFirestoreError,
  isOfflineOrNetworkFirestoreError,
  OperationType,
} from './firestoreErrors';

function throwFirestoreSyncError(
  err: unknown,
  operationType: OperationType,
  path: string | null
): never {
  if (isOfflineOrNetworkFirestoreError(err)) {
    throw err instanceof Error ? err : new Error(String(err));
  }
  handleFirestoreError(err, operationType, path);
}
import {
  buildFirestoreBlockPayload,
  buildFirestoreCashbookPayload,
  buildFirestoreDiagnosticPayload,
  buildFirestoreFertilizationPayload,
  buildFirestoreHarvestPayload,
  sanitizeDocId,
  sanitizeLabCorrection,
} from './blueprintValidation';
import type {
  BlockProfile,
  CashbookEntry,
  DiagnosticReport,
  FertilizationLog,
  HarvestLog,
  LabCorrection,
} from '../types/agronomy';

export interface CloudFarmSnapshot {
  blocks: BlockProfile[];
  harvests: HarvestLog[];
  fertilizations: FertilizationLog[];
  cashbook: CashbookEntry[];
  diagnostics: DiagnosticReport[];
}

export async function fetchUserCloudFarmData(
  uid: string,
  isAdmin: boolean
): Promise<CloudFarmSnapshot> {
  return fetchCompleteCloudFarmData(uid, isAdmin);
}

async function fetchAllPaginatedDocs(
  collectionPath: string,
  pageSize: number,
  constraints: QueryConstraint[] = []
): Promise<QueryDocumentSnapshot<DocumentData>[]> {
  const docs: QueryDocumentSnapshot<DocumentData>[] = [];
  let lastDoc: QueryDocumentSnapshot<DocumentData> | null = null;
  for (let page = 0; page < 50; page++) {
    const q: Query<DocumentData> = lastDoc
      ? query(collection(db, collectionPath), ...constraints, startAfter(lastDoc), limit(pageSize))
      : query(collection(db, collectionPath), ...constraints, limit(pageSize));
    const snap: QuerySnapshot<DocumentData> = await getDocs(q);
    docs.push(...snap.docs);
    if (snap.docs.length < pageSize) break;
    lastDoc = snap.docs[snap.docs.length - 1];
  }
  return docs;
}

export async function fetchCompleteCloudFarmData(
  uid: string,
  isAdmin: boolean
): Promise<CloudFarmSnapshot> {
  const blocksPath = 'blocks';
  let blockDocs: QueryDocumentSnapshot<DocumentData>[] = [];

  try {
    if (isAdmin) {
      try {
        blockDocs = await fetchAllPaginatedDocs(blocksPath, 200);
      } catch (adminErr) {
        const errMsg = adminErr instanceof Error ? adminErr.message : String(adminErr);
        if (
          errMsg.includes('Missing or insufficient permissions') ||
          errMsg.includes('permission-denied')
        ) {
          blockDocs = await fetchAllPaginatedDocs(blocksPath, 50, [where('ownerUid', '==', uid)]);
        } else {
          throw adminErr;
        }
      }
    } else {
      blockDocs = await fetchAllPaginatedDocs(blocksPath, 50, [where('ownerUid', '==', uid)]);
    }
  } catch (err) {
    throwFirestoreSyncError(err, OperationType.LIST, blocksPath);
  }

  const blocks: BlockProfile[] = blockDocs.map((d) => {
    const data = d.data();
    return {
      id: String(data.id ?? d.id),
      farmer_name: String(data.farmer_name ?? ''),
      village_name: String(data.village_name ?? ''),
      farmer_group_code: String(data.farmer_group_code ?? ''),
      treatment_cohort: data.treatment_cohort,
      block_name: String(data.block_name ?? ''),
      area_ha: Number(data.area_ha ?? 1),
      planting_year: Number(data.planting_year ?? 2018),
      total_palms: Number(data.total_palms ?? 136),
      soil_type: data.soil_type,
      topography: data.topography,
      seed_status: data.seed_status,
      center_lat: typeof data.center_lat === 'number' ? data.center_lat : null,
      center_lng: typeof data.center_lng === 'number' ? data.center_lng : null,
      lab_correction: data.lab_correction ?? undefined,
      ownerUid: typeof data.ownerUid === 'string' ? data.ownerUid : undefined,
      created_at: String(data.created_at ?? ''),
    } as BlockProfile;
  });

  const harvests: HarvestLog[] = [];
  const fertilizations: FertilizationLog[] = [];
  const cashbook: CashbookEntry[] = [];
  const diagnostics: DiagnosticReport[] = [];

  const chunkSize = 8;
  for (let i = 0; i < blocks.length; i += chunkSize) {
    const chunk = blocks.slice(i, i + chunkSize);
    await Promise.all(
      chunk.map(async (blk) => {
        const bid = sanitizeDocId(blk.id);
        const [hDocs, fDocs, cDocs, dDocs] = await Promise.all([
          fetchAllPaginatedDocs(`blocks/${bid}/harvests`, 200, [orderBy('date', 'desc')]).catch(
            (err) => throwFirestoreSyncError(err, OperationType.LIST, `blocks/${bid}/harvests`)
          ),
          fetchAllPaginatedDocs(`blocks/${bid}/fertilizations`, 200, [orderBy('date', 'desc')]).catch(
            (err) => throwFirestoreSyncError(err, OperationType.LIST, `blocks/${bid}/fertilizations`)
          ),
          fetchAllPaginatedDocs(`blocks/${bid}/cashbook`, 200, [orderBy('date', 'desc')]).catch(
            (err) => throwFirestoreSyncError(err, OperationType.LIST, `blocks/${bid}/cashbook`)
          ),
          fetchAllPaginatedDocs(`blocks/${bid}/diagnostics`, 200, [orderBy('date', 'desc')]).catch(
            (err) => throwFirestoreSyncError(err, OperationType.LIST, `blocks/${bid}/diagnostics`)
          ),
        ]);

        for (const d of hDocs) {
          const data = d.data();
          harvests.push({
            id: String(data.id ?? d.id),
            block_id: String(data.block_id ?? bid),
            date: String(data.date ?? ''),
            bunches_count: Number(data.bunches_count ?? 0),
            total_weight_kg: Number(data.total_weight_kg ?? 0),
            sorting_deduction_kg:
              typeof data.sorting_deduction_kg === 'number' ? data.sorting_deduction_kg : undefined,
            loose_fruit_kg:
              typeof data.loose_fruit_kg === 'number' ? data.loose_fruit_kg : undefined,
            price_per_kg_idr: Number(data.price_per_kg_idr ?? 0),
            bjr: Number(data.bjr ?? 0),
            rotation_days: typeof data.rotation_days === 'number' ? data.rotation_days : null,
            gross_revenue_idr: Number(data.gross_revenue_idr ?? 0),
            notes: typeof data.notes === 'string' ? data.notes : undefined,
          });
        }

        for (const d of fDocs) {
          fertilizations.push(mapFertilizationDoc(bid, d.id, d.data()));
        }

        for (const d of cDocs) {
          const data = d.data();
          cashbook.push({
            id: String(data.id ?? d.id),
            block_id: String(data.block_id ?? bid),
            date: String(data.date ?? ''),
            type: data.type,
            category: data.category,
            description: String(data.description ?? ''),
            amount_idr: Number(data.amount_idr ?? 0),
            linked_ref_id: typeof data.linked_ref_id === 'string' ? data.linked_ref_id : undefined,
          });
        }

        for (const d of dDocs) {
          const data = d.data();
          diagnostics.push({
            id: String(data.id ?? d.id),
            block_id: String(data.block_id ?? bid),
            date: String(data.date ?? ''),
            zone: data.zone,
            symptom: data.symptom,
            spread_pattern: data.spread_pattern,
            has_gps_photo: Boolean(data.has_gps_photo),
            photo_coords: typeof data.photo_coords === 'string' ? data.photo_coords : undefined,
            photo_id: typeof data.photo_id === 'string' ? data.photo_id : undefined,
            has_fertilizer_history_12m: Boolean(data.has_fertilizer_history_12m),
            differential_checks_verified: Array.isArray(data.differential_checks_verified)
              ? data.differential_checks_verified.map(String)
              : [],
            evidence_score: Number(data.evidence_score ?? 0),
            gate_tier: data.gate_tier,
            recheck_date: String(data.recheck_date ?? ''),
            notes: typeof data.notes === 'string' ? data.notes : undefined,
            source_module: data.source_module ?? undefined,
            condition_code: typeof data.condition_code === 'string' ? data.condition_code : undefined,
            condition_title: typeof data.condition_title === 'string' ? data.condition_title : undefined,
            severity_level: data.severity_level ?? undefined,
            applied_chemical_brand:
              typeof data.applied_chemical_brand === 'string' ? data.applied_chemical_brand : undefined,
            applied_moa_code:
              typeof data.applied_moa_code === 'string' ? data.applied_moa_code : undefined,
            applied_tank_summary:
              typeof data.applied_tank_summary === 'string' ? data.applied_tank_summary : undefined,
            follow_up_days:
              typeof data.follow_up_days === 'number' ? data.follow_up_days : undefined,
            follow_up_status: data.follow_up_status ?? undefined,
            hotspot_row: typeof data.hotspot_row === 'number' ? data.hotspot_row : undefined,
            hotspot_palm: typeof data.hotspot_palm === 'number' ? data.hotspot_palm : undefined,
            hotspot_lat: typeof data.hotspot_lat === 'number' ? data.hotspot_lat : undefined,
            hotspot_lng: typeof data.hotspot_lng === 'number' ? data.hotspot_lng : undefined,
            hotspot_status: data.hotspot_status ?? undefined,
          });
        }
      })
    );
  }

  return { blocks, harvests, fertilizations, cashbook, diagnostics };
}

function mapBlockDoc(id: string, data: DocumentData): BlockProfile {
  return {
    id: String(data.id ?? id),
    farmer_name: String(data.farmer_name ?? ''),
    village_name: String(data.village_name ?? ''),
    farmer_group_code: String(data.farmer_group_code ?? ''),
    treatment_cohort: data.treatment_cohort,
    block_name: String(data.block_name ?? ''),
    area_ha: Number(data.area_ha ?? 1),
    planting_year: Number(data.planting_year ?? 2018),
    total_palms: Number(data.total_palms ?? 136),
    soil_type: data.soil_type,
    topography: data.topography,
    seed_status: data.seed_status,
    center_lat: typeof data.center_lat === 'number' ? data.center_lat : null,
    center_lng: typeof data.center_lng === 'number' ? data.center_lng : null,
    lab_correction: data.lab_correction ?? undefined,
    ownerUid: typeof data.ownerUid === 'string' ? data.ownerUid : undefined,
    created_at: String(data.created_at ?? ''),
  } as BlockProfile;
}

function mapHarvestDoc(bid: string, id: string, data: DocumentData): HarvestLog {
  return {
    id: String(data.id ?? id),
    block_id: String(data.block_id ?? bid),
    date: String(data.date ?? ''),
    bunches_count: Number(data.bunches_count ?? 0),
    total_weight_kg: Number(data.total_weight_kg ?? 0),
    sorting_deduction_kg:
      typeof data.sorting_deduction_kg === 'number' ? data.sorting_deduction_kg : undefined,
    loose_fruit_kg:
      typeof data.loose_fruit_kg === 'number' ? data.loose_fruit_kg : undefined,
    price_per_kg_idr: Number(data.price_per_kg_idr ?? 0),
    bjr: Number(data.bjr ?? 0),
    rotation_days: typeof data.rotation_days === 'number' ? data.rotation_days : null,
    gross_revenue_idr: Number(data.gross_revenue_idr ?? 0),
    notes: typeof data.notes === 'string' ? data.notes : undefined,
  };
}

function mapCustomNutrients(raw: unknown): FertilizationLog['custom_nutrients'] | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const r = raw as Record<string, unknown>;
  const out: NonNullable<FertilizationLog['custom_nutrients']> = {};
  if (typeof r.n_pct === 'number' && Number.isFinite(r.n_pct) && r.n_pct > 0) out.n_pct = r.n_pct;
  if (typeof r.p_pct === 'number' && Number.isFinite(r.p_pct) && r.p_pct > 0) out.p_pct = r.p_pct;
  if (typeof r.k_pct === 'number' && Number.isFinite(r.k_pct) && r.k_pct > 0) out.k_pct = r.k_pct;
  if (typeof r.mg_pct === 'number' && Number.isFinite(r.mg_pct) && r.mg_pct > 0) out.mg_pct = r.mg_pct;
  if (typeof r.b_pct === 'number' && Number.isFinite(r.b_pct) && r.b_pct > 0) out.b_pct = r.b_pct;
  return Object.keys(out).length > 0 ? out : undefined;
}

function mapFertilizationDoc(bid: string, id: string, data: DocumentData): FertilizationLog {
  return {
    id: String(data.id ?? id),
    block_id: String(data.block_id ?? bid),
    date: String(data.date ?? ''),
    fertilizer_type: data.fertilizer_type,
    total_kg: Number(data.total_kg ?? 0),
    sacks_used: Number(data.sacks_used ?? 0),
    fertilizer_cost_idr: Number(data.fertilizer_cost_idr ?? 0),
    labor_cost_idr: Number(data.labor_cost_idr ?? 0),
    split_phase: String(data.split_phase ?? ''),
    risk_override_confirmed: Boolean(data.risk_override_confirmed),
    risk_override_reason:
      typeof data.risk_override_reason === 'string' && data.risk_override_reason.trim()
        ? data.risk_override_reason
        : undefined,
    custom_nutrients: mapCustomNutrients(data.custom_nutrients),
    notes: typeof data.notes === 'string' ? data.notes : undefined,
  };
}

function mapCashbookDoc(bid: string, id: string, data: DocumentData): CashbookEntry {
  return {
    id: String(data.id ?? id),
    block_id: String(data.block_id ?? bid),
    date: String(data.date ?? ''),
    type: data.type,
    category: data.category,
    description: String(data.description ?? ''),
    amount_idr: Number(data.amount_idr ?? 0),
    linked_ref_id: typeof data.linked_ref_id === 'string' ? data.linked_ref_id : undefined,
  };
}

function mapDiagnosticDoc(bid: string, id: string, data: DocumentData): DiagnosticReport {
  return {
    id: String(data.id ?? id),
    block_id: String(data.block_id ?? bid),
    date: String(data.date ?? ''),
    zone: data.zone,
    symptom: data.symptom,
    spread_pattern: data.spread_pattern,
    has_gps_photo: Boolean(data.has_gps_photo),
    photo_coords: typeof data.photo_coords === 'string' ? data.photo_coords : undefined,
    photo_id: typeof data.photo_id === 'string' ? data.photo_id : undefined,
    has_fertilizer_history_12m: Boolean(data.has_fertilizer_history_12m),
    differential_checks_verified: Array.isArray(data.differential_checks_verified)
      ? data.differential_checks_verified.map(String)
      : [],
    evidence_score: Number(data.evidence_score ?? 0),
    gate_tier: data.gate_tier,
    recheck_date: String(data.recheck_date ?? ''),
    notes: typeof data.notes === 'string' ? data.notes : undefined,
    source_module: data.source_module ?? undefined,
    condition_code: typeof data.condition_code === 'string' ? data.condition_code : undefined,
    condition_title: typeof data.condition_title === 'string' ? data.condition_title : undefined,
    severity_level: data.severity_level ?? undefined,
    applied_chemical_brand:
      typeof data.applied_chemical_brand === 'string' ? data.applied_chemical_brand : undefined,
    applied_moa_code:
      typeof data.applied_moa_code === 'string' ? data.applied_moa_code : undefined,
    applied_tank_summary:
      typeof data.applied_tank_summary === 'string' ? data.applied_tank_summary : undefined,
    follow_up_days:
      typeof data.follow_up_days === 'number' ? data.follow_up_days : undefined,
    follow_up_status: data.follow_up_status ?? undefined,
    hotspot_row: typeof data.hotspot_row === 'number' ? data.hotspot_row : undefined,
    hotspot_palm: typeof data.hotspot_palm === 'number' ? data.hotspot_palm : undefined,
    hotspot_lat: typeof data.hotspot_lat === 'number' ? data.hotspot_lat : undefined,
    hotspot_lng: typeof data.hotspot_lng === 'number' ? data.hotspot_lng : undefined,
    hotspot_status: data.hotspot_status ?? undefined,
  };
}

export const BLOCKS_LISTENER_LIMIT_ADMIN = 200;
export const BLOCKS_LISTENER_LIMIT_FARMER = 100;
export const SUBCOLLECTION_LISTENER_LIMIT = 200;

export function subscribeUserBlocks(
  uid: string,
  isAdmin: boolean,
  onData: (blocks: BlockProfile[], meta: { isTruncated: boolean }) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const maxDocs = isAdmin ? BLOCKS_LISTENER_LIMIT_ADMIN : BLOCKS_LISTENER_LIMIT_FARMER;
  const q = isAdmin
    ? query(collection(db, 'blocks'), limit(maxDocs))
    : query(collection(db, 'blocks'), where('ownerUid', '==', uid), limit(maxDocs));
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) => mapBlockDoc(d.id, d.data())),
        { isTruncated: snap.docs.length >= maxDocs }
      );
    },
    (err) => {
      if (isOfflineOrNetworkFirestoreError(err)) return;
      onError?.(err instanceof Error ? err : new Error(String(err)));
    }
  );
}

export interface BlockSubcollectionsUpdate {
  harvests?: HarvestLog[];
  fertilizations?: FertilizationLog[];
  cashbook?: CashbookEntry[];
  diagnostics?: DiagnosticReport[];
  truncated?: {
    harvests?: boolean;
    fertilizations?: boolean;
    cashbook?: boolean;
    diagnostics?: boolean;
  };
}

export function subscribeBlockSubcollections(
  blockId: string,
  onUpdate: (update: BlockSubcollectionsUpdate) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const bid = sanitizeDocId(blockId);
  const handleErr = (err: unknown) => {
    if (isOfflineOrNetworkFirestoreError(err)) return;
    onError?.(err instanceof Error ? err : new Error(String(err)));
  };
  const unsubH = onSnapshot(
    query(collection(db, 'blocks', bid, 'harvests'), orderBy('date', 'desc'), limit(SUBCOLLECTION_LISTENER_LIMIT)),
    (snap) =>
      onUpdate({
        harvests: snap.docs.map((d) => mapHarvestDoc(bid, d.id, d.data())),
        truncated: { harvests: snap.docs.length >= SUBCOLLECTION_LISTENER_LIMIT },
      }),
    handleErr
  );
  const unsubF = onSnapshot(
    query(collection(db, 'blocks', bid, 'fertilizations'), orderBy('date', 'desc'), limit(SUBCOLLECTION_LISTENER_LIMIT)),
    (snap) =>
      onUpdate({
        fertilizations: snap.docs.map((d) => mapFertilizationDoc(bid, d.id, d.data())),
        truncated: { fertilizations: snap.docs.length >= SUBCOLLECTION_LISTENER_LIMIT },
      }),
    handleErr
  );
  const unsubC = onSnapshot(
    query(collection(db, 'blocks', bid, 'cashbook'), orderBy('date', 'desc'), limit(SUBCOLLECTION_LISTENER_LIMIT)),
    (snap) =>
      onUpdate({
        cashbook: snap.docs.map((d) => mapCashbookDoc(bid, d.id, d.data())),
        truncated: { cashbook: snap.docs.length >= SUBCOLLECTION_LISTENER_LIMIT },
      }),
    handleErr
  );
  const unsubD = onSnapshot(
    query(collection(db, 'blocks', bid, 'diagnostics'), orderBy('date', 'desc'), limit(SUBCOLLECTION_LISTENER_LIMIT)),
    (snap) =>
      onUpdate({
        diagnostics: snap.docs.map((d) => mapDiagnosticDoc(bid, d.id, d.data())),
        truncated: { diagnostics: snap.docs.length >= SUBCOLLECTION_LISTENER_LIMIT },
      }),
    handleErr
  );
  return () => {
    unsubH();
    unsubF();
    unsubC();
    unsubD();
  };
}

export async function saveBlockToFirestore(block: BlockProfile, ownerUid: string): Promise<void> {
  const bid = sanitizeDocId(block.id);
  const path = `blocks/${bid}`;
  const blockRef = doc(db, 'blocks', bid);
  const payload = buildFirestoreBlockPayload(block, ownerUid);
  try {
    const existingSnap = await getDoc(blockRef);
    if (!existingSnap.exists()) {
      await setDoc(blockRef, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(blockRef, {
        farmer_name: payload.farmer_name,
        village_name: payload.village_name,
        farmer_group_code: payload.farmer_group_code,
        treatment_cohort: payload.treatment_cohort,
        block_name: payload.block_name,
        area_ha: payload.area_ha,
        planting_year: payload.planting_year,
        total_palms: payload.total_palms,
        soil_type: payload.soil_type,
        topography: payload.topography,
        seed_status: payload.seed_status,
        center_lat: payload.center_lat,
        center_lng: payload.center_lng,
        lab_correction: payload.lab_correction,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    throwFirestoreSyncError(err, OperationType.WRITE, path);
  }
}

export async function updateBlockLabInFirestore(
  blockId: string,
  lab: LabCorrection
): Promise<void> {
  const bid = sanitizeDocId(blockId);
  const path = `blocks/${bid}`;
  try {
    await updateDoc(doc(db, 'blocks', bid), {
      lab_correction: sanitizeLabCorrection(lab),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    throwFirestoreSyncError(err, OperationType.UPDATE, path);
  }
}

export async function updateBlockProfileInFirestore(
  block: BlockProfile,
  ownerUid: string
): Promise<void> {
  const bid = sanitizeDocId(block.id);
  const path = `blocks/${bid}`;
  const payload = buildFirestoreBlockPayload(block, ownerUid);
  try {
    await updateDoc(doc(db, 'blocks', bid), {
      farmer_name: payload.farmer_name,
      village_name: payload.village_name,
      farmer_group_code: payload.farmer_group_code,
      treatment_cohort: payload.treatment_cohort,
      block_name: payload.block_name,
      area_ha: payload.area_ha,
      planting_year: payload.planting_year,
      total_palms: payload.total_palms,
      soil_type: payload.soil_type,
      topography: payload.topography,
      seed_status: payload.seed_status,
      center_lat: payload.center_lat,
      center_lng: payload.center_lng,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    throwFirestoreSyncError(err, OperationType.UPDATE, path);
  }
}

export interface RemoteBlockMeta {
  exists: boolean;
  ownerUid?: string;
}

export async function getRemoteBlockMeta(blockId: string): Promise<RemoteBlockMeta> {
  const bid = sanitizeDocId(blockId);
  const path = `blocks/${bid}`;
  try {
    const snap = await getDoc(doc(db, 'blocks', bid));
    if (!snap.exists()) {
      return { exists: false };
    }
    const ownerUid = snap.data()?.ownerUid;
    return {
      exists: true,
      ownerUid: typeof ownerUid === 'string' && ownerUid.length > 0 ? ownerUid : undefined,
    };
  } catch (err) {
    throwFirestoreSyncError(err, OperationType.GET, path);
  }
}

export async function blockExistsInFirestore(blockId: string): Promise<boolean> {
  const meta = await getRemoteBlockMeta(blockId);
  return meta.exists;
}

export async function saveHarvestToFirestore(
  harvest: HarvestLog,
  cashEntry: CashbookEntry,
  ownerUid: string,
  options: { skipIfExists?: boolean } = {}
): Promise<void> {
  const bid = sanitizeDocId(harvest.block_id);
  const hid = sanitizeDocId(harvest.id);
  const cid = sanitizeDocId(cashEntry.id);
  const harvestRef = doc(db, 'blocks', bid, 'harvests', hid);
  const cashRef = doc(db, 'blocks', bid, 'cashbook', cid);
  try {
    const batch = writeBatch(db);
    let hasWrites = false;
    if (options.skipIfExists) {
      const [hSnap, cSnap] = await Promise.all([getDoc(harvestRef), getDoc(cashRef)]);
      if (!hSnap.exists()) {
        batch.set(harvestRef, {
          ...buildFirestoreHarvestPayload(harvest, ownerUid),
          createdAt: serverTimestamp(),
        });
        hasWrites = true;
      }
      if (!cSnap.exists()) {
        batch.set(cashRef, {
          ...buildFirestoreCashbookPayload(cashEntry, ownerUid),
          createdAt: serverTimestamp(),
        });
        hasWrites = true;
      }
      if (!hasWrites) return;
    } else {
      batch.set(harvestRef, {
        ...buildFirestoreHarvestPayload(harvest, ownerUid),
        createdAt: serverTimestamp(),
      });
      batch.set(cashRef, {
        ...buildFirestoreCashbookPayload(cashEntry, ownerUid),
        createdAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (err) {
    throwFirestoreSyncError(err, OperationType.WRITE, `blocks/${bid}/harvests/${hid}`);
  }
}

export async function saveFertilizationToFirestore(
  fert: FertilizationLog,
  cashEntries: CashbookEntry[],
  ownerUid: string,
  options: { skipIfExists?: boolean } = {}
): Promise<void> {
  const bid = sanitizeDocId(fert.block_id);
  const fid = sanitizeDocId(fert.id);
  const fertRef = doc(db, 'blocks', bid, 'fertilizations', fid);
  try {
    const batch = writeBatch(db);
    let hasWrites = false;
    if (options.skipIfExists) {
      const fSnap = await getDoc(fertRef);
      if (!fSnap.exists()) {
        batch.set(fertRef, {
          ...buildFirestoreFertilizationPayload(fert, ownerUid),
          createdAt: serverTimestamp(),
        });
        hasWrites = true;
      }
      if (cashEntries.length > 0) {
        const cSnaps = await Promise.all(
          cashEntries.map((ce) => getDoc(doc(db, 'blocks', bid, 'cashbook', sanitizeDocId(ce.id))))
        );
        cashEntries.forEach((ce, idx) => {
          if (!cSnaps[idx].exists()) {
            const cid = sanitizeDocId(ce.id);
            batch.set(doc(db, 'blocks', bid, 'cashbook', cid), {
              ...buildFirestoreCashbookPayload(ce, ownerUid),
              createdAt: serverTimestamp(),
            });
            hasWrites = true;
          }
        });
      }
      if (!hasWrites) return;
    } else {
      batch.set(fertRef, {
        ...buildFirestoreFertilizationPayload(fert, ownerUid),
        createdAt: serverTimestamp(),
      });
      for (const ce of cashEntries) {
        const cid = sanitizeDocId(ce.id);
        batch.set(doc(db, 'blocks', bid, 'cashbook', cid), {
          ...buildFirestoreCashbookPayload(ce, ownerUid),
          createdAt: serverTimestamp(),
        });
      }
    }
    await batch.commit();
  } catch (err) {
    throwFirestoreSyncError(err, OperationType.WRITE, `blocks/${bid}/fertilizations/${fid}`);
  }
}

export async function updateHarvestInFirestore(
  harvest: HarvestLog,
  ownerUid: string
): Promise<void> {
  const bid = sanitizeDocId(harvest.block_id);
  const hid = sanitizeDocId(harvest.id);
  const path = `blocks/${bid}/harvests/${hid}`;
  const harvestRef = doc(db, 'blocks', bid, 'harvests', hid);
  const payload = buildFirestoreHarvestPayload(harvest, ownerUid);
  try {
    const existing = await getDoc(harvestRef);
    if (!existing.exists()) {
      await setDoc(harvestRef, {
        ...payload,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(harvestRef, {
        date: payload.date,
        bunches_count: payload.bunches_count,
        total_weight_kg: payload.total_weight_kg,
        sorting_deduction_kg: payload.sorting_deduction_kg,
        loose_fruit_kg: payload.loose_fruit_kg,
        price_per_kg_idr: payload.price_per_kg_idr,
        bjr: payload.bjr,
        rotation_days: payload.rotation_days,
        gross_revenue_idr: payload.gross_revenue_idr,
        notes: payload.notes,
      });
    }
  } catch (err) {
    throwFirestoreSyncError(err, OperationType.UPDATE, path);
  }
}

export async function deleteHarvestFromFirestore(
  blockId: string,
  harvestId: string
): Promise<void> {
  const bid = sanitizeDocId(blockId);
  const hid = sanitizeDocId(harvestId);
  const path = `blocks/${bid}/harvests/${hid}`;
  try {
    await deleteDoc(doc(db, 'blocks', bid, 'harvests', hid));
  } catch (err) {
    throwFirestoreSyncError(err, OperationType.DELETE, path);
  }
}

export async function updateFertilizationInFirestore(
  fert: FertilizationLog,
  ownerUid: string
): Promise<void> {
  const bid = sanitizeDocId(fert.block_id);
  const fid = sanitizeDocId(fert.id);
  const path = `blocks/${bid}/fertilizations/${fid}`;
  const fertRef = doc(db, 'blocks', bid, 'fertilizations', fid);
  const payload = buildFirestoreFertilizationPayload(fert, ownerUid);
  try {
    const existing = await getDoc(fertRef);
    if (!existing.exists()) {
      await setDoc(fertRef, {
        ...payload,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(fertRef, {
        date: payload.date,
        fertilizer_type: payload.fertilizer_type,
        total_kg: payload.total_kg,
        sacks_used: payload.sacks_used,
        fertilizer_cost_idr: payload.fertilizer_cost_idr,
        labor_cost_idr: payload.labor_cost_idr,
        split_phase: payload.split_phase,
        risk_override_confirmed: payload.risk_override_confirmed,
        risk_override_reason: payload.risk_override_reason,
        custom_nutrients: payload.custom_nutrients,
        notes: payload.notes,
      });
    }
  } catch (err) {
    throwFirestoreSyncError(err, OperationType.UPDATE, path);
  }
}

export async function deleteFertilizationFromFirestore(
  blockId: string,
  fertId: string
): Promise<void> {
  const bid = sanitizeDocId(blockId);
  const fid = sanitizeDocId(fertId);
  const path = `blocks/${bid}/fertilizations/${fid}`;
  try {
    await deleteDoc(doc(db, 'blocks', bid, 'fertilizations', fid));
  } catch (err) {
    throwFirestoreSyncError(err, OperationType.DELETE, path);
  }
}

export async function saveCashbookToFirestore(
  entry: CashbookEntry,
  ownerUid: string,
  options: { skipIfExists?: boolean } = {}
): Promise<void> {
  const bid = sanitizeDocId(entry.block_id);
  const cid = sanitizeDocId(entry.id);
  const path = `blocks/${bid}/cashbook/${cid}`;
  const cashRef = doc(db, 'blocks', bid, 'cashbook', cid);
  try {
    if (options.skipIfExists) {
      const existing = await getDoc(cashRef);
      if (existing.exists()) return;
    }
    await setDoc(cashRef, {
      ...buildFirestoreCashbookPayload(entry, ownerUid),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    throwFirestoreSyncError(err, OperationType.CREATE, path);
  }
}

export async function updateCashbookInFirestore(
  entry: CashbookEntry,
  ownerUid: string
): Promise<void> {
  const bid = sanitizeDocId(entry.block_id);
  const cid = sanitizeDocId(entry.id);
  const path = `blocks/${bid}/cashbook/${cid}`;
  const cashRef = doc(db, 'blocks', bid, 'cashbook', cid);
  const payload = buildFirestoreCashbookPayload(entry, ownerUid);
  try {
    const existing = await getDoc(cashRef);
    if (!existing.exists()) {
      await setDoc(cashRef, {
        ...payload,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(cashRef, {
        date: payload.date,
        type: payload.type,
        category: payload.category,
        description: payload.description,
        amount_idr: payload.amount_idr,
      });
    }
  } catch (err) {
    throwFirestoreSyncError(err, OperationType.UPDATE, path);
  }
}

export async function deleteCashbookFromFirestore(
  blockId: string,
  entryId: string
): Promise<void> {
  const bid = sanitizeDocId(blockId);
  const cid = sanitizeDocId(entryId);
  const path = `blocks/${bid}/cashbook/${cid}`;
  try {
    await deleteDoc(doc(db, 'blocks', bid, 'cashbook', cid));
  } catch (err) {
    throwFirestoreSyncError(err, OperationType.DELETE, path);
  }
}

export async function saveDiagnosticToFirestore(
  report: DiagnosticReport,
  ownerUid: string,
  options: { skipIfExists?: boolean } = {}
): Promise<void> {
  const bid = sanitizeDocId(report.block_id);
  const did = sanitizeDocId(report.id);
  const path = `blocks/${bid}/diagnostics/${did}`;
  const diagRef = doc(db, 'blocks', bid, 'diagnostics', did);
  try {
    if (options.skipIfExists) {
      const existing = await getDoc(diagRef);
      if (existing.exists()) return;
    }
    await setDoc(diagRef, {
      ...buildFirestoreDiagnosticPayload(report, ownerUid),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    throwFirestoreSyncError(err, OperationType.CREATE, path);
  }
}

export async function updateDiagnosticInFirestore(
  report: DiagnosticReport,
  ownerUid: string
): Promise<void> {
  const bid = sanitizeDocId(report.block_id);
  const did = sanitizeDocId(report.id);
  const path = `blocks/${bid}/diagnostics/${did}`;
  const diagRef = doc(db, 'blocks', bid, 'diagnostics', did);
  const payload = buildFirestoreDiagnosticPayload(report, ownerUid);
  try {
    const existing = await getDoc(diagRef);
    if (!existing.exists()) {
      await setDoc(diagRef, {
        ...payload,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(diagRef, {
        notes: payload.notes,
        follow_up_status: payload.follow_up_status,
        hotspot_status: payload.hotspot_status,
      });
    }
  } catch (err) {
    throwFirestoreSyncError(err, OperationType.UPDATE, path);
  }
}

export async function deleteDiagnosticFromFirestore(
  blockId: string,
  diagId: string
): Promise<void> {
  const bid = sanitizeDocId(blockId);
  const did = sanitizeDocId(diagId);
  const path = `blocks/${bid}/diagnostics/${did}`;
  try {
    await deleteDoc(doc(db, 'blocks', bid, 'diagnostics', did));
  } catch (err) {
    throwFirestoreSyncError(err, OperationType.DELETE, path);
  }
}

export async function deleteBlockFromFirestore(blockId: string): Promise<void> {
  const bid = sanitizeDocId(blockId);
  const subcollections = ['harvests', 'fertilizations', 'cashbook', 'diagnostics', 'photos'] as const;
  try {
    for (const sub of subcollections) {
      const subPath = `blocks/${bid}/${sub}`;
      for (let page = 0; page < 20; page++) {
        const snap = await getDocs(query(collection(db, subPath), limit(200)));
        if (snap.empty) break;
        const batch = writeBatch(db);
        snap.docs.forEach((d) => batch.delete(d.ref));
        await batch.commit();
        if (snap.docs.length < 200) break;
      }
    }
    await deleteDoc(doc(db, 'blocks', bid));
  } catch (err) {
    throwFirestoreSyncError(err, OperationType.DELETE, `blocks/${bid}`);
  }
}

export async function seedBlockSnapshotToFirestore(
  ownerUid: string,
  block: BlockProfile,
  harvests: HarvestLog[],
  fertilizations: FertilizationLog[],
  cashbook: CashbookEntry[],
  diagnostics: DiagnosticReport[]
): Promise<{
  scopedBlock: BlockProfile;
  seededHarvests: HarvestLog[];
  seededFertilizations: FertilizationLog[];
  seededCashbook: CashbookEntry[];
  seededDiagnostics: DiagnosticReport[];
}> {
  const uidSuffix = ownerUid.slice(0, 8);
  const userScopedId = block.id.endsWith(`-${uidSuffix}`)
    ? sanitizeDocId(block.id)
    : sanitizeDocId(`${block.id}-${uidSuffix}`);
  const scopedBlock: BlockProfile = { ...block, id: userScopedId, ownerUid };
  const blockRef = doc(db, 'blocks', userScopedId);

  // Write parent block first so Firestore rules' exists(/blocks/{blockId}) passes for subcollections
  try {
    const existingSnap = await getDoc(blockRef);
    const payload = buildFirestoreBlockPayload(scopedBlock, ownerUid);
    if (!existingSnap.exists()) {
      await setDoc(blockRef, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(blockRef, {
        block_name: payload.block_name,
        area_ha: payload.area_ha,
        total_palms: payload.total_palms,
        lab_correction: payload.lab_correction,
        updatedAt: serverTimestamp(),
      });
      return {
        scopedBlock,
        seededHarvests: [],
        seededFertilizations: [],
        seededCashbook: [],
        seededDiagnostics: [],
      };
    }
  } catch (err) {
    throwFirestoreSyncError(err, OperationType.WRITE, `blocks/${userScopedId}`);
  }

  // Bound initial backup to <= 9 subcollection docs total per Quota Efficiency guidelines
  const bHarvests = harvests
    .filter((h) => h.block_id === block.id)
    .slice(0, 3)
    .map((h) => ({ ...h, block_id: userScopedId }));
  const bFerts = fertilizations
    .filter((f) => f.block_id === block.id)
    .slice(0, 2)
    .map((f) => ({ ...f, block_id: userScopedId }));
  const bCash = cashbook
    .filter((c) => c.block_id === block.id)
    .slice(0, 3)
    .map((c) => ({ ...c, block_id: userScopedId }));
  const bDiags = diagnostics
    .filter((d) => d.block_id === block.id)
    .slice(0, 1)
    .map((d) => ({ ...d, block_id: userScopedId }));

  if (bHarvests.length + bFerts.length + bCash.length + bDiags.length > 0) {
    const batch = writeBatch(db);
    for (const h of bHarvests) {
      const hid = sanitizeDocId(h.id);
      batch.set(doc(db, 'blocks', userScopedId, 'harvests', hid), {
        ...buildFirestoreHarvestPayload(h, ownerUid),
        createdAt: serverTimestamp(),
      });
    }
    for (const f of bFerts) {
      const fid = sanitizeDocId(f.id);
      batch.set(doc(db, 'blocks', userScopedId, 'fertilizations', fid), {
        ...buildFirestoreFertilizationPayload(f, ownerUid),
        createdAt: serverTimestamp(),
      });
    }
    for (const c of bCash) {
      const cid = sanitizeDocId(c.id);
      batch.set(doc(db, 'blocks', userScopedId, 'cashbook', cid), {
        ...buildFirestoreCashbookPayload(c, ownerUid),
        createdAt: serverTimestamp(),
      });
    }
    for (const d of bDiags) {
      const did = sanitizeDocId(d.id);
      batch.set(doc(db, 'blocks', userScopedId, 'diagnostics', did), {
        ...buildFirestoreDiagnosticPayload(d, ownerUid),
        createdAt: serverTimestamp(),
      });
    }

    try {
      await batch.commit();
    } catch (err) {
      throwFirestoreSyncError(err, OperationType.WRITE, `blocks/${userScopedId}/subcollections`);
    }
  }

  return {
    scopedBlock,
    seededHarvests: bHarvests,
    seededFertilizations: bFerts,
    seededCashbook: bCash,
    seededDiagnostics: bDiags,
  };
}
