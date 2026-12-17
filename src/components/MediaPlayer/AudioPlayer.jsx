import { useEffect, useRef, useState } from 'react';

const SPEEDS = [0.75, 1, 1.25, 1.5, 2];

export default function AudioPlayer({ src, title, onClose }) {
  const audioRef = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const [speedIdx, setSpeedIdx] = useState(1);
  const [loop, setLoop] = useState(false);

  useEffect(() => {
    const a = audioRef.current;
    if (!a) return;
    a.play();
    setPlaying(true);
    const onTime = () => setProgress(a.currentTime);
    const onMeta = () => setDuration(a.duration || 0);
    a.addEventListener('timeupdate', onTime);
    a.addEventListener('loadedmetadata', onMeta);
    return () => {
      a.removeEventListener('timeupdate', onTime);
      a.removeEventListener('loadedmetadata', onMeta);
    };
  }, [src]);

  const togglePlay = () => {
    const a = audioRef.current;
    if (a.paused) {
      a.play();
      setPlaying(true);
    } else {
      a.pause();
      setPlaying(false);
    }
  };

  const seek = (e) => {
    const a = audioRef.current;
    a.currentTime = Number(e.target.value);
    setProgress(a.currentTime);
  };

  const cycleSpeed = () => {
    const next = (speedIdx + 1) % SPEEDS.length;
    setSpeedIdx(next);
    audioRef.current.playbackRate = SPEEDS[next];
  };

  const fmt = (s) => {
    if (!s || Number.isNaN(s)) return '0:00';
    const m = Math.floor(s / 60);
    const sec = Math.floor(s % 60)
      .toString()
      .padStart(2, '0');
    return `${m}:${sec}`;
  };

  return (
    <div
      style={{
        position: 'fixed',
        left: 0,
        right: 0,
        bottom: 0,
        maxWidth: 560,
        margin: '0 auto',
        background: 'var(--bg-elevated)',
        borderTop: '1px solid var(--border-color)',
        padding: '10px 16px 16px',
        zIndex: 100,
        boxShadow: 'var(--shadow)'
      }}
    >
      <audio ref={audioRef} src={src} loop={loop} />
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
          <div
            style={{
              width: 36,
              height: 36,
              borderRadius: 8,
              background: 'var(--accent)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#1a1a1a',
              flexShrink: 0
            }}
          >
            ♪
          </div>
          <span style={{ fontSize: 13, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {title}
          </span>
        </div>
        <button className="icon-btn" onClick={onClose}>
          ✕
        </button>
      </div>

      <input
        type="range"
        min={0}
        max={duration || 0}
        value={progress}
        onChange={seek}
        style={{ width: '100%', marginTop: 6, accentColor: 'var(--accent)' }}
      />
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--text-muted)' }}>
        <span>{fmt(progress)}</span>
        <span>{fmt(duration)}</span>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 20, marginTop: 6 }}>
        <button className="icon-btn" onClick={cycleSpeed}>
          {SPEEDS[speedIdx]}x
        </button>
        <button className="icon-btn" style={{ fontSize: 24 }} onClick={togglePlay}>
          {playing ? '⏸' : '▶'}
        </button>
        <button
          className="icon-btn"
          style={{ color: loop ? 'var(--accent)' : undefined }}
          onClick={() => setLoop((l) => !l)}
        >
          ⟲
        </button>
      </div>
    </div>
  );
}
