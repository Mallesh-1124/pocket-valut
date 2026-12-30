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
  Video,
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
        return <ImageIcon className="w-4 h-4 text-emerald-600 shrink-0" />;
      case 'video':
        return <Video className="w-4 h-4 text-indigo-600 shrink-0" />;
      case 'document':
        return <FileSpreadsheet className="w-4 h-4 text-blue-600 shrink-0" />;
      case 'link':
        return <LinkIcon className="w-4 h-4 text-purple-600 shrink-0" />;
      default:
        return <FileText className="w-4 h-4 text-amber-600 shrink-0" />;
    }
  };

  if (shares.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white/80 p-8 sm:p-12 text-center space-y-3 my-4 shadow-xs">
        <div className="w-12 h-12 mx-auto rounded-2xl bg-[#0F172A] border border-slate-700 flex items-center justify-center text-amber-400">
          <Share2 className="w-6 h-6" />
        </div>
        <h3 className="text-base font-semibold text-slate-900">No shared links created yet</h3>
        <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
          All vault items are private by default. Open any note, document, image, video, or link and select <strong className="text-slate-800">Share</strong> to create a controlled, revocable link.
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
            className="rounded-xl border border-slate-200 bg-white p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-blue-400 hover:shadow-md hover:shadow-slate-200/60 transition-all"
          >
            <div className="flex items-start gap-3 min-w-0 flex-1">
              <div className="p-2 rounded-lg bg-[#F8FAFC] border border-slate-200 shrink-0 mt-0.5">
                {renderCategoryIcon(snap?.category)}
              </div>

              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h4 className="text-sm font-semibold text-slate-900 truncate max-w-full">
                    {snap?.title || 'Shared Vault Item'}
                  </h4>
                  {status === 'active' && (
                    <span className="text-[10px] font-mono font-semibold uppercase tracking-wider text-emerald-700">
                      Active
                    </span>
                  )}
                  {status === 'revoked' && (
                    <span className="text-[10px] font-mono font-semibold uppercase tracking-wider text-rose-600">
                      Revoked
                    </span>
                  )}
                  {status === 'expired' && (
                    <span className="text-[10px] font-mono font-semibold uppercase tracking-wider text-amber-600">
                      Expired
                    </span>
                  )}
                </div>

                <p className="text-[11px] font-mono text-slate-500 truncate">{shareUrl}</p>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono text-slate-500">
                  <span className="inline-flex items-center gap-1 capitalize">
                    {share.permission === 'download' ? (
                      <Download className="w-3 h-3 text-emerald-600" />
                    ) : (
                      <Eye className="w-3 h-3 text-blue-600" />
                    )}
                    {share.permission === 'download' ? 'Downloadable' : 'View Only'}
                  </span>
                  <span aria-hidden="true" className="text-slate-300">·</span>
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <Clock className="w-3 h-3 text-slate-400" />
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
                    className="flex items-center gap-1.5 rounded-lg bg-[#0F172A] px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition-colors min-h-[38px]"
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
                    className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-slate-700 hover:text-slate-900 hover:bg-slate-100 transition-colors min-h-[38px]"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Preview</span>
                  </button>

                  <button
                    onClick={() => onRevokeShare(share)}
                    className="flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 hover:bg-rose-100 transition-colors min-h-[38px]"
                  >
                    <ShieldOff className="w-3.5 h-3.5" />
                    <span>Revoke</span>
                  </button>
                </>
              )}

              {status !== 'active' && (
                <button
                  onClick={() => onRemoveShareRecord(share)}
                  className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-slate-600 hover:text-rose-700 hover:border-rose-300 hover:bg-rose-50 transition-colors min-h-[38px]"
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
