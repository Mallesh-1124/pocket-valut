import React from 'react';
import {
  FolderLock,
  FileText,
  Image as ImageIcon,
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
import { PWAInstallButton } from './PWAInstallButton';

interface SidebarProps {
  currentSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  storageUsage: StorageUsage;
  activeSharesCount?: number;
  trashCount?: number;
  isOpenMobile: boolean;
  onCloseMobile: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentSection,
  onSelectSection,
  storageUsage,
  activeSharesCount = 0,
  trashCount = 0,
  isOpenMobile,
  onCloseMobile
}) => {
  const formatBytes = (bytes: number): string => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${(bytes / Math.pow(k, i)).toFixed(1)} ${sizes[i]}`;
  };

  const navItems = [
    { id: 'all', label: 'All Items', icon: FolderLock, count: storageUsage.itemCount },
    { id: 'notes', label: 'Notes', icon: FileText, count: storageUsage.notesCount },
    { id: 'documents', label: 'Documents', icon: FileSpreadsheet, count: storageUsage.documentsCount },
    { id: 'images', label: 'Images', icon: ImageIcon, count: storageUsage.imagesCount },
    { id: 'links', label: 'Links', icon: LinkIcon, count: storageUsage.linksCount },
    { id: 'favorites', label: 'Favorites', icon: Star },
    { id: 'pinned', label: 'Pinned', icon: Pin },
    { id: 'shared', label: 'Shared Links', icon: Share2, count: activeSharesCount },
    { id: 'trash', label: 'Recently Deleted', icon: Trash2, count: trashCount },
    { id: 'activity', label: 'Activity Log', icon: History },
    { id: 'settings', label: 'Settings', icon: Settings }
  ];

  const percentUsed = Math.min(100, Math.round((storageUsage.usedBytes / storageUsage.maxBytes) * 100));

  const content = (
    <div className="flex h-full flex-col justify-between p-4 gap-4">
      <div className="space-y-4">
        <div className="sm:hidden">
          <PWAInstallButton />
        </div>

        <div className="space-y-1">
          <p className="px-3 pb-2 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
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
                      ? 'bg-indigo-600/15 text-indigo-400 font-semibold'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <Icon
                      className={`w-4 h-4 transition-colors ${
                        isActive ? 'text-indigo-400' : 'text-slate-500 group-hover:text-slate-300'
                      }`}
                    />
                    <span>{item.label}</span>
                  </div>
                  {item.count !== undefined && item.count > 0 && (
                    <span
                      className={`text-[10px] font-mono tabular-nums px-1.5 py-0.5 rounded-md ${
                        isActive ? 'bg-indigo-500/20 text-indigo-300' : 'text-slate-500'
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

      {/* Storage Quota Breakdown Card */}
      <div className="rounded-xl border border-slate-800 bg-[#111827]/60 p-3.5 space-y-2.5 shrink-0">
        <div className="flex items-center justify-between text-xs">
          <div className="flex items-center gap-1.5 text-slate-300 font-medium">
            <HardDrive className="w-3.5 h-3.5 text-indigo-400" />
            <span>Vault Storage</span>
          </div>
          <span className="font-mono text-[11px] text-slate-400 tabular-nums">
            {formatBytes(storageUsage.usedBytes)}
          </span>
        </div>

        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
          <div
            className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-emerald-400 transition-all duration-300"
            style={{ width: `${Math.max(4, percentUsed)}%` }}
          />
        </div>

        <div className="flex justify-between text-[10px] text-slate-500 font-mono">
          <span>{storageUsage.itemCount} active item{storageUsage.itemCount === 1 ? '' : 's'}</span>
          <span>Max 25 MB/file</span>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden md:block w-64 shrink-0 border-r border-slate-800/80 bg-[#0B0F19]/50 h-[calc(100vh-4rem)] sticky top-16 overflow-y-auto">
        {content}
      </aside>

      {isOpenMobile && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={onCloseMobile}
          />
          <div className="relative w-72 max-w-[82vw] bg-[#0B0F19] border-r border-slate-800 h-full z-10 shadow-2xl flex flex-col">
            <div className="p-4 border-b border-slate-800/80 flex items-center justify-between">
              <span className="text-sm font-semibold text-white">Locker Navigation</span>
              <button
                onClick={onCloseMobile}
                className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
                aria-label="Close navigation menu"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">
              {content}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
