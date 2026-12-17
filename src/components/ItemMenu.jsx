import { useEffect, useRef, useState } from 'react';

// Small "⋮" kebab button that opens a Rename / Delete dropdown.
// Stops click propagation so it can sit inside a clickable row/thumb
// without also triggering the row's own onClick (open folder, play, etc).
//
// Props:
//   onRename() -> called when "Rename" is tapped
//   onDelete() -> called when "Delete" is tapped
//   className  -> optional extra class on the wrapper (e.g. 'thumb__menu')
export default function ItemMenu({ onRename, onDelete, className = '' }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const handleClickOutside = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
    };
  }, [open]);

  const stop = (e) => e.stopPropagation();

  return (
    <div className={`list-row__actions ${className}`} ref={ref} onClick={stop}>
      <button
        type="button"
        className="item-menu-btn"
        aria-label="More options"
        onClick={(e) => {
          stop(e);
          setOpen((v) => !v);
        }}
      >
        ⋮
      </button>
      {open && (
        <div className="item-menu">
          <button
            type="button"
            className="item-menu__option"
            onClick={(e) => {
              stop(e);
              setOpen(false);
              onRename?.();
            }}
          >
            ✏️ Rename
          </button>
          <button
            type="button"
            className="item-menu__option danger"
            onClick={(e) => {
              stop(e);
              setOpen(false);
              onDelete?.();
            }}
          >
            🗑 Delete
          </button>
        </div>
      )}
    </div>
  );
}
