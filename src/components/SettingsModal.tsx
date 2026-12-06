import React, { useState } from 'react';
import {
  X,
  User,
  HardDrive,
  Download,
  Trash2,
  Moon,
  Sun,
  Shield,
  AlertTriangle,
  LogOut,
  Sparkles,
  Info
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { VaultItem, StorageUsage } from '../types';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  items: VaultItem[];
  storageUsage: StorageUsage;
  onOpenAuth: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  items,
  storageUsage,
  onOpenAuth
}) => {
  const { currentUser, isGuest, signOut } = useAuth();
  const [activeTab, setActiveTab] = useState<'profile' | 'storage' | 'security' | 'danger'>('profile');
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);

  if (!isOpen) return null;

  const formatBytes = (bytes: number): string => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${(bytes / Math.pow(k, i)).toFixed(2)} ${sizes[i]}`;
  };

  const handleExportData = () => {
    const exportData = {
      app: 'PocketVault',
      exportedAt: new Date().toISOString(),
      user: currentUser?.email || 'guest-user',
      totalItems: items.length,
      items: items.map(i => ({
        id: i.id,
        type: i.type,
        category: i.category,
        title: i.title,
        content: i.content || null,
        url: i.url || null,
        tags: i.tags,
        originalFileName: i.originalFileName || null,
        sizeBytes: i.sizeBytes || null,
        createdAt: i.createdAt,
        updatedAt: i.updatedAt
      }))
    };

    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pocketvault_backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDeleteAllData = () => {
    if (deleteConfirmText !== 'DELETE ALL') return;
    setIsDeletingAccount(true);
    try {
      localStorage.clear();
      window.location.reload();
    } catch {
      setIsDeletingAccount(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="w-full max-w-2xl rounded-2xl border border-slate-800 bg-[#111827] shadow-2xl overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-150">
        
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4 bg-[#0B0F19]/60">
          <h2 className="text-base font-bold text-white">Locker Settings</h2>
          <button
            onClick={onClose}
            className="rounded p-1 text-slate-400 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-slate-800 px-6 bg-[#0B0F19]/30 text-xs">
          <button
            onClick={() => setActiveTab('profile')}
            className={`py-3 px-4 font-medium border-b-2 transition-colors ${
              activeTab === 'profile'
                ? 'border-indigo-500 text-indigo-400 font-semibold'
                : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            Account Profile
          </button>
          <button
            onClick={() => setActiveTab('storage')}
            className={`py-3 px-4 font-medium border-b-2 transition-colors ${
              activeTab === 'storage'
                ? 'border-indigo-500 text-indigo-400 font-semibold'
                : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            Storage & Export
          </button>
          <button
            onClick={() => setActiveTab('security')}
            className={`py-3 px-4 font-medium border-b-2 transition-colors ${
              activeTab === 'security'
                ? 'border-indigo-500 text-indigo-400 font-semibold'
                : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            Security & Cloud
          </button>
          <button
            onClick={() => setActiveTab('danger')}
            className={`py-3 px-4 font-medium border-b-2 transition-colors ${
              activeTab === 'danger'
                ? 'border-rose-500 text-rose-400 font-semibold'
                : 'border-transparent text-slate-400 hover:text-rose-400'
            }`}
          >
            Danger Zone
          </button>
        </div>

        {/* Tab Content */}
        <div className="p-6 space-y-6">
          
          {/* Profile Tab */}
          {activeTab === 'profile' && (
            <div className="space-y-4">
              <div className="flex items-center gap-4 p-4 rounded-xl border border-slate-800 bg-[#0B0F19]">
                <div className="w-12 h-12 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-slate-300">
                  <User className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-white">
                    {currentUser?.displayName || (isGuest ? 'Guest User' : 'Authenticated User')}
                  </h3>
                  <p className="text-xs text-slate-400 font-mono">
                    {currentUser?.email || (isGuest ? 'Local offline session' : 'Signed in with Firebase')}
                  </p>
                </div>
              </div>

              {isGuest ? (
                <div className="p-4 rounded-xl border border-indigo-500/20 bg-indigo-950/20 space-y-3">
                  <div className="flex items-center gap-2 text-indigo-300 text-xs font-semibold">
                    <Sparkles className="w-4 h-4" />
                    <span>Synchronize Across Devices</span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    You are currently using local storage. Sign in with Google or Email to unlock cloud synchronization across all your desktop, mobile, and tablet browsers.
                  </p>
                  <button
                    onClick={() => {
                      onClose();
                      onOpenAuth();
                    }}
                    className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 transition-colors"
                  >
                    Sign In or Create Account
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="rounded-xl border border-slate-800 bg-[#0B0F19] p-4 space-y-2 text-xs">
                    <div className="flex justify-between text-slate-400">
                      <span>User ID (UID)</span>
                      <span className="font-mono text-slate-300">{currentUser?.uid}</span>
                    </div>
                    <div className="flex justify-between text-slate-400">
                      <span>Auth Provider</span>
                      <span className="text-slate-300">
                        {currentUser?.providerData[0]?.providerId || 'password'}
                      </span>
                    </div>
                  </div>

                  <button
                    onClick={() => {
                      signOut();
                      onClose();
                    }}
                    className="flex items-center gap-2 rounded-lg border border-slate-800 px-4 py-2 text-xs font-medium text-rose-400 hover:bg-rose-950/20"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sign Out of PocketVault</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Storage & Export Tab */}
          {activeTab === 'storage' && (
            <div className="space-y-5">
              <div className="rounded-xl border border-slate-800 bg-[#0B0F19] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <HardDrive className="w-4 h-4 text-indigo-400" />
                    <span className="text-xs font-semibold text-white">Storage Breakdown</span>
                  </div>
                  <span className="font-mono text-xs text-slate-300 tabular-nums">
                    {formatBytes(storageUsage.usedBytes)} / {formatBytes(storageUsage.maxBytes)}
                  </span>
                </div>

                <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-indigo-500 to-emerald-400 rounded-full"
                    style={{
                      width: `${Math.max(3, (storageUsage.usedBytes / storageUsage.maxBytes) * 100)}%`
                    }}
                  />
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 text-[11px] font-mono text-slate-400">
                  <div className="p-2 rounded bg-slate-900 border border-slate-800">
                    <span className="block text-slate-500">Notes</span>
                    <span className="text-white font-semibold">{storageUsage.notesCount}</span>
                  </div>
                  <div className="p-2 rounded bg-slate-900 border border-slate-800">
                    <span className="block text-slate-500">Docs</span>
                    <span className="text-white font-semibold">{storageUsage.documentsCount}</span>
                  </div>
                  <div className="p-2 rounded bg-slate-900 border border-slate-800">
                    <span className="block text-slate-500">Images</span>
                    <span className="text-white font-semibold">{storageUsage.imagesCount}</span>
                  </div>
                  <div className="p-2 rounded bg-slate-900 border border-slate-800">
                    <span className="block text-slate-500">Links</span>
                    <span className="text-white font-semibold">{storageUsage.linksCount}</span>
                  </div>
                </div>
              </div>

              {/* Data Export Button */}
              <div className="rounded-xl border border-slate-800 bg-[#0B0F19] p-4 flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-semibold text-white">Export Vault Backup</h4>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Download a complete JSON archive of all your notes, links, tags, and item metadata.
                  </p>
                </div>
                <button
                  onClick={handleExportData}
                  className="flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500 transition-colors shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export JSON</span>
                </button>
              </div>
            </div>
          )}

          {/* Security & Cloud Tab */}
          {activeTab === 'security' && (
            <div className="space-y-4 text-xs text-slate-300 leading-relaxed">
              <div className="p-4 rounded-xl border border-slate-800 bg-[#0B0F19] space-y-2">
                <div className="flex items-center gap-2 text-indigo-400 font-semibold">
                  <Shield className="w-4 h-4" />
                  <span>Strict Owner Isolation</span>
                </div>
                <p className="text-slate-400 text-[11px]">
                  All documents and notes are scoped strictly under <code className="text-slate-200">users/{'{uid}'}/items</code>. Firestore and Storage security rules mathematically guarantee that unauthorized users cannot read, list, or overwrite your private locker records.
                </p>
              </div>

              <div className="p-4 rounded-xl border border-slate-800 bg-[#0B0F19] space-y-2">
                <div className="flex items-center gap-2 text-emerald-400 font-semibold">
                  <Info className="w-4 h-4" />
                  <span>25 MiB Size & File Extension Guard</span>
                </div>
                <p className="text-slate-400 text-[11px]">
                  Every upload is inspected client-side and verified server-side. Executable scripts, HTML, and unauthorized binary extensions are blocked to keep your vault secure.
                </p>
              </div>
            </div>
          )}

          {/* Danger Zone Tab */}
          {activeTab === 'danger' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl border border-rose-500/30 bg-rose-950/20 space-y-3">
                <div className="flex items-center gap-2 text-rose-400 font-semibold text-xs">
                  <AlertTriangle className="w-4 h-4" />
                  <span>Purge Local Vault Data</span>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  This action clears all cached items, active session credentials, and local offline files from this browser. This cannot be undone.
                </p>
                <div className="space-y-2">
                  <label className="text-[11px] text-slate-400 block">
                    Type <strong className="text-white">DELETE ALL</strong> to confirm:
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={deleteConfirmText}
                      onChange={(e) => setDeleteConfirmText(e.target.value)}
                      placeholder="DELETE ALL"
                      className="w-full rounded-lg border border-slate-800 bg-[#0B0F19] px-3 py-1.5 text-xs text-white font-mono focus:border-rose-500 focus:outline-none"
                    />
                    <button
                      onClick={handleDeleteAllData}
                      disabled={deleteConfirmText !== 'DELETE ALL' || isDeletingAccount}
                      className="rounded-lg bg-rose-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-rose-500 disabled:opacity-40 transition-colors shrink-0"
                    >
                      Purge Data
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

        </div>

        {/* Footer */}
        <div className="flex justify-end border-t border-slate-800 px-6 py-3 bg-[#0B0F19]/60">
          <button
            onClick={onClose}
            className="rounded-lg bg-slate-800 px-4 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 transition-colors"
          >
            Close
          </button>
        </div>

      </div>
    </div>
  );
};
