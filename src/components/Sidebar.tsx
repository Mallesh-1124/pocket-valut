import React from 'react';
import {
  FolderLock,
  FileText,
  Image as ImageIcon,
  Video,
  FileSpreadsheet,
  Link as LinkIcon,
  Star,
  Pin,
  Share2,
  Trash2,
  Settings,
  HardDrive,
  History,
  X
} from 'lucide-react';
import { NavSection, StorageUsage } from '../types';
import { formatStorageBytes } from '../services/vaultService';
import { PWAInstallButton } from './PWAInstallButton';

interface SidebarProps {
  currentSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  storageUsage: StorageUsage;
  activeSharesCount?: number;
  trashCount?: number;
  isOpenMobile: boolean;
  onCloseMobile: () => void;
  onOpenStorageSettings?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentSection,
  onSelectSection,
  storageUsage,
  activeSharesCount = 0,
  trashCount = 0,
  isOpenMobile,
  onCloseMobile,
  onOpenStorageSettings
}) => {
  const navItems = [
    { id: 'all', label: 'All Items', icon: FolderLock, count: storageUsage.itemCount },
    { id: 'notes', label: 'Notes', icon: FileText, count: storageUsage.notesCount },
    { id: 'documents', label: 'Documents', icon: FileSpreadsheet, count: storageUsage.documentsCount },
    { id: 'images', label: 'Images', icon: ImageIcon, count: storageUsage.imagesCount },
    { id: 'videos', label: 'Videos', icon: Video, count: storageUsage.videosCount },
    { id: 'links', label: 'Links', icon: LinkIcon, count: storageUsage.linksCount },
    { id: 'favorites', label: 'Favorites', icon: Star },
    { id: 'pinned', label: 'Pinned', icon: Pin },
    { id: 'shared', label: 'Shared Links', icon: Share2, count: activeSharesCount },
    { id: 'trash', label: 'Recently Deleted', icon: Trash2, count: trashCount },
    { id: 'activity', label: 'Activity Log', icon: History },
    { id: 'settings', label: 'Settings', icon: Settings }
  ];

  const percentUsed =
    storageUsage.maxBytes > 0
      ? Math.min(100, (storageUsage.usedBytes / storageUsage.maxBytes) * 100)
      : 0;
  const barColor =
    percentUsed >= 90
      ? 'bg-rose-500'
      : percentUsed >= 75
      ? 'bg-amber-400'
      : 'bg-emerald-400';

  const content = (
    <div className="flex h-full flex-col justify-between p-4 gap-4">
      <div className="space-y-4">
        <div className="sm:hidden">
          <PWAInstallButton />
        </div>

        <div className="space-y-1">
          <p className="px-3 pb-2 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
            Locker Sections
          </p>
          <nav className="space-y-0.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = currentSection === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    onSelectSection(item.id as NavSection);
                    onCloseMobile();
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2.5 md:py-2 text-xs font-medium rounded-lg transition-colors group min-h-[42px] md:min-h-0 ${
                    isActive
                      ? 'bg-amber-500/15 text-amber-300 font-semibold border border-amber-400/25'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800/70 border border-transparent'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <Icon
                      className={`w-4 h-4 transition-colors ${
                        isActive ? 'text-amber-400' : 'text-slate-400 group-hover:text-slate-200'
                      }`}
                    />
                    <span>{item.label}</span>
                  </div>
                  {item.count !== undefined && item.count > 0 && (
                    <span
                      className={`text-[10px] font-mono tabular-nums px-1.5 py-0.5 rounded-md ${
                        isActive ? 'bg-amber-400/20 text-amber-200' : 'text-slate-400'
                      }`}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </div>

      {/* Vault Account Storage Quota Card */}
      <button
        type="button"
        onClick={() => {
          onOpenStorageSettings?.();
          onCloseMobile();
        }}
        className="w-full text-left rounded-xl border border-slate-700/80 bg-[#0B1221] hover:border-amber-400/40 p-3.5 space-y-2.5 shrink-0 transition-colors cursor-pointer"
        title="Click to inspect storage breakdown"
      >
        <div className="flex items-center justify-between text-xs">
          <div className="flex items-center gap-1.5 text-slate-200 font-semibold">
            <HardDrive className="w-3.5 h-3.5 text-amber-400" />
            <span>Account Storage</span>
          </div>
          <span className="font-mono text-[11px] text-slate-300 tabular-nums">
            {Math.round(percentUsed)}%
          </span>
        </div>

        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
          <div
            className={`h-full rounded-full transition-all duration-300 ${barColor}`}
            style={{ width: `${storageUsage.usedBytes > 0 ? Math.max(4, percentUsed) : 0}%` }}
          />
        </div>

        <div className="space-y-1 text-[11px] font-mono tabular-nums">
          <div className="flex items-center justify-between text-slate-300">
            <span className="text-slate-400">Used</span>
            <span>
              {formatStorageBytes(storageUsage.usedBytes)} / {formatStorageBytes(storageUsage.maxBytes, 0)}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-400">Available</span>
            <span className={percentUsed >= 90 ? 'text-rose-300 font-semibold' : 'text-emerald-300 font-semibold'}>
              {formatStorageBytes(storageUsage.availableBytes)}
            </span>
          </div>
        </div>

        <div className="pt-1.5 border-t border-slate-800 flex justify-between text-[10px] text-slate-400 font-mono tabular-nums">
          <span>{storageUsage.itemCount} active</span>
          <span>Max {formatStorageBytes(storageUsage.maxFileSizeBytes, 0)}/file</span>
        </div>

        {storageUsage.trashedBytes > 0 && (
          <p className="text-[10px] text-amber-300/90 font-mono tabular-nums">
            Trash holds {formatStorageBytes(storageUsage.trashedBytes)}
          </p>
        )}
      </button>
    </div>
  );

  return (
    <>
      <aside className="hidden md:block w-64 shrink-0 border-r border-slate-800 bg-[#111A2E] h-[calc(100dvh-4rem)] sticky top-16 overflow-y-auto overscroll-contain">
        {content}
      </aside>

      {isOpenMobile && (
        <div className="fixed inset-0 z-50 md:hidden flex overscroll-contain">
          <div
            className="fixed inset-0 bg-slate-950/75 backdrop-blur-sm"
            onClick={onCloseMobile}
          />
          <div className="relative w-72 max-w-[85vw] bg-[#111A2E] border-r border-slate-800 h-[100dvh] z-10 shadow-2xl flex flex-col">
            <div className="p-4 border-b border-slate-800 flex items-center justify-between shrink-0">
              <span className="text-sm font-semibold text-white">Locker Navigation</span>
              <button
                onClick={onCloseMobile}
                className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800"
                aria-label="Close navigation menu"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto overscroll-contain">
              {content}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
