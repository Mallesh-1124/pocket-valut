import React, { useState, useEffect } from 'react';
import {
  Shield,
  Download,
  FileText,
  Image as ImageIcon,
  ExternalLink,
  AlertTriangle,
  Loader2,
  Copy,
  Check,
  X
} from 'lucide-react';
import { ShareLink } from '../types';
import { vaultService } from '../services/vaultService';

interface SharedViewModalProps {
  shareId: string | null;
  onClose: () => void;
}

export const SharedViewModal: React.FC<SharedViewModalProps> = ({
  shareId,
  onClose
}) => {
  const [loading, setLoading] = useState(true);
  const [shareData, setShareData] = useState<ShareLink | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!shareId) return;
    setLoading(true);
    setErrorMsg(null);

    vaultService
      .getShareLink(shareId)
      .then((data) => {
        if (!data) {
          setErrorMsg('This share link has expired, was revoked, or does not exist.');
        } else {
          setShareData(data);
        }
      })
      .catch(() => {
        setErrorMsg('Could not verify or load shared item.');
      })
      .finally(() => setLoading(false));
  }, [shareId]);

  if (!shareId) return null;

  const item = shareData?.itemSnapshot;

  const handleCopy = async () => {
    if (item?.content || item?.url) {
      await navigator.clipboard.writeText(item.content || item.url || '');
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-4 overflow-y-auto">
      <div className="w-full max-w-2xl rounded-2xl border border-slate-800 bg-[#111827] shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4 bg-[#0B0F19]">
          <div className="flex items-center gap-2">
            <Shield className="w-5 h-5 text-indigo-400" />
            <span className="text-sm font-bold text-white tracking-tight">
              PocketVault Secure Share
            </span>
          </div>
          <button
            onClick={onClose}
            className="rounded p-1 text-slate-400 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6">
          {loading && (
            <div className="py-12 text-center space-y-3">
              <Loader2 className="w-8 h-8 text-indigo-500 animate-spin mx-auto" />
              <p className="text-xs text-slate-400 font-mono">Verifying authorization token...</p>
            </div>
          )}

          {!loading && errorMsg && (
            <div className="py-8 text-center space-y-3">
              <div className="w-12 h-12 rounded-full bg-rose-950/40 border border-rose-500/30 flex items-center justify-center text-rose-400 mx-auto">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <h3 className="text-base font-semibold text-white">Access Denied</h3>
              <p className="text-xs text-slate-400 max-w-sm mx-auto">{errorMsg}</p>
            </div>
          )}

          {!loading && shareData && item && (
            <div className="space-y-5">
              <div className="flex items-center justify-between pb-3 border-b border-slate-800/80">
                <div>
                  <span className="text-[10px] font-mono uppercase text-indigo-400 block mb-0.5">
                    {shareData.permission === 'download' ? 'Download Permitted' : 'View Only Access'}
                  </span>
                  <h2 className="text-base font-bold text-white">{item.title}</h2>
                </div>

                {shareData.permission === 'download' && item.downloadUrl && (
                  <a
                    href={item.downloadUrl}
                    download={item.originalFileName || item.title}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500 transition-colors"
                  >
                    <Download className="w-4 h-4" />
                    <span>Download</span>
                  </a>
                )}
              </div>

              {/* Note / Text Snippet rendering */}
              {item.type === 'note' && (
                <div className="space-y-2">
                  <div className="flex justify-end">
                    <button
                      onClick={handleCopy}
                      className="flex items-center gap-1 text-xs text-indigo-400 hover:text-indigo-300 font-medium"
                    >
                      {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copied ? 'Copied' : 'Copy Text'}</span>
                    </button>
                  </div>
                  <pre className="whitespace-pre-wrap font-mono text-xs text-slate-200 bg-[#0B0F19] p-4 rounded-xl border border-slate-800 leading-relaxed max-h-80 overflow-y-auto">
                    {item.content}
                  </pre>
                </div>
              )}

              {/* Image rendering */}
              {item.category === 'image' && item.downloadUrl && (
                <div className="rounded-xl overflow-hidden bg-black/50 border border-slate-800 p-2 flex justify-center">
                  <img
                    src={item.downloadUrl}
                    alt={item.title}
                    referrerPolicy="no-referrer"
                    className="max-h-80 object-contain rounded-lg"
                  />
                </div>
              )}

              {/* Web Link rendering */}
              {item.type === 'link' && item.url && (
                <div className="p-4 rounded-xl border border-slate-800 bg-[#0B0F19] text-center space-y-3">
                  <p className="text-xs font-mono text-indigo-300 break-all">{item.url}</p>
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
                  >
                    <span>Visit Target Web Link</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              )}

              {/* Document rendering */}
              {item.type === 'file' && item.category !== 'image' && (
                <div className="p-4 rounded-xl border border-slate-800 bg-[#0B0F19] text-center space-y-2">
                  <FileText className="w-8 h-8 text-blue-400 mx-auto" />
                  <p className="text-xs font-mono text-slate-300">{item.originalFileName || item.title}</p>
                  {shareData.permission === 'download' && item.downloadUrl ? (
                    <a
                      href={item.downloadUrl}
                      download
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download File</span>
                    </a>
                  ) : (
                    <p className="text-[11px] text-slate-500">
                      Download permission is not enabled for this share link.
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex justify-end border-t border-slate-800 px-6 py-3 bg-[#0B0F19]">
          <button
            onClick={onClose}
            className="rounded-lg bg-slate-800 px-4 py-1.5 text-xs text-slate-200 hover:bg-slate-700"
          >
            Close
          </button>
        </div>

      </div>
    </div>
  );
};
