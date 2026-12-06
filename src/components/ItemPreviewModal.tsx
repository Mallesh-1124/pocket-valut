import React, { useState } from 'react';
import {
  X,
  Download,
  Share2,
  Copy,
  Check,
  ExternalLink,
  Calendar,
  HardDrive,
  Tag,
  Star,
  Pin,
  Trash2,
  Edit3,
  FileText
} from 'lucide-react';
import { VaultItem } from '../types';

interface ItemPreviewModalProps {
  item: VaultItem | null;
  onClose: () => void;
  onEditNote: (item: VaultItem) => void;
  onShare: (item: VaultItem) => void;
  onTrash: (item: VaultItem) => void;
  onToggleFavorite: (item: VaultItem) => void;
  onTogglePin: (item: VaultItem) => void;
}

export const ItemPreviewModal: React.FC<ItemPreviewModalProps> = ({
  item,
  onClose,
  onEditNote,
  onShare,
  onTrash,
  onToggleFavorite,
  onTogglePin
}) => {
  const [copied, setCopied] = useState(false);

  if (!item) return null;

  const handleCopyText = async () => {
    const textToCopy = item.content || item.url || item.downloadUrl || item.title;
    try {
      await navigator.clipboard.writeText(textToCopy);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="w-full max-w-3xl rounded-2xl border border-slate-800 bg-[#111827] shadow-2xl overflow-hidden flex flex-col max-h-[90vh] animate-in fade-in zoom-in-95 duration-150">
        
        {/* Top Action Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4 bg-[#0B0F19]/60">
          <div className="flex items-center gap-3 truncate pr-4">
            <span className="text-xs uppercase font-mono tracking-wider text-indigo-400">
              {item.category}
            </span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <h2 className="text-sm font-semibold text-white truncate">{item.title}</h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => onToggleFavorite(item)}
              className={`p-1.5 rounded-lg border border-slate-800 transition-colors ${
                item.isFavorite ? 'text-amber-400 bg-amber-950/20' : 'text-slate-400 hover:text-white'
              }`}
              title="Toggle Favorite"
            >
              <Star className={`w-4 h-4 ${item.isFavorite ? 'fill-amber-400' : ''}`} />
            </button>

            <button
              onClick={() => onTogglePin(item)}
              className={`p-1.5 rounded-lg border border-slate-800 transition-colors ${
                item.isPinned ? 'text-indigo-400 bg-indigo-950/20' : 'text-slate-400 hover:text-white'
              }`}
              title="Toggle Pin"
            >
              <Pin className={`w-4 h-4 ${item.isPinned ? 'fill-indigo-400' : ''}`} />
            </button>

            <button
              onClick={() => onShare(item)}
              className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-300 hover:text-white hover:bg-slate-800 transition-colors"
            >
              <Share2 className="w-3.5 h-3.5 text-indigo-400" />
              <span>Share</span>
            </button>

            {item.type === 'note' && (
              <button
                onClick={() => {
                  onClose();
                  onEditNote(item);
                }}
                className="flex items-center gap-1.5 rounded-lg bg-indigo-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-500 transition-colors"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Edit Note</span>
              </button>
            )}

            {item.downloadUrl && (
              <a
                href={item.downloadUrl}
                download={item.originalFileName || item.title}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-1.5 rounded-lg bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-slate-700 transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download</span>
              </a>
            )}

            <button
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white transition-colors ml-2"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content Body Viewer */}
        <div className="flex-1 overflow-y-auto p-6 bg-[#0E1422]">
          
          {/* Note / Text Snippet View */}
          {item.type === 'note' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs text-slate-400 border-b border-slate-800 pb-2">
                <span>Text / Markdown Preview</span>
                <button
                  onClick={handleCopyText}
                  className="flex items-center gap-1 text-indigo-400 hover:text-indigo-300 font-medium"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'Copied to Clipboard' : 'Copy Content'}</span>
                </button>
              </div>
              <pre className="whitespace-pre-wrap font-mono text-xs text-slate-200 leading-relaxed bg-[#0B0F19] p-4 rounded-xl border border-slate-800 selection:bg-indigo-500/30">
                {item.content || '(Empty Note)'}
              </pre>
            </div>
          )}

          {/* Image View */}
          {item.category === 'image' && item.downloadUrl && (
            <div className="flex flex-col items-center justify-center space-y-4">
              <div className="max-h-[60vh] w-full flex items-center justify-center rounded-xl overflow-hidden bg-black/60 border border-slate-800 p-2">
                <img
                  src={item.downloadUrl}
                  alt={item.title}
                  referrerPolicy="no-referrer"
                  className="max-h-[55vh] max-w-full object-contain rounded-lg"
                />
              </div>
            </div>
          )}

          {/* PDF Viewer */}
          {item.mimeType?.includes('pdf') && item.downloadUrl && (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>PDF Document Embed</span>
                <a
                  href={item.downloadUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-1 text-indigo-400 hover:text-indigo-300"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Open in New Tab</span>
                </a>
              </div>
              <iframe
                src={`${item.downloadUrl}#toolbar=0`}
                className="w-full h-96 rounded-xl border border-slate-800 bg-white/5"
                title={item.title}
              />
            </div>
          )}

          {/* URL Link View */}
          {item.type === 'link' && item.url && (
            <div className="space-y-4 rounded-xl border border-slate-800 bg-[#0B0F19] p-6 text-center">
              <div className="w-12 h-12 mx-auto rounded-full bg-purple-900/30 border border-purple-500/30 flex items-center justify-center text-purple-400">
                <ExternalLink className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-white">{item.title}</h3>
                <p className="text-xs font-mono text-indigo-400 mt-1 break-all">{item.url}</p>
                {item.content && (
                  <p className="text-xs text-slate-300 mt-3 max-w-md mx-auto leading-relaxed">
                    {item.content}
                  </p>
                )}
              </div>
              <div className="pt-2 flex justify-center gap-3">
                <a
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 transition-colors"
                >
                  <span>Open Target Website</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
                <button
                  onClick={handleCopyText}
                  className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-xs text-slate-300 hover:text-white"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'Copied' : 'Copy Link'}</span>
                </button>
              </div>
            </div>
          )}

          {/* Generic Binary Document View */}
          {item.type === 'file' && !item.mimeType?.includes('pdf') && item.category !== 'image' && (
            <div className="space-y-4 rounded-xl border border-slate-800 bg-[#0B0F19] p-6 text-center">
              <div className="w-12 h-12 mx-auto rounded-full bg-blue-900/30 border border-blue-500/30 flex items-center justify-center text-blue-400">
                <FileText className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-white">{item.title}</h3>
                <p className="text-xs text-slate-400 mt-1 font-mono">
                  {item.originalFileName || item.title}
                </p>
                <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                  {item.mimeType} · {formatBytes(item.sizeBytes)}
                </p>
              </div>
              {item.downloadUrl && (
                <div className="pt-2 flex justify-center">
                  <a
                    href={item.downloadUrl}
                    download={item.originalFileName || item.title}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 transition-colors"
                  >
                    <Download className="w-4 h-4" />
                    <span>Download File</span>
                  </a>
                </div>
              )}
            </div>
          )}

          {/* Detailed Item Metadata Sheet */}
          <div className="mt-6 pt-5 border-t border-slate-800/80 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs font-mono">
            <div>
              <span className="text-[11px] text-slate-500 block mb-1">Created</span>
              <span className="text-slate-300 tabular-nums">{formatDate(item.createdAt)}</span>
            </div>
            <div>
              <span className="text-[11px] text-slate-500 block mb-1">Last Modified</span>
              <span className="text-slate-300 tabular-nums">{formatDate(item.updatedAt)}</span>
            </div>
            <div>
              <span className="text-[11px] text-slate-500 block mb-1">File Size</span>
              <span className="text-slate-300 tabular-nums">{formatBytes(item.sizeBytes)}</span>
            </div>
            <div>
              <span className="text-[11px] text-slate-500 block mb-1">Category / MIME</span>
              <span className="text-slate-300 truncate block">{item.mimeType || item.category}</span>
            </div>
          </div>

          {/* Tags */}
          {item.tags && item.tags.length > 0 && (
            <div className="mt-4 pt-3 border-t border-slate-800/50 flex items-center gap-2 text-xs">
              <Tag className="w-3.5 h-3.5 text-slate-500" />
              <div className="flex flex-wrap gap-1.5">
                {item.tags.map((t) => (
                  <span key={t} className="text-xs text-indigo-300">
                    #{t}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-800 px-6 py-3 bg-[#0B0F19]/60 text-xs">
          <button
            onClick={() => {
              onClose();
              onTrash(item);
            }}
            className="flex items-center gap-1.5 text-rose-400 hover:text-rose-300 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Move to Recently Deleted</span>
          </button>
          
          <button
            onClick={onClose}
            className="rounded-lg bg-slate-800 px-4 py-1.5 text-slate-200 hover:bg-slate-700 transition-colors"
          >
            Close
          </button>
        </div>

      </div>
    </div>
  );
};
