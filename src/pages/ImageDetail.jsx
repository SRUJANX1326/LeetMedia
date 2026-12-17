import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import TopBar from '../components/TopBar';
import { listCapturedImages, getCapturedImageUrl } from '../lib/db';
import { renameCapturedImage, deleteCapturedImage } from '../lib/sync';

export default function ImageDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [meta, setMeta] = useState(null);
  const [url, setUrl] = useState(null);

  const load = async () => {
    const all = await listCapturedImages();
    const found = all.find((i) => i.id === id);
    setMeta(found || null);
    if (found) setUrl(await getCapturedImageUrl(id));
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const handleRename = async () => {
    if (!meta) return;
    const title = prompt('Rename photo', meta.title);
    if (title == null) return;
    try {
      await renameCapturedImage({ id: meta.id, title });
      await load();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleDelete = async () => {
    if (!meta) return;
    if (!confirm(`Delete "${meta.title}"? This cannot be undone.`)) return;
    try {
      await deleteCapturedImage(meta.id);
      navigate('/images');
    } catch (err) {
      alert(err.message);
    }
  };

  if (!meta) {
    return (
      <>
        <TopBar title="photo" />
        <div className="page-content center-screen">
          <div className="spinner" />
        </div>
      </>
    );
  }

  const hasLocation = meta.lat != null && meta.lng != null;

  return (
    <>
      <TopBar title="photo" />
      <div className="page-content">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10, gap: 8 }}>
          <button className="btn secondary" onClick={() => navigate(-1)}>
            ← Back
          </button>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn secondary" onClick={handleRename}>
              ✏️ Rename
            </button>
            <button className="btn danger" onClick={handleDelete}>
              🗑 Delete
            </button>
          </div>
        </div>

        {url && <img src={url} alt={meta.title} style={{ width: '100%', borderRadius: 12, marginBottom: 12 }} />}

        <div className="card">
          <p style={{ margin: '4px 0', fontSize: 13 }}>
            <strong>Title:</strong> {meta.title}
          </p>
          <p style={{ margin: '4px 0', fontSize: 13 }}>
            <strong>Taken:</strong> {new Date(meta.capturedAt).toLocaleString()}
          </p>
          {hasLocation && (
            <>
              <p style={{ margin: '4px 0', fontSize: 13 }}>
                <strong>Coordinates:</strong> {meta.lat.toFixed(6)}, {meta.lng.toFixed(6)}
              </p>
              {meta.accuracy != null && (
                <p style={{ margin: '4px 0', fontSize: 13 }}>
                  <strong>Accuracy:</strong> ±{Math.round(meta.accuracy)} m
                </p>
              )}
              {meta.altitude != null && (
                <p style={{ margin: '4px 0', fontSize: 13 }}>
                  <strong>Altitude:</strong> {Math.round(meta.altitude)} m
                </p>
              )}
            </>
          )}
          {meta.deviceModel && (
            <p style={{ margin: '4px 0', fontSize: 13 }}>
              <strong>Device:</strong> {meta.deviceMake ? `${meta.deviceMake} ` : ''}
              {meta.deviceModel}
            </p>
          )}
        </div>

        {hasLocation && (
          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            <MapContainer
              center={[meta.lat, meta.lng]}
              zoom={15}
              style={{ height: 220, width: '100%' }}
              scrollWheelZoom={false}
            >
              <TileLayer
                attribution='&copy; OpenStreetMap contributors'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              <Marker position={[meta.lat, meta.lng]}>
                <Popup>{meta.title}</Popup>
              </Marker>
            </MapContainer>
          </div>
        )}
      </div>
    </>
  );
}
