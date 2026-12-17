// AES-GCM encryption using the browser's native Web Crypto API.
// This is used to encrypt every media file BEFORE it is written into
// IndexedDB, so that even though the underlying storage already lives
// inside the app's private sandbox (invisible to a normal file manager
// on Android without root), the bytes on disk are not directly playable
// or viewable as a plain video/audio/image file either.

const KEY_STORAGE_NAME = 'leetmedia_local_key';

// A per-install symmetric key. Derived once and kept only in IndexedDB
// (not localStorage, not anywhere exposed to a file browser as plain text).
async function getOrCreateKey() {
  const existing = await readRawKey();
  if (existing) return existing;

  const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
  const raw = await crypto.subtle.exportKey('raw', key);
  await writeRawKey(raw);
  return crypto.subtle.importKey('raw', raw, 'AES-GCM', true, ['encrypt', 'decrypt']);
}

function openKeyDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('leetmedia_keys', 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore('keys');
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function readRawKey() {
  const db = await openKeyDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('keys', 'readonly');
    const req = tx.objectStore('keys').get(KEY_STORAGE_NAME);
    req.onsuccess = async () => {
      if (!req.result) return resolve(null);
      const key = await crypto.subtle.importKey('raw', req.result, 'AES-GCM', true, ['encrypt', 'decrypt']);
      resolve(key);
    };
    req.onerror = () => reject(req.error);
  });
}

async function writeRawKey(raw) {
  const db = await openKeyDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('keys', 'readwrite');
    tx.objectStore('keys').put(raw, KEY_STORAGE_NAME);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function encryptBlob(blob) {
  const key = await getOrCreateKey();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const buffer = await blob.arrayBuffer();
  const cipherBuffer = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, buffer);
  return { cipher: cipherBuffer, iv, mimeType: blob.type };
}

export async function decryptToBlob({ cipher, iv, mimeType }) {
  const key = await getOrCreateKey();
  const plainBuffer = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, cipher);
  return new Blob([plainBuffer], { type: mimeType || 'application/octet-stream' });
}
