import {
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from './firebaseApp';
import { sanitizeDocId } from './blueprintValidation';
import {
  handleFirestoreError,
  isOfflineOrNetworkFirestoreError,
  OperationType,
} from './firestoreErrors';
import {
  getDefaultKioskSackPrices,
  sanitizeCustomKioskPricesMap,
  type CustomKioskPriceMap,
} from '../utils/customFertilizerPrices';

function getKioskPricesRef(uid: string) {
  const safeUid = sanitizeDocId(uid);
  return {
    ref: doc(db, 'users', safeUid, 'preferences', 'kiosk_prices'),
    path: `users/${safeUid}/preferences/kiosk_prices`,
    safeUid,
  };
}

export async function fetchCustomKioskPricesFromFirestore(
  uid: string
): Promise<CustomKioskPriceMap | null> {
  const { ref, path } = getKioskPricesRef(uid);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) return null;
    const data = snap.data();
    return sanitizeCustomKioskPricesMap(data?.prices, getDefaultKioskSackPrices());
  } catch (err) {
    if (isOfflineOrNetworkFirestoreError(err)) {
      return null;
    }
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function saveCustomKioskPricesToFirestore(
  uid: string,
  prices: CustomKioskPriceMap,
  updatedBy: string
): Promise<void> {
  const { ref, path, safeUid } = getKioskPricesRef(uid);
  const safePrices = sanitizeCustomKioskPricesMap(prices, getDefaultKioskSackPrices());
  const safeUpdatedBy = sanitizeDocId(updatedBy);

  try {
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        id: 'kiosk_prices',
        uid: safeUid,
        prices: safePrices,
        updated_by: safeUpdatedBy,
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        prices: safePrices,
        updated_by: safeUpdatedBy,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    if (isOfflineOrNetworkFirestoreError(err)) {
      throw err instanceof Error ? err : new Error(String(err));
    }
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export function subscribeCustomKioskPrices(
  uid: string,
  onData: (prices: CustomKioskPriceMap | null) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const { ref } = getKioskPricesRef(uid);
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      const data = snap.data();
      onData(sanitizeCustomKioskPricesMap(data?.prices, getDefaultKioskSackPrices()));
    },
    (err) => {
      if (isOfflineOrNetworkFirestoreError(err)) return;
      onError?.(err instanceof Error ? err : new Error(String(err)));
    }
  );
}
