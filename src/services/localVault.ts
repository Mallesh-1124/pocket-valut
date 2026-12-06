import { VaultItem, ShareLink, UserProfile, ActivityLogEntry } from '../types';

const STORAGE_KEY_ITEMS = 'pocketvault_local_items';
const STORAGE_KEY_SHARES = 'pocketvault_local_shares';
const STORAGE_KEY_PROFILE = 'pocketvault_local_profile';
const STORAGE_KEY_ACTIVITIES = 'pocketvault_local_activities';

type LocalChannel = 'items' | 'shares' | 'activities';
type Listener = () => void;

const listeners: Record<LocalChannel, Set<Listener>> = {
  items: new Set(),
  shares: new Set(),
  activities: new Set()
};

function notify(channel: LocalChannel) {
  listeners[channel].forEach((fn) => {
    try {
      fn();
    } catch {}
  });
}

const INITIAL_SAMPLE_ITEMS: VaultItem[] = [
  {
    id: 'vault-item-welcome-note',
    ownerUid: 'guest-user',
    type: 'note',
    category: 'note',
    title: 'Welcome to PocketVault',
    content: `# Welcome to PocketVault\n\nYour personal, zero-friction cloud locker and digital notebook.\n\n### Core Features\n- **Save in Seconds**: Drag & drop any file or press **Ctrl+N**.\n- **Find in Seconds**: Instant fuzzy search with **Ctrl+K**.\n- **Always Isolated**: Each user's documents and notes are strictly private.\n- **Controlled Sharing**: Generate view or download links with optional expiration.\n\n*Edit this note or create your own to get started!*`,
    tags: ['guide', 'notes', 'getting-started'],
    isFavorite: true,
    isPinned: true,
    trashedAt: null,
    createdAt: new Date(Date.now() - 3600000 * 24).toISOString(),
    updatedAt: new Date().toISOString(),
    schemaVersion: 1
  },
  {
    id: 'vault-item-code-snippet',
    ownerUid: 'guest-user',
    type: 'note',
    category: 'note',
    title: 'TypeScript Auto-save Pattern',
    content: `// Debounced auto-save hook utility\nexport function useDebouncedSave<T>(\n  value: T,\n  saveFn: (val: T) => Promise<void>,\n  delay = 500\n) {\n  const timerRef = useRef<NodeJS.Timeout>();\n  // Flushes edits smoothly without race conditions\n}`,
    tags: ['code', 'typescript', 'architecture'],
    isFavorite: false,
    isPinned: false,
    trashedAt: null,
    createdAt: new Date(Date.now() - 3600000 * 12).toISOString(),
    updatedAt: new Date(Date.now() - 3600000 * 6).toISOString(),
    schemaVersion: 1
  },
  {
    id: 'vault-item-doc-spec',
    ownerUid: 'guest-user',
    type: 'file',
    category: 'document',
    title: 'Product Requirements Specification.pdf',
    originalFileName: 'Product_Requirements_v2.pdf',
    mimeType: 'application/pdf',
    sizeBytes: 245000,
    tags: ['specs', 'work', 'pdf'],
    isFavorite: true,
    isPinned: false,
    trashedAt: null,
    createdAt: new Date(Date.now() - 3600000 * 48).toISOString(),
    updatedAt: new Date(Date.now() - 3600000 * 48).toISOString(),
    schemaVersion: 1
  },
  {
    id: 'vault-item-sample-link',
    ownerUid: 'guest-user',
    type: 'link',
    category: 'link',
    title: 'Tailwind CSS Documentation & Design Tokens',
    url: 'https://tailwindcss.com/docs',
    content: 'Reference documentation for utility-first styling and theme tokens.',
    tags: ['design', 'css', 'reference'],
    isFavorite: false,
    isPinned: false,
    trashedAt: null,
    createdAt: new Date(Date.now() - 3600000 * 2).toISOString(),
    updatedAt: new Date(Date.now() - 3600000 * 2).toISOString(),
    schemaVersion: 1
  }
];

const INITIAL_SAMPLE_ACTIVITIES: ActivityLogEntry[] = [
  {
    id: 'act-sample-1',
    ownerUid: 'guest-user',
    action: 'create_note',
    itemTitle: 'Welcome to PocketVault',
    itemCategory: 'note',
    details: 'Created initial welcome guide and documentation',
    timestamp: new Date(Date.now() - 3600000 * 24).toISOString()
  },
  {
    id: 'act-sample-2',
    ownerUid: 'guest-user',
    action: 'upload_file',
    itemTitle: 'Product Requirements Specification.pdf',
    itemCategory: 'document',
    details: 'Added sample PDF document entry',
    timestamp: new Date(Date.now() - 3600000 * 18).toISOString()
  },
  {
    id: 'act-sample-3',
    ownerUid: 'guest-user',
    action: 'save_link',
    itemTitle: 'Tailwind CSS Documentation & Design Tokens',
    itemCategory: 'link',
    details: 'Saved web bookmark with description',
    timestamp: new Date(Date.now() - 3600000 * 2).toISOString()
  }
];

export const localVault = {
  subscribe(channel: LocalChannel, listener: Listener): () => void {
    listeners[channel].add(listener);
    return () => {
      listeners[channel].delete(listener);
    };
  },

  getItems(ownerUid: string): VaultItem[] {
    try {
      const key = `${STORAGE_KEY_ITEMS}_${ownerUid}`;
      const data = localStorage.getItem(key);
      if (!data) {
        if (ownerUid === 'guest-user') {
          const seeded = INITIAL_SAMPLE_ITEMS.map((i) => ({ ...i, ownerUid }));
          localStorage.setItem(key, JSON.stringify(seeded));
          return seeded;
        }
        return [];
      }
      return JSON.parse(data);
    } catch {
      return ownerUid === 'guest-user' ? INITIAL_SAMPLE_ITEMS : [];
    }
  },

  saveItems(ownerUid: string, items: VaultItem[]): void {
    try {
      localStorage.setItem(`${STORAGE_KEY_ITEMS}_${ownerUid}`, JSON.stringify(items));
      notify('items');
    } catch (e) {
      console.warn('Local storage write warning', e);
    }
  },

  getShares(ownerUid: string): ShareLink[] {
    try {
      const data = localStorage.getItem(`${STORAGE_KEY_SHARES}_${ownerUid}`);
      return data ? JSON.parse(data) : [];
    } catch {
      return [];
    }
  },

  getAllLocalShares(): ShareLink[] {
    const all: ShareLink[] = [];
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith(`${STORAGE_KEY_SHARES}_`)) {
          const raw = localStorage.getItem(key);
          if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) {
              all.push(...parsed);
            }
          }
        }
      }
    } catch {}
    return all;
  },

  saveShares(ownerUid: string, shares: ShareLink[]): void {
    try {
      localStorage.setItem(`${STORAGE_KEY_SHARES}_${ownerUid}`, JSON.stringify(shares));
      notify('shares');
    } catch (e) {
      console.warn('Local storage shares warning', e);
    }
  },

  getActivities(ownerUid: string): ActivityLogEntry[] {
    try {
      const key = `${STORAGE_KEY_ACTIVITIES}_${ownerUid}`;
      const data = localStorage.getItem(key);
      if (!data) {
        if (ownerUid === 'guest-user') {
          const seeded = INITIAL_SAMPLE_ACTIVITIES.map((a) => ({ ...a, ownerUid }));
          localStorage.setItem(key, JSON.stringify(seeded));
          return seeded;
        }
        return [];
      }
      return JSON.parse(data);
    } catch {
      return ownerUid === 'guest-user' ? INITIAL_SAMPLE_ACTIVITIES : [];
    }
  },

  saveActivities(ownerUid: string, activities: ActivityLogEntry[]): void {
    try {
      localStorage.setItem(`${STORAGE_KEY_ACTIVITIES}_${ownerUid}`, JSON.stringify(activities.slice(0, 100)));
      notify('activities');
    } catch (e) {
      console.warn('Local storage activities write warning', e);
    }
  },

  addActivity(ownerUid: string, entry: Omit<ActivityLogEntry, 'id' | 'ownerUid' | 'timestamp'>): ActivityLogEntry {
    const fullEntry: ActivityLogEntry = {
      id: `act_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      ownerUid,
      ...entry,
      timestamp: new Date().toISOString()
    };
    const current = this.getActivities(ownerUid);
    const updated = [fullEntry, ...current].slice(0, 100);
    this.saveActivities(ownerUid, updated);
    return fullEntry;
  },

  getProfile(ownerUid: string): UserProfile {
    try {
      const data = localStorage.getItem(`${STORAGE_KEY_PROFILE}_${ownerUid}`);
      if (data) return JSON.parse(data);
    } catch {}

    return {
      uid: ownerUid,
      displayName: ownerUid === 'guest-user' ? 'Guest Locker' : 'Vault User',
      email: ownerUid === 'guest-user' ? 'Local Offline Mode' : 'user@pocketvault.app',
      storageUsedBytes: 245000,
      itemCount: 4,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
  },

  saveProfile(ownerUid: string, profile: UserProfile): void {
    try {
      localStorage.setItem(`${STORAGE_KEY_PROFILE}_${ownerUid}`, JSON.stringify(profile));
    } catch (e) {
      console.warn('Local storage profile write warning', e);
    }
  }
};
