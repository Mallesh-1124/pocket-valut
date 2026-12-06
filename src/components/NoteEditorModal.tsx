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
import { VaultItem, StorageUsage } from '../types';
import { vaultService, calculateItemBytes, checkStorageQuota } from '../services/vaultService';
import { useAuth } from '../contexts/AuthContext';

interface NoteEditorModalProps {
  item: VaultItem | null;
  isOpen: boolean;
  onClose: () => void;
  onSaveSuccess: (item: VaultItem) => void;
  onTrash: (item: VaultItem) => void;
  storageUsage?: StorageUsage;
}

export const NoteEditorModal: React.FC<NoteEditorModalProps> = ({
  item,
  isOpen,
  onClose,
  onSaveSuccess,
  onTrash,
  storageUsage
}) => {
  const { currentUser } = useAuth();
  const userId = currentUser?.uid || 'guest-user';

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [isFavorite, setIsFavorite] = useState(false);
  const [isPinned, setIsPinned] = useState(false);

  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [quotaError, setQuotaError] = useState<string | null>(null);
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
    setQuotaError(null);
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

    if (storageUsage) {
      const prevBytes = existing ? calculateItemBytes(existing) : 0;
      const deltaBytes = Math.max(0, calculateItemBytes(updatedItem) - prevBytes);
      const quota = checkStorageQuota(storageUsage.usedBytes, deltaBytes, storageUsage.maxBytes);
      if (!quota.allowed) {
        setQuotaError(quota.error || 'Account storage limit reached');
        setSaveStatus('error');
        return;
      }
    }

    setQuotaError(null);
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-2 sm:p-4 overflow-y-auto">
      <div className="my-auto w-full max-w-4xl h-[92dvh] sm:h-[85vh] rounded-2xl border border-slate-300 bg-white text-slate-900 shadow-2xl overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-150">
        {/* Armored Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 px-4 sm:px-6 py-3 bg-[#0F172A]">
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="flex items-center gap-1.5 text-xs font-mono">
              {saveStatus === 'saving' && (
                <span className="flex items-center gap-1.5 text-amber-300">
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
                <span className="text-slate-400">Drafting</span>
              )}
            </div>

            <button
              onClick={handleToggleFavorite}
              className={`p-2 rounded-lg border border-slate-700 transition-colors ${
                isFavorite ? 'text-amber-400 bg-amber-500/15' : 'text-slate-300 hover:text-white'
              }`}
              title="Favorite"
              aria-label="Toggle favorite"
            >
              <Star className={`w-3.5 h-3.5 ${isFavorite ? 'fill-amber-400' : ''}`} />
            </button>

            <button
              onClick={handleTogglePin}
              className={`p-2 rounded-lg border border-slate-700 transition-colors ${
                isPinned ? 'text-blue-400 bg-blue-500/15' : 'text-slate-300 hover:text-white'
              }`}
              title="Pin"
              aria-label="Toggle pin"
            >
              <Pin className={`w-3.5 h-3.5 ${isPinned ? 'fill-blue-400' : ''}`} />
            </button>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              onClick={handleCopyClipboard}
              className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-2 text-xs text-slate-200 hover:text-white hover:bg-slate-800 transition-colors"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{copied ? 'Copied' : 'Copy'}</span>
            </button>

            <button
              onClick={handleManualSave}
              className="flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400 transition-colors"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Save</span>
            </button>

            <button
              onClick={handleClose}
              className="rounded-lg p-2 text-slate-300 hover:bg-slate-800 hover:text-white transition-colors"
              aria-label="Close note editor"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {quotaError && (
          <div className="bg-rose-50 border-b border-rose-200 px-4 sm:px-6 py-2 text-xs text-rose-800 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{quotaError}</span>
          </div>
        )}

        {/* Inline Unsaved Warning Banner */}
        {confirmDiscardOpen && (
          <div className="flex flex-wrap items-center justify-between gap-2 bg-amber-50 border-b border-amber-200 px-4 sm:px-6 py-2.5 text-xs text-amber-900">
            <span className="font-medium">You have unsaved edits in progress.</span>
            <div className="flex items-center gap-2">
              <button
                onClick={async () => {
                  await handleManualSave();
                  setConfirmDiscardOpen(false);
                  onClose();
                }}
                className="rounded-md bg-[#0F172A] px-3 py-1.5 font-semibold text-white hover:bg-slate-800"
              >
                Save & Close
              </button>
              <button
                onClick={() => {
                  if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
                  setConfirmDiscardOpen(false);
                  onClose();
                }}
                className="rounded-md border border-rose-300 bg-rose-50 px-3 py-1.5 text-rose-700 hover:bg-rose-100"
              >
                Discard
              </button>
            </div>
          </div>
        )}

        {/* Note Title Input */}
        <div className="px-4 sm:px-6 pt-4 pb-2 bg-white">
          <input
            type="text"
            value={title}
            onChange={(e) => handleTitleChange(e.target.value)}
            placeholder="Note Title..."
            maxLength={200}
            className="w-full text-base sm:text-lg font-bold text-slate-900 placeholder-slate-400 bg-transparent border-none focus:outline-none"
          />
        </div>

        {/* Tags Row */}
        <div className="px-4 sm:px-6 py-2 border-b border-slate-200 bg-white flex items-center gap-2">
          <Tag className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <input
            type="text"
            value={tagsInput}
            onChange={(e) => handleTagsChange(e.target.value)}
            placeholder="Add tags separated by commas..."
            className="w-full text-xs text-slate-700 placeholder-slate-400 bg-transparent border-none focus:outline-none font-mono"
          />
        </div>

        {/* Main Note Paper Body */}
        <div className="flex-1 p-4 sm:p-6 bg-[#F8FAFC] overflow-y-auto">
          <textarea
            value={content}
            onChange={(e) => handleContentChange(e.target.value)}
            placeholder="Write markdown or plain-text notes here..."
            className="w-full h-full bg-transparent text-slate-800 placeholder-slate-400 text-sm leading-relaxed font-mono resize-none border-none focus:outline-none"
          />
        </div>

        {/* Footer Metrics */}
        <div className="flex items-center justify-between border-t border-slate-200 px-4 sm:px-6 py-2.5 bg-[#F1F5F9] text-[11px] font-mono text-slate-600 tabular-nums">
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
              className="text-rose-600 hover:text-rose-700 flex items-center gap-1 py-1 font-medium"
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
