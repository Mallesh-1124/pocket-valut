import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="fixed bottom-3 left-3 right-3 sm:right-auto sm:max-w-sm z-40 flex items-center gap-2 rounded-lg border border-amber-400/50 bg-[#0F172A]/95 backdrop-blur px-3.5 py-2 text-xs font-medium text-amber-100 shadow-xl pointer-events-none">
      <WifiOff className="w-4 h-4 text-amber-400 shrink-0" />
      <span className="leading-snug">Offline Mode — Changes are saved locally and will sync when reconnected.</span>
    </div>
  );
};
