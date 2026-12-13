import { isValidIsoDate } from './formHelpers';

export interface EvidenceVerificationRecord {
  docRef: string;
  testDate: string; // YYYY-MM-DD
  issuer: string;
  verifier: string;
  updatedAt?: string;
}

export type EvidenceVerificationMap = Partial<Record<string, EvidenceVerificationRecord>>;

export type EvidenceItemVerificationStatus = 'verified' | 'data_only' | 'missing';

export interface EvidenceItemDefinition {
  id: string;
  label: string;
  weight: number;
}

export interface EvidenceRecordValidation {
  complete: boolean;
  missingFields: string[];
}

export interface EvidenceGateEvaluation {
  verifiedIds: string[];
  dataOnlyIds: string[];
  missingIds: string[];
  verifiedScore: number;
  dataAvailableScore: number;
  itemStatuses: Record<string, EvidenceItemVerificationStatus>;
}

const STORAGE_KEY_PREFIX = 'buku_pakar_sawit_evidence_v1:';

export function validateEvidenceRecord(
  record?: EvidenceVerificationRecord | null
): EvidenceRecordValidation {
  const missingFields: string[] = [];
  const docRef = record?.docRef?.trim() ?? '';
  const testDate = record?.testDate?.trim() ?? '';
  const issuer = record?.issuer?.trim() ?? '';
  const verifier = record?.verifier?.trim() ?? '';

  if (docRef.length < 3) {
    missingFields.push('Nomor/Referensi Dokumen (min. 3 karakter)');
  }
  if (!isValidIsoDate(testDate)) {
    missingFields.push('Tanggal Uji/Verifikasi valid');
  }
  if (issuer.length < 2) {
    missingFields.push('Lab/Penerbit Dokumen (min. 2 karakter)');
  }
  if (verifier.length < 2) {
    missingFields.push('Nama Pemeriksa (min. 2 karakter)');
  }

  return {
    complete: missingFields.length === 0,
    missingFields,
  };
}

export function sanitizeEvidenceRecord(
  record: EvidenceVerificationRecord
): EvidenceVerificationRecord {
  return {
    docRef: record.docRef.trim().slice(0, 120),
    testDate: record.testDate.trim().slice(0, 10),
    issuer: record.issuer.trim().slice(0, 120),
    verifier: record.verifier.trim().slice(0, 120),
    updatedAt: record.updatedAt ?? new Date().toISOString(),
  };
}

export function evaluateEvidenceGate(params: {
  items: EvidenceItemDefinition[];
  dataAvailableIds: string[];
  verificationRecords: EvidenceVerificationMap;
}): EvidenceGateEvaluation {
  const dataSet = new Set(params.dataAvailableIds);
  const verifiedIds: string[] = [];
  const dataOnlyIds: string[] = [];
  const missingIds: string[] = [];
  const itemStatuses: Record<string, EvidenceItemVerificationStatus> = {};

  let verifiedScore = 0;
  let dataAvailableScore = 0;

  for (const item of params.items) {
    const hasData = dataSet.has(item.id);
    const record = params.verificationRecords[item.id];
    const isVerified = validateEvidenceRecord(record).complete;

    if (hasData || isVerified) {
      dataAvailableScore += item.weight;
    }

    if (isVerified) {
      verifiedIds.push(item.id);
      verifiedScore += item.weight;
      itemStatuses[item.id] = 'verified';
    } else if (hasData) {
      dataOnlyIds.push(item.id);
      itemStatuses[item.id] = 'data_only';
    } else {
      missingIds.push(item.id);
      itemStatuses[item.id] = 'missing';
    }
  }

  return {
    verifiedIds,
    dataOnlyIds,
    missingIds,
    verifiedScore: Math.max(0, Math.min(100, verifiedScore)),
    dataAvailableScore: Math.max(0, Math.min(100, dataAvailableScore)),
    itemStatuses,
  };
}

function getSafeStorage(): Storage | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

export function loadBlockEvidenceVerifications(blockId: string): EvidenceVerificationMap {
  if (!blockId) return {};
  const storage = getSafeStorage();
  if (!storage) return {};
  try {
    const raw = storage.getItem(`${STORAGE_KEY_PREFIX}${blockId}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out: EvidenceVerificationMap = {};
    for (const [key, val] of Object.entries(parsed as Record<string, unknown>)) {
      if (!val || typeof val !== 'object' || Array.isArray(val)) continue;
      const candidate = val as Partial<EvidenceVerificationRecord>;
      out[key] = {
        docRef: typeof candidate.docRef === 'string' ? candidate.docRef.slice(0, 120) : '',
        testDate: typeof candidate.testDate === 'string' ? candidate.testDate.slice(0, 10) : '',
        issuer: typeof candidate.issuer === 'string' ? candidate.issuer.slice(0, 120) : '',
        verifier: typeof candidate.verifier === 'string' ? candidate.verifier.slice(0, 120) : '',
        updatedAt: typeof candidate.updatedAt === 'string' ? candidate.updatedAt : undefined,
      };
    }
    return out;
  } catch {
    return {};
  }
}

export function saveBlockEvidenceVerifications(
  blockId: string,
  records: EvidenceVerificationMap
): boolean {
  if (!blockId) return false;
  const storage = getSafeStorage();
  if (!storage) return false;
  try {
    const clean: EvidenceVerificationMap = {};
    for (const [key, val] of Object.entries(records)) {
      if (!val) continue;
      clean[key] = sanitizeEvidenceRecord(val);
    }
    if (Object.keys(clean).length === 0) {
      storage.removeItem(`${STORAGE_KEY_PREFIX}${blockId}`);
    } else {
      storage.setItem(`${STORAGE_KEY_PREFIX}${blockId}`, JSON.stringify(clean));
    }
    return true;
  } catch {
    return false;
  }
}
