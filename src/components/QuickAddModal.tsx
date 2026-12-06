import React, { useState, useRef } from 'react';
import {
  X,
  FileText,
  UploadCloud,
  Link as LinkIcon,
  Sparkles,
  Clipboard,
  AlertCircle,
  CheckCircle2,
  Tag,
  Loader2
} from 'lucide-react';
import { VaultItem, ItemType, ItemCategory } from '../types';
import { vaultService, detectCategory, validateFileToUpload } from '../services/vaultService';
import { useAuth } from '../contexts/AuthContext';

interface QuickAddModalProps {
  isOpen: boolean;
  onClose: () => void;
  onItemAdded: (item: VaultItem) => void;
}

type TabType = 'smart' | 'note' | 'file' | 'link';

export const QuickAddModal: React.FC<QuickAddModalProps> = ({
  isOpen,
  onClose,
  onItemAdded
}) => {
  const { currentUser, isGuest } = useAuth();
  const userId = currentUser?.uid || (isGuest ? 'guest-user' : '');

  const [activeTab, setActiveTab] = useState<TabType>('smart');
  const [smartInput, setSmartInput] = useState('');
  
  // Note/Snippet fields
  const [noteTitle, setNoteTitle] = useState('');
  const [noteContent, setNoteContent] = useState('');
  
  // Link fields
  const [linkUrl, setLinkUrl] = useState('');
  const [linkTitle, setLinkTitle] = useState('');
  const [linkDesc, setLinkDesc] = useState('');

  // File fields
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileTitle, setFileTitle] = useState('');
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);

  // Tags & status
  const [tagsInput, setTagsInput] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handleTags = (input: string): string[] => {
    return input
      .split(',')
      .map((t) => t.trim().toLowerCase())
      .filter((t) => t.length > 0 && t.length <= 30)
      .slice(0, 10);
  };

  // Smart Auto-Detect analyzer
  const handleSmartSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const trimmed = smartInput.trim();

    if (!trimmed && !selectedFile) {
      setErrorMsg('Please enter text, a URL, or drop a file.');
      return;
    }

    setIsSubmitting(true);
    try {
      // 1. If file was dropped/selected
      if (selectedFile) {
        await handleFileUploadSubmit();
        return;
      }

      // 2. If it's a URL
      const isUrl = /^(http:\/\/|https:\/\/)[a-zA-Z0-9-_.]+(\.[a-zA-Z]{2,})/.test(trimmed);
      if (isUrl) {
        let domain = '';
        try {
          domain = new URL(trimmed).hostname.replace('www.', '');
        } catch {}

        const newItem: VaultItem = {
          id: `item_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
          ownerUid: userId,
          type: 'link',
          category: 'link',
          title: domain ? `Bookmark: ${domain}` : 'Saved Web Link',
          url: trimmed,
          content: '',
          tags: handleTags(tagsInput || 'link, web'),
          isFavorite: false,
          isPinned: false,
          trashedAt: null,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          schemaVersion: 1
        };

        const saved = await vaultService.saveItem(newItem);
        onItemAdded(saved);
        handleClose();
        return;
      }

      // 3. Otherwise treat as a quick note / snippet
      const lines = trimmed.split('\n');
      const inferredTitle = lines[0].substring(0, 50) || 'Quick Note';
      const body = lines.length > 1 ? lines.slice(1).join('\n').trim() : trimmed;

      const newItem: VaultItem = {
        id: `item_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        ownerUid: userId,
        type: 'note',
        category: 'note',
        title: inferredTitle,
        content: body,
        tags: handleTags(tagsInput || 'quick-save'),
        isFavorite: false,
        isPinned: false,
        trashedAt: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        schemaVersion: 1
      };

      const saved = await vaultService.saveItem(newItem);
      onItemAdded(saved);
      handleClose();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save item');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Dedicated Note Submit
  const handleNoteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteTitle.trim() && !noteContent.trim()) {
      setErrorMsg('Note requires at least a title or text content.');
      return;
    }

    setIsSubmitting(true);
    setErrorMsg(null);
    try {
      const newItem: VaultItem = {
        id: `item_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        ownerUid: userId,
        type: 'note',
        category: 'note',
        title: noteTitle.trim() || 'Untitled Note',
        content: noteContent,
        tags: handleTags(tagsInput),
        isFavorite: false,
        isPinned: false,
        trashedAt: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        schemaVersion: 1
      };

      const saved = await vaultService.saveItem(newItem);
      onItemAdded(saved);
      handleClose();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save note');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Dedicated Link Submit
  const handleLinkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const url = linkUrl.trim();
    if (!url) {
      setErrorMsg('Please provide a valid URL.');
      return;
    }

    setIsSubmitting(true);
    setErrorMsg(null);
    try {
      const newItem: VaultItem = {
        id: `item_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        ownerUid: userId,
        type: 'link',
        category: 'link',
        title: linkTitle.trim() || url,
        url: url.startsWith('http://') || url.startsWith('https://') ? url : `https://${url}`,
        content: linkDesc.trim(),
        tags: handleTags(tagsInput),
        isFavorite: false,
        isPinned: false,
        trashedAt: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        schemaVersion: 1
      };

      const saved = await vaultService.saveItem(newItem);
      onItemAdded(saved);
      handleClose();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save link');
    } finally {
      setIsSubmitting(false);
    }
  };

  // File Upload Submit
  const handleFileUploadSubmit = async () => {
    if (!selectedFile) {
      setErrorMsg('Please select a file to upload.');
      return;
    }

    const validation = validateFileToUpload(selectedFile);
    if (!validation.valid) {
      setErrorMsg(validation.error || 'Invalid file');
      return;
    }

    setIsSubmitting(true);
    setErrorMsg(null);
    try {
      const result = await vaultService.uploadFile(userId, selectedFile, (pct) => {
        setUploadProgress(pct);
      });

      const cat = detectCategory(selectedFile.type, selectedFile.name);
      const newItem: VaultItem = {
        id: `item_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        ownerUid: userId,
        type: 'file',
        category: cat,
        title: fileTitle.trim() || selectedFile.name,
        originalFileName: selectedFile.name,
        mimeType: selectedFile.type || 'application/octet-stream',
        sizeBytes: selectedFile.size,
        storagePath: result.storagePath,
        downloadUrl: result.downloadUrl,
        tags: handleTags(tagsInput),
        isFavorite: false,
        isPinned: false,
        trashedAt: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        schemaVersion: 1
      };

      const saved = await vaultService.saveItem(newItem);
      onItemAdded(saved);
      handleClose();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to upload file');
    } finally {
      setIsSubmitting(false);
      setUploadProgress(null);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const validation = validateFileToUpload(file);
      if (!validation.valid) {
        setErrorMsg(validation.error || 'Invalid file');
        return;
      }
      setSelectedFile(file);
      setFileTitle(file.name);
      setErrorMsg(null);
    }
  };

  const handlePasteClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        setSmartInput(text);
      }
    } catch {
      setErrorMsg('Could not read clipboard. Please paste manually into the field.');
    }
  };

  const handleClose = () => {
    setSmartInput('');
    setNoteTitle('');
    setNoteContent('');
    setLinkUrl('');
    setLinkTitle('');
    setLinkDesc('');
    setSelectedFile(null);
    setFileTitle('');
    setTagsInput('');
    setErrorMsg(null);
    setUploadProgress(null);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="w-full max-w-xl rounded-2xl border border-slate-800 bg-[#111827] shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        
        {/* Header with Tabs */}
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div className="flex items-center gap-1.5 p-1 bg-slate-900/90 rounded-lg border border-slate-800 text-xs">
            <button
              type="button"
              onClick={() => { setActiveTab('smart'); setErrorMsg(null); }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md font-medium transition-colors ${
                activeTab === 'smart' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Smart Detect</span>
            </button>
            <button
              type="button"
              onClick={() => { setActiveTab('note'); setErrorMsg(null); }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md font-medium transition-colors ${
                activeTab === 'note' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Note</span>
            </button>
            <button
              type="button"
              onClick={() => { setActiveTab('file'); setErrorMsg(null); }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md font-medium transition-colors ${
                activeTab === 'file' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              <UploadCloud className="w-3.5 h-3.5" />
              <span>File</span>
            </button>
            <button
              type="button"
              onClick={() => { setActiveTab('link'); setErrorMsg(null); }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md font-medium transition-colors ${
                activeTab === 'link' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              <LinkIcon className="w-3.5 h-3.5" />
              <span>Link</span>
            </button>
          </div>

          <button
            onClick={handleClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Error Alert */}
        {errorMsg && (
          <div className="mx-5 mt-4 flex items-center gap-2 rounded-lg border border-rose-500/30 bg-rose-950/40 px-3 py-2 text-xs text-rose-300">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Tab 1: Smart Auto-Detect Form */}
        {activeTab === 'smart' && (
          <form onSubmit={handleSmartSubmit} className="p-5 space-y-4">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-slate-300">
                  Paste Text, Link, or Drop File
                </label>
                <button
                  type="button"
                  onClick={handlePasteClipboard}
                  className="flex items-center gap-1 text-[11px] text-indigo-400 hover:text-indigo-300 font-medium"
                >
                  <Clipboard className="w-3 h-3" />
                  <span>Paste Clipboard</span>
                </button>
              </div>

              <textarea
                value={smartInput}
                onChange={(e) => setSmartInput(e.target.value)}
                placeholder="Paste anything here: a web link, quick note, code snippet, or drag & drop a file..."
                rows={5}
                className="w-full rounded-xl border border-slate-800 bg-[#0B0F19] p-3 text-xs text-slate-200 placeholder-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 font-mono"
              />
            </div>

            {/* Optional Attached File in Smart Mode */}
            {selectedFile ? (
              <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/60 p-3">
                <div className="flex items-center gap-2.5 truncate">
                  <UploadCloud className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span className="text-xs text-slate-200 truncate">{selectedFile.name}</span>
                  <span className="text-[10px] font-mono text-slate-500 tabular-nums">
                    ({(selectedFile.size / 1024).toFixed(0)} KB)
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedFile(null)}
                  className="text-slate-400 hover:text-rose-400 p-1"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <div
                onClick={() => fileInputRef.current?.click()}
                className="cursor-pointer border border-dashed border-slate-800 hover:border-slate-700 rounded-xl p-4 text-center bg-[#0B0F19]/40 hover:bg-[#0B0F19]/80 transition-colors"
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  onChange={handleFileSelect}
                  className="hidden"
                />
                <p className="text-xs text-slate-400">
                  Or <span className="text-indigo-400 font-medium">browse a file</span> to attach (Max 25 MB)
                </p>
              </div>
            )}

            {/* Tags */}
            <div>
              <label className="text-[11px] font-medium text-slate-400 flex items-center gap-1 mb-1">
                <Tag className="w-3 h-3" />
                <span>Tags (comma-separated, optional)</span>
              </label>
              <input
                type="text"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                placeholder="work, snippet, research"
                className="w-full rounded-lg border border-slate-800 bg-[#0B0F19] px-3 py-1.5 text-xs text-slate-200 placeholder-slate-600 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            {uploadProgress !== null && (
              <div className="space-y-1">
                <div className="flex justify-between text-[11px] text-slate-400">
                  <span>Uploading to Vault...</span>
                  <span className="font-mono tabular-nums">{uploadProgress}%</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-indigo-500 transition-all duration-200"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-800/80">
              <button
                type="button"
                onClick={handleClose}
                className="rounded-lg px-3 py-1.5 text-xs font-medium text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Save in Seconds</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}

        {/* Tab 2: New Note Form */}
        {activeTab === 'note' && (
          <form onSubmit={handleNoteSubmit} className="p-5 space-y-4">
            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1">
                Note Title
              </label>
              <input
                type="text"
                value={noteTitle}
                onChange={(e) => setNoteTitle(e.target.value)}
                placeholder="Meeting notes, code reference, or draft..."
                className="w-full rounded-lg border border-slate-800 bg-[#0B0F19] px-3 py-2 text-xs text-slate-200 placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1">
                Content (Markdown supported)
              </label>
              <textarea
                value={noteContent}
                onChange={(e) => setNoteContent(e.target.value)}
                placeholder="Write your note or paste formatted markdown..."
                rows={7}
                className="w-full rounded-xl border border-slate-800 bg-[#0B0F19] p-3 text-xs text-slate-200 placeholder-slate-500 focus:border-indigo-500 focus:outline-none font-mono"
              />
            </div>

            <div>
              <label className="text-[11px] font-medium text-slate-400 flex items-center gap-1 mb-1">
                <Tag className="w-3 h-3" />
                <span>Tags</span>
              </label>
              <input
                type="text"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                placeholder="ideas, guide, code"
                className="w-full rounded-lg border border-slate-800 bg-[#0B0F19] px-3 py-1.5 text-xs text-slate-200 placeholder-slate-600 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-800/80">
              <button
                type="button"
                onClick={handleClose}
                className="rounded-lg px-3 py-1.5 text-xs font-medium text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                {isSubmitting ? 'Saving Note...' : 'Save Note'}
              </button>
            </div>
          </form>
        )}

        {/* Tab 3: Upload File Form */}
        {activeTab === 'file' && (
          <div className="p-5 space-y-4">
            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1">
                Select Document or Image
              </label>
              <div
                onClick={() => fileInputRef.current?.click()}
                className="cursor-pointer border-2 border-dashed border-slate-800 hover:border-indigo-500/50 rounded-xl p-6 text-center bg-[#0B0F19]/40 hover:bg-[#0B0F19] transition-all"
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  onChange={handleFileSelect}
                  className="hidden"
                />
                <UploadCloud className="w-8 h-8 text-indigo-400 mx-auto mb-2" />
                <p className="text-xs font-medium text-slate-300">
                  {selectedFile ? selectedFile.name : 'Click to select or drag and drop'}
                </p>
                <p className="text-[11px] text-slate-500 mt-1">
                  PDF, DOCX, XLSX, TXT, CSV, JPEG, PNG, WebP (Max 25 MiB)
                </p>
              </div>
            </div>

            {selectedFile && (
              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1">
                  Display Title (Optional)
                </label>
                <input
                  type="text"
                  value={fileTitle}
                  onChange={(e) => setFileTitle(e.target.value)}
                  placeholder={selectedFile.name}
                  className="w-full rounded-lg border border-slate-800 bg-[#0B0F19] px-3 py-1.5 text-xs text-slate-200 placeholder-slate-600 focus:border-indigo-500 focus:outline-none"
                />
              </div>
            )}

            <div>
              <label className="text-[11px] font-medium text-slate-400 flex items-center gap-1 mb-1">
                <Tag className="w-3 h-3" />
                <span>Tags</span>
              </label>
              <input
                type="text"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                placeholder="invoices, photos, manuals"
                className="w-full rounded-lg border border-slate-800 bg-[#0B0F19] px-3 py-1.5 text-xs text-slate-200 placeholder-slate-600 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            {uploadProgress !== null && (
              <div className="space-y-1">
                <div className="flex justify-between text-[11px] text-slate-400">
                  <span>Uploading...</span>
                  <span className="font-mono tabular-nums">{uploadProgress}%</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-emerald-500 transition-all duration-200"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-800/80">
              <button
                type="button"
                onClick={handleClose}
                className="rounded-lg px-3 py-1.5 text-xs font-medium text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleFileUploadSubmit}
                disabled={isSubmitting || !selectedFile}
                className="rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                {isSubmitting ? 'Uploading...' : 'Upload File'}
              </button>
            </div>
          </div>
        )}

        {/* Tab 4: Save Link Form */}
        {activeTab === 'link' && (
          <form onSubmit={handleLinkSubmit} className="p-5 space-y-4">
            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1">
                URL Address
              </label>
              <input
                type="text"
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                placeholder="https://example.com/article"
                className="w-full rounded-lg border border-slate-800 bg-[#0B0F19] px-3 py-2 text-xs text-slate-200 placeholder-slate-500 focus:border-indigo-500 focus:outline-none font-mono"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1">
                Title / Bookmark Name
              </label>
              <input
                type="text"
                value={linkTitle}
                onChange={(e) => setLinkTitle(e.target.value)}
                placeholder="Product Documentation"
                className="w-full rounded-lg border border-slate-800 bg-[#0B0F19] px-3 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1">
                Description / Notes (Optional)
              </label>
              <textarea
                value={linkDesc}
                onChange={(e) => setLinkDesc(e.target.value)}
                placeholder="Add brief notes or keywords about why you saved this link..."
                rows={3}
                className="w-full rounded-xl border border-slate-800 bg-[#0B0F19] p-3 text-xs text-slate-200 placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="text-[11px] font-medium text-slate-400 flex items-center gap-1 mb-1">
                <Tag className="w-3 h-3" />
                <span>Tags</span>
              </label>
              <input
                type="text"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                placeholder="tools, docs, design"
                className="w-full rounded-lg border border-slate-800 bg-[#0B0F19] px-3 py-1.5 text-xs text-slate-200 placeholder-slate-600 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-800/80">
              <button
                type="button"
                onClick={handleClose}
                className="rounded-lg px-3 py-1.5 text-xs font-medium text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                {isSubmitting ? 'Saving Link...' : 'Save Link'}
              </button>
            </div>
          </form>
        )}

      </div>
    </div>
  );
};
