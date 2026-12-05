import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="bg-[#FDF6E7] border-b border-[#B58328]/60 px-4 py-2 text-xs sm:text-sm font-semibold text-[#7A5512] flex items-center justify-center gap-2 text-center"
    >
      <WifiOff className="w-4 h-4 shrink-0 text-[#B58328]" aria-hidden="true" />
      <span>
        Koneksi internet terputus. Anda tetap dapat mencatat data secara lokal; perubahan akan disinkronkan saat online kembali.
      </span>
    </div>
  );
};
