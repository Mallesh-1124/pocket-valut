# PocketVault Security Specification

## 1. Data Invariants
1. **Strict User Isolation**: `/users/{uid}`, `/users/{uid}/items/{itemId}`, `/users/{uid}/fileBlobs/{blobId}`, and `/users/{uid}/activities/{activityId}` are strictly scoped so only `request.auth.uid == uid` can read or write them. Broad `list` queries on `/users` are denied.
2. **Id & Ownership Integrity**: Every subcollection document (`VaultItem`, `FileBlob`, `ActivityLog`) must declare `id == <docId>` and `ownerUid == <pathUid>`, using safe alphanumeric/underscore/hyphen IDs (`<= 128` chars). Ownership and creation timestamps remain immutable across updates.
3. **Bounded Payloads**: `VaultItem` metadata fields obey explicit byte/character caps (`title <= 200`, `content <= 100000`, `tags.size() <= 15`, `sizeBytes <= 26214400`). `FileBlob` and `SharePayload` enforce `sizeBytes <= 716800` (700 KB) and `dataUrl.size() <= 980000` so every document remains well below Firestore's 1 MiB ceiling.
4. **Revocable & Expiring Share Links (Master Gate)**: `/shareLinks/{shareId}` allows `get` by link holders ONLY when `revokedAt == null` AND unexpired (`expiresAtTs == null || request.time < expiresAtTs`), or by the `ownerUid`. `/shareLinks/{shareId}/payload/data` uses a `get()` Master Gate against `/shareLinks/{shareId}` so revoking or expiring the parent link immediately locks the companion attachment.
5. **Zero Shadow Fields**: Every collection enforces both `hasAll(...)` and `hasOnly(...)` on create, plus `affectedKeys().hasOnly(...)` on updates.

## 2. The "Dirty Dozen" Adversarial Payloads (All Must Fail with `PERMISSION_DENIED`)
1. **Cross-User Profile Read**: Unauthenticated or user `bob` tries `get /users/alice` (PII leakage test).
2. **User Directory Enumeration**: Authenticated user tries `list /users` (blanket list scraping).
3. **Shadow Field Injection on Profile**: `alice` writes `{ email: "a@b.com", storageUsedBytes: 0, itemCount: 0, isAdmin: true }` to `/users/alice`.
4. **Ownership Spoofing on VaultItem**: `bob` writes `{ id: "i1", ownerUid: "alice", ... }` into `/users/bob/items/i1`.
5. **Oversized FileBlob Attack (Denial of Wallet)**: `alice` writes a `FileBlob` with `dataUrl` length > `980000` or `sizeBytes: 5000000` to `/users/alice/fileBlobs/b1`.
6. **ID Poisoning Attack**: `alice` writes a document under `/users/alice/items/../../other` or a 300-character ID.
7. **Unbounded Tags Injection**: `alice` creates a `VaultItem` with 25 tags (`tags.size() > 15`) or non-string tag elements.
8. **Immutable Field Tampering**: `alice` updates an existing `VaultItem` changing `createdAt`, `type`, or `ownerUid`.
9. **Activity Log Ghost Field**: `alice` creates an activity log entry with extra `{ escalated: true }` or oversized `details` > `500` chars.
10. **ShareLink Collection Scraping**: `bob` tries `list /shareLinks` without filtering `where('ownerUid', '==', 'bob')` (must fail `resource.data.ownerUid == request.auth.uid`).
11. **Revoked Share Payload Read**: Anonymous recipient tries `get /shareLinks/s1/payload/data` after `alice` sets `revokedAt` on `/shareLinks/s1`.
12. **Share Hijack Update**: `bob` tries updating `/shareLinks/s1` owned by `alice` or tries changing `itemId`/`ownerUid` on an active share.
