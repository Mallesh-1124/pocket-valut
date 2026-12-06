/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import {
  FolderLock,
  Plus,
  Search,
  LayoutGrid,
  List,
  SlidersHorizontal,
  ArrowUpDown,
  FileText,
  FileSpreadsheet,
  Image as ImageIcon,
  Link as LinkIcon,
  Trash2,
  RefreshCw,
  HardDrive,
  Sparkles,
  Inbox
} from 'lucide-react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import {
  VaultItem,
  NavSection,
  ViewMode,
  SortOption,
  SortOrder,
  StorageUsage
} from './types';
import { vaultService, MAX_FILE_SIZE_BYTES } from './services/vaultService';
import { Navbar } from './components/Navbar';
import { Sidebar } from './components/Sidebar';
import { ItemCard } from './components/ItemCard';
import { ItemListItem } from './components/ItemListItem';
import { QuickAddModal } from './components/QuickAddModal';
import { DropZoneOverlay } from './components/DropZoneOverlay';
import { ItemPreviewModal } from './components/ItemPreviewModal';
import { NoteEditorModal } from './components/NoteEditorModal';
import { ShareModal } from './components/ShareModal';
import { SharedViewModal } from './components/SharedViewModal';
import { SettingsModal } from './components/SettingsModal';
import { AuthModal } from './components/AuthModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import { ActivityLogPanel } from './components/ActivityLogPanel';
import { ActivityLogEntry } from './types';

function MainVaultApp() {
  const { currentUser, isGuest, loading: authLoading } = useAuth();
  const userId = currentUser?.uid || (isGuest ? 'guest-user' : '');

  // Main state
  const [items, setItems] = useState<VaultItem[]>([]);
  const [currentSection, setCurrentSection] = useState<NavSection>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [sortOption, setSortOption] = useState<SortOption>('dateModified');
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc');
  const [activeTag, setActiveTag] = useState<string | null>(null);

  // Modals state
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [previewItem, setPreviewItem] = useState<VaultItem | null>(null);
  const [editingNote, setEditingNote] = useState<VaultItem | null>(null);
  const [noteEditorOpen, setNoteEditorOpen] = useState(false);
  const [sharingItem, setSharingItem] = useState<VaultItem | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [activityPanelOpen, setActivityPanelOpen] = useState(false);
  const [activities, setActivities] = useState<ActivityLogEntry[]>([]);

  // Shared Link Hash state (for recipients)
  const [sharedHashId, setSharedHashId] = useState<string | null>(null);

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

  // Subscribe to items and activities in real-time
  useEffect(() => {
    if (authLoading) return;

    const unsubscribeItems = vaultService.subscribeItems(
      userId || 'guest-user',
      (fetched) => {
        setItems(fetched);
      }
    );

    const unsubscribeActivities = vaultService.subscribeActivities(
      userId || 'guest-user',
      (acts) => {
        setActivities(acts);
      }
    );

    return () => {
      unsubscribeItems();
      unsubscribeActivities();
    };
  }, [userId, authLoading]);

  // Global Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ctrl+K or Cmd+K or /
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        const searchInput = document.querySelector('input[type="text"]') as HTMLInputElement;
        searchInput?.focus();
      }
      // Ctrl+N for quick add
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        setQuickAddOpen(true);
      }
      // Escape closes modals
      if (e.key === 'Escape') {
        setQuickAddOpen(false);
        setPreviewItem(null);
        setNoteEditorOpen(false);
        setSharingItem(null);
        setSettingsOpen(false);
        setAuthModalOpen(false);
        setSharedHashId(null);
        setMobileSidebarOpen(false);
        setActivityPanelOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Compute Storage Usage
  const storageUsage: StorageUsage = useMemo(() => {
    let usedBytes = 0;
    let notes = 0;
    let docs = 0;
    let images = 0;
    let links = 0;

    items.forEach((item) => {
      if (item.trashedAt) return; // skip trashed from active stats
      if (item.sizeBytes) usedBytes += item.sizeBytes;
      if (item.category === 'note') notes++;
      else if (item.category === 'document') docs++;
      else if (item.category === 'image') images++;
      else if (item.category === 'link') links++;
    });

    return {
      usedBytes,
      maxBytes: 1024 * 1024 * 1024, // 1 GiB soft metric
      itemCount: notes + docs + images + links,
      notesCount: notes,
      documentsCount: docs,
      imagesCount: images,
      linksCount: links
    };
  }, [items]);

  // Extract all distinct tags for quick filter chips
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
    return items
      .filter((item) => {
        // Section filter
        if (currentSection === 'trash') {
          if (!item.trashedAt) return false;
        } else {
          if (item.trashedAt) return false; // hide trashed items in normal views

          if (currentSection === 'notes' && item.category !== 'note') return false;
          if (currentSection === 'documents' && item.category !== 'document') return false;
          if (currentSection === 'images' && item.category !== 'image') return false;
          if (currentSection === 'links' && item.category !== 'link') return false;
          if (currentSection === 'favorites' && !item.isFavorite) return false;
          if (currentSection === 'pinned' && !item.isPinned) return false;
        }

        // Tag filter
        if (activeTag && (!item.tags || !item.tags.includes(activeTag))) {
          return false;
        }

        // Search query filter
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
        // Pinned items bubble to top in normal list
        if (currentSection !== 'trash') {
          if (a.isPinned && !b.isPinned) return -1;
          if (!a.isPinned && b.isPinned) return 1;
        }

        let valA: any = a.updatedAt;
        let valB: any = b.updatedAt;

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

  // Handlers
  const handleItemAdded = (newItem: VaultItem) => {
    setItems((prev) => [newItem, ...prev.filter((i) => i.id !== newItem.id)]);
  };

  const handleClearActivities = async () => {
    await vaultService.clearActivities(userId || 'guest-user');
    setActivities([]);
  };

  const handleToggleFavorite = async (item: VaultItem) => {
    const nextFav = !item.isFavorite;
    const updated = { ...item, isFavorite: nextFav };
    setItems((prev) => prev.map((i) => (i.id === item.id ? updated : i)));
    await vaultService.saveItem(updated);
    await vaultService.logActivity(
      userId || 'guest-user',
      'favorite_toggle',
      item.title,
      item.category,
      nextFav ? 'Added to favorites' : 'Removed from favorites'
    );
  };

  const handleTogglePin = async (item: VaultItem) => {
    const nextPin = !item.isPinned;
    const updated = { ...item, isPinned: nextPin };
    setItems((prev) => prev.map((i) => (i.id === item.id ? updated : i)));
    await vaultService.saveItem(updated);
    await vaultService.logActivity(
      userId || 'guest-user',
      'pin_toggle',
      item.title,
      item.category,
      nextPin ? 'Pinned to top of locker' : 'Unpinned from top'
    );
  };

  const handleTrashItem = async (item: VaultItem) => {
    await vaultService.trashItem(userId || 'guest-user', item.id, item.title, item.category);
    setItems((prev) =>
      prev.map((i) => (i.id === item.id ? { ...i, trashedAt: new Date().toISOString() } : i))
    );
  };

  const handleRestoreItem = async (item: VaultItem) => {
    await vaultService.restoreItem(userId || 'guest-user', item.id, item.title, item.category);
    setItems((prev) =>
      prev.map((i) => (i.id === item.id ? { ...i, trashedAt: null } : i))
    );
  };

  const handlePermanentDelete = async (item: VaultItem) => {
    const confirmed = window.confirm(
      `Permanently delete "${item.title}"? This will delete binary storage and cannot be restored.`
    );
    if (!confirmed) return;

    await vaultService.permanentDeleteItem(userId || 'guest-user', item);
    setItems((prev) => prev.filter((i) => i.id !== item.id));
  };

  const handleEmptyTrash = async () => {
    const trashed = items.filter((i) => i.trashedAt);
    if (trashed.length === 0) return;
    const confirmed = window.confirm(`Permanently purge all ${trashed.length} items in Recently Deleted?`);
    if (!confirmed) return;

    for (const item of trashed) {
      await vaultService.permanentDeleteItem(userId || 'guest-user', item);
    }
    setItems((prev) => prev.filter((i) => !i.trashedAt));
  };

  // Drag-and-drop global ingestion handler
  const handleGlobalDrop = async (file: File) => {
    try {
      const res = await vaultService.uploadFile(userId || 'guest-user', file);
      const cat = file.type.startsWith('image/') ? 'image' : 'document';
      const newItem: VaultItem = {
        id: `item_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        ownerUid: userId || 'guest-user',
        type: 'file',
        category: cat,
        title: file.name,
        originalFileName: file.name,
        mimeType: file.type || 'application/octet-stream',
        sizeBytes: file.size,
        storagePath: res.storagePath,
        downloadUrl: res.downloadUrl,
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
    } catch (e: unknown) {
      alert(e instanceof Error ? e.message : 'Upload failed');
    }
  };

  return (
    <div className="min-h-screen bg-[#0B0F19] text-slate-100 flex flex-col">
      {/* Global Drag-and-drop ingestion overlay */}
      <DropZoneOverlay onFileDrop={handleGlobalDrop} />

      {/* Top Bar Contract (Wordmark, Search, Actions, Profile) */}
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
      />

      <div className="flex-1 flex w-full">
        {/* Left Navigation Sidebar */}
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
          isOpenMobile={mobileSidebarOpen}
          onCloseMobile={() => setMobileSidebarOpen(false)}
        />

        {/* Main Content Workspace */}
        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full space-y-6">
          
          {/* Section Banner & Controls */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800/80 pb-4">
            <div>
              <div className="flex items-center gap-2 text-xs font-mono text-indigo-400 uppercase tracking-wider mb-1">
                <span>Vault</span>
                <span>/</span>
                <span>{currentSection}</span>
              </div>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white capitalize">
                {currentSection === 'all' && 'All Locker Items'}
                {currentSection === 'notes' && 'Text & Markdown Notes'}
                {currentSection === 'documents' && 'Documents & Sheets'}
                {currentSection === 'images' && 'Image Locker'}
                {currentSection === 'links' && 'Saved Web Links'}
                {currentSection === 'favorites' && 'Favorite Items'}
                {currentSection === 'pinned' && 'Pinned Items'}
                {currentSection === 'shared' && 'Active Shared Links'}
                {currentSection === 'trash' && 'Recently Deleted'}
              </h1>
            </div>

            {/* Filter and Sorting Toolbar */}
            <div className="flex items-center gap-2 text-xs flex-wrap">
              {currentSection === 'trash' ? (
                <button
                  onClick={handleEmptyTrash}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-rose-500/30 bg-rose-950/20 text-rose-300 hover:bg-rose-950/40 transition-colors font-medium"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Empty Trash</span>
                </button>
              ) : (
                <>
                  {/* Sorting dropdown */}
                  <div className="flex items-center rounded-lg border border-slate-800 bg-[#111827] px-2.5 py-1.5 text-slate-300">
                    <ArrowUpDown className="w-3.5 h-3.5 mr-2 text-slate-500" />
                    <select
                      value={sortOption}
                      onChange={(e) => setSortOption(e.target.value as SortOption)}
                      className="bg-transparent border-none text-xs text-slate-200 focus:outline-none cursor-pointer"
                    >
                      <option value="dateModified" className="bg-[#111827]">Last Modified</option>
                      <option value="dateCreated" className="bg-[#111827]">Date Created</option>
                      <option value="title" className="bg-[#111827]">Title</option>
                      <option value="size" className="bg-[#111827]">File Size</option>
                    </select>
                  </div>

                  <button
                    onClick={() => setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')}
                    className="p-1.5 rounded-lg border border-slate-800 bg-[#111827] text-slate-400 hover:text-white"
                    title={`Sort: ${sortOrder === 'asc' ? 'Ascending' : 'Descending'}`}
                  >
                    <span className="font-mono text-xs">{sortOrder.toUpperCase()}</span>
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Quick Tag Filter Bar */}
          {allTags.length > 0 && currentSection !== 'trash' && (
            <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
              <span className="text-slate-500 text-[11px] font-mono shrink-0">Tags:</span>
              <button
                onClick={() => setActiveTag(null)}
                className={`px-2.5 py-1 rounded-md text-xs transition-colors shrink-0 ${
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
                  className={`px-2.5 py-1 rounded-md text-xs transition-colors shrink-0 ${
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

          {/* Items Collection Grid or List */}
          {filteredItems.length === 0 ? (
            /* Empty State */
            <div className="rounded-2xl border border-dashed border-slate-800/80 bg-[#111827]/30 p-12 text-center space-y-4 my-8">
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
                <div className="pt-2 flex justify-center gap-3">
                  <button
                    onClick={() => setQuickAddOpen(true)}
                    className="flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Quick Add First Item</span>
                  </button>
                  {searchQuery && (
                    <button
                      onClick={() => { setSearchQuery(''); setActiveTag(null); }}
                      className="rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-xs text-slate-400 hover:text-white"
                    >
                      Clear Search Filter
                    </button>
                  )}
                </div>
              )}
            </div>
          ) : currentSection === 'trash' ? (
            /* Trash Bin View with Restore & Purge controls */
            <div className="space-y-2">
              {filteredItems.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-4 px-4 py-3 rounded-lg border border-slate-800 bg-[#111827]/70"
                >
                  <div className="truncate">
                    <p className="text-xs font-semibold text-white truncate">{item.title}</p>
                    <p className="text-[11px] font-mono text-slate-500 mt-0.5">
                      Deleted on {new Date(item.trashedAt!).toLocaleDateString()}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => handleRestoreItem(item)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600/20 text-indigo-300 hover:bg-indigo-600/30 text-xs font-medium"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Restore</span>
                    </button>
                    <button
                      onClick={() => handlePermanentDelete(item)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-rose-500/30 text-rose-400 hover:bg-rose-950/40 text-xs font-medium"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Purge</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : viewMode === 'grid' ? (
            /* Grid View */
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {filteredItems.map((item) => (
                <ItemCard
                  key={item.id}
                  item={item}
                  onPreview={(i) => setPreviewItem(i)}
                  onToggleFavorite={handleToggleFavorite}
                  onTogglePin={handleTogglePin}
                  onEdit={(i) => {
                    setEditingNote(i);
                    setNoteEditorOpen(true);
                  }}
                  onShare={(i) => setSharingItem(i)}
                  onTrash={handleTrashItem}
                />
              ))}
            </div>
          ) : (
            /* List View */
            <div className="space-y-2">
              {filteredItems.map((item) => (
                <ItemListItem
                  key={item.id}
                  item={item}
                  onPreview={(i) => setPreviewItem(i)}
                  onToggleFavorite={handleToggleFavorite}
                  onTogglePin={handleTogglePin}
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

      {/* Modals & Drawers */}
      <QuickAddModal
        isOpen={quickAddOpen}
        onClose={() => setQuickAddOpen(false)}
        onItemAdded={handleItemAdded}
      />

      <ItemPreviewModal
        item={previewItem}
        onClose={() => setPreviewItem(null)}
        onEditNote={(i) => {
          setEditingNote(i);
          setNoteEditorOpen(true);
        }}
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

      <ShareModal
        item={sharingItem}
        isOpen={!!sharingItem}
        onClose={() => setSharingItem(null)}
      />

      <SharedViewModal
        shareId={sharedHashId}
        onClose={() => {
          setSharedHashId(null);
          window.location.hash = '';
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
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <MainVaultApp />
    </AuthProvider>
  );
}
