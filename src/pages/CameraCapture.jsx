import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import { Capacitor } from '@capacitor/core';
import TopBar from '../components/TopBar';
import { saveCapturedImage } from '../lib/db';
import { getCurrentPositionOnce } from '../lib/location';

export default function CameraCapture() {
  const navigate = useNavigate();
  const [preview, setPreview] = useState(null);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);

  const takePhoto = async () => {
    setBusy(true);
    setStatus('Opening camera…');
    try {
      let blob;

      if (Capacitor.isNativePlatform()) {
        const photo = await Camera.getPhoto({
          resultType: CameraResultType.Uri,
          source: CameraSource.Camera,
          quality: 90,
          saveToGallery: false // keep it out of the public gallery / file manager
        });
        const res = await fetch(photo.webPath);
        blob = await res.blob();
      } else {
        // Web fallback: plain file input pointed at the camera
        blob = await new Promise((resolve, reject) => {
          const input = document.createElement('input');
          input.type = 'file';
          input.accept = 'image/*';
          input.capture = 'environment';
          input.onchange = () => {
            if (input.files?.[0]) resolve(input.files[0]);
            else reject(new Error('No photo taken'));
          };
          input.click();
        });
      }

      setPreview(URL.createObjectURL(blob));
      setStatus('Tagging location…');

      let coords = {};
      try {
        coords = await getCurrentPositionOnce();
      } catch {
        setStatus('Location unavailable — saving without GPS tag');
      }

      const id = crypto.randomUUID();
      const record = {
        id,
        title: `Capture ${new Date().toLocaleString()}`,
        capturedAt: Date.now(),
        lat: coords.latitude ?? null,
        lng: coords.longitude ?? null,
        accuracy: coords.accuracy ?? null,
        altitude: coords.altitude ?? null,
        deviceMake: navigator.userAgentData?.brands?.[0]?.brand ?? null,
        deviceModel: navigator.platform ?? null,
        extra: {
          userAgent: navigator.userAgent,
          heading: coords.heading ?? null,
          speed: coords.speed ?? null
        }
      };

      await saveCapturedImage(record, blob);
      setStatus('Saved to your local vault ✓');
      setTimeout(() => navigate('/images'), 900);
    } catch (err) {
      setStatus(err.message || 'Failed to capture photo');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <TopBar title="capture" />
      <div className="page-content center-screen" style={{ flexDirection: 'column', gap: 16 }}>
        {preview ? (
          <img src={preview} alt="preview" style={{ maxWidth: '100%', borderRadius: 12, maxHeight: 320 }} />
        ) : (
          <div style={{ fontSize: 48 }}>📷</div>
        )}
        <button className="btn" onClick={takePhoto} disabled={busy}>
          {busy ? 'Working…' : 'Take Photo'}
        </button>
        <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{status}</p>
        <p style={{ fontSize: 12, color: 'var(--text-muted)', textAlign: 'center' }}>
          Photos are saved only inside the app's private, encrypted vault — not to your phone's public gallery
          or file manager. Location and device metadata are attached automatically.
        </p>
      </div>
    </>
  );
}
