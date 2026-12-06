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
      className="fixed bottom-4 left-4 z-50 flex items-center gap-2.5 rounded-lg border border-[#F5C451]/40 bg-[#0A2B60] dark:bg-[#0D1E3F] px-4 py-2.5 text-xs font-medium text-white shadow-xl"
    >
      <WifiOff className="w-4 h-4 text-[#F5C451] shrink-0" />
      <span>Offline Mode — Full library &amp; local study vault active.</span>
    </div>
  );
};
