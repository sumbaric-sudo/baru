import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  CheckCircle2,
  Clock,
  Cloud,
  Lock,
  LogOut,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  ShieldX,
  UserCheck,
  X,
} from 'lucide-react';
import type {
  ApplicantProfileState,
  ApprovalGateNotice,
} from '../firebase/FirebaseContext';
import {
  PRESET_FARMER_GROUP_OPTIONS,
  PRESET_VILLAGE_OPTIONS,
  type ApplicantRecognitionInput,
  type UserApprovalStatus,
} from '../utils/approvalUtils';
import { IdentityPresetChips } from './IdentityPresetChips';
import { PWAInstallButton } from './PWAInstallButton';

export interface WaitingApprovalUser {
  uid: string;
  email: string;
  displayName: string;
  status: 'pending' | 'rejected' | 'suspended';
}

interface AuthGateViewProps {
  isCheckingSession: boolean;
  signingIn: boolean;
  authError: string;
  approvalGateNotice: ApprovalGateNotice | null;
  waitingUser: WaitingApprovalUser | null;
  applicantProfile: ApplicantProfileState;
  onClearError: () => void;
  onClearApprovalNotice: () => void;
  onSignInWithGoogle: (recognitionInput?: ApplicantRecognitionInput) => void;
  onSwitchAccount: () => void;
  onSignOut: () => void;
  onRefreshStatus: () => Promise<{ status: UserApprovalStatus; online: boolean }>;
  onUpdateIdentity: (
    input: ApplicantRecognitionInput
  ) => Promise<{ ok: boolean; error?: string }>;
}

export const AuthGateView: React.FC<AuthGateViewProps> = ({
  isCheckingSession,
  signingIn,
  authError,
  approvalGateNotice,
  waitingUser,
  applicantProfile,
  onClearError,
  onClearApprovalNotice,
  onSignInWithGoogle,
  onSwitchAccount,
  onSignOut,
  onRefreshStatus,
  onUpdateIdentity,
}) => {
  const [fullName, setFullName] = useState('');
  const [villageName, setVillageName] = useState('');
  const [farmerGroup, setFarmerGroup] = useState('');
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [statusFeedback, setStatusFeedback] = useState('');
  const [savingIdentity, setSavingIdentity] = useState(false);
  const [identityFeedback, setIdentityFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Sync identity form cleanly when a signed-in waiting user changes or signs out
  useEffect(() => {
    if (waitingUser) {
      setFullName(applicantProfile.fullName || approvalGateNotice?.fullName || '');
      setVillageName(applicantProfile.villageName || approvalGateNotice?.villageName || '');
      setFarmerGroup(applicantProfile.farmerGroup || approvalGateNotice?.farmerGroup || '');
      setStatusFeedback('');
      setIdentityFeedback(null);
    } else if (approvalGateNotice?.identityUpdated) {
      setFullName('');
      setVillageName('');
      setFarmerGroup('');
    }
  }, [
    waitingUser?.uid,
    applicantProfile.fullName,
    applicantProfile.villageName,
    applicantProfile.farmerGroup,
    approvalGateNotice?.fullName,
    approvalGateNotice?.villageName,
    approvalGateNotice?.farmerGroup,
    approvalGateNotice?.identityUpdated,
  ]);

  const triggerGoogleLogin = () => {
    onSignInWithGoogle({
      fullName,
      villageName,
      farmerGroup,
    });
  };

  const handleManualStatusCheck = async () => {
    if (checkingStatus) return;
    setCheckingStatus(true);
    setStatusFeedback('');
    try {
      const res = await onRefreshStatus();
      if (!res.online) {
        setStatusFeedback(
          'Perangkat sedang offline. Sambungkan internet untuk memeriksa persetujuan terbaru.'
        );
      } else if (res.status === 'suspended') {
        setStatusFeedback(
          'Status saat ini: Akses akun sedang dibekukan sementara menunggu pelunasan iuran kas bulanan koperasi/kelompok tani. Data kebun Anda tetap aman tersimpan.'
        );
      } else if (res.status === 'rejected') {
        setStatusFeedback('Status saat ini: Akses akun masih ditolak oleh Owner/Admin.');
      } else if (res.status === 'pending') {
        setStatusFeedback(
          'Status saat ini: Masih menunggu persetujuan Owner/Admin. Halaman otomatis lanjut begitu disetujui.'
        );
      }
    } finally {
      setCheckingStatus(false);
    }
  };

  const handleSaveWaitingIdentity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingIdentity) return;
    setSavingIdentity(true);
    setIdentityFeedback(null);
    try {
      const res = await onUpdateIdentity({
        fullName,
        villageName,
        farmerGroup,
      });
      if (res.ok) {
        setIdentityFeedback({
          type: 'success',
          text: 'Identitas Nama / Desa / Kelompok Tani berhasil disimpan untuk Owner/Admin.',
        });
      } else {
        setIdentityFeedback({
          type: 'error',
          text: res.error || 'Gagal memperbarui identitas.',
        });
      }
    } finally {
      setSavingIdentity(false);
    }
  };

  const effectiveNoticeStatus =
    waitingUser?.status ?? approvalGateNotice?.status ?? null;
  const noticeEmail = waitingUser?.email || approvalGateNotice?.email || '';
  const noticeDisplayName =
    waitingUser?.displayName || approvalGateNotice?.displayName || '';
  const noticeFullName =
    (waitingUser ? applicantProfile.fullName : '') ||
    approvalGateNotice?.fullName ||
    '';
  const noticeVillage =
    (waitingUser ? applicantProfile.villageName : '') ||
    approvalGateNotice?.villageName ||
    '';
  const noticeGroup =
    (waitingUser ? applicantProfile.farmerGroup : '') ||
    approvalGateNotice?.farmerGroup ||
    '';
  const noticeRejectionReason =
    (waitingUser ? applicantProfile.rejectionReason : '') ||
    approvalGateNotice?.rejectionReason ||
    '';

  const noticeIdentitySummary = [noticeFullName, noticeVillage, noticeGroup]
    .filter(Boolean)
    .join(' · ');

  const showGateNoticeBox = Boolean(waitingUser || approvalGateNotice);

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex flex-col justify-center items-center px-4 pt-[calc(2rem+env(safe-area-inset-top))] pb-[calc(2rem+env(safe-area-inset-bottom))] sm:pt-[calc(2.5rem+env(safe-area-inset-top))] sm:pb-[calc(2.5rem+env(safe-area-inset-bottom))]">
      <div className="w-full max-w-lg space-y-5">
        <div className="text-center space-y-2.5">
          <div className="w-24 h-24 rounded-2xl bg-white border border-slate-200/90 shadow-xs flex items-center justify-center mx-auto p-1.5 overflow-hidden">
            <img
              src="/app-logo.png"
              alt="Logo PakarSawit — Mitra Petani Sawit Modern"
              width={88}
              height={88}
              className="w-full h-full object-contain"
            />
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#1B4332]">
            Buku Pakar Sawit
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 font-medium">
            Sistem Pendukung Keputusan &amp; Manajemen Kebun Kelapa Sawit
          </p>
        </div>

        <section
          aria-labelledby="auth-gate-title"
          className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 sm:p-7 space-y-5"
        >
          {isCheckingSession ? (
            <div className="py-10 text-center space-y-3">
              <div
                className="w-8 h-8 border-[3px] border-[#1B4332]/20 border-t-[#1B4332] rounded-full animate-spin mx-auto"
                aria-hidden="true"
              />
              <p className="text-sm font-semibold text-slate-700">
                Memeriksa status akun &amp; persetujuan Admin...
              </p>
            </div>
          ) : (
            <>
              <div className="border-b border-slate-200 pb-3.5 space-y-1">
                <div className="text-[11px] font-extrabold uppercase tracking-wide text-[#2D6A4F]">
                  {waitingUser?.status === 'suspended'
                    ? 'Akses Anggota · Pembekuan Sementara Iuran Kas'
                    : waitingUser
                    ? 'Langkah 1 dari 2 · Menunggu Persetujuan Admin'
                    : 'Langkah 1 dari 2 · Pendaftaran / Masuk Akun'}
                </div>
                <h2 id="auth-gate-title" className="text-lg sm:text-xl font-extrabold text-[#0F172A]">
                  {waitingUser?.status === 'suspended'
                    ? 'Akses Dibekukan Sementara'
                    : waitingUser
                    ? 'Menunggu Verifikasi Owner/Admin'
                    : 'Daftar atau Masuk dengan Akun Google'}
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  {waitingUser?.status === 'suspended'
                    ? 'Akses akun Anda ditangguhkan sementara sampai pelunasan iuran kas bulanan koperasi/kelompok tani dikonfirmasi oleh Owner/Admin. Seluruh catatan blok, panen, pupuk, kas, dan Dokter Sawit Anda tetap aman tersimpan dan langsung berlanjut begitu akses diaktifkan kembali.'
                    : waitingUser
                    ? 'Akun Anda tetap terhubung dan dipantau secara otomatis. Begitu Owner/Admin menyetujui, halaman ini otomatis masuk ke tahap berikutnya (Langkah 2 dari 2) tanpa perlu login ulang.'
                    : 'Masuk dengan akun Google Anda untuk mengakses aplikasi. Setiap akun baru maupun akun lama yang belum disetujui memerlukan persetujuan Owner/Admin terlebih dahulu.'}
                </p>
              </div>

              {/* Approval Waiting / Suspension / Rejection Status Box */}
              {showGateNoticeBox && effectiveNoticeStatus && (
                <div
                  role="status"
                  className={`rounded-xl border p-4 space-y-3 ${
                    effectiveNoticeStatus === 'rejected' ||
                    effectiveNoticeStatus === 'unverified_email'
                      ? 'bg-[#FDECEC] border-[#9B2226]/50 text-[#9B2226]'
                      : effectiveNoticeStatus === 'suspended'
                      ? 'bg-[#FFF5EC] border-[#C2410C]/50 text-[#9A3412]'
                      : 'bg-[#FDF6E7] border-[#B58328]/60 text-[#7A5512]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5 min-w-0">
                      {effectiveNoticeStatus === 'rejected' ||
                      effectiveNoticeStatus === 'unverified_email' ? (
                        <ShieldX className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
                      ) : effectiveNoticeStatus === 'suspended' ? (
                        <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
                      ) : (
                        <Clock className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
                      )}
                      <div className="space-y-1.5 min-w-0">
                        <div className="text-sm font-extrabold">
                          {effectiveNoticeStatus === 'unverified_email'
                            ? 'Email Google Belum Terverifikasi'
                            : effectiveNoticeStatus === 'suspended'
                            ? 'Akses Akun Dibekukan Sementara (Iuran Kas)'
                            : effectiveNoticeStatus === 'rejected'
                            ? noticeRejectionReason.toLowerCase().includes('dihapus permanen')
                              ? 'Akun Dihapus Permanen / Di-Ban'
                              : 'Akses Akun Belum Disetujui'
                            : 'Akun Dalam Antrean Persetujuan Admin'}
                        </div>
                        <p className="text-xs leading-relaxed">
                          {effectiveNoticeStatus === 'unverified_email' ? (
                            <>
                              Akun <strong>{noticeEmail || noticeDisplayName}</strong> tidak dapat masuk karena status email Google belum terverifikasi.
                            </>
                          ) : effectiveNoticeStatus === 'suspended' ? (
                            <>
                              Akses akun <strong>{noticeEmail || noticeDisplayName}</strong> saat ini dibekukan sementara terkait kewajiban iuran kas bulanan koperasi / kelompok tani sesuai AD/ART kelompok. <strong>Seluruh data kebun Anda tidak dihapus (aman tersimpan)</strong>—setelah melunasi iuran dan diaktifkan kembali oleh Owner/Admin, aplikasi otomatis berlanjut dari catatan terakhir Anda tanpa perlu input ulang.
                            </>
                          ) : effectiveNoticeStatus === 'rejected' ? (
                            noticeRejectionReason.toLowerCase().includes('dihapus permanen') ? (
                              <>
                                Akun <strong>{noticeEmail || noticeDisplayName}</strong> telah dihapus permanen oleh Owner/Admin dan seluruh data kebun lamanya dibersihkan. Anda perlu masuk/daftar ulang untuk membuat pengajuan akun baru.
                              </>
                            ) : (
                              <>
                                Akun <strong>{noticeEmail || noticeDisplayName}</strong> saat ini dibatasi dari menu utama karena pengajuannya belum disetujui Owner/Admin. Jika disetujui kembali, halaman akan otomatis lanjut.
                              </>
                            )
                          ) : (
                            <>
                              Akun <strong>{noticeEmail || noticeDisplayName}</strong> sudah masuk ke antrean persetujuan Owner/Admin. Halaman ini tersinkron otomatis dan akan langsung lanjut ke tahap pengisian kebun (Langkah 2 dari 2) saat disetujui tanpa login ulang.
                            </>
                          )}
                        </p>

                        {waitingUser &&
                          (effectiveNoticeStatus === 'pending' ||
                            effectiveNoticeStatus === 'suspended') && (
                            <div className="inline-flex items-center gap-2 text-[11px] font-bold text-[#1B4332] bg-white/90 border border-[#2D6A4F]/30 rounded-lg px-2.5 py-1">
                              <span
                                className="w-2 h-2 rounded-full bg-[#2D6A4F] animate-pulse shrink-0"
                                aria-hidden="true"
                              />
                              <span>
                                {effectiveNoticeStatus === 'suspended'
                                  ? 'Data kebun tersimpan aman · Otomatis aktif setelah konfirmasi iuran'
                                  : 'Sinkronisasi real-time aktif · Tidak perlu login ulang'}
                              </span>
                            </div>
                          )}

                        {noticeIdentitySummary && (
                          <div className="text-[11px] font-semibold bg-white/75 rounded-lg px-2.5 py-1 border border-black/10">
                            Identitas tercatat: <strong>{noticeIdentitySummary}</strong>
                          </div>
                        )}

                        {!waitingUser && approvalGateNotice?.identityUpdated && (
                          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#1B4332] bg-emerald-50 border border-[#2D6A4F]/30 rounded-lg px-2 py-1 mt-1">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>Identitas Nama / Desa / Kelompok Tani tersimpan untuk Admin.</span>
                          </div>
                        )}

                        {(effectiveNoticeStatus === 'rejected' ||
                          effectiveNoticeStatus === 'suspended') &&
                          noticeRejectionReason && (
                            <div className="mt-1.5 p-2 rounded-lg bg-white/85 border border-black/15 text-xs font-semibold">
                              Catatan Admin / Koperasi: {noticeRejectionReason}
                            </div>
                          )}
                      </div>
                    </div>

                    {!waitingUser && (
                      <button
                        type="button"
                        onClick={onClearApprovalNotice}
                        aria-label="Tutup pemberitahuan status persetujuan"
                        className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-lg hover:bg-black/5 shrink-0"
                      >
                        <X className="w-4 h-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>

                  {waitingUser && (
                    <div className="pt-1 space-y-2 border-t border-black/10">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            void handleManualStatusCheck();
                          }}
                          disabled={checkingStatus || signingIn}
                          className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#1B4332] hover:bg-[#2D6A4F] disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                        >
                          <RefreshCw
                            className={`w-3.5 h-3.5 shrink-0 ${checkingStatus ? 'animate-spin' : ''}`}
                            aria-hidden="true"
                          />
                          <span>
                            {checkingStatus ? 'Memeriksa Status...' : 'Periksa Status Sekarang'}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={onSwitchAccount}
                          disabled={signingIn}
                          className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-60 text-[#0F172A] text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                        >
                          <ArrowLeftRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>Ganti Akun Google</span>
                        </button>

                        <button
                          type="button"
                          onClick={onSignOut}
                          disabled={signingIn}
                          className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-60 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                        >
                          <LogOut className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>Keluar</span>
                        </button>
                      </div>

                      {statusFeedback && (
                        <p className="text-[11px] font-semibold leading-relaxed">
                          {statusFeedback}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}

              {!waitingUser && (
                <ul className="space-y-2 text-xs sm:text-sm text-slate-700">
                  <li className="flex items-start gap-2.5">
                    <Cloud className="w-4 h-4 text-[#2D6A4F] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      Otomatis mendaftarkan akun baru ke antrean persetujuan saat pertama kali masuk dengan Google.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <ShieldCheck className="w-4 h-4 text-[#2D6A4F] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      Setelah disetujui Owner/Admin, tampilan otomatis lanjut ke Langkah 2 dari 2 tanpa login ulang.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Lock className="w-4 h-4 text-[#2D6A4F] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      Akun yang belum disetujui tetap dibatasi pada halaman ini demi keamanan data kebun.
                    </span>
                  </li>
                </ul>
              )}

              {authError && (
                <div
                  role="alert"
                  className="rounded-xl bg-[#FDECEC] border border-[#9B2226] px-3.5 py-3 flex items-start justify-between gap-2 text-xs sm:text-sm font-semibold text-[#9B2226]"
                >
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{authError}</span>
                  </div>
                  <button
                    type="button"
                    onClick={onClearError}
                    aria-label="Tutup pesan error"
                    className="p-1 rounded-lg hover:bg-red-100 shrink-0"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              )}

              {/* Primary Google Login Button (only shown before login) */}
              {!waitingUser && (
                <button
                  type="button"
                  onClick={triggerGoogleLogin}
                  disabled={signingIn}
                  className="w-full min-h-[52px] px-5 py-3 rounded-xl bg-[#1B4332] hover:bg-[#2D6A4F] disabled:opacity-60 text-white text-sm sm:text-base font-bold flex items-center justify-center gap-3 transition-colors"
                >
                  <span className="w-6 h-6 rounded-full bg-white flex items-center justify-center shrink-0">
                    <svg viewBox="0 0 24 24" className="w-4 h-4" aria-hidden="true">
                      <path
                        fill="#EA4335"
                        d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.4 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.8 9.1-9.2 0-.6-.1-1.1-.2-1.6H12z"
                      />
                    </svg>
                  </span>
                  <span>
                    {signingIn ? 'Menghubungkan Akun Google...' : 'Daftar / Masuk dengan Google'}
                  </span>
                </button>
              )}

              {/* Recognition Identity Form */}
              <form
                onSubmit={(e) => {
                  if (waitingUser) {
                    void handleSaveWaitingIdentity(e);
                  } else {
                    e.preventDefault();
                    triggerGoogleLogin();
                  }
                }}
                className="rounded-xl bg-[#F8FAFC] border border-slate-200/90 p-4 space-y-3"
              >
                <div className="space-y-0.5">
                  <h3 className="text-xs sm:text-sm font-extrabold text-[#0F172A] flex items-center gap-1.5">
                    <UserCheck className="w-4 h-4 text-[#1B4332] shrink-0" aria-hidden="true" />
                    <span>
                      {waitingUser
                        ? 'Lengkapi / Perbarui Identitas untuk Admin'
                        : 'Identitas Pendaftar Baru'}
                    </span>
                  </h3>
                  <p className="text-[11px] sm:text-xs text-slate-600 leading-relaxed">
                    {waitingUser
                      ? 'Pastikan data berikut terisi dengan benar agar Owner/Admin segera mengenali dan menyetujui akun Anda.'
                      : 'Untuk pengguna baru yang belum terdaftar, isi data berikut sebelum menekan tombol masuk Google di atas agar Owner/Admin lebih mudah mengenali Anda.'}
                  </p>
                </div>

                <div className="space-y-2.5">
                  <div>
                    <label
                      htmlFor="register-fullname"
                      className="block text-xs font-bold text-slate-700 mb-1"
                    >
                      Nama Lengkap
                    </label>
                    <input
                      id="register-fullname"
                      type="text"
                      maxLength={120}
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Contoh: Budi Santoso"
                      className="w-full min-h-[44px] px-3 py-2 rounded-xl border-[1.5px] border-[#CBD5E1] bg-white text-sm font-semibold text-[#0F172A] focus:border-[#1B4332] focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-3">
                    <div>
                      <label
                        htmlFor="register-village"
                        className="block text-xs font-bold text-slate-700 mb-1"
                      >
                        Asal Desa / Kecamatan Kebun
                      </label>
                      <input
                        id="register-village"
                        type="text"
                        maxLength={120}
                        value={villageName}
                        onChange={(e) => setVillageName(e.target.value)}
                        placeholder="Pilih di bawah atau ketik manual"
                        className="w-full min-h-[44px] px-3 py-2 rounded-xl border-[1.5px] border-[#CBD5E1] bg-white text-sm font-semibold text-[#0F172A] focus:border-[#1B4332] focus:outline-none"
                      />
                      <IdentityPresetChips
                        options={PRESET_VILLAGE_OPTIONS}
                        value={villageName}
                        onSelect={setVillageName}
                        groupLabel="Pilihan cepat asal desa atau kecamatan kebun"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="register-farmer-group"
                        className="block text-xs font-bold text-slate-700 mb-1"
                      >
                        Kelompok Tani / KUD
                      </label>
                      <input
                        id="register-farmer-group"
                        type="text"
                        maxLength={100}
                        value={farmerGroup}
                        onChange={(e) => setFarmerGroup(e.target.value)}
                        placeholder="Pilih di bawah atau ketik manual"
                        className="w-full min-h-[44px] px-3 py-2 rounded-xl border-[1.5px] border-[#CBD5E1] bg-white text-sm font-semibold text-[#0F172A] focus:border-[#1B4332] focus:outline-none"
                      />
                      <IdentityPresetChips
                        options={PRESET_FARMER_GROUP_OPTIONS}
                        value={farmerGroup}
                        onSelect={setFarmerGroup}
                        groupLabel="Pilihan cepat kelompok tani atau KUD"
                      />
                    </div>
                  </div>
                </div>

                {waitingUser && (
                  <>
                    {identityFeedback && (
                      <div
                        role={identityFeedback.type === 'error' ? 'alert' : 'status'}
                        className={`rounded-lg px-3 py-2 text-xs font-semibold border ${
                          identityFeedback.type === 'error'
                            ? 'bg-[#FDECEC] border-[#9B2226]/40 text-[#9B2226]'
                            : 'bg-emerald-50 border-[#2D6A4F]/40 text-[#1B4332]'
                        }`}
                      >
                        {identityFeedback.text}
                      </div>
                    )}
                    <button
                      type="submit"
                      disabled={savingIdentity || signingIn}
                      className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border-[1.5px] border-[#1B4332] bg-emerald-50/80 hover:bg-emerald-100/80 disabled:opacity-60 text-[#1B4332] text-xs font-bold transition-colors"
                    >
                      {savingIdentity
                        ? 'Menyimpan Identitas ke Admin...'
                        : 'Simpan / Perbarui Identitas untuk Admin'}
                    </button>
                  </>
                )}
              </form>
            </>
          )}
        </section>

        <PWAInstallButton variant="panel" />

        <p className="text-center text-xs font-medium text-slate-500">
          Created and developed by Pebri Adrianto Prasetia
        </p>
      </div>
    </div>
  );
};
