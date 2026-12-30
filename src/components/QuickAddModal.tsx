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
  Loader2,
  HardDrive,
  Image as ImageIcon,
  Video,
  FileSpreadsheet
} from 'lucide-react';
import { VaultItem, StorageUsage } from '../types';
import {
  vaultService,
  detectCategory,
  validateFileToUpload,
  calculateItemBytes,
  checkStorageQuota,
  formatStorageBytes
} from '../services/vaultService';
import { useAuth } from '../contexts/AuthContext';

interface QuickAddModalProps {
  isOpen: boolean;
  onClose: () => void;
  onItemAdded: (item: VaultItem) => void;
  storageUsage: StorageUsage;
}

type TabType = 'smart' | 'note' | 'file' | 'link';

function normalizeValidUrl(raw: string): string | null {
  const candidate = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  try {
    const parsed = new URL(candidate);
    if (!['http:', 'https:'].includes(parsed.protocol)) return null;
    if (!parsed.hostname.includes('.')) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export const QuickAddModal: React.FC<QuickAddModalProps> = ({
  isOpen,
  onClose,
  onItemAdded,
  storageUsage
}) => {
  const { currentUser } = useAuth();
  const userId = currentUser?.uid || 'guest-user';

  const [activeTab, setActiveTab] = useState<TabType>('smart');
  const [smartInput, setSmartInput] = useState('');

  const [noteTitle, setNoteTitle] = useState('');
  const [noteContent, setNoteContent] = useState('');

  const [linkUrl, setLinkUrl] = useState('');
  const [linkTitle, setLinkTitle] = useState('');
  const [linkDesc, setLinkDesc] = useState('');

  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [fileTitle, setFileTitle] = useState('');
  const [uploadStatus, setUploadStatus] = useState<{
    currentIndex: number;
    total: number;
    fileName: string;
    filePercent: number;
    overallPercent: number;
  } | null>(null);
  const [isDraggingInModal, setIsDraggingInModal] = useState(false);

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
      .slice(0, 15);
  };

  const getFileKey = (file: File) => `${file.name}:${file.size}:${file.lastModified}`;

  const renderQueuedFileIcon = (file: File) => {
    const cat = detectCategory(file.type, file.name);
    if (cat === 'image') return <ImageIcon className="w-4 h-4 text-emerald-600 shrink-0" />;
    if (cat === 'video') return <Video className="w-4 h-4 text-indigo-600 shrink-0" />;
    return <FileSpreadsheet className="w-4 h-4 text-blue-600 shrink-0" />;
  };

  const acceptIncomingFiles = (incomingList: File[]) => {
    if (!incomingList.length) return;
    const existingKeys = new Set(selectedFiles.map(getFileKey));
    let runningUsedBytes =
      storageUsage.usedBytes + selectedFiles.reduce((sum, f) => sum + f.size, 0);

    const accepted: File[] = [];
    const rejectedMessages: string[] = [];

    for (const file of incomingList) {
      const key = getFileKey(file);
      if (existingKeys.has(key)) continue;

      const validation = validateFileToUpload(file);
      if (!validation.valid) {
        rejectedMessages.push(`${file.name}: ${validation.error || 'Invalid file'}`);
        continue;
      }

      const quota = checkStorageQuota(runningUsedBytes, file.size, storageUsage.maxBytes);
      if (!quota.allowed) {
        rejectedMessages.push(`${file.name}: exceeds remaining account storage`);
        continue;
      }

      existingKeys.add(key);
      runningUsedBytes += file.size;
      accepted.push(file);
    }

    if (accepted.length > 0) {
      const nextFiles = [...selectedFiles, ...accepted];
      setSelectedFiles(nextFiles);
      if (nextFiles.length === 1) {
        setFileTitle(nextFiles[0].name);
      } else {
        setFileTitle('');
      }
    }

    if (rejectedMessages.length > 0) {
      setErrorMsg(
        rejectedMessages.length === 1
          ? rejectedMessages[0]
          : `Skipped ${rejectedMessages.length} file(s): ${rejectedMessages[0]}`
      );
    } else {
      setErrorMsg(null);
    }
  };

  const removeSelectedFile = (index: number) => {
    const nextFiles = selectedFiles.filter((_, idx) => idx !== index);
    setSelectedFiles(nextFiles);
    if (nextFiles.length === 1) {
      setFileTitle(nextFiles[0].name);
    } else {
      setFileTitle('');
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const clearSelectedFiles = () => {
    setSelectedFiles([]);
    setFileTitle('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const totalSelectedBytes = selectedFiles.reduce((sum, f) => sum + f.size, 0);

  const handleSmartSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const trimmed = smartInput.trim();

    if (!trimmed && selectedFiles.length === 0) {
      setErrorMsg('Please enter text, a URL, or select one or more files.');
      return;
    }

    if (selectedFiles.length > 0) {
      await handleFileUploadSubmit();
      return;
    }

    setIsSubmitting(true);
    try {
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

        const quota = checkStorageQuota(storageUsage.usedBytes, calculateItemBytes(newItem), storageUsage.maxBytes);
        if (!quota.allowed) {
          setErrorMsg(quota.error || 'Not enough vault storage');
          return;
        }

        const saved = await vaultService.saveItem(newItem);
        onItemAdded(saved);
        handleClose();
        return;
      }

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

      const quota = checkStorageQuota(storageUsage.usedBytes, calculateItemBytes(newItem), storageUsage.maxBytes);
      if (!quota.allowed) {
        setErrorMsg(quota.error || 'Not enough vault storage');
        return;
      }

      const saved = await vaultService.saveItem(newItem);
      onItemAdded(saved);
      handleClose();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save item');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleNoteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteTitle.trim() && !noteContent.trim()) {
      setErrorMsg('Note requires at least a title or text content.');
      return;
    }

    const newItem: VaultItem = {
      id: `item_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      ownerUid: userId,
      type: 'note',
      category: 'note',
      title: noteTitle.trim().substring(0, 200) || 'Untitled Note',
      content: noteContent,
      tags: handleTags(tagsInput),
      isFavorite: false,
      isPinned: false,
      trashedAt: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      schemaVersion: 1
    };

    const quota = checkStorageQuota(storageUsage.usedBytes, calculateItemBytes(newItem), storageUsage.maxBytes);
    if (!quota.allowed) {
      setErrorMsg(quota.error || 'Not enough vault storage');
      return;
    }

    setIsSubmitting(true);
    setErrorMsg(null);
    try {
      const saved = await vaultService.saveItem(newItem);
      onItemAdded(saved);
      handleClose();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save note');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleLinkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const rawUrl = linkUrl.trim();
    const normalized = rawUrl ? normalizeValidUrl(rawUrl) : null;
    if (!normalized) {
      setErrorMsg('Please provide a valid website URL (e.g. https://example.com).');
      return;
    }

    const newItem: VaultItem = {
      id: `item_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      ownerUid: userId,
      type: 'link',
      category: 'link',
      title: (linkTitle.trim() || normalized).substring(0, 200),
      url: normalized,
      content: linkDesc.trim(),
      tags: handleTags(tagsInput),
      isFavorite: false,
      isPinned: false,
      trashedAt: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      schemaVersion: 1
    };

    const quota = checkStorageQuota(storageUsage.usedBytes, calculateItemBytes(newItem), storageUsage.maxBytes);
    if (!quota.allowed) {
      setErrorMsg(quota.error || 'Not enough vault storage');
      return;
    }

    setIsSubmitting(true);
    setErrorMsg(null);
    try {
      const saved = await vaultService.saveItem(newItem);
      onItemAdded(saved);
      handleClose();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save link');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleFileUploadSubmit = async () => {
    if (selectedFiles.length === 0) {
      setErrorMsg('Please select at least one file to upload.');
      return;
    }

    setIsSubmitting(true);
    setErrorMsg(null);

    const total = selectedFiles.length;
    let runningUsedBytes = storageUsage.usedBytes;
    const failedFiles: File[] = [];
    const failedReasons: string[] = [];
    let succeededCount = 0;

    try {
      for (let i = 0; i < total; i++) {
        const file = selectedFiles[i];
        const validation = validateFileToUpload(file);
        if (!validation.valid) {
          failedFiles.push(file);
          failedReasons.push(`${file.name}: ${validation.error || 'Invalid file'}`);
          continue;
        }

        const quota = checkStorageQuota(runningUsedBytes, file.size, storageUsage.maxBytes);
        if (!quota.allowed) {
          failedFiles.push(file);
          failedReasons.push(`${file.name}: not enough vault storage`);
          continue;
        }

        setUploadStatus({
          currentIndex: i + 1,
          total,
          fileName: file.name,
          filePercent: 0,
          overallPercent: Math.round((i / total) * 100)
        });

        try {
          const result = await vaultService.uploadFile(userId, file, (pct) => {
            setUploadStatus({
              currentIndex: i + 1,
              total,
              fileName: file.name,
              filePercent: pct,
              overallPercent: Math.round(((i + pct / 100) / total) * 100)
            });
          });

          const cat = detectCategory(file.type, file.name);
          const customTitle = total === 1 && fileTitle.trim() ? fileTitle.trim() : file.name;
          const newItem: VaultItem = {
            id: `item_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
            ownerUid: userId,
            type: 'file',
            category: cat,
            title: customTitle.substring(0, 200),
            originalFileName: file.name,
            mimeType: file.type || 'application/octet-stream',
            sizeBytes: file.size,
            storagePath: result.storagePath,
            downloadUrl: result.downloadUrl,
            storageBackend: result.storageBackend,
            ...(result.blobId ? { blobId: result.blobId } : {}),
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
          runningUsedBytes += file.size;
          succeededCount++;
        } catch (err: unknown) {
          failedFiles.push(file);
          failedReasons.push(`${file.name}: ${err instanceof Error ? err.message : 'Upload failed'}`);
        }
      }

      if (failedFiles.length === 0) {
        handleClose();
      } else {
        setSelectedFiles(failedFiles);
        if (failedFiles.length === 1) {
          setFileTitle(failedFiles[0].name);
        } else {
          setFileTitle('');
        }
        const prefix =
          succeededCount > 0
            ? `Uploaded ${succeededCount} of ${total} files. Failed (${failedFiles.length}): `
            : '';
        setErrorMsg(`${prefix}${failedReasons[0]}`);
      }
    } finally {
      setIsSubmitting(false);
      setUploadStatus(null);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      acceptIncomingFiles(Array.from(e.target.files));
    }
    e.target.value = '';
  };

  const handleDropInsideModal = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingInModal(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      acceptIncomingFiles(Array.from(e.dataTransfer.files));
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
    clearSelectedFiles();
    setTagsInput('');
    setErrorMsg(null);
    setUploadStatus(null);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-2.5 sm:p-4">
      <div className="w-full max-w-xl max-h-[92dvh] rounded-2xl border border-slate-300 bg-white text-slate-900 shadow-2xl overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-150">
        {/* Armored Vault Header with Responsive Tabs */}
        <div className="flex items-center justify-between gap-2 border-b border-slate-800 bg-[#0F172A] px-3.5 sm:px-5 py-3.5 shrink-0">
          <div className="flex items-center gap-1 p-1 bg-slate-900 rounded-lg border border-slate-700/80 text-xs overflow-x-auto max-w-full">
            <button
              type="button"
              onClick={() => { setActiveTab('smart'); setErrorMsg(null); }}
              className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-md font-medium transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'smart' ? 'bg-amber-500 text-slate-950 font-semibold' : 'text-slate-300 hover:text-white'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Smart Detect</span>
              <span className="sm:hidden">Smart</span>
            </button>
            <button
              type="button"
              onClick={() => { setActiveTab('note'); setErrorMsg(null); }}
              className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-md font-medium transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'note' ? 'bg-amber-500 text-slate-950 font-semibold' : 'text-slate-300 hover:text-white'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Note</span>
            </button>
            <button
              type="button"
              onClick={() => { setActiveTab('file'); setErrorMsg(null); }}
              className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-md font-medium transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'file' ? 'bg-amber-500 text-slate-950 font-semibold' : 'text-slate-300 hover:text-white'
              }`}
            >
              <UploadCloud className="w-3.5 h-3.5" />
              <span>File</span>
            </button>
            <button
              type="button"
              onClick={() => { setActiveTab('link'); setErrorMsg(null); }}
              className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-md font-medium transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'link' ? 'bg-amber-500 text-slate-950 font-semibold' : 'text-slate-300 hover:text-white'
              }`}
            >
              <LinkIcon className="w-3.5 h-3.5" />
              <span>Link</span>
            </button>
          </div>

          <button
            onClick={handleClose}
            className="rounded-lg p-2 text-slate-300 hover:bg-slate-800 hover:text-white transition-colors shrink-0"
            aria-label="Close Quick Add"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Account Capacity Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-5 py-2 bg-[#F8FAFC] border-b border-slate-200 text-[11px] font-mono tabular-nums text-slate-600 shrink-0">
          <div className="flex items-center gap-1.5">
            <HardDrive className="w-3.5 h-3.5 text-blue-600 shrink-0" />
            <span>
              Available:{' '}
              <strong className={storageUsage.availableBytes <= storageUsage.maxBytes * 0.1 ? 'text-rose-600' : 'text-slate-900'}>
                {formatStorageBytes(storageUsage.availableBytes)}
              </strong>{' '}
              of {formatStorageBytes(storageUsage.maxBytes, 0)}
            </span>
          </div>
          <span className="text-slate-500">
            Max {formatStorageBytes(storageUsage.maxFileSizeBytes, 0)}/file
          </span>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain min-h-0">
        {errorMsg && (
          <div className="mx-4 sm:mx-5 mt-4 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Tab 1: Smart Auto-Detect Form */}
        {activeTab === 'smart' && (
          <form onSubmit={handleSmartSubmit} className="p-4 sm:p-5 space-y-4">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-slate-700">
                  Paste Text, Link, or Drop File
                </label>
                <button
                  type="button"
                  onClick={handlePasteClipboard}
                  className="flex items-center gap-1 text-[11px] text-blue-700 hover:text-blue-800 font-medium py-1"
                >
                  <Clipboard className="w-3 h-3" />
                  <span>Paste Clipboard</span>
                </button>
              </div>

              <textarea
                value={smartInput}
                onChange={(e) => setSmartInput(e.target.value)}
                placeholder="Paste anything here: a web link, quick note, code snippet, or attach a file below..."
                rows={4}
                className="w-full rounded-xl border border-slate-300 bg-[#F8FAFC] p-3 text-xs text-slate-900 placeholder-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-600 font-mono"
              />
            </div>

            <div className="space-y-2.5">
              <div
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); setIsDraggingInModal(true); }}
                onDragLeave={() => setIsDraggingInModal(false)}
                onDrop={handleDropInsideModal}
                className={`cursor-pointer border border-dashed rounded-xl p-4 text-center transition-colors ${
                  isDraggingInModal
                    ? 'border-blue-500 bg-blue-50'
                    : 'border-slate-300 hover:border-blue-400 bg-[#F8FAFC] hover:bg-slate-50'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  onChange={handleFileSelect}
                  className="hidden"
                />
                <p className="text-xs text-slate-600">
                  Drop files or <span className="text-blue-700 font-semibold">browse device</span> (Multiple files · Max 25 MB/file)
                </p>
              </div>

              {selectedFiles.length > 0 && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-mono text-slate-600">
                    <span className="tabular-nums">
                      {selectedFiles.length} file{selectedFiles.length === 1 ? '' : 's'} queued · {formatStorageBytes(totalSelectedBytes)}
                    </span>
                    <button
                      type="button"
                      onClick={clearSelectedFiles}
                      disabled={isSubmitting}
                      className="text-rose-600 hover:text-rose-700 font-sans font-medium disabled:opacity-40"
                    >
                      Clear all
                    </button>
                  </div>
                  <div className="max-h-36 overflow-y-auto space-y-1.5 pr-0.5">
                    {selectedFiles.map((file, idx) => (
                      <div
                        key={getFileKey(file)}
                        className="flex items-center justify-between rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 py-2 gap-2"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          {renderQueuedFileIcon(file)}
                          <span className="text-xs font-medium text-slate-900 truncate">{file.name}</span>
                          <span className="text-[10px] font-mono text-slate-500 tabular-nums shrink-0">
                            ({formatStorageBytes(file.size)})
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeSelectedFile(idx)}
                          disabled={isSubmitting}
                          className="text-slate-400 hover:text-rose-600 p-1 disabled:opacity-40 shrink-0"
                          aria-label={`Remove ${file.name}`}
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div>
              <label className="text-[11px] font-medium text-slate-600 flex items-center gap-1 mb-1">
                <Tag className="w-3 h-3" />
                <span>Tags (comma-separated, optional)</span>
              </label>
              <input
                type="text"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                placeholder="work, snippet, research"
                className="w-full rounded-lg border border-slate-300 bg-[#F8FAFC] px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            </div>

            {uploadStatus && (
              <div className="space-y-1.5">
                <div className="flex justify-between gap-2 text-[11px] text-slate-600">
                  <span className="truncate">
                    Uploading {uploadStatus.currentIndex} of {uploadStatus.total}: {uploadStatus.fileName}
                  </span>
                  <span className="font-mono tabular-nums shrink-0">{uploadStatus.overallPercent}%</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
                  <div
                    className="h-full bg-blue-600 transition-all duration-200"
                    style={{ width: `${uploadStatus.overallPercent}%` }}
                  />
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={handleClose}
                className="rounded-lg px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 min-h-[40px]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="flex items-center gap-1.5 rounded-lg bg-[#0F172A] px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 min-h-[40px]"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5 text-amber-400" />
                    <span>Save to Vault</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}

        {/* Tab 2: New Note Form */}
        {activeTab === 'note' && (
          <form onSubmit={handleNoteSubmit} className="p-4 sm:p-5 space-y-4">
            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Note Title
              </label>
              <input
                type="text"
                value={noteTitle}
                onChange={(e) => setNoteTitle(e.target.value)}
                placeholder="Meeting notes, code reference, or draft..."
                className="w-full rounded-lg border border-slate-300 bg-[#F8FAFC] px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Content (Markdown supported)
              </label>
              <textarea
                value={noteContent}
                onChange={(e) => setNoteContent(e.target.value)}
                placeholder="Write your note or paste formatted markdown..."
                rows={6}
                className="w-full rounded-xl border border-slate-300 bg-[#F8FAFC] p-3 text-xs text-slate-900 placeholder-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none font-mono"
              />
            </div>

            <div>
              <label className="text-[11px] font-medium text-slate-600 flex items-center gap-1 mb-1">
                <Tag className="w-3 h-3" />
                <span>Tags</span>
              </label>
              <input
                type="text"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                placeholder="ideas, guide, code"
                className="w-full rounded-lg border border-slate-300 bg-[#F8FAFC] px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={handleClose}
                className="rounded-lg px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 min-h-[40px]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="rounded-lg bg-[#0F172A] px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 min-h-[40px]"
              >
                {isSubmitting ? 'Saving Note...' : 'Save Note'}
              </button>
            </div>
          </form>
        )}

        {/* Tab 3: Upload File Form */}
        {activeTab === 'file' && (
          <div className="p-4 sm:p-5 space-y-4">
            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Select Documents, Images, or Videos
              </label>
              <div
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); setIsDraggingInModal(true); }}
                onDragLeave={() => setIsDraggingInModal(false)}
                onDrop={handleDropInsideModal}
                className={`cursor-pointer border-2 border-dashed rounded-xl p-5 sm:p-6 text-center transition-all ${
                  isDraggingInModal
                    ? 'border-blue-500 bg-blue-50'
                    : 'border-slate-300 hover:border-blue-400 bg-[#F8FAFC] hover:bg-slate-50'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  onChange={handleFileSelect}
                  className="hidden"
                />
                <UploadCloud className="w-8 h-8 text-blue-600 mx-auto mb-2" />
                <p className="text-xs font-medium text-slate-800">
                  {selectedFiles.length > 0
                    ? `Tap to add more files (${selectedFiles.length} selected)`
                    : 'Tap to choose one or multiple files, or drag and drop'}
                </p>
                <p className="text-[11px] text-slate-500 mt-1">
                  PDF, DOCX, XLSX, TXT, CSV, JPEG, PNG, WebP, MP4, WebM, MOV, AVI, MKV (Max 25 MB/file)
                </p>
              </div>
            </div>

            {selectedFiles.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-[11px] font-mono text-slate-600">
                  <span className="tabular-nums">
                    {selectedFiles.length} file{selectedFiles.length === 1 ? '' : 's'} · {formatStorageBytes(totalSelectedBytes)} total
                  </span>
                  <button
                    type="button"
                    onClick={clearSelectedFiles}
                    disabled={isSubmitting}
                    className="text-rose-600 hover:text-rose-700 font-sans font-medium disabled:opacity-40"
                  >
                    Clear all
                  </button>
                </div>
                <div className="max-h-40 overflow-y-auto space-y-1.5 pr-0.5">
                  {selectedFiles.map((file, idx) => (
                    <div
                      key={getFileKey(file)}
                      className="flex items-center justify-between rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 py-2 gap-2"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {renderQueuedFileIcon(file)}
                        <span className="text-xs font-medium text-slate-900 truncate">{file.name}</span>
                        <span className="text-[10px] font-mono text-slate-500 tabular-nums shrink-0">
                          {formatStorageBytes(file.size)}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeSelectedFile(idx)}
                        disabled={isSubmitting}
                        className="text-slate-400 hover:text-rose-600 p-1 disabled:opacity-40 shrink-0"
                        aria-label={`Remove ${file.name}`}
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {selectedFiles.length === 1 && (
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">
                  Display Title (Optional)
                </label>
                <input
                  type="text"
                  value={fileTitle}
                  onChange={(e) => setFileTitle(e.target.value)}
                  placeholder={selectedFiles[0].name}
                  className="w-full rounded-lg border border-slate-300 bg-[#F8FAFC] px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
                />
              </div>
            )}

            <div>
              <label className="text-[11px] font-medium text-slate-600 flex items-center gap-1 mb-1">
                <Tag className="w-3 h-3" />
                <span>Tags (applied to all uploaded files)</span>
              </label>
              <input
                type="text"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                placeholder="invoices, photos, videos, manuals"
                className="w-full rounded-lg border border-slate-300 bg-[#F8FAFC] px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            </div>

            {uploadStatus && (
              <div className="space-y-1.5">
                <div className="flex justify-between gap-2 text-[11px] text-slate-600">
                  <span className="truncate">
                    Uploading {uploadStatus.currentIndex} of {uploadStatus.total}: {uploadStatus.fileName}
                  </span>
                  <span className="font-mono tabular-nums shrink-0">{uploadStatus.overallPercent}%</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
                  <div
                    className="h-full bg-emerald-600 transition-all duration-200"
                    style={{ width: `${uploadStatus.overallPercent}%` }}
                  />
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={handleClose}
                className="rounded-lg px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 min-h-[40px]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleFileUploadSubmit}
                disabled={isSubmitting || selectedFiles.length === 0}
                className="rounded-lg bg-[#0F172A] px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 min-h-[40px]"
              >
                {isSubmitting
                  ? `Uploading${uploadStatus ? ` ${uploadStatus.currentIndex}/${uploadStatus.total}` : '...'}`
                  : selectedFiles.length > 1
                  ? `Upload ${selectedFiles.length} Files`
                  : 'Upload File'}
              </button>
            </div>
          </div>
        )}

        {/* Tab 4: Save Link Form */}
        {activeTab === 'link' && (
          <form onSubmit={handleLinkSubmit} className="p-4 sm:p-5 space-y-4">
            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                URL Address
              </label>
              <input
                type="text"
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                placeholder="https://example.com/article"
                className="w-full rounded-lg border border-slate-300 bg-[#F8FAFC] px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none font-mono"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Title / Bookmark Name
              </label>
              <input
                type="text"
                value={linkTitle}
                onChange={(e) => setLinkTitle(e.target.value)}
                placeholder="Product Documentation"
                className="w-full rounded-lg border border-slate-300 bg-[#F8FAFC] px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Description / Notes (Optional)
              </label>
              <textarea
                value={linkDesc}
                onChange={(e) => setLinkDesc(e.target.value)}
                placeholder="Add brief notes or keywords about why you saved this link..."
                rows={3}
                className="w-full rounded-xl border border-slate-300 bg-[#F8FAFC] p-3 text-xs text-slate-900 placeholder-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="text-[11px] font-medium text-slate-600 flex items-center gap-1 mb-1">
                <Tag className="w-3 h-3" />
                <span>Tags</span>
              </label>
              <input
                type="text"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                placeholder="tools, docs, design"
                className="w-full rounded-lg border border-slate-300 bg-[#F8FAFC] px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={handleClose}
                className="rounded-lg px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 min-h-[40px]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="rounded-lg bg-[#0F172A] px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 min-h-[40px]"
              >
                {isSubmitting ? 'Saving Link...' : 'Save Link'}
              </button>
            </div>
          </form>
        )}
        </div>
      </div>
    </div>
  );
};
