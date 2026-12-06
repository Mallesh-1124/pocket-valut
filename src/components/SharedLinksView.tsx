import React, { useState } from 'react';
import {
  Share2,
  Copy,
  Check,
  Eye,
  Download,
  Trash2,
  Clock,
  ShieldOff,
  FileText,
  Image as ImageIcon,
  Link as LinkIcon,
  FileSpreadsheet
} from 'lucide-react';
import { ShareLink } from '../types';

interface SharedLinksViewProps {
  shares: ShareLink[];
  onRevokeShare: (share: ShareLink) => void;
  onRemoveShareRecord: (share: ShareLink) => void;
  onPreviewShare: (shareId: string) => void;
}

export const SharedLinksView: React.FC<SharedLinksViewProps> = ({
  shares,
  onRevokeShare,
  onRemoveShareRecord,
  onPreviewShare
}) => {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopy = async (shareId: string) => {
    const shareUrl = `${window.location.origin}/#share=${shareId}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedId(shareId);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {}
  };

  const getShareStatus = (share: ShareLink): 'active' | 'revoked' | 'expired' => {
    if (share.revokedAt) return 'revoked';
    if (share.expiresAt && new Date(share.expiresAt).getTime() < Date.now()) return 'expired';
    return 'active';
  };

  const renderCategoryIcon = (category?: string) => {
    switch (category) {
      case 'image':
        return <ImageIcon className="w-4 h-4 text-emerald-400 shrink-0" />;
      case 'document':
        return <FileSpreadsheet className="w-4 h-4 text-blue-400 shrink-0" />;
      case 'link':
        return <LinkIcon className="w-4 h-4 text-purple-400 shrink-0" />;
      default:
        return <FileText className="w-4 h-4 text-amber-400 shrink-0" />;
    }
  };

  if (shares.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-800/80 bg-[#111827]/30 p-8 sm:p-12 text-center space-y-3 my-4">
        <div className="w-12 h-12 mx-auto rounded-2xl bg-indigo-600/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400">
          <Share2 className="w-6 h-6" />
        </div>
        <h3 className="text-base font-semibold text-white">No shared links created yet</h3>
        <p className="text-xs text-slate-400 max-w-md mx-auto leading-relaxed">
          All vault items are private by default. Open any note, document, image, or link and select <strong className="text-slate-200">Share</strong> to create a controlled, revocable link.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {shares.map((share) => {
        const status = getShareStatus(share);
        const snap = share.itemSnapshot;
        const shareUrl = `${window.location.origin}/#share=${share.id}`;

        return (
          <div
            key={share.id}
            className="rounded-xl border border-slate-800/80 bg-[#111827]/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-slate-700 transition-colors"
          >
            <div className="flex items-start gap-3 min-w-0 flex-1">
              <div className="p-2 rounded-lg bg-slate-900 border border-slate-800 shrink-0 mt-0.5">
                {renderCategoryIcon(snap?.category)}
              </div>

              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h4 className="text-sm font-semibold text-white truncate max-w-full">
                    {snap?.title || 'Shared Vault Item'}
                  </h4>
                  {status === 'active' && (
                    <span className="text-[10px] font-mono uppercase tracking-wider text-emerald-400">
                      Active
                    </span>
                  )}
                  {status === 'revoked' && (
                    <span className="text-[10px] font-mono uppercase tracking-wider text-rose-400">
                      Revoked
                    </span>
                  )}
                  {status === 'expired' && (
                    <span className="text-[10px] font-mono uppercase tracking-wider text-amber-400">
                      Expired
                    </span>
                  )}
                </div>

                <p className="text-[11px] font-mono text-slate-500 truncate">{shareUrl}</p>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono text-slate-400">
                  <span className="inline-flex items-center gap-1 capitalize">
                    {share.permission === 'download' ? (
                      <Download className="w-3 h-3 text-emerald-400" />
                    ) : (
                      <Eye className="w-3 h-3 text-indigo-400" />
                    )}
                    {share.permission === 'download' ? 'Downloadable' : 'View Only'}
                  </span>
                  <span aria-hidden="true" className="text-slate-600">·</span>
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <Clock className="w-3 h-3 text-slate-500" />
                    {share.expiresAt
                      ? `Expires ${new Date(share.expiresAt).toLocaleDateString()}`
                      : 'No Expiration'}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {status === 'active' && (
                <>
                  <button
                    onClick={() => handleCopy(share.id)}
                    className="flex items-center gap-1.5 rounded-lg bg-indigo-600/20 border border-indigo-500/30 px-3 py-2 text-xs font-medium text-indigo-300 hover:bg-indigo-600/30 transition-colors min-h-[38px]"
                  >
                    {copiedId === share.id ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy Link</span>
                      </>
                    )}
                  </button>

                  <button
                    onClick={() => onPreviewShare(share.id)}
                    className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-xs text-slate-300 hover:text-white hover:bg-slate-800 transition-colors min-h-[38px]"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Preview</span>
                  </button>

                  <button
                    onClick={() => onRevokeShare(share)}
                    className="flex items-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-950/20 px-3 py-2 text-xs font-medium text-rose-300 hover:bg-rose-950/40 transition-colors min-h-[38px]"
                  >
                    <ShieldOff className="w-3.5 h-3.5" />
                    <span>Revoke</span>
                  </button>
                </>
              )}

              {status !== 'active' && (
                <button
                  onClick={() => onRemoveShareRecord(share)}
                  className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-xs text-slate-400 hover:text-rose-400 hover:border-rose-500/30 transition-colors min-h-[38px]"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Remove</span>
                </button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};
