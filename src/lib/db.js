import { openDB } from 'idb';
import { encryptBlob, decryptToBlob } from './crypto';

const DB_NAME = 'leetmedia_store';
const DB_VERSION = 2;

async function getDb() {
  return openDB(DB_NAME, DB_VERSION, {
    upgrade(db) {
      if (!db.objectStoreNames.contains('media_meta')) {
        const store = db.createObjectStore('media_meta', { keyPath: 'id' });
        store.createIndex('kind', 'kind');
      }
      if (!db.objectStoreNames.contains('media_blob')) {
        db.createObjectStore('media_blob', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('captured_images')) {
        db.createObjectStore('captured_images', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('location_log')) {
        const store = db.createObjectStore('location_log', { keyPath: 'id', autoIncrement: true });
        store.createIndex('recorded_at', 'recorded_at');
      }
      if (!db.objectStoreNames.contains('folders')) {
        const store = db.createObjectStore('folders', { keyPath: 'id' });
        store.createIndex('kind', 'kind');
      }
    }
  });
}

// ---- Synced media (downloaded from Supabase, encrypted before storing) ----

export async function saveMediaBlob(meta, blob) {
  const db = await getDb();
  const encrypted = await encryptBlob(blob);
  const tx = db.transaction(['media_meta', 'media_blob'], 'readwrite');
  await tx.objectStore('media_meta').put(meta);
  await tx.objectStore('media_blob').put({ id: meta.id, ...encrypted });
  await tx.done;
}

export async function listMediaByKind(kind) {
  const db = await getDb();
  return db.getAllFromIndex('media_meta', 'kind', kind);
}

export async function getMediaMeta(id) {
  const db = await getDb();
  return db.get('media_meta', id);
}

// Returns a temporary blob: URL (revoke it when the player unmounts)
export async function getPlayableUrl(id) {
  const db = await getDb();
  const encrypted = await db.get('media_blob', id);
  if (!encrypted) return null;
  const blob = await decryptToBlob(encrypted);
  return URL.createObjectURL(blob);
}

export async function deleteMedia(id) {
  const db = await getDb();
  const tx = db.transaction(['media_meta', 'media_blob'], 'readwrite');
  await tx.objectStore('media_meta').delete(id);
  await tx.objectStore('media_blob').delete(id);
  await tx.done;
}

// Patches fields (e.g. { title }) on an already-cached media item's metadata.
export async function updateMediaMetaLocal(id, patch) {
  const db = await getDb();
  const existing = await db.get('media_meta', id);
  if (!existing) return null;
  const updated = { ...existing, ...patch };
  await db.put('media_meta', updated);
  return updated;
}

export async function getLocalMediaIds() {
  const db = await getDb();
  const all = await db.getAll('media_meta');
  return new Set(all.map((m) => m.id));
}

// ---- Camera-captured images (kept local + queued for upload) ----

export async function saveCapturedImage(record, blob) {
  const db = await getDb();
  const encrypted = await encryptBlob(blob);
  await db.put('captured_images', { ...record, ...encrypted });
}

export async function listCapturedImages() {
  const db = await getDb();
  const all = await db.getAll('captured_images');
  return all.map(({ cipher, iv, mimeType, ...meta }) => meta);
}

export async function getCapturedImageUrl(id) {
  const db = await getDb();
  const record = await db.get('captured_images', id);
  if (!record) return null;
  const blob = await decryptToBlob(record);
  return URL.createObjectURL(blob);
}

export async function getCapturedImageBlob(id) {
  const db = await getDb();
  const record = await db.get('captured_images', id);
  if (!record) return null;
  return decryptToBlob(record);
}

// Patches fields (e.g. { title }) on a captured-image record without touching
// its encrypted blob (cipher/iv/mimeType are left untouched).
export async function updateCapturedImageLocal(id, patch) {
  const db = await getDb();
  const existing = await db.get('captured_images', id);
  if (!existing) return null;
  const updated = { ...existing, ...patch };
  await db.put('captured_images', updated);
  return updated;
}

export async function deleteCapturedImageLocal(id) {
  const db = await getDb();
  await db.delete('captured_images', id);
}

// ---- Continuous location tracking log (local buffer before syncing) ----

export async function appendLocationPoint(point) {
  const db = await getDb();
  await db.add('location_log', point);
}

export async function listUnsyncedLocationPoints(limit = 200) {
  const db = await getDb();
  const all = await db.getAllFromIndex('location_log', 'recorded_at');
  return all.filter((p) => !p.synced).slice(0, limit);
}

// All tracked points (synced or not), newest first — used to render the
// Location History screen (map path + list).
export async function listAllLocationPoints(limit = 500) {
  const db = await getDb();
  const all = await db.getAllFromIndex('location_log', 'recorded_at');
  return all.reverse().slice(0, limit);
}

export async function markLocationPointsSynced(ids) {
  const db = await getDb();
  const tx = db.transaction('location_log', 'readwrite');
  for (const id of ids) {
    const row = await tx.store.get(id);
    if (row) {
      row.synced = true;
      await tx.store.put(row);
    }
  }
  await tx.done;
}

export async function clearAllLocalData() {
  const db = await getDb();
  const tx = db.transaction(
    ['media_meta', 'media_blob', 'captured_images', 'location_log', 'folders'],
    'readwrite'
  );
  await tx.objectStore('media_meta').clear();
  await tx.objectStore('media_blob').clear();
  await tx.objectStore('captured_images').clear();
  await tx.objectStore('location_log').clear();
  await tx.objectStore('folders').clear();
  await tx.done;
}

// ---- Folders (flat, one set per kind: video / music / image) ----

export async function saveFolderLocal(folder) {
  const db = await getDb();
  await db.put('folders', folder);
}

export async function listFoldersByKind(kind) {
  const db = await getDb();
  const all = await db.getAllFromIndex('folders', 'kind', kind);
  return all.sort((a, b) => new Date(a.createdAt || 0) - new Date(b.createdAt || 0));
}

export async function deleteFolderLocal(id) {
  const db = await getDb();
  await db.delete('folders', id);
}

// Patches fields (e.g. { name }) on an already-cached folder.
export async function updateFolderLocal(id, patch) {
  const db = await getDb();
  const existing = await db.get('folders', id);
  if (!existing) return null;
  const updated = { ...existing, ...patch };
  await db.put('folders', updated);
  return updated;
}
