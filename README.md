# PocketVault — Personal Digital Cloud Locker

PocketVault is a secure, personal cloud locker and digital notebook web application built with React, TypeScript, Tailwind CSS, and Firebase. It provides a single permanent repository where users can store small documents (PDF, TXT, CSV, DOCX, XLSX, PPTX up to 25 MiB), formatted text notes with auto-saving, code snippets, web bookmarks, and images (JPEG, PNG, WebP, GIF) from any phone, desktop, or tablet.

## Core Features Implemented

1. **Authentication & Multi-Device Access**:
   - Google 1-Click popup sign-in via Firebase Authentication.
   - Email and password registration, sign-in, verification email, and password reset.
   - Instant Guest / Local Demo mode with full functionality before credentials are provided.
   - Strict owner UID isolation (`users/{uid}/items/{itemId}`).

2. **File & Note Management**:
   - 25 MiB maximum file size enforcement in client and Cloud Storage rules.
   - Prohibited extension and MIME type guards blocking executables, `.html`, `.js`, and `.svg` files.
   - Debounced 500ms auto-saving notes editor with unsaved-changes protection and copy-to-clipboard.
   - Previews: responsive image zoom, browser PDF embed, markdown reader, and download actions.

3. **Smart Quick Add**:
   - Smart Auto-Detect paste & drop zone: parses URLs into web bookmarks, multi-line text into notes, and files into validated uploads.
   - Full-window drag-and-drop overlay (`DropZoneOverlay`).

4. **Organization & Search**:
   - Multi-field instant search: title, note text, filename, and tags.
   - Sorting: Date modified, Date created, Title, and File size.
   - Pinned items and Favorites with 1-click toggling.
   - Recently Deleted (Trash bin) with safe restoration and permanent purge.
   - Accurate storage usage meter calculating byte consumption and item counts.

5. **Controlled Sharing System**:
   - Optional revocable share link generator with permission toggles (View-only vs. Downloadable).
   - Configurable expiration timers (1 hour, 24 hours, 7 days, Never).
   - Public preview view (`#share=xyz`) with token verification and revocation status check.

6. **Progressive Web App (PWA)**:
   - Web App Manifest (`manifest.json`) and SVG icon.
   - In-app install button (`PWAInstallButton`) for Android/Chromium and step-by-step iOS Safari guide.
   - Service worker (`sw.js`) and live offline connectivity banner (`OfflineIndicator`).

7. **Security Rules**:
   - `firestore.rules`: ABAC access control, default-deny catch-all, key allowlists, size limits, and user ownership validation.
   - `storage.rules`: Isolated path checking `users/{uid}/files/{itemId}`, 25 MiB limit, and MIME type allowlists.

## Local Development & Setup

### 1. Install Dependencies
```bash
npm install
```

### 2. Environment Variables
Copy `.env.example` to `.env`:
```bash
cp .env.example .env
```
In AI Studio, Firebase configuration is automatically wired via `firebase-applet-config.json`.

### 3. Run Development Server
```bash
npm run dev
```

### 4. Build for Production
```bash
npm run build
```

## Security & Storage Architecture

- **Path Schema**: `users/{uid}/files/{itemId}/{sanitizedFileName}`
- **Database Collections**:
  - `users/{uid}`: Profile and storage metrics
  - `users/{uid}/items/{itemId}`: Private locker items
  - `shareLinks/{shareId}`: Controlled sharing tokens
