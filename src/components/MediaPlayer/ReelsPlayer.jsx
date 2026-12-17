import { useEffect, useRef, useState, useCallback } from 'react';
import { getPlayableUrl } from '../../lib/db';

// Fullscreen, reels-style vertical feed.
// - Every video is shown in the same fixed aspect-ratio frame (9:16), cropped
//   to fill it, so playback always looks uniform regardless of source size.
// - No scrub bar, no play/pause button — videos autoplay and advance on swipe.
// - Only a close (X) and a mute toggle are shown.
// - Blob URLs are decrypted lazily (current + neighbors) and revoked once
//   they scroll far out of view, so large folders don't blow up memory.
const KEEP_RADIUS = 1; // how many slides on each side to keep decrypted

export default function ReelsPlayer({ items, startIndex = 0, onClose }) {
  const [activeIndex, setActiveIndex] = useState(startIndex);
  const [urls, setUrls] = useState({}); // id -> blob url
  const [muted, setMuted] = useState(true);
  const containerRef = useRef(null);
  const slideRefs = useRef({});
  const videoRefs = useRef({});
  const urlsRef = useRef({});

  urlsRef.current = urls;

  // Jump to the requested start slide on mount (no smooth scroll, instant).
  useEffect(() => {
    const el = slideRefs.current[startIndex];
    if (el) el.scrollIntoView({ block: 'start' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Load/unload blob URLs for slides near the active one.
  useEffect(() => {
    let cancelled = false;

    const wanted = new Set();
    for (let i = activeIndex - KEEP_RADIUS; i <= activeIndex + KEEP_RADIUS; i++) {
      if (i >= 0 && i < items.length) wanted.add(items[i].id);
    }

    (async () => {
      for (const item of items) {
        if (wanted.has(item.id) && !urlsRef.current[item.id]) {
          const url = await getPlayableUrl(item.id);
          if (cancelled) return;
          setUrls((prev) => ({ ...prev, [item.id]: url }));
        }
      }
    })();

    // Revoke anything no longer needed.
    setUrls((prev) => {
      const next = {};
      let changed = false;
      for (const [id, url] of Object.entries(prev)) {
        if (wanted.has(id)) {
          next[id] = url;
        } else {
          URL.revokeObjectURL(url);
          changed = true;
        }
      }
      return changed ? next : prev;
    });

    return () => {
      cancelled = true;
    };
  }, [activeIndex, items]);

  // Revoke everything on unmount.
  useEffect(() => {
    return () => {
      Object.values(urlsRef.current).forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  // Track which slide is centered and play only that video.
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const idx = Number(entry.target.dataset.index);
          const video = videoRefs.current[items[idx]?.id];
          if (entry.isIntersecting && entry.intersectionRatio > 0.6) {
            setActiveIndex(idx);
            if (video) {
              video.currentTime = 0;
              video.play().catch(() => {});
            }
          } else if (video) {
            video.pause();
          }
        });
      },
      { root: container, threshold: [0, 0.6, 1] }
    );

    Object.values(slideRefs.current).forEach((el) => el && observer.observe(el));
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, urls]);

  const toggleMute = useCallback(() => {
    setMuted((m) => {
      const next = !m;
      const v = videoRefs.current[items[activeIndex]?.id];
      if (v) v.muted = next;
      return next;
    });
  }, [activeIndex, items]);

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: '#000',
        zIndex: 100
      }}
    >
      <div
        ref={containerRef}
        style={{
          height: '100%',
          overflowY: 'scroll',
          scrollSnapType: 'y mandatory',
          WebkitOverflowScrolling: 'touch'
        }}
      >
        {items.map((item, idx) => (
          <div
            key={item.id}
            ref={(el) => (slideRefs.current[idx] = el)}
            data-index={idx}
            style={{
              height: '100dvh',
              scrollSnapAlign: 'start',
              scrollSnapStop: 'always',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              position: 'relative'
            }}
          >
            <div className="reels-frame">
              {urls[item.id] ? (
                <video
                  ref={(el) => (videoRefs.current[item.id] = el)}
                  src={urls[item.id]}
                  className="reels-frame__video"
                  playsInline
                  loop
                  muted={muted}
                  preload="metadata"
                  disablePictureInPicture
                  controls={false}
                  controlsList="nodownload noremoteplayback nofullscreen"
                  onClick={toggleMute}
                />
              ) : (
                <div className="reels-frame__loading">Loading…</div>
              )}
            </div>

            <div className="reels-title">{item.title}</div>
          </div>
        ))}
      </div>

      <div className="reels-topbar">
        <span className="reels-counter">
          {activeIndex + 1} / {items.length}
        </span>
        <button className="icon-btn" style={{ color: '#fff' }} onClick={onClose} aria-label="Close">
          ✕
        </button>
      </div>

      <button className="reels-mute" onClick={toggleMute} aria-label={muted ? 'Unmute' : 'Mute'}>
        {muted ? '🔇' : '🔊'}
      </button>
    </div>
  );
}
