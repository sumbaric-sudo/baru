export type UserApprovalStatus = 'pending' | 'approved' | 'suspended' | 'rejected';

export interface ApplicantRecognitionInput {
  fullName?: string;
  villageName?: string;
  farmerGroup?: string;
}

export interface ApplicantRecognitionSanitized {
  fullName: string | null;
  villageName: string | null;
  farmerGroup: string | null;
}

export interface ManagedUserRecord {
  uid: string;
  displayName: string;
  email: string | null;
  role: 'farmer' | 'researcher';
  approvalStatus: UserApprovalStatus;
  fullName?: string;
  villageName?: string;
  farmerGroup?: string;
  createdAtIso?: string;
  updatedAtIso?: string;
  approvedBy?: string | null;
  approvedAtIso?: string | null;
  rejectionReason?: string | null;
  isLegacyMissingStatus?: boolean;
  isAdmin?: boolean;
}

export function resolveEffectiveApprovalStatus(
  rawStatus: unknown,
  isAdmin: boolean
): UserApprovalStatus {
  if (isAdmin) return 'approved';
  if (rawStatus === 'approved') return 'approved';
  if (rawStatus === 'suspended') return 'suspended';
  if (rawStatus === 'rejected') return 'rejected';
  return 'pending';
}

function normalizeOptionalText(raw: string | undefined, maxLen: number): string | null {
  const trimmed = (raw ?? '').trim();
  if (!trimmed || trimmed === '-' || trimmed === '—') return null;
  return trimmed.slice(0, maxLen);
}

export function sanitizeApplicantProfileInput(
  input: ApplicantRecognitionInput
): ApplicantRecognitionSanitized {
  return {
    fullName: normalizeOptionalText(input.fullName, 120),
    villageName: normalizeOptionalText(input.villageName, 120),
    farmerGroup: normalizeOptionalText(input.farmerGroup, 100),
  };
}

export function sanitizeRejectionReason(reason?: string | null): string | null {
  if (typeof reason !== 'string') return null;
  const trimmed = reason.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, 240);
}

const STATUS_PRIORITY: Record<UserApprovalStatus, number> = {
  pending: 0,
  suspended: 1,
  rejected: 2,
  approved: 3,
};

export function sortUsersForApprovalQueue(
  users: ManagedUserRecord[]
): ManagedUserRecord[] {
  return [...users].sort((a, b) => {
    const pDiff = STATUS_PRIORITY[a.approvalStatus] - STATUS_PRIORITY[b.approvalStatus];
    if (pDiff !== 0) return pDiff;
    const aTime = a.updatedAtIso || a.createdAtIso || '';
    const bTime = b.updatedAtIso || b.createdAtIso || '';
    if (aTime !== bTime) return bTime.localeCompare(aTime);
    return a.displayName.localeCompare(b.displayName);
  });
}

export function filterUsersForApprovalQueue(
  users: ManagedUserRecord[],
  statusFilter: 'ALL' | UserApprovalStatus,
  searchQuery: string
): ManagedUserRecord[] {
  const normalizedQuery = searchQuery.trim().toLowerCase();
  return users.filter((u) => {
    if (statusFilter !== 'ALL' && u.approvalStatus !== statusFilter) {
      return false;
    }
    if (!normalizedQuery) return true;
    const haystack = [
      u.displayName,
      u.email ?? '',
      u.fullName ?? '',
      u.villageName ?? '',
      u.farmerGroup ?? '',
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(normalizedQuery);
  });
}

export function countApprovalStatuses(users: ManagedUserRecord[]): {
  total: number;
  pending: number;
  approved: number;
  suspended: number;
  rejected: number;
} {
  let pending = 0;
  let approved = 0;
  let suspended = 0;
  let rejected = 0;
  for (const u of users) {
    if (u.approvalStatus === 'pending') pending++;
    else if (u.approvalStatus === 'approved') approved++;
    else if (u.approvalStatus === 'suspended') suspended++;
    else rejected++;
  }
  return {
    total: users.length,
    pending,
    approved,
    suspended,
    rejected,
  };
}

export function canAdminMutateUserStatus(
  actorIsAdmin: boolean,
  actorUid: string | null | undefined,
  targetUser: Pick<ManagedUserRecord, 'uid' | 'role'>
): boolean {
  if (!actorIsAdmin) return false;
  if (actorUid && targetUser.uid === actorUid) return false;
  return true;
}

export const PRESET_VILLAGE_OPTIONS = [
  'Kunangan Parik Rantang',
  'Kamang',
  'Lubuk Tarantang',
  'Padang Tarok',
] as const;

export const PRESET_FARMER_GROUP_OPTIONS = ['Koperasi MHS'] as const;

export const PERMANENT_BAN_CONFIRM_WORD = 'HAPUS';

export const DELETED_ACCOUNT_BAN_NOTICE =
  'Akun Anda telah dihapus permanen / di-ban oleh Owner/Admin. Seluruh data kebun lama telah dibersihkan. Jika ingin mengajukan akses kembali, silakan daftar ulang dari awal.';

export function canAdminManageAdminRole(
  actorIsAdmin: boolean,
  actorUid: string | null | undefined,
  targetUser: Pick<ManagedUserRecord, 'uid' | 'approvalStatus' | 'email'>
): boolean {
  if (!actorIsAdmin) return false;
  if (actorUid && targetUser.uid === actorUid) return false;
  if (targetUser.approvalStatus !== 'approved') return false;
  return Boolean(targetUser.email && targetUser.email.trim().length >= 3);
}

export function canAdminDeleteUserPermanently(
  actorIsAdmin: boolean,
  actorUid: string | null | undefined,
  targetUser: Pick<ManagedUserRecord, 'uid' | 'isAdmin'>
): boolean {
  if (!actorIsAdmin) return false;
  if (!actorUid || !targetUser.uid) return false;
  if (targetUser.uid === actorUid) return false;
  if (targetUser.isAdmin) return false;
  return true;
}

export function isPermanentBanConfirmationValid(
  typedValue: string,
  requiredWord = PERMANENT_BAN_CONFIRM_WORD
): boolean {
  return typedValue.trim().toUpperCase() === requiredWord;
}

export interface BlockIdentityFallback {
  ownerUid: string;
  farmerName?: string;
  villageName?: string;
  farmerGroup?: string;
  blockName?: string;
  updatedAtIso?: string;
}

function cleanNonEmptyText(raw: unknown, maxLen: number): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed || trimmed === '-' || trimmed === '—') return undefined;
  return trimmed.slice(0, maxLen);
}

export function mergeUserIdentityWithBlock(
  primary: ApplicantRecognitionInput,
  blockFallback?: Omit<BlockIdentityFallback, 'ownerUid'> | null
): {
  fullName?: string;
  villageName?: string;
  farmerGroup?: string;
} {
  const fullName =
    cleanNonEmptyText(primary.fullName, 120) ??
    cleanNonEmptyText(blockFallback?.farmerName, 120);
  const villageName =
    cleanNonEmptyText(primary.villageName, 120) ??
    cleanNonEmptyText(blockFallback?.villageName, 120);
  const farmerGroup =
    cleanNonEmptyText(primary.farmerGroup, 100) ??
    cleanNonEmptyText(blockFallback?.farmerGroup, 64);

  return {
    ...(fullName ? { fullName } : {}),
    ...(villageName ? { villageName } : {}),
    ...(farmerGroup ? { farmerGroup } : {}),
  };
}

export function mergeUsersWithBlockIdentities(
  users: ManagedUserRecord[],
  blocks: BlockIdentityFallback[]
): ManagedUserRecord[] {
  const blockByUid = new Map<string, BlockIdentityFallback>();

  for (const blk of blocks) {
    if (!blk.ownerUid) continue;
    const existing = blockByUid.get(blk.ownerUid);
    if (!existing) {
      blockByUid.set(blk.ownerUid, blk);
      continue;
    }
    const existingTs = existing.updatedAtIso ?? '';
    const nextTs = blk.updatedAtIso ?? '';
    const preferNext = nextTs > existingTs;
    blockByUid.set(blk.ownerUid, {
      ownerUid: blk.ownerUid,
      farmerName: preferNext
        ? (cleanNonEmptyText(blk.farmerName, 120) ?? existing.farmerName)
        : (existing.farmerName ?? cleanNonEmptyText(blk.farmerName, 120)),
      villageName: preferNext
        ? (cleanNonEmptyText(blk.villageName, 120) ?? existing.villageName)
        : (existing.villageName ?? cleanNonEmptyText(blk.villageName, 120)),
      farmerGroup: preferNext
        ? (cleanNonEmptyText(blk.farmerGroup, 64) ?? existing.farmerGroup)
        : (existing.farmerGroup ?? cleanNonEmptyText(blk.farmerGroup, 64)),
      blockName: preferNext ? (blk.blockName ?? existing.blockName) : existing.blockName,
      updatedAtIso: preferNext ? nextTs : existingTs,
    });
  }

  const seenUids = new Set<string>();
  const merged = users.map((u) => {
    seenUids.add(u.uid);
    const blk = blockByUid.get(u.uid);
    if (!blk) return u;
    const identity = mergeUserIdentityWithBlock(
      {
        fullName: u.fullName,
        villageName: u.villageName,
        farmerGroup: u.farmerGroup,
      },
      blk
    );
    return {
      ...u,
      fullName: identity.fullName,
      villageName: identity.villageName,
      farmerGroup: identity.farmerGroup,
    };
  });

  for (const [ownerUid, blk] of blockByUid.entries()) {
    if (seenUids.has(ownerUid)) continue;
    const identity = mergeUserIdentityWithBlock({}, blk);
    merged.push({
      uid: ownerUid,
      displayName: identity.fullName || 'Pengguna Lama',
      email: null,
      role: 'farmer',
      approvalStatus: 'pending',
      fullName: identity.fullName,
      villageName: identity.villageName,
      farmerGroup: identity.farmerGroup,
      updatedAtIso: blk.updatedAtIso,
      approvedBy: null,
      approvedAtIso: null,
      rejectionReason: null,
      isLegacyMissingStatus: true,
    });
  }

  return sortUsersForApprovalQueue(merged);
}

export function extractIdentityFromLocalFarmState(
  rawJson: string | null | undefined,
  uid: string
): ApplicantRecognitionInput {
  if (!rawJson) return {};
  try {
    const parsed = JSON.parse(rawJson) as {
      blocks?: Array<{
        ownerUid?: string;
        farmer_name?: string;
        village_name?: string;
        farmer_group_code?: string;
      }>;
    };
    const blocks = Array.isArray(parsed.blocks) ? parsed.blocks : [];
    const matching = blocks.find((b) => !b.ownerUid || b.ownerUid === uid) ?? blocks[0];
    if (!matching) return {};
    return {
      fullName: cleanNonEmptyText(matching.farmer_name, 120),
      villageName: cleanNonEmptyText(matching.village_name, 120),
      farmerGroup: cleanNonEmptyText(matching.farmer_group_code, 100),
    };
  } catch {
    return {};
  }
}

export interface ApprovalGateDecision {
  shouldSignOut: boolean;
  allowAppAccess: boolean;
  attachApprovalListener: boolean;
  nextApprovalStatus: UserApprovalStatus;
}

export function evaluateApprovalGateTransition(params: {
  isEmailVerified: boolean;
  isAdmin: boolean;
  approvalStatus: unknown;
}): ApprovalGateDecision {
  if (!params.isEmailVerified) {
    return {
      shouldSignOut: true,
      allowAppAccess: false,
      attachApprovalListener: false,
      nextApprovalStatus: 'pending',
    };
  }
  if (params.isAdmin) {
    return {
      shouldSignOut: false,
      allowAppAccess: true,
      attachApprovalListener: false,
      nextApprovalStatus: 'approved',
    };
  }
  const resolved = resolveEffectiveApprovalStatus(params.approvalStatus, false);
  return {
    shouldSignOut: false,
    allowAppAccess: resolved === 'approved',
    attachApprovalListener: true,
    nextApprovalStatus: resolved,
  };
}


