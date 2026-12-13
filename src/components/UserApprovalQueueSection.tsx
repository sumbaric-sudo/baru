import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  PauseCircle,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  ShieldX,
  Trash2,
  UserCheck,
  UserX,
} from 'lucide-react';
import {
  PERMANENT_BAN_CONFIRM_WORD,
  canAdminDeleteUserPermanently,
  canAdminManageAdminRole,
  canAdminMutateUserStatus,
  countApprovalStatuses,
  filterUsersForApprovalQueue,
  isPermanentBanConfirmationValid,
  type ManagedUserRecord,
  type UserApprovalStatus,
} from '../utils/approvalUtils';

interface UserApprovalQueueSectionProps {
  isFirebaseAdmin: boolean;
  currentAdminUid: string | null;
  users: ManagedUserRecord[];
  loading: boolean;
  errorMessage: string;
  mutatingUid: string | null;
  onRefreshUsers: () => void;
  onApproveUser: (uid: string) => Promise<boolean | void>;
  onSuspendUser: (uid: string, reason: string) => Promise<boolean | void>;
  onRejectUser: (uid: string, reason: string) => Promise<void>;
  onRevokeUser: (uid: string) => Promise<void>;
  onGrantAdmin?: (uid: string, email: string) => Promise<boolean | void>;
  onRevokeAdmin?: (uid: string) => Promise<boolean | void>;
  onDeleteUser?: (uid: string) => Promise<boolean | void>;
}

function formatDateTimeId(iso?: string | null): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const UserApprovalQueueSection: React.FC<UserApprovalQueueSectionProps> = ({
  isFirebaseAdmin,
  currentAdminUid,
  users,
  loading,
  errorMessage,
  mutatingUid,
  onRefreshUsers,
  onApproveUser,
  onSuspendUser,
  onRejectUser,
  onRevokeUser,
  onGrantAdmin,
  onRevokeAdmin,
  onDeleteUser,
}) => {
  const [statusFilter, setStatusFilter] = useState<'ALL' | UserApprovalStatus>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [rejectingUid, setRejectingUid] = useState<string | null>(null);
  const [rejectionInput, setRejectionInput] = useState('');
  const [suspendingUid, setSuspendingUid] = useState<string | null>(null);
  const [suspensionInput, setSuspensionInput] = useState('');
  const [revokingUid, setRevokingUid] = useState<string | null>(null);
  const [deletingUid, setDeletingUid] = useState<string | null>(null);
  const [deleteConfirmInput, setDeleteConfirmInput] = useState('');
  const [adminConfirm, setAdminConfirm] = useState<{
    uid: string;
    mode: 'grant' | 'revoke';
  } | null>(null);

  const counts = useMemo(() => countApprovalStatuses(users), [users]);
  const filteredUsers = useMemo(
    () => filterUsersForApprovalQueue(users, statusFilter, searchQuery),
    [users, statusFilter, searchQuery]
  );

  return (
    <div className="space-y-5">
      {!isFirebaseAdmin && (
        <div
          role="alert"
          className="rounded-2xl border border-[#B58328]/60 bg-[#FDF6E7] p-4 flex items-start gap-3 text-xs sm:text-sm text-[#7A5512]"
        >
          <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <strong className="block font-extrabold">
              Akun Google Anda Bukan Admin Terdaftar
            </strong>
            <span>
              Untuk menyetujui atau menolak akses pengguna baru di database cloud, masuklah menggunakan akun Google Owner/Admin yang terdaftar.
            </span>
          </div>
        </div>
      )}

      {/* Summary KPI strip */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
        <div className="bg-white rounded-2xl border border-[#B58328]/40 p-4 shadow-xs">
          <div className="text-[11px] font-bold uppercase text-[#7A5512]">
            Menunggu Persetujuan
          </div>
          <div className="mt-1.5 text-2xl font-extrabold text-[#7A5512] tabular-nums">
            {counts.pending}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-xs">
          <div className="text-[11px] font-bold uppercase text-[#1B4332]">Aktif / Disetujui</div>
          <div className="mt-1.5 text-2xl font-extrabold text-[#1B4332] tabular-nums">
            {counts.approved}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-orange-300/70 p-4 shadow-xs">
          <div className="text-[11px] font-bold uppercase text-[#9A3412]">
            Dibekukan (Iuran Kas)
          </div>
          <div className="mt-1.5 text-2xl font-extrabold text-[#9A3412] tabular-nums">
            {counts.suspended}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-xs">
          <div className="text-[11px] font-bold uppercase text-[#9B2226]">Ditolak</div>
          <div className="mt-1.5 text-2xl font-extrabold text-[#9B2226] tabular-nums">
            {counts.rejected}
          </div>
        </div>
        <div className="col-span-2 md:col-span-1 bg-white rounded-2xl border border-slate-200/90 p-4 shadow-xs">
          <div className="text-[11px] font-bold uppercase text-slate-600">Total Akun</div>
          <div className="mt-1.5 text-2xl font-extrabold text-[#0F172A] tabular-nums">
            {counts.total}
          </div>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-4 space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div
            role="group"
            aria-label="Filter status persetujuan pengguna"
            className="flex flex-wrap gap-1.5"
          >
            {(
              [
                { id: 'ALL', label: `Semua (${counts.total})` },
                { id: 'pending', label: `Menunggu (${counts.pending})` },
                { id: 'approved', label: `Aktif (${counts.approved})` },
                { id: 'suspended', label: `Dibekukan (${counts.suspended})` },
                { id: 'rejected', label: `Ditolak (${counts.rejected})` },
              ] as const
            ).map((tab) => {
              const active = statusFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                    active
                      ? 'bg-[#1B4332] text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200/70'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-col sm:flex-row gap-2 w-full md:w-auto">
            <div className="relative flex-1 md:w-72">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama, email, desa, kelompok..."
                aria-label="Cari pengguna pendaftar"
                className="w-full min-h-[42px] pl-9 pr-3 py-1.5 rounded-xl border border-slate-300 text-xs sm:text-sm font-medium focus:border-[#1B4332] focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={onRefreshUsers}
              disabled={loading || !isFirebaseAdmin}
              className="min-h-[42px] px-3.5 py-2 rounded-xl border border-[#CBD5E1] bg-white hover:bg-slate-50 disabled:opacity-50 text-xs font-bold text-[#0F172A] flex items-center justify-center gap-1.5 shrink-0"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>Muat Ulang</span>
            </button>
          </div>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="rounded-xl bg-[#FDECEC] border border-[#9B2226] px-3.5 py-2.5 flex items-start gap-2 text-xs font-semibold text-[#9B2226]"
          >
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        )}
      </div>

      {/* Queue List */}
      {loading && users.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200/90 p-8 text-center text-sm text-slate-600">
          Memuat daftar pengguna dari cloud...
        </div>
      ) : filteredUsers.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200/90 p-8 text-center space-y-1.5">
          <div className="text-sm font-bold text-[#0F172A]">
            Tidak ada pengguna pada filter ini
          </div>
          <p className="text-xs text-slate-500">
            Pengguna baru atau akun lama yang belum disetujui akan otomatis muncul di sini setelah login Google.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3">
          {filteredUsers.map((u) => {
            const isBusy = mutatingUid === u.uid;
            const canMutate = canAdminMutateUserStatus(isFirebaseAdmin, currentAdminUid, u);
            const canManageAdmin = canAdminManageAdminRole(isFirebaseAdmin, currentAdminUid, u);
            const canDeletePermanently = canAdminDeleteUserPermanently(
              isFirebaseAdmin,
              currentAdminUid,
              u
            );
            const isTargetAdmin = Boolean(u.isAdmin);
            const isSelf = currentAdminUid === u.uid;
            const isRejectOpen = rejectingUid === u.uid;
            const isSuspendOpen = suspendingUid === u.uid;
            const isRevokeOpen = revokingUid === u.uid;
            const isDeleteOpen = deletingUid === u.uid;
            const isGrantAdminOpen =
              adminConfirm?.uid === u.uid && adminConfirm.mode === 'grant';
            const isRevokeAdminOpen =
              adminConfirm?.uid === u.uid && adminConfirm.mode === 'revoke';

            return (
              <article
                key={u.uid}
                className={`bg-white rounded-2xl border p-4 sm:p-5 shadow-xs space-y-3.5 ${
                  u.approvalStatus === 'pending'
                    ? 'border-[#B58328]/70'
                    : u.approvalStatus === 'suspended'
                    ? 'border-[#C2410C]/60 bg-orange-50/15'
                    : u.approvalStatus === 'rejected'
                    ? 'border-[#9B2226]/40'
                    : 'border-slate-200/90'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-extrabold text-[#0F172A] break-words">
                        {u.displayName}
                      </h3>
                      {u.approvalStatus === 'pending' && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#FDF6E7] border border-[#B58328]/50 text-[#7A5512] text-[11px] font-bold">
                          <Clock className="w-3 h-3" aria-hidden="true" />
                          <span>Menunggu Persetujuan</span>
                        </span>
                      )}
                      {u.approvalStatus === 'approved' && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-50 border border-[#2D6A4F]/40 text-[#1B4332] text-[11px] font-bold">
                          <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                          <span>Disetujui / Aktif</span>
                        </span>
                      )}
                      {u.approvalStatus === 'suspended' && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#FFF5EC] border border-[#C2410C]/50 text-[#9A3412] text-[11px] font-bold">
                          <PauseCircle className="w-3 h-3" aria-hidden="true" />
                          <span>Dibekukan (Iuran Kas)</span>
                        </span>
                      )}
                      {u.approvalStatus === 'rejected' && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#FDECEC] border border-[#9B2226]/40 text-[#9B2226] text-[11px] font-bold">
                          <ShieldX className="w-3 h-3" aria-hidden="true" />
                          <span>Ditolak</span>
                        </span>
                      )}
                      {u.isLegacyMissingStatus && (
                        <span className="px-2 py-0.5 rounded-lg bg-slate-100 border border-slate-300 text-slate-700 text-[11px] font-semibold">
                          Akun Lama
                        </span>
                      )}
                      {isTargetAdmin && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-100 border border-[#1B4332]/25 text-[#1B4332] text-[11px] font-bold">
                          <ShieldCheck className="w-3 h-3 text-[#1B4332]" aria-hidden="true" />
                          <span>Admin</span>
                        </span>
                      )}
                    </div>

                    <div className="text-xs sm:text-sm font-medium text-slate-600 break-all">
                      {u.email || 'Email Google belum tersinkron'}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Terdaftar: {formatDateTimeId(u.createdAtIso)} · Pembaruan terakhir:{' '}
                      {formatDateTimeId(u.updatedAtIso)}
                    </div>
                  </div>

                  {/* Primary Action Controls */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {isSelf ? (
                      <span className="text-xs font-semibold text-slate-500 px-2.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200">
                        Akun Anda Saat Ini
                      </span>
                    ) : (
                      <>
                        {u.approvalStatus !== 'approved' && (
                          <button
                            type="button"
                            disabled={!canMutate || isBusy}
                            onClick={() => {
                              setRejectingUid(null);
                              setSuspendingUid(null);
                              setRevokingUid(null);
                              setAdminConfirm(null);
                              setDeletingUid(null);
                              setDeleteConfirmInput('');
                              void onApproveUser(u.uid);
                            }}
                            className="min-h-[42px] px-4 py-2 rounded-xl bg-[#1B4332] hover:bg-[#2D6A4F] disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 transition-colors"
                          >
                            <UserCheck className="w-4 h-4" aria-hidden="true" />
                            <span>
                              {isBusy
                                ? 'Memproses...'
                                : u.approvalStatus === 'suspended'
                                ? 'Aktifkan Kembali Akses'
                                : 'Setujui Akses'}
                            </span>
                          </button>
                        )}

                        {u.approvalStatus === 'pending' && !isRejectOpen && (
                          <button
                            type="button"
                            disabled={!canMutate || isBusy}
                            onClick={() => {
                              setRevokingUid(null);
                              setSuspendingUid(null);
                              setAdminConfirm(null);
                              setDeletingUid(null);
                              setDeleteConfirmInput('');
                              setRejectionInput('');
                              setRejectingUid(u.uid);
                            }}
                            className="min-h-[42px] px-3.5 py-2 rounded-xl border border-[#9B2226]/50 bg-[#FDECEC] hover:bg-red-100 disabled:opacity-50 text-[#9B2226] text-xs font-bold flex items-center gap-1.5 transition-colors"
                          >
                            <UserX className="w-4 h-4" aria-hidden="true" />
                            <span>Tolak</span>
                          </button>
                        )}

                        {(u.approvalStatus === 'rejected' || u.approvalStatus === 'suspended') && (
                          <button
                            type="button"
                            disabled={!canMutate || isBusy}
                            onClick={() => {
                              setRejectingUid(null);
                              setSuspendingUid(null);
                              setAdminConfirm(null);
                              setDeletingUid(null);
                              setDeleteConfirmInput('');
                              void onRevokeUser(u.uid);
                            }}
                            className="min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-50 text-slate-700 text-xs font-bold transition-colors"
                          >
                            Kembalikan ke Antrean
                          </button>
                        )}

                        {u.approvalStatus === 'approved' && !isTargetAdmin && !isSuspendOpen && (
                          <button
                            type="button"
                            disabled={!canMutate || isBusy}
                            onClick={() => {
                              setRejectingUid(null);
                              setRevokingUid(null);
                              setAdminConfirm(null);
                              setDeletingUid(null);
                              setDeleteConfirmInput('');
                              setSuspensionInput('');
                              setSuspendingUid(u.uid);
                            }}
                            className="min-h-[42px] px-3.5 py-2 rounded-xl border border-[#C2410C]/50 bg-[#FFF5EC] hover:bg-orange-100 disabled:opacity-50 text-[#9A3412] text-xs font-bold flex items-center gap-1.5 transition-colors"
                          >
                            <PauseCircle className="w-4 h-4" aria-hidden="true" />
                            <span>Bekukan (Iuran)</span>
                          </button>
                        )}

                        {u.approvalStatus === 'approved' && !isTargetAdmin && !isRevokeOpen && (
                          <button
                            type="button"
                            disabled={!canMutate || isBusy}
                            onClick={() => {
                              setRejectingUid(null);
                              setSuspendingUid(null);
                              setAdminConfirm(null);
                              setDeletingUid(null);
                              setDeleteConfirmInput('');
                              setRevokingUid(u.uid);
                            }}
                            className="min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-[#FDECEC] hover:border-[#9B2226]/40 hover:text-[#9B2226] disabled:opacity-50 text-slate-700 text-xs font-bold transition-colors"
                          >
                            Cabut Akses
                          </button>
                        )}

                        {!isTargetAdmin &&
                          canManageAdmin &&
                          onGrantAdmin &&
                          !isGrantAdminOpen && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => {
                                setRejectingUid(null);
                                setSuspendingUid(null);
                                setRevokingUid(null);
                                setDeletingUid(null);
                                setDeleteConfirmInput('');
                                setAdminConfirm({ uid: u.uid, mode: 'grant' });
                              }}
                              className="min-h-[42px] px-3.5 py-2 rounded-xl border border-[#1B4332]/40 bg-emerald-50 hover:bg-emerald-100 disabled:opacity-50 text-[#1B4332] text-xs font-bold flex items-center gap-1.5 transition-colors"
                            >
                              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                              <span>Jadikan Admin</span>
                            </button>
                          )}

                        {isTargetAdmin &&
                          canManageAdmin &&
                          onRevokeAdmin &&
                          !isRevokeAdminOpen && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => {
                                setRejectingUid(null);
                                setSuspendingUid(null);
                                setRevokingUid(null);
                                setDeletingUid(null);
                                setDeleteConfirmInput('');
                                setAdminConfirm({ uid: u.uid, mode: 'revoke' });
                              }}
                              className="min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-[#FDECEC] hover:border-[#9B2226]/40 hover:text-[#9B2226] disabled:opacity-50 text-slate-700 text-xs font-bold flex items-center gap-1.5 transition-colors"
                            >
                              <ShieldX className="w-4 h-4" aria-hidden="true" />
                              <span>Cabut Admin</span>
                            </button>
                          )}

                        {canDeletePermanently && onDeleteUser && !isDeleteOpen && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => {
                              setRejectingUid(null);
                              setSuspendingUid(null);
                              setRevokingUid(null);
                              setAdminConfirm(null);
                              setDeleteConfirmInput('');
                              setDeletingUid(u.uid);
                            }}
                            className="min-h-[42px] px-3.5 py-2 rounded-xl border border-[#9B2226]/55 bg-white hover:bg-[#FDECEC] disabled:opacity-50 text-[#9B2226] text-xs font-bold flex items-center gap-1.5 transition-colors"
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                            <span>Ban / Hapus Permanen</span>
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>

                {/* Recognition Data Grid */}
                <div className="rounded-xl bg-[#F8FAFC] border border-slate-200/80 p-3 grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                  <div>
                    <span className="text-[11px] font-semibold text-slate-500 block">
                      Nama Lengkap
                    </span>
                    <strong className="text-[#0F172A]">
                      {u.fullName || <span className="font-normal text-slate-400">Belum diisi</span>}
                    </strong>
                  </div>
                  <div>
                    <span className="text-[11px] font-semibold text-slate-500 block">
                      Asal Desa
                    </span>
                    <strong className="text-[#0F172A]">
                      {u.villageName || <span className="font-normal text-slate-400">Belum diisi</span>}
                    </strong>
                  </div>
                  <div>
                    <span className="text-[11px] font-semibold text-slate-500 block">
                      Kelompok Tani
                    </span>
                    <strong className="text-[#0F172A]">
                      {u.farmerGroup || <span className="font-normal text-slate-400">Belum diisi</span>}
                    </strong>
                  </div>
                </div>

                {(u.approvalStatus === 'rejected' || u.approvalStatus === 'suspended') &&
                  u.rejectionReason && (
                    <div
                      className={`rounded-xl px-3 py-2 text-xs border ${
                        u.approvalStatus === 'suspended'
                          ? 'bg-[#FFF5EC] border-[#C2410C]/35 text-[#9A3412]'
                          : 'bg-[#FDECEC]/70 border-[#9B2226]/30 text-[#9B2226]'
                      }`}
                    >
                      <strong>
                        {u.approvalStatus === 'suspended'
                          ? 'Keterangan pembekuan iuran:'
                          : 'Alasan penolakan:'}
                      </strong>{' '}
                      {u.rejectionReason}
                    </div>
                  )}

                {/* Inline Temporary Freeze (Dues) Confirmation */}
                {isSuspendOpen && (
                  <div className="rounded-xl bg-[#FFF5EC] border border-[#C2410C]/45 p-3.5 space-y-2.5">
                    <div className="text-xs font-bold text-[#9A3412]">
                      Bekukan Sementara Akses Anggota (Data Kebun Tidak Dihapus)
                    </div>
                    <p className="text-[11px] text-[#7C2D12] leading-relaxed">
                      Semua catatan blok, pemupukan, panen, buku kas, dan Dokter Sawit anggota ini tetap tersimpan utuh di cloud. Begitu anggota melunasi iuran kas bulanan koperasi/kelompok tani, tekan <strong>Aktifkan Kembali Akses</strong> agar anggota langsung melanjutkan dari data terakhirnya.
                    </p>
                    <label
                      htmlFor={`suspend-reason-${u.uid}`}
                      className="block text-xs font-bold text-[#9A3412]"
                    >
                      Catatan Iuran / Koperasi (opsional, terlihat oleh anggota)
                    </label>
                    <input
                      id={`suspend-reason-${u.uid}`}
                      type="text"
                      maxLength={240}
                      value={suspensionInput}
                      onChange={(e) => setSuspensionInput(e.target.value)}
                      placeholder="Contoh: Belum melunasi iuran kas bulanan Keltan sesuai AD/ART."
                      className="w-full min-h-[42px] px-3 py-1.5 rounded-xl border border-[#C2410C]/40 bg-white text-xs sm:text-sm font-medium focus:outline-none focus:border-[#C2410C]"
                    />
                    <div className="flex flex-wrap justify-end gap-2">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          setSuspendingUid(null);
                          setSuspensionInput('');
                        }}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-700"
                      >
                        Batal
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          const reason = suspensionInput;
                          setSuspendingUid(null);
                          setSuspensionInput('');
                          void onSuspendUser(u.uid, reason);
                        }}
                        className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#C2410C] hover:bg-[#9A3412] text-white text-xs font-bold"
                      >
                        {isBusy ? 'Membekukan...' : 'Konfirmasi Bekukan Sementara'}
                      </button>
                    </div>
                  </div>
                )}

                {/* Inline Rejection Confirmation */}
                {isRejectOpen && (
                  <div className="rounded-xl bg-[#FDECEC]/60 border border-[#9B2226]/40 p-3.5 space-y-2.5">
                    <label
                      htmlFor={`reject-reason-${u.uid}`}
                      className="block text-xs font-bold text-[#9B2226]"
                    >
                      Catatan Alasan Penolakan (opsional, terlihat oleh pendaftar)
                    </label>
                    <input
                      id={`reject-reason-${u.uid}`}
                      type="text"
                      maxLength={240}
                      value={rejectionInput}
                      onChange={(e) => setRejectionInput(e.target.value)}
                      placeholder="Contoh: Belum terdaftar sebagai anggota kelompok binaan."
                      className="w-full min-h-[42px] px-3 py-1.5 rounded-xl border border-[#9B2226]/40 bg-white text-xs sm:text-sm font-medium focus:outline-none focus:border-[#9B2226]"
                    />
                    <div className="flex flex-wrap justify-end gap-2">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          setRejectingUid(null);
                          setRejectionInput('');
                        }}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-700"
                      >
                        Batal
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          const reason = rejectionInput;
                          setRejectingUid(null);
                          setRejectionInput('');
                          void onRejectUser(u.uid, reason);
                        }}
                        className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#9B2226] hover:bg-red-800 text-white text-xs font-bold"
                      >
                        {isBusy ? 'Menolak...' : 'Konfirmasi Tolak'}
                      </button>
                    </div>
                  </div>
                )}

                {/* Inline Revocation Confirmation */}
                {isRevokeOpen && (
                  <div className="rounded-xl bg-[#FDF6E7] border border-[#B58328]/50 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div className="text-xs font-semibold text-[#7A5512]">
                      Cabut akses pengguna ini? Akun ini akan kembali masuk status menunggu persetujuan dan tidak dapat membuka aplikasi hingga disetujui ulang.
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setRevokingUid(null)}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-700"
                      >
                        Batal
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          setRevokingUid(null);
                          void onRevokeUser(u.uid);
                        }}
                        className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#9B2226] text-white text-xs font-bold"
                      >
                        {isBusy ? 'Memproses...' : 'Ya, Cabut Akses'}
                      </button>
                    </div>
                  </div>
                )}

                {/* Inline Grant / Revoke Admin Confirmation */}
                {isGrantAdminOpen && onGrantAdmin && u.email && (
                  <div className="rounded-xl bg-emerald-50 border border-[#2D6A4F]/40 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div className="text-xs font-semibold text-[#1B4332]">
                      Angkat <strong>{u.displayName}</strong> ({u.email}) sebagai Admin? Admin dapat menyetujui anggota, mengelola iuran kas, mengirim pengumuman, dan mengakses Dasbor Monitoring Riset.
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setAdminConfirm(null)}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-700"
                      >
                        Batal
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          const targetEmail = u.email ?? '';
                          setAdminConfirm(null);
                          void onGrantAdmin(u.uid, targetEmail);
                        }}
                        className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#1B4332] hover:bg-[#2D6A4F] text-white text-xs font-bold"
                      >
                        {isBusy ? 'Memproses...' : 'Ya, Jadikan Admin'}
                      </button>
                    </div>
                  </div>
                )}

                {isRevokeAdminOpen && onRevokeAdmin && (
                  <div className="rounded-xl bg-[#FDF6E7] border border-[#B58328]/50 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div className="text-xs font-semibold text-[#7A5512]">
                      Cabut hak Admin dari <strong>{u.displayName}</strong>? Akun ini akan kembali menjadi anggota petani biasa (tetap disetujui) dan tidak lagi dapat mengakses Dasbor Peneliti.
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setAdminConfirm(null)}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-700"
                      >
                        Batal
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          setAdminConfirm(null);
                          void onRevokeAdmin(u.uid);
                        }}
                        className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#9B2226] hover:bg-red-800 text-white text-xs font-bold"
                      >
                        {isBusy ? 'Memproses...' : 'Ya, Cabut Admin'}
                      </button>
                    </div>
                  </div>
                )}

                {/* Inline Permanent Ban / Delete Confirmation */}
                {isDeleteOpen && onDeleteUser && (
                  <div className="rounded-xl bg-[#FDECEC] border-[1.5px] border-[#9B2226] p-3.5 space-y-2.5">
                    <div className="flex items-start gap-2 text-xs font-extrabold text-[#9B2226]">
                      <Trash2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>
                        Ban / Hapus Permanen Akun &ldquo;{u.displayName}&rdquo;
                      </span>
                    </div>
                    <p className="text-[11px] text-[#7F1D1D] leading-relaxed">
                      Tindakan ini <strong>tidak dapat dibatalkan</strong>. Profil akun, seluruh blok kebun, catatan panen, pemupukan, buku kas, laporan Dokter Sawit, foto, harga kios kustom, dan catatan iuran koperasi milik akun ini akan dihapus permanen dari database aplikasi. Identitas login Google tetap tercatat di Firebase Authentication; sesi aktif pengguna akan langsung keluar dan jika login lagi, akun tersebut diperlakukan sebagai pendaftar baru yang perlu persetujuan ulang.
                    </p>
                    <label
                      htmlFor={`delete-confirm-${u.uid}`}
                      className="block text-xs font-bold text-[#9B2226]"
                    >
                      Ketik <strong>{PERMANENT_BAN_CONFIRM_WORD}</strong> untuk mengonfirmasi:
                    </label>
                    <input
                      id={`delete-confirm-${u.uid}`}
                      type="text"
                      autoComplete="off"
                      value={deleteConfirmInput}
                      onChange={(e) => setDeleteConfirmInput(e.target.value)}
                      placeholder={`Ketik ${PERMANENT_BAN_CONFIRM_WORD}`}
                      className="w-full min-h-[42px] px-3 py-1.5 rounded-xl border border-[#9B2226]/50 bg-white text-xs sm:text-sm font-bold text-[#0F172A] focus:outline-none focus:border-[#9B2226]"
                    />
                    <div className="flex flex-wrap justify-end gap-2">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          setDeletingUid(null);
                          setDeleteConfirmInput('');
                        }}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-700"
                      >
                        Batal
                      </button>
                      <button
                        type="button"
                        disabled={
                          isBusy || !isPermanentBanConfirmationValid(deleteConfirmInput)
                        }
                        onClick={() => {
                          if (!isPermanentBanConfirmationValid(deleteConfirmInput)) return;
                          setDeletingUid(null);
                          setDeleteConfirmInput('');
                          void onDeleteUser(u.uid);
                        }}
                        className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#9B2226] hover:bg-red-800 disabled:opacity-45 disabled:cursor-not-allowed text-white text-xs font-bold inline-flex items-center gap-1.5"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{isBusy ? 'Menghapus...' : 'Ya, Hapus Permanen'}</span>
                      </button>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
