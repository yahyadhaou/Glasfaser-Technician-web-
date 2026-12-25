import type { Position } from './model';

/** denied: the person or phone blocked it. unavailable: no GPS fix, a timeout, or no secure (https) page. */
export type LocateError = 'denied' | 'unavailable';

/** Asks the device once for its position. Rejects with a LocateError. */
export function locate(timeoutMs = 15_000): Promise<Position> {
  return new Promise((resolve, reject: (e: LocateError) => void) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation || !window.isSecureContext) return reject('unavailable');
    navigator.geolocation.getCurrentPosition(
      (p) =>
        resolve({
          latitude: p.coords.latitude,
          longitude: p.coords.longitude,
          accuracyM: Math.round(p.coords.accuracy),
          capturedAt: new Date(p.timestamp).toISOString(),
        }),
      (e) => reject(e.code === e.PERMISSION_DENIED ? 'denied' : 'unavailable'),
      { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 0 },
    );
  });
}
