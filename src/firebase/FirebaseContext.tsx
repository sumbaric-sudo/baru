import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAILS,
  db,
  googleProvider,
  testConnection,
} from './firebaseApp';
import { handleFirestoreError, OperationType } from './firestoreErrors';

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
  firestoreOnline: boolean;
  authError: string;
  clearAuthError: () => void;
  signInWithGoogle: () => Promise<void>;
  switchGoogleAccount: () => Promise<SwitchAccountResult>;
  signOutFirebase: () => Promise<void>;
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
    return 'Pop-up browser diblokir. Mohon izinkan pop-up untuk situs ini lalu coba masuk lagi.';
  }
  if (code === 'auth/cancelled-popup-request') {
    return 'Permintaan masuk sebelumnya dibatalkan. Silakan coba klik kembali.';
  }
  if (code === 'auth/network-request-failed') {
    return 'Koneksi internet bermasalah saat menghubungi Google. Periksa jaringan Anda lalu coba lagi.';
  }

  return err instanceof Error ? err.message : 'Gagal masuk menggunakan akun Google.';
}

export const FirebaseProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [isFirebaseAdmin, setIsFirebaseAdmin] = useState(false);
  const [firestoreOnline, setFirestoreOnline] = useState(true);
  const [authError, setAuthError] = useState('');

  const authSeqRef = useRef(0);

  useEffect(() => {
    void testConnection().then((ok) => setFirestoreOnline(ok));

    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      const seq = ++authSeqRef.current;
      setUser(nextUser);
      if (!nextUser) {
        setIsFirebaseAdmin(false);
        setAuthReady(true);
        return;
      }

      try {
        setAuthError('');
        const emailLower = (nextUser.email ?? '').toLowerCase();
        const isBootstrapAdmin =
          Boolean(nextUser.emailVerified) && BOOTSTRAPPED_ADMIN_EMAILS.includes(emailLower);

        let adminRegistryExists = false;
        try {
          const adminSnap = await getDoc(doc(db, 'admins', nextUser.uid));
          adminRegistryExists = adminSnap.exists();
        } catch (err) {
          console.warn('Admin check notice:', err);
        }
        if (authSeqRef.current !== seq) return;

        const resolvedAdmin = isBootstrapAdmin || adminRegistryExists;
        setIsFirebaseAdmin(resolvedAdmin);

        // Ensure user profile + isolated private PII doc exist when email is verified
        if (nextUser.emailVerified) {
          const displayName =
            (nextUser.displayName || nextUser.email || 'Petani Sawit')
              .trim()
              .slice(0, 120) || 'Petani Sawit';
          const userDocRef = doc(db, 'users', nextUser.uid);
          try {
            const snap = await getDoc(userDocRef);
            if (authSeqRef.current !== seq) return;
            if (!snap.exists()) {
              await setDoc(userDocRef, {
                uid: nextUser.uid,
                displayName,
                role: resolvedAdmin ? 'researcher' : 'farmer',
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
            } else {
              await updateDoc(userDocRef, {
                displayName,
                updatedAt: serverTimestamp(),
              });
            }
          } catch (err) {
            if (authSeqRef.current !== seq) return;
            handleFirestoreError(err, OperationType.WRITE, `users/${nextUser.uid}`);
          }

          if (authSeqRef.current !== seq) return;

          if (nextUser.email) {
            const privateRef = doc(db, 'users', nextUser.uid, 'private', 'info');
            try {
              const pSnap = await getDoc(privateRef);
              if (authSeqRef.current !== seq) return;
              if (!pSnap.exists()) {
                await setDoc(privateRef, {
                  uid: nextUser.uid,
                  email: nextUser.email.slice(0, 200),
                  updatedAt: serverTimestamp(),
                });
              }
            } catch (err) {
              if (authSeqRef.current !== seq) return;
              handleFirestoreError(
                err,
                OperationType.WRITE,
                `users/${nextUser.uid}/private/info`
              );
            }
          }
        }
      } catch (err) {
        if (authSeqRef.current !== seq) return;
        setAuthError(
          err instanceof Error ? err.message : 'Gagal menyiapkan profil akun Google Anda.'
        );
      } finally {
        if (authSeqRef.current === seq) {
          setAuthReady(true);
        }
      }
    });

    return unsubscribe;
  }, []);

  const signInWithGoogle = useCallback(async () => {
    setAuthError('');
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(formatAuthErrorMessage(err));
    } finally {
      setSigningIn(false);
    }
  }, []);

  const switchGoogleAccount = useCallback(async (): Promise<SwitchAccountResult> => {
    const prevUid = auth.currentUser?.uid ?? null;
    setAuthError('');
    setSigningIn(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      if (cred.user.uid === prevUid) {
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
  }, []);

  const signOutFirebase = useCallback(async () => {
    setAuthError('');
    setIsFirebaseAdmin(false);
    await signOut(auth);
  }, []);

  const clearAuthError = useCallback(() => {
    setAuthError('');
  }, []);

  return (
    <FirebaseContext.Provider
      value={{
        user,
        authReady,
        signingIn,
        isFirebaseAdmin,
        firestoreOnline,
        authError,
        clearAuthError,
        signInWithGoogle,
        switchGoogleAccount,
        signOutFirebase,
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
