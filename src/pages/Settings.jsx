import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import TopBar from '../components/TopBar';
import BottomNav from '../components/BottomNav';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { syncAllMediaToLocal, syncCapturedImages, syncLocationHistory } from '../lib/sync';
import { startLocationTracking, stopLocationTracking } from '../lib/location';
import { clearAllLocalData } from '../lib/db';

export default function Settings() {
  const { user, signOut } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [syncing, setSyncing] = useState(false);
  const [syncStatus, setSyncStatus] = useState('');
  const [tracking, setTracking] = useState(() => localStorage.getItem('leetmedia_tracking') === 'on');

  useEffect(() => {
    if (tracking) startLocationTracking().catch((e) => console.error(e)); // eslint-disable-line no-console
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const runFullSync = async () => {
    setSyncing(true);
    setSyncStatus('Downloading your media…');
    try {
      const res = await syncAllMediaToLocal((p) => setSyncStatus(`Downloading ${p.done}/${p.total}`));
      setSyncStatus('Uploading captured photos…');
      await syncCapturedImages(user.id);
      setSyncStatus('Uploading location history…');
      await syncLocationHistory(user.id);
      setSyncStatus(`Done. ${res.downloaded} new file(s) cached offline.`);
    } catch (err) {
      setSyncStatus(`Sync failed: ${err.message}`);
    } finally {
      setSyncing(false);
    }
  };

  const toggleTracking = async () => {
    if (tracking) {
      await stopLocationTracking();
      setTracking(false);
      localStorage.setItem('leetmedia_tracking', 'off');
    } else {
      try {
        await startLocationTracking();
        setTracking(true);
        localStorage.setItem('leetmedia_tracking', 'on');
      } catch (err) {
        alert(err.message);
      }
    }
  };

  const handleSignOut = async () => {
    await signOut();
    navigate('/login');
  };

  const handleClearLocal = async () => {
    if (!confirm('This deletes all offline-cached media on this device (your account data on Supabase is untouched). Continue?')) return;
    await clearAllLocalData();
    alert('Local cache cleared.');
  };

  return (
    <>
      <TopBar title="settings" />
      <div className="page-content">
        <div className="card">
          <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 4 }}>Signed in as</p>
          <p style={{ fontWeight: 600 }}>{user?.email}</p>
        </div>

        <div className="card">
          <p style={{ fontWeight: 600, marginBottom: 8 }}>Appearance</p>
          <button className="btn secondary" onClick={toggleTheme}>
            Switch to {theme === 'dark' ? 'Light' : 'Dark'} mode
          </button>
        </div>

        <div className="card">
          <p style={{ fontWeight: 600, marginBottom: 8 }}>Offline sync</p>
          <p style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 8 }}>
            Downloads every video/music/image from your account into this device's encrypted local vault so
            everything plays without internet.
          </p>
          <button className="btn" onClick={runFullSync} disabled={syncing}>
            {syncing ? 'Syncing…' : 'Sync now'}
          </button>
          {syncStatus && <p style={{ fontSize: 12, marginTop: 8, color: 'var(--text-secondary)' }}>{syncStatus}</p>}
        </div>

        <div className="card">
          <p style={{ fontWeight: 600, marginBottom: 8 }}>Location tracking</p>
          <p style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 8 }}>
            Continuously records your position while the app is open, buffered locally and synced to your
            account. Turn off any time.
          </p>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className={`btn ${tracking ? 'danger' : ''}`} onClick={toggleTracking}>
              {tracking ? 'Stop tracking' : 'Start tracking'}
            </button>
            <button className="btn secondary" onClick={() => navigate('/location-history')}>
              View history
            </button>
          </div>
        </div>

        <div className="card">
          <p style={{ fontWeight: 600, marginBottom: 8 }}>Storage</p>
          <button className="btn secondary" onClick={handleClearLocal}>
            Clear local cache
          </button>
        </div>

        <button className="btn danger" style={{ width: '100%' }} onClick={handleSignOut}>
          Sign out
        </button>
      </div>
      <BottomNav />
    </>
  );
}
