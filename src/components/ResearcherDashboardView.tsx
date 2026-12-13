import React, { useMemo, useState } from 'react';
import {
  Download,
  AlertOctagon,
  RotateCcw,
  ArrowLeft,
  RefreshCw,
  Users,
  BarChart3,
  FileSpreadsheet,
  HardDriveDownload,
  Loader2,
  MapPin,
  Wallet,
  Megaphone,
} from 'lucide-react';
import type {
  BlockProfile,
  CashbookEntry,
  CoopAnnouncement,
  CoopDuesRecord,
  CoopSettings,
  DiagnosticReport,
  FertilizationLog,
  HarvestLog,
  TreatmentCohort,
} from '../types/agronomy';
import {
  aggregateResearchMetrics,
  COHORT_LABELS,
  type ResearchFilter,
} from '../utils/farmMetrics';
import { aggregateCrossBlockHotspots } from '../utils/hotspotMapEngine';
import { getLocalIsoDate } from '../utils/formHelpers';
import {
  mergeUsersWithBlockIdentities,
  type BlockIdentityFallback,
  type ManagedUserRecord,
} from '../utils/approvalUtils';
import {
  buildAnnualDuesMatrix,
  DEFAULT_COOP_MONTHLY_AMOUNT_IDR,
} from '../utils/coopDuesUtils';
import { fetchAllUsersForAdmin } from '../firebase/adminUsersSync';
import { isOfflineOrNetworkFirestoreError } from '../firebase/firestoreErrors';
import { fetchCompleteCloudFarmData } from '../firebase/firestoreSync';
import {
  generateComprehensiveResearchCsv,
  generateResearchExcelWorkbookBuffer,
  type ResearchExportInput,
} from '../utils/researchExport';
import { UserApprovalQueueSection } from './UserApprovalQueueSection';
import { CoopDuesLedgerSection } from './CoopDuesLedgerSection';
import { CoopAnnouncementsAdminSection } from './CoopAnnouncementsAdminSection';

interface ResearcherDashboardViewProps {
  blocks: BlockProfile[];
  harvests: HarvestLog[];
  fertilizations: FertilizationLog[];
  cashbook: CashbookEntry[];
  diagnostics: DiagnosticReport[];
  refreshing?: boolean;
  onRefreshData?: () => void;
  onInspectBlock: (blockId: string) => void;
  onLockResearcher?: () => void;
  isFirebaseAdmin: boolean;
  currentAdminUid: string | null;
  currentAdminName?: string;
  users: ManagedUserRecord[];
  usersLoading: boolean;
  usersError: string;
  mutatingUserUid: string | null;
  pendingUsersCount: number;
  onRefreshUsers: () => void;
  onApproveUser: (uid: string) => Promise<boolean | void>;
  onSuspendUser: (uid: string, reason: string) => Promise<boolean | void>;
  onRejectUser: (uid: string, reason: string) => Promise<void>;
  onRevokeUser: (uid: string) => Promise<void>;
  onGrantAdmin?: (uid: string, email: string) => Promise<boolean | void>;
  onRevokeAdmin?: (uid: string) => Promise<boolean | void>;
  onDeleteUser?: (uid: string) => Promise<boolean | void>;
  onDownloadLocalBackup?: () => void;
  duesRecords?: CoopDuesRecord[];
  duesYear?: number;
  coopSettings?: CoopSettings | null;
  duesLoading?: boolean;
  duesError?: string;
  onChangeDuesYear?: (year: number) => void;
  onRefreshDues?: () => void;
  onSaveDuesRecord?: (record: CoopDuesRecord) => Promise<void>;
  onSaveCoopSettings?: (settings: CoopSettings) => Promise<void>;
  announcements?: CoopAnnouncement[];
  announcementsLoading?: boolean;
  announcementsError?: string;
  onRefreshAnnouncements?: () => void;
  onSaveAnnouncement?: (item: CoopAnnouncement) => Promise<void>;
  onDeleteAnnouncement?: (id: string) => Promise<void>;
}

const noopAsync = async () => {};
const noopSync = () => {};

export const ResearcherDashboardView: React.FC<ResearcherDashboardViewProps> = ({
  blocks,
  harvests,
  fertilizations,
  cashbook,
  diagnostics,
  refreshing = false,
  onRefreshData,
  onInspectBlock,
  onLockResearcher,
  isFirebaseAdmin,
  currentAdminUid,
  currentAdminName = 'Owner / Ketua Kelompok',
  users,
  usersLoading,
  usersError,
  mutatingUserUid,
  pendingUsersCount,
  onRefreshUsers,
  onApproveUser,
  onSuspendUser,
  onRejectUser,
  onRevokeUser,
  onGrantAdmin,
  onRevokeAdmin,
  onDeleteUser,
  onDownloadLocalBackup,
  duesRecords = [],
  duesYear = new Date().getFullYear(),
  coopSettings = null,
  duesLoading = false,
  duesError = '',
  onChangeDuesYear = noopSync,
  onRefreshDues = noopSync,
  onSaveDuesRecord = noopAsync,
  onSaveCoopSettings = noopAsync,
  announcements = [],
  announcementsLoading = false,
  announcementsError = '',
  onRefreshAnnouncements = noopSync,
  onSaveAnnouncement = noopAsync,
  onDeleteAnnouncement = noopAsync,
}) => {
  const [subView, setSubView] = useState<'monitoring' | 'approvals' | 'dues' | 'announcements'>(
    'monitoring'
  );
  const [villageFilter, setVillageFilter] = useState<string>('ALL');
  const [groupCodeFilter, setGroupCodeFilter] = useState<string>('ALL');
  const [cohortFilter, setCohortFilter] = useState<'ALL' | TreatmentCohort>('ALL');
  const [exportingKind, setExportingKind] = useState<'xlsx' | 'csv' | null>(null);
  const [exportError, setExportError] = useState('');
  const [exportNotice, setExportNotice] = useState('');

  const villageOptions = useMemo(
    () => Array.from(new Set(blocks.map((b) => b.village_name))).sort(),
    [blocks]
  );

  const groupCodeOptions = useMemo(() => {
    const merged = new Set<string>();
    for (const b of blocks) {
      if (b.farmer_group_code && b.farmer_group_code !== '-') merged.add(b.farmer_group_code);
    }
    for (const u of users) {
      if (u.farmerGroup && u.farmerGroup !== '-') merged.add(u.farmerGroup);
    }
    return Array.from(merged).sort((a, b) => a.localeCompare(b, 'id-ID'));
  }, [blocks, users]);

  const duesArrearsCount = useMemo(() => {
    const { summary } = buildAnnualDuesMatrix({
      users,
      records: duesRecords,
      year: duesYear,
      activeMonth: new Date().getMonth() + 1,
      defaultAmountIdr: coopSettings?.default_monthly_amount_idr ?? DEFAULT_COOP_MONTHLY_AMOUNT_IDR,
    });
    return summary.arrearsMembersCount;
  }, [users, duesRecords, duesYear, coopSettings?.default_monthly_amount_idr]);

  const activeAnnouncementsCount = useMemo(
    () => announcements.filter((a) => a.is_active).length,
    [announcements]
  );

  const filter: ResearchFilter = {
    village_name: villageFilter,
    farmer_group_code: groupCodeFilter,
    treatment_cohort: cohortFilter,
  };

  const agg = useMemo(
    () =>
      aggregateResearchMetrics(
        blocks,
        harvests,
        fertilizations,
        cashbook,
        diagnostics,
        filter
      ),
    [blocks, harvests, fertilizations, cashbook, diagnostics, villageFilter, groupCodeFilter, cohortFilter]
  );

  const crossBlockHotspots = useMemo(
    () =>
      aggregateCrossBlockHotspots(
        agg.rows.map((r) => r.block),
        diagnostics
      ),
    [agg.rows, diagnostics]
  );

  const mergeByKey = <T,>(
    preferred: T[],
    fallback: T[],
    getKey: (item: T) => string
  ): T[] => {
    const seen = new Set<string>();
    const out: T[] = [];
    for (const item of preferred) {
      const k = getKey(item);
      if (!seen.has(k)) {
        seen.add(k);
        out.push(item);
      }
    }
    for (const item of fallback) {
      const k = getKey(item);
      if (!seen.has(k)) {
        seen.add(k);
        out.push(item);
      }
    }
    return out;
  };

  const resolveCompleteExportInput = async (): Promise<{
    input: ResearchExportInput;
    isOfflineLocalFallback: boolean;
    isCloudTruncated: boolean;
  }> => {
    if (isFirebaseAdmin && currentAdminUid) {
      const browserOffline =
        typeof navigator !== 'undefined' && navigator.onLine === false;
      if (browserOffline) {
        return {
          input: { users, blocks, harvests, fertilizations, cashbook, diagnostics },
          isOfflineLocalFallback: true,
          isCloudTruncated: false,
        };
      }
      try {
        const [cloudUsers, cloudFarm] = await Promise.all([
          fetchAllUsersForAdmin({ fetchAll: true, includeBlockIdentities: false }),
          fetchCompleteCloudFarmData(currentAdminUid, true),
        ]);
        const blockIdentities: BlockIdentityFallback[] = cloudFarm.blocks
          .filter((b) => typeof b.ownerUid === 'string' && b.ownerUid.length > 0)
          .map((b) => ({
            ownerUid: b.ownerUid as string,
            farmerName: b.farmer_name,
            villageName: b.village_name,
            farmerGroup: b.farmer_group_code,
            blockName: b.block_name,
            updatedAtIso: b.created_at,
          }));
        const enrichedCloudUsers =
          blockIdentities.length > 0
            ? mergeUsersWithBlockIdentities(cloudUsers, blockIdentities)
            : cloudUsers;
        return {
          input: {
            users: mergeByKey(enrichedCloudUsers, users, (u) => u.uid),
            blocks: mergeByKey(cloudFarm.blocks, blocks, (b) => b.id),
            harvests: mergeByKey(cloudFarm.harvests, harvests, (h) => h.id),
            fertilizations: mergeByKey(cloudFarm.fertilizations, fertilizations, (f) => f.id),
            cashbook: mergeByKey(cloudFarm.cashbook, cashbook, (c) => c.id),
            diagnostics: mergeByKey(cloudFarm.diagnostics, diagnostics, (d) => d.id),
          },
          isOfflineLocalFallback: false,
          isCloudTruncated: Boolean(cloudFarm.isTruncated),
        };
      } catch (err) {
        if (isOfflineOrNetworkFirestoreError(err)) {
          return {
            input: { users, blocks, harvests, fertilizations, cashbook, diagnostics },
            isOfflineLocalFallback: true,
            isCloudTruncated: false,
          };
        }
        const detail = err instanceof Error ? err.message : String(err);
        throw new Error(
          `Gagal mengambil data lengkap dari cloud (${detail}). Ekspor dibatalkan agar dataset tidak tampak lengkap padahal terpotong.`
        );
      }
    }
    return {
      input: { users, blocks, harvests, fertilizations, cashbook, diagnostics },
      isOfflineLocalFallback: false,
      isCloudTruncated: false,
    };
  };

  const triggerBlobDownload = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => {
      URL.revokeObjectURL(url);
    }, 1000);
  };

  const handleDownloadExcel = async () => {
    setExportError('');
    setExportNotice('');
    setExportingKind('xlsx');
    try {
      const { input: exportInput, isOfflineLocalFallback, isCloudTruncated } =
        await resolveCompleteExportInput();
      const bytes = await generateResearchExcelWorkbookBuffer(exportInput);
      const blob = new Blob([bytes.buffer as ArrayBuffer], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
      const suffix = isOfflineLocalFallback
        ? '_LOKAL_TIDAK_LENGKAP'
        : isCloudTruncated
          ? '_TERPOTONG'
          : '';
      triggerBlobDownload(
        blob,
        `dataset_penelitian_sawit_per_petani${suffix}_${getLocalIsoDate()}.xlsx`
      );
      if (isOfflineLocalFallback) {
        setExportNotice(
          `Peringatan: Perangkat offline — file diunduh sebagai EKSPOR LOKAL TIDAK LENGKAP (${exportInput.users.length} akun, ${exportInput.blocks.length} blok, ${exportInput.harvests.length} panen). Ulangi ekspor saat online untuk dataset cloud penuh.`
        );
      } else if (isCloudTruncated) {
        setExportNotice(
          `Peringatan: Data cloud mencapai batas baca pagination sehingga file Excel diberi label _TERPOTONG (${exportInput.users.length} akun, ${exportInput.blocks.length} blok, ${exportInput.harvests.length} panen). Periksa kembali jumlah catatan bila dataset sangat besar.`
        );
      }
    } catch (err) {
      const raw = err instanceof Error ? err.message : '';
      const lower = raw.toLowerCase();
      const isOfflineChunkFailure =
        (typeof navigator !== 'undefined' && navigator.onLine === false) ||
        lower.includes('failed to fetch dynamically imported module') ||
        lower.includes('error loading dynamically imported module') ||
        lower.includes('importing a module script failed') ||
        lower.includes('loading chunk');
      setExportError(
        isOfflineChunkFailure
          ? 'Unduhan Excel memerlukan koneksi internet untuk memuat modul Excel. Sambungkan internet sebentar atau gunakan tombol ekspor CSV yang tetap berjalan offline.'
          : raw
          ? `Gagal membuat file Excel dataset penelitian: ${raw}`
          : 'Gagal membuat file Excel dataset penelitian.'
      );
    } finally {
      setExportingKind(null);
    }
  };

  const handleDownloadCsv = async () => {
    setExportError('');
    setExportNotice('');
    setExportingKind('csv');
    try {
      const { input: exportInput, isOfflineLocalFallback, isCloudTruncated } =
        await resolveCompleteExportInput();
      const csvBody = generateComprehensiveResearchCsv(exportInput);
      const csvContent = isOfflineLocalFallback
        ? `# PERINGATAN: EKSPOR DATA LOKAL SAAT OFFLINE — MUNGKIN TIDAK LENGKAP (${exportInput.users.length} akun, ${exportInput.blocks.length} blok)\n${csvBody}`
        : isCloudTruncated
          ? `# PERINGATAN: DATA CLOUD MENCAPAI BATAS BACA PAGINATION — SEBAGIAN CATATAN MUNGKIN TERPOTONG (${exportInput.users.length} akun, ${exportInput.blocks.length} blok, ${exportInput.harvests.length} panen)\n${csvBody}`
          : csvBody;
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const suffix = isOfflineLocalFallback
        ? '_LOKAL_TIDAK_LENGKAP'
        : isCloudTruncated
          ? '_TERPOTONG'
          : '';
      triggerBlobDownload(blob, `dataset_penelitian_sawit${suffix}_${getLocalIsoDate()}.csv`);
      if (isOfflineLocalFallback) {
        setExportNotice(
          `Peringatan: Perangkat offline — file CSV diunduh sebagai EKSPOR LOKAL TIDAK LENGKAP (${exportInput.users.length} akun, ${exportInput.blocks.length} blok). Ulangi ekspor saat online untuk dataset cloud penuh.`
        );
      } else if (isCloudTruncated) {
        setExportNotice(
          `Peringatan: Data cloud mencapai batas baca pagination sehingga file CSV diberi label _TERPOTONG (${exportInput.users.length} akun, ${exportInput.blocks.length} blok, ${exportInput.harvests.length} panen).`
        );
      }
    } catch (err) {
      setExportError(
        err instanceof Error
          ? `Gagal membuat file CSV dataset penelitian: ${err.message}`
          : 'Gagal membuat file CSV dataset penelitian.'
      );
    } finally {
      setExportingKind(null);
    }
  };

  const handleResetFilters = () => {
    setVillageFilter('ALL');
    setGroupCodeFilter('ALL');
    setCohortFilter('ALL');
  };

  const hasExportableData = users.length > 0 || blocks.length > 0;

  return (
    <div className="space-y-6">
      {/* Header & Multi-Sheet Export CTAs */}
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl md:text-3xl font-extrabold text-[#0F172A] tracking-tight">
            Dasbor Monitoring Penelitian &amp; Pengabdian
          </h1>
          <p className="text-sm text-slate-600">
            Evaluasi kepatuhan pemupukan Dosis Presisi, produktivitas TBS, BJR, dan peringatan dini OPT lintas kelompok binaan
          </p>
          <p className="text-xs text-slate-500">
            Ekspor <strong>.XLSX Per Petani</strong> memuat 1 sheet <em>Rekap Semua Petani</em> + 1 sheet khusus per petani berisi 7 tabel kategori (Identitas, Blok &amp; Kinerja, Dosis Presisi, Panen TBS, Pemupukan, Buku Kas, dan Dokter Sawit).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto shrink-0">
          {onRefreshData && (
            <button
              type="button"
              onClick={onRefreshData}
              disabled={refreshing || exportingKind !== null}
              className="flex-1 sm:flex-none min-h-[48px] px-4 py-2.5 rounded-xl border-[1.5px] border-[#CBD5E1] bg-white hover:bg-slate-50 text-[#0F172A] text-sm font-bold flex items-center justify-center gap-2 whitespace-normal sm:whitespace-nowrap text-center disabled:opacity-60"
            >
              <RefreshCw
                className={`w-4 h-4 shrink-0 ${refreshing ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>{refreshing ? 'Memuat...' : 'Muat Ulang Data Petani'}</span>
            </button>
          )}
          {onLockResearcher && (
            <button
              type="button"
              onClick={onLockResearcher}
              className="flex-1 sm:flex-none min-h-[48px] px-4 py-2.5 rounded-xl border-[1.5px] border-[#CBD5E1] bg-white hover:bg-slate-50 text-[#1B4332] text-sm font-bold flex items-center justify-center gap-2 whitespace-normal sm:whitespace-nowrap text-center"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Tampilan Petani</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              void handleDownloadCsv();
            }}
            disabled={!hasExportableData || exportingKind !== null}
            className="flex-1 sm:flex-none min-h-[48px] px-4 py-2.5 rounded-xl border-[1.5px] border-[#1B4332]/40 bg-emerald-50/70 hover:bg-emerald-100/80 disabled:opacity-50 text-[#1B4332] text-sm font-bold flex items-center justify-center gap-2 whitespace-normal sm:whitespace-nowrap text-center"
          >
            {exportingKind === 'csv' ? (
              <Loader2 className="w-4 h-4 shrink-0 animate-spin" aria-hidden="true" />
            ) : (
              <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
            )}
            <span>{exportingKind === 'csv' ? 'Menyiapkan CSV...' : 'Unduh Rekap (.CSV)'}</span>
          </button>
          {onDownloadLocalBackup && (
            <button
              type="button"
              onClick={onDownloadLocalBackup}
              disabled={!hasExportableData || exportingKind !== null}
              className="flex-1 sm:flex-none min-h-[48px] px-4 py-2.5 rounded-xl border-[1.5px] border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-50 text-[#0F172A] text-sm font-bold flex items-center justify-center gap-2 whitespace-normal sm:whitespace-nowrap text-center"
            >
              <HardDriveDownload className="w-4 h-4 shrink-0 text-[#1B4332]" aria-hidden="true" />
              <span>Cadangan (.JSON)</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              void handleDownloadExcel();
            }}
            disabled={!hasExportableData || exportingKind !== null}
            className="w-full sm:w-auto min-h-[48px] px-5 py-2.5 rounded-xl bg-[#1B4332] hover:bg-[#2D6A4F] disabled:opacity-50 text-white text-sm font-bold flex items-center justify-center gap-2 whitespace-normal sm:whitespace-nowrap text-center"
          >
            {exportingKind === 'xlsx' ? (
              <Loader2 className="w-4 h-4 shrink-0 animate-spin" aria-hidden="true" />
            ) : (
              <FileSpreadsheet className="w-4 h-4 shrink-0" aria-hidden="true" />
            )}
            <span>
              {exportingKind === 'xlsx'
                ? 'Menyusun Sheet Petani...'
                : 'Unduh Dataset Lengkap (.XLSX Per Petani)'}
            </span>
          </button>
        </div>
      </div>

      {exportError && (
        <div
          role="alert"
          className="rounded-xl bg-[#FDECEC] border border-[#9B2226] px-4 py-3 text-xs sm:text-sm font-semibold text-[#9B2226]"
        >
          {exportError}
        </div>
      )}

      {exportNotice && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-xl bg-[#FDF6E7] border border-[#B58328]/70 px-4 py-3 text-xs sm:text-sm font-semibold text-[#7A5512]"
        >
          {exportNotice}
        </div>
      )}

      {/* Sub-view Switcher */}
      <div
        role="tablist"
        aria-label="Bagian Dasbor Peneliti dan Owner"
        className="inline-flex flex-wrap gap-1.5 bg-slate-100/90 border border-slate-200/90 rounded-2xl p-1.5"
      >
        <button
          type="button"
          role="tab"
          aria-selected={subView === 'monitoring'}
          onClick={() => setSubView('monitoring')}
          className={`min-h-[42px] px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-colors ${
            subView === 'monitoring'
              ? 'bg-[#1B4332] text-white shadow-xs'
              : 'text-slate-700 hover:bg-white/80'
          }`}
        >
          <BarChart3 className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Monitoring Kebun Binaan</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={subView === 'approvals'}
          onClick={() => {
            setSubView('approvals');
            onRefreshUsers();
          }}
          className={`min-h-[42px] px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-colors ${
            subView === 'approvals'
              ? 'bg-[#1B4332] text-white shadow-xs'
              : 'text-slate-700 hover:bg-white/80'
          }`}
        >
          <Users className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Persetujuan Pengguna</span>
          {pendingUsersCount > 0 && (
            <span
              className={`px-1.5 py-0.5 rounded-md text-[11px] font-extrabold leading-none tabular-nums ${
                subView === 'approvals'
                  ? 'bg-white text-[#1B4332]'
                  : 'bg-[#B58328] text-white'
              }`}
            >
              {pendingUsersCount}
            </span>
          )}
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={subView === 'dues'}
          onClick={() => {
            setSubView('dues');
            onRefreshUsers();
            onRefreshDues();
          }}
          className={`min-h-[42px] px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-colors ${
            subView === 'dues'
              ? 'bg-[#1B4332] text-white shadow-xs'
              : 'text-slate-700 hover:bg-white/80'
          }`}
        >
          <Wallet className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Buku Iuran Kas</span>
          {duesArrearsCount > 0 && (
            <span
              className={`px-1.5 py-0.5 rounded-md text-[11px] font-extrabold leading-none tabular-nums ${
                subView === 'dues'
                  ? 'bg-white text-[#1B4332]'
                  : 'bg-[#C2410C] text-white'
              }`}
            >
              {duesArrearsCount}
            </span>
          )}
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={subView === 'announcements'}
          onClick={() => {
            setSubView('announcements');
            onRefreshAnnouncements();
          }}
          className={`min-h-[42px] px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-colors ${
            subView === 'announcements'
              ? 'bg-[#1B4332] text-white shadow-xs'
              : 'text-slate-700 hover:bg-white/80'
          }`}
        >
          <Megaphone className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Papan Pengumuman</span>
          {activeAnnouncementsCount > 0 && (
            <span
              className={`px-1.5 py-0.5 rounded-md text-[11px] font-extrabold leading-none tabular-nums ${
                subView === 'announcements'
                  ? 'bg-white text-[#1B4332]'
                  : 'bg-[#1B4332] text-white'
              }`}
            >
              {activeAnnouncementsCount}
            </span>
          )}
        </button>
      </div>

      {subView === 'approvals' ? (
        <UserApprovalQueueSection
          isFirebaseAdmin={isFirebaseAdmin}
          currentAdminUid={currentAdminUid}
          users={users}
          loading={usersLoading}
          errorMessage={usersError}
          mutatingUid={mutatingUserUid}
          onRefreshUsers={onRefreshUsers}
          onApproveUser={onApproveUser}
          onSuspendUser={onSuspendUser}
          onRejectUser={onRejectUser}
          onRevokeUser={onRevokeUser}
          onGrantAdmin={onGrantAdmin}
          onRevokeAdmin={onRevokeAdmin}
          onDeleteUser={onDeleteUser}
        />
      ) : subView === 'dues' ? (
        <CoopDuesLedgerSection
          isFirebaseAdmin={isFirebaseAdmin}
          currentAdminUid={currentAdminUid}
          users={users}
          duesRecords={duesRecords}
          coopSettings={coopSettings}
          selectedYear={duesYear}
          loading={duesLoading || usersLoading}
          errorMessage={duesError || usersError}
          mutatingUserUid={mutatingUserUid}
          onChangeYear={onChangeDuesYear}
          onRefreshLedger={() => {
            onRefreshUsers();
            onRefreshDues();
          }}
          onSaveDuesRecord={onSaveDuesRecord}
          onSaveCoopSettings={onSaveCoopSettings}
          onSuspendUser={onSuspendUser}
          onApproveUser={onApproveUser}
        />
      ) : subView === 'announcements' ? (
        <CoopAnnouncementsAdminSection
          isFirebaseAdmin={isFirebaseAdmin}
          currentAdminUid={currentAdminUid}
          currentAdminName={currentAdminName}
          announcements={announcements}
          groupOptions={groupCodeOptions}
          loading={announcementsLoading}
          errorMessage={announcementsError}
          onRefresh={onRefreshAnnouncements}
          onSaveAnnouncement={onSaveAnnouncement}
          onDeleteAnnouncement={onDeleteAnnouncement}
        />
      ) : (
        <>
          {pendingUsersCount > 0 && (
            <div className="rounded-2xl border border-[#B58328]/60 bg-[#FDF6E7] px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-xs sm:text-sm font-semibold text-[#7A5512]">
                Ada <strong>{pendingUsersCount} akun pengguna</strong> menunggu persetujuan Anda untuk menggunakan aplikasi.
              </div>
              <button
                type="button"
                onClick={() => {
                  setSubView('approvals');
                  onRefreshUsers();
                }}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-[#1B4332] hover:bg-[#2D6A4F] text-white text-xs font-bold whitespace-nowrap shrink-0 self-start sm:self-auto"
              >
                Tinjau &amp; Setujui &rarr;
              </button>
            </div>
          )}

      {/* Filter Bar */}
      <section
        aria-label="Filter Variabel Penelitian"
        className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end"
      >
        <div>
          <label htmlFor="res-village" className="block text-xs font-bold text-slate-700 mb-1">
            Filter Desa
          </label>
          <select
            id="res-village"
            value={villageFilter}
            onChange={(e) => setVillageFilter(e.target.value)}
            className="w-full min-h-[48px] px-3 rounded-xl border-[1.5px] border-[#CBD5E1] bg-white text-sm font-semibold"
          >
            <option value="ALL">Semua Desa ({villageOptions.length})</option>
            {villageOptions.map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="res-group" className="block text-xs font-bold text-slate-700 mb-1">
            Filter Kode Kelompok Tani
          </label>
          <select
            id="res-group"
            value={groupCodeFilter}
            onChange={(e) => setGroupCodeFilter(e.target.value)}
            className="w-full min-h-[48px] px-3 rounded-xl border-[1.5px] border-[#CBD5E1] bg-white text-sm font-semibold"
          >
            <option value="ALL">Semua Kode Kelompok ({groupCodeOptions.length})</option>
            {groupCodeOptions.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="res-cohort" className="block text-xs font-bold text-slate-700 mb-1">
            Filter Kelompok Perlakuan
          </label>
          <select
            id="res-cohort"
            value={cohortFilter}
            onChange={(e) => setCohortFilter(e.target.value as 'ALL' | TreatmentCohort)}
            className="w-full min-h-[48px] px-3 rounded-xl border-[1.5px] border-[#CBD5E1] bg-white text-sm font-semibold"
          >
            <option value="ALL">Semua Kelompok Perlakuan</option>
            <option value="PERLAKUAN_PMH_UTAMA">Dosis Presisi Utama</option>
            <option value="DEMPLOT_PENDAMPINGAN">Demplot Pendampingan</option>
            <option value="BLOK_KONTROL_SWADAYA">Blok Kontrol Swadaya</option>
          </select>
        </div>

        <button
          type="button"
          onClick={handleResetFilters}
          className="min-h-[48px] px-4 py-2 rounded-xl border-[1.5px] border-[#CBD5E1] bg-[#F8FAFC] hover:bg-slate-100 text-sm font-bold text-[#0F172A] flex items-center justify-center gap-2"
        >
          <RotateCcw className="w-4 h-4" aria-hidden="true" />
          <span>Reset Filter</span>
        </button>
      </section>

      {/* Program Aggregation KPI Cards */}
      <section aria-label="Kartu Agregasi Program Pengabdian" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5">
          <div className="text-xs font-bold text-slate-600 uppercase">
            Petani Binaan &amp; Luas Lahan
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-[#1B4332] tabular-nums">
              {agg.uniqueFarmersCount}
            </span>
            <span className="text-sm font-semibold text-slate-600">petani unik</span>
          </div>
          <div className="mt-2 text-xs text-slate-600 tabular-nums">
            <strong className="text-[#0F172A]">{agg.totalBlocks} blok</strong> · Total luas:{' '}
            <strong className="text-[#0F172A]">{agg.totalAreaHa} ha</strong>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5">
          <div className="text-xs font-bold text-slate-600 uppercase">
            Rata-rata Produktivitas &amp; BJR
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-[#0F172A] tabular-nums">
              {agg.avgProductivityTonHaYr.toFixed(1)}
            </span>
            <span className="text-sm font-semibold text-slate-600">ton/ha/thn</span>
          </div>
          <div className="mt-2 text-xs text-slate-600 tabular-nums">
            BJR tertimbang: <strong className="text-[#0F172A]">{agg.avgWeightedBjr.toFixed(2)} kg</strong>
            {agg.estimatedProductivityBlocksCount > 0
              ? ` · ${agg.estimatedProductivityBlocksCount} blok masih estimasi (1× panen)`
              : ''}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5">
          <div className="text-xs font-bold text-slate-600 uppercase">
            Kepatuhan Dosis Presisi
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-[#2D6A4F] tabular-nums">
              {agg.avgFertilizerCompliancePct}%
            </span>
            <span className="text-sm font-semibold text-slate-600">realisasi sak</span>
          </div>
          <div className="mt-3 w-full h-2.5 bg-slate-200 rounded-full overflow-hidden">
            <div
              className="h-full bg-[#2D6A4F] rounded-full"
              style={{ width: `${agg.avgFertilizerCompliancePct}%` }}
            />
          </div>
        </div>

        <div
          className={`rounded-2xl border p-5 shadow-xs ${
            agg.criticalOptCasesCount > 0
              ? 'bg-[#FDECEC] border-[#9B2226]/60 text-[#9B2226]'
              : 'bg-white border-slate-200/90 text-[#1B4332]'
          }`}
        >
          <div className="text-xs font-bold uppercase">Peringatan Dini OPT Kritis</div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold tabular-nums">
              {agg.criticalOptCasesCount}
            </span>
            <span className="text-sm font-semibold">kasus aktif</span>
          </div>
          <div className="mt-2 text-xs font-medium">
            {agg.criticalOptCasesCount > 0
              ? `Ganoderma / Ulat Api memerlukan pendampingan PHT${
                  agg.resolvedCriticalOptCasesCount > 0
                    ? ` (${agg.resolvedCriticalOptCasesCount} terkendali/selesai)`
                    : ''
                }`
              : agg.resolvedCriticalOptCasesCount > 0
              ? `Tidak ada kasus aktif (${agg.resolvedCriticalOptCasesCount} kasus lama terkendali/selesai)`
              : 'Tidak ada kasus OPT kritis terverifikasi pada filter aktif'}
          </div>
        </div>
      </section>

      {/* Cohort Comparison Strip */}
      <section className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 space-y-3">
        <h2 className="text-base font-bold text-[#0F172A]">
          Perbandingan Kinerja per Kelompok Perlakuan Riset
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {agg.cohortSummaries.map((cs) => (
            <div
              key={cs.cohort}
              className="p-4 rounded-xl bg-[#F8FAFC] space-y-2"
            >
              <div className="text-sm font-extrabold text-[#1B4332]">{cs.label}</div>
              <div className="grid grid-cols-2 gap-2 text-xs tabular-nums">
                <div>
                  <span className="text-slate-600 block">Blok / Luas</span>
                  <strong className="text-sm text-[#0F172A]">
                    {cs.blockCount} blok ({cs.totalAreaHa} ha)
                  </strong>
                </div>
                <div>
                  <span className="text-slate-600 block">Produktivitas</span>
                  <strong className="text-sm text-[#0F172A]">
                    {cs.avgProductivityTonHaYr.toFixed(1)} t/ha/thn
                  </strong>
                </div>
                <div>
                  <span className="text-slate-600 block">BJR Tertimbang</span>
                  <strong className="text-sm text-[#0F172A]">{cs.avgWeightedBjr.toFixed(2)} kg</strong>
                </div>
                <div>
                  <span className="text-slate-600 block">Kepatuhan Pupuk</span>
                  <strong className="text-sm text-[#2D6A4F]">{cs.avgCompliancePct}%</strong>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Critical OPT Early Warning List (when any) */}
      {agg.criticalOptReports.length > 0 && (
        <section className="rounded-2xl border-[1.5px] border-[#9B2226] bg-[#FDECEC] p-5 space-y-3">
          <div className="flex items-center gap-2 text-[#9B2226]">
            <AlertOctagon className="w-5 h-5 shrink-0" aria-hidden="true" />
            <h2 className="text-base font-extrabold">
              Daftar Kasus OPT Kritis Terverifikasi (Lintas Desa)
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {agg.criticalOptReports.map(({ report, block, symptomTitle }) => (
              <div
                key={report.id}
                className="p-4 rounded-xl bg-white border border-[#9B2226] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="text-sm font-extrabold text-[#9B2226]">{symptomTitle}</div>
                  <div className="text-xs font-semibold text-[#0F172A] mt-0.5">
                    {block.farmer_name} · {block.village_name} ({block.farmer_group_code})
                  </div>
                  <div className="text-xs text-slate-600 mt-0.5 tabular-nums">
                    Skor Bukti {report.evidence_score}% · Cek ulang: {report.recheck_date}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onInspectBlock(block.id)}
                  className="min-h-[48px] px-3.5 py-2 rounded-xl bg-[#9B2226] text-white text-xs font-bold whitespace-nowrap shrink-0"
                >
                  Tinjau Blok
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Cross-Block Chronic OPT Hotspot Summary */}
      {crossBlockHotspots.totalMappedPalms > 0 && (
        <section
          data-testid="researcher-hotspot-summary"
          className="rounded-2xl border border-slate-200/90 bg-white shadow-xs p-5 space-y-3"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[#0F172A]">
              <MapPin className="w-5 h-5 text-[#1B4332] shrink-0" aria-hidden="true" />
              <h2 className="text-base font-extrabold">
                Pemantauan Hotspot OPT Kronis Lintas Blok (Baris × Pokok &amp; GPS)
              </h2>
            </div>
            <div className="text-xs font-bold text-slate-700 tabular-nums">
              {crossBlockHotspots.totalMappedPalms} titik ·{' '}
              <span className="text-[#9B2226]">{crossBlockHotspots.activeCount} aktif</span> ·{' '}
              <span className="text-[#B58328]">{crossBlockHotspots.treatedCount} dirawat</span> ·{' '}
              <span className="text-[#1B4332]">{crossBlockHotspots.controlledCount} terkendali</span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {crossBlockHotspots.blocksWithActiveSpread.map((entry) => (
              <div
                key={entry.block.id}
                className="p-3.5 rounded-xl bg-[#F8FAFC] border border-slate-200 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="text-sm font-extrabold text-[#0F172A] truncate">
                    {entry.block.block_name}
                  </div>
                  <div className="text-xs text-slate-600 truncate">
                    {entry.block.farmer_name} · {entry.primaryOptTitle}
                  </div>
                  <div className="text-xs font-bold mt-1 tabular-nums">
                    <span className="text-[#9B2226]">{entry.activeCount} aktif</span> ·{' '}
                    <span className="text-[#B58328]">{entry.treatedCount} dirawat</span> ·{' '}
                    <span className="text-[#1B4332]">{entry.controlledCount} aman</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onInspectBlock(entry.block.id)}
                  className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-[#0F172A] shrink-0"
                >
                  Tinjau
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Farmer Comparison Table */}
      <section className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h2 className="text-base font-bold text-[#0F172A]">
            Tabel Evaluasi &amp; Perbandingan Antarpetani Binaan
          </h2>
          <span className="text-xs font-semibold text-slate-600 tabular-nums">
            Menampilkan {agg.rows.length} dari {blocks.length} blok
          </span>
        </div>

        {agg.rows.length === 0 ? (
          <div className="p-8 text-center space-y-3">
            <div className="text-sm font-semibold text-slate-700">
              {blocks.length === 0
                ? 'Belum ada data kebun petani yang terdaftar di cloud saat ini.'
                : 'Tidak ada petani binaan yang sesuai dengan kombinasi filter saat ini.'}
            </div>
            {blocks.length > 0 && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="min-h-[48px] px-4 py-2 rounded-xl bg-[#1B4332] text-white text-sm font-bold"
              >
                Tampilkan Semua Data
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="px-4 py-2 text-[11px] font-medium text-slate-500 bg-slate-50 border-b border-slate-200 sm:hidden">
              Geser tabel ke samping untuk melihat seluruh kolom &rarr;
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[920px] text-left border-collapse">
              <thead>
                <tr className="bg-[#F8FAFC] border-b border-slate-200 text-xs font-bold text-slate-600 uppercase">
                  <th className="px-4 py-3">Nama Petani</th>
                  <th className="px-4 py-3">Desa</th>
                  <th className="px-4 py-3">Kode Kelompok</th>
                  <th className="px-4 py-3">Perlakuan Riset</th>
                  <th className="px-3 py-3 text-center">Lahan</th>
                  <th className="px-4 py-3 text-right">Target Produksi</th>
                  <th className="px-4 py-3 text-right">Realisasi</th>
                  <th className="px-4 py-3 text-right">BJR</th>
                  <th className="px-4 py-3 text-right">Kepatuhan Pupuk</th>
                  <th className="px-4 py-3">Status Kesehatan</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {agg.rows.map(({ block, metrics }) => (
                  <tr key={block.id} className="hover:bg-slate-50/75">
                    <td className="px-4 py-3.5 font-bold text-[#0F172A] whitespace-nowrap">
                      {block.farmer_name}
                      <div className="text-xs font-normal text-slate-500">{block.block_name}</div>
                    </td>
                    <td className="px-4 py-3.5 text-slate-700 whitespace-nowrap">
                      {block.village_name}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs font-bold text-[#0F172A] whitespace-nowrap">
                      {block.farmer_group_code}
                    </td>
                    <td className="px-4 py-3.5 text-xs font-semibold text-slate-700 whitespace-nowrap">
                      {COHORT_LABELS[block.treatment_cohort]}
                    </td>
                    <td className="px-3 py-3.5 text-center font-bold text-[#1B4332] whitespace-nowrap">
                      {metrics.landClass}
                    </td>
                    <td className="px-4 py-3.5 text-right tabular-nums whitespace-nowrap">
                      {metrics.targetYieldTonHaYr.toFixed(1)} t/ha
                    </td>
                    <td className="px-4 py-3.5 text-right font-bold tabular-nums whitespace-nowrap">
                      {metrics.annualizedProductivityTonHaYr.toFixed(1)} t/ha
                    </td>
                    <td className="px-4 py-3.5 text-right font-semibold tabular-nums whitespace-nowrap">
                      {metrics.weightedAvgBjr.toFixed(2)} kg
                    </td>
                    <td className="px-4 py-3.5 text-right font-extrabold text-[#2D6A4F] tabular-nums whitespace-nowrap">
                      {metrics.fertilizerCompliancePct}%
                      <div className="text-[11px] font-medium text-slate-500">
                        {metrics.realizedSacksYear}/{metrics.recommendedSacksYear} sak · {metrics.recommendationEngineLabel}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <span
                        className={`text-xs font-extrabold ${
                          metrics.healthStatus === 'HIJAU'
                            ? 'text-[#1B4332]'
                            : metrics.healthStatus === 'KUNING'
                            ? 'text-[#B58328]'
                            : 'text-[#9B2226]'
                        }`}
                      >
                        {metrics.healthStatus} · {metrics.healthLabel}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onInspectBlock(block.id)}
                        className="min-h-[40px] px-3 py-1.5 rounded-lg border border-[#CBD5E1] hover:bg-slate-100 text-xs font-bold text-[#0F172A]"
                      >
                        Buka Blok
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          </>
        )}
      </section>
        </>
      )}
    </div>
  );
};
