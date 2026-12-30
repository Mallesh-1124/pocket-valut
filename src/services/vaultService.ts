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
  limit,
  onSnapshot,
  Timestamp
} from 'firebase/firestore';
import {
  ref,
  uploadBytesResumable,
  getDownloadURL,
  deleteObject
} from 'firebase/storage';
import { db, storage, handleFirestoreError, OperationType } from './firebase';
import { localVault } from './localVault';
import { VaultItem, ShareLink, ItemCategory, ActivityLogEntry, ActivityAction, StorageBackend } from '../types';

export const MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024; // 25 MiB = 26,214,400 bytes
export const ACCOUNT_STORAGE_LIMIT_BYTES = 100 * 1024 * 1024; // 100 MiB overall cloud vault quota
export const GUEST_STORAGE_LIMIT_BYTES = 10 * 1024 * 1024; // 10 MiB local browser quota
export const MAX_FIRESTORE_BLOB_BYTES = 700 * 1024; // 700 KB single-doc fast path
export const MAX_FIRESTORE_CHUNKED_BYTES = 10 * 1024 * 1024; // 10 MiB chunked free-tier fallback
const FIRESTORE_CHUNK_CHARS = 600000; // 600 KB base64 slice per Firestore doc (well under 1 MiB limit)
const MAX_FIRESTORE_CHUNKS = 30;
const MAX_FIRESTORE_DATAURL_CHARS = 980000;
const MAX_LOCAL_DATAURL_BYTES = 2 * 1024 * 1024; // 2 MiB safe localStorage threshold
const STORAGE_RETRY_COOLDOWN_MS = 5 * 60 * 1000; // Cache unavailable Storage for 5 min to avoid batch stalls

export function getAccountStorageLimitBytes(userId?: string): number {
  return !userId || userId === 'guest-user'
    ? GUEST_STORAGE_LIMIT_BYTES
    : ACCOUNT_STORAGE_LIMIT_BYTES;
}

export function formatStorageBytes(bytes: number, decimals = 1): string {
  if (!bytes || bytes <= 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(sizes.length - 1, Math.floor(Math.log(bytes) / Math.log(k)));
  const val = bytes / Math.pow(k, i);
  return `${i === 0 ? Math.round(val) : val.toFixed(decimals)} ${sizes[i]}`;
}

export function calculateItemBytes(item: Partial<VaultItem>): number {
  let total = item.sizeBytes && item.sizeBytes > 0 ? item.sizeBytes : 0;
  const textPayload = `${item.title || ''}${item.content || ''}${item.url || ''}${item.originalFileName || ''}`;
  if (textPayload.length > 0) {
    try {
      total += new TextEncoder().encode(textPayload).length;
    } catch {
      total += textPayload.length;
    }
  }
  return total;
}

export function checkStorageQuota(
  currentUsedBytes: number,
  incomingBytes: number,
  maxBytes: number
): { allowed: boolean; availableBytes: number; error?: string } {
  const availableBytes = Math.max(0, maxBytes - currentUsedBytes);
  if (incomingBytes > availableBytes) {
    return {
      allowed: false,
      availableBytes,
      error: `Not enough vault storage: item needs ${formatStorageBytes(incomingBytes)}, only ${formatStorageBytes(availableBytes)} available of your ${formatStorageBytes(maxBytes, 0)} account limit. Purge items in Recently Deleted to free space.`
    };
  }
  return { allowed: true, availableBytes };
}

// In-memory caches to keep Firestore blob reads quota-efficient and avoid repeated Storage stalls
const resolvedUrlCache = new Map<string, string>();
const rawDataUrlCache = new Map<string, string>();
let lastUploadMode: StorageBackend | null = null;
let storageUnavailableUntil = 0;

export function getLastUploadMode(): StorageBackend | null {
  return lastUploadMode;
}

function dataUrlToBlobUrl(dataUrl: string): string {
  try {
    const commaIdx = dataUrl.indexOf(',');
    if (commaIdx === -1) return dataUrl;
    const header = dataUrl.slice(0, commaIdx);
    const base64 = dataUrl.slice(commaIdx + 1);
    const mimeMatch = header.match(/data:([^;]+)/);
    const mime = mimeMatch ? mimeMatch[1] : 'application/octet-stream';
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return URL.createObjectURL(new Blob([bytes], { type: mime }));
  } catch {
    return dataUrl;
  }
}

function toDisplayUrl(cacheKey: string, dataUrl: string): string {
  rawDataUrlCache.set(cacheKey, dataUrl);
  // Use Blob URLs for larger payloads so PDF iframes and <video> tags play reliably on Chrome/Safari/mobile
  const displayUrl = dataUrl.length > 500000 ? dataUrlToBlobUrl(dataUrl) : dataUrl;
  resolvedUrlCache.set(cacheKey, displayUrl);
  return displayUrl;
}

function splitIntoChunks(dataUrl: string): string[] {
  const chunks: string[] = [];
  for (let i = 0; i < dataUrl.length; i += FIRESTORE_CHUNK_CHARS) {
    chunks.push(dataUrl.slice(i, i + FIRESTORE_CHUNK_CHARS));
  }
  return chunks;
}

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
  if (file.size > MAX_FILE_SIZE_BYTES) {
    return {
      valid: false,
      error: `File size exceeds the 25 MiB limit (${(file.size / (1024 * 1024)).toFixed(2)} MiB)`
    };
  }

  const parts = file.name.split('.');
  const ext = parts.length > 1 ? parts.pop()?.toLowerCase() || '' : '';
  if (PROHIBITED_EXTENSIONS.includes(ext)) {
    return {
      valid: false,
      error: `File type .${ext} is restricted for security. Executable, script, HTML, and SVG uploads are not allowed.`
    };
  }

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

  if (m.startsWith('image/') || /\.(png|jpe?g|webp|gif)$/i.test(f)) return 'image';
  if (m.startsWith('video/') || /\.(mp4|webm|mov|m4v|avi|mkv|ogv|3gp|wmv)$/i.test(f)) return 'video';
  return 'document';
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not encode file data.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read file bytes from device.'));
    reader.readAsDataURL(file);
  });
}

async function fileToLocalUrl(file: File): Promise<string> {
  if (file.size <= MAX_LOCAL_DATAURL_BYTES) {
    try {
      return await fileToDataUrl(file);
    } catch {
      return URL.createObjectURL(file);
    }
  }
  return URL.createObjectURL(file);
}

export function triggerFileDownload(url: string, fileName: string): void {
  if (!url) return;
  if (url.startsWith('data:')) {
    try {
      const [header, base64] = url.split(',');
      const mimeMatch = header.match(/data:([^;]+)/);
      const mime = mimeMatch ? mimeMatch[1] : 'application/octet-stream';
      const binary = atob(base64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      const blob = new Blob([bytes], { type: mime });
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = fileName || 'download';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
      return;
    } catch {
      // Fallback to direct anchor below
    }
  }
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName || 'download';
  if (!url.startsWith('blob:')) {
    a.target = '_blank';
    a.rel = 'noreferrer';
  }
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

export interface UploadResult {
  downloadUrl: string;
  storagePath: string;
  storageBackend: StorageBackend;
  blobId?: string;
}

export const vaultService = {
  // Listen to items for a user (bounded for quota efficiency)
  subscribeItems(
    userId: string,
    onUpdate: (items: VaultItem[]) => void,
    onError?: (error: Error) => void
  ): () => void {
    const uid = userId || 'guest-user';
    if (uid === 'guest-user') {
      onUpdate(localVault.getItems(uid));
      return localVault.subscribe('items', () => {
        onUpdate(localVault.getItems(uid));
      });
    }

    try {
      const itemsQuery = query(collection(db, 'users', uid, 'items'), limit(200));
      const unsubscribe = onSnapshot(
        itemsQuery,
        (snapshot) => {
          const list: VaultItem[] = [];
          snapshot.forEach((docSnap) => {
            list.push(docSnap.data() as VaultItem);
          });
          localVault.saveItems(uid, list);
          onUpdate(list);
        },
        (error) => {
          console.warn('Firestore subscription fallback to local cache:', error.message);
          onUpdate(localVault.getItems(uid));
          if (onError) onError(error);
        }
      );
      return unsubscribe;
    } catch {
      onUpdate(localVault.getItems(uid));
      return () => {};
    }
  },

  // Save or update an item
  async saveItem(
    rawItem: VaultItem,
    isEdit = false,
    options?: { skipActivity?: boolean }
  ): Promise<VaultItem> {
    const uid = rawItem.ownerUid || 'guest-user';
    const item: VaultItem = {
      ...rawItem,
      ownerUid: uid,
      title: (rawItem.title || 'Untitled').trim().substring(0, 200) || 'Untitled',
      tags: Array.isArray(rawItem.tags)
        ? rawItem.tags
            .map((t) => String(t).trim().substring(0, 40))
            .filter(Boolean)
            .slice(0, 15)
        : []
    };

    const isGuest = uid === 'guest-user';
    const action: ActivityAction =
      item.type === 'note'
        ? isEdit
          ? 'edit_note'
          : 'create_note'
        : isEdit
        ? 'edit_item'
        : item.type === 'link'
        ? 'save_link'
        : 'upload_file';

    if (isGuest) {
      const items = localVault.getItems(uid);
      const index = items.findIndex((i) => i.id === item.id);
      if (index >= 0) {
        items[index] = { ...item, updatedAt: new Date().toISOString() };
      } else {
        items.unshift(item);
      }
      localVault.saveItems(uid, items);
      if (!options?.skipActivity) {
        await this.logActivity(
          uid,
          action,
          item.title,
          item.category,
          isEdit ? 'Updated item in locker' : 'Saved new item to locker'
        );
      }
      return item;
    }

    const path = `users/${uid}/items/${item.id}`;
    try {
      const docRef = doc(db, 'users', uid, 'items', item.id);
      const cleanPayload = Object.fromEntries(
        Object.entries(item).filter(([, v]) => v !== undefined)
      );
      await setDoc(docRef, cleanPayload, { merge: true });
      if (!options?.skipActivity) {
        await this.logActivity(
          uid,
          action,
          item.title,
          item.category,
          isEdit ? 'Updated item in cloud vault' : 'Saved new item to cloud vault'
        );
      }
      return item;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  },

  // Move item to Trash (soft delete)
  async trashItem(userId: string, itemId: string, itemTitle = 'Item', itemCategory: ItemCategory = 'note'): Promise<void> {
    const uid = userId || 'guest-user';
    const trashedAt = new Date().toISOString();

    if (uid === 'guest-user') {
      const items = localVault.getItems(uid);
      const item = items.find((i) => i.id === itemId);
      if (item) {
        item.trashedAt = trashedAt;
        item.updatedAt = trashedAt;
        localVault.saveItems(uid, items);
      }
      await this.logActivity(uid, 'trash_item', itemTitle, itemCategory, 'Moved item to Recently Deleted');
      return;
    }

    const path = `users/${uid}/items/${itemId}`;
    try {
      const docRef = doc(db, 'users', uid, 'items', itemId);
      await updateDoc(docRef, { trashedAt, updatedAt: trashedAt });
      await this.logActivity(uid, 'trash_item', itemTitle, itemCategory, 'Moved item to Recently Deleted');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  },

  // Restore item from Trash
  async restoreItem(userId: string, itemId: string, itemTitle = 'Item', itemCategory: ItemCategory = 'note'): Promise<void> {
    const uid = userId || 'guest-user';
    const updatedAt = new Date().toISOString();

    if (uid === 'guest-user') {
      const items = localVault.getItems(uid);
      const item = items.find((i) => i.id === itemId);
      if (item) {
        item.trashedAt = null;
        item.updatedAt = updatedAt;
        localVault.saveItems(uid, items);
      }
      await this.logActivity(uid, 'restore_item', itemTitle, itemCategory, 'Restored item from trash');
      return;
    }

    const path = `users/${uid}/items/${itemId}`;
    try {
      const docRef = doc(db, 'users', uid, 'items', itemId);
      await updateDoc(docRef, { trashedAt: null, updatedAt });
      await this.logActivity(uid, 'restore_item', itemTitle, itemCategory, 'Restored item from trash');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  },

  // Permanently delete an item and its storage object / Firestore blob
  async permanentDeleteItem(userId: string, item: VaultItem): Promise<void> {
    const uid = userId || 'guest-user';

    if (
      item.storagePath &&
      uid !== 'guest-user' &&
      !item.storagePath.startsWith('local/') &&
      !item.storagePath.startsWith('firestore/') &&
      item.storageBackend !== 'firestore'
    ) {
      try {
        const fileRef = ref(storage, item.storagePath);
        await deleteObject(fileRef);
      } catch (e) {
        console.warn('Storage file cleanup note:', e);
      }
    }

    if (item.blobId && uid !== 'guest-user') {
      try {
        const cacheKey = `${uid}:${item.blobId}`;
        const cached = resolvedUrlCache.get(cacheKey);
        if (cached?.startsWith('blob:')) {
          URL.revokeObjectURL(cached);
        }
        resolvedUrlCache.delete(cacheKey);
        rawDataUrlCache.delete(cacheKey);

        const blobRef = doc(db, 'users', uid, 'fileBlobs', item.blobId);
        const blobSnap = await getDoc(blobRef);
        if (blobSnap.exists()) {
          const data = blobSnap.data() as { chunkCount?: number };
          if (data.chunkCount && data.chunkCount > 0) {
            for (let i = 0; i < data.chunkCount; i++) {
              await deleteDoc(doc(db, 'users', uid, 'fileBlobs', item.blobId, 'chunks', String(i)));
            }
          }
          await deleteDoc(blobRef);
        }
      } catch (e) {
        console.warn('Firestore blob cleanup note:', e);
      }
    }

    if (uid === 'guest-user') {
      const items = localVault.getItems(uid);
      const filtered = items.filter((i) => i.id !== item.id);
      localVault.saveItems(uid, filtered);
      await this.logActivity(uid, 'delete_permanent', item.title, item.category, 'Permanently purged item');
      return;
    }

    const path = `users/${uid}/items/${item.id}`;
    try {
      const docRef = doc(db, 'users', uid, 'items', item.id);
      await deleteDoc(docRef);
      await this.logActivity(uid, 'delete_permanent', item.title, item.category, 'Permanently purged item and attached file');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  },

  // Persist files inside private Firestore blob subcollection (single doc <= 700 KB, or chunked up to 10 MiB)
  async saveBlobFallback(
    uid: string,
    file: File,
    onProgress?: (percent: number) => void
  ): Promise<UploadResult> {
    if (file.size > MAX_FIRESTORE_CHUNKED_BYTES) {
      throw new Error(
        `Cloud Storage is not active on this Firebase project yet. Free-tier Firestore sync supports files up to 10 MB; "${file.name}" is ${formatStorageBytes(file.size)}. Enable Firebase Cloud Storage for files up to 25 MB.`
      );
    }

    if (onProgress) onProgress(15);
    const dataUrl = await fileToDataUrl(file);
    const blobId = `blob_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
    const sanitized = sanitizeFileName(file.name);
    const blobPath = `users/${uid}/fileBlobs/${blobId}`;
    const cacheKey = `${uid}:${blobId}`;
    const createdAt = new Date().toISOString();

    // Fast path: single Firestore document for files <= 700 KB
    if (file.size <= MAX_FIRESTORE_BLOB_BYTES && dataUrl.length <= MAX_FIRESTORE_DATAURL_CHARS) {
      if (onProgress) onProgress(75);
      try {
        await setDoc(doc(db, 'users', uid, 'fileBlobs', blobId), {
          id: blobId,
          ownerUid: uid,
          fileName: sanitized.substring(0, 255) || 'file',
          mimeType: (file.type || 'application/octet-stream').substring(0, 128),
          sizeBytes: file.size,
          dataUrl,
          createdAt
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, blobPath);
      }

      toDisplayUrl(cacheKey, dataUrl);
      lastUploadMode = 'firestore';
      if (onProgress) onProgress(100);

      return {
        downloadUrl: '',
        storagePath: `firestore/${blobId}`,
        storageBackend: 'firestore',
        blobId
      };
    }

    // Chunked path: split base64 payload across /chunks subcollection for files > 700 KB up to 10 MiB
    const chunks = splitIntoChunks(dataUrl);
    if (chunks.length > MAX_FIRESTORE_CHUNKS) {
      throw new Error(
        `Encoded file "${file.name}" exceeds the free-tier Firestore chunk limit. Please enable Firebase Cloud Storage or choose a smaller file.`
      );
    }

    const blobRef = doc(db, 'users', uid, 'fileBlobs', blobId);
    try {
      await setDoc(blobRef, {
        id: blobId,
        ownerUid: uid,
        fileName: sanitized.substring(0, 255) || 'file',
        mimeType: (file.type || 'application/octet-stream').substring(0, 128),
        sizeBytes: file.size,
        chunkCount: chunks.length,
        createdAt
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, blobPath);
    }

    const writtenChunkIds: string[] = [];
    try {
      for (let i = 0; i < chunks.length; i++) {
        const chunkId = String(i);
        await setDoc(doc(db, 'users', uid, 'fileBlobs', blobId, 'chunks', chunkId), {
          id: chunkId,
          ownerUid: uid,
          blobId,
          index: i,
          data: chunks[i],
          createdAt
        });
        writtenChunkIds.push(chunkId);
        if (onProgress) {
          onProgress(Math.round(20 + ((i + 1) / chunks.length) * 80));
        }
      }
    } catch (err) {
      // Roll back partial chunks + manifest so failed uploads leave no orphans
      for (const id of writtenChunkIds) {
        try {
          await deleteDoc(doc(db, 'users', uid, 'fileBlobs', blobId, 'chunks', id));
        } catch {}
      }
      try {
        await deleteDoc(blobRef);
      } catch {}
      handleFirestoreError(err, OperationType.WRITE, `${blobPath}/chunks`);
    }

    toDisplayUrl(cacheKey, dataUrl);
    lastUploadMode = 'firestore';
    if (onProgress) onProgress(100);

    return {
      downloadUrl: '',
      storagePath: `firestore/${blobId}`,
      storageBackend: 'firestore',
      blobId
    };
  },

  // Upload file with Cloud Storage primary + automatic free-tier Firestore fallback (single-doc & chunked)
  async uploadFile(
    userId: string,
    file: File,
    onProgress?: (percent: number) => void
  ): Promise<UploadResult> {
    const uid = userId || 'guest-user';
    const validation = validateFileToUpload(file);
    if (!validation.valid) {
      throw new Error(validation.error || 'Invalid file');
    }

    if (uid === 'guest-user') {
      let percent = 0;
      return new Promise((resolve) => {
        const interval = setInterval(async () => {
          percent += 35;
          if (onProgress) onProgress(Math.min(percent, 95));
          if (percent >= 95) {
            clearInterval(interval);
            const localUrl = await fileToLocalUrl(file);
            lastUploadMode = 'local';
            if (onProgress) onProgress(100);
            resolve({
              downloadUrl: localUrl,
              storagePath: `local/guest/${sanitizeFileName(file.name)}`,
              storageBackend: 'local'
            });
          }
        }, 70);
      });
    }

    // If Storage was recently confirmed inactive, skip the 5.5s stall and go straight to Firestore sync
    if (Date.now() < storageUnavailableUntil) {
      return await this.saveBlobFallback(uid, file, onProgress);
    }

    // Cap Storage retry window so unconfigured/CORS Spark projects fail fast into Firestore fallback
    try {
      storage.maxUploadRetryTime = 5000;
    } catch {}

    const itemId = `item_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
    const sanitized = sanitizeFileName(file.name);
    const storagePath = `users/${uid}/files/${itemId}/${sanitized}`;
    const storageReference = ref(storage, storagePath);

    try {
      const storageResult = await new Promise<UploadResult>((resolve, reject) => {
        let settled = false;
        let transferredBytes = 0;

        const uploadTask = uploadBytesResumable(storageReference, file, {
          contentType: file.type || 'application/octet-stream'
        });

        // If Storage stalls at 0 bytes for > 5.5s (common when bucket isn't provisioned on Spark), fall back cleanly
        const stallTimer = setTimeout(() => {
          if (!settled && transferredBytes === 0) {
            settled = true;
            try {
              uploadTask.cancel();
            } catch {}
            reject(new Error('storage/not-provisioned-timeout'));
          }
        }, 5500);

        uploadTask.on(
          'state_changed',
          (snapshot) => {
            transferredBytes = snapshot.bytesTransferred;
            const progress = snapshot.totalBytes > 0
              ? (snapshot.bytesTransferred / snapshot.totalBytes) * 100
              : 0;
            if (onProgress) onProgress(Math.round(progress));
          },
          (error) => {
            if (settled) return;
            settled = true;
            clearTimeout(stallTimer);
            reject(error);
          },
          async () => {
            if (settled) return;
            settled = true;
            clearTimeout(stallTimer);
            try {
              const downloadUrl = await getDownloadURL(uploadTask.snapshot.ref);
              lastUploadMode = 'storage';
              resolve({ downloadUrl, storagePath, storageBackend: 'storage' });
            } catch (err) {
              reject(err);
            }
          }
        );
      });

      return storageResult;
    } catch (storageError) {
      storageUnavailableUntil = Date.now() + STORAGE_RETRY_COOLDOWN_MS;
      console.warn('Cloud Storage unavailable, using Firestore sync fallback:', storageError);
      return await this.saveBlobFallback(uid, file, onProgress);
    }
  },

  // Internal helper: assemble raw base64 dataUrl from single-doc or chunked Firestore fileBlob
  async resolveRawDataUrl(item: VaultItem): Promise<string | null> {
    if (!item.blobId || !item.ownerUid || item.ownerUid === 'guest-user') return null;

    const cacheKey = `${item.ownerUid}:${item.blobId}`;
    const cachedRaw = rawDataUrlCache.get(cacheKey);
    if (cachedRaw) return cachedRaw;

    const blobPath = `users/${item.ownerUid}/fileBlobs/${item.blobId}`;
    try {
      const snap = await getDoc(doc(db, 'users', item.ownerUid, 'fileBlobs', item.blobId));
      if (!snap.exists()) return null;

      const data = snap.data() as { dataUrl?: string; chunkCount?: number };
      if (data.dataUrl) {
        rawDataUrlCache.set(cacheKey, data.dataUrl);
        return data.dataUrl;
      }

      if (data.chunkCount && data.chunkCount > 0) {
        const chunkPromises = Array.from({ length: data.chunkCount }, (_, idx) =>
          getDoc(doc(db, 'users', item.ownerUid, 'fileBlobs', item.blobId!, 'chunks', String(idx)))
        );
        const chunkSnaps = await Promise.all(chunkPromises);
        const parts: string[] = [];
        for (const cs of chunkSnaps) {
          if (!cs.exists()) return null;
          const chunkData = cs.data() as { data?: string };
          if (!chunkData.data) return null;
          parts.push(chunkData.data);
        }
        const assembled = parts.join('');
        rawDataUrlCache.set(cacheKey, assembled);
        return assembled;
      }
    } catch (err) {
      console.warn(`Could not resolve blob at ${blobPath}:`, err);
    }
    return null;
  },

  // Lazily resolve downloadable/previewable URL for Cloud Storage OR Firestore blob items
  async resolveFileUrl(item: VaultItem): Promise<string | null> {
    if (item.downloadUrl && item.downloadUrl.length > 0) {
      return item.downloadUrl;
    }

    if (item.blobId && item.ownerUid && item.ownerUid !== 'guest-user') {
      const cacheKey = `${item.ownerUid}:${item.blobId}`;
      const cached = resolvedUrlCache.get(cacheKey);
      if (cached) return cached;

      const raw = await this.resolveRawDataUrl(item);
      if (raw) {
        return toDisplayUrl(cacheKey, raw);
      }
    }

    return null;
  },

  // Subscribe to owner's share links (bounded for quota efficiency)
  subscribeShares(
    userId: string,
    onUpdate: (shares: ShareLink[]) => void
  ): () => void {
    const uid = userId || 'guest-user';
    if (uid === 'guest-user') {
      const sortFn = (a: ShareLink, b: ShareLink) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      onUpdate([...localVault.getShares(uid)].sort(sortFn));
      return localVault.subscribe('shares', () => {
        onUpdate([...localVault.getShares(uid)].sort(sortFn));
      });
    }

    try {
      const q = query(collection(db, 'shareLinks'), where('ownerUid', '==', uid), limit(200));
      const unsubscribe = onSnapshot(
        q,
        (snapshot) => {
          const list: ShareLink[] = [];
          snapshot.forEach((docSnap) => {
            list.push(docSnap.data() as ShareLink);
          });
          list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
          localVault.saveShares(uid, list);
          onUpdate(list);
        },
        (error) => {
          console.warn('Share links listener fallback to local cache:', error.message);
          onUpdate(localVault.getShares(uid));
        }
      );
      return unsubscribe;
    } catch {
      onUpdate(localVault.getShares(uid));
      return () => {};
    }
  },

  // Controlled Sharing Operations
  async createShareLink(
    userId: string,
    item: VaultItem,
    permission: 'view' | 'download',
    expiresInHours?: number
  ): Promise<ShareLink> {
    const uid = userId || 'guest-user';
    const shareId = `share_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
    const token = Math.random().toString(36).substring(2) + Math.random().toString(36).substring(2);

    let expiresAt: string | null = null;
    let expiresAtTs: Timestamp | null = null;
    if (expiresInHours && expiresInHours > 0) {
      const expDate = new Date(Date.now() + expiresInHours * 3600 * 1000);
      expiresAt = expDate.toISOString();
      expiresAtTs = Timestamp.fromDate(expDate);
    }

    const cleanSnapshot = Object.fromEntries(
      Object.entries({
        title: item.title,
        type: item.type,
        category: item.category,
        content: item.content,
        url: item.url,
        downloadUrl: item.downloadUrl,
        storageBackend: item.storageBackend,
        blobId: item.blobId,
        originalFileName: item.originalFileName,
        mimeType: item.mimeType,
        sizeBytes: item.sizeBytes
      }).filter(([, v]) => v !== undefined)
    );

    const shareRecord: ShareLink = {
      id: shareId,
      ownerUid: uid,
      itemId: item.id,
      token,
      permission,
      createdAt: new Date().toISOString(),
      expiresAt,
      expiresAtTs,
      revokedAt: null,
      accessCount: 0,
      itemSnapshot: cleanSnapshot
    };

    if (uid === 'guest-user') {
      const shares = localVault.getShares(uid);
      shares.unshift(shareRecord);
      localVault.saveShares(uid, shares);
      await this.logActivity(uid, 'create_share', item.title, item.category, `Generated ${permission} share link`);
      return shareRecord;
    }

    const path = `shareLinks/${shareId}`;
    try {
      const docRef = doc(db, 'shareLinks', shareId);
      await setDoc(docRef, shareRecord);

      // Replicate Firestore-fallback attachment bytes (single-doc or chunked) into Master-gated share payload
      if (item.storageBackend === 'firestore' && item.blobId) {
        const dataUrl = await this.resolveRawDataUrl(item);
        if (dataUrl) {
          const fileName = sanitizeFileName(item.originalFileName || item.title).substring(0, 255) || 'file';
          const mimeType = (item.mimeType || 'application/octet-stream').substring(0, 128);
          const createdAt = new Date().toISOString();

          if ((item.sizeBytes || 0) <= MAX_FIRESTORE_BLOB_BYTES && dataUrl.length <= MAX_FIRESTORE_DATAURL_CHARS) {
            await setDoc(doc(db, 'shareLinks', shareId, 'payload', 'data'), {
              id: 'data',
              ownerUid: uid,
              shareId,
              fileName,
              mimeType,
              sizeBytes: item.sizeBytes || 0,
              dataUrl,
              createdAt
            });
            toDisplayUrl(`share:${shareId}`, dataUrl);
          } else {
            const chunks = splitIntoChunks(dataUrl);
            if (chunks.length <= MAX_FIRESTORE_CHUNKS) {
              await setDoc(doc(db, 'shareLinks', shareId, 'payload', 'data'), {
                id: 'data',
                ownerUid: uid,
                shareId,
                fileName,
                mimeType,
                sizeBytes: item.sizeBytes || 0,
                chunkCount: chunks.length,
                createdAt
              });
              for (let i = 0; i < chunks.length; i++) {
                const chunkId = String(i);
                await setDoc(doc(db, 'shareLinks', shareId, 'chunks', chunkId), {
                  id: chunkId,
                  ownerUid: uid,
                  shareId,
                  index: i,
                  data: chunks[i],
                  createdAt
                });
              }
              toDisplayUrl(`share:${shareId}`, dataUrl);
            }
          }
        }
      }

      await this.logActivity(uid, 'create_share', item.title, item.category, `Generated ${permission} share link`);
      return shareRecord;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  },

  async getShareLink(shareId: string): Promise<ShareLink | null> {
    try {
      const docRef = doc(db, 'shareLinks', shareId);
      const snap = await getDoc(docRef);
      if (snap.exists()) {
        const data = snap.data() as ShareLink;
        if (data.revokedAt) return null;
        if (data.expiresAt && new Date(data.expiresAt).getTime() < Date.now()) return null;
        return data;
      }
    } catch (e) {
      console.warn('Share lookup firestore error:', e);
    }

    const allLocal = localVault.getAllLocalShares();
    const found = allLocal.find((s) => s.id === shareId);
    if (found) {
      if (found.revokedAt) return null;
      if (found.expiresAt && new Date(found.expiresAt).getTime() < Date.now()) return null;
      return found;
    }

    return null;
  },

  async resolveShareFileUrl(share: ShareLink): Promise<string | null> {
    if (share.itemSnapshot?.downloadUrl && share.itemSnapshot.downloadUrl.length > 0) {
      return share.itemSnapshot.downloadUrl;
    }

    const cacheKey = `share:${share.id}`;
    const cached = resolvedUrlCache.get(cacheKey);
    if (cached) return cached;

    if (share.itemSnapshot?.storageBackend === 'firestore') {
      try {
        const payloadSnap = await getDoc(doc(db, 'shareLinks', share.id, 'payload', 'data'));
        if (payloadSnap.exists()) {
          const payload = payloadSnap.data() as { dataUrl?: string; chunkCount?: number };
          if (payload.dataUrl) {
            return toDisplayUrl(cacheKey, payload.dataUrl);
          }
          if (payload.chunkCount && payload.chunkCount > 0) {
            const chunkPromises = Array.from({ length: payload.chunkCount }, (_, idx) =>
              getDoc(doc(db, 'shareLinks', share.id, 'chunks', String(idx)))
            );
            const chunkSnaps = await Promise.all(chunkPromises);
            const parts: string[] = [];
            for (const cs of chunkSnaps) {
              if (!cs.exists()) return null;
              const cData = cs.data() as { data?: string };
              if (!cData.data) return null;
              parts.push(cData.data);
            }
            return toDisplayUrl(cacheKey, parts.join(''));
          }
        }
      } catch (e) {
        console.warn('Could not load shared attachment payload:', e);
      }

      // Fallback if the current viewer happens to be the signed-in owner
      if (share.ownerUid && share.itemSnapshot.blobId) {
        return this.resolveFileUrl({
          id: share.itemId,
          ownerUid: share.ownerUid,
          type: 'file',
          category: share.itemSnapshot.category || 'document',
          title: share.itemSnapshot.title || 'File',
          blobId: share.itemSnapshot.blobId,
          storageBackend: 'firestore',
          tags: [],
          isFavorite: false,
          isPinned: false,
          trashedAt: null,
          createdAt: share.createdAt,
          updatedAt: share.createdAt,
          schemaVersion: 1
        });
      }
    }

    return null;
  },

  async revokeShareLink(userId: string, shareId: string, itemTitle = 'Shared Item'): Promise<void> {
    const uid = userId || 'guest-user';
    const revokedAt = new Date().toISOString();

    if (uid === 'guest-user') {
      const shares = localVault.getShares(uid);
      const share = shares.find((s) => s.id === shareId);
      if (share) {
        share.revokedAt = revokedAt;
        localVault.saveShares(uid, shares);
      }
      await this.logActivity(uid, 'revoke_share', itemTitle, 'link', 'Revoked active share link');
      return;
    }

    const path = `shareLinks/${shareId}`;
    try {
      const docRef = doc(db, 'shareLinks', shareId);
      await updateDoc(docRef, { revokedAt });
      await this.logActivity(uid, 'revoke_share', itemTitle, 'link', 'Revoked active share link');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  },

  async deleteShareLinkRecord(userId: string, shareId: string): Promise<void> {
    const uid = userId || 'guest-user';
    if (uid === 'guest-user') {
      const shares = localVault.getShares(uid).filter((s) => s.id !== shareId);
      localVault.saveShares(uid, shares);
      return;
    }

    const path = `shareLinks/${shareId}`;
    try {
      try {
        const payloadRef = doc(db, 'shareLinks', shareId, 'payload', 'data');
        const payloadSnap = await getDoc(payloadRef);
        if (payloadSnap.exists()) {
          const data = payloadSnap.data() as { chunkCount?: number };
          if (data.chunkCount && data.chunkCount > 0) {
            for (let i = 0; i < data.chunkCount; i++) {
              await deleteDoc(doc(db, 'shareLinks', shareId, 'chunks', String(i)));
            }
          }
          await deleteDoc(payloadRef);
        }
      } catch {}
      await deleteDoc(doc(db, 'shareLinks', shareId));
      const cached = resolvedUrlCache.get(`share:${shareId}`);
      if (cached?.startsWith('blob:')) {
        URL.revokeObjectURL(cached);
      }
      resolvedUrlCache.delete(`share:${shareId}`);
      rawDataUrlCache.delete(`share:${shareId}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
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
      itemTitle: (itemTitle || 'Item').substring(0, 200),
      itemCategory,
      ...(details ? { details: details.substring(0, 500) } : {}),
      timestamp: new Date().toISOString()
    };

    localVault.addActivity(uid, { action, itemTitle: entry.itemTitle, itemCategory, details: entry.details });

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
      onUpdate(localVault.getActivities(uid));
      return localVault.subscribe('activities', () => {
        onUpdate(localVault.getActivities(uid));
      });
    }

    try {
      const actCol = query(collection(db, 'users', uid, 'activities'), limit(100));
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
          onUpdate(localVault.getActivities(uid));
        }
      );
      return unsubscribe;
    } catch {
      onUpdate(localVault.getActivities(uid));
      return () => {};
    }
  },

  async clearActivities(userId: string): Promise<void> {
    const uid = userId || 'guest-user';
    localVault.saveActivities(uid, []);
    if (uid !== 'guest-user') {
      try {
        const actCol = query(collection(db, 'users', uid, 'activities'), limit(200));
        const snaps = await getDocs(actCol);
        for (const d of snaps.docs) {
          await deleteDoc(d.ref);
        }
      } catch (err) {
        console.warn('Clear activities remote note:', err);
      }
    }
  },

  async syncUserStorageStats(userId: string, storageUsedBytes: number, itemCount: number): Promise<void> {
    if (!userId || userId === 'guest-user') return;
    try {
      const userRef = doc(db, 'users', userId);
      await updateDoc(userRef, {
        storageUsedBytes: Math.max(0, Math.round(storageUsedBytes)),
        itemCount: Math.max(0, Math.round(itemCount)),
        updatedAt: new Date().toISOString()
      });
    } catch {
      // Non-blocking profile stat sync (profile doc may not exist on first boot before AuthContext finishes creating it)
    }
  }
};
