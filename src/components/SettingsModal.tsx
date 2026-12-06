import React, { useState, useEffect } from 'react';
import {
  X,
  User,
  HardDrive,
  Download,
  Shield,
  AlertTriangle,
  LogOut,
  Sparkles,
  Info,
  MailCheck,
  Check,
  Copy,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Globe
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { VaultItem, StorageUsage } from '../types';
import { runCloudHealthCheck, CloudHealthResult, resolvedFirebaseConfig } from '../services/firebase';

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
  const { currentUser, isGuest, signOut, sendVerification } = useAuth();
  const [activeTab, setActiveTab] = useState<'profile' | 'storage' | 'security' | 'danger'>('profile');
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);
  const [verificationSent, setVerificationSent] = useState(false);

  const [health, setHealth] = useState<CloudHealthResult | null>(null);
  const [checkingHealth, setCheckingHealth] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const checkCloud = async () => {
    setCheckingHealth(true);
    try {
      const res = await runCloudHealthCheck();
      setHealth(res);
    } finally {
      setCheckingHealth(false);
    }
  };

  useEffect(() => {
    if (isOpen && activeTab === 'security') {
      checkCloud();
    }
  }, [isOpen, activeTab]);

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
      items: items.map((i) => ({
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

  const handleResendVerification = async () => {
    try {
      await sendVerification();
      setVerificationSent(true);
    } catch {}
  };

  const vercelEnvSnippet = [
    `VITE_FIREBASE_API_KEY=${resolvedFirebaseConfig.apiKey}`,
    `VITE_FIREBASE_AUTH_DOMAIN=${resolvedFirebaseConfig.authDomain}`,
    `VITE_FIREBASE_PROJECT_ID=${resolvedFirebaseConfig.projectId}`,
    `VITE_FIREBASE_STORAGE_BUCKET=${resolvedFirebaseConfig.storageBucket}`,
    `VITE_FIREBASE_MESSAGING_SENDER_ID=${resolvedFirebaseConfig.messagingSenderId}`,
    `VITE_FIREBASE_APP_ID=${resolvedFirebaseConfig.appId}`,
    `VITE_FIREBASE_FIRESTORE_DATABASE_ID=${resolvedFirebaseConfig.firestoreDatabaseId}`
  ].join('\n');

  const copyValue = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {}
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-4 overflow-y-auto">
      <div className="my-auto w-full max-w-2xl rounded-2xl border border-slate-800 bg-[#111827] shadow-2xl overflow-hidden flex flex-col max-h-[92dvh] animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-5 sm:px-6 py-4 bg-[#0B0F19]/60">
          <h2 className="text-base font-bold text-white">Locker Settings</h2>
          <button
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white"
            aria-label="Close settings"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Responsive Tab Navigation */}
        <div className="flex border-b border-slate-800 px-3 sm:px-6 bg-[#0B0F19]/30 text-xs overflow-x-auto whitespace-nowrap">
          {[
            { id: 'profile', label: 'Account Profile' },
            { id: 'storage', label: 'Storage & Export' },
            { id: 'security', label: 'Security & Cloud' },
            { id: 'danger', label: 'Danger Zone', danger: true }
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as typeof activeTab)}
              className={`py-3 px-3 sm:px-4 font-medium border-b-2 transition-colors shrink-0 ${
                activeTab === tab.id
                  ? tab.danger
                    ? 'border-rose-500 text-rose-400 font-semibold'
                    : 'border-indigo-500 text-indigo-400 font-semibold'
                  : tab.danger
                  ? 'border-transparent text-slate-400 hover:text-rose-400'
                  : 'border-transparent text-slate-400 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Tab Content */}
        <div className="p-5 sm:p-6 space-y-6 overflow-y-auto">
          {activeTab === 'profile' && (
            <div className="space-y-4">
              <div className="flex items-center gap-4 p-4 rounded-xl border border-slate-800 bg-[#0B0F19]">
                {currentUser?.photoURL ? (
                  <img
                    src={currentUser.photoURL}
                    alt={currentUser.displayName || 'Avatar'}
                    className="w-12 h-12 rounded-full object-cover border border-slate-700 shrink-0"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-slate-300 shrink-0">
                    <User className="w-6 h-6" />
                  </div>
                )}
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold text-white truncate">
                    {currentUser?.displayName || (currentUser ? 'Vault User' : 'Guest Locker')}
                  </h3>
                  <p className="text-xs text-slate-400 font-mono truncate">
                    {currentUser?.email || 'Local offline session'}
                  </p>
                </div>
              </div>

              {isGuest || !currentUser ? (
                <div className="p-4 rounded-xl border border-indigo-500/20 bg-indigo-950/20 space-y-3">
                  <div className="flex items-center gap-2 text-indigo-300 text-xs font-semibold">
                    <Sparkles className="w-4 h-4" />
                    <span>Synchronize Across Devices</span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    You are currently using local browser storage. Sign in with Google or Email to unlock encrypted cloud synchronization across desktop, tablet, and mobile devices.
                  </p>
                  <button
                    onClick={() => {
                      onClose();
                      onOpenAuth();
                    }}
                    className="rounded-lg bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-500 transition-colors min-h-[40px]"
                  >
                    Sign In or Create Account
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="rounded-xl border border-slate-800 bg-[#0B0F19] p-4 space-y-2.5 text-xs">
                    <div className="flex flex-wrap justify-between gap-2 text-slate-400">
                      <span>User ID (UID)</span>
                      <span className="font-mono text-slate-300 break-all">{currentUser.uid}</span>
                    </div>
                    <div className="flex justify-between text-slate-400">
                      <span>Auth Provider</span>
                      <span className="text-slate-300">
                        {currentUser.providerData[0]?.providerId || 'password'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-slate-400">
                      <span>Email Verification</span>
                      {currentUser.emailVerified ? (
                        <span className="text-emerald-400 flex items-center gap-1">
                          <MailCheck className="w-3.5 h-3.5" />
                          Verified
                        </span>
                      ) : (
                        <button
                          onClick={handleResendVerification}
                          className="text-amber-400 hover:text-amber-300 underline underline-offset-2"
                        >
                          {verificationSent ? 'Verification Email Sent' : 'Unverified · Resend Email'}
                        </button>
                      )}
                    </div>
                  </div>

                  <button
                    onClick={() => {
                      signOut();
                      onClose();
                    }}
                    className="flex items-center gap-2 rounded-lg border border-slate-800 px-4 py-2.5 text-xs font-medium text-rose-400 hover:bg-rose-950/20 min-h-[40px]"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sign Out of PocketVault</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {activeTab === 'storage' && (
            <div className="space-y-5">
              <div className="rounded-xl border border-slate-800 bg-[#0B0F19] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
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

              <div className="rounded-xl border border-slate-800 bg-[#0B0F19] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h4 className="text-xs font-semibold text-white">Export Vault Backup</h4>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Download a complete JSON archive of all your notes, links, tags, and item metadata.
                  </p>
                </div>
                <button
                  onClick={handleExportData}
                  className="flex items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-500 transition-colors shrink-0 min-h-[40px]"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export JSON</span>
                </button>
              </div>
            </div>
          )}

          {activeTab === 'security' && (
            <div className="space-y-4 text-xs text-slate-300 leading-relaxed">
              {/* Live Firebase & Vercel Readiness Card */}
              <div className="p-4 rounded-xl border border-slate-800 bg-[#0B0F19] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-white font-semibold">
                    <Globe className="w-4 h-4 text-indigo-400" />
                    <span>Cloud Backend & Vercel Readiness</span>
                  </div>
                  <button
                    type="button"
                    onClick={checkCloud}
                    disabled={checkingHealth}
                    className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-[11px] text-slate-300 hover:text-white disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3 h-3 ${checkingHealth ? 'animate-spin' : ''}`} />
                    <span>Test Connection</span>
                  </button>
                </div>

                {health && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[11px] font-mono pt-1">
                    <div className="p-2.5 rounded-lg border border-slate-800/80 bg-slate-900/50">
                      <span className="text-slate-500 block mb-0.5">Firestore Reachability</span>
                      {health.firestoreReachable ? (
                        <span className="text-emerald-400 flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Connected
                        </span>
                      ) : (
                        <span className="text-rose-400 flex items-center gap-1">
                          <XCircle className="w-3.5 h-3.5" />
                          Offline / Blocked
                        </span>
                      )}
                    </div>

                    <div className="p-2.5 rounded-lg border border-slate-800/80 bg-slate-900/50">
                      <span className="text-slate-500 block mb-0.5">Config Source</span>
                      <span className="text-slate-200">
                        {health.configSource === 'env'
                          ? 'Vercel Env Variables'
                          : health.configSource === 'mixed'
                          ? 'Hybrid Env + Fallback'
                          : 'Bundled Project Config'}
                      </span>
                    </div>

                    <div className="p-2.5 rounded-lg border border-slate-800/80 bg-slate-900/50">
                      <span className="text-slate-500 block mb-0.5">Firebase Project</span>
                      <span className="text-slate-200 truncate block">{health.projectId}</span>
                    </div>

                    <div className="p-2.5 rounded-lg border border-slate-800/80 bg-slate-900/50 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <span className="text-slate-500 block mb-0.5">Current Domain</span>
                        <span className="text-indigo-300 truncate block">{health.hostname}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => copyValue('host', health.hostname)}
                        className="p-1.5 rounded bg-slate-800 text-slate-300 hover:text-white shrink-0"
                        title="Copy domain for Firebase Authorized Domains"
                      >
                        {copiedKey === 'host' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                      </button>
                    </div>
                  </div>
                )}

                <p className="text-[11px] text-slate-400">
                  Make sure <code className="text-indigo-300">{health?.hostname || 'your-app.vercel.app'}</code> is added under{' '}
                  <strong className="text-slate-200">Firebase Console → Authentication → Settings → Authorized domains</strong>, and enable both{' '}
                  <strong className="text-slate-200">Google</strong> and <strong className="text-slate-200">Email/Password</strong> providers.
                </p>
              </div>

              {/* Copy-Paste Vercel Env Vars */}
              <div className="p-4 rounded-xl border border-slate-800 bg-[#0B0F19] space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-white">Vercel Environment Variables</span>
                  <button
                    type="button"
                    onClick={() => copyValue('env', vercelEnvSnippet)}
                    className="flex items-center gap-1 rounded-lg bg-indigo-600/20 border border-indigo-500/30 px-2.5 py-1 text-[11px] font-medium text-indigo-300 hover:bg-indigo-600/30"
                  >
                    {copiedKey === 'env' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedKey === 'env' ? 'Copied All 7 Vars' : 'Copy All (.env)'}</span>
                  </button>
                </div>
                <pre className="text-[10px] font-mono text-slate-300 bg-slate-950/90 border border-slate-800/80 rounded-lg p-3 overflow-x-auto leading-relaxed">
                  {vercelEnvSnippet}
                </pre>
              </div>

              <div className="p-4 rounded-xl border border-slate-800 bg-[#0B0F19] space-y-2">
                <div className="flex items-center gap-2 text-indigo-400 font-semibold">
                  <Shield className="w-4 h-4" />
                  <span>Strict Owner Isolation</span>
                </div>
                <p className="text-slate-400 text-[11px]">
                  All documents and notes are scoped strictly under <code className="text-slate-200">users/{'{uid}'}/items</code>. Firestore security rules isolate private records and enforce server-side share link revocation and expiration.
                </p>
              </div>

              <div className="p-4 rounded-xl border border-slate-800 bg-[#0B0F19] space-y-2">
                <div className="flex items-center gap-2 text-emerald-400 font-semibold">
                  <Info className="w-4 h-4" />
                  <span>Hybrid Storage Engine (Up to 25 MiB)</span>
                </div>
                <p className="text-slate-400 text-[11px]">
                  Files upload to Firebase Cloud Storage (up to 25 MiB) when enabled, and automatically fall back to free-tier Firestore synchronization for files up to 700 KB so uploads, previews, downloads, and sharing work without extra setup.
                </p>
              </div>
            </div>
          )}

          {activeTab === 'danger' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl border border-rose-500/30 bg-rose-950/20 space-y-3">
                <div className="flex items-center gap-2 text-rose-400 font-semibold text-xs">
                  <AlertTriangle className="w-4 h-4" />
                  <span>Purge Local Vault Data</span>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  This clears all locally cached items, guest notes, and activity logs from this browser. Cloud-synced items on your Firebase account are unaffected.
                </p>
                <div className="space-y-2">
                  <label className="text-[11px] text-slate-400 block">
                    Type <strong className="text-white">DELETE ALL</strong> to confirm:
                  </label>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={deleteConfirmText}
                      onChange={(e) => setDeleteConfirmText(e.target.value)}
                      placeholder="DELETE ALL"
                      className="w-full rounded-lg border border-slate-800 bg-[#0B0F19] px-3 py-2 text-xs text-white font-mono focus:border-rose-500 focus:outline-none"
                    />
                    <button
                      onClick={handleDeleteAllData}
                      disabled={deleteConfirmText !== 'DELETE ALL' || isDeletingAccount}
                      className="rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-500 disabled:opacity-40 transition-colors shrink-0 min-h-[40px]"
                    >
                      Purge Data
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="flex justify-end border-t border-slate-800 px-5 sm:px-6 py-3 bg-[#0B0F19]/60">
          <button
            onClick={onClose}
            className="rounded-lg bg-slate-800 px-4 py-2 text-xs font-medium text-slate-200 hover:bg-slate-700 transition-colors min-h-[38px]"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
