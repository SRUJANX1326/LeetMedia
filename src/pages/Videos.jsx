import { useEffect, useRef, useState } from 'react';
import TopBar from '../components/TopBar';
import BottomNav from '../components/BottomNav';
import FolderGrid from '../components/FolderGrid';
import ItemMenu from '../components/ItemMenu';
import VideoPlayer from '../components/MediaPlayer/VideoPlayer';
import ReelsPlayer from '../components/MediaPlayer/ReelsPlayer';
import { listMediaByKind, getPlayableUrl, listFoldersByKind } from '../lib/db';
import {
  uploadNewMedia,
  createFolder,
  syncFoldersToLocal,
  renameMedia,
  deleteMediaItem,
  renameFolder,
  deleteFolder
} from '../lib/sync';
import { useAuth } from '../context/AuthContext';

// Fisher-Yates shuffle — returns a new array, random order every call.
function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export default function Videos() {
  const { user } = useAuth();
  const [items, setItems] = useState([]);
  const [folders, setFolders] = useState([]);
  const [activeFolder, setActiveFolder] = useState(null); // null | { id, name }
  const [nowPlaying, setNowPlaying] = useState(null);
  const [reelsQueue, setReelsQueue] = useState(null); // shuffled items | null
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(null);
  const [creatingFolder, setCreatingFolder] = useState(false);
  const fileInputRef = useRef(null);

  const refresh = async () => {
    const [data, f] = await Promise.all([listMediaByKind('video'), listFoldersByKind('video')]);
    setItems(data.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)));
    setFolders(f);
    syncFoldersToLocal('video')
      .then(setFolders)
      .catch(() => {});
  };

  useEffect(() => {
    refresh();
  }, []);

  const handlePlay = async (item) => {
    const url = await getPlayableUrl(item.id);
    setNowPlaying({ url, title: item.title, itemId: item.id });
  };

  const closePlayer = () => {
    if (nowPlaying?.url) URL.revokeObjectURL(nowPlaying.url);
    setNowPlaying(null);
  };

  const openReels = () => {
    if (visibleItems.length === 0) return;
    setReelsQueue(shuffle(visibleItems));
  };

  const handleUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setUploading(true);
    const failed = [];
    try {
      for (let i = 0; i < files.length; i++) {
        setUploadProgress({ done: i, total: files.length });
        try {
          await uploadNewMedia({ userId: user.id, kind: 'video', file: files[i], folderId: activeFolder?.id ?? null });
        } catch (err) {
          failed.push(`${files[i].name}: ${err.message}`);
        }
      }
      await refresh();
      if (failed.length > 0) alert(`Some uploads failed:\n${failed.join('\n')}`);
    } finally {
      setUploading(false);
      setUploadProgress(null);
      e.target.value = '';
    }
  };

  const handleCreateFolder = async (name) => {
    setCreatingFolder(true);
    try {
      const folder = await createFolder({ userId: user.id, kind: 'video', name });
      await refresh();
      setActiveFolder(folder);
    } catch (err) {
      alert(err.message);
    } finally {
      setCreatingFolder(false);
    }
  };

  const handleRenameFolder = async (folder) => {
    const name = prompt('Rename folder', folder.name);
    if (name == null) return;
    try {
      await renameFolder({ id: folder.id, name });
      await refresh();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleDeleteFolder = async (folder) => {
    if (!confirm(`Delete folder "${folder.name}"? Videos inside it will move to Unfiled.`)) return;
    try {
      await deleteFolder(folder.id);
      if (activeFolder?.id === folder.id) setActiveFolder(null);
      await refresh();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleRenameItem = async (item) => {
    const title = prompt('Rename video', item.title);
    if (title == null) return;
    try {
      await renameMedia({ id: item.id, title });
      await refresh();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleDeleteItem = async (item) => {
    if (!confirm(`Delete "${item.title}"? This cannot be undone.`)) return;
    try {
      if (nowPlaying && item.id === nowPlaying.itemId) closePlayer();
      await deleteMediaItem({ id: item.id });
      await refresh();
    } catch (err) {
      alert(err.message);
    }
  };

  const folderCounts = folders.map((f) => ({
    ...f,
    count: items.filter((i) => i.folderId === f.id).length
  }));
  const unfiledCount = items.filter((i) => !i.folderId).length;
  const visibleItems = activeFolder ? items.filter((i) => (i.folderId || null) === (activeFolder.id || null)) : [];

  return (
    <>
      <TopBar title="videos" />
      <div className="page-content">
        {!activeFolder ? (
          <>
            <FolderGrid
              folders={folderCounts}
              onOpen={setActiveFolder}
              onCreate={handleCreateFolder}
              creating={creatingFolder}
              emptyHint="Create one, then upload videos into it."
              onRename={handleRenameFolder}
              onDelete={handleDeleteFolder}
            />

            {unfiledCount > 0 && (
              <div className="list-row" onClick={() => setActiveFolder({ id: null, name: 'Unfiled' })}>
                <div className="list-row__art">▶</div>
                <div className="list-row__meta">
                  <div className="list-row__title">Unfiled</div>
                  <div className="list-row__sub">
                    {unfiledCount} item{unfiledCount === 1 ? '' : 's'}
                  </div>
                </div>
              </div>
            )}
          </>
        ) : (
          <>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
              <button className="btn secondary" onClick={() => setActiveFolder(null)}>
                ← Back
              </button>
              <input ref={fileInputRef} type="file" accept="video/*" multiple hidden onChange={handleUpload} />
              <button className="btn" onClick={() => fileInputRef.current.click()} disabled={uploading}>
                {uploading
                  ? uploadProgress
                    ? `Uploading ${uploadProgress.done + 1}/${uploadProgress.total}…`
                    : 'Uploading…'
                  : '+ Upload Video'}
              </button>
            </div>
            <div style={{ fontWeight: 700, marginBottom: 10 }}>{activeFolder.name}</div>

            {visibleItems.length === 0 && (
              <div className="empty-state">
                <p>No videos in this folder yet.</p>
              </div>
            )}

            {visibleItems.length > 0 && (
              <div className="card" style={{ display: 'flex', gap: 10, alignItems: 'center', marginBottom: 12 }}>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 600, fontSize: 13 }}>How do you want to watch?</div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    Tap a video below to pick one, or shuffle into a reels feed.
                  </div>
                </div>
                <button className="btn" onClick={openReels}>
                  🔀 Reels
                </button>
              </div>
            )}

            {visibleItems.map((item) => (
              <div key={item.id} className="list-row" onClick={() => handlePlay(item)}>
                <div className="list-row__art">▶</div>
                <div className="list-row__meta">
                  <div className="list-row__title">{item.title}</div>
                  <div className="list-row__sub">
                    {item.sizeBytes ? `${(item.sizeBytes / 1024 / 1024).toFixed(1)} MB` : 'Video'}
                  </div>
                </div>
                <ItemMenu onRename={() => handleRenameItem(item)} onDelete={() => handleDeleteItem(item)} />
              </div>
            ))}
          </>
        )}
      </div>
      <BottomNav />
      {nowPlaying && <VideoPlayer src={nowPlaying.url} title={nowPlaying.title} onClose={closePlayer} />}
      {reelsQueue && (
        <ReelsPlayer items={reelsQueue} startIndex={0} onClose={() => setReelsQueue(null)} />
      )}
    </>
  );
}
