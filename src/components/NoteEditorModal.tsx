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
  const { currentUser } = useAuth();
  const userId = currentUser?.uid || 'guest-user';

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [isFavorite, setIsFavorite] = useState(false);
  const [isPinned, setIsPinned] = useState(false);

  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [confirmDiscardOpen, setConfirmDiscardOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latestItemRef = useRef<VaultItem | null>(item);
  const saveSeqRef = useRef(0);

  useEffect(() => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    setConfirmDiscardOpen(false);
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
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, [item, isOpen]);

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

  const performSave = async (
    newTitle: string,
    newContent: string,
    newTags: string,
    fav: boolean,
    pin: boolean
  ) => {
    const seq = ++saveSeqRef.current;
    const parsedTags = newTags
      .split(',')
      .map((t) => t.trim().toLowerCase())
      .filter((t) => t.length > 0 && t.length <= 30)
      .slice(0, 15);

    const existing = latestItemRef.current;
    const currentId = existing?.id || `item_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const updatedItem: VaultItem = {
      id: currentId,
      ownerUid: existing?.ownerUid || userId,
      type: 'note',
      category: 'note',
      title: newTitle.trim().substring(0, 200) || 'Untitled Note',
      content: newContent,
      tags: parsedTags,
      isFavorite: fav,
      isPinned: pin,
      trashedAt: null,
      createdAt: existing?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      schemaVersion: 1
    };

    const saved = await vaultService.saveItem(updatedItem, Boolean(existing));
    if (seq === saveSeqRef.current) {
      latestItemRef.current = saved;
      setSaveStatus('saved');
      setHasUnsavedChanges(false);
      onSaveSuccess(saved);
    }
  };

  const triggerAutoSave = (
    newTitle: string,
    newContent: string,
    newTags: string,
    fav: boolean,
    pin: boolean
  ) => {
    setHasUnsavedChanges(true);
    setSaveStatus('saving');

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    debounceTimerRef.current = setTimeout(async () => {
      try {
        await performSave(newTitle, newContent, newTags, fav, pin);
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
      debounceTimerRef.current = null;
    }
    setSaveStatus('saving');
    try {
      await performSave(title, content, tagsInput, isFavorite, isPinned);
    } catch {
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
      setConfirmDiscardOpen(true);
      return;
    }
    onClose();
  };

  if (!isOpen) return null;

  const wordCount = content.trim() ? content.trim().split(/\s+/).length : 0;
  const charCount = content.length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-2 sm:p-4 overflow-y-auto">
      <div className="my-auto w-full max-w-4xl h-[92dvh] sm:h-[85vh] rounded-2xl border border-slate-800 bg-[#111827] shadow-2xl overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-150">
        {/* Top bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 px-4 sm:px-6 py-3 bg-[#0B0F19]/80">
          <div className="flex items-center gap-2 sm:gap-3">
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
                  <span className="hidden xs:inline sm:inline">Saved to Vault</span>
                  <span className="sm:hidden">Saved</span>
                </span>
              )}
              {saveStatus === 'error' && (
                <span className="flex items-center gap-1.5 text-rose-400">
                  <AlertCircle className="w-3.5 h-3.5" />
                  <span>Save failed</span>
                </span>
              )}
              {saveStatus === 'idle' && (
                <span className="text-slate-500">Drafting</span>
              )}
            </div>

            <button
              onClick={handleToggleFavorite}
              className={`p-2 rounded-lg border border-slate-800 transition-colors ${
                isFavorite ? 'text-amber-400 bg-amber-950/20' : 'text-slate-500 hover:text-white'
              }`}
              title="Favorite"
              aria-label="Toggle favorite"
            >
              <Star className={`w-3.5 h-3.5 ${isFavorite ? 'fill-amber-400' : ''}`} />
            </button>

            <button
              onClick={handleTogglePin}
              className={`p-2 rounded-lg border border-slate-800 transition-colors ${
                isPinned ? 'text-indigo-400 bg-indigo-950/20' : 'text-slate-500 hover:text-white'
              }`}
              title="Pin"
              aria-label="Toggle pin"
            >
              <Pin className={`w-3.5 h-3.5 ${isPinned ? 'fill-indigo-400' : ''}`} />
            </button>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              onClick={handleCopyClipboard}
              className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-2 text-xs text-slate-300 hover:text-white hover:bg-slate-800 transition-colors"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{copied ? 'Copied' : 'Copy'}</span>
            </button>

            <button
              onClick={handleManualSave}
              className="flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-500 transition-colors"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Save</span>
            </button>

            <button
              onClick={handleClose}
              className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white transition-colors"
              aria-label="Close note editor"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Inline Unsaved Warning Banner (Replaces window.confirm) */}
        {confirmDiscardOpen && (
          <div className="flex flex-wrap items-center justify-between gap-2 bg-amber-950/40 border-b border-amber-500/30 px-4 sm:px-6 py-2.5 text-xs text-amber-200">
            <span>You have unsaved edits in progress.</span>
            <div className="flex items-center gap-2">
              <button
                onClick={async () => {
                  await handleManualSave();
                  setConfirmDiscardOpen(false);
                  onClose();
                }}
                className="rounded-md bg-indigo-600 px-3 py-1.5 font-semibold text-white hover:bg-indigo-500"
              >
                Save & Close
              </button>
              <button
                onClick={() => {
                  if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
                  setConfirmDiscardOpen(false);
                  onClose();
                }}
                className="rounded-md border border-rose-500/30 bg-rose-950/30 px-3 py-1.5 text-rose-300 hover:bg-rose-950/50"
              >
                Discard
              </button>
            </div>
          </div>
        )}

        {/* Note Title Input */}
        <div className="px-4 sm:px-6 pt-4 pb-2 bg-[#111827]">
          <input
            type="text"
            value={title}
            onChange={(e) => handleTitleChange(e.target.value)}
            placeholder="Note Title..."
            maxLength={200}
            className="w-full text-base sm:text-lg font-bold text-white placeholder-slate-600 bg-transparent border-none focus:outline-none"
          />
        </div>

        {/* Tags Row */}
        <div className="px-4 sm:px-6 py-2 border-b border-slate-800/80 bg-[#111827] flex items-center gap-2">
          <Tag className="w-3.5 h-3.5 text-slate-500 shrink-0" />
          <input
            type="text"
            value={tagsInput}
            onChange={(e) => handleTagsChange(e.target.value)}
            placeholder="Add tags separated by commas..."
            className="w-full text-xs text-slate-300 placeholder-slate-600 bg-transparent border-none focus:outline-none font-mono"
          />
        </div>

        {/* Main Note Body */}
        <div className="flex-1 p-4 sm:p-6 bg-[#0E1422] overflow-y-auto">
          <textarea
            value={content}
            onChange={(e) => handleContentChange(e.target.value)}
            placeholder="Write markdown or plain-text notes here..."
            className="w-full h-full bg-transparent text-slate-200 placeholder-slate-600 text-sm leading-relaxed font-mono resize-none border-none focus:outline-none"
          />
        </div>

        {/* Footer Metrics */}
        <div className="flex items-center justify-between border-t border-slate-800 px-4 sm:px-6 py-2.5 bg-[#0B0F19]/80 text-[11px] font-mono text-slate-500">
          <div className="flex items-center gap-3">
            <span>{wordCount} word{wordCount === 1 ? '' : 's'}</span>
            <span aria-hidden="true">·</span>
            <span>{charCount} char{charCount === 1 ? '' : 's'}</span>
          </div>

          {latestItemRef.current && (
            <button
              onClick={() => {
                if (latestItemRef.current) {
                  if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
                  onTrash(latestItemRef.current);
                  onClose();
                }
              }}
              className="text-rose-400 hover:text-rose-300 flex items-center gap-1 py-1"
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
