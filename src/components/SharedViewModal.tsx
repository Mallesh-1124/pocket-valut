import React, { useState, useEffect } from 'react';
import {
  Shield,
  Download,
  FileText,
  ExternalLink,
  AlertTriangle,
  Loader2,
  Copy,
  Check,
  X
} from 'lucide-react';
import { ShareLink } from '../types';
import { vaultService, triggerFileDownload } from '../services/vaultService';

interface SharedViewModalProps {
  shareId: string | null;
  onClose: () => void;
}

function isSafeHttpUrl(url?: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export const SharedViewModal: React.FC<SharedViewModalProps> = ({
  shareId,
  onClose
}) => {
  const [loading, setLoading] = useState(true);
  const [shareData, setShareData] = useState<ShareLink | null>(null);
  const [resolvedFileUrl, setResolvedFileUrl] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!shareId) return;
    let active = true;
    setLoading(true);
    setErrorMsg(null);
    setShareData(null);
    setResolvedFileUrl(null);

    vaultService
      .getShareLink(shareId)
      .then(async (data) => {
        if (!active) return;
        if (!data) {
          setErrorMsg('This share link has expired, was revoked, or does not exist.');
          return;
        }
        setShareData(data);
        const fileUrl = await vaultService.resolveShareFileUrl(data);
        if (active) setResolvedFileUrl(fileUrl);
      })
      .catch(() => {
        if (active) setErrorMsg('Could not verify or load shared item.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [shareId]);

  if (!shareId) return null;

  const item = shareData?.itemSnapshot;

  const handleCopy = async () => {
    if (item?.content || item?.url) {
      try {
        await navigator.clipboard.writeText(item.content || item.url || '');
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      } catch {}
    }
  };

  const handleDownload = () => {
    if (!resolvedFileUrl || !item) return;
    triggerFileDownload(resolvedFileUrl, item.originalFileName || item.title || 'shared-file');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-md p-2.5 sm:p-4">
      <div className="w-full max-w-2xl max-h-[92dvh] rounded-2xl border border-slate-300 bg-white shadow-2xl overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 sm:px-6 py-4 bg-[#0F172A] shrink-0">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-amber-500/15 border border-amber-400/30 text-amber-400 shrink-0">
              <Shield className="w-4 h-4" />
            </div>
            <span className="text-sm font-bold text-white tracking-tight">
              PocketVault Secure Share
            </span>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white transition-colors"
            aria-label="Close shared view"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 sm:p-6 bg-white overflow-y-auto overscroll-contain flex-1 min-h-0">
          {loading && (
            <div className="py-12 text-center space-y-3">
              <Loader2 className="w-8 h-8 text-blue-600 animate-spin mx-auto" />
              <p className="text-xs text-slate-500 font-mono">Verifying authorization token...</p>
            </div>
          )}

          {!loading && errorMsg && (
            <div className="py-8 text-center space-y-3">
              <div className="w-12 h-12 rounded-full bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600 mx-auto">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <h3 className="text-base font-semibold text-slate-900">Access Denied</h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">{errorMsg}</p>
            </div>
          )}

          {!loading && shareData && item && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200">
                <div className="min-w-0">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-blue-600 font-semibold block mb-0.5">
                    {shareData.permission === 'download' ? 'Download Permitted' : 'View Only Access'}
                  </span>
                  <h2 className="text-base font-bold text-slate-900 break-words">{item.title}</h2>
                </div>

                {shareData.permission === 'download' && resolvedFileUrl && (
                  <button
                    type="button"
                    onClick={handleDownload}
                    className="flex items-center gap-1.5 rounded-lg bg-[#0F172A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition-colors min-h-[38px]"
                  >
                    <Download className="w-4 h-4" />
                    <span>Download</span>
                  </button>
                )}
              </div>

              {item.type === 'note' && (
                <div className="space-y-2">
                  <div className="flex justify-end">
                    <button
                      onClick={handleCopy}
                      className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-700 font-medium py-1"
                    >
                      {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copied ? 'Copied' : 'Copy Text'}</span>
                    </button>
                  </div>
                  <pre className="whitespace-pre-wrap font-mono text-xs text-slate-800 bg-[#F8FAFC] p-4 rounded-xl border border-slate-200 leading-relaxed max-h-80 overflow-y-auto">
                    {item.content}
                  </pre>
                </div>
              )}

              {item.category === 'image' && resolvedFileUrl && (
                <div className="rounded-xl overflow-hidden bg-slate-100 border border-slate-200 p-2 flex justify-center">
                  <img
                    src={resolvedFileUrl}
                    alt={item.title}
                    referrerPolicy="no-referrer"
                    className="max-h-80 object-contain rounded-lg"
                  />
                </div>
              )}

              {item.category === 'video' && resolvedFileUrl && (
                <div className="rounded-xl overflow-hidden bg-[#0F172A] border border-slate-300 p-2 flex justify-center">
                  <video
                    src={resolvedFileUrl}
                    controls
                    playsInline
                    preload="metadata"
                    className="max-h-80 max-w-full rounded-lg bg-black"
                  >
                    Your browser does not support video playback.
                  </video>
                </div>
              )}

              {item.type === 'link' && item.url && (
                <div className="p-4 rounded-xl border border-slate-200 bg-[#F8FAFC] text-center space-y-3">
                  <p className="text-xs font-mono text-blue-700 break-all">{item.url}</p>
                  {isSafeHttpUrl(item.url) && (
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 rounded-lg bg-[#0F172A] px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 min-h-[40px]"
                    >
                      <span>Visit Target Web Link</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              )}

              {item.type === 'file' && item.category !== 'image' && !(item.category === 'video' && resolvedFileUrl) && (
                <div className="p-4 rounded-xl border border-slate-200 bg-[#F8FAFC] text-center space-y-2">
                  <FileText className="w-8 h-8 text-blue-600 mx-auto" />
                  <p className="text-xs font-mono text-slate-700 break-all">{item.originalFileName || item.title}</p>
                  {shareData.permission === 'download' && resolvedFileUrl ? (
                    <button
                      type="button"
                      onClick={handleDownload}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F172A] px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 min-h-[40px]"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download File</span>
                    </button>
                  ) : (
                    <p className="text-[11px] text-slate-500">
                      {!resolvedFileUrl
                        ? 'No binary attachment present on this shared record.'
                        : 'Download permission is not enabled for this share link.'}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex justify-end border-t border-slate-200 px-5 sm:px-6 py-3 bg-[#F1F5F9] shrink-0">
          <button
            onClick={onClose}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 min-h-[38px]"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
