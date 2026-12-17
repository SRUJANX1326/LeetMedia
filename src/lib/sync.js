import { supabase, BUCKETS } from './supabaseClient';
import {
  saveMediaBlob,
  getLocalMediaIds,
  listCapturedImages,
  getCapturedImageBlob,
  listUnsyncedLocationPoints,
  markLocationPointsSynced,
  saveFolderLocal,
  deleteFolderLocal,
  deleteMedia,
  updateMediaMetaLocal,
  updateFolderLocal,
  updateCapturedImageLocal,
  deleteCapturedImageLocal
} from './db';

// Pulls the full media_items list for the logged-in user and downloads
// any file that isn't already cached locally, so everything plays with
// zero network once the first sync is done.
export async function syncAllMediaToLocal(onProgress) {
  const { data: rows, error } = await supabase
    .from('media_items')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) throw error;

  const localIds = await getLocalMediaIds();
  const missing = rows.filter((r) => !localIds.has(r.id));

  for (let i = 0; i < missing.length; i++) {
    const row = missing[i];
    const { data: fileData, error: dlErr } = await supabase.storage.from(row.bucket).download(row.storage_path);
    if (dlErr) {
      // eslint-disable-next-line no-console
      console.error('Failed to download', row.storage_path, dlErr);
      continue;
    }
    await saveMediaBlob(
      {
        id: row.id,
        kind: row.kind,
        title: row.title,
        mimeType: row.mime_type,
        sizeBytes: row.size_bytes,
        durationSeconds: row.duration_seconds,
        capturedLat: row.captured_lat,
        capturedLng: row.captured_lng,
        capturedAccuracyM: row.captured_accuracy_m,
        deviceMake: row.device_make,
        deviceModel: row.device_model,
        extraMetadata: row.extra_metadata,
        folderId: row.folder_id ?? null,
        createdAt: row.created_at
      },
      fileData
    );
    onProgress?.({ done: i + 1, total: missing.length });
  }

  return { downloaded: missing.length, totalRemote: rows.length };
}

// Uploads a brand-new video/music/image file the user picked from the
// device, both to Supabase Storage + media_items row, AND caches it
// locally right away (encrypted) so it's immediately playable offline.
export async function uploadNewMedia({ userId, kind, file, title, folderId }) {
  const bucket = BUCKETS[kind];
  const path = `${userId}/${crypto.randomUUID()}-${file.name}`;

  const { error: upErr } = await supabase.storage.from(bucket).upload(path, file, {
    contentType: file.type,
    upsert: false
  });
  if (upErr) throw upErr;

  const { data: row, error: insErr } = await supabase
    .from('media_items')
    .insert({
      user_id: userId,
      kind,
      folder_id: folderId || null,
      title: title || file.name,
      storage_path: path,
      bucket,
      mime_type: file.type,
      size_bytes: file.size
    })
    .select()
    .single();
  if (insErr) throw insErr;

  await saveMediaBlob(
    {
      id: row.id,
      kind: row.kind,
      title: row.title,
      mimeType: row.mime_type,
      sizeBytes: row.size_bytes,
      folderId: row.folder_id ?? null,
      createdAt: row.created_at
    },
    file
  );

  return row;
}

// Renames a synced video/music/image item (title only — the underlying
// storage file and path are left as-is).
export async function renameMedia({ id, title }) {
  const trimmed = (title || '').trim();
  if (!trimmed) throw new Error('Name cannot be empty');

  const { error } = await supabase.from('media_items').update({ title: trimmed }).eq('id', id);
  if (error) throw error;

  await updateMediaMetaLocal(id, { title: trimmed });
  return trimmed;
}

// Deletes a synced video/music/image item: removes the file from Storage,
// deletes the media_items row, and clears the local encrypted cache.
export async function deleteMediaItem({ id }) {
  const { data: row } = await supabase.from('media_items').select('bucket, storage_path').eq('id', id).maybeSingle();

  if (row?.bucket && row?.storage_path) {
    const { error: storageErr } = await supabase.storage.from(row.bucket).remove([row.storage_path]);
    if (storageErr) {
      // eslint-disable-next-line no-console
      console.error('Failed to remove storage object', row.storage_path, storageErr);
    }
  }

  const { error } = await supabase.from('media_items').delete().eq('id', id);
  if (error) throw error;

  await deleteMedia(id);
}

// ---- Folders (flat, per kind) ----

export async function createFolder({ userId, kind, name }) {
  const { data: row, error } = await supabase
    .from('folders')
    .insert({ user_id: userId, kind, name })
    .select()
    .single();
  if (error) throw error;

  const folder = { id: row.id, kind: row.kind, name: row.name, createdAt: row.created_at };
  await saveFolderLocal(folder);
  return folder;
}

// Pulls all folders of a given kind for the logged-in user and caches
// them locally, so folder names still show up offline.
export async function syncFoldersToLocal(kind) {
  const { data: rows, error } = await supabase
    .from('folders')
    .select('*')
    .eq('kind', kind)
    .order('created_at', { ascending: true });
  if (error) throw error;

  const folders = rows.map((row) => ({ id: row.id, kind: row.kind, name: row.name, createdAt: row.created_at }));
  for (const folder of folders) {
    await saveFolderLocal(folder);
  }
  return folders;
}

export async function renameFolder({ id, name }) {
  const trimmed = (name || '').trim();
  if (!trimmed) throw new Error('Name cannot be empty');

  const { error } = await supabase.from('folders').update({ name: trimmed }).eq('id', id);
  if (error) throw error;

  await updateFolderLocal(id, { name: trimmed });
  return trimmed;
}

// Deletes a folder. Items inside it are NOT deleted — media_items.folder_id
// is set to null by the DB (see schema: folder_id ... on delete set null),
// so they simply fall back into "Unfiled".
export async function deleteFolder(id) {
  const { error } = await supabase.from('folders').delete().eq('id', id);
  if (error) throw error;
  await deleteFolderLocal(id);
}

// Uploads locally-captured photos (taken in-app) up to Supabase, including
// their EXIF-style metadata (location, device info).
export async function syncCapturedImages(userId) {
  const { data: existingRows } = await supabase.from('media_items').select('id').eq('kind', 'image');
  const existingIds = new Set((existingRows || []).map((r) => r.id));

  const local = await listCapturedImages();
  const pending = local.filter((img) => !existingIds.has(img.id));

  for (const img of pending) {
    const blob = await getCapturedImageBlob(img.id);
    const bucket = BUCKETS.image;
    const path = `${userId}/${img.id}-capture.jpg`;

    const { error: upErr } = await supabase.storage.from(bucket).upload(path, blob, {
      contentType: blob.type || 'image/jpeg',
      upsert: true
    });
    if (upErr) {
      // eslint-disable-next-line no-console
      console.error('Upload failed for captured image', img.id, upErr);
      continue;
    }

    await supabase.from('media_items').upsert({
      id: img.id,
      user_id: userId,
      kind: 'image',
      title: img.title || 'Captured photo',
      storage_path: path,
      bucket,
      mime_type: blob.type || 'image/jpeg',
      size_bytes: blob.size,
      captured_lat: img.lat ?? null,
      captured_lng: img.lng ?? null,
      captured_accuracy_m: img.accuracy ?? null,
      captured_altitude: img.altitude ?? null,
      device_make: img.deviceMake ?? null,
      device_model: img.deviceModel ?? null,
      extra_metadata: img.extra ?? null
    });
  }

  return { uploaded: pending.length };
}

// Renames a camera-captured photo. If it has already been synced up as a
// media_items row, that row's title is updated too; if it's still
// local-only, this just patches the local record.
export async function renameCapturedImage({ id, title }) {
  const trimmed = (title || '').trim();
  if (!trimmed) throw new Error('Name cannot be empty');

  const { error } = await supabase.from('media_items').update({ title: trimmed }).eq('id', id);
  if (error) {
    // eslint-disable-next-line no-console
    console.error('Failed to rename synced copy of captured image', id, error);
  }

  await updateCapturedImageLocal(id, { title: trimmed });
  return trimmed;
}

// Deletes a camera-captured photo, including its synced Storage copy /
// media_items row if one exists.
export async function deleteCapturedImage(id) {
  const { data: row } = await supabase.from('media_items').select('bucket, storage_path').eq('id', id).maybeSingle();

  if (row?.bucket && row?.storage_path) {
    const { error: storageErr } = await supabase.storage.from(row.bucket).remove([row.storage_path]);
    if (storageErr) {
      // eslint-disable-next-line no-console
      console.error('Failed to remove storage object', row.storage_path, storageErr);
    }
    const { error: rowErr } = await supabase.from('media_items').delete().eq('id', id);
    if (rowErr) {
      // eslint-disable-next-line no-console
      console.error('Failed to delete synced media_items row', id, rowErr);
    }
  }

  await deleteCapturedImageLocal(id);
}

// Flushes buffered continuous-location points up to Supabase.
export async function syncLocationHistory(userId) {
  const pending = await listUnsyncedLocationPoints();
  if (pending.length === 0) return { uploaded: 0 };

  const rows = pending.map((p) => ({
    user_id: userId,
    lat: p.lat,
    lng: p.lng,
    accuracy_m: p.accuracy ?? null,
    altitude: p.altitude ?? null,
    speed: p.speed ?? null,
    heading: p.heading ?? null,
    recorded_at: new Date(p.recorded_at).toISOString()
  }));

  const { error } = await supabase.from('location_history').insert(rows);
  if (error) throw error;

  await markLocationPointsSynced(pending.map((p) => p.id));
  return { uploaded: pending.length };
}
