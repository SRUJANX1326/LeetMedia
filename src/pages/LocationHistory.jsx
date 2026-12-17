import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MapContainer, TileLayer, Marker, Polyline, Popup } from 'react-leaflet';
import TopBar from '../components/TopBar';
import { listAllLocationPoints } from '../lib/db';

export default function LocationHistory() {
  const navigate = useNavigate();
  const [points, setPoints] = useState(null); // null = loading

  useEffect(() => {
    listAllLocationPoints().then(setPoints);
  }, []);

  if (points === null) {
    return (
      <>
        <TopBar title="location" />
        <div className="page-content center-screen">
          <div className="spinner" />
        </div>
      </>
    );
  }

  const hasPoints = points.length > 0;
  // Polyline/markers want oldest -> newest order to draw the path correctly
  const chronological = [...points].reverse();
  const path = chronological.map((p) => [p.lat, p.lng]);
  const latest = chronological[chronological.length - 1];

  return (
    <>
      <TopBar title="location" />
      <div className="page-content">
        <button className="btn secondary" style={{ marginBottom: 10 }} onClick={() => navigate('/settings')}>
          ← Back to Settings
        </button>

        {!hasPoints && (
          <div className="empty-state">
            <p>No location points recorded yet.</p>
            <p style={{ fontSize: 12 }}>Turn on tracking in Settings, then come back here.</p>
          </div>
        )}

        {hasPoints && (
          <>
            <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
              <MapContainer center={path[path.length - 1]} zoom={14} style={{ height: 260, width: '100%' }}>
                <TileLayer
                  attribution="&copy; OpenStreetMap contributors"
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />
                <Polyline positions={path} pathOptions={{ color: '#ffa116', weight: 4 }} />
                <Marker position={path[path.length - 1]}>
                  <Popup>Most recent point — {new Date(latest.recorded_at).toLocaleString()}</Popup>
                </Marker>
              </MapContainer>
            </div>

            <p style={{ fontSize: 12, color: 'var(--text-muted)', margin: '10px 2px' }}>
              {points.length} point{points.length === 1 ? '' : 's'} recorded on this device ·{' '}
              {points.filter((p) => p.synced).length} synced to your account
            </p>

            {points.map((p) => (
              <div className="list-row" key={p.id} style={{ cursor: 'default' }}>
                <div className="list-row__art">📍</div>
                <div className="list-row__meta">
                  <div className="list-row__title">
                    {p.lat.toFixed(5)}, {p.lng.toFixed(5)}
                  </div>
                  <div className="list-row__sub">
                    {new Date(p.recorded_at).toLocaleString()}
                    {p.accuracy != null ? ` · ±${Math.round(p.accuracy)}m` : ''}
                    {p.synced ? ' · synced' : ' · pending sync'}
                  </div>
                </div>
              </div>
            ))}
          </>
        )}
      </div>
    </>
  );
}
