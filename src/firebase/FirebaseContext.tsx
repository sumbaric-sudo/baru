import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  auth,
  createGoogleAuthProvider,
  db,
  testConnection,
} from './firebaseApp';
import {
  handleFirestoreError,
  isOfflineOrNetworkFirestoreError,
  OperationType,
} from './firestoreErrors';
import {
  DELETED_ACCOUNT_BAN_NOTICE,
  evaluateApprovalGateTransition,
  extractIdentityFromLocalFarmState,
  resolveEffectiveApprovalStatus,
  sanitizeApplicantProfileInput,
  type ApplicantRecognitionInput,
  type UserApprovalStatus,
} from '../utils/approvalUtils';

export interface ApplicantProfileState {
  fullName: string;
  villageName: string;
  farmerGroup: string;
  rejectionReason: string;
}

export interface ApprovalGateNotice {
  status: 'pending' | 'rejected' | 'suspended' | 'unverified_email';
  email: string;
  displayName: string;
  fullName: string;
  villageName: string;
  farmerGroup: string;
  rejectionReason: string;
  identityUpdated?: boolean;
}

function toGateNoticeStatus(
  status: UserApprovalStatus
): 'pending' | 'rejected' | 'suspended' {
  if (status === 'rejected') return 'rejected';
  if (status === 'suspended') return 'suspended';
  return 'pending';
}

const EMPTY_APPLICANT_PROFILE: ApplicantProfileState = {
  fullName: '',
  villageName: '',
  farmerGroup: '',
  rejectionReason: '',
};

const APPROVAL_CACHE_PREFIX = 'bps_approval_v1_';
const FARM_CACHE_PREFIX = 'buku_pintar_sawit_dss_v2_';

function readCachedApprovedFlag(uid: string): boolean {
  if (typeof window === 'undefined' || !uid) return false;
  try {
    return window.localStorage.getItem(`${APPROVAL_CACHE_PREFIX}${uid}`) === 'approved';
  } catch {
    return false;
  }
}

function writeCachedApprovedFlag(uid: string, approved: boolean): void {
  if (typeof window === 'undefined' || !uid) return;
  try {
    const key = `${APPROVAL_CACHE_PREFIX}${uid}`;
    if (approved) {
      window.localStorage.setItem(key, 'approved');
    } else {
      window.localStorage.removeItem(key);
    }
  } catch {
    // ignore storage errors
  }
}

function clearDeletedAccountLocalCaches(uid: string): void {
  writeCachedApprovedFlag(uid, false);
  if (typeof window === 'undefined' || !uid) return;
  const keys = [
    `${FARM_CACHE_PREFIX}${uid}`,
    `bps_location_configured_v1_${uid}`,
    `bps_custom_kiosk_sack_prices_v1_${uid}`,
    `bps_coop_feed_v1_${uid}`,
    `bps_member_dues_v1_${uid}`,
    `bps_coop_outbox_v1_${uid}`,
  ];
  for (const key of keys) {
    try {
      window.localStorage.removeItem(key);
    } catch {
      // ignore storage errors
    }
  }
}

function readLocalFarmIdentity(uid: string): ApplicantRecognitionInput {
  if (typeof window === 'undefined' || !uid) return {};
  try {
    const raw = window.localStorage.getItem(`${FARM_CACHE_PREFIX}${uid}`);
    return extractIdentityFromLocalFarmState(raw, uid);
  } catch {
    return {};
  }
}

function extractApplicantProfile(data: Record<string, unknown> | undefined): ApplicantProfileState {
  if (!data) return EMPTY_APPLICANT_PROFILE;
  return {
    fullName: typeof data.fullName === 'string' ? data.fullName : '',
    villageName: typeof data.villageName === 'string' ? data.villageName : '',
    farmerGroup: typeof data.farmerGroup === 'string' ? data.farmerGroup : '',
    rejectionReason: typeof data.rejectionReason === 'string' ? data.rejectionReason : '',
  };
}

function pickMergedRecognition(
  draft: ApplicantRecognitionInput | null,
  existing: ApplicantProfileState,
  localFallback: ApplicantRecognitionInput
): {
  fullName: string | null;
  villageName: string | null;
  farmerGroup: string | null;
  hasDraftInput: boolean;
} {
  const sanitizedDraft = sanitizeApplicantProfileInput(draft ?? {});
  const sanitizedLocal = sanitizeApplicantProfileInput(localFallback);
  const existingFullName = existing.fullName.trim() ? existing.fullName.trim().slice(0, 120) : null;
  const existingVillage = existing.villageName.trim() ? existing.villageName.trim().slice(0, 120) : null;
  const existingGroup = existing.farmerGroup.trim() ? existing.farmerGroup.trim().slice(0, 100) : null;

  const hasDraftInput = Boolean(
    sanitizedDraft.fullName || sanitizedDraft.villageName || sanitizedDraft.farmerGroup
  );

  return {
    fullName: sanitizedDraft.fullName ?? existingFullName ?? sanitizedLocal.fullName,
    villageName: sanitizedDraft.villageName ?? existingVillage ?? sanitizedLocal.villageName,
    farmerGroup: sanitizedDraft.farmerGroup ?? existingGroup ?? sanitizedLocal.farmerGroup,
    hasDraftInput,
  };
}

export type SwitchAccountResult =
  | {
      status: 'switched';
      uid: string;
      email: string | null;
      displayName: string | null;
    }
  | {
      status: 'same_account';
      uid: string;
      email: string | null;
      displayName: string | null;
    }
  | { status: 'cancelled' }
  | { status: 'error'; message: string };

interface FirebaseContextValue {
  user: User | null;
  authReady: boolean;
  signingIn: boolean;
  isFirebaseAdmin: boolean;
  approvalStatus: UserApprovalStatus | null;
  approvalChecked: boolean;
  isApproved: boolean;
  applicantProfile: ApplicantProfileState;
  approvalGateNotice: ApprovalGateNotice | null;
  firestoreOnline: boolean;
  authError: string;
  clearAuthError: () => void;
  clearApprovalGateNotice: () => void;
  signInWithGoogle: (recognitionInput?: ApplicantRecognitionInput) => Promise<void>;
  switchGoogleAccount: () => Promise<SwitchAccountResult>;
  signOutFirebase: () => Promise<void>;
  updateApplicantProfile: (
    input: ApplicantRecognitionInput
  ) => Promise<{ ok: boolean; error?: string }>;
  refreshApprovalStatus: () => Promise<{
    status: UserApprovalStatus;
    online: boolean;
  }>;
}

const FirebaseContext = createContext<FirebaseContextValue | null>(null);

function formatAuthErrorMessage(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code)
      : '';

  if (code === 'auth/popup-closed-by-user') {
    return 'Jendela pendaftaran/masuk Google ditutup sebelum selesai. Silakan klik tombol lagi untuk melanjutkan.';
  }
  if (code === 'auth/popup-blocked') {
    return 'Pop-up browser diblokir. Izinkan pop-up untuk situs ini (atau buka langsung di Chrome/Safari jika di HP) lalu coba masuk lagi.';
  }
  if (code === 'auth/cancelled-popup-request') {
    return 'Permintaan masuk sebelumnya dibatalkan. Silakan coba klik kembali.';
  }
  if (code === 'auth/network-request-failed') {
    return 'Koneksi internet bermasalah saat menghubungi Google. Periksa jaringan Anda lalu coba lagi.';
  }

  const rawMsg = err instanceof Error ? err.message : '';
  if (rawMsg.toLowerCase().includes('invalid_request')) {
    return 'Permintaan otorisasi Google ditolak (Error 400: invalid_request). Silakan klik Keluar Akun terlebih dahulu lalu masuk ulang dengan akun tujuan, atau coba di mode Incognito.';
  }

  return err instanceof Error ? err.message : 'Gagal masuk menggunakan akun Google.';
}

export const FirebaseProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [isFirebaseAdmin, setIsFirebaseAdmin] = useState(false);
  const [approvalStatus, setApprovalStatus] = useState<UserApprovalStatus | null>(null);
  const [approvalChecked, setApprovalChecked] = useState(false);
  const [applicantProfile, setApplicantProfile] = useState<ApplicantProfileState>(
    EMPTY_APPLICANT_PROFILE
  );
  const [approvalGateNotice, setApprovalGateNotice] = useState<ApprovalGateNotice | null>(null);
  const [firestoreOnline, setFirestoreOnline] = useState(true);
  const [authError, setAuthError] = useState('');

  const authSeqRef = useRef(0);
  const adminRef = useRef(false);
  adminRef.current = isFirebaseAdmin;
  const pendingDraftRecognitionRef = useRef<ApplicantRecognitionInput | null>(null);
  const autoSigningOutRef = useRef(false);
  const manualSignInRef = useRef(false);

  useEffect(() => {
    void testConnection().then((ok) => setFirestoreOnline(ok));

    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      const seq = ++authSeqRef.current;

      // Synchronously clear prior user/admin privileges before any async work or snapshot runs
      adminRef.current = false;
      setIsFirebaseAdmin(false);
      setApprovalChecked(false);
      setApprovalStatus(null);
      setApplicantProfile(EMPTY_APPLICANT_PROFILE);
      setUser(nextUser);

      if (!nextUser) {
        if (autoSigningOutRef.current) {
          autoSigningOutRef.current = false;
        }
        manualSignInRef.current = false;
        setAuthReady(true);
        return;
      }

      const wasManualSignIn = manualSignInRef.current;
      manualSignInRef.current = false;

      const kickOutUnapprovedUser = async (notice: ApprovalGateNotice) => {
        if (authSeqRef.current !== seq) return;
        writeCachedApprovedFlag(nextUser.uid, false);
        adminRef.current = false;
        setIsFirebaseAdmin(false);
        setApprovalStatus(
          notice.status === 'unverified_email' ? 'pending' : notice.status
        );
        setApprovalChecked(false);
        setApprovalGateNotice(notice);
        autoSigningOutRef.current = true;
        setAuthReady(true);
        try {
          await signOut(auth);
        } catch {
          // If signOut fails unexpectedly, still clear state so gate keeps user blocked
          if (authSeqRef.current === seq) {
            autoSigningOutRef.current = false;
            setUser(null);
          }
        }
      };

      try {
        setAuthError('');

        if (!nextUser.emailVerified) {
          await kickOutUnapprovedUser({
            status: 'unverified_email',
            email: nextUser.email || '',
            displayName: nextUser.displayName || nextUser.email || 'Akun Google',
            fullName: '',
            villageName: '',
            farmerGroup: '',
            rejectionReason: '',
          });
          return;
        }

        let adminRegistryExists = false;
        try {
          const adminSnap = await getDocFromServer(doc(db, 'admins', nextUser.uid));
          adminRegistryExists = adminSnap.exists();
        } catch (err) {
          if (isOfflineOrNetworkFirestoreError(err)) {
            setFirestoreOnline(false);
          } else {
            console.warn('Admin check notice:', err);
          }
        }
        if (authSeqRef.current !== seq) return;

        const normalizedEmail = nextUser.email ? nextUser.email.slice(0, 200) : null;
        const displayName =
          (nextUser.displayName || nextUser.email || 'Petani Sawit')
            .trim()
            .slice(0, 120) || 'Petani Sawit';
        const userDocRef = doc(db, 'users', nextUser.uid);

        const draftInput = pendingDraftRecognitionRef.current;
        pendingDraftRecognitionRef.current = null;
        const localFarmIdentity = readLocalFarmIdentity(nextUser.uid);

        let resolvedAdmin = adminRegistryExists;
        let resolvedStatus: UserApprovalStatus = resolvedAdmin ? 'approved' : 'pending';
        let finalProfile: ApplicantProfileState = EMPTY_APPLICANT_PROFILE;
        let identityUpdated = false;
        let needsPrivateEmailSync = Boolean(normalizedEmail);

        try {
          const snap = await getDocFromServer(userDocRef);
          if (authSeqRef.current !== seq) return;

          // Only attempt one-time /admins/{uid} self-registration when existing profile
          // is already marked as researcher, avoiding noisy permission-denied console logs
          // on every brand-new farmer signup.
          if (
            !resolvedAdmin &&
            normalizedEmail &&
            snap.exists() &&
            snap.data()?.role === 'researcher'
          ) {
            try {
              await setDoc(doc(db, 'admins', nextUser.uid), {
                uid: nextUser.uid,
                email: normalizedEmail,
                grantedBy: nextUser.uid,
                createdAt: serverTimestamp(),
              });
              adminRegistryExists = true;
              resolvedAdmin = true;
            } catch {
              // Non-admin user: rule denies cleanly without granting privilege
            }
          }
          if (authSeqRef.current !== seq) return;

          adminRef.current = resolvedAdmin;
          setIsFirebaseAdmin(resolvedAdmin);

          if (!snap.exists()) {
            resolvedStatus = resolvedAdmin ? 'approved' : 'pending';
            const merged = pickMergedRecognition(
              draftInput,
              EMPTY_APPLICANT_PROFILE,
              localFarmIdentity
            );
            identityUpdated = merged.hasDraftInput;

            await setDoc(userDocRef, {
              uid: nextUser.uid,
              displayName,
              ...(normalizedEmail ? { email: normalizedEmail } : {}),
              role: resolvedAdmin ? 'researcher' : 'farmer',
              approvalStatus: resolvedStatus,
              ...(merged.fullName ? { fullName: merged.fullName } : {}),
              ...(merged.villageName ? { villageName: merged.villageName } : {}),
              ...(merged.farmerGroup ? { farmerGroup: merged.farmerGroup } : {}),
              ...(resolvedAdmin
                ? { approvedBy: nextUser.uid, approvedAt: serverTimestamp() }
                : {}),
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });

            finalProfile = {
              fullName: merged.fullName ?? '',
              villageName: merged.villageName ?? '',
              farmerGroup: merged.farmerGroup ?? '',
              rejectionReason: '',
            };
          } else {
            const data = snap.data() as Record<string, unknown>;
            const existingProfile = extractApplicantProfile(data);
            const existingEmail = typeof data?.email === 'string' ? data.email : null;
            const needsEmailSync = Boolean(normalizedEmail && existingEmail !== normalizedEmail);
            needsPrivateEmailSync = needsEmailSync;

            resolvedStatus = resolveEffectiveApprovalStatus(
              data?.approvalStatus,
              resolvedAdmin
            );
            const merged = pickMergedRecognition(draftInput, existingProfile, localFarmIdentity);
            identityUpdated = merged.hasDraftInput;

            finalProfile = {
              fullName: merged.fullName ?? '',
              villageName: merged.villageName ?? '',
              farmerGroup: merged.farmerGroup ?? '',
              rejectionReason: existingProfile.rejectionReason,
            };

            const needsIdentityUpdate =
              (merged.fullName ?? '') !== existingProfile.fullName ||
              (merged.villageName ?? '') !== existingProfile.villageName ||
              (merged.farmerGroup ?? '') !== existingProfile.farmerGroup;

            if (
              resolvedAdmin &&
              (data?.approvalStatus !== 'approved' || data?.role !== 'researcher' || needsEmailSync)
            ) {
              await updateDoc(userDocRef, {
                displayName,
                ...(normalizedEmail ? { email: normalizedEmail } : {}),
                role: 'researcher',
                approvalStatus: 'approved',
                approvedBy: nextUser.uid,
                approvedAt: serverTimestamp(),
                rejectionReason: null,
                ...(needsIdentityUpdate
                  ? {
                      fullName: merged.fullName,
                      villageName: merged.villageName,
                      farmerGroup: merged.farmerGroup,
                    }
                  : {}),
                updatedAt: serverTimestamp(),
              });
            } else if (!resolvedAdmin && !('approvalStatus' in data)) {
              // Force existing legacy non-admin accounts into explicit 'pending' queue & sync identity
              await updateDoc(userDocRef, {
                displayName,
                ...(normalizedEmail ? { email: normalizedEmail } : {}),
                approvalStatus: 'pending',
                ...(merged.fullName ? { fullName: merged.fullName } : {}),
                ...(merged.villageName ? { villageName: merged.villageName } : {}),
                ...(merged.farmerGroup ? { farmerGroup: merged.farmerGroup } : {}),
                updatedAt: serverTimestamp(),
              });
            } else if (data?.displayName !== displayName || needsIdentityUpdate || needsEmailSync) {
              await updateDoc(userDocRef, {
                displayName,
                ...(needsEmailSync && normalizedEmail ? { email: normalizedEmail } : {}),
                ...(needsIdentityUpdate
                  ? {
                      fullName: merged.fullName,
                      villageName: merged.villageName,
                      farmerGroup: merged.farmerGroup,
                    }
                  : {}),
                updatedAt: serverTimestamp(),
              });
            }
          }

          if (authSeqRef.current !== seq) return;
          setFirestoreOnline(true);
        } catch (err) {
          if (authSeqRef.current !== seq) return;
          if (isOfflineOrNetworkFirestoreError(err)) {
            setFirestoreOnline(false);
            if (!resolvedAdmin) {
              // Fresh login requires server check; existing cached session only stays approved if previously approved
              const offlineApproved = !wasManualSignIn && readCachedApprovedFlag(nextUser.uid);
              resolvedStatus = offlineApproved ? 'approved' : 'pending';
            }
          } else {
            handleFirestoreError(err, OperationType.WRITE, `users/${nextUser.uid}`);
          }
        }

        if (authSeqRef.current !== seq) return;

        // Keep legacy /private/info in sync ONLY when creating or updating email (zero extra read on steady logins)
        if (normalizedEmail && needsPrivateEmailSync) {
          const privateRef = doc(db, 'users', nextUser.uid, 'private', 'info');
          try {
            const pSnap = await getDocFromServer(privateRef);
            if (authSeqRef.current !== seq) return;
            if (!pSnap.exists()) {
              await setDoc(privateRef, {
                uid: nextUser.uid,
                email: normalizedEmail,
                updatedAt: serverTimestamp(),
              });
            } else if (pSnap.data()?.email !== normalizedEmail) {
              await updateDoc(privateRef, {
                email: normalizedEmail,
                updatedAt: serverTimestamp(),
              });
            }
          } catch (err) {
            if (authSeqRef.current !== seq) return;
            if (isOfflineOrNetworkFirestoreError(err)) {
              setFirestoreOnline(false);
            } else {
              handleFirestoreError(
                err,
                OperationType.WRITE,
                `users/${nextUser.uid}/private/info`
              );
            }
          }
        }

        if (authSeqRef.current !== seq) return;

        const gateDecision = evaluateApprovalGateTransition({
          isEmailVerified: nextUser.emailVerified,
          isAdmin: resolvedAdmin,
          approvalStatus: resolvedStatus,
        });

        if (gateDecision.shouldSignOut) {
          await kickOutUnapprovedUser({
            status: 'unverified_email',
            email: nextUser.email || '',
            displayName,
            fullName: finalProfile.fullName,
            villageName: finalProfile.villageName,
            farmerGroup: finalProfile.farmerGroup,
            rejectionReason: finalProfile.rejectionReason,
            identityUpdated,
          });
          return;
        }

        if (!gateDecision.allowAppAccess) {
          // Keep verified user signed in while locked on AuthGateView so real-time onSnapshot
          // auto-advances straight to Step 2 as soon as Admin approves—without re-login!
          writeCachedApprovedFlag(nextUser.uid, false);
          adminRef.current = false;
          setIsFirebaseAdmin(false);
          setApplicantProfile(finalProfile);
          setApprovalStatus(gateDecision.nextApprovalStatus);
          setApprovalChecked(true);
          setApprovalGateNotice({
            status: toGateNoticeStatus(gateDecision.nextApprovalStatus),
            email: nextUser.email || '',
            displayName,
            fullName: finalProfile.fullName,
            villageName: finalProfile.villageName,
            farmerGroup: finalProfile.farmerGroup,
            rejectionReason: finalProfile.rejectionReason,
            identityUpdated,
          });
          return;
        }

        // Approved user or Admin
        setApprovalGateNotice(null);
        setApplicantProfile(finalProfile);
        setApprovalStatus('approved');
        setApprovalChecked(true);
        writeCachedApprovedFlag(nextUser.uid, true);
      } catch (err) {
        if (authSeqRef.current !== seq) return;
        const message =
          err instanceof Error ? err.message : 'Gagal menyiapkan profil akun Google Anda.';
        setAuthError(message);
        if (!adminRef.current) {
          writeCachedApprovedFlag(nextUser.uid, false);
          setApprovalChecked(false);
          autoSigningOutRef.current = true;
          try {
            await signOut(auth);
          } catch {
            if (authSeqRef.current === seq) {
              autoSigningOutRef.current = false;
              setUser(null);
            }
          }
        }
      } finally {
        if (authSeqRef.current === seq) {
          setAuthReady(true);
        }
      }
    });

    return unsubscribe;
  }, []);

  // Real-time 1-doc listener for verified non-admin sessions (waiting AND approved):
  // auto-advances waiting users straight into Step 2 upon Admin approval without re-login,
  // and immediately locks out active users if access is revoked.
  useEffect(() => {
    if (
      !authReady ||
      !user ||
      !user.emailVerified ||
      !approvalChecked ||
      isFirebaseAdmin
    ) {
      return;
    }

    const uid = user.uid;
    const userDocRef = doc(db, 'users', uid);

    const unsubscribe = onSnapshot(
      userDocRef,
      (snap) => {
        if (!snap.exists()) {
          clearDeletedAccountLocalCaches(uid);
          setApprovalStatus('rejected');
          setApprovalChecked(false);
          setApplicantProfile(EMPTY_APPLICANT_PROFILE);
          setApprovalGateNotice({
            status: 'rejected',
            email: user.email || '',
            displayName: user.displayName || user.email || 'Pengguna Google',
            fullName: '',
            villageName: '',
            farmerGroup: '',
            rejectionReason: DELETED_ACCOUNT_BAN_NOTICE,
          });
          autoSigningOutRef.current = true;
          void signOut(auth).catch(() => {
            autoSigningOutRef.current = false;
            setUser(null);
          });
          return;
        }

        const data = snap.data() as Record<string, unknown>;
        const resolved = resolveEffectiveApprovalStatus(data?.approvalStatus, adminRef.current);
        const profile = extractApplicantProfile(data);
        setApplicantProfile(profile);
        setFirestoreOnline(true);

        if (resolved === 'approved') {
          writeCachedApprovedFlag(uid, true);
          setApprovalStatus('approved');
          setApprovalChecked(true);
          setApprovalGateNotice(null);
        } else {
          writeCachedApprovedFlag(uid, false);
          setApprovalStatus(resolved);
          setApprovalChecked(true);
          setApprovalGateNotice((prev) => ({
            status: toGateNoticeStatus(resolved),
            email: user.email || '',
            displayName: user.displayName || user.email || 'Pengguna Google',
            fullName: profile.fullName,
            villageName: profile.villageName,
            farmerGroup: profile.farmerGroup,
            rejectionReason: profile.rejectionReason,
            identityUpdated: prev?.identityUpdated,
          }));
        }
      },
      (err) => {
        if (isOfflineOrNetworkFirestoreError(err)) {
          setFirestoreOnline(false);
          return;
        }
        console.warn('User profile listener notice:', err);
        setAuthError(
          err instanceof Error ? err.message : 'Koneksi pemantauan status persetujuan terganggu.'
        );
      }
    );

    return unsubscribe;
  }, [authReady, user, approvalChecked, isFirebaseAdmin]);

  // Real-time 1-doc listener on /admins/{uid} (owner get is allowed by firestore.rules with zero errors):
  // instantly promotes or demotes online users without requiring a page reload.
  useEffect(() => {
    if (!authReady || !user || !user.emailVerified) {
      return;
    }

    const uid = user.uid;
    const adminDocRef = doc(db, 'admins', uid);
    const unsubscribe = onSnapshot(
      adminDocRef,
      (snap) => {
        const hasAdminDoc = snap.exists();
        if (hasAdminDoc && !adminRef.current) {
          adminRef.current = true;
          setIsFirebaseAdmin(true);
          setApprovalStatus('approved');
          setApprovalChecked(true);
          setApprovalGateNotice(null);
          writeCachedApprovedFlag(uid, true);
        } else if (!hasAdminDoc && adminRef.current) {
          // Verify whether user is still a bootstrap owner before revoking admin UI
          void getDocFromServer(doc(db, 'users', uid))
            .then((userSnap) => {
              const userData = userSnap.exists()
                ? (userSnap.data() as Record<string, unknown>)
                : undefined;
              const stillResearcher = userData?.role === 'researcher';
              if (!stillResearcher) {
                adminRef.current = false;
                setIsFirebaseAdmin(false);
                const nextStatus = resolveEffectiveApprovalStatus(
                  userData?.approvalStatus,
                  false
                );
                setApprovalStatus(nextStatus);
                writeCachedApprovedFlag(uid, nextStatus === 'approved');
                if (nextStatus !== 'approved') {
                  const profile = extractApplicantProfile(userData);
                  setApplicantProfile(profile);
                  setApprovalGateNotice({
                    status: toGateNoticeStatus(nextStatus),
                    email: user.email || '',
                    displayName: user.displayName || user.email || 'Pengguna Google',
                    fullName: profile.fullName,
                    villageName: profile.villageName,
                    farmerGroup: profile.farmerGroup,
                    rejectionReason: profile.rejectionReason,
                  });
                }
              }
            })
            .catch(() => {
              // Keep current UI state on transient offline errors
            });
        }
      },
      (err) => {
        if (isOfflineOrNetworkFirestoreError(err)) {
          setFirestoreOnline(false);
        }
      }
    );

    return unsubscribe;
  }, [authReady, user]);

  const updateApplicantProfile = useCallback(
    async (input: ApplicantRecognitionInput): Promise<{ ok: boolean; error?: string }> => {
      if (!user || !user.emailVerified) {
        return { ok: false, error: 'Akun Google terverifikasi diperlukan.' };
      }
      const sanitized = sanitizeApplicantProfileInput(input);
      const userDocRef = doc(db, 'users', user.uid);
      try {
        await updateDoc(userDocRef, {
          fullName: sanitized.fullName,
          villageName: sanitized.villageName,
          farmerGroup: sanitized.farmerGroup,
          updatedAt: serverTimestamp(),
        });
        const nextFullName = sanitized.fullName ?? '';
        const nextVillage = sanitized.villageName ?? '';
        const nextGroup = sanitized.farmerGroup ?? '';
        setApplicantProfile((prev) => ({
          ...prev,
          fullName: nextFullName,
          villageName: nextVillage,
          farmerGroup: nextGroup,
        }));
        setApprovalGateNotice((prev) =>
          prev
            ? {
                ...prev,
                fullName: nextFullName,
                villageName: nextVillage,
                farmerGroup: nextGroup,
                identityUpdated: true,
              }
            : prev
        );
        setFirestoreOnline(true);
        return { ok: true };
      } catch (err) {
        if (isOfflineOrNetworkFirestoreError(err)) {
          setFirestoreOnline(false);
          return {
            ok: false,
            error:
              'Perangkat sedang offline. Sambungkan internet sebentar untuk mengirim data pengenalan ke Admin.',
          };
        }
        return {
          ok: false,
          error:
            err instanceof Error
              ? err.message
              : 'Gagal menyimpan data pengenalan ke server.',
        };
      }
    },
    [user]
  );

  const refreshApprovalStatus = useCallback(async (): Promise<{
    status: UserApprovalStatus;
    online: boolean;
  }> => {
    if (!user || !user.emailVerified) {
      return { status: 'pending', online: firestoreOnline };
    }
    if (isFirebaseAdmin) {
      return { status: 'approved', online: true };
    }
    const userDocRef = doc(db, 'users', user.uid);
    try {
      const snap = await getDocFromServer(userDocRef);
      if (!snap.exists()) {
        return { status: 'pending', online: true };
      }
      const data = snap.data() as Record<string, unknown>;
      const resolved = resolveEffectiveApprovalStatus(data?.approvalStatus, adminRef.current);
      const profile = extractApplicantProfile(data);
      setApplicantProfile(profile);
      setApprovalStatus(resolved);
      setApprovalChecked(true);
      writeCachedApprovedFlag(user.uid, resolved === 'approved');
      if (resolved === 'approved') {
        setApprovalGateNotice(null);
      } else {
        setApprovalGateNotice((prev) => ({
          status: toGateNoticeStatus(resolved),
          email: user.email || '',
          displayName: user.displayName || user.email || 'Pengguna Google',
          fullName: profile.fullName,
          villageName: profile.villageName,
          farmerGroup: profile.farmerGroup,
          rejectionReason: profile.rejectionReason,
          identityUpdated: prev?.identityUpdated,
        }));
      }
      setFirestoreOnline(true);
      return { status: resolved, online: true };
    } catch (err) {
      if (isOfflineOrNetworkFirestoreError(err)) {
        setFirestoreOnline(false);
      } else {
        console.warn('refreshApprovalStatus failed:', err);
      }
      return {
        status: approvalStatus ?? (readCachedApprovedFlag(user.uid) ? 'approved' : 'pending'),
        online: false,
      };
    }
  }, [user, isFirebaseAdmin, firestoreOnline, approvalStatus]);

  // Backup auto-sync when mobile/desktop browser returns from background or regains network
  const lastFocusRefreshRef = useRef(0);
  useEffect(() => {
    if (
      !authReady ||
      !user ||
      !user.emailVerified ||
      !approvalChecked ||
      isFirebaseAdmin ||
      approvalStatus === 'approved'
    ) {
      return;
    }

    const triggerCheck = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      const now = Date.now();
      if (now - lastFocusRefreshRef.current < 4000) return;
      lastFocusRefreshRef.current = now;
      void refreshApprovalStatus();
    };

    window.addEventListener('focus', triggerCheck);
    window.addEventListener('online', triggerCheck);
    document.addEventListener('visibilitychange', triggerCheck);
    return () => {
      window.removeEventListener('focus', triggerCheck);
      window.removeEventListener('online', triggerCheck);
      document.removeEventListener('visibilitychange', triggerCheck);
    };
  }, [
    authReady,
    user,
    approvalChecked,
    isFirebaseAdmin,
    approvalStatus,
    refreshApprovalStatus,
  ]);

  const signInWithGoogle = useCallback(async (recognitionInput?: ApplicantRecognitionInput) => {
    setAuthError('');
    setSigningIn(true);
    pendingDraftRecognitionRef.current = recognitionInput ?? null;
    manualSignInRef.current = true;
    try {
      await signInWithPopup(auth, createGoogleAuthProvider());
    } catch (err) {
      pendingDraftRecognitionRef.current = null;
      manualSignInRef.current = false;
      setAuthError(formatAuthErrorMessage(err));
    } finally {
      setSigningIn(false);
    }
  }, []);

  const switchGoogleAccount = useCallback(async (): Promise<SwitchAccountResult> => {
    const prevUid = auth.currentUser?.uid ?? null;
    setAuthError('');
    setSigningIn(true);
    pendingDraftRecognitionRef.current = null;
    manualSignInRef.current = true;
    try {
      const cred = await signInWithPopup(auth, createGoogleAuthProvider());
      if (cred.user.uid === prevUid) {
        if (!adminRef.current) {
          await refreshApprovalStatus();
        }
        return {
          status: 'same_account',
          uid: cred.user.uid,
          email: cred.user.email,
          displayName: cred.user.displayName,
        };
      }
      return {
        status: 'switched',
        uid: cred.user.uid,
        email: cred.user.email,
        displayName: cred.user.displayName,
      };
    } catch (err) {
      manualSignInRef.current = false;
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return { status: 'cancelled' };
      }
      const message = formatAuthErrorMessage(err);
      setAuthError(message);
      return { status: 'error', message };
    } finally {
      setSigningIn(false);
    }
  }, [refreshApprovalStatus]);

  const signOutFirebase = useCallback(async () => {
    setAuthError('');
    setApprovalGateNotice(null);
    pendingDraftRecognitionRef.current = null;
    autoSigningOutRef.current = false;
    adminRef.current = false;
    setIsFirebaseAdmin(false);
    setApprovalStatus(null);
    setApprovalChecked(false);
    setApplicantProfile(EMPTY_APPLICANT_PROFILE);
    try {
      await signOut(auth);
    } catch (err) {
      setAuthError(formatAuthErrorMessage(err));
    }
  }, []);

  const clearAuthError = useCallback(() => {
    setAuthError('');
  }, []);

  const clearApprovalGateNotice = useCallback(() => {
    setApprovalGateNotice(null);
  }, []);

  const isApproved = Boolean(
    approvalChecked && (isFirebaseAdmin || approvalStatus === 'approved')
  );

  return (
    <FirebaseContext.Provider
      value={{
        user,
        authReady,
        signingIn,
        isFirebaseAdmin,
        approvalStatus,
        approvalChecked,
        isApproved,
        applicantProfile,
        approvalGateNotice,
        firestoreOnline,
        authError,
        clearAuthError,
        clearApprovalGateNotice,
        signInWithGoogle,
        switchGoogleAccount,
        signOutFirebase,
        updateApplicantProfile,
        refreshApprovalStatus,
      }}
    >
      {children}
    </FirebaseContext.Provider>
  );
};

export function useFirebase(): FirebaseContextValue {
  const ctx = useContext(FirebaseContext);
  if (!ctx) {
    throw new Error('useFirebase must be used inside FirebaseProvider');
  }
  return ctx;
}
