import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

interface OfflineIndicatorProps {
  respectTopSafeArea?: boolean;
  simulatedOffline?: boolean;
  pendingOutboxCount?: number;
  isAuthenticated?: boolean;
  onOpenOutboxQueue?: () => void;
}

export const OfflineIndicator: React.FC<OfflineIndicatorProps> = ({
  respectTopSafeArea = false,
  simulatedOffline = false,
  pendingOutboxCount = 0,
  isAuthenticated = true,
  onOpenOutboxQueue,
}) => {
  const isOnline = useOnlineStatus();

  if (isOnline && !simulatedOffline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`bg-[#FDF6E7] border-b border-[#B58328]/60 px-4 pb-2 text-xs sm:text-sm font-semibold text-[#7A5512] flex flex-wrap items-center justify-center gap-2 text-center ${
        respectTopSafeArea ? 'pt-[max(0.5rem,env(safe-area-inset-top))]' : 'pt-2'
      }`}
    >
      <div className="flex items-center justify-center gap-2">
        <WifiOff className="w-4 h-4 shrink-0 text-[#B58328]" aria-hidden="true" />
        <span>
          {!isOnline
            ? isAuthenticated
              ? 'Koneksi internet terputus. Anda tetap dapat mencatat data secara lokal; perubahan akan disinkronkan saat online kembali.'
              : 'Koneksi internet terputus. Sambungkan internet untuk masuk dengan akun Google atau memverifikasi status persetujuan akun Anda.'
            : 'Mode simulasi offline aktif. Catatan lokal disimpan di antrean perangkat.'}
        </span>
      </div>
      {onOpenOutboxQueue && (
        <button
          type="button"
          onClick={onOpenOutboxQueue}
          className="px-2.5 py-1 rounded-lg border border-[#B58328] bg-white hover:bg-amber-50 text-[11px] sm:text-xs font-extrabold text-[#7A5512] shrink-0 transition-colors"
        >
          Rincian Antrean ({pendingOutboxCount})
        </button>
      )}
    </div>
  );
};
