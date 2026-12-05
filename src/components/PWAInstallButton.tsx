import React, { useEffect, useState } from 'react';
import { CheckCircle2, Download, Share2, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'compact' | 'panel';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'compact' }) => {
  const { canInstall, isInstalled, isIOS, isInIframe, promptInstall } = usePWAInstall();
  const [guideOpen, setGuideOpen] = useState(false);

  useEffect(() => {
    if (!guideOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setGuideOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [guideOpen]);

  if (isInstalled) {
    if (variant === 'panel') {
      return (
        <div className="p-4 rounded-xl border border-[#2D6A4F]/30 bg-emerald-50/70 flex items-center gap-2.5 text-xs sm:text-sm font-semibold text-[#1B4332]">
          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Aplikasi Buku Pintar Sawit sudah terinstal di perangkat ini.</span>
        </div>
      );
    }
    return null;
  }

  const handleClick = async () => {
    if (canInstall) {
      const accepted = await promptInstall();
      if (!accepted) return;
      return;
    }
    setGuideOpen(true);
  };

  const buttonLabel = canInstall
    ? 'Instal Aplikasi'
    : isIOS
    ? 'Instal di iPhone'
    : 'Instal di HP';

  return (
    <>
      {variant === 'panel' ? (
        <div className="p-4 rounded-xl border border-slate-200 bg-[#F8FAFC] space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-[#1B4332]">
                <Smartphone className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Instal Aplikasi di Smartphone (PWA)</span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Pasang Buku Pintar Sawit langsung ke layar utama HP Android atau iPhone agar bisa dibuka cepat seperti aplikasi native dan tetap berjalan saat sinyal kebun lemah.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              void handleClick();
            }}
            className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-[#1B4332] hover:bg-[#2D6A4F] text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-colors"
          >
            {canInstall ? (
              <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
            ) : (
              <Smartphone className="w-4 h-4 shrink-0" aria-hidden="true" />
            )}
            <span>
              {canInstall
                ? 'Instal Sekarang ke Layar Utama'
                : 'Lihat Cara Instal di Android / iPhone'}
            </span>
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => {
            void handleClick();
          }}
          title={
            canInstall
              ? 'Instal Buku Pintar Sawit ke perangkat ini'
              : 'Lihat panduan instalasi aplikasi ke layar utama HP'
          }
          className="min-h-[42px] px-3 py-1.5 rounded-xl bg-[#1B4332] hover:bg-[#2D6A4F] text-white text-xs font-semibold shadow-2xs flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
        >
          {canInstall ? (
            <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          ) : (
            <Smartphone className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          )}
          <span>{buttonLabel}</span>
        </button>
      )}

      {guideOpen && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setGuideOpen(false);
          }}
          className="fixed inset-0 z-[70] bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-guide-title"
        >
          <div className="bg-white w-full max-w-md rounded-2xl border border-slate-200 shadow-xl p-5 sm:p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-[#2D6A4F]/30 text-[#1B4332] flex items-center justify-center shrink-0">
                  <Smartphone className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 id="pwa-install-guide-title" className="text-base font-extrabold text-[#0F172A]">
                    Instal Buku Pintar Sawit di HP
                  </h2>
                  <p className="text-xs text-slate-500">
                    Tanpa Play Store / App Store · Langsung dari Browser
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                aria-label="Tutup panduan instalasi"
                className="min-h-[40px] min-w-[40px] rounded-xl border border-slate-200 hover:bg-slate-100 flex items-center justify-center text-slate-600 shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {isInIframe && (
              <div className="p-3 rounded-xl bg-[#FDF6E7] border border-[#B58328]/60 text-xs text-[#7A5512] leading-relaxed">
                <strong>Catatan Pratinjau:</strong> Saat ini aplikasi dibuka di dalam jendela pratinjau. Untuk memunculkan tombol instal otomatis di HP, buka tautan aplikasi langsung di browser <strong>Chrome (Android)</strong> atau <strong>Safari (iPhone/iPad)</strong>.
              </div>
            )}

            <div className="space-y-3 text-xs sm:text-sm text-slate-700">
              <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-slate-200 space-y-1.5">
                <div className="font-extrabold text-[#1B4332]">1. Pengguna Android (Google Chrome)</div>
                <ol className="list-decimal list-inside space-y-1 text-xs text-slate-600 leading-relaxed">
                  <li>Buka alamat aplikasi ini langsung di browser <strong>Chrome</strong>.</li>
                  <li>Ketuk tombol <strong>Instal Aplikasi</strong> di atas atau ketuk menu titik tiga (<strong>⋮</strong>) di pojok kanan atas Chrome.</li>
                  <li>Pilih <strong>Instal aplikasi</strong> atau <strong>Tambahkan ke layar utama</strong>, lalu konfirmasi <strong>Instal</strong>.</li>
                </ol>
              </div>

              <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-slate-200 space-y-1.5">
                <div className="font-extrabold text-[#1B4332] flex items-center gap-1.5">
                  <span>2. Pengguna iPhone / iPad (Safari)</span>
                </div>
                <ol className="list-decimal list-inside space-y-1 text-xs text-slate-600 leading-relaxed">
                  <li>Buka alamat aplikasi ini menggunakan browser <strong>Safari</strong>.</li>
                  <li>
                    Ketuk tombol <strong>Bagikan</strong> (<Share2 className="inline w-3.5 h-3.5 text-[#1B4332] align-text-bottom" aria-hidden="true" />) di bilah bawah/atas Safari.
                  </li>
                  <li>Gulir ke bawah dan pilih <strong>Tambah ke Layar Utama (Add to Home Screen)</strong>, lalu ketuk <strong>Tambah</strong>.</li>
                </ol>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setGuideOpen(false)}
              className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-[#1B4332] hover:bg-[#2D6A4F] text-white text-sm font-bold"
            >
              Mengerti
            </button>
          </div>
        </div>
      )}
    </>
  );
};
