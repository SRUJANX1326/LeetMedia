import { useState } from 'react';
import ItemMenu from './ItemMenu';

// folders: [{ id, name, count }]
export default function FolderGrid({ folders, onOpen, onCreate, creating, emptyHint, onRename, onDelete }) {
  const [showInput, setShowInput] = useState(false);
  const [name, setName] = useState('');

  const submit = async () => {
    const trimmed = name.trim();
    if (!trimmed || creating) return;
    await onCreate(trimmed);
    setName('');
    setShowInput(false);
  };

  return (
    <div>
      {showInput ? (
        <div className="card" style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <input
            className="input"
            style={{ marginBottom: 0, flex: 1 }}
            autoFocus
            placeholder="Folder name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && submit()}
          />
          <button className="btn" onClick={submit} disabled={creating}>
            {creating ? '…' : 'Add'}
          </button>
          <button
            className="btn secondary"
            onClick={() => {
              setShowInput(false);
              setName('');
            }}
          >
            ✕
          </button>
        </div>
      ) : (
        <button className="btn secondary" style={{ width: '100%', marginBottom: 10 }} onClick={() => setShowInput(true)}>
          + New Folder
        </button>
      )}

      {folders.length === 0 && !showInput && (
        <div className="empty-state">
          <p>No folders yet.</p>
          <p style={{ fontSize: 12 }}>{emptyHint || 'Create one to start organizing.'}</p>
        </div>
      )}

      {folders.map((f) => (
        <div key={f.id} className="list-row" onClick={() => onOpen(f)}>
          <div className="list-row__art">📁</div>
          <div className="list-row__meta">
            <div className="list-row__title">{f.name}</div>
            <div className="list-row__sub">
              {f.count} item{f.count === 1 ? '' : 's'}
            </div>
          </div>
          {(onRename || onDelete) && (
            <ItemMenu
              onRename={onRename ? () => onRename(f) : undefined}
              onDelete={onDelete ? () => onDelete(f) : undefined}
            />
          )}
        </div>
      ))}
    </div>
  );
}
