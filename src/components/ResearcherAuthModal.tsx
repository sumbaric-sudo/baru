import React, { useEffect, useState } from 'react';
import { Lock, Eye, EyeOff, ShieldCheck, X, KeyRound } from 'lucide-react';

interface AuthStatusResponse {
  mode: 'env' | 'claimed' | 'unconfigured';
  configured: boolean;
  authenticated: boolean;
}

interface ResearcherAuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAuthenticated: (token: string) => void;
}

export const ResearcherAuthModal: React.FC<ResearcherAuthModalProps> = ({
  isOpen,
  onClose,
  onAuthenticated,
}) => {
  const [statusLoading, setStatusLoading] = useState(false);
  const [mode, setMode] = useState<'env' | 'claimed' | 'unconfigured'>('env');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setPassword('');
    setConfirmPassword('');
    setShowPassword(false);
    setErrorMsg('');
    setStatusLoading(true);

    let cancelled = false;
    fetch('/api/researcher-auth/status')
      .then((res) => res.json())
      .then((data: AuthStatusResponse) => {
        if (!cancelled && data?.mode) {
          setMode(data.mode);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setErrorMsg('Tidak dapat terhubung ke layanan autentikasi server.');
        }
      })
      .finally(() => {
        if (!cancelled) setStatusLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const isSetupMode = mode === 'unconfigured';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (isSetupMode) {
      if (password.trim().length < 6) {
        setErrorMsg('Password minimal 6 karakter.');
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg('Konfirmasi password tidak cocok.');
        return;
      }
    } else if (!password) {
      setErrorMsg('Masukkan password peneliti terlebih dahulu.');
      return;
    }

    setSubmitting(true);
    try {
      const endpoint = isSetupMode
        ? '/api/researcher-auth/setup'
        : '/api/researcher-auth/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const data = await res.json();
      if (!res.ok || !data?.token) {
        setErrorMsg(data?.error || 'Autentikasi gagal. Periksa kembali password Anda.');
        return;
      }
      onAuthenticated(data.token);
      onClose();
    } catch {
      setErrorMsg('Gagal menghubungi server autentikasi.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="researcher-auth-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-[2px] flex items-end md:items-center justify-center p-0 md:p-4"
    >
      <div className="bg-white w-full md:max-w-md rounded-t-3xl md:rounded-2xl border border-slate-200 shadow-xl overflow-hidden">
        <div className="md:hidden w-10 h-1 bg-slate-300 rounded-full mx-auto mt-2.5" aria-hidden="true" />
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-[#2D6A4F]/30 flex items-center justify-center text-[#1B4332] shrink-0">
              {isSetupMode ? <KeyRound className="w-5 h-5" /> : <Lock className="w-5 h-5" />}
            </div>
            <div>
              <h2 id="researcher-auth-title" className="text-base font-extrabold text-[#0F172A]">
                {isSetupMode ? 'Buat Password Owner / Peneliti' : 'Akses Terkunci — Peneliti / Owner'}
              </h2>
              <p className="text-xs text-slate-600">
                Melindungi kerahasiaan data panen &amp; kas antar-petani
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog password peneliti"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {statusLoading ? (
            <div className="py-6 text-center text-sm text-slate-600">
              Memeriksa status keamanan server...
            </div>
          ) : (
            <>
              <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-3.5 text-xs text-slate-700 leading-relaxed">
                {isSetupMode ? (
                  <>
                    <strong className="text-[#1B4332] block mb-1">
                      Pengaturan Awal Password Peneliti (Owner)
                    </strong>
                    Password peneliti belum dikonfigurasi pada server. Buat password owner sekarang agar hanya Anda yang dapat memantau seluruh data petani binaan.
                  </>
                ) : (
                  <>
                    Data semua petani binaan bersifat rahasia. Masukkan password Peneliti / Owner untuk membuka dasbor pemantauan lintas petani.
                  </>
                )}
              </div>

              <div>
                <label
                  htmlFor="researcher-password-input"
                  className="block text-xs font-bold text-slate-700 mb-1"
                >
                  {isSetupMode ? 'Password Baru Peneliti (min. 6 karakter)' : 'Password Peneliti / Owner'}
                </label>
                <div className="relative">
                  <input
                    id="researcher-password-input"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoFocus
                    autoComplete={isSetupMode ? 'new-password' : 'current-password'}
                    placeholder="Masukkan password..."
                    className="w-full min-h-[48px] pl-3.5 pr-12 py-2 rounded-xl border-[1.5px] border-[#CBD5E1] text-sm font-semibold"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                    className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {isSetupMode && (
                <div>
                  <label
                    htmlFor="researcher-password-confirm"
                    className="block text-xs font-bold text-slate-700 mb-1"
                  >
                    Konfirmasi Password
                  </label>
                  <input
                    id="researcher-password-confirm"
                    type={showPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    autoComplete="new-password"
                    placeholder="Ulangi password..."
                    className="w-full min-h-[48px] px-3.5 py-2 rounded-xl border-[1.5px] border-[#CBD5E1] text-sm font-semibold"
                    required
                  />
                </div>
              )}

              {errorMsg && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-[#FDECEC] border border-[#9B2226] text-xs sm:text-sm font-semibold text-[#9B2226]"
                >
                  {errorMsg}
                </div>
              )}

              <div className="flex items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[48px] px-4 py-2 rounded-xl border-[1.5px] border-[#CBD5E1] text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 min-h-[48px] px-4 py-2 rounded-xl bg-[#1B4332] hover:bg-[#2D6A4F] disabled:opacity-60 text-white text-sm font-bold flex items-center justify-center gap-2"
                >
                  <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>
                    {submitting
                      ? 'Memverifikasi...'
                      : isSetupMode
                      ? 'Simpan & Masuk Peneliti'
                      : 'Buka Akses Peneliti'}
                  </span>
                </button>
              </div>
            </>
          )}
        </form>
      </div>
    </div>
  );
};
