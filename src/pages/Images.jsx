import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import TopBar from '../components/TopBar';
import BottomNav from '../components/BottomNav';
import FolderGrid from '../components/FolderGrid';
import ItemMenu from '../components/ItemMenu';
import { listMediaByKind, listCapturedImages, getPlayableUrl, getCapturedImageUrl, listFoldersByKind } from '../lib/db';
import {
  uploadNewMedia,
  createFolder,
  syncFoldersToLocal,
  renameMedia,
  deleteMediaItem,
  renameFolder,
  deleteFolder,
  renameCapturedImage,
  deleteCapturedImage
} from '../lib/sync';
import { useAuth } from '../context/AuthContext';

export default function Images() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [synced, setSynced] = useState([]);
  const [captured, setCaptured] = useState([]);
  const [folders, setFolders] = useState([]);
  const [activeFolder, setActiveFolder] = useState(null); // null | 'camera' | { id, name }
  const [thumbs, setThumbs] = useState({});
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(null);
  const [creatingFolder, setCreatingFolder] = useState(false);
  const fileInputRef = useRef(null);

  const refresh = async () => {
    const [s, c, f] = await Promise.all([listMediaByKind('image'), listCapturedImages(), listFoldersByKind('image')]);
    setSynced(s.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)));
    setCaptured(c.sort((a, b) => b.capturedAt - a.capturedAt));
    setFolders(f);
    syncFoldersToLocal('image')
      .then(setFolders)
      .catch(() => {});
  };

  useEffect(() => {
    refresh();
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const entries = {};
      for (const item of synced) {
        entries[`s-${item.id}`] = await getPlayableUrl(item.id);
      }
      for (const item of captured) {
        entries[`c-${item.id}`] = await getCapturedImageUrl(item.id);
      }
      if (!cancelled) setThumbs(entries);
    })();
    return () => {
      cancelled = true;
    };
  }, [synced, captured]);

  const handleUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setUploading(true);
    const failed = [];
    try {
      for (let i = 0; i < files.length; i++) {
        setUploadProgress({ done: i, total: files.length });
        try {
          await uploadNewMedia({
            userId: user.id,
            kind: 'image',
            file: files[i],
            folderId: activeFolder && activeFolder !== 'camera' ? activeFolder.id : null
          });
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
      const folder = await createFolder({ userId: user.id, kind: 'image', name });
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
    if (!confirm(`Delete folder "${folder.name}"? Images inside it will move to Unfiled.`)) return;
    try {
      await deleteFolder(folder.id);
      if (activeFolder?.id === folder.id) setActiveFolder(null);
      await refresh();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleRenameSynced = async (item) => {
    const title = prompt('Rename image', item.title);
    if (title == null) return;
    try {
      await renameMedia({ id: item.id, title });
      await refresh();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleDeleteSynced = async (item) => {
    if (!confirm(`Delete "${item.title}"? This cannot be undone.`)) return;
    try {
      await deleteMediaItem({ id: item.id });
      await refresh();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleRenameCaptured = async (item) => {
    const title = prompt('Rename photo', item.title);
    if (title == null) return;
    try {
      await renameCapturedImage({ id: item.id, title });
      await refresh();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleDeleteCaptured = async (item) => {
    if (!confirm(`Delete "${item.title}"? This cannot be undone.`)) return;
    try {
      await deleteCapturedImage(item.id);
      await refresh();
    } catch (err) {
      alert(err.message);
    }
  };

  const folderCounts = folders.map((f) => ({
    ...f,
    count: synced.filter((i) => i.folderId === f.id).length
  }));
  const unfiledCount = synced.filter((i) => !i.folderId).length;

  const visibleItems =
    activeFolder && activeFolder !== 'camera'
      ? synced
          .filter((i) => (i.folderId || null) === (activeFolder.id || null))
          .map((s) => ({ ...s, key: `s-${s.id}` }))
      : [];

  return (
    <>
      <TopBar title="images" />
      <div className="page-content">
        {!activeFolder ? (
          <>
            <FolderGrid
              folders={folderCounts}
              onOpen={setActiveFolder}
              onCreate={handleCreateFolder}
              creating={creatingFolder}
              emptyHint="Create one, then upload images into it."
              onRename={handleRenameFolder}
              onDelete={handleDeleteFolder}
            />

            <div className="list-row" onClick={() => setActiveFolder('camera')}>
              <div className="list-row__art">📷</div>
              <div className="list-row__meta">
                <div className="list-row__title">Camera</div>
                <div className="list-row__sub">
                  {captured.length} item{captured.length === 1 ? '' : 's'}
                </div>
              </div>
            </div>

            {unfiledCount > 0 && (
              <div className="list-row" onClick={() => setActiveFolder({ id: null, name: 'Unfiled' })}>
                <div className="list-row__art">🖼</div>
                <div className="list-row__meta">
                  <div className="list-row__title">Unfiled</div>
                  <div className="list-row__sub">
                    {unfiledCount} item{unfiledCount === 1 ? '' : 's'}
                  </div>
                </div>
              </div>
            )}
          </>
        ) : activeFolder === 'camera' ? (
          <>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
              <button className="btn secondary" onClick={() => setActiveFolder(null)}>
                ← Back
              </button>
              <button className="btn" onClick={() => navigate('/camera')}>
                📷 Capture
              </button>
            </div>
            <div style={{ fontWeight: 700, marginBottom: 10 }}>Camera</div>

            {captured.length === 0 && (
              <div className="empty-state">
                <p>No captured photos yet.</p>
              </div>
            )}

            <div className="grid-3">
              {captured.map((item) => (
                <div key={item.id} className="thumb" onClick={() => navigate(`/image/${item.id}`)}>
                  {thumbs[`c-${item.id}`] ? <img src={thumbs[`c-${item.id}`]} alt={item.title} /> : null}
                  <ItemMenu
                    className="thumb__menu"
                    onRename={() => handleRenameCaptured(item)}
                    onDelete={() => handleDeleteCaptured(item)}
                  />
                </div>
              ))}
            </div>
          </>
        ) : (
          <>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
              <button className="btn secondary" onClick={() => setActiveFolder(null)}>
                ← Back
              </button>
              <input ref={fileInputRef} type="file" accept="image/*" multiple hidden onChange={handleUpload} />
              <button className="btn" onClick={() => fileInputRef.current.click()} disabled={uploading}>
                {uploading
                  ? uploadProgress
                    ? `Uploading ${uploadProgress.done + 1}/${uploadProgress.total}…`
                    : 'Uploading…'
                  : '+ Upload'}
              </button>
            </div>
            <div style={{ fontWeight: 700, marginBottom: 10 }}>{activeFolder.name}</div>

            {visibleItems.length === 0 && (
              <div className="empty-state">
                <p>No images in this folder yet.</p>
              </div>
            )}

            <div className="grid-3">
              {visibleItems.map((item) => (
                <div key={item.key} className="thumb">
                  {thumbs[item.key] ? <img src={thumbs[item.key]} alt={item.title} /> : null}
                  <ItemMenu
                    className="thumb__menu"
                    onRename={() => handleRenameSynced(item)}
                    onDelete={() => handleDeleteSynced(item)}
                  />
                </div>
              ))}
            </div>
          </>
        )}
      </div>
      <BottomNav />
    </>
  );
}
