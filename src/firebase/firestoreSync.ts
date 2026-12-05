import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db } from './firebaseApp';
import { handleFirestoreError, OperationType } from './firestoreErrors';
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
  const blocksPath = 'blocks';
  let blocks: BlockProfile[] = [];
  try {
    let snap;
    if (isAdmin) {
      try {
        snap = await getDocs(query(collection(db, blocksPath), limit(200)));
      } catch (adminErr) {
        const errMsg = adminErr instanceof Error ? adminErr.message : String(adminErr);
        if (errMsg.includes('Missing or insufficient permissions') || errMsg.includes('permission-denied')) {
          snap = await getDocs(
            query(collection(db, blocksPath), where('ownerUid', '==', uid), limit(25))
          );
        } else {
          throw adminErr;
        }
      }
    } else {
      snap = await getDocs(
        query(collection(db, blocksPath), where('ownerUid', '==', uid), limit(25))
      );
    }

    blocks = snap.docs.map((d) => {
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
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, blocksPath);
  }

  const harvests: HarvestLog[] = [];
  const fertilizations: FertilizationLog[] = [];
  const cashbook: CashbookEntry[] = [];
  const diagnostics: DiagnosticReport[] = [];

  for (const blk of blocks) {
    const bid = sanitizeDocId(blk.id);
    const [hSnap, fSnap, cSnap, dSnap] = await Promise.all([
      getDocs(query(collection(db, `blocks/${bid}/harvests`), orderBy('date', 'desc'), limit(50))).catch((err) =>
        handleFirestoreError(err, OperationType.LIST, `blocks/${bid}/harvests`)
      ),
      getDocs(query(collection(db, `blocks/${bid}/fertilizations`), orderBy('date', 'desc'), limit(50))).catch((err) =>
        handleFirestoreError(err, OperationType.LIST, `blocks/${bid}/fertilizations`)
      ),
      getDocs(query(collection(db, `blocks/${bid}/cashbook`), orderBy('date', 'desc'), limit(100))).catch((err) =>
        handleFirestoreError(err, OperationType.LIST, `blocks/${bid}/cashbook`)
      ),
      getDocs(query(collection(db, `blocks/${bid}/diagnostics`), orderBy('date', 'desc'), limit(50))).catch((err) =>
        handleFirestoreError(err, OperationType.LIST, `blocks/${bid}/diagnostics`)
      ),
    ]);

    for (const d of hSnap.docs) {
      const data = d.data();
      harvests.push({
        id: String(data.id ?? d.id),
        block_id: String(data.block_id ?? bid),
        date: String(data.date ?? ''),
        bunches_count: Number(data.bunches_count ?? 0),
        total_weight_kg: Number(data.total_weight_kg ?? 0),
        price_per_kg_idr: Number(data.price_per_kg_idr ?? 0),
        bjr: Number(data.bjr ?? 0),
        rotation_days: typeof data.rotation_days === 'number' ? data.rotation_days : null,
        gross_revenue_idr: Number(data.gross_revenue_idr ?? 0),
        notes: typeof data.notes === 'string' ? data.notes : undefined,
      });
    }

    for (const d of fSnap.docs) {
      const data = d.data();
      fertilizations.push({
        id: String(data.id ?? d.id),
        block_id: String(data.block_id ?? bid),
        date: String(data.date ?? ''),
        fertilizer_type: data.fertilizer_type,
        total_kg: Number(data.total_kg ?? 0),
        sacks_used: Number(data.sacks_used ?? 0),
        fertilizer_cost_idr: Number(data.fertilizer_cost_idr ?? 0),
        labor_cost_idr: Number(data.labor_cost_idr ?? 0),
        split_phase: String(data.split_phase ?? ''),
        risk_override_confirmed: Boolean(data.risk_override_confirmed),
        notes: typeof data.notes === 'string' ? data.notes : undefined,
      });
    }

    for (const d of cSnap.docs) {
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

    for (const d of dSnap.docs) {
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
      });
    }
  }

  return { blocks, harvests, fertilizations, cashbook, diagnostics };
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
    handleFirestoreError(err, OperationType.WRITE, path);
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
    handleFirestoreError(err, OperationType.UPDATE, path);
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
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export interface RemoteBlockMeta {
  exists: boolean;
  ownerUid?: string;
}

export async function getRemoteBlockMeta(blockId: string): Promise<RemoteBlockMeta> {
  const bid = sanitizeDocId(blockId);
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
  } catch {
    return { exists: false };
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
    handleFirestoreError(err, OperationType.WRITE, `blocks/${bid}/harvests/${hid}`);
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
    handleFirestoreError(err, OperationType.WRITE, `blocks/${bid}/fertilizations/${fid}`);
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
    handleFirestoreError(err, OperationType.CREATE, path);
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
    handleFirestoreError(err, OperationType.UPDATE, path);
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
    handleFirestoreError(err, OperationType.DELETE, path);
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
    handleFirestoreError(err, OperationType.CREATE, path);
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
    handleFirestoreError(err, OperationType.WRITE, `blocks/${userScopedId}`);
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
      handleFirestoreError(err, OperationType.WRITE, `blocks/${userScopedId}/subcollections`);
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
