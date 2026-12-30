import React, { useState, useRef, useEffect } from 'react';
import {
  FileText,
  FileSpreadsheet,
  Image as ImageIcon,
  Video,
  Play,
  Link as LinkIcon,
  Star,
  Pin,
  MoreVertical,
  Trash2,
  Share2,
  ExternalLink,
  Edit3
} from 'lucide-react';
import { VaultItem } from '../types';
import { vaultService } from '../services/vaultService';

interface ItemCardProps {
  item: VaultItem;
  onPreview: (item: VaultItem) => void;
  onToggleFavorite: (item: VaultItem) => void;
  onTogglePin: (item: VaultItem) => void;
  onEdit: (item: VaultItem) => void;
  onShare: (item: VaultItem) => void;
  onTrash: (item: VaultItem) => void;
}

export const ItemCard: React.FC<ItemCardProps> = ({
  item,
  onPreview,
  onToggleFavorite,
  onTogglePin,
  onEdit,
  onShare,
  onTrash
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [resolvedThumbUrl, setResolvedThumbUrl] = useState<string | null>(item.downloadUrl || null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    if (item.downloadUrl) {
      setResolvedThumbUrl(item.downloadUrl);
      return;
    }
    if (item.category === 'image' && item.storageBackend === 'firestore' && item.blobId) {
      vaultService.resolveFileUrl(item).then((url) => {
        if (active && url) setResolvedThumbUrl(url);
      });
    } else {
      setResolvedThumbUrl(null);
    }
    return () => {
      active = false;
    };
  }, [item]);

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [menuOpen]);

  const formatBytes = (bytes?: number): string => {
    if (!bytes) return '';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const formatDate = (isoString: string): string => {
    try {
      const date = new Date(isoString);
      return new Intl.DateTimeFormat('en-US', {
        month: 'short',
        day: 'numeric'
      }).format(date);
    } catch {
      return '';
    }
  };

  const renderIcon = () => {
    switch (item.category) {
      case 'image':
        return <ImageIcon className="w-4 h-4 text-emerald-600" />;
      case 'video':
        return <Video className="w-4 h-4 text-indigo-600" />;
      case 'document':
        return <FileSpreadsheet className="w-4 h-4 text-blue-600" />;
      case 'link':
        return <LinkIcon className="w-4 h-4 text-violet-600" />;
      case 'note':
      default:
        return <FileText className="w-4 h-4 text-amber-600" />;
    }
  };

  return (
    <div
      onClick={() => onPreview(item)}
      className="group relative flex flex-col justify-between rounded-xl border border-slate-200 bg-white hover:border-blue-400 p-4 transition-all duration-150 cursor-pointer shadow-xs hover:shadow-md"
    >
      <div>
        <div className="flex items-center justify-between gap-2 pb-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="p-1.5 rounded-lg bg-slate-50 border border-slate-200 shrink-0">
              {renderIcon()}
            </div>
            {item.isPinned && (
              <span className="text-[11px] font-medium text-blue-700 flex items-center gap-1 shrink-0">
                <Pin className="w-3 h-3 fill-blue-600/20" />
                Pinned
              </span>
            )}
          </div>

          <div
            className="flex items-center gap-0.5 sm:gap-1 opacity-90 sm:opacity-80 sm:group-hover:opacity-100 transition-opacity shrink-0"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => onToggleFavorite(item)}
              className={`p-1.5 rounded-md hover:bg-slate-100 transition-colors ${
                item.isFavorite ? 'text-amber-500' : 'text-slate-400 hover:text-slate-700'
              }`}
              title={item.isFavorite ? 'Favorited' : 'Add to Favorites'}
              aria-label={item.isFavorite ? 'Remove favorite' : 'Add to favorites'}
            >
              <Star className={`w-3.5 h-3.5 ${item.isFavorite ? 'fill-amber-400' : ''}`} />
            </button>

            <button
              onClick={() => onTogglePin(item)}
              className={`p-1.5 rounded-md hover:bg-slate-100 transition-colors ${
                item.isPinned ? 'text-blue-600' : 'text-slate-400 hover:text-slate-700'
              }`}
              title={item.isPinned ? 'Unpin' : 'Pin to Top'}
              aria-label={item.isPinned ? 'Unpin item' : 'Pin item'}
            >
              <Pin className={`w-3.5 h-3.5 ${item.isPinned ? 'fill-blue-600' : ''}`} />
            </button>

            <div className="relative" ref={menuRef}>
              <button
                onClick={() => setMenuOpen(!menuOpen)}
                className="p-1.5 rounded-md text-slate-400 hover:text-slate-800 hover:bg-slate-100 transition-colors"
                aria-label="Item options"
                aria-expanded={menuOpen}
              >
                <MoreVertical className="w-3.5 h-3.5" />
              </button>

              {menuOpen && (
                <div
                  className="absolute right-0 mt-1 w-44 rounded-xl border border-slate-200 bg-white p-1 shadow-xl z-20 animate-in fade-in zoom-in-95 duration-100"
                  onClick={() => setMenuOpen(false)}
                >
                  <button
                    onClick={() => onEdit(item)}
                    className="w-full flex items-center gap-2 px-3 py-2 text-xs text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-lg text-left"
                  >
                    <Edit3 className="w-3.5 h-3.5 text-slate-500" />
                    <span>{item.type === 'note' ? 'Edit Note' : 'Edit Details'}</span>
                  </button>
                  <button
                    onClick={() => onShare(item)}
                    className="w-full flex items-center gap-2 px-3 py-2 text-xs text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-lg text-left"
                  >
                    <Share2 className="w-3.5 h-3.5 text-blue-600" />
                    <span>Share Link</span>
                  </button>
                  <button
                    onClick={() => onTrash(item)}
                    className="w-full flex items-center gap-2 px-3 py-2 text-xs text-rose-600 hover:bg-rose-50 rounded-lg text-left"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        <h3 className="text-sm font-semibold text-slate-900 leading-snug line-clamp-2 mt-1 group-hover:text-blue-700 transition-colors">
          {item.title}
        </h3>

        {item.type === 'note' && item.content && (
          <p className="mt-2 text-slate-600 line-clamp-3 leading-relaxed font-mono text-[11px] bg-[#F8FAFC] p-2.5 rounded-lg border border-slate-200/80">
            {item.content}
          </p>
        )}

        {item.type === 'link' && item.url && (
          <div className="mt-2 flex items-center gap-1.5 text-xs text-blue-700 truncate">
            <ExternalLink className="w-3 h-3 shrink-0" />
            <span className="truncate underline underline-offset-2">{item.url}</span>
          </div>
        )}

        {item.category === 'image' && resolvedThumbUrl && (
          <div className="mt-2.5 h-28 w-full rounded-lg overflow-hidden bg-slate-100 border border-slate-200 flex items-center justify-center">
            <img
              src={resolvedThumbUrl}
              alt={item.title}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover group-hover:scale-102 transition-transform duration-200"
              onError={(e) => {
                (e.target as HTMLElement).style.display = 'none';
              }}
            />
          </div>
        )}

        {item.category === 'video' && (
          <div className="mt-2.5 h-28 w-full rounded-lg overflow-hidden bg-[#0F172A] border border-slate-700/80 flex flex-col items-center justify-center gap-2 relative">
            <div className="w-10 h-10 rounded-full bg-amber-500/20 border border-amber-400/50 flex items-center justify-center text-amber-400 group-hover:scale-105 group-hover:bg-amber-500/30 transition-all">
              <Play className="w-4 h-4 fill-amber-400 ml-0.5" />
            </div>
            <span className="text-[10px] font-mono uppercase tracking-wider text-slate-300 font-semibold">
              {((item.originalFileName?.split('.').pop() || item.mimeType?.split('/')[1] || 'video')
                .replace(/[^a-zA-Z0-9]/g, '')
                .toUpperCase()
                .slice(0, 6) || 'VIDEO')}{' '}
              VIDEO
            </span>
          </div>
        )}
      </div>

      <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500 font-mono">
        <div className="flex items-center gap-1.5 truncate">
          <span>{formatDate(item.createdAt)}</span>
          {item.sizeBytes && item.sizeBytes > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{formatBytes(item.sizeBytes)}</span>
            </>
          )}
        </div>

        {item.tags && item.tags.length > 0 && (
          <div className="flex items-center gap-1 truncate max-w-[50%]">
            <span className="text-slate-600 truncate">#{item.tags[0]}</span>
            {item.tags.length > 1 && (
              <span className="text-slate-400">+{item.tags.length - 1}</span>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
