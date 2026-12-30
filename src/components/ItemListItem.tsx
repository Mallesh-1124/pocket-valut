import React from 'react';
import {
  FileText,
  FileSpreadsheet,
  Image as ImageIcon,
  Video,
  Link as LinkIcon,
  Star,
  Pin,
  Share2,
  Trash2,
  Edit3
} from 'lucide-react';
import { VaultItem } from '../types';

interface ItemListItemProps {
  item: VaultItem;
  onPreview: (item: VaultItem) => void;
  onToggleFavorite: (item: VaultItem) => void;
  onTogglePin: (item: VaultItem) => void;
  onEdit: (item: VaultItem) => void;
  onShare: (item: VaultItem) => void;
  onTrash: (item: VaultItem) => void;
}

export const ItemListItem: React.FC<ItemListItemProps> = ({
  item,
  onPreview,
  onToggleFavorite,
  onTogglePin,
  onEdit,
  onShare,
  onTrash
}) => {
  const formatBytes = (bytes?: number): string => {
    if (!bytes) return '—';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const formatDate = (isoString: string): string => {
    try {
      const date = new Date(isoString);
      return new Intl.DateTimeFormat('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric'
      }).format(date);
    } catch {
      return '';
    }
  };

  const renderIcon = () => {
    switch (item.category) {
      case 'image':
        return <ImageIcon className="w-4 h-4 text-emerald-600 shrink-0" />;
      case 'video':
        return <Video className="w-4 h-4 text-indigo-600 shrink-0" />;
      case 'document':
        return <FileSpreadsheet className="w-4 h-4 text-blue-600 shrink-0" />;
      case 'link':
        return <LinkIcon className="w-4 h-4 text-violet-600 shrink-0" />;
      case 'note':
      default:
        return <FileText className="w-4 h-4 text-amber-600 shrink-0" />;
    }
  };

  return (
    <div
      onClick={() => onPreview(item)}
      className="group flex items-center justify-between gap-3 sm:gap-4 px-3 sm:px-4 py-3 rounded-xl border border-slate-200 bg-white hover:border-blue-400 shadow-xs transition-colors cursor-pointer"
    >
      <div className="flex items-center gap-3 min-w-0 flex-1">
        <div className="p-1.5 rounded-lg bg-slate-50 border border-slate-200 shrink-0">
          {renderIcon()}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h4 className="text-xs font-semibold text-slate-900 truncate group-hover:text-blue-700 transition-colors">
              {item.title}
            </h4>
            {item.isPinned && (
              <Pin className="w-3 h-3 text-blue-600 fill-blue-600/20 shrink-0" />
            )}
          </div>
          {item.type === 'link' && item.url && (
            <p className="text-[11px] text-slate-500 truncate">{item.url}</p>
          )}
          {item.type === 'note' && item.content && (
            <p className="text-[11px] text-slate-500 truncate">{item.content}</p>
          )}
        </div>
      </div>

      <div className="hidden md:flex items-center gap-2 text-xs text-slate-500 truncate max-w-[150px]">
        {item.tags?.map((t) => (
          <span key={t} className="text-[11px] text-slate-600 truncate">
            #{t}
          </span>
        ))}
      </div>

      <div className="hidden sm:block text-right font-mono text-[11px] text-slate-600 tabular-nums w-16 shrink-0">
        {formatBytes(item.sizeBytes)}
      </div>

      <div className="hidden lg:block text-right font-mono text-[11px] text-slate-500 tabular-nums w-24 shrink-0">
        {formatDate(item.updatedAt || item.createdAt)}
      </div>

      <div
        className="flex items-center gap-0.5 sm:gap-1 opacity-90 sm:opacity-75 sm:group-hover:opacity-100 transition-opacity shrink-0"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={() => onToggleFavorite(item)}
          className={`p-1.5 rounded hover:bg-slate-100 transition-colors ${
            item.isFavorite ? 'text-amber-500' : 'text-slate-400 hover:text-slate-700'
          }`}
          title="Favorite"
          aria-label="Toggle favorite"
        >
          <Star className={`w-3.5 h-3.5 ${item.isFavorite ? 'fill-amber-400' : ''}`} />
        </button>

        <button
          onClick={() => onTogglePin(item)}
          className={`hidden sm:inline-flex p-1.5 rounded hover:bg-slate-100 transition-colors ${
            item.isPinned ? 'text-blue-600' : 'text-slate-400 hover:text-slate-700'
          }`}
          title="Pin"
          aria-label="Toggle pin"
        >
          <Pin className={`w-3.5 h-3.5 ${item.isPinned ? 'fill-blue-600' : ''}`} />
        </button>

        <button
          onClick={() => onEdit(item)}
          className="p-1.5 rounded text-slate-400 hover:text-slate-900 hover:bg-slate-100 transition-colors"
          title="Edit"
          aria-label="Edit item"
        >
          <Edit3 className="w-3.5 h-3.5" />
        </button>

        <button
          onClick={() => onShare(item)}
          className="p-1.5 rounded text-slate-400 hover:text-blue-600 hover:bg-slate-100 transition-colors"
          title="Share"
          aria-label="Share item"
        >
          <Share2 className="w-3.5 h-3.5" />
        </button>

        <button
          onClick={() => onTrash(item)}
          className="p-1.5 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
          title="Delete"
          aria-label="Delete item"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
