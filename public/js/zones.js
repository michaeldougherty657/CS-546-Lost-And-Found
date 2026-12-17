// Shared by the server (routes) and the browser (map scripts).
// Approximate center point of each predefined area, used when a user
// picks an area but does not drop an exact pin.

export const ZONE_CENTERS = {
  Downtown: { latitude: 40.7378, longitude: -74.0305 },
  Uptown: { latitude: 40.7520, longitude: -74.0285 },
  Midtown: { latitude: 40.7445, longitude: -74.0320 },
  'Stevens Institute of Technology': { latitude: 40.7449, longitude: -74.0251 },
  Waterfront: { latitude: 40.7369, longitude: -74.0270 }
};

export const ZONES = Object.keys(ZONE_CENTERS);

export const DEFAULT_CENTER = { latitude: 40.7448, longitude: -74.0256 };

// Radius (meters) of the shaded circle drawn for an area-only location.
export const ZONE_RADIUS_METERS = 400;

export function distanceMiles(lat1, lon1, lat2, lon2) {
  const R = 3958.8;
  const toRadians = (degrees) => (degrees * Math.PI) / 180;
  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}

// Closest predefined area to a point, or null if none is within 1.5 miles.
export function nearestZone(latitude, longitude) {
  let best = null;
  let bestDistance = Infinity;
  for (const [zone, center] of Object.entries(ZONE_CENTERS)) {
    const d = distanceMiles(latitude, longitude, center.latitude, center.longitude);
    if (d < bestDistance) {
      best = zone;
      bestDistance = d;
    }
  }
  return bestDistance <= 1.5 ? best : null;
}
