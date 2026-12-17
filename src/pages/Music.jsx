import { useEffect, useRef, useState } from 'react';
import TopBar from '../components/TopBar';
import BottomNav from '../components/BottomNav';
import FolderGrid from '../components/FolderGrid';
import ItemMenu from '../components/ItemMenu';
import AudioPlayer from '../components/MediaPlayer/AudioPlayer';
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

export default function Music() {
  const { user } = useAuth();
  const [items, setItems] = useState([]);
  const [folders, setFolders] = useState([]);
  const [activeFolder, setActiveFolder] = useState(null); // null | { id, name }
  const [nowPlaying, setNowPlaying] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(null);
  const [creatingFolder, setCreatingFolder] = useState(false);
  const fileInputRef = useRef(null);

  const refresh = async () => {
    const [data, f] = await Promise.all([listMediaByKind('music'), listFoldersByKind('music')]);
    setItems(data.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)));
    setFolders(f);
    syncFoldersToLocal('music')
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

  const handleUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setUploading(true);
    const failed = [];
    try {
      for (let i = 0; i < files.length; i++) {
        setUploadProgress({ done: i, total: files.length });
        try {
          await uploadNewMedia({ userId: user.id, kind: 'music', file: files[i], folderId: activeFolder?.id ?? null });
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
      const folder = await createFolder({ userId: user.id, kind: 'music', name });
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
    if (!confirm(`Delete folder "${folder.name}"? Tracks inside it will move to Unfiled.`)) return;
    try {
      await deleteFolder(folder.id);
      if (activeFolder?.id === folder.id) setActiveFolder(null);
      await refresh();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleRenameItem = async (item) => {
    const title = prompt('Rename track', item.title);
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
      <TopBar title="music" />
      <div className="page-content" style={{ paddingBottom: nowPlaying ? 170 : 90 }}>
        {!activeFolder ? (
          <>
            <FolderGrid
              folders={folderCounts}
              onOpen={setActiveFolder}
              onCreate={handleCreateFolder}
              creating={creatingFolder}
              emptyHint="Create one, then upload tracks into it."
              onRename={handleRenameFolder}
              onDelete={handleDeleteFolder}
            />

            {unfiledCount > 0 && (
              <div className="list-row" onClick={() => setActiveFolder({ id: null, name: 'Unfiled' })}>
                <div className="list-row__art">♪</div>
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
              <input ref={fileInputRef} type="file" accept="audio/*" multiple hidden onChange={handleUpload} />
              <button className="btn" onClick={() => fileInputRef.current.click()} disabled={uploading}>
                {uploading
                  ? uploadProgress
                    ? `Uploading ${uploadProgress.done + 1}/${uploadProgress.total}…`
                    : 'Uploading…'
                  : '+ Upload Music'}
              </button>
            </div>
            <div style={{ fontWeight: 700, marginBottom: 10 }}>{activeFolder.name}</div>

            {visibleItems.length === 0 && (
              <div className="empty-state">
                <p>No tracks in this folder yet.</p>
              </div>
            )}

            {visibleItems.map((item) => (
              <div key={item.id} className="list-row" onClick={() => handlePlay(item)}>
                <div className="list-row__art">♪</div>
                <div className="list-row__meta">
                  <div className="list-row__title">{item.title}</div>
                  <div className="list-row__sub">
                    {item.sizeBytes ? `${(item.sizeBytes / 1024 / 1024).toFixed(1)} MB` : 'Audio'}
                  </div>
                </div>
                <ItemMenu onRename={() => handleRenameItem(item)} onDelete={() => handleDeleteItem(item)} />
              </div>
            ))}
          </>
        )}
      </div>
      <BottomNav />
      {nowPlaying && <AudioPlayer src={nowPlaying.url} title={nowPlaying.title} onClose={closePlayer} />}
    </>
  );
}
