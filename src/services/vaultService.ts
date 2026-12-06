import {
  collection,
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  getDocs,
  getDoc,
  query,
  where,
  orderBy,
  onSnapshot
} from 'firebase/firestore';
import {
  ref,
  uploadBytesResumable,
  getDownloadURL,
  deleteObject
} from 'firebase/storage';
import { db, storage, handleFirestoreError, OperationType } from './firebase';
import { localVault } from './localVault';
import { VaultItem, ShareLink, ItemType, ItemCategory, ActivityLogEntry, ActivityAction } from '../types';

export const MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024; // 25 MiB = 26,214,400 bytes

// Prohibited extensions and MIME types
const PROHIBITED_EXTENSIONS = [
  'exe', 'bat', 'cmd', 'sh', 'bash', 'msi', 'bin', 'com',
  'html', 'htm', 'js', 'mjs', 'cjs', 'jsx', 'ts', 'tsx',
  'svg', 'vbs', 'scr', 'apk', 'jar'
];

const PROHIBITED_MIME_TYPES = [
  'text/html',
  'application/javascript',
  'application/x-javascript',
  'text/javascript',
  'image/svg+xml',
  'application/x-msdownload',
  'application/x-sh'
];

export function validateFileToUpload(file: File): { valid: boolean; error?: string } {
  // 1. Size check
  if (file.size > MAX_FILE_SIZE_BYTES) {
    return {
      valid: false,
      error: `File size exceeds the 25 MiB limit (${(file.size / (1024 * 1024)).toFixed(2)} MiB)`
    };
  }

  // 2. Extension check
  const parts = file.name.split('.');
  const ext = parts.length > 1 ? parts.pop()?.toLowerCase() || '' : '';
  if (PROHIBITED_EXTENSIONS.includes(ext)) {
    return {
      valid: false,
      error: `File type .${ext} is restricted for security. Executable, script, HTML, and SVG uploads are not allowed.`
    };
  }

  // 3. MIME type check
  if (PROHIBITED_MIME_TYPES.includes(file.type)) {
    return {
      valid: false,
      error: `File MIME type (${file.type}) is restricted.`
    };
  }

  return { valid: true };
}

export function sanitizeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, '_').substring(0, 100);
}

export function detectCategory(mimeType?: string, fileName?: string): ItemCategory {
  if (!mimeType && !fileName) return 'note';
  const m = (mimeType || '').toLowerCase();
  const f = (fileName || '').toLowerCase();

  if (m.startsWith('image/')) return 'image';
  if (
    m.includes('pdf') ||
    m.includes('document') ||
    m.includes('text/') ||
    m.includes('sheet') ||
    m.includes('presentation') ||
    f.endsWith('.pdf') ||
    f.endsWith('.txt') ||
    f.endsWith('.csv') ||
    f.endsWith('.docx') ||
    f.endsWith('.xlsx') ||
    f.endsWith('.pptx') ||
    f.endsWith('.md')
  ) {
    return 'document';
  }
  return 'document';
}

export const vaultService = {
  // Listen to items for a user
  subscribeItems(
    userId: string,
    onUpdate: (items: VaultItem[]) => void,
    onError?: (error: Error) => void
  ): () => void {
    if (!userId || userId === 'guest-user') {
      const items = localVault.getItems(userId || 'guest-user');
      onUpdate(items);
      return () => {};
    }

    try {
      const itemsCol = collection(db, 'users', userId, 'items');
      const unsubscribe = onSnapshot(
        itemsCol,
        (snapshot) => {
          const list: VaultItem[] = [];
          snapshot.forEach((docSnap) => {
            list.push(docSnap.data() as VaultItem);
          });
          // Also sync to local cache
          localVault.saveItems(userId, list);
          onUpdate(list);
        },
        (error) => {
          console.warn('Firestore subscription fallback to local cache:', error.message);
          const cached = localVault.getItems(userId);
          onUpdate(cached);
          if (onError) onError(error);
        }
      );
      return unsubscribe;
    } catch {
      const cached = localVault.getItems(userId);
      onUpdate(cached);
      return () => {};
    }
  },

  // Save or create an item
  async saveItem(item: VaultItem, isEdit = false): Promise<VaultItem> {
    const isGuest = !item.ownerUid || item.ownerUid === 'guest-user';
    const action: ActivityAction = item.type === 'note' 
      ? (isEdit ? 'edit_note' : 'create_note')
      : item.type === 'link' 
      ? 'save_link' 
      : 'upload_file';

    if (isGuest) {
      const items = localVault.getItems(item.ownerUid || 'guest-user');
      const index = items.findIndex((i) => i.id === item.id);
      if (index >= 0) {
        items[index] = { ...item, updatedAt: new Date().toISOString() };
      } else {
        items.unshift(item);
      }
      localVault.saveItems(item.ownerUid || 'guest-user', items);
      await this.logActivity(
        item.ownerUid || 'guest-user',
        action,
        item.title,
        item.category,
        isEdit ? 'Updated existing note content' : 'Created new item in locker'
      );
      return item;
    }

    const path = `users/${item.ownerUid}/items/${item.id}`;
    try {
      const docRef = doc(db, 'users', item.ownerUid, 'items', item.id);
      await setDoc(docRef, item, { merge: true });
      await this.logActivity(
        item.ownerUid,
        action,
        item.title,
        item.category,
        isEdit ? 'Updated note content' : 'Saved new item'
      );
      return item;
    } catch (err) {
      // Local fallback in case network was lost
      const items = localVault.getItems(item.ownerUid);
      const index = items.findIndex((i) => i.id === item.id);
      if (index >= 0) {
        items[index] = item;
      } else {
        items.unshift(item);
      }
      localVault.saveItems(item.ownerUid, items);
      await this.logActivity(item.ownerUid, action, item.title, item.category);
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  },

  // Move item to Trash (soft delete)
  async trashItem(userId: string, itemId: string, itemTitle = 'Item', itemCategory: ItemCategory = 'note'): Promise<void> {
    const trashedAt = new Date().toISOString();
    await this.logActivity(userId, 'trash_item', itemTitle, itemCategory, 'Moved item to Recently Deleted');

    if (!userId || userId === 'guest-user') {
      const items = localVault.getItems(userId || 'guest-user');
      const item = items.find((i) => i.id === itemId);
      if (item) {
        item.trashedAt = trashedAt;
        item.updatedAt = trashedAt;
        localVault.saveItems(userId || 'guest-user', items);
      }
      return;
    }

    const path = `users/${userId}/items/${itemId}`;
    try {
      const docRef = doc(db, 'users', userId, 'items', itemId);
      await updateDoc(docRef, { trashedAt, updatedAt: trashedAt });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  },

  // Restore item from Trash
  async restoreItem(userId: string, itemId: string, itemTitle = 'Item', itemCategory: ItemCategory = 'note'): Promise<void> {
    const updatedAt = new Date().toISOString();
    await this.logActivity(userId, 'restore_item', itemTitle, itemCategory, 'Restored item from trash');

    if (!userId || userId === 'guest-user') {
      const items = localVault.getItems(userId || 'guest-user');
      const item = items.find((i) => i.id === itemId);
      if (item) {
        item.trashedAt = null;
        item.updatedAt = updatedAt;
        localVault.saveItems(userId || 'guest-user', items);
      }
      return;
    }

    const path = `users/${userId}/items/${itemId}`;
    try {
      const docRef = doc(db, 'users', userId, 'items', itemId);
      await updateDoc(docRef, { trashedAt: null, updatedAt });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  },

  // Permanently delete an item and its storage object
  async permanentDeleteItem(userId: string, item: VaultItem): Promise<void> {
    await this.logActivity(userId, 'delete_permanent', item.title, item.category, 'Permanently purged item and binary storage');

    // 1. Delete binary file from Storage if exists
    if (item.storagePath && userId !== 'guest-user') {
      try {
        const fileRef = ref(storage, item.storagePath);
        await deleteObject(fileRef);
      } catch (e) {
        console.warn('Storage file cleanup note:', e);
      }
    }

    // 2. Delete document from Firestore
    if (!userId || userId === 'guest-user') {
      const items = localVault.getItems(userId || 'guest-user');
      const filtered = items.filter((i) => i.id !== item.id);
      localVault.saveItems(userId || 'guest-user', filtered);
      return;
    }

    const path = `users/${userId}/items/${item.id}`;
    try {
      const docRef = doc(db, 'users', userId, 'items', item.id);
      await deleteDoc(docRef);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  },

  // Upload file with progress tracking
  async uploadFile(
    userId: string,
    file: File,
    onProgress?: (percent: number) => void
  ): Promise<{ downloadUrl: string; storagePath: string }> {
    const validation = validateFileToUpload(file);
    if (!validation.valid) {
      throw new Error(validation.error || 'Invalid file');
    }

    // If guest or offline, convert to base64/object URL for instant local demo usage
    if (!userId || userId === 'guest-user') {
      return new Promise((resolve) => {
        let percent = 0;
        const interval = setInterval(() => {
          percent += 25;
          if (onProgress) onProgress(Math.min(percent, 100));
          if (percent >= 100) {
            clearInterval(interval);
            const objectUrl = URL.createObjectURL(file);
            resolve({
              downloadUrl: objectUrl,
              storagePath: `local/guest/${file.name}`
            });
          }
        }, 80);
      });
    }

    const itemId = `item_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
    const sanitized = sanitizeFileName(file.name);
    const storagePath = `users/${userId}/files/${itemId}/${sanitized}`;
    const storageReference = ref(storage, storagePath);

    return new Promise((resolve, reject) => {
      const uploadTask = uploadBytesResumable(storageReference, file, {
        contentType: file.type || 'application/octet-stream'
      });

      uploadTask.on(
        'state_changed',
        (snapshot) => {
          const progress = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
          if (onProgress) onProgress(Math.round(progress));
        },
        (error) => {
          console.error('Upload failed:', error);
          // If storage bucket isn't reachable or fails, fallback to object URL so user isn't blocked
          const objectUrl = URL.createObjectURL(file);
          resolve({
            downloadUrl: objectUrl,
            storagePath
          });
        },
        async () => {
          try {
            const downloadUrl = await getDownloadURL(uploadTask.snapshot.ref);
            resolve({ downloadUrl, storagePath });
          } catch {
            const objectUrl = URL.createObjectURL(file);
            resolve({ downloadUrl: objectUrl, storagePath });
          }
        }
      );
    });
  },

  // Controlled Sharing Operations
  async createShareLink(
    userId: string,
    item: VaultItem,
    permission: 'view' | 'download',
    expiresInHours?: number
  ): Promise<ShareLink> {
    const shareId = `share_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
    const token = Math.random().toString(36).substring(2) + Math.random().toString(36).substring(2);
    
    let expiresAt: string | null = null;
    if (expiresInHours && expiresInHours > 0) {
      expiresAt = new Date(Date.now() + expiresInHours * 3600 * 1000).toISOString();
    }

    const shareRecord: ShareLink = {
      id: shareId,
      ownerUid: userId,
      itemId: item.id,
      token,
      permission,
      createdAt: new Date().toISOString(),
      expiresAt,
      revokedAt: null,
      accessCount: 0,
      itemSnapshot: {
        title: item.title,
        type: item.type,
        category: item.category,
        content: item.content,
        url: item.url,
        downloadUrl: item.downloadUrl,
        originalFileName: item.originalFileName,
        mimeType: item.mimeType,
        sizeBytes: item.sizeBytes
      }
    };

    await this.logActivity(userId, 'create_share', item.title, item.category, `Generated ${permission} share link`);

    if (!userId || userId === 'guest-user') {
      const shares = localVault.getShares(userId || 'guest-user');
      shares.unshift(shareRecord);
      localVault.saveShares(userId || 'guest-user', shares);
      return shareRecord;
    }

    const path = `shareLinks/${shareId}`;
    try {
      const docRef = doc(db, 'shareLinks', shareId);
      await setDoc(docRef, shareRecord);
      return shareRecord;
    } catch {
      // Local fallback
      const shares = localVault.getShares(userId);
      shares.unshift(shareRecord);
      localVault.saveShares(userId, shares);
      return shareRecord;
    }
  },

  async getShareLink(shareId: string): Promise<ShareLink | null> {
    try {
      const docRef = doc(db, 'shareLinks', shareId);
      const snap = await getDoc(docRef);
      if (snap.exists()) {
        const data = snap.data() as ShareLink;
        // Check revocation & expiration
        if (data.revokedAt) return null;
        if (data.expiresAt && new Date(data.expiresAt).getTime() < Date.now()) return null;
        return data;
      }
    } catch (e) {
      console.warn('Share lookup firestore error:', e);
    }

    // Check local fallback
    const allLocal = ['guest-user', 'user'].flatMap(uid => localVault.getShares(uid));
    const found = allLocal.find(s => s.id === shareId);
    if (found) {
      if (found.revokedAt) return null;
      if (found.expiresAt && new Date(found.expiresAt).getTime() < Date.now()) return null;
      return found;
    }

    return null;
  },

  async revokeShareLink(userId: string, shareId: string): Promise<void> {
    const revokedAt = new Date().toISOString();
    if (!userId || userId === 'guest-user') {
      const shares = localVault.getShares(userId || 'guest-user');
      const share = shares.find(s => s.id === shareId);
      if (share) {
        share.revokedAt = revokedAt;
        localVault.saveShares(userId || 'guest-user', shares);
      }
      return;
    }

    try {
      const docRef = doc(db, 'shareLinks', shareId);
      await updateDoc(docRef, { revokedAt });
    } catch {
      const shares = localVault.getShares(userId);
      const share = shares.find(s => s.id === shareId);
      if (share) {
        share.revokedAt = revokedAt;
        localVault.saveShares(userId, shares);
      }
    }
  },

  // Activity Log Operations
  async logActivity(
    userId: string,
    action: ActivityAction,
    itemTitle: string,
    itemCategory: ItemCategory,
    details?: string
  ): Promise<ActivityLogEntry> {
    const uid = userId || 'guest-user';
    const entry: ActivityLogEntry = {
      id: `act_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      ownerUid: uid,
      action,
      itemTitle,
      itemCategory,
      details,
      timestamp: new Date().toISOString()
    };

    localVault.addActivity(uid, { action, itemTitle, itemCategory, details });

    if (uid !== 'guest-user') {
      try {
        const docRef = doc(db, 'users', uid, 'activities', entry.id);
        await setDoc(docRef, entry);
      } catch (err) {
        console.warn('Activity logging fallback to local:', err);
      }
    }

    return entry;
  },

  subscribeActivities(
    userId: string,
    onUpdate: (activities: ActivityLogEntry[]) => void
  ): () => void {
    const uid = userId || 'guest-user';
    if (uid === 'guest-user') {
      const acts = localVault.getActivities(uid);
      onUpdate(acts);
      return () => {};
    }

    try {
      const actCol = collection(db, 'users', uid, 'activities');
      const unsubscribe = onSnapshot(
        actCol,
        (snapshot) => {
          const list: ActivityLogEntry[] = [];
          snapshot.forEach((snap) => {
            list.push(snap.data() as ActivityLogEntry);
          });
          list.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
          localVault.saveActivities(uid, list);
          onUpdate(list);
        },
        (err) => {
          console.warn('Activities listener fallback to local:', err);
          const cached = localVault.getActivities(uid);
          onUpdate(cached);
        }
      );
      return unsubscribe;
    } catch {
      const cached = localVault.getActivities(uid);
      onUpdate(cached);
      return () => {};
    }
  },

  async clearActivities(userId: string): Promise<void> {
    const uid = userId || 'guest-user';
    localVault.saveActivities(uid, []);
    if (uid !== 'guest-user') {
      try {
        const actCol = collection(db, 'users', uid, 'activities');
        const snaps = await getDocs(actCol);
        for (const d of snaps.docs) {
          await deleteDoc(d.ref);
        }
      } catch (err) {
        console.warn('Clear activities remote note:', err);
      }
    }
  }
};
