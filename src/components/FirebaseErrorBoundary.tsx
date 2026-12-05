import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class FirebaseErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let message = error.message || 'Terjadi kesalahan aplikasi.';
    try {
      const parsed = JSON.parse(message);
      if (parsed?.error) {
        message = `Operasi ${parsed.operationType ?? 'database'} ditolak (${parsed.path ?? 'Firestore'}): ${parsed.error}`;
      }
    } catch {
      // Not JSON, keep original message
    }
    return { hasError: true, message };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white rounded-2xl border-[1.5px] border-[#9B2226] p-6 space-y-4">
            <div className="flex items-center gap-3 text-[#9B2226]">
              <AlertTriangle className="w-6 h-6 shrink-0" aria-hidden="true" />
              <h1 className="text-lg font-extrabold">Gangguan Koneksi / Izin Data</h1>
            </div>
            <p className="text-sm text-slate-700 leading-relaxed">{this.state.message}</p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
              }}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#1B4332] text-white text-sm font-bold flex items-center gap-2"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Muat Ulang Tampilan</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
