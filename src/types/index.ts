export type ItemType = 'note' | 'file' | 'link';
export type ItemCategory = 'note' | 'document' | 'image' | 'video' | 'link';
export type StorageBackend = 'storage' | 'firestore' | 'local';

export interface VaultItem {
  id: string;
  ownerUid: string;
  type: ItemType;
  category: ItemCategory;
  title: string;
  content?: string;
  url?: string;
  originalFileName?: string;
  mimeType?: string;
  sizeBytes?: number;
  storagePath?: string;
  downloadUrl?: string;
  storageBackend?: StorageBackend;
  blobId?: string;
  tags: string[];
  isFavorite: boolean;
  isPinned: boolean;
  trashedAt: string | null;
  createdAt: string;
  updatedAt: string;
  schemaVersion: number;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
  storageUsedBytes: number;
  itemCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface ShareLink {
  id: string;
  ownerUid: string;
  itemId: string;
  token: string;
  permission: 'view' | 'download';
  createdAt: string;
  expiresAt: string | null;
  expiresAtTs?: unknown;
  revokedAt: string | null;
  accessCount: number;
  itemSnapshot?: Partial<VaultItem>;
}

export type ActivityAction =
  | 'upload_file'
  | 'create_note'
  | 'edit_note'
  | 'edit_item'
  | 'save_link'
  | 'trash_item'
  | 'restore_item'
  | 'delete_permanent'
  | 'create_share'
  | 'revoke_share'
  | 'favorite_toggle'
  | 'pin_toggle';

export interface ActivityLogEntry {
  id: string;
  ownerUid: string;
  action: ActivityAction;
  itemTitle: string;
  itemCategory: ItemCategory;
  details?: string;
  timestamp: string;
}

export type ViewMode = 'grid' | 'list';
export type SortOption = 'dateModified' | 'dateCreated' | 'title' | 'size';
export type SortOrder = 'asc' | 'desc';

export type NavSection = 
  | 'all' 
  | 'notes' 
  | 'images' 
  | 'videos' 
  | 'documents' 
  | 'links' 
  | 'favorites' 
  | 'pinned' 
  | 'shared' 
  | 'trash' 
  | 'activity'
  | 'settings';

export interface StorageUsage {
  usedBytes: number;
  activeBytes: number;
  trashedBytes: number;
  availableBytes: number;
  maxBytes: number;
  maxFileSizeBytes: number;
  itemCount: number;
  trashedCount: number;
  notesCount: number;
  documentsCount: number;
  imagesCount: number;
  videosCount: number;
  linksCount: number;
}
