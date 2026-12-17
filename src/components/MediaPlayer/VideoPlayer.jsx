import { useEffect, useRef, useState } from 'react';

const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2];

export default function VideoPlayer({ src, title, onClose }) {
  const videoRef = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [speedIdx, setSpeedIdx] = useState(2);

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    const onTime = () => setProgress(v.currentTime);
    const onMeta = () => setDuration(v.duration || 0);
    v.addEventListener('timeupdate', onTime);
    v.addEventListener('loadedmetadata', onMeta);
    return () => {
      v.removeEventListener('timeupdate', onTime);
      v.removeEventListener('loadedmetadata', onMeta);
    };
  }, [src]);

  const togglePlay = () => {
    const v = videoRef.current;
    if (v.paused) {
      v.play();
      setPlaying(true);
    } else {
      v.pause();
      setPlaying(false);
    }
  };

  const seek = (e) => {
    const v = videoRef.current;
    v.currentTime = Number(e.target.value);
    setProgress(v.currentTime);
  };

  const cycleSpeed = () => {
    const next = (speedIdx + 1) % SPEEDS.length;
    setSpeedIdx(next);
    videoRef.current.playbackRate = SPEEDS[next];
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
        inset: 0,
        background: '#000',
        zIndex: 100,
        display: 'flex',
        flexDirection: 'column'
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', padding: 12, color: '#fff' }}>
        <span style={{ fontWeight: 600, fontSize: 14 }}>{title}</span>
        <button className="icon-btn" style={{ color: '#fff' }} onClick={onClose}>
          ✕
        </button>
      </div>

      <video
        ref={videoRef}
        src={src}
        style={{ flex: 1, width: '100%', objectFit: 'contain', background: '#000' }}
        onClick={togglePlay}
        playsInline
        controlsList="nodownload noremoteplayback"
        disablePictureInPicture={false}
      />

      <div style={{ padding: '10px 16px', color: '#fff' }}>
        <input
          type="range"
          min={0}
          max={duration || 0}
          value={progress}
          onChange={seek}
          style={{ width: '100%', accentColor: '#ffa116' }}
        />
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#9a9a9a' }}>
          <span>{fmt(progress)}</span>
          <span>{fmt(duration)}</span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginTop: 8 }}>
          <button className="icon-btn" style={{ color: '#fff', fontSize: 22 }} onClick={togglePlay}>
            {playing ? '⏸' : '▶'}
          </button>
          <button className="icon-btn" style={{ color: '#fff' }} onClick={cycleSpeed}>
            {SPEEDS[speedIdx]}x
          </button>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flex: 1 }}>
            <span>🔊</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={volume}
              onChange={(e) => {
                const v = Number(e.target.value);
                setVolume(v);
                videoRef.current.volume = v;
              }}
              style={{ flex: 1, accentColor: '#ffa116' }}
            />
          </div>
          <button
            className="icon-btn"
            style={{ color: '#fff' }}
            onClick={() => videoRef.current.requestFullscreen?.()}
          >
            ⛶
          </button>
        </div>
      </div>
    </div>
  );
}
