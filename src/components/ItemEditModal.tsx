import React, { useState, useEffect } from 'react';
import { X, Save, Tag, Link as LinkIcon, FileText, Video, Loader2, AlertCircle } from 'lucide-react';
import { VaultItem } from '../types';
import { vaultService } from '../services/vaultService';

interface ItemEditModalProps {
  item: VaultItem | null;
  isOpen: boolean;
  onClose: () => void;
  onSaveSuccess: (item: VaultItem) => void;
}

export const ItemEditModal: React.FC<ItemEditModalProps> = ({
  item,
  isOpen,
  onClose,
  onSaveSuccess
}) => {
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [description, setDescription] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (item) {
      setTitle(item.title || '');
      setUrl(item.url || '');
      setDescription(item.content || '');
      setTagsInput(item.tags?.join(', ') || '');
      setErrorMsg(null);
    }
  }, [item, isOpen]);

  if (!isOpen || !item) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setErrorMsg('Title is required.');
      return;
    }

    let cleanUrl = item.url;
    if (item.type === 'link') {
      const trimmedUrl = url.trim();
      if (!trimmedUrl) {
        setErrorMsg('URL is required for link items.');
        return;
      }
      cleanUrl = /^https?:\/\//i.test(trimmedUrl) ? trimmedUrl : `https://${trimmedUrl}`;
      try {
        const parsed = new URL(cleanUrl);
        if (!['http:', 'https:'].includes(parsed.protocol)) {
          throw new Error('Invalid protocol');
        }
      } catch {
        setErrorMsg('Please enter a valid http:// or https:// URL.');
        return;
      }
    }

    setIsSaving(true);
    setErrorMsg(null);

    try {
      const parsedTags = tagsInput
        .split(',')
        .map((t) => t.trim().toLowerCase())
        .filter((t) => t.length > 0 && t.length <= 30)
        .slice(0, 15);

      const updated: VaultItem = {
        ...item,
        title: cleanTitle.substring(0, 200),
        url: item.type === 'link' ? cleanUrl : item.url,
        content: item.type === 'link' ? description.trim() : item.content,
        tags: parsedTags,
        updatedAt: new Date().toISOString()
      };

      const saved = await vaultService.saveItem(updated, true);
      onSaveSuccess(saved);
      onClose();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update item');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-2.5 sm:p-4">
      <div className="w-full max-w-lg max-h-[92dvh] rounded-2xl border border-slate-300 bg-white text-slate-900 shadow-2xl overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 sm:px-6 py-4 bg-[#0F172A] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-lg bg-amber-500/15 border border-amber-400/30 text-amber-400 shrink-0">
              {item.type === 'link' ? (
                <LinkIcon className="w-4 h-4" />
              ) : item.category === 'video' ? (
                <Video className="w-4 h-4" />
              ) : (
                <FileText className="w-4 h-4" />
              )}
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-white">
                {item.type === 'link' ? 'Edit Saved Link' : 'Edit File Details'}
              </h3>
              <p className="text-[11px] text-slate-400 truncate">
                {item.originalFileName || item.category}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="rounded-lg p-2 text-slate-300 hover:bg-slate-800 hover:text-white transition-colors"
            aria-label="Close edit modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4 overflow-y-auto overscroll-contain flex-1 min-h-0">
          {errorMsg && (
            <div className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div>
            <label className="text-xs font-semibold text-slate-700 block mb-1.5">
              Display Title
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={200}
              required
              className="w-full rounded-lg border border-slate-300 bg-[#F8FAFC] px-3 py-2.5 text-xs text-slate-900 placeholder-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
            />
          </div>

          {item.type === 'link' && (
            <>
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1.5">
                  Target URL
                </label>
                <input
                  type="text"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  required
                  className="w-full rounded-lg border border-slate-300 bg-[#F8FAFC] px-3 py-2.5 text-xs text-blue-700 font-mono placeholder-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1.5">
                  Description / Notes
                </label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={3}
                  placeholder="Optional bookmark notes..."
                  className="w-full rounded-xl border border-slate-300 bg-[#F8FAFC] p-3 text-xs text-slate-900 placeholder-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
                />
              </div>
            </>
          )}

          <div>
            <label className="text-[11px] font-medium text-slate-600 flex items-center gap-1.5 mb-1.5">
              <Tag className="w-3.5 h-3.5" />
              <span>Tags (comma-separated)</span>
            </label>
            <input
              type="text"
              value={tagsInput}
              onChange={(e) => setTagsInput(e.target.value)}
              placeholder="docs, work, reference"
              className="w-full rounded-lg border border-slate-300 bg-[#F8FAFC] px-3 py-2.5 text-xs text-slate-900 placeholder-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none font-mono"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors min-h-[40px]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="flex items-center gap-1.5 rounded-lg bg-[#0F172A] px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 transition-colors min-h-[40px]"
            >
              {isSaving ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <Save className="w-3.5 h-3.5 text-amber-400" />
                  <span>Save Changes</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
