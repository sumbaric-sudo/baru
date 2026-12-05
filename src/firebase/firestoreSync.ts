import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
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
    const blocksQuery = isAdmin
      ? query(collection(db, blocksPath), limit(200))
      : query(collection(db, blocksPath), where('ownerUid', '==', uid), limit(25));
    const snap = await getDocs(blocksQuery);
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
      getDocs(query(collection(db, `blocks/${bid}/harvests`), limit(50))).catch((err) =>
        handleFirestoreError(err, OperationType.LIST, `blocks/${bid}/harvests`)
      ),
      getDocs(query(collection(db, `blocks/${bid}/fertilizations`), limit(50))).catch((err) =>
        handleFirestoreError(err, OperationType.LIST, `blocks/${bid}/fertilizations`)
      ),
      getDocs(query(collection(db, `blocks/${bid}/cashbook`), limit(100))).catch((err) =>
        handleFirestoreError(err, OperationType.LIST, `blocks/${bid}/cashbook`)
      ),
      getDocs(query(collection(db, `blocks/${bid}/diagnostics`), limit(50))).catch((err) =>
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
  try {
    await setDoc(doc(db, 'blocks', bid), {
      ...buildFirestoreBlockPayload(block, ownerUid),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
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

export async function saveHarvestToFirestore(
  harvest: HarvestLog,
  cashEntry: CashbookEntry,
  ownerUid: string
): Promise<void> {
  const bid = sanitizeDocId(harvest.block_id);
  const hid = sanitizeDocId(harvest.id);
  const cid = sanitizeDocId(cashEntry.id);
  const batch = writeBatch(db);
  batch.set(doc(db, 'blocks', bid, 'harvests', hid), {
    ...buildFirestoreHarvestPayload(harvest, ownerUid),
    createdAt: serverTimestamp(),
  });
  batch.set(doc(db, 'blocks', bid, 'cashbook', cid), {
    ...buildFirestoreCashbookPayload(cashEntry, ownerUid),
    createdAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `blocks/${bid}/harvests/${hid}`);
  }
}

export async function saveFertilizationToFirestore(
  fert: FertilizationLog,
  cashEntries: CashbookEntry[],
  ownerUid: string
): Promise<void> {
  const bid = sanitizeDocId(fert.block_id);
  const fid = sanitizeDocId(fert.id);
  const batch = writeBatch(db);
  batch.set(doc(db, 'blocks', bid, 'fertilizations', fid), {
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
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `blocks/${bid}/fertilizations/${fid}`);
  }
}

export async function saveCashbookToFirestore(
  entry: CashbookEntry,
  ownerUid: string
): Promise<void> {
  const bid = sanitizeDocId(entry.block_id);
  const cid = sanitizeDocId(entry.id);
  const path = `blocks/${bid}/cashbook/${cid}`;
  try {
    await setDoc(doc(db, 'blocks', bid, 'cashbook', cid), {
      ...buildFirestoreCashbookPayload(entry, ownerUid),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function saveDiagnosticToFirestore(
  report: DiagnosticReport,
  ownerUid: string
): Promise<void> {
  const bid = sanitizeDocId(report.block_id);
  const did = sanitizeDocId(report.id);
  const path = `blocks/${bid}/diagnostics/${did}`;
  try {
    await setDoc(doc(db, 'blocks', bid, 'diagnostics', did), {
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
  const userScopedId = sanitizeDocId(`${block.id}-${ownerUid.slice(0, 8)}`);
  const scopedBlock: BlockProfile = { ...block, id: userScopedId, ownerUid };
  const blockRef = doc(db, 'blocks', userScopedId);

  // Write parent block first so Firestore rules' exists(/blocks/{blockId}) passes for subcollections
  try {
    const existingSnap = await getDoc(blockRef);
    if (!existingSnap.exists()) {
      await setDoc(blockRef, {
        ...buildFirestoreBlockPayload(scopedBlock, ownerUid),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(blockRef, {
        block_name: scopedBlock.block_name.slice(0, 120),
        area_ha: Math.min(10000, Math.max(0.01, Number(scopedBlock.area_ha) || 1)),
        total_palms: Math.min(1000000, Math.max(1, Math.round(Number(scopedBlock.total_palms) || 136))),
        lab_correction: sanitizeLabCorrection(scopedBlock.lab_correction),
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
