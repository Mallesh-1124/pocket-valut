import React, { useState, useEffect } from 'react';
import {
  X,
  Download,
  Share2,
  Copy,
  Check,
  ExternalLink,
  Tag,
  Star,
  Pin,
  Trash2,
  Edit3,
  FileText,
  Loader2
} from 'lucide-react';
import { VaultItem } from '../types';
import { vaultService, triggerFileDownload } from '../services/vaultService';

interface ItemPreviewModalProps {
  item: VaultItem | null;
  onClose: () => void;
  onEdit: (item: VaultItem) => void;
  onShare: (item: VaultItem) => void;
  onTrash: (item: VaultItem) => void;
  onToggleFavorite: (item: VaultItem) => void;
  onTogglePin: (item: VaultItem) => void;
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

export const ItemPreviewModal: React.FC<ItemPreviewModalProps> = ({
  item,
  onClose,
  onEdit,
  onShare,
  onTrash,
  onToggleFavorite,
  onTogglePin
}) => {
  const [copied, setCopied] = useState(false);
  const [resolvedUrl, setResolvedUrl] = useState<string | null>(null);
  const [resolvingFile, setResolvingFile] = useState(false);

  useEffect(() => {
    let active = true;
    if (!item) {
      setResolvedUrl(null);
      setResolvingFile(false);
      return;
    }

    if (item.downloadUrl && item.downloadUrl.length > 0) {
      setResolvedUrl(item.downloadUrl);
      setResolvingFile(false);
      return;
    }

    if (item.type === 'file' && item.blobId) {
      setResolvingFile(true);
      vaultService
        .resolveFileUrl(item)
        .then((url) => {
          if (active) setResolvedUrl(url);
        })
        .finally(() => {
          if (active) setResolvingFile(false);
        });
    } else {
      setResolvedUrl(null);
      setResolvingFile(false);
    }

    return () => {
      active = false;
    };
  }, [item]);

  if (!item) return null;

  const handleCopyText = async () => {
    const textToCopy = item.content || item.url || resolvedUrl || item.title;
    try {
      await navigator.clipboard.writeText(textToCopy);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  const handleDownload = () => {
    if (!resolvedUrl) return;
    triggerFileDownload(resolvedUrl, item.originalFileName || item.title);
  };

  const formatBytes = (bytes?: number): string => {
    if (!bytes) return '—';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const formatDate = (isoString?: string): string => {
    if (!isoString) return '—';
    try {
      const d = new Date(isoString);
      return new Intl.DateTimeFormat('en-US', {
        dateStyle: 'medium',
        timeStyle: 'short'
      }).format(d);
    } catch {
      return isoString;
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-2.5 sm:p-4">
      <div className="w-full max-w-3xl rounded-2xl border border-slate-300 bg-white text-slate-900 shadow-2xl overflow-hidden flex flex-col max-h-[92dvh] animate-in fade-in zoom-in-95 duration-150">
        {/* Armored Top Action Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 px-4 sm:px-6 py-3.5 bg-[#0F172A] shrink-0">
          <div className="flex items-center justify-between gap-2 min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-xs uppercase font-mono tracking-wider text-amber-400 shrink-0 font-semibold">
                {item.category}
              </span>
              <span aria-hidden="true" className="text-slate-600 shrink-0">·</span>
              <h2 className="text-sm font-semibold text-white truncate">{item.title}</h2>
            </div>

            <button
              onClick={onClose}
              className="sm:hidden rounded-lg p-2 text-slate-300 hover:bg-slate-800 hover:text-white transition-colors shrink-0"
              aria-label="Close preview"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              onClick={() => onToggleFavorite(item)}
              className={`p-2 rounded-lg border border-slate-700 transition-colors ${
                item.isFavorite ? 'text-amber-400 bg-amber-500/15' : 'text-slate-300 hover:text-white'
              }`}
              title="Toggle Favorite"
              aria-label="Toggle favorite"
            >
              <Star className={`w-4 h-4 ${item.isFavorite ? 'fill-amber-400' : ''}`} />
            </button>

            <button
              onClick={() => onTogglePin(item)}
              className={`p-2 rounded-lg border border-slate-700 transition-colors ${
                item.isPinned ? 'text-blue-400 bg-blue-500/15' : 'text-slate-300 hover:text-white'
              }`}
              title="Toggle Pin"
              aria-label="Toggle pin"
            >
              <Pin className={`w-4 h-4 ${item.isPinned ? 'fill-blue-400' : ''}`} />
            </button>

            <button
              onClick={() => onShare(item)}
              className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-200 hover:text-white hover:bg-slate-800 transition-colors"
            >
              <Share2 className="w-3.5 h-3.5 text-amber-400" />
              <span>Share</span>
            </button>

            <button
              onClick={() => {
                onClose();
                onEdit(item);
              }}
              className="flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400 transition-colors"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>{item.type === 'note' ? 'Edit Note' : 'Edit Info'}</span>
            </button>

            {resolvedUrl && (
              <button
                type="button"
                onClick={handleDownload}
                className="flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-500 transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download</span>
              </button>
            )}

            <button
              onClick={onClose}
              className="hidden sm:inline-flex rounded-lg p-2 text-slate-300 hover:bg-slate-800 hover:text-white transition-colors ml-1"
              aria-label="Close preview"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Light Content Body Viewer */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-[#F8FAFC]">
          {resolvingFile && (
            <div className="py-12 flex flex-col items-center justify-center gap-3 text-xs text-slate-500">
              <Loader2 className="w-6 h-6 text-blue-600 animate-spin" />
              <span className="font-mono">Loading file from cloud vault...</span>
            </div>
          )}

          {item.type === 'note' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs text-slate-600 border-b border-slate-200 pb-2">
                <span className="font-medium">Text / Markdown Preview</span>
                <button
                  onClick={handleCopyText}
                  className="flex items-center gap-1 text-blue-700 hover:text-blue-800 font-medium py-1"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'Copied to Clipboard' : 'Copy Content'}</span>
                </button>
              </div>
              <pre className="whitespace-pre-wrap font-mono text-xs text-slate-800 leading-relaxed bg-white p-4 rounded-xl border border-slate-200 selection:bg-blue-500/20 shadow-xs">
                {item.content || '(Empty Note)'}
              </pre>
            </div>
          )}

          {!resolvingFile && item.category === 'image' && resolvedUrl && (
            <div className="flex flex-col items-center justify-center space-y-4">
              <div className="max-h-[55vh] w-full flex items-center justify-center rounded-xl overflow-hidden bg-slate-900 border border-slate-300 p-2">
                <img
                  src={resolvedUrl}
                  alt={item.title}
                  referrerPolicy="no-referrer"
                  className="max-h-[50vh] max-w-full object-contain rounded-lg"
                />
              </div>
            </div>
          )}

          {!resolvingFile && item.category === 'video' && resolvedUrl && (
            <div className="flex flex-col items-center justify-center space-y-3">
              <div className="w-full flex items-center justify-center rounded-xl overflow-hidden bg-[#0F172A] border border-slate-300 p-2">
                <video
                  src={resolvedUrl}
                  controls
                  playsInline
                  preload="metadata"
                  className="max-h-[55vh] max-w-full rounded-lg bg-black"
                >
                  Your browser does not support video playback. Use the Download button to save this video.
                </video>
              </div>
            </div>
          )}

          {!resolvingFile && item.mimeType?.includes('pdf') && resolvedUrl && (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs text-slate-600">
                <span className="font-medium">PDF Document Embed</span>
                <button
                  type="button"
                  onClick={handleDownload}
                  className="flex items-center gap-1 text-blue-700 hover:text-blue-800 font-medium"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download PDF</span>
                </button>
              </div>
              <iframe
                src={
                  resolvedUrl.startsWith('data:') || resolvedUrl.startsWith('blob:')
                    ? resolvedUrl
                    : `${resolvedUrl}#toolbar=0`
                }
                className="w-full h-80 sm:h-96 rounded-xl border border-slate-300 bg-white"
                title={item.title}
              />
            </div>
          )}

          {item.type === 'link' && item.url && (
            <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 sm:p-6 text-center shadow-xs">
              <div className="w-12 h-12 mx-auto rounded-full bg-violet-50 border border-violet-200 flex items-center justify-center text-violet-600">
                <ExternalLink className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-slate-900">{item.title}</h3>
                <p className="text-xs font-mono text-blue-700 mt-1 break-all">{item.url}</p>
                {item.content && (
                  <p className="text-xs text-slate-600 mt-3 max-w-md mx-auto leading-relaxed">
                    {item.content}
                  </p>
                )}
              </div>
              <div className="pt-2 flex flex-wrap justify-center gap-3">
                {isSafeHttpUrl(item.url) && (
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2 rounded-lg bg-[#0F172A] px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition-colors min-h-[40px]"
                  >
                    <span>Open Target Website</span>
                    <ExternalLink className="w-3.5 h-3.5 text-amber-400" />
                  </a>
                )}
                <button
                  onClick={handleCopyText}
                  className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 min-h-[40px]"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'Copied' : 'Copy Link'}</span>
                </button>
              </div>
            </div>
          )}

          {!resolvingFile && item.type === 'file' && !(item.mimeType?.includes('pdf') && resolvedUrl) && item.category !== 'image' && !(item.category === 'video' && resolvedUrl) && (
            <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 sm:p-6 text-center shadow-xs">
              <div className="w-12 h-12 mx-auto rounded-full bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600">
                <FileText className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-slate-900">{item.title}</h3>
                <p className="text-xs text-slate-600 mt-1 font-mono break-all">
                  {item.originalFileName || item.title}
                </p>
                <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                  {item.mimeType || 'document'} · {formatBytes(item.sizeBytes)}
                </p>
              </div>
              {resolvedUrl ? (
                <div className="pt-2 flex justify-center">
                  <button
                    type="button"
                    onClick={handleDownload}
                    className="flex items-center gap-2 rounded-lg bg-[#0F172A] px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition-colors min-h-[40px]"
                  >
                    <Download className="w-4 h-4 text-amber-400" />
                    <span>Download File</span>
                  </button>
                </div>
              ) : (
                <p className="text-[11px] text-slate-500 max-w-xs mx-auto">
                  No downloadable binary payload attached to this item.
                </p>
              )}
            </div>
          )}

          {/* Detailed Item Metadata Sheet */}
          <div className="mt-6 pt-5 border-t border-slate-200 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs font-mono">
            <div>
              <span className="text-[11px] text-slate-500 block mb-1">Created</span>
              <span className="text-slate-900 font-medium tabular-nums">{formatDate(item.createdAt)}</span>
            </div>
            <div>
              <span className="text-[11px] text-slate-500 block mb-1">Last Modified</span>
              <span className="text-slate-900 font-medium tabular-nums">{formatDate(item.updatedAt)}</span>
            </div>
            <div>
              <span className="text-[11px] text-slate-500 block mb-1">File Size</span>
              <span className="text-slate-900 font-medium tabular-nums">{formatBytes(item.sizeBytes)}</span>
            </div>
            <div>
              <span className="text-[11px] text-slate-500 block mb-1">Storage Mode</span>
              <span className="text-slate-900 font-medium truncate block">
                {item.storageBackend === 'firestore'
                  ? 'Firestore Vault'
                  : item.storageBackend === 'storage'
                  ? 'Cloud Storage'
                  : item.mimeType || item.category}
              </span>
            </div>
          </div>

          {item.tags && item.tags.length > 0 && (
            <div className="mt-4 pt-3 border-t border-slate-200 flex items-center gap-2 text-xs">
              <Tag className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <div className="flex flex-wrap gap-2">
                {item.tags.map((t) => (
                  <span key={t} className="text-xs font-medium text-blue-700">
                    #{t}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-200 px-4 sm:px-6 py-3 bg-[#F1F5F9] text-xs">
          <button
            onClick={() => {
              onClose();
              onTrash(item);
            }}
            className="flex items-center gap-1.5 text-rose-600 hover:text-rose-700 font-medium transition-colors py-1"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Move to Recently Deleted</span>
          </button>

          <button
            onClick={onClose}
            className="rounded-lg bg-[#0F172A] px-4 py-2 font-semibold text-white hover:bg-slate-800 transition-colors min-h-[38px]"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
