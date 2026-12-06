import React, { useState } from 'react';
import {
  X,
  History,
  UploadCloud,
  FileText,
  Edit3,
  Link as LinkIcon,
  Trash2,
  RefreshCw,
  Share2,
  Star,
  Pin,
  Clock,
  Filter,
  AlertCircle,
  ShieldOff
} from 'lucide-react';
import { ActivityLogEntry, ActivityAction } from '../types';

interface ActivityLogPanelProps {
  isOpen: boolean;
  onClose: () => void;
  activities: ActivityLogEntry[];
  onClearHistory: () => void;
}

export const ActivityLogPanel: React.FC<ActivityLogPanelProps> = ({
  isOpen,
  onClose,
  activities,
  onClearHistory
}) => {
  const [filterAction, setFilterAction] = useState<string>('all');
  const [confirmClear, setConfirmClear] = useState(false);

  if (!isOpen) return null;

  const formatRelativeTime = (timestamp: string): string => {
    try {
      const now = Date.now();
      const past = new Date(timestamp).getTime();
      const diffMs = now - past;
      const diffSec = Math.floor(diffMs / 1000);
      const diffMin = Math.floor(diffSec / 60);
      const diffHour = Math.floor(diffMin / 60);
      const diffDay = Math.floor(diffHour / 24);

      if (diffSec < 60) return 'Just now';
      if (diffMin < 60) return `${diffMin}m ago`;
      if (diffHour < 24) return `${diffHour}h ago`;
      if (diffDay < 7) return `${diffDay}d ago`;

      return new Intl.DateTimeFormat('en-US', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      }).format(new Date(timestamp));
    } catch {
      return timestamp;
    }
  };

  const getActionBadge = (action: ActivityAction) => {
    switch (action) {
      case 'upload_file':
        return {
          label: 'File Uploaded',
          icon: UploadCloud,
          color: 'text-indigo-400 bg-indigo-950/40 border-indigo-500/30'
        };
      case 'create_note':
        return {
          label: 'Note Created',
          icon: FileText,
          color: 'text-amber-400 bg-amber-950/40 border-amber-500/30'
        };
      case 'edit_note':
        return {
          label: 'Note Edited',
          icon: Edit3,
          color: 'text-blue-400 bg-blue-950/40 border-blue-500/30'
        };
      case 'edit_item':
        return {
          label: 'Item Updated',
          icon: Edit3,
          color: 'text-sky-400 bg-sky-950/40 border-sky-500/30'
        };
      case 'save_link':
        return {
          label: 'Link Saved',
          icon: LinkIcon,
          color: 'text-purple-400 bg-purple-950/40 border-purple-500/30'
        };
      case 'trash_item':
        return {
          label: 'Moved to Trash',
          icon: Trash2,
          color: 'text-rose-400 bg-rose-950/40 border-rose-500/30'
        };
      case 'restore_item':
        return {
          label: 'Restored Item',
          icon: RefreshCw,
          color: 'text-emerald-400 bg-emerald-950/40 border-emerald-500/30'
        };
      case 'delete_permanent':
        return {
          label: 'Permanently Purged',
          icon: AlertCircle,
          color: 'text-rose-500 bg-rose-950/50 border-rose-600/40'
        };
      case 'create_share':
        return {
          label: 'Share Created',
          icon: Share2,
          color: 'text-teal-400 bg-teal-950/40 border-teal-500/30'
        };
      case 'revoke_share':
        return {
          label: 'Share Revoked',
          icon: ShieldOff,
          color: 'text-rose-400 bg-rose-950/40 border-rose-500/30'
        };
      case 'favorite_toggle':
        return {
          label: 'Favorite Updated',
          icon: Star,
          color: 'text-amber-300 bg-amber-950/40 border-amber-500/30'
        };
      case 'pin_toggle':
        return {
          label: 'Pin Updated',
          icon: Pin,
          color: 'text-indigo-300 bg-indigo-950/40 border-indigo-500/30'
        };
      default:
        return {
          label: 'Vault Update',
          icon: History,
          color: 'text-slate-400 bg-slate-900 border-slate-800'
        };
    }
  };

  const filtered = activities.filter((act) => {
    if (filterAction === 'all') return true;
    if (filterAction === 'uploads') return act.action === 'upload_file';
    if (filterAction === 'notes') return act.action === 'create_note' || act.action === 'edit_note';
    if (filterAction === 'deletions') return act.action === 'trash_item' || act.action === 'delete_permanent';
    if (filterAction === 'shares') return act.action === 'create_share' || act.action === 'revoke_share';
    return true;
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-4 overflow-y-auto">
      <div className="my-auto w-full max-w-2xl rounded-2xl border border-slate-800 bg-[#111827] shadow-2xl overflow-hidden flex flex-col max-h-[88dvh] sm:max-h-[85vh] animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-4 sm:px-6 py-4 bg-[#0B0F19]/80">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-lg bg-indigo-600/20 text-indigo-400 border border-indigo-500/30 shrink-0">
              <History className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-white tracking-tight">Vault Activity Log</h2>
              <p className="text-[11px] text-slate-400 truncate">
                Audited timeline of uploads, notes, edits, and deletions
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 hover:text-white hover:bg-slate-800 transition-colors shrink-0"
            aria-label="Close activity log"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Action Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-6 py-2.5 border-b border-slate-800/80 bg-[#0B0F19]/40 text-xs">
          <div className="flex items-center gap-1.5 overflow-x-auto max-w-full">
            <Filter className="w-3.5 h-3.5 text-slate-500 shrink-0" />
            {[
              { id: 'all', label: 'All' },
              { id: 'uploads', label: 'Uploads' },
              { id: 'notes', label: 'Notes' },
              { id: 'deletions', label: 'Deletions' },
              { id: 'shares', label: 'Shares' }
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setFilterAction(tab.id)}
                className={`px-2.5 py-1.5 rounded-md text-[11px] transition-colors whitespace-nowrap shrink-0 ${
                  filterAction === tab.id
                    ? 'bg-indigo-600/20 text-indigo-300 font-semibold border border-indigo-500/30'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {activities.length > 0 && (
            <div className="flex items-center gap-2 shrink-0">
              {confirmClear ? (
                <>
                  <button
                    onClick={() => {
                      onClearHistory();
                      setConfirmClear(false);
                    }}
                    className="text-[11px] font-semibold text-rose-400 hover:text-rose-300 px-2 py-1 rounded bg-rose-950/30 border border-rose-500/30"
                  >
                    Confirm Clear
                  </button>
                  <button
                    onClick={() => setConfirmClear(false)}
                    className="text-[11px] text-slate-400 hover:text-slate-200 px-2 py-1"
                  >
                    Cancel
                  </button>
                </>
              ) : (
                <button
                  onClick={() => setConfirmClear(true)}
                  className="text-[11px] text-rose-400 hover:text-rose-300 transition-colors whitespace-nowrap py-1"
                >
                  Clear Log
                </button>
              )}
            </div>
          )}
        </div>

        {/* Activity Timeline List */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-3 bg-[#0E1422]">
          {filtered.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <History className="w-8 h-8 text-slate-600 mx-auto" />
              <p className="text-xs font-medium text-slate-300">No activity logged yet</p>
              <p className="text-[11px] text-slate-500 max-w-xs mx-auto">
                Operations like uploading files, creating notes, editing, and deleting items will appear here chronologically.
              </p>
            </div>
          ) : (
            <div className="relative border-l border-slate-800 pl-4 ml-2 sm:ml-3 space-y-4">
              {filtered.map((entry) => {
                const badge = getActionBadge(entry.action);
                const Icon = badge.icon;
                const formattedDate = new Intl.DateTimeFormat('en-US', {
                  month: 'short',
                  day: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                  second: '2-digit'
                }).format(new Date(entry.timestamp));

                return (
                  <div key={entry.id} className="relative group">
                    <div className="absolute -left-[23px] top-1.5 w-3 h-3 rounded-full bg-[#111827] border-2 border-indigo-500/80 group-hover:scale-125 transition-transform" />

                    <div className="rounded-xl border border-slate-800/80 bg-[#111827]/70 p-3.5 hover:border-slate-700 transition-colors space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2 min-w-0">
                          <div className={`px-1.5 py-0.5 rounded-md border text-xs flex items-center gap-1 shrink-0 ${badge.color}`}>
                            <Icon className="w-3 h-3" />
                            <span className="font-semibold text-[10px] uppercase tracking-wider">{badge.label}</span>
                          </div>
                          <span className="text-xs font-semibold text-slate-200 truncate">
                            {entry.itemTitle}
                          </span>
                        </div>

                        <div className="flex items-center gap-1 text-[11px] font-mono text-slate-400 tabular-nums shrink-0" title={formattedDate}>
                          <Clock className="w-3 h-3 text-slate-500" />
                          <span>{formatRelativeTime(entry.timestamp)}</span>
                        </div>
                      </div>

                      {entry.details && (
                        <p className="text-xs text-slate-400 leading-relaxed pl-0.5">
                          {entry.details}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono text-slate-500 pt-1">
                        <span>Category: {entry.itemCategory}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{formattedDate}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-800 px-4 sm:px-6 py-3 bg-[#0B0F19]/80 text-xs text-slate-400 font-mono">
          <span>{filtered.length} event{filtered.length === 1 ? '' : 's'}</span>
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
