import React, { useEffect, useMemo } from 'react';
import {
  CheckCircle2,
  Clock,
  CloudOff,
  HardDriveDownload,
  HardDriveUpload,
  ListChecks,
  RefreshCw,
  WifiOff,
  X,
} from 'lucide-react';
import type { BlockProfile, OutboxItem } from '../types/agronomy';
import type { CoopOutboxItem } from '../utils/coopOutbox';

interface OutboxQueueModalProps {
  isOpen: boolean;
  outbox: OutboxItem[];
  coopOutboxItems?: CoopOutboxItem[];
  blocks: BlockProfile[];
  isOffline: boolean;
  cloudSyncing: boolean;
  onClose: () => void;
  onSyncNow: () => void;
  onDownloadLocalBackup?: () => void;
  onOpenRestoreBackup?: () => void;
}

const ENTITY_LABELS: Record<OutboxItem['entity_type'] | CoopOutboxItem['entity_type'], string> = {
  block: 'Blok Kebun',
  fertilization: 'Pemupukan',
  harvest: 'Panen TBS',
  cashbook: 'Buku Kas',
  diagnostic: 'Dokter Sawit',
  coop_dues: 'Iuran Kas',
  coop_settings: 'Pengaturan Koperasi',
  coop_announcement: 'Pengumuman',
  kiosk_prices: 'Harga Pupuk Kios',
};

const ACTION_BADGES: Record<
  OutboxItem['action'] | CoopOutboxItem['action'],
  { label: string; className: string }
> = {
  create: {
    label: 'Tambah',
    className: 'bg-emerald-50 text-[#1B4332] border-[#2D6A4F]/40',
  },
  update: {
    label: 'Ubah',
    className: 'bg-[#FDF6E7] text-[#7A5512] border-[#B58328]/40',
  },
  upsert: {
    label: 'Simpan',
    className: 'bg-emerald-50 text-[#1B4332] border-[#2D6A4F]/40',
  },
  delete: {
    label: 'Hapus',
    className: 'bg-[#FDECEC] text-[#9B2226] border-[#9B2226]/40',
  },
};

function formatOutboxTimestamp(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const OutboxQueueModal: React.FC<OutboxQueueModalProps> = ({
  isOpen,
  outbox,
  coopOutboxItems = [],
  blocks,
  isOffline,
  cloudSyncing,
  onClose,
  onSyncNow,
  onDownloadLocalBackup,
  onOpenRestoreBackup,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const blockNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const b of blocks) {
      map.set(b.id, b.block_name);
    }
    return map;
  }, [blocks]);

  const { pendingItems, recentSyncedItems } = useMemo(() => {
    const unified: Array<{
      id: string;
      entity_type: OutboxItem['entity_type'] | CoopOutboxItem['entity_type'];
      action: OutboxItem['action'] | CoopOutboxItem['action'];
      block_id?: string;
      summary: string;
      created_at: string;
      status: 'pending' | 'synced';
    }> = [
      ...outbox.map((item) => ({
        id: item.id,
        entity_type: item.entity_type,
        action: item.action,
        block_id: item.block_id,
        summary: item.summary,
        created_at: item.created_at,
        status: item.status,
      })),
      ...coopOutboxItems.map((item) => ({
        id: item.id,
        entity_type: item.entity_type,
        action: item.action,
        summary: item.summary,
        created_at: item.created_at,
        status: item.status,
      })),
    ];
    const sorted = unified.sort((a, b) => b.created_at.localeCompare(a.created_at));
    const pending = sorted.filter((item) => item.status === 'pending');
    const synced = sorted.filter((item) => item.status === 'synced').slice(0, 15);
    return { pendingItems: pending, recentSyncedItems: synced };
  }, [outbox, coopOutboxItems]);

  if (!isOpen) return null;

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
      className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="outbox-queue-modal-title"
    >
      <div className="bg-white w-full sm:max-w-2xl rounded-t-3xl sm:rounded-2xl border border-slate-200 shadow-2xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-start justify-between gap-3 bg-[#F8FAFC]">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#1B4332] text-white flex items-center justify-center shrink-0">
              <ListChecks className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2
                id="outbox-queue-modal-title"
                className="text-base sm:text-lg font-extrabold text-[#0F172A] leading-snug"
              >
                Rincian Antrean Sinkronisasi (Outbox)
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                {pendingItems.length > 0
                  ? `${pendingItems.length} catatan menunggu diunggah ke cloud · tersimpan aman di memori HP.`
                  : 'Semua catatan lokal sudah tersinkron dengan cloud.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup rincian antrean offline"
            className="min-h-[40px] min-w-[40px] rounded-xl border border-slate-200 bg-white hover:bg-slate-100 flex items-center justify-center text-slate-600 shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Status reassurance banner */}
          <div
            className={`p-3.5 rounded-xl border flex items-start gap-3 text-xs sm:text-sm ${
              isOffline
                ? 'bg-[#FDF6E7] border-[#B58328]/60 text-[#7A5512]'
                : pendingItems.length > 0
                ? 'bg-emerald-50/80 border-[#2D6A4F]/40 text-[#1B4332]'
                : 'bg-slate-50 border-slate-200 text-slate-700'
            }`}
          >
            {isOffline ? (
              <WifiOff className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            )}
            <div className="space-y-0.5">
              <div className="font-bold">
                {isOffline
                  ? 'Mode Offline Aktif / Sinyal Lahan Belum Tersedia'
                  : pendingItems.length > 0
                  ? 'Koneksi Tersedia — Siap Dikirim ke Cloud'
                  : 'Sinkronisasi Bersih & Mutakhir'}
              </div>
              <p className="text-xs leading-relaxed opacity-90">
                Semua data panen, pemupukan, kas, dan diagnosis tetap aman di perangkat meskipun aplikasi ditutup atau HP kehabisan sinyal. Anda juga bisa mengunduh salinan cadangan (.json) kapan saja.
              </p>
            </div>
          </div>

          {/* Pending queue */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-extrabold uppercase tracking-wide text-slate-600 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#B58328]" aria-hidden="true" />
                <span>Menunggu Sinkron ({pendingItems.length})</span>
              </h3>
            </div>

            {pendingItems.length === 0 ? (
              <div className="p-4 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 text-center text-xs sm:text-sm text-slate-600">
                Tidak ada antrean yang tertunda. Semua catatan sudah dikirim.
              </div>
            ) : (
              <div className="space-y-2">
                {pendingItems.map((item) => {
                  const actionStyle = ACTION_BADGES[item.action];
                  const blockLabel = item.block_id
                    ? blockNameMap.get(item.block_id)
                    : undefined;
                  return (
                    <div
                      key={item.id}
                      className="p-3.5 rounded-xl border-[1.5px] border-[#B58328]/40 bg-[#FDF6E7]/45 space-y-1.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`px-2 py-0.5 rounded-md border text-[11px] font-bold ${actionStyle.className}`}
                          >
                            {actionStyle.label}
                          </span>
                          <span className="px-2 py-0.5 rounded-md border border-slate-200 bg-white text-[11px] font-bold text-slate-700">
                            {ENTITY_LABELS[item.entity_type]}
                          </span>
                          {blockLabel && (
                            <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-[11px] font-bold text-[#1B4332]">
                              {blockLabel}
                            </span>
                          )}
                        </div>
                        <span className="px-2 py-0.5 rounded-full bg-[#FDF6E7] border border-[#B58328] text-[11px] font-bold text-[#7A5512] flex items-center gap-1">
                          <CloudOff className="w-3 h-3" aria-hidden="true" />
                          <span>Menunggu Sinkron</span>
                        </span>
                      </div>
                      <div className="text-xs sm:text-sm font-bold text-[#0F172A] break-words">
                        {item.summary}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Dicatat: {formatOutboxTimestamp(item.created_at)}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Recent synced history */}
          {recentSyncedItems.length > 0 && (
            <div className="space-y-2.5 pt-2 border-t border-slate-200">
              <h3 className="text-xs font-extrabold uppercase tracking-wide text-slate-600 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#1B4332]" aria-hidden="true" />
                <span>Riwayat Tersinkron Terbaru ({recentSyncedItems.length})</span>
              </h3>
              <div className="space-y-2">
                {recentSyncedItems.map((item) => {
                  const actionStyle = ACTION_BADGES[item.action];
                  const blockLabel = item.block_id
                    ? blockNameMap.get(item.block_id)
                    : undefined;
                  return (
                    <div
                      key={item.id}
                      className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 space-y-1"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`px-2 py-0.5 rounded-md border text-[11px] font-bold ${actionStyle.className}`}
                          >
                            {actionStyle.label}
                          </span>
                          <span className="px-2 py-0.5 rounded-md border border-slate-200 bg-white text-[11px] font-bold text-slate-700">
                            {ENTITY_LABELS[item.entity_type]}
                          </span>
                          {blockLabel && (
                            <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-[11px] font-semibold text-slate-700">
                              {blockLabel}
                            </span>
                          )}
                        </div>
                        <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-[#2D6A4F]/40 text-[11px] font-bold text-[#1B4332]">
                          Tersinkron
                        </span>
                      </div>
                      <div className="text-xs font-semibold text-slate-800 break-words">
                        {item.summary}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {formatOutboxTimestamp(item.created_at)}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Footer actions */}
        <div className="px-5 py-4 border-t border-slate-200 bg-[#F8FAFC] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
          {(onDownloadLocalBackup || onOpenRestoreBackup) && (
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              {onDownloadLocalBackup && (
                <button
                  type="button"
                  onClick={onDownloadLocalBackup}
                  className="min-h-[46px] px-4 py-2.5 rounded-xl border-[1.5px] border-slate-300 bg-white hover:bg-slate-100 text-xs sm:text-sm font-bold text-[#0F172A] flex items-center justify-center gap-2 transition-colors"
                >
                  <HardDriveDownload className="w-4 h-4 shrink-0 text-[#1B4332]" aria-hidden="true" />
                  <span>Unduh (.json)</span>
                </button>
              )}
              {onOpenRestoreBackup && (
                <button
                  type="button"
                  onClick={onOpenRestoreBackup}
                  className="min-h-[46px] px-4 py-2.5 rounded-xl border-[1.5px] border-[#1B4332]/40 bg-emerald-50/70 hover:bg-emerald-50 text-xs sm:text-sm font-bold text-[#1B4332] flex items-center justify-center gap-2 transition-colors"
                >
                  <HardDriveUpload className="w-4 h-4 shrink-0 text-[#1B4332]" aria-hidden="true" />
                  <span>Pulihkan (.json)</span>
                </button>
              )}
            </div>
          )}
          <button
            type="button"
            onClick={onSyncNow}
            disabled={cloudSyncing || pendingItems.length === 0 || isOffline}
            title={
              isOffline
                ? 'Matikan mode offline atau sambungkan internet untuk menyinkronkan antrean.'
                : undefined
            }
            className="min-h-[46px] px-5 py-2.5 rounded-xl bg-[#1B4332] hover:bg-[#2D6A4F] disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-colors sm:ml-auto"
          >
            <RefreshCw
              className={`w-4 h-4 shrink-0 ${cloudSyncing ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>
              {cloudSyncing
                ? 'Menyinkronkan...'
                : isOffline
                ? 'Menunggu Koneksi Internet'
                : `Sinkronkan Semua (${pendingItems.length})`}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
