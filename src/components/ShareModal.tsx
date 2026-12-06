import React, { useState, useEffect } from 'react';
import {
  X,
  Share2,
  Copy,
  Check,
  Clock,
  Shield,
  Eye,
  Download,
  AlertTriangle,
  Trash2,
  ExternalLink,
  Loader2
} from 'lucide-react';
import { VaultItem, ShareLink } from '../types';
import { vaultService } from '../services/vaultService';
import { useAuth } from '../contexts/AuthContext';

interface ShareModalProps {
  item: VaultItem | null;
  isOpen: boolean;
  onClose: () => void;
  onPreviewShare?: (shareId: string) => void;
}

export const ShareModal: React.FC<ShareModalProps> = ({
  item,
  isOpen,
  onClose,
  onPreviewShare
}) => {
  const { currentUser } = useAuth();
  const userId = currentUser?.uid || 'guest-user';

  const [permission, setPermission] = useState<'view' | 'download'>('view');
  const [expiryHours, setExpiryHours] = useState<number>(24);
  const [isCreating, setIsCreating] = useState(false);
  const [createdShare, setCreatedShare] = useState<ShareLink | null>(null);
  const [copied, setCopied] = useState(false);
  const [isRevoking, setIsRevoking] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setCreatedShare(null);
    setCopied(false);
    setErrorMsg(null);
  }, [item, isOpen]);

  if (!isOpen || !item) return null;

  const handleGenerateLink = async () => {
    setIsCreating(true);
    setErrorMsg(null);
    try {
      const share = await vaultService.createShareLink(
        userId,
        item,
        permission,
        expiryHours > 0 ? expiryHours : undefined
      );
      setCreatedShare(share);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to generate share link');
    } finally {
      setIsCreating(false);
    }
  };

  const handleRevoke = async () => {
    if (!createdShare) return;
    setIsRevoking(true);
    try {
      await vaultService.revokeShareLink(userId, createdShare.id, item.title);
      setCreatedShare({ ...createdShare, revokedAt: new Date().toISOString() });
    } catch {
      setErrorMsg('Failed to revoke link');
    } finally {
      setIsRevoking(false);
    }
  };

  const shareUrl = createdShare
    ? `${window.location.origin}/#share=${createdShare.id}`
    : '';

  const handleCopyLink = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-2.5 sm:p-4">
      <div className="w-full max-w-lg max-h-[92dvh] rounded-2xl border border-slate-300 bg-white text-slate-900 shadow-2xl overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-150">
        {/* Armored Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-5 sm:px-6 py-4 bg-[#0F172A] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-lg bg-amber-500/15 border border-amber-400/30 text-amber-400 shrink-0">
              <Share2 className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-white">Share Vault Item</h3>
              <p className="text-[11px] text-slate-400 truncate">{item.title}</p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="rounded-lg p-2 text-slate-300 hover:bg-slate-800 hover:text-white transition-colors shrink-0"
            aria-label="Close share modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-5 overflow-y-auto overscroll-contain flex-1 min-h-0">
          {errorMsg && (
            <div className="p-3 rounded-lg border border-rose-200 bg-rose-50 text-xs text-rose-800">
              {errorMsg}
            </div>
          )}

          {!createdShare ? (
            <div className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-2">
                  Access Permission
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setPermission('view')}
                    className={`flex items-start gap-3 p-3 rounded-xl border text-left transition-all ${
                      permission === 'view'
                        ? 'border-blue-600 bg-blue-50 text-slate-900'
                        : 'border-slate-200 bg-[#F8FAFC] text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    <Eye className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-xs font-semibold">View Only</p>
                      <p className="text-[10px] text-slate-500 mt-0.5">Recipient can view text or images inside browser</p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPermission('download')}
                    className={`flex items-start gap-3 p-3 rounded-xl border text-left transition-all ${
                      permission === 'download'
                        ? 'border-blue-600 bg-blue-50 text-slate-900'
                        : 'border-slate-200 bg-[#F8FAFC] text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    <Download className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-xs font-semibold">Downloadable</p>
                      <p className="text-[10px] text-slate-500 mt-0.5">Recipient can download the original raw file</p>
                    </div>
                  </button>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5 mb-2">
                  <Clock className="w-3.5 h-3.5 text-slate-500" />
                  <span>Link Expiration</span>
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                  {[
                    { label: '1 Hour', hours: 1 },
                    { label: '24 Hours', hours: 24 },
                    { label: '7 Days', hours: 168 },
                    { label: 'Never', hours: 0 }
                  ].map((option) => (
                    <button
                      key={option.label}
                      type="button"
                      onClick={() => setExpiryHours(option.hours)}
                      className={`py-2.5 px-2 rounded-lg border text-center transition-colors min-h-[40px] ${
                        expiryHours === option.hours
                          ? 'border-[#0F172A] bg-[#0F172A] text-white font-semibold'
                          : 'border-slate-200 bg-[#F8FAFC] text-slate-600 hover:border-slate-300'
                      }`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-3 rounded-lg border border-slate-200 bg-[#F8FAFC] text-[11px] text-slate-600 leading-relaxed flex items-start gap-2">
                <Shield className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                <span>
                  PocketVault items are strictly private by default. Creating this link provides a revocable token without exposing your account credentials.
                </span>
              </div>

              <div className="pt-2">
                <button
                  onClick={handleGenerateLink}
                  disabled={isCreating}
                  className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#0F172A] py-3 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 transition-colors min-h-[44px]"
                >
                  {isCreating ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Generating Secure Link...</span>
                    </>
                  ) : (
                    <>
                      <Share2 className="w-4 h-4 text-amber-400" />
                      <span>Generate Controlled Share Link</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4 animate-in fade-in duration-150">
              {createdShare.revokedAt ? (
                <div className="p-4 rounded-xl border border-rose-200 bg-rose-50 text-center space-y-2">
                  <AlertTriangle className="w-6 h-6 text-rose-600 mx-auto" />
                  <p className="text-xs font-semibold text-rose-800">Link Has Been Revoked</p>
                  <p className="text-[11px] text-rose-700">
                    This link can no longer be used by anyone to view or download this item.
                  </p>
                </div>
              ) : (
                <>
                  <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3 space-y-2">
                    <label className="text-[11px] font-medium text-slate-600 block">
                      Shareable URL
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        readOnly
                        value={shareUrl}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-blue-700 font-mono focus:outline-none"
                      />
                      <button
                        onClick={handleCopyLink}
                        className="flex items-center gap-1.5 rounded-lg bg-[#0F172A] px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition-colors shrink-0 min-h-[38px]"
                      >
                        {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copied ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs font-mono text-slate-600">
                    <div className="p-2.5 rounded-lg border border-slate-200 bg-[#F8FAFC]">
                      <span className="text-[10px] text-slate-500 block">Permission</span>
                      <span className="text-slate-900 font-semibold capitalize">{createdShare.permission}</span>
                    </div>
                    <div className="p-2.5 rounded-lg border border-slate-200 bg-[#F8FAFC]">
                      <span className="text-[10px] text-slate-500 block">Expires</span>
                      <span className="text-slate-900 font-semibold">
                        {createdShare.expiresAt ? new Date(createdShare.expiresAt).toLocaleDateString() : 'Never'}
                      </span>
                    </div>
                  </div>

                  <div className="pt-2 flex flex-col sm:flex-row gap-2">
                    <button
                      onClick={handleRevoke}
                      disabled={isRevoking}
                      className="flex-1 flex items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 py-2.5 text-xs font-medium text-rose-700 hover:bg-rose-100 transition-colors min-h-[42px]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Revoke Link Immediately</span>
                    </button>
                    {onPreviewShare ? (
                      <button
                        type="button"
                        onClick={() => {
                          const id = createdShare.id;
                          onClose();
                          onPreviewShare(id);
                        }}
                        className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 min-h-[42px]"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Test View</span>
                      </button>
                    ) : (
                      <a
                        href={shareUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 min-h-[42px]"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Test View</span>
                      </a>
                    )}
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        <div className="flex justify-end border-t border-slate-200 px-5 sm:px-6 py-3 bg-[#F1F5F9] shrink-0">
          <button
            onClick={onClose}
            className="rounded-lg bg-[#0F172A] px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition-colors min-h-[38px]"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
