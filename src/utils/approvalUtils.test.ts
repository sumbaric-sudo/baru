import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DELETED_ACCOUNT_BAN_NOTICE,
  PERMANENT_BAN_CONFIRM_WORD,
  PRESET_FARMER_GROUP_OPTIONS,
  PRESET_VILLAGE_OPTIONS,
  canAdminDeleteUserPermanently,
  canAdminManageAdminRole,
  canAdminMutateUserStatus,
  countApprovalStatuses,
  evaluateApprovalGateTransition,
  extractIdentityFromLocalFarmState,
  filterUsersForApprovalQueue,
  isPermanentBanConfirmationValid,
  mergeUserIdentityWithBlock,
  mergeUsersWithBlockIdentities,
  resolveEffectiveApprovalStatus,
  sanitizeApplicantProfileInput,
  sanitizeRejectionReason,
  sortUsersForApprovalQueue,
  type ManagedUserRecord,
} from './approvalUtils';

test('resolveEffectiveApprovalStatus enforces pending for new and legacy non-admin accounts', () => {
  assert.equal(resolveEffectiveApprovalStatus(undefined, false), 'pending');
  assert.equal(resolveEffectiveApprovalStatus(null, false), 'pending');
  assert.equal(resolveEffectiveApprovalStatus('', false), 'pending');
  assert.equal(resolveEffectiveApprovalStatus('unexpected', false), 'pending');
  assert.equal(resolveEffectiveApprovalStatus('pending', false), 'pending');
  assert.equal(resolveEffectiveApprovalStatus('suspended', false), 'suspended');
  assert.equal(resolveEffectiveApprovalStatus('rejected', false), 'rejected');
  assert.equal(resolveEffectiveApprovalStatus('approved', false), 'approved');

  // Admins bypass pending/suspended even when field is missing/suspended
  assert.equal(resolveEffectiveApprovalStatus(undefined, true), 'approved');
  assert.equal(resolveEffectiveApprovalStatus('pending', true), 'approved');
  assert.equal(resolveEffectiveApprovalStatus('suspended', true), 'approved');
});

test('sanitizeApplicantProfileInput allows optional blanks and bounds field lengths', () => {
  const empty = sanitizeApplicantProfileInput({
    fullName: '   ',
    villageName: '',
    farmerGroup: undefined,
  });
  assert.deepEqual(empty, {
    fullName: null,
    villageName: null,
    farmerGroup: null,
  });

  const oversized = sanitizeApplicantProfileInput({
    fullName: `  ${'A'.repeat(160)} `,
    villageName: `  ${'B'.repeat(160)} `,
    farmerGroup: `  ${'C'.repeat(150)} `,
  });
  assert.equal(oversized.fullName?.length, 120);
  assert.equal(oversized.villageName?.length, 120);
  assert.equal(oversized.farmerGroup?.length, 100);
});

test('sanitizeRejectionReason trims and caps at 240 chars', () => {
  assert.equal(sanitizeRejectionReason('   '), null);
  assert.equal(sanitizeRejectionReason(null), null);
  const capped = sanitizeRejectionReason(`  ${'X'.repeat(300)}  `);
  assert.equal(capped?.length, 240);
});

test('sortUsersForApprovalQueue prioritizes pending then rejected then approved newest first', () => {
  const users: ManagedUserRecord[] = [
    {
      uid: 'u1',
      displayName: 'Budi Approved',
      email: 'budi@example.com',
      role: 'farmer',
      approvalStatus: 'approved',
      updatedAtIso: '2026-12-06T09:00:00Z',
    },
    {
      uid: 'u2',
      displayName: 'Sari Pending Older',
      email: 'sari@example.com',
      role: 'farmer',
      approvalStatus: 'pending',
      updatedAtIso: '2026-12-05T08:00:00Z',
    },
    {
      uid: 'u3',
      displayName: 'Andi Rejected',
      email: 'andi@example.com',
      role: 'farmer',
      approvalStatus: 'rejected',
      updatedAtIso: '2026-12-06T08:00:00Z',
    },
    {
      uid: 'u4',
      displayName: 'Dedi Pending Newer',
      email: 'dedi@example.com',
      role: 'farmer',
      approvalStatus: 'pending',
      updatedAtIso: '2026-12-06T10:00:00Z',
    },
    {
      uid: 'u5',
      displayName: 'Tono Suspended',
      email: 'tono@example.com',
      role: 'farmer',
      approvalStatus: 'suspended',
      updatedAtIso: '2026-12-06T08:30:00Z',
    },
  ];

  const sorted = sortUsersForApprovalQueue(users);
  assert.deepEqual(
    sorted.map((u) => u.uid),
    ['u4', 'u2', 'u5', 'u3', 'u1']
  );
});

test('filterUsersForApprovalQueue searches Google name, email, full name, village, farmer group, and suspended filter', () => {
  const users: ManagedUserRecord[] = [
    {
      uid: 'u1',
      displayName: 'Akun Google 1',
      email: 'petani1@gmail.com',
      role: 'farmer',
      approvalStatus: 'pending',
      fullName: 'Hendra Wijaya',
      villageName: 'Desa Sukamaju',
      farmerGroup: 'KT Tunas Sawit',
    },
    {
      uid: 'u2',
      displayName: 'Akun Google 2',
      email: 'petani2@gmail.com',
      role: 'farmer',
      approvalStatus: 'approved',
      fullName: 'Rina Marlina',
      villageName: 'Desa Karya Bakti',
      farmerGroup: 'KT Makmur',
    },
    {
      uid: 'u3',
      displayName: 'Akun Google 3',
      email: 'petani3@gmail.com',
      role: 'farmer',
      approvalStatus: 'suspended',
      fullName: 'Yanto Keltan',
      villageName: 'Desa Sukamaju',
      farmerGroup: 'KT Tunas Sawit',
    },
  ];

  assert.equal(filterUsersForApprovalQueue(users, 'pending', '').length, 1);
  assert.equal(filterUsersForApprovalQueue(users, 'suspended', '')[0]?.uid, 'u3');
  assert.equal(filterUsersForApprovalQueue(users, 'ALL', 'sukamaju')[0]?.uid, 'u1');
  assert.equal(filterUsersForApprovalQueue(users, 'ALL', 'makmur')[0]?.uid, 'u2');
  assert.equal(filterUsersForApprovalQueue(users, 'ALL', 'petani1@gmail')[0]?.uid, 'u1');
  assert.deepEqual(countApprovalStatuses(users), {
    total: 3,
    pending: 1,
    approved: 1,
    suspended: 1,
    rejected: 0,
  });
});

test('canAdminMutateUserStatus blocks non-admins and self-mutation', () => {
  const target = { uid: 'user-1', role: 'farmer' as const };
  assert.equal(canAdminMutateUserStatus(false, 'admin-1', target), false);
  assert.equal(canAdminMutateUserStatus(true, 'user-1', target), false);
  assert.equal(canAdminMutateUserStatus(true, 'admin-1', target), true);
});

test('canAdminManageAdminRole enforces verified admin, non-self, approved status, and email presence', () => {
  const validTarget = {
    uid: 'user-2',
    approvalStatus: 'approved' as const,
    email: 'pengurus@gmail.com',
  };
  assert.equal(canAdminManageAdminRole(true, 'admin-1', validTarget), true);
  assert.equal(canAdminManageAdminRole(false, 'admin-1', validTarget), false);
  assert.equal(canAdminManageAdminRole(true, 'user-2', validTarget), false);
  assert.equal(
    canAdminManageAdminRole(true, 'admin-1', { ...validTarget, approvalStatus: 'pending' }),
    false
  );
  assert.equal(
    canAdminManageAdminRole(true, 'admin-1', { ...validTarget, email: null }),
    false
  );
  assert.equal(
    canAdminManageAdminRole(true, 'admin-1', { ...validTarget, email: '  ' }),
    false
  );
});

test('mergeUsersWithBlockIdentities backfills legacy user identity from blocks and preserves user overrides', () => {
  const users: ManagedUserRecord[] = [
    {
      uid: 'legacy-1',
      displayName: 'Brian Google',
      email: 'brian@gmail.com',
      role: 'farmer',
      approvalStatus: 'pending',
      isLegacyMissingStatus: true,
    },
    {
      uid: 'new-2',
      displayName: 'Siti Google',
      email: 'siti@gmail.com',
      role: 'farmer',
      approvalStatus: 'pending',
      fullName: 'Siti Aminah',
      villageName: 'Desa Baru',
      farmerGroup: 'KT Sawit Berkah',
    },
  ];

  const blocks = [
    {
      ownerUid: 'legacy-1',
      farmerName: 'Brian',
      villageName: 'cona',
      farmerGroup: 'MANDIRI-01',
      updatedAtIso: '2026-12-05T10:00:00Z',
    },
    {
      ownerUid: 'new-2',
      farmerName: 'Nama Lama',
      villageName: 'Desa Lama',
      farmerGroup: 'LAMA-01',
      updatedAtIso: '2026-12-01T10:00:00Z',
    },
    {
      ownerUid: 'orphan-legacy-3',
      farmerName: 'Pak Slamet',
      villageName: 'Desa Sejahtera',
      farmerGroup: 'KT Harapan',
      updatedAtIso: '2026-12-04T10:00:00Z',
    },
  ];

  const merged = mergeUsersWithBlockIdentities(users, blocks);
  const legacy = merged.find((u) => u.uid === 'legacy-1');
  assert.equal(legacy?.fullName, 'Brian');
  assert.equal(legacy?.villageName, 'cona');
  assert.equal(legacy?.farmerGroup, 'MANDIRI-01');

  const newer = merged.find((u) => u.uid === 'new-2');
  assert.equal(newer?.fullName, 'Siti Aminah');
  assert.equal(newer?.villageName, 'Desa Baru');
  assert.equal(newer?.farmerGroup, 'KT Sawit Berkah');

  const orphan = merged.find((u) => u.uid === 'orphan-legacy-3');
  assert.equal(orphan?.approvalStatus, 'pending');
  assert.equal(orphan?.fullName, 'Pak Slamet');
  assert.equal(orphan?.isLegacyMissingStatus, true);
});

test('mergeUserIdentityWithBlock and extractIdentityFromLocalFarmState handle missing/valid caches safely', () => {
  const fromLocal = extractIdentityFromLocalFarmState(
    JSON.stringify({
      blocks: [
        {
          ownerUid: 'u-123',
          farmer_name: '  Andi Wijaya ',
          village_name: ' Desa Maju ',
          farmer_group_code: ' KT-02 ',
        },
      ],
    }),
    'u-123'
  );
  assert.deepEqual(fromLocal, {
    fullName: 'Andi Wijaya',
    villageName: 'Desa Maju',
    farmerGroup: 'KT-02',
  });
  assert.deepEqual(extractIdentityFromLocalFarmState('not-json', 'u-123'), {});

  assert.deepEqual(
    mergeUserIdentityWithBlock({ fullName: 'Input Baru' }, { farmerName: 'Lama', villageName: 'Desa A' }),
    { fullName: 'Input Baru', villageName: 'Desa A' }
  );

  const sanitizedDash = sanitizeApplicantProfileInput({
    fullName: ' - ',
    villageName: '—',
    farmerGroup: 'KT Amanah',
  });
  assert.deepEqual(sanitizedDash, {
    fullName: null,
    villageName: null,
    farmerGroup: 'KT Amanah',
  });
  assert.deepEqual(
    mergeUserIdentityWithBlock({}, { farmerName: '-', villageName: 'Desa Baru', farmerGroup: '—' }),
    { villageName: 'Desa Baru' }
  );
});

test('evaluateApprovalGateTransition keeps verified pending/rejected users listening without sign-out and unlocks immediately upon approval', () => {
  assert.deepEqual(
    evaluateApprovalGateTransition({
      isEmailVerified: false,
      isAdmin: false,
      approvalStatus: 'pending',
    }),
    {
      shouldSignOut: true,
      allowAppAccess: false,
      attachApprovalListener: false,
      nextApprovalStatus: 'pending',
    }
  );

  assert.deepEqual(
    evaluateApprovalGateTransition({
      isEmailVerified: true,
      isAdmin: false,
      approvalStatus: 'pending',
    }),
    {
      shouldSignOut: false,
      allowAppAccess: false,
      attachApprovalListener: true,
      nextApprovalStatus: 'pending',
    }
  );

  assert.deepEqual(
    evaluateApprovalGateTransition({
      isEmailVerified: true,
      isAdmin: false,
      approvalStatus: 'suspended',
    }),
    {
      shouldSignOut: false,
      allowAppAccess: false,
      attachApprovalListener: true,
      nextApprovalStatus: 'suspended',
    }
  );

  assert.deepEqual(
    evaluateApprovalGateTransition({
      isEmailVerified: true,
      isAdmin: false,
      approvalStatus: 'rejected',
    }),
    {
      shouldSignOut: false,
      allowAppAccess: false,
      attachApprovalListener: true,
      nextApprovalStatus: 'rejected',
    }
  );

  assert.deepEqual(
    evaluateApprovalGateTransition({
      isEmailVerified: true,
      isAdmin: false,
      approvalStatus: 'approved',
    }),
    {
      shouldSignOut: false,
      allowAppAccess: true,
      attachApprovalListener: true,
      nextApprovalStatus: 'approved',
    }
  );

  assert.deepEqual(
    evaluateApprovalGateTransition({
      isEmailVerified: true,
      isAdmin: true,
      approvalStatus: 'pending',
    }),
    {
      shouldSignOut: false,
      allowAppAccess: true,
      attachApprovalListener: false,
      nextApprovalStatus: 'approved',
    }
  );
});

test('preset village and farmer group options match exact requested names', () => {
  assert.deepEqual([...PRESET_VILLAGE_OPTIONS], [
    'Kunangan Parik Rantang',
    'Kamang',
    'Lubuk Tarantang',
    'Padang Tarok',
  ]);
  assert.deepEqual([...PRESET_FARMER_GROUP_OPTIONS], ['Koperasi MHS']);
  assert.ok(DELETED_ACCOUNT_BAN_NOTICE.toLowerCase().includes('dihapus permanen'));
});

test('canAdminDeleteUserPermanently blocks non-admin, self, missing uid, and active admin targets', () => {
  assert.equal(canAdminDeleteUserPermanently(true, 'admin-1', { uid: 'farmer-1', isAdmin: false }), true);
  assert.equal(canAdminDeleteUserPermanently(false, 'admin-1', { uid: 'farmer-1', isAdmin: false }), false);
  assert.equal(canAdminDeleteUserPermanently(true, 'admin-1', { uid: 'admin-1', isAdmin: false }), false);
  assert.equal(canAdminDeleteUserPermanently(true, '', { uid: 'farmer-1', isAdmin: false }), false);
  assert.equal(canAdminDeleteUserPermanently(true, 'admin-1', { uid: 'admin-2', isAdmin: true }), false);
});

test('isPermanentBanConfirmationValid requires exact confirmation word ignoring case and whitespace', () => {
  assert.equal(PERMANENT_BAN_CONFIRM_WORD, 'HAPUS');
  assert.equal(isPermanentBanConfirmationValid('HAPUS'), true);
  assert.equal(isPermanentBanConfirmationValid('  hapus  '), true);
  assert.equal(isPermanentBanConfirmationValid('HAPUS SEKARANG'), false);
  assert.equal(isPermanentBanConfirmationValid(''), false);
});



