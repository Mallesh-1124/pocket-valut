import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Save,
  CheckCircle2,
  Loader2,
  AlertCircle,
  Copy,
  Check,
  Star,
  Pin,
  Tag,
  Trash2
} from 'lucide-react';
import { VaultItem } from '../types';
import { vaultService } from '../services/vaultService';
import { useAuth } from '../contexts/AuthContext';

interface NoteEditorModalProps {
  item: VaultItem | null;
  isOpen: boolean;
  onClose: () => void;
  onSaveSuccess: (item: VaultItem) => void;
  onTrash: (item: VaultItem) => void;
}

export const NoteEditorModal: React.FC<NoteEditorModalProps> = ({
  item,
  isOpen,
  onClose,
  onSaveSuccess,
  onTrash
}) => {
  const { currentUser, isGuest } = useAuth();
  const userId = currentUser?.uid || (isGuest ? 'guest-user' : '');

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [isFavorite, setIsFavorite] = useState(false);
  const [isPinned, setIsPinned] = useState(false);

  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [copied, setCopied] = useState(false);

  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);
  const latestItemRef = useRef<VaultItem | null>(item);

  // Initialize fields on open
  useEffect(() => {
    if (item) {
      setTitle(item.title);
      setContent(item.content || '');
      setTagsInput(item.tags?.join(', ') || '');
      setIsFavorite(item.isFavorite);
      setIsPinned(item.isPinned);
      latestItemRef.current = item;
      setHasUnsavedChanges(false);
      setSaveStatus('saved');
    } else {
      setTitle('');
      setContent('');
      setTagsInput('');
      setIsFavorite(false);
      setIsPinned(false);
      latestItemRef.current = null;
      setHasUnsavedChanges(false);
      setSaveStatus('idle');
    }
  }, [item, isOpen]);

  // Prevent leaving window with unsaved changes
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (hasUnsavedChanges) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [hasUnsavedChanges]);

  // Debounced auto-save effect
  const triggerAutoSave = (newTitle: string, newContent: string, newTags: string, fav: boolean, pin: boolean) => {
    setHasUnsavedChanges(true);
    setSaveStatus('saving');

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    debounceTimerRef.current = setTimeout(async () => {
      try {
        const parsedTags = newTags
          .split(',')
          .map((t) => t.trim().toLowerCase())
          .filter((t) => t.length > 0)
          .slice(0, 10);

        const currentId = latestItemRef.current?.id || `item_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
        const updatedItem: VaultItem = {
          id: currentId,
          ownerUid: userId,
          type: 'note',
          category: 'note',
          title: newTitle.trim() || 'Untitled Note',
          content: newContent,
          tags: parsedTags,
          isFavorite: fav,
          isPinned: pin,
          trashedAt: null,
          createdAt: latestItemRef.current?.createdAt || new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          schemaVersion: 1
        };

        const saved = await vaultService.saveItem(updatedItem);
        latestItemRef.current = saved;
        setSaveStatus('saved');
        setHasUnsavedChanges(false);
        onSaveSuccess(saved);
      } catch (e) {
        console.error('Auto-save error:', e);
        setSaveStatus('error');
      }
    }, 600);
  };

  const handleTitleChange = (val: string) => {
    setTitle(val);
    triggerAutoSave(val, content, tagsInput, isFavorite, isPinned);
  };

  const handleContentChange = (val: string) => {
    setContent(val);
    triggerAutoSave(title, val, tagsInput, isFavorite, isPinned);
  };

  const handleTagsChange = (val: string) => {
    setTagsInput(val);
    triggerAutoSave(title, content, val, isFavorite, isPinned);
  };

  const handleToggleFavorite = () => {
    const next = !isFavorite;
    setIsFavorite(next);
    triggerAutoSave(title, content, tagsInput, next, isPinned);
  };

  const handleTogglePin = () => {
    const next = !isPinned;
    setIsPinned(next);
    triggerAutoSave(title, content, tagsInput, isFavorite, next);
  };

  const handleManualSave = async () => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    setSaveStatus('saving');
    try {
      const parsedTags = tagsInput
        .split(',')
        .map((t) => t.trim().toLowerCase())
        .filter((t) => t.length > 0)
        .slice(0, 10);

      const currentId = latestItemRef.current?.id || `item_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      const updatedItem: VaultItem = {
        id: currentId,
        ownerUid: userId,
        type: 'note',
        category: 'note',
        title: title.trim() || 'Untitled Note',
        content,
        tags: parsedTags,
        isFavorite,
        isPinned,
        trashedAt: null,
        createdAt: latestItemRef.current?.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        schemaVersion: 1
      };

      const saved = await vaultService.saveItem(updatedItem);
      latestItemRef.current = saved;
      setSaveStatus('saved');
      setHasUnsavedChanges(false);
      onSaveSuccess(saved);
    } catch (e) {
      setSaveStatus('error');
    }
  };

  const handleCopyClipboard = async () => {
    try {
      await navigator.clipboard.writeText(`${title}\n\n${content}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  const handleClose = () => {
    if (hasUnsavedChanges) {
      const confirmLeave = window.confirm('You have unsaved edits. Are you sure you want to close?');
      if (!confirmLeave) return;
    }
    onClose();
  };

  if (!isOpen) return null;

  const wordCount = content.trim() ? content.trim().split(/\s+/).length : 0;
  const charCount = content.length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="w-full max-w-4xl h-[85vh] rounded-2xl border border-slate-800 bg-[#111827] shadow-2xl overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-150">
        
        {/* Top bar with auto-save indicator, actions, and close */}
        <div className="flex items-center justify-between border-b border-slate-800 px-6 py-3 bg-[#0B0F19]/80">
          <div className="flex items-center gap-3">
            {/* Auto-save status feedback badge */}
            <div className="flex items-center gap-1.5 text-xs font-mono">
              {saveStatus === 'saving' && (
                <span className="flex items-center gap-1.5 text-indigo-400">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Saving...</span>
                </span>
              )}
              {saveStatus === 'saved' && (
                <span className="flex items-center gap-1.5 text-emerald-400">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Saved to Vault</span>
                </span>
              )}
              {saveStatus === 'error' && (
                <span className="flex items-center gap-1.5 text-rose-400">
                  <AlertCircle className="w-3.5 h-3.5" />
                  <span>Sync error (saved locally)</span>
                </span>
              )}
              {saveStatus === 'idle' && (
                <span className="text-slate-500">Drafting</span>
              )}
            </div>

            <button
              onClick={handleToggleFavorite}
              className={`p-1.5 rounded-lg border border-slate-800 transition-colors ${
                isFavorite ? 'text-amber-400 bg-amber-950/20' : 'text-slate-500 hover:text-white'
              }`}
              title="Favorite"
            >
              <Star className={`w-3.5 h-3.5 ${isFavorite ? 'fill-amber-400' : ''}`} />
            </button>

            <button
              onClick={handleTogglePin}
              className={`p-1.5 rounded-lg border border-slate-800 transition-colors ${
                isPinned ? 'text-indigo-400 bg-indigo-950/20' : 'text-slate-500 hover:text-white'
              }`}
              title="Pin"
            >
              <Pin className={`w-3.5 h-3.5 ${isPinned ? 'fill-indigo-400' : ''}`} />
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleCopyClipboard}
              className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-300 hover:text-white hover:bg-slate-800 transition-colors"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>

            <button
              onClick={handleManualSave}
              className="flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500 transition-colors"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Save</span>
            </button>

            <button
              onClick={handleClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white transition-colors ml-2"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Note Title Input */}
        <div className="px-6 pt-4 pb-2 bg-[#111827]">
          <input
            type="text"
            value={title}
            onChange={(e) => handleTitleChange(e.target.value)}
            placeholder="Note Title..."
            className="w-full text-lg font-bold text-white placeholder-slate-600 bg-transparent border-none focus:outline-none"
          />
        </div>

        {/* Tags Row */}
        <div className="px-6 py-2 border-b border-slate-800/80 bg-[#111827] flex items-center gap-2">
          <Tag className="w-3.5 h-3.5 text-slate-500 shrink-0" />
          <input
            type="text"
            value={tagsInput}
            onChange={(e) => handleTagsChange(e.target.value)}
            placeholder="Add tags separated by commas..."
            className="w-full text-xs text-slate-300 placeholder-slate-600 bg-transparent border-none focus:outline-none font-mono"
          />
        </div>

        {/* Main Note Markdown/Text Body */}
        <div className="flex-1 p-6 bg-[#0E1422] overflow-y-auto">
          <textarea
            value={content}
            onChange={(e) => handleContentChange(e.target.value)}
            placeholder="Write markdown or plain-text notes here..."
            className="w-full h-full bg-transparent text-slate-200 placeholder-slate-600 text-sm leading-relaxed font-mono resize-none border-none focus:outline-none"
          />
        </div>

        {/* Footer Metrics */}
        <div className="flex items-center justify-between border-t border-slate-800 px-6 py-2.5 bg-[#0B0F19]/80 text-[11px] font-mono text-slate-500">
          <div className="flex items-center gap-3">
            <span>{wordCount} word{wordCount === 1 ? '' : 's'}</span>
            <span aria-hidden="true">·</span>
            <span>{charCount} character{charCount === 1 ? '' : 's'}</span>
          </div>

          {latestItemRef.current && (
            <button
              onClick={() => {
                if (latestItemRef.current) {
                  onTrash(latestItemRef.current);
                  onClose();
                }
              }}
              className="text-rose-400 hover:text-rose-300 flex items-center gap-1"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Trash Note</span>
            </button>
          )}
        </div>

      </div>
    </div>
  );
};
