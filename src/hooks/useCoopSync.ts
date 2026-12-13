import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  deleteCoopAnnouncementFromFirestore,
  fetchCoopAnnouncements,
  fetchCoopDuesByYear,
  fetchCoopSettings,
  readCachedCoopFeed,
  readCachedMemberDues,
  saveCoopAnnouncement,
  saveCoopSettings,
  subscribeCoopAnnouncements,
  subscribeCoopDuesByYear,
  subscribeCoopSettings,
  subscribeMemberCoopDues,
  upsertCoopDuesRecord,
  writeCachedCoopFeed,
  writeCachedMemberDues,
} from '../firebase/coopManagementSync';
import { isOfflineOrNetworkFirestoreError } from '../firebase/firestoreErrors';
import {
  saveCustomKioskPricesToFirestore,
  subscribeCustomKioskPrices,
} from '../firebase/preferencesSync';
import {
  applyPendingCoopAnnouncementsOverlay,
  applyPendingCoopDuesOverlay,
  enqueueCoopOutboxItem,
  makeCoopOutboxId,
  markCoopOutboxItemsSynced,
  readCoopOutbox,
  sortCoopOutboxForFlush,
  writeCoopOutbox,
  type CoopOutboxItem,
} from '../utils/coopOutbox';
import {
  getDefaultKioskSackPrices,
  loadCustomKioskSackPrices,
  resetCustomKioskSackPrices,
  saveCustomKioskSackPrices,
  type CustomKioskPriceMap,
} from '../utils/customFertilizerPrices';
import type {
  CoopAnnouncement,
  CoopDuesRecord,
  CoopSettings,
} from '../types/agronomy';

export interface UseCoopSyncParams {
  userUid: string | null;
  emailVerified: boolean;
  authReady: boolean;
  isApproved: boolean;
  isFirebaseAdmin: boolean;
  isOffline: boolean;
}

export function useCoopSync({
  userUid,
  emailVerified,
  authReady,
  isApproved,
  isFirebaseAdmin,
  isOffline,
}: UseCoopSyncParams) {
  const [duesYear, setDuesYear] = useState<number>(() => new Date().getFullYear());
  const [duesRecords, setDuesRecords] = useState<CoopDuesRecord[]>([]);
  const [duesLoading, setDuesLoading] = useState(false);
  const [duesError, setDuesError] = useState('');

  const [memberDuesYear, setMemberDuesYear] = useState<number>(() => new Date().getFullYear());
  const [memberDuesRecords, setMemberDuesRecords] = useState<CoopDuesRecord[]>([]);
  const [memberDuesLoading, setMemberDuesLoading] = useState(false);

  const [coopSettings, setCoopSettings] = useState<CoopSettings | null>(null);
  const [coopAnnouncements, setCoopAnnouncements] = useState<CoopAnnouncement[]>([]);
  const coopSettingsRef = useRef<CoopSettings | null>(null);
  const coopAnnouncementsRef = useRef<CoopAnnouncement[]>([]);
  useEffect(() => {
    coopSettingsRef.current = coopSettings;
  }, [coopSettings]);
  useEffect(() => {
    coopAnnouncementsRef.current = coopAnnouncements;
  }, [coopAnnouncements]);

  const [coopFeedLoading, setCoopFeedLoading] = useState(false);
  const [coopFeedError, setCoopFeedError] = useState('');

  const [kioskPrices, setKioskPrices] = useState<CustomKioskPriceMap>(() =>
    loadCustomKioskSackPrices(userUid)
  );

  const [coopOutbox, setCoopOutbox] = useState<CoopOutboxItem[]>([]);
  const coopOutboxRef = useRef<CoopOutboxItem[]>([]);
  coopOutboxRef.current = coopOutbox;
  const flushingCoopOutboxRef = useRef(false);
  const prevUidRef = useRef<string | null>(null);

  // Hydrate or clear cached coop feed, member dues, outbox, and kiosk prices on account change
  useEffect(() => {
    if (prevUidRef.current === userUid) return;
    prevUidRef.current = userUid;
    setDuesRecords([]);
    setDuesError('');
    setCoopFeedError('');
    if (userUid) {
      const cached = readCachedCoopFeed(userUid);
      setCoopAnnouncements(cached.announcements);
      setCoopSettings(cached.settings);
      setMemberDuesRecords(readCachedMemberDues(userUid));
      setCoopOutbox(readCoopOutbox(userUid));
      setKioskPrices(loadCustomKioskSackPrices(userUid));
    } else {
      setCoopAnnouncements([]);
      setCoopSettings(null);
      setMemberDuesRecords([]);
      setCoopOutbox([]);
      setKioskPrices(getDefaultKioskSackPrices());
    }
  }, [userUid]);

  const updateCoopOutbox = useCallback(
    (updater: (prev: CoopOutboxItem[]) => CoopOutboxItem[]) => {
      setCoopOutbox((prev) => {
        const next = updater(prev);
        coopOutboxRef.current = next;
        if (userUid) {
          writeCoopOutbox(userUid, next);
        }
        return next;
      });
    },
    [userUid]
  );

  const flushCoopOutboxNow = useCallback(async () => {
    if (!authReady || !userUid || !emailVerified || !isApproved) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    if (flushingCoopOutboxRef.current) return;

    const pending = sortCoopOutboxForFlush(
      coopOutboxRef.current.filter((item) => item.status === 'pending')
    );
    if (pending.length === 0) return;

    flushingCoopOutboxRef.current = true;
    const syncedIds = new Set<string>();
    try {
      for (const item of pending) {
        try {
          if (item.entity_type === 'coop_settings') {
            await saveCoopSettings(item.payload);
          } else if (item.entity_type === 'kiosk_prices') {
            await saveCustomKioskPricesToFirestore(userUid, item.payload, userUid);
          } else if (item.entity_type === 'coop_dues') {
            await upsertCoopDuesRecord(item.payload);
          } else if (item.entity_type === 'coop_announcement') {
            if (item.action === 'delete') {
              await deleteCoopAnnouncementFromFirestore(item.payload_id);
            } else {
              await saveCoopAnnouncement(item.payload);
            }
          }
          syncedIds.add(item.id);
        } catch (err) {
          if (isOfflineOrNetworkFirestoreError(err)) {
            break;
          }
          setCoopFeedError(
            err instanceof Error
              ? err.message
              : 'Sebagian antrean koperasi/preferensi belum dapat disinkronkan.'
          );
          break;
        }
      }
      if (syncedIds.size > 0) {
        updateCoopOutbox((prev) => markCoopOutboxItemsSynced(prev, syncedIds));
      }
    } finally {
      flushingCoopOutboxRef.current = false;
    }
  }, [authReady, userUid, emailVerified, isApproved, updateCoopOutbox]);

  const handleSaveKioskPrices = useCallback(
    (saved: CustomKioskPriceMap) => {
      const scopedSaved = saveCustomKioskSackPrices(saved, userUid);
      setKioskPrices(scopedSaved);
      if (!userUid || !emailVerified || !isApproved) return;
      const outboxEntry: CoopOutboxItem = {
        id: makeCoopOutboxId(),
        entity_type: 'kiosk_prices',
        action: 'upsert',
        payload_id: 'kiosk_prices',
        summary: 'Perbarui harga pupuk kios kustom',
        created_at: new Date().toISOString(),
        status: 'pending',
        payload: scopedSaved,
      };
      const isOfflineNow =
        isOffline || (typeof navigator !== 'undefined' && navigator.onLine === false);
      if (isOfflineNow) {
        updateCoopOutbox((prev) => enqueueCoopOutboxItem(prev, outboxEntry));
        return;
      }
      void saveCustomKioskPricesToFirestore(userUid, scopedSaved, userUid).catch((err) => {
        if (isOfflineOrNetworkFirestoreError(err)) {
          updateCoopOutbox((prev) => enqueueCoopOutboxItem(prev, outboxEntry));
          return;
        }
        setCoopFeedError(
          err instanceof Error
            ? err.message
            : 'Gagal menyinkronkan harga pupuk kios ke cloud.'
        );
      });
    },
    [userUid, emailVerified, isApproved, isOffline, updateCoopOutbox]
  );

  const handleResetKioskPrices = useCallback(() => {
    const defaults = resetCustomKioskSackPrices(userUid);
    handleSaveKioskPrices(defaults);
  }, [userUid, handleSaveKioskPrices]);

  const refreshCoopFeed = useCallback(async () => {
    if (!authReady || !userUid || !emailVerified || !isApproved) {
      return;
    }
    setCoopFeedLoading(true);
    setCoopFeedError('');
    try {
      const [settings, announcements] = await Promise.all([
        fetchCoopSettings(),
        fetchCoopAnnouncements({ adminAll: isFirebaseAdmin }),
      ]);
      setCoopSettings(settings);
      setCoopAnnouncements(announcements);
      writeCachedCoopFeed(
        userUid,
        announcements.filter((a) => a.is_active),
        settings
      );
    } catch (err) {
      setCoopFeedError(
        err instanceof Error ? err.message : 'Gagal memuat informasi koperasi & pengumuman.'
      );
    } finally {
      setCoopFeedLoading(false);
    }
  }, [authReady, userUid, emailVerified, isApproved, isFirebaseAdmin]);

  const refreshCoopDues = useCallback(async () => {
    if (!authReady || !userUid || !emailVerified || !isApproved || !isFirebaseAdmin) {
      setDuesRecords([]);
      setDuesError('');
      return;
    }
    setDuesLoading(true);
    setDuesError('');
    try {
      const list = await fetchCoopDuesByYear(duesYear);
      setDuesRecords(list);
    } catch (err) {
      setDuesError(
        err instanceof Error ? err.message : 'Gagal memuat buku iuran kas anggota.'
      );
    } finally {
      setDuesLoading(false);
    }
  }, [authReady, userUid, emailVerified, isApproved, isFirebaseAdmin, duesYear]);

  // Real-time listeners for coop settings, announcements, member dues, and cloud kiosk prices
  useEffect(() => {
    if (!authReady || !userUid || !emailVerified || !isApproved || isOffline) {
      return;
    }
    const unsubSettings = subscribeCoopSettings(
      (settings) => {
        const hasPending = coopOutboxRef.current.some(
          (i) => i.status === 'pending' && i.entity_type === 'coop_settings'
        );
        if (hasPending) return;
        setCoopSettings(settings);
        writeCachedCoopFeed(
          userUid,
          coopAnnouncementsRef.current.filter((a) => a.is_active),
          settings
        );
      },
      (err) => {
        setCoopFeedError(err.message);
      }
    );

    const unsubAnnouncements = subscribeCoopAnnouncements(
      isFirebaseAdmin,
      (items) => {
        setCoopAnnouncements(items);
        setCoopFeedError('');
        writeCachedCoopFeed(
          userUid,
          items.filter((a) => a.is_active),
          coopSettingsRef.current
        );
      },
      (err) => {
        setCoopFeedError(err.message);
      }
    );

    setMemberDuesLoading(true);
    const unsubMemberDues = subscribeMemberCoopDues(
      userUid,
      (records) => {
        setMemberDuesRecords(records);
        setMemberDuesLoading(false);
        writeCachedMemberDues(userUid, records);
      },
      () => {
        setMemberDuesLoading(false);
      }
    );

    const unsubPrices = subscribeCustomKioskPrices(userUid, (remotePrices) => {
      const hasPending = coopOutboxRef.current.some(
        (i) => i.status === 'pending' && i.entity_type === 'kiosk_prices'
      );
      if (hasPending) return;
      if (remotePrices) {
        saveCustomKioskSackPrices(remotePrices, userUid);
        setKioskPrices(remotePrices);
      } else {
        setKioskPrices(loadCustomKioskSackPrices(userUid));
      }
    });

    return () => {
      unsubSettings();
      unsubAnnouncements();
      unsubMemberDues();
      unsubPrices();
    };
  }, [authReady, userUid, emailVerified, isApproved, isFirebaseAdmin, isOffline]);

  // Real-time listener for admin dues matrix
  useEffect(() => {
    if (!authReady || !userUid || !emailVerified || !isApproved || !isFirebaseAdmin) {
      setDuesRecords([]);
      setDuesError('');
      return;
    }
    if (isOffline) return;
    setDuesLoading(true);
    const unsub = subscribeCoopDuesByYear(
      duesYear,
      (list) => {
        setDuesRecords(list);
        setDuesError('');
        setDuesLoading(false);
      },
      (err) => {
        setDuesError(err.message);
        setDuesLoading(false);
      }
    );
    return () => unsub();
  }, [authReady, userUid, emailVerified, isApproved, isFirebaseAdmin, duesYear, isOffline]);

  // Auto-flush coop/preferences outbox when returning online
  useEffect(() => {
    if (!authReady || !userUid || !emailVerified || !isApproved || isOffline) return;
    void flushCoopOutboxNow();
    const onOnline = () => {
      void flushCoopOutboxNow();
    };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [authReady, userUid, emailVerified, isApproved, isOffline, flushCoopOutboxNow]);

  const effectiveCoopAnnouncements = useMemo(
    () => applyPendingCoopAnnouncementsOverlay(coopAnnouncements, coopOutbox),
    [coopAnnouncements, coopOutbox]
  );

  const effectiveDuesRecords = useMemo(
    () => applyPendingCoopDuesOverlay(duesRecords, coopOutbox, duesYear),
    [duesRecords, coopOutbox, duesYear]
  );

  const effectiveMemberDuesRecords = useMemo(
    () =>
      applyPendingCoopDuesOverlay(memberDuesRecords, coopOutbox).filter(
        (r) => !userUid || r.uid === userUid
      ),
    [memberDuesRecords, coopOutbox, userUid]
  );

  const pendingCoopOutboxCount = useMemo(
    () => coopOutbox.filter((i) => i.status === 'pending').length,
    [coopOutbox]
  );

  const handleSaveDuesRecord = useCallback(
    async (record: CoopDuesRecord) => {
      const applyOptimistic = () => {
        setDuesRecords((prev) => {
          const idx = prev.findIndex((r) => r.id === record.id);
          if (idx >= 0) {
            const next = [...prev];
            next[idx] = record;
            return next;
          }
          return [...prev, record];
        });
      };
      const outboxEntry: CoopOutboxItem = {
        id: makeCoopOutboxId(),
        entity_type: 'coop_dues',
        action: 'upsert',
        payload_id: record.id,
        summary: `Iuran ${record.month}/${record.year} (${record.status === 'paid' ? 'Lunas' : 'Belum'})`,
        created_at: new Date().toISOString(),
        status: 'pending',
        payload: record,
      };
      const isOfflineNow =
        isOffline || (typeof navigator !== 'undefined' && navigator.onLine === false);
      if (isOfflineNow) {
        applyOptimistic();
        updateCoopOutbox((prev) => enqueueCoopOutboxItem(prev, outboxEntry));
        return;
      }
      try {
        await upsertCoopDuesRecord(record);
        applyOptimistic();
      } catch (err) {
        if (isOfflineOrNetworkFirestoreError(err)) {
          applyOptimistic();
          updateCoopOutbox((prev) => enqueueCoopOutboxItem(prev, outboxEntry));
          return;
        }
        throw err;
      }
    },
    [isOffline, updateCoopOutbox]
  );

  const handleSaveCoopSettings = useCallback(
    async (settings: CoopSettings) => {
      const applyOptimistic = () => {
        coopSettingsRef.current = settings;
        setCoopSettings(settings);
        if (userUid) {
          writeCachedCoopFeed(
            userUid,
            coopAnnouncementsRef.current.filter((a) => a.is_active),
            settings
          );
        }
      };
      const outboxEntry: CoopOutboxItem = {
        id: makeCoopOutboxId(),
        entity_type: 'coop_settings',
        action: 'upsert',
        payload_id: 'dues_config',
        summary: `Pengaturan iuran koperasi (${settings.coop_name || 'Koperasi'})`,
        created_at: new Date().toISOString(),
        status: 'pending',
        payload: settings,
      };
      const isOfflineNow =
        isOffline || (typeof navigator !== 'undefined' && navigator.onLine === false);
      if (isOfflineNow) {
        applyOptimistic();
        updateCoopOutbox((prev) => enqueueCoopOutboxItem(prev, outboxEntry));
        return;
      }
      try {
        await saveCoopSettings(settings);
        applyOptimistic();
      } catch (err) {
        if (isOfflineOrNetworkFirestoreError(err)) {
          applyOptimistic();
          updateCoopOutbox((prev) => enqueueCoopOutboxItem(prev, outboxEntry));
          return;
        }
        throw err;
      }
    },
    [userUid, isOffline, updateCoopOutbox]
  );

  const handleSaveAnnouncement = useCallback(
    async (item: CoopAnnouncement) => {
      const applyOptimistic = () => {
        const prev = coopAnnouncementsRef.current;
        const idx = prev.findIndex((a) => a.id === item.id);
        const next = idx >= 0 ? prev.map((a) => (a.id === item.id ? item : a)) : [item, ...prev];
        coopAnnouncementsRef.current = next;
        setCoopAnnouncements(next);
        if (userUid) {
          writeCachedCoopFeed(
            userUid,
            next.filter((a) => a.is_active),
            coopSettingsRef.current
          );
        }
      };
      const outboxEntry: CoopOutboxItem = {
        id: makeCoopOutboxId(),
        entity_type: 'coop_announcement',
        action: 'upsert',
        payload_id: item.id,
        summary: `Pengumuman: ${item.title}`,
        created_at: new Date().toISOString(),
        status: 'pending',
        payload: item,
      };
      const isOfflineNow =
        isOffline || (typeof navigator !== 'undefined' && navigator.onLine === false);
      if (isOfflineNow) {
        applyOptimistic();
        updateCoopOutbox((prev) => enqueueCoopOutboxItem(prev, outboxEntry));
        return;
      }
      try {
        await saveCoopAnnouncement(item);
        applyOptimistic();
      } catch (err) {
        if (isOfflineOrNetworkFirestoreError(err)) {
          applyOptimistic();
          updateCoopOutbox((prev) => enqueueCoopOutboxItem(prev, outboxEntry));
          return;
        }
        throw err;
      }
    },
    [userUid, isOffline, updateCoopOutbox]
  );

  const handleDeleteAnnouncement = useCallback(
    async (id: string) => {
      const existingTitle = coopAnnouncementsRef.current.find((a) => a.id === id)?.title ?? id;
      const applyOptimistic = () => {
        const next = coopAnnouncementsRef.current.filter((a) => a.id !== id);
        coopAnnouncementsRef.current = next;
        setCoopAnnouncements(next);
        if (userUid) {
          writeCachedCoopFeed(
            userUid,
            next.filter((a) => a.is_active),
            coopSettingsRef.current
          );
        }
      };
      const outboxEntry: CoopOutboxItem = {
        id: makeCoopOutboxId(),
        entity_type: 'coop_announcement',
        action: 'delete',
        payload_id: id,
        summary: `Hapus pengumuman: ${existingTitle}`,
        created_at: new Date().toISOString(),
        status: 'pending',
        payload: { id },
      };
      const isOfflineNow =
        isOffline || (typeof navigator !== 'undefined' && navigator.onLine === false);
      if (isOfflineNow) {
        applyOptimistic();
        updateCoopOutbox((prev) => enqueueCoopOutboxItem(prev, outboxEntry));
        return;
      }
      try {
        await deleteCoopAnnouncementFromFirestore(id);
        applyOptimistic();
      } catch (err) {
        if (isOfflineOrNetworkFirestoreError(err)) {
          applyOptimistic();
          updateCoopOutbox((prev) => enqueueCoopOutboxItem(prev, outboxEntry));
          return;
        }
        throw err;
      }
    },
    [userUid, isOffline, updateCoopOutbox]
  );

  return {
    duesYear,
    setDuesYear,
    duesLoading,
    duesError,
    memberDuesYear,
    setMemberDuesYear,
    memberDuesLoading,
    coopSettings,
    coopFeedLoading,
    coopFeedError,
    kioskPrices,
    coopOutbox,
    pendingCoopOutboxCount,
    effectiveCoopAnnouncements,
    effectiveDuesRecords,
    effectiveMemberDuesRecords,
    flushCoopOutboxNow,
    refreshCoopFeed,
    refreshCoopDues,
    handleSaveKioskPrices,
    handleResetKioskPrices,
    handleSaveDuesRecord,
    handleSaveCoopSettings,
    handleSaveAnnouncement,
    handleDeleteAnnouncement,
  };
}
