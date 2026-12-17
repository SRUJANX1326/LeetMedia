# LeetMedia

An offline-first video / music / photo vault app.
React + Vite frontend, Supabase backend, wrapped into a native Android app via
Capacitor (which generates a real Android Studio + Java project for you).

Verified: `npm install` + `npm run build` both run clean in this scaffold.

---

## What's included

- **Auth** — Supabase email/password login & signup
- **3 bottom tabs** — Videos, Music, Images
- **Offline playback** — On first sync, every file is downloaded from Supabase
  Storage, **encrypted with AES-256-GCM**, and stored in IndexedDB. Playback
  reads straight from that local encrypted store — zero network needed after
  the first sync.
- **Not exposed to the file manager** — media lives inside the app's private
  storage (IndexedDB inside the WebView sandbox), which normal Android file
  managers cannot browse without root, and is additionally encrypted at rest
  so the raw bytes aren't a playable file even if someone got at the sandbox.
- **In-app camera capture** — takes a photo, tags it with GPS lat/lng,
  accuracy, altitude, and device info, and saves it straight into the
  encrypted local vault (never to the public Photos/Gallery app).
- **Continuous location tracking** — a toggle in Settings that watches
  position in the background (while the app is open) and syncs the log to
  Supabase.
- **Free map** — Leaflet + OpenStreetMap tiles (no API key, no billing) shows
  where each captured photo was taken.
- **Custom media players** — built from scratch (`VideoPlayer.jsx`,
  `AudioPlayer.jsx`): seek bar, playback speed, volume, fullscreen, loop.
- **LeetCode-themed UI** — orange accent, dark/light mode toggle, LeetCode's
  easy/medium/hard color palette available as badge classes.

No dummy media is included — buckets and tables start empty, exactly as you asked.

---

## 1. Set up Supabase (free tier is enough)

1. Create a project at https://supabase.com.
2. Go to **SQL Editor** → paste the contents of `supabase/schema.sql` → **Run**.
   This creates the `media_items` and `location_history` tables with row-level
   security, so each user can only ever see their own data.
3. Go to **Storage** → create three **private** buckets named exactly:
   - `videos`
   - `music`
   - `images`
4. Go to **Authentication → Providers** and make sure Email is enabled
   (it is by default). Turn off "Confirm email" while testing if you want
   instant login.
5. Go to **Project Settings → API** and copy the **Project URL** and
   **anon public key**.

## 2. Configure the app

```bash
cp .env.example .env
```

Edit `.env` and paste in your Supabase URL/key:

```
VITE_SUPABASE_URL=https://xxxxx.supabase.co
VITE_SUPABASE_ANON_KEY=xxxxxxxxxxxxxxxx
```

## 3. Run it as a web app first (fastest way to test)

```bash
npm install
npm run dev
```

Open the printed local URL, sign up, log in, upload a video/song/image from
the Videos/Music/Images tabs, then go to **Settings → Sync now** to pull
everything into the offline encrypted store and try playback.

## 4. Convert it into an Android Studio project (Capacitor)

This is the standard, well-supported way to turn a Vite/React app into a real
native Android project you open in Android Studio and build with
Gradle/Java/Kotlin.

```bash
npm run build              # produces dist/
npx cap add android        # generates the android/ folder — an Android Studio project
npx cap sync android       # copies the web build + plugins into it
npx cap open android       # opens Android Studio (or open the android/ folder manually)
```

Then in Android Studio: **Build → Build Bundle(s)/APK(s) → Build APK**, or hit
Run to install straight to a device/emulator.

### Android permissions

Capacitor's Camera and Geolocation plugins auto-merge most manifest entries,
but double check `android/app/src/main/AndroidManifest.xml` includes:

```xml
<uses-permission android:name="android.permission.CAMERA" />
<uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />
<uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" />
```

### True background location tracking (optional)

The built-in tracker in `src/lib/location.js` tracks continuously while the
app is open/foregrounded. If you want tracking to keep running when the app
is minimized or the screen is off, add the community background-geolocation
plugin and the `ACCESS_BACKGROUND_LOCATION` permission:

```bash
npm install @capacitor-community/background-geolocation
```

Then wire it into `src/lib/location.js` in place of the current
`Geolocation.watchPosition` call (its API is documented at
https://github.com/capacitor-community/background-geolocation). Android 10+
requires you to justify background location use if you ever publish to the
Play Store.

### Every time you change the React code

```bash
npm run build
npx cap sync android
```

Then re-run from Android Studio.

## 5. Re-running `npx cap add android` later

If you delete the `android/` folder and need to regenerate it, `npx cap add
android` reads `capacitor.config.json` (already set up with the app id
`com.yourname.leetmedia` — change that to your own reverse-domain id before
you build a real release).

---

## Project structure

```
src/
  components/
    BottomNav.jsx, TopBar.jsx, ProtectedRoute.jsx
    MediaPlayer/VideoPlayer.jsx, AudioPlayer.jsx
  context/
    AuthContext.jsx      — Supabase session state
    ThemeContext.jsx      — light/dark mode
  lib/
    supabaseClient.js     — Supabase init
    crypto.js              — AES-GCM encrypt/decrypt for local storage
    db.js                  — IndexedDB (media cache, captured photos, location log)
    sync.js                 — upload/download orchestration with Supabase
    location.js             — continuous GPS tracking (Capacitor + web fallback)
  pages/
    Login.jsx, Signup.jsx
    Videos.jsx, Music.jsx, Images.jsx
    CameraCapture.jsx, ImageDetail.jsx (Leaflet map + metadata)
    Settings.jsx           — sync, tracking toggle, theme, sign out
  styles/theme.css          — LeetCode-themed design tokens (dark/light)
supabase/schema.sql         — tables + RLS policies + storage policies
capacitor.config.json
```

## Known limitations / next steps to harden further

- The per-device AES key used for local encryption is currently generated
  and kept in IndexedDB. For stronger protection, consider deriving it from
  the user's password or storing it in the Android Keystore via a small
  native Capacitor plugin.
- "Not accessible from file manager" relies on the OS-level app-sandboxing
  Android already provides; a rooted device can still access app-private
  storage. The AES encryption is the extra layer on top of that.
- Large libraries (many GB of video) will be constrained by IndexedDB/device
  storage limits — there's no automatic eviction policy yet, only the manual
  "Clear local cache" button in Settings.
- Video/audio duration isn't auto-extracted on upload yet (`duration_seconds`
  column is there in the schema for you to populate, e.g. via `<video>`
  `loadedmetadata` before upload).
