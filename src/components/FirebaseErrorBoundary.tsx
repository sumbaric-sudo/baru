import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
  isChunkError: boolean;
}

function isDynamicChunkError(rawMessage: string): boolean {
  const lower = rawMessage.toLowerCase();
  return (
    lower.includes('failed to fetch dynamically imported module') ||
    lower.includes('error loading dynamically imported module') ||
    lower.includes('loading chunk') ||
    lower.includes('importing a module script failed')
  );
}

export class FirebaseErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '', isChunkError: false };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    const rawMessage = error.message || 'Terjadi kesalahan aplikasi.';
    if (isDynamicChunkError(rawMessage)) {
      return {
        hasError: true,
        isChunkError: true,
        message:
          'Modul tampilan belum dapat dimuat (mungkin karena koneksi terputus atau ada pembaruan aplikasi). Sambungkan internet sebentar lalu muat ulang halaman.',
      };
    }

    let message = rawMessage;
    try {
      const parsed = JSON.parse(message);
      if (parsed?.error) {
        message = `Operasi ${parsed.operationType ?? 'database'} ditolak (${parsed.path ?? 'Firestore'}): ${parsed.error}`;
      }
    } catch {
      // Not JSON, keep original message
    }
    return { hasError: true, message, isChunkError: false };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white rounded-2xl border-[1.5px] border-[#9B2226] p-6 space-y-4">
            <div className="flex items-center gap-3 text-[#9B2226]">
              <AlertTriangle className="w-6 h-6 shrink-0" aria-hidden="true" />
              <h1 className="text-lg font-extrabold">
                {this.state.isChunkError
                  ? 'Gagal Memuat Tampilan Aplikasi'
                  : 'Gangguan Koneksi / Izin Data'}
              </h1>
            </div>
            <p className="text-sm text-slate-700 leading-relaxed">{this.state.message}</p>
            <button
              type="button"
              onClick={() => {
                if (this.state.isChunkError && typeof window !== 'undefined') {
                  window.location.reload();
                  return;
                }
                this.setState({ hasError: false, message: '', isChunkError: false });
              }}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#1B4332] text-white text-sm font-bold flex items-center gap-2"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>{this.state.isChunkError ? 'Muat Ulang Halaman' : 'Muat Ulang Tampilan'}</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
