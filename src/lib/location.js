import { Capacitor } from '@capacitor/core';
import { Geolocation } from '@capacitor/geolocation';
import { appendLocationPoint } from './db';

let watchId = null;

async function ensurePermission() {
  if (Capacitor.isNativePlatform()) {
    const status = await Geolocation.checkPermissions();
    if (status.location !== 'granted') {
      const req = await Geolocation.requestPermissions();
      if (req.location !== 'granted') {
        throw new Error('Location permission denied');
      }
    }
  } else if (!navigator.geolocation) {
    throw new Error('Geolocation is not supported in this browser');
  }
}

function persistPosition(pos) {
  const coords = pos.coords || pos;
  appendLocationPoint({
    lat: coords.latitude,
    lng: coords.longitude,
    accuracy: coords.accuracy ?? null,
    altitude: coords.altitude ?? null,
    speed: coords.speed ?? null,
    heading: coords.heading ?? null,
    recorded_at: Date.now(),
    synced: false
  });
}

// Starts continuous tracking. On native Android this keeps reporting
// while the app is in the foreground; for true background tracking add
// the community plugin @capacitor-community/background-geolocation and
// the ACCESS_BACKGROUND_LOCATION permission (see README).
export async function startLocationTracking() {
  if (watchId !== null) return; // already running
  await ensurePermission();

  if (Capacitor.isNativePlatform()) {
    watchId = await Geolocation.watchPosition({ enableHighAccuracy: true, timeout: 15000 }, (pos, err) => {
      if (err) {
        // eslint-disable-next-line no-console
        console.error('Location watch error', err);
        return;
      }
      persistPosition(pos);
    });
  } else {
    watchId = navigator.geolocation.watchPosition(
      persistPosition,
      (err) => console.error('Location watch error', err), // eslint-disable-line no-console
      { enableHighAccuracy: true, maximumAge: 10000, timeout: 15000 }
    );
  }
}

export async function stopLocationTracking() {
  if (watchId === null) return;
  if (Capacitor.isNativePlatform()) {
    await Geolocation.clearWatch({ id: watchId });
  } else {
    navigator.geolocation.clearWatch(watchId);
  }
  watchId = null;
}

// One-off high-accuracy read, used when snapping a photo so it can be
// tagged with the exact location it was taken at.
export async function getCurrentPositionOnce() {
  await ensurePermission();
  if (Capacitor.isNativePlatform()) {
    const pos = await Geolocation.getCurrentPosition({ enableHighAccuracy: true });
    return pos.coords;
  }
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve(pos.coords),
      reject,
      { enableHighAccuracy: true, timeout: 15000 }
    );
  });
}
