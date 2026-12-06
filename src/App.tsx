/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Plus,
  Search,
  LayoutGrid,
  List,
  ArrowUpDown,
  Trash2,
  RefreshCw,
  Inbox,
  X,
  AlertCircle,
  CheckCircle2
} from 'lucide-react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import {
  VaultItem,
  ShareLink,
  NavSection,
  ViewMode,
  SortOption,
  SortOrder,
  StorageUsage,
  ActivityLogEntry
} from './types';
import { vaultService, detectCategory } from './services/vaultService';
import { Navbar } from './components/Navbar';
import { Sidebar } from './components/Sidebar';
import { ItemCard } from './components/ItemCard';
import { ItemListItem } from './components/ItemListItem';
import { QuickAddModal } from './components/QuickAddModal';
import { DropZoneOverlay } from './components/DropZoneOverlay';
import { ItemPreviewModal } from './components/ItemPreviewModal';
import { NoteEditorModal } from './components/NoteEditorModal';
import { ItemEditModal } from './components/ItemEditModal';
import { ShareModal } from './components/ShareModal';
import { SharedViewModal } from './components/SharedViewModal';
import { SharedLinksView } from './components/SharedLinksView';
import { SettingsModal } from './components/SettingsModal';
import { AuthModal } from './components/AuthModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import { ActivityLogPanel } from './components/ActivityLogPanel';
import { ConfirmDialog } from './components/ConfirmDialog';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Analytics } from '@vercel/analytics/react';

interface ToastState {
  id: number;
  type: 'success' | 'error';
  message: string;
}

interface ConfirmState {
  title: string;
  message: string;
  confirmLabel: string;
  destructive?: boolean;
  onConfirm: () => Promise<void> | void;
}

function MainVaultApp() {
  const { currentUser, loading: authLoading } = useAuth();
  const userId = currentUser?.uid || 'guest-user';

  // Main state
  const [items, setItems] = useState<VaultItem[]>([]);
  const [shares, setShares] = useState<ShareLink[]>([]);
  const [activities, setActivities] = useState<ActivityLogEntry[]>([]);
  const [currentSection, setCurrentSection] = useState<NavSection>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [sortOption, setSortOption] = useState<SortOption>('dateModified');
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc');
  const [activeTag, setActiveTag] = useState<string | null>(null);

  // Modals state
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [previewItemId, setPreviewItemId] = useState<string | null>(null);
  const [editingNote, setEditingNote] = useState<VaultItem | null>(null);
  const [noteEditorOpen, setNoteEditorOpen] = useState(false);
  const [editingMetadataItem, setEditingMetadataItem] = useState<VaultItem | null>(null);
  const [sharingItem, setSharingItem] = useState<VaultItem | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [activityPanelOpen, setActivityPanelOpen] = useState(false);
  const [sharedHashId, setSharedHashId] = useState<string | null>(null);

  // In-app Confirm & Toast state (never use window.alert / window.confirm)
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const mobileSearchRef = useRef<HTMLInputElement>(null);

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    const id = Date.now();
    setToast({ id, type, message });
    setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 3500);
  };

  // Listen to shared hash on URL load or change (#share=...)
  useEffect(() => {
    const checkHash = () => {
      const hash = window.location.hash;
      if (hash.startsWith('#share=')) {
        const id = hash.replace('#share=', '');
        if (id) setSharedHashId(id);
      }
    };
    checkHash();
    window.addEventListener('hashchange', checkHash);
    return () => window.removeEventListener('hashchange', checkHash);
  }, []);

  // Subscribe to items, shares, and activities in real-time
  useEffect(() => {
    if (authLoading) return;

    const unsubscribeItems = vaultService.subscribeItems(userId, (fetched) => {
      setItems(fetched);
    });

    const unsubscribeShares = vaultService.subscribeShares(userId, (fetchedShares) => {
      setShares(fetchedShares);
    });

    const unsubscribeActivities = vaultService.subscribeActivities(userId, (acts) => {
      setActivities(acts);
    });

    return () => {
      unsubscribeItems();
      unsubscribeShares();
      unsubscribeActivities();
    };
  }, [userId, authLoading]);

  // Global Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        const desktopInput = document.getElementById('vault-search-desktop') as HTMLInputElement | null;
        if (desktopInput && desktopInput.offsetParent !== null) {
          desktopInput.focus();
        } else {
          mobileSearchRef.current?.focus();
        }
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        setQuickAddOpen(true);
      }
      if (e.key === 'Escape') {
        setQuickAddOpen(false);
        setPreviewItemId(null);
        setNoteEditorOpen(false);
        setEditingMetadataItem(null);
        setSharingItem(null);
        setSettingsOpen(false);
        setAuthModalOpen(false);
        setSharedHashId(null);
        setMobileSidebarOpen(false);
        setActivityPanelOpen(false);
        setConfirmState(null);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Live derived preview item so edits/favorite/pin reflect immediately
  const previewItem = useMemo(
    () => (previewItemId ? items.find((i) => i.id === previewItemId) || null : null),
    [items, previewItemId]
  );

  // Active shares & trash counts
  const activeSharesCount = useMemo(() => {
    const now = Date.now();
    return shares.filter(
      (s) => !s.revokedAt && (!s.expiresAt || new Date(s.expiresAt).getTime() > now)
    ).length;
  }, [shares]);

  const trashCount = useMemo(() => items.filter((i) => i.trashedAt).length, [items]);

  // Compute Storage Usage
  const storageUsage: StorageUsage = useMemo(() => {
    let usedBytes = 0;
    let notes = 0;
    let docs = 0;
    let images = 0;
    let links = 0;

    items.forEach((item) => {
      if (item.trashedAt) return;
      if (item.sizeBytes) usedBytes += item.sizeBytes;
      if (item.category === 'note') notes++;
      else if (item.category === 'document') docs++;
      else if (item.category === 'image') images++;
      else if (item.category === 'link') links++;
    });

    return {
      usedBytes,
      maxBytes: 1024 * 1024 * 1024,
      itemCount: notes + docs + images + links,
      notesCount: notes,
      documentsCount: docs,
      imagesCount: images,
      linksCount: links
    };
  }, [items]);

  // Distinct tags for quick filter bar
  const allTags = useMemo(() => {
    const set = new Set<string>();
    items.forEach((i) => {
      if (!i.trashedAt && i.tags) {
        i.tags.forEach((t) => set.add(t));
      }
    });
    return Array.from(set).slice(0, 12);
  }, [items]);

  // Filtering and Sorting
  const filteredItems = useMemo(() => {
    if (currentSection === 'shared') return [];

    return items
      .filter((item) => {
        if (currentSection === 'trash') {
          if (!item.trashedAt) return false;
        } else {
          if (item.trashedAt) return false;
          if (currentSection === 'notes' && item.category !== 'note') return false;
          if (currentSection === 'documents' && item.category !== 'document') return false;
          if (currentSection === 'images' && item.category !== 'image') return false;
          if (currentSection === 'links' && item.category !== 'link') return false;
          if (currentSection === 'favorites' && !item.isFavorite) return false;
          if (currentSection === 'pinned' && !item.isPinned) return false;
        }

        if (activeTag && (!item.tags || !item.tags.includes(activeTag))) {
          return false;
        }

        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const matchTitle = item.title.toLowerCase().includes(q);
          const matchContent = item.content?.toLowerCase().includes(q);
          const matchUrl = item.url?.toLowerCase().includes(q);
          const matchFileName = item.originalFileName?.toLowerCase().includes(q);
          const matchTags = item.tags?.some((t) => t.toLowerCase().includes(q));
          return matchTitle || matchContent || matchUrl || matchFileName || matchTags;
        }

        return true;
      })
      .sort((a, b) => {
        if (currentSection !== 'trash') {
          if (a.isPinned && !b.isPinned) return -1;
          if (!a.isPinned && b.isPinned) return 1;
        }

        let valA: string | number = a.updatedAt;
        let valB: string | number = b.updatedAt;

        if (sortOption === 'dateCreated') {
          valA = a.createdAt;
          valB = b.createdAt;
        } else if (sortOption === 'title') {
          valA = a.title.toLowerCase();
          valB = b.title.toLowerCase();
        } else if (sortOption === 'size') {
          valA = a.sizeBytes || 0;
          valB = b.sizeBytes || 0;
        }

        if (valA < valB) return sortOrder === 'asc' ? -1 : 1;
        if (valA > valB) return sortOrder === 'asc' ? 1 : -1;
        return 0;
      });
  }, [items, currentSection, activeTag, searchQuery, sortOption, sortOrder]);

  // Filtered shares when in Shared Links view
  const filteredShares = useMemo(() => {
    if (!searchQuery.trim()) return shares;
    const q = searchQuery.toLowerCase();
    return shares.filter(
      (s) =>
        s.itemSnapshot?.title?.toLowerCase().includes(q) ||
        s.id.toLowerCase().includes(q)
    );
  }, [shares, searchQuery]);

  // Handlers
  const handleItemAdded = (newItem: VaultItem) => {
    setItems((prev) => [newItem, ...prev.filter((i) => i.id !== newItem.id)]);
  };

  const handleEditItem = (item: VaultItem) => {
    if (item.type === 'note') {
      setEditingNote(item);
      setNoteEditorOpen(true);
    } else {
      setEditingMetadataItem(item);
    }
  };

  const handleClearActivities = async () => {
    await vaultService.clearActivities(userId);
    setActivities([]);
  };

  const handleToggleFavorite = async (item: VaultItem) => {
    const nextFav = !item.isFavorite;
    const updated = { ...item, isFavorite: nextFav, updatedAt: new Date().toISOString() };
    setItems((prev) => prev.map((i) => (i.id === item.id ? updated : i)));
    try {
      await vaultService.saveItem(updated, true, { skipActivity: true });
      await vaultService.logActivity(
        userId,
        'favorite_toggle',
        item.title,
        item.category,
        nextFav ? 'Added to favorites' : 'Removed from favorites'
      );
    } catch {
      showToast('Could not update favorite status.', 'error');
    }
  };

  const handleTogglePin = async (item: VaultItem) => {
    const nextPin = !item.isPinned;
    const updated = { ...item, isPinned: nextPin, updatedAt: new Date().toISOString() };
    setItems((prev) => prev.map((i) => (i.id === item.id ? updated : i)));
    try {
      await vaultService.saveItem(updated, true, { skipActivity: true });
      await vaultService.logActivity(
        userId,
        'pin_toggle',
        item.title,
        item.category,
        nextPin ? 'Pinned to top of locker' : 'Unpinned from top'
      );
    } catch {
      showToast('Could not update pin status.', 'error');
    }
  };

  const handleTrashItem = async (item: VaultItem) => {
    try {
      await vaultService.trashItem(userId, item.id, item.title, item.category);
      setItems((prev) =>
        prev.map((i) => (i.id === item.id ? { ...i, trashedAt: new Date().toISOString() } : i))
      );
      showToast(`Moved "${item.title}" to Recently Deleted`);
    } catch {
      showToast('Failed to move item to trash.', 'error');
    }
  };

  const handleRestoreItem = async (item: VaultItem) => {
    try {
      await vaultService.restoreItem(userId, item.id, item.title, item.category);
      setItems((prev) =>
        prev.map((i) => (i.id === item.id ? { ...i, trashedAt: null } : i))
      );
      showToast(`Restored "${item.title}"`);
    } catch {
      showToast('Failed to restore item.', 'error');
    }
  };

  const handlePermanentDelete = (item: VaultItem) => {
    setConfirmState({
      title: 'Permanently Delete Item',
      message: `Permanently delete "${item.title}"? Any attached file storage will also be removed and this cannot be undone.`,
      confirmLabel: 'Delete Permanently',
      destructive: true,
      onConfirm: async () => {
        setConfirmState(null);
        try {
          await vaultService.permanentDeleteItem(userId, item);
          setItems((prev) => prev.filter((i) => i.id !== item.id));
          showToast(`Permanently deleted "${item.title}"`);
        } catch {
          showToast('Failed to permanently delete item.', 'error');
        }
      }
    });
  };

  const handleEmptyTrash = () => {
    const trashed = items.filter((i) => i.trashedAt);
    if (trashed.length === 0) return;

    setConfirmState({
      title: 'Empty Recently Deleted',
      message: `Permanently purge all ${trashed.length} item${trashed.length === 1 ? '' : 's'} in Recently Deleted? This action cannot be undone.`,
      confirmLabel: `Purge ${trashed.length} Item${trashed.length === 1 ? '' : 's'}`,
      destructive: true,
      onConfirm: async () => {
        setConfirmState(null);
        try {
          for (const item of trashed) {
            await vaultService.permanentDeleteItem(userId, item);
          }
          setItems((prev) => prev.filter((i) => !i.trashedAt));
          showToast('Recently Deleted emptied');
        } catch {
          showToast('Some items could not be purged.', 'error');
        }
      }
    });
  };

  const handleRevokeShare = async (share: ShareLink) => {
    try {
      await vaultService.revokeShareLink(userId, share.id, share.itemSnapshot?.title);
      setShares((prev) =>
        prev.map((s) => (s.id === share.id ? { ...s, revokedAt: new Date().toISOString() } : s))
      );
      showToast('Share link revoked');
    } catch {
      showToast('Failed to revoke share link.', 'error');
    }
  };

  const handleRemoveShareRecord = async (share: ShareLink) => {
    try {
      await vaultService.deleteShareLinkRecord(userId, share.id);
      setShares((prev) => prev.filter((s) => s.id !== share.id));
      showToast('Share record removed');
    } catch {
      showToast('Failed to remove share record.', 'error');
    }
  };

  // Drag-and-drop global ingestion handler
  const handleGlobalDrop = async (file: File) => {
    try {
      const res = await vaultService.uploadFile(userId, file);
      const cat = detectCategory(file.type, file.name);
      const newItem: VaultItem = {
        id: `item_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        ownerUid: userId,
        type: 'file',
        category: cat,
        title: file.name.substring(0, 200),
        originalFileName: file.name,
        mimeType: file.type || 'application/octet-stream',
        sizeBytes: file.size,
        storagePath: res.storagePath,
        downloadUrl: res.downloadUrl,
        storageBackend: res.storageBackend,
        ...(res.blobId ? { blobId: res.blobId } : {}),
        tags: ['uploaded', cat],
        isFavorite: false,
        isPinned: false,
        trashedAt: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        schemaVersion: 1
      };
      await vaultService.saveItem(newItem);
      handleItemAdded(newItem);
      showToast(`Saved "${file.name}" to PocketVault`);
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : 'Upload failed', 'error');
    }
  };

  const focusMobileSearch = () => {
    mobileSearchRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setTimeout(() => mobileSearchRef.current?.focus(), 150);
  };

  return (
    <div className="min-h-screen bg-[#0B0F19] text-slate-100 flex flex-col">
      <DropZoneOverlay onFileDrop={handleGlobalDrop} />

      <Navbar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        onOpenQuickAdd={() => setQuickAddOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenAuth={() => setAuthModalOpen(true)}
        onOpenActivityLog={() => setActivityPanelOpen(true)}
        onToggleMobileSidebar={() => setMobileSidebarOpen(!mobileSidebarOpen)}
        onFocusMobileSearch={focusMobileSearch}
        onGoHome={() => {
          setCurrentSection('all');
          setActiveTag(null);
          setSearchQuery('');
        }}
      />

      <div className="flex-1 flex w-full">
        <Sidebar
          currentSection={currentSection}
          onSelectSection={(sec) => {
            if (sec === 'settings') {
              setSettingsOpen(true);
            } else if (sec === 'activity') {
              setActivityPanelOpen(true);
            } else {
              setCurrentSection(sec);
            }
          }}
          storageUsage={storageUsage}
          activeSharesCount={activeSharesCount}
          trashCount={trashCount}
          isOpenMobile={mobileSidebarOpen}
          onCloseMobile={() => setMobileSidebarOpen(false)}
        />

        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full space-y-5 sm:space-y-6">
          {/* Mobile Search & View Switcher Strip (< md) */}
          <div className="md:hidden flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
              <input
                ref={mobileSearchRef}
                id="vault-search-mobile"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search items, notes, tags..."
                className="w-full rounded-xl border border-slate-800 bg-[#111827] pl-9 pr-8 py-2.5 text-xs text-slate-200 placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-white"
                  aria-label="Clear search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {currentSection !== 'shared' && currentSection !== 'trash' && (
              <div className="flex items-center p-0.5 rounded-xl border border-slate-800 bg-[#111827] shrink-0">
                <button
                  onClick={() => setViewMode('grid')}
                  className={`p-2 rounded-lg transition-colors ${
                    viewMode === 'grid' ? 'bg-indigo-600/20 text-indigo-400' : 'text-slate-400 hover:text-slate-200'
                  }`}
                  aria-label="Grid View"
                >
                  <LayoutGrid className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setViewMode('list')}
                  className={`p-2 rounded-lg transition-colors ${
                    viewMode === 'list' ? 'bg-indigo-600/20 text-indigo-400' : 'text-slate-400 hover:text-slate-200'
                  }`}
                  aria-label="List View"
                >
                  <List className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          {/* Section Banner & Controls */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800/80 pb-4">
            <div>
              <div className="flex items-center gap-2 text-xs font-mono text-indigo-400 uppercase tracking-wider mb-1">
                <span>Vault</span>
                <span>/</span>
                <span>{currentSection}</span>
              </div>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
                {currentSection === 'all' && 'All Locker Items'}
                {currentSection === 'notes' && 'Text & Markdown Notes'}
                {currentSection === 'documents' && 'Documents & Sheets'}
                {currentSection === 'images' && 'Image Locker'}
                {currentSection === 'links' && 'Saved Web Links'}
                {currentSection === 'favorites' && 'Favorite Items'}
                {currentSection === 'pinned' && 'Pinned Items'}
                {currentSection === 'shared' && 'Controlled Share Links'}
                {currentSection === 'trash' && 'Recently Deleted'}
              </h1>
            </div>

            {/* Filter and Sorting Toolbar */}
            {currentSection !== 'shared' && (
              <div className="flex items-center gap-2 text-xs flex-wrap">
                {currentSection === 'trash' ? (
                  <button
                    onClick={handleEmptyTrash}
                    disabled={trashCount === 0}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-rose-500/30 bg-rose-950/20 text-rose-300 hover:bg-rose-950/40 disabled:opacity-40 transition-colors font-medium min-h-[38px]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Empty Trash</span>
                  </button>
                ) : (
                  <>
                    <div className="flex items-center rounded-lg border border-slate-800 bg-[#111827] px-2.5 py-1.5 text-slate-300 min-h-[36px]">
                      <ArrowUpDown className="w-3.5 h-3.5 mr-2 text-slate-500" />
                      <select
                        value={sortOption}
                        onChange={(e) => setSortOption(e.target.value as SortOption)}
                        className="bg-transparent border-none text-xs text-slate-200 focus:outline-none cursor-pointer"
                        aria-label="Sort items by"
                      >
                        <option value="dateModified" className="bg-[#111827]">Last Modified</option>
                        <option value="dateCreated" className="bg-[#111827]">Date Created</option>
                        <option value="title" className="bg-[#111827]">Title</option>
                        <option value="size" className="bg-[#111827]">File Size</option>
                      </select>
                    </div>

                    <button
                      onClick={() => setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-800 bg-[#111827] text-slate-400 hover:text-white min-h-[36px]"
                      title={`Sort: ${sortOrder === 'asc' ? 'Ascending' : 'Descending'}`}
                    >
                      <span className="font-mono text-xs">{sortOrder.toUpperCase()}</span>
                    </button>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Quick Tag Filter Bar */}
          {allTags.length > 0 && currentSection !== 'trash' && currentSection !== 'shared' && (
            <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
              <span className="text-slate-500 text-[11px] font-mono shrink-0">Tags:</span>
              <button
                onClick={() => setActiveTag(null)}
                className={`px-2.5 py-1.5 rounded-md text-xs transition-colors shrink-0 ${
                  activeTag === null
                    ? 'bg-indigo-600/20 text-indigo-300 font-semibold border border-indigo-500/30'
                    : 'text-slate-400 hover:text-slate-200 bg-slate-900 border border-slate-800'
                }`}
              >
                All
              </button>
              {allTags.map((tag) => (
                <button
                  key={tag}
                  onClick={() => setActiveTag(activeTag === tag ? null : tag)}
                  className={`px-2.5 py-1.5 rounded-md text-xs transition-colors shrink-0 ${
                    activeTag === tag
                      ? 'bg-indigo-600/20 text-indigo-300 font-semibold border border-indigo-500/30'
                      : 'text-slate-400 hover:text-slate-200 bg-slate-900 border border-slate-800'
                  }`}
                >
                  #{tag}
                </button>
              ))}
            </div>
          )}

          {/* Main Workspace Content */}
          {currentSection === 'shared' ? (
            <SharedLinksView
              shares={filteredShares}
              onRevokeShare={handleRevokeShare}
              onRemoveShareRecord={handleRemoveShareRecord}
              onPreviewShare={(shareId) => setSharedHashId(shareId)}
            />
          ) : filteredItems.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-800/80 bg-[#111827]/30 p-8 sm:p-12 text-center space-y-4 my-6">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-indigo-600/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400">
                <Inbox className="w-7 h-7" />
              </div>
              <div className="max-w-sm mx-auto space-y-1">
                <h3 className="text-base font-semibold text-white">No items found</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  {searchQuery
                    ? `No vault items match "${searchQuery}". Try clearing filters.`
                    : currentSection === 'trash'
                    ? 'Recently Deleted is empty.'
                    : 'Save small documents, markdown notes, code snippets, links, or images in seconds.'}
                </p>
              </div>

              {currentSection !== 'trash' && (
                <div className="pt-2 flex flex-wrap justify-center gap-3">
                  <button
                    onClick={() => setQuickAddOpen(true)}
                    className="flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-500 transition-colors min-h-[40px]"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Quick Add Item</span>
                  </button>
                  {(searchQuery || activeTag) && (
                    <button
                      onClick={() => { setSearchQuery(''); setActiveTag(null); }}
                      className="rounded-lg border border-slate-800 bg-slate-900 px-3.5 py-2.5 text-xs text-slate-400 hover:text-white min-h-[40px]"
                    >
                      Clear Filters
                    </button>
                  )}
                </div>
              )}
            </div>
          ) : currentSection === 'trash' ? (
            <div className="space-y-2">
              {filteredItems.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 rounded-lg border border-slate-800 bg-[#111827]/70"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-white truncate">{item.title}</p>
                    <p className="text-[11px] font-mono text-slate-500 mt-0.5">
                      Deleted on {new Date(item.trashedAt!).toLocaleDateString()}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => handleRestoreItem(item)}
                      className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-indigo-600/20 text-indigo-300 hover:bg-indigo-600/30 text-xs font-medium min-h-[38px]"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Restore</span>
                    </button>
                    <button
                      onClick={() => handlePermanentDelete(item)}
                      className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-rose-500/30 text-rose-400 hover:bg-rose-950/40 text-xs font-medium min-h-[38px]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Purge</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : viewMode === 'grid' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {filteredItems.map((item) => (
                <ItemCard
                  key={item.id}
                  item={item}
                  onPreview={(i) => setPreviewItemId(i.id)}
                  onToggleFavorite={handleToggleFavorite}
                  onTogglePin={handleTogglePin}
                  onEdit={handleEditItem}
                  onShare={(i) => setSharingItem(i)}
                  onTrash={handleTrashItem}
                />
              ))}
            </div>
          ) : (
            <div className="space-y-2">
              {filteredItems.map((item) => (
                <ItemListItem
                  key={item.id}
                  item={item}
                  onPreview={(i) => setPreviewItemId(i.id)}
                  onToggleFavorite={handleToggleFavorite}
                  onTogglePin={handleTogglePin}
                  onEdit={handleEditItem}
                  onShare={(i) => setSharingItem(i)}
                  onTrash={handleTrashItem}
                />
              ))}
            </div>
          )}
        </main>
      </div>

      {/* Offline Connectivity Toast */}
      <OfflineIndicator />

      {/* In-app Toast Notification */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-4 right-4 z-[70] flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-medium shadow-2xl backdrop-blur-md animate-in fade-in slide-in-from-bottom-2 duration-150 max-w-[90vw] ${
            toast.type === 'error'
              ? 'border-rose-500/40 bg-rose-950/90 text-rose-200'
              : 'border-emerald-500/40 bg-emerald-950/90 text-emerald-200'
          }`}
        >
          {toast.type === 'error' ? (
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          )}
          <span className="truncate">{toast.message}</span>
        </div>
      )}

      {/* Modals & Drawers */}
      <QuickAddModal
        isOpen={quickAddOpen}
        onClose={() => setQuickAddOpen(false)}
        onItemAdded={handleItemAdded}
      />

      <ItemPreviewModal
        item={previewItem}
        onClose={() => setPreviewItemId(null)}
        onEdit={handleEditItem}
        onShare={(i) => setSharingItem(i)}
        onTrash={handleTrashItem}
        onToggleFavorite={handleToggleFavorite}
        onTogglePin={handleTogglePin}
      />

      <NoteEditorModal
        item={editingNote}
        isOpen={noteEditorOpen}
        onClose={() => {
          setNoteEditorOpen(false);
          setEditingNote(null);
        }}
        onSaveSuccess={handleItemAdded}
        onTrash={handleTrashItem}
      />

      <ItemEditModal
        item={editingMetadataItem}
        isOpen={!!editingMetadataItem}
        onClose={() => setEditingMetadataItem(null)}
        onSaveSuccess={(saved) => {
          handleItemAdded(saved);
          showToast(`Updated "${saved.title}"`);
        }}
      />

      <ShareModal
        item={sharingItem}
        isOpen={!!sharingItem}
        onClose={() => setSharingItem(null)}
        onPreviewShare={(shareId) => setSharedHashId(shareId)}
      />

      <SharedViewModal
        shareId={sharedHashId}
        onClose={() => {
          setSharedHashId(null);
          if (window.location.hash.startsWith('#share=')) {
            window.location.hash = '';
          }
        }}
      />

      <SettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        items={items}
        storageUsage={storageUsage}
        onOpenAuth={() => setAuthModalOpen(true)}
      />

      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
      />

      <ActivityLogPanel
        isOpen={activityPanelOpen}
        onClose={() => setActivityPanelOpen(false)}
        activities={activities}
        onClearHistory={handleClearActivities}
      />

      <ConfirmDialog
        isOpen={!!confirmState}
        title={confirmState?.title || ''}
        message={confirmState?.message || ''}
        confirmLabel={confirmState?.confirmLabel}
        destructive={confirmState?.destructive}
        onConfirm={() => confirmState?.onConfirm()}
        onCancel={() => setConfirmState(null)}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <MainVaultApp />
      </AuthProvider>
      <Analytics />
    </ErrorBoundary>
  );
}
