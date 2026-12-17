<div align="center">

# LeetMedia

### Your personal media vault. Private by design. Ready offline.

A React + Vite media library for organizing videos, music, and images — with encrypted local caching, custom playback, camera capture, location context, and an Android app powered by Capacitor.

[![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-5-646CFF?logo=vite&logoColor=white)](https://vitejs.dev/)
[![Supabase](https://img.shields.io/badge/Backend-Supabase-3ECF8E?logo=supabase&logoColor=white)](https://supabase.com/)
[![Capacitor](https://img.shields.io/badge/Mobile-Capacitor-119EFF?logo=capacitor&logoColor=white)](https://capacitorjs.com/)
[![License](https://img.shields.io/badge/License-Not%20specified-lightgrey)](#)

</div>

---

## The idea

LeetMedia brings your personal media into one focused space. Keep videos, music, and photos organized in folders, play synced media from a local encrypted cache, and capture photos with useful location and device metadata.

The interface follows a LeetCode-inspired visual identity: dark surfaces, a warm orange accent, and an optional light theme.

<p align="center">
  <img src="docs/images/media-library.svg" alt="Custom LeetMedia library interface showing Videos, Music, and Images sections" width="100%" />
</p>

## Features

| Area | What it does |
|---|---|
| **Media library** | Separate Videos, Music, and Images sections |
| **Folders** | Create, rename, delete, and organize media into flat folders |
| **Custom players** | In-app video and audio players with playback controls |
| **Reels mode** | Full-screen vertical video feed with swipe/scroll navigation, autoplay, and mute control |
| **Offline playback** | Sync media from Supabase and play the locally cached copy without a network connection |
| **Encrypted local cache** | Media blobs are encrypted with AES-256-GCM before being written to IndexedDB |
| **Camera capture** | Capture photos in-app and save them to the app's local vault rather than the public gallery |
| **Photo metadata** | Store capture time, GPS coordinates when permitted, accuracy, altitude, and device information |
| **Photo map** | View the capture location on a Leaflet map using OpenStreetMap |
| **Location history** | Optionally record location while the app is open, view the recorded path, and sync the log |
| **Authentication** | Supabase email/password sign-up, sign-in, and sign-out |
| **Theme** | Switch between dark and light appearances |

### Offline vault: cloud to playback

The sync flow downloads media that is not already cached, encrypts each file locally, and stores the encrypted payload in IndexedDB. The player obtains a temporary Blob URL after decrypting the local copy.

<p align="center">
  <img src="docs/images/offline-vault-flow.svg" alt="LeetMedia offline media pipeline from Supabase Storage through sync and AES-256-GCM encryption into IndexedDB and local playback" width="100%" />
</p>

> **Security note:** AES-GCM protects cached media bytes at rest, but the current per-install encryption key is stored in IndexedDB. This is an additional protection layer, not a substitute for a hardware-backed key store or a security audit. Android app sandboxing also helps keep app data away from ordinary file-manager browsing; rooted or compromised devices are outside that protection boundary.

### Camera and location context

Camera captures are saved into the app's encrypted local store. If location permission is granted, LeetMedia attaches available GPS details and shows the photo location on a map. Location tracking is opt-in and runs while the app is open; it is not a guaranteed background-tracking service.

<p align="center">
  <img src="docs/images/camera-location.svg" alt="Custom LeetMedia camera capture and photo location metadata interface illustration" width="100%" />
</p>

---

## Technology

| Layer | Technology |
|---|---|
| UI | React 18 |
| Build tooling | Vite 5 |
| Navigation | React Router |
| Backend and authentication | Supabase |
| Remote file storage | Supabase Storage private buckets |
| Local database | IndexedDB via `idb` |
| Encryption | Browser Web Crypto API — AES-256-GCM |
| Maps | Leaflet, React Leaflet, OpenStreetMap |
| Native Android bridge | Capacitor 6 |
| Device features | Capacitor Camera and Geolocation |

## How the application is organized

```text
LeetMedia/
├── docs/
│   └── images/
│       ├── media-library.svg
│       ├── offline-vault-flow.svg
│       └── camera-location.svg
├── src/
│   ├── components/
│   │   ├── MediaPlayer/
│   │   │   ├── VideoPlayer.jsx
│   │   │   ├── AudioPlayer.jsx
│   │   │   └── ReelsPlayer.jsx
│   │   ├── BottomNav.jsx
│   │   ├── FolderGrid.jsx
│   │   ├── ItemMenu.jsx
│   │   ├── ProtectedRoute.jsx
│   │   └── TopBar.jsx
│   ├── context/
│   │   ├── AuthContext.jsx
│   │   └── ThemeContext.jsx
│   ├── lib/
│   │   ├── crypto.js
│   │   ├── db.js
│   │   ├── location.js
│   │   ├── supabaseClient.js
│   │   └── sync.js
│   ├── pages/
│   │   ├── Login.jsx
│   │   ├── Signup.jsx
│   │   ├── Videos.jsx
│   │   ├── Music.jsx
│   │   ├── Images.jsx
│   │   ├── CameraCapture.jsx
│   │   ├── ImageDetail.jsx
│   │   ├── LocationHistory.jsx
│   │   └── Settings.jsx
│   ├── styles/
│   │   └── theme.css
│   ├── App.jsx
│   └── main.jsx
├── supabase/
│   └── schema.sql
├── .env.example
├── capacitor.config.json
├── index.html
├── package.json
└── vite.config.js
```

### Core modules

- **`lib/crypto.js`** — encrypts and decrypts media blobs with AES-GCM.
- **`lib/db.js`** — IndexedDB stores media metadata, encrypted blobs, captured images, folders, and locally buffered location points.
- **`lib/sync.js`** — coordinates Supabase Storage/database operations and local cache synchronization.
- **`lib/location.js`** — permission handling, one-shot GPS reads, and foreground location tracking.
- **`components/MediaPlayer/`** — custom video, audio, and reels-style players.
- **`pages/`** — authentication, media libraries, camera capture, image details, location history, and settings.

---

## Getting started

### Requirements

- Node.js 18 or newer
- npm
- A Supabase project
- Android Studio only if you want to build the native Android app

### 1. Clone the repository

```bash
git clone https://github.com/SRUJANX1326/LeetMedia.git
cd LeetMedia
```

### 2. Install dependencies

```bash
npm install
```

### 3. Create and configure Supabase

1. Create a project in [Supabase](https://supabase.com/).
2. Open **SQL Editor** in the Supabase dashboard.
3. Run the complete SQL in `supabase/schema.sql`.
4. In **Storage**, create three buckets with these exact names:
   - `videos`
   - `music`
   - `images`
5. Keep all three buckets **private**. The SQL schema includes owner-scoped Storage policies and row-level security policies for the app's tables.
6. In **Authentication → Providers**, enable Email authentication.

The schema creates the `folders`, `media_items`, and `location_history` tables. Policies scope database records and Storage objects to the authenticated user's ID.

### 4. Add environment variables

Copy the example file:

```bash
cp .env.example .env
```

Set the values from **Supabase → Project Settings → API**:

```env
VITE_SUPABASE_URL=https://YOUR-PROJECT-REF.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR-ANON-PUBLIC-KEY

VITE_BUCKET_VIDEOS=videos
VITE_BUCKET_MUSIC=music
VITE_BUCKET_IMAGES=images
```

Use the public/anon client key in the frontend. **Never put a Supabase service-role key in a client-side environment file or commit secrets to Git.**

### 5. Start the development server

```bash
npm run dev
```

Open the local URL printed by Vite, create an account, and sign in. Upload media to the relevant library section. Use **Settings → Sync now** to download remote media and cache it for offline playback.

### 6. Create an Android project

The repository uses Capacitor to wrap the Vite application in a native Android project.

```bash
npm run build
npm run cap:add:android
npm run cap:sync
npm run cap:open:android
```

This opens the generated Android project in Android Studio. From there, use **Build → Build Bundle(s) / APK(s) → Build APK(s)** or run the app on a connected device/emulator.

If the Android platform has already been added, do not run `cap:add:android` again; build and sync instead:

```bash
npm run build
npm run cap:sync
```

### Android permissions

Camera and location features require user permission. Verify the generated Android manifest includes the permissions needed by the Capacitor plugins and the features you enable:

```xml
<uses-permission android:name="android.permission.CAMERA" />
<uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />
<uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" />
```

Request permissions at runtime and explain why they are needed. Location tracking in the current implementation is foreground-oriented. Background tracking requires a dedicated plugin, Android background-location permissions, and additional platform-specific work.

---

## Supabase data model

- **`folders`** — per-user, per-media-kind folder names.
- **`media_items`** — metadata and Storage path for uploaded media, including optional capture metadata.
- **`location_history`** — location points recorded by the opt-in tracker.

The app uses private Storage buckets and owner-scoped object paths in the form:

```text
{user_id}/{generated-id}-{original-filename}
```

See [`supabase/schema.sql`](supabase/schema.sql) for the source of truth.

## Important behavior and limitations

- **First sync needs internet.** Media must be downloaded before it can be played offline on a device.
- **Local cache consumes device storage.** Large media collections can exceed browser/WebView IndexedDB quotas. The Settings screen includes a manual cache-clearing action; automatic eviction is not currently implemented.
- **Encryption key storage can be hardened.** The current per-install AES key is kept in IndexedDB. Consider Android Keystore-backed key protection or a carefully designed key-derivation strategy before treating the app as a high-security vault.
- **Location is sensitive.** Tracking is opt-in and should remain off unless the user enables it. The current tracker records while the app is open; do not assume it continues when the app is backgrounded or terminated.
- **Camera GPS is best-effort.** If permission or a location fix is unavailable, a photo can still be saved without GPS metadata.
- **Media duration metadata is not automatically extracted on upload.** The schema has a `duration_seconds` field, but the upload flow does not currently populate it from media metadata.
- **No sample media is bundled.** The Supabase buckets and user's library start empty.

## Roadmap ideas

- Secure key management backed by Android Keystore.
- Background location tracking with clear consent and platform-compliant permissions.
- Cache size visibility and automatic cache eviction controls.
- Automatic media duration and richer metadata extraction.
- More granular sync controls and sync diagnostics.
- Improved media search, sorting, and filtering.

## Contributing

Issues and pull requests are welcome. For substantial changes, open an issue first to discuss the proposed behavior.

## License

No license is currently specified in this repository. All rights reserved unless the repository owner adds a license.

---

<div align="center">

**LeetMedia — keep your media close, organized, and available offline.**

Built with React, Supabase, and Capacitor.

</div>
