// Interactive map of Lost & Found posts (used on Browse and on group pages).
// Each post is a color-coded pin. Clicking a pin opens a preview with the
// photo, title, status and distance; clicking the preview opens the full post.
import { DEFAULT_CENTER, distanceMiles } from './zones.js';

export const PIN_COLORS = {
  lost: '#c62839',
  found: '#1e7a45',
  pending: '#d98a1c'
};

const STATUS_LABELS = { lost: 'Open', 'claim pending': 'Claim Pending', returned: 'Returned' };

export function pinColor(item) {
  if (item.status === 'claim pending') return PIN_COLORS.pending;
  return item.type === 'found' ? PIN_COLORS.found : PIN_COLORS.lost;
}

function hasCoords(item) {
  return (
    item &&
    item.location &&
    Number.isFinite(Number(item.location.latitude)) &&
    Number.isFinite(Number(item.location.longitude))
  );
}

function buildPopup(item, distance) {
  const id = item._id || item.itemId;
  const link = document.createElement('a');
  link.className = 'map-popup';
  link.href = '/items/' + encodeURIComponent(id);

  const photo = (item.photos || [])[0] || item.coverPhoto;
  if (typeof photo === 'string' && photo.startsWith('/public/')) {
    const img = document.createElement('img');
    img.src = photo;
    img.alt = 'Photo of ' + item.title;
    link.appendChild(img);
  }

  const title = document.createElement('strong');
  title.textContent = item.title;
  link.appendChild(title);

  const meta = document.createElement('span');
  meta.className = 'map-popup-meta';
  const typeLabel = item.type === 'found' ? 'Found' : 'Lost';
  meta.textContent = typeLabel + ' · ' + (STATUS_LABELS[item.status] || item.status);
  link.appendChild(meta);

  if (Number.isFinite(distance)) {
    const dist = document.createElement('span');
    dist.className = 'map-popup-meta';
    dist.textContent = distance.toFixed(2) + ' miles away';
    link.appendChild(dist);
  }

  if (item.location && item.location.approximate) {
    const approx = document.createElement('span');
    approx.className = 'map-popup-meta';
    approx.textContent = 'Approximate area: ' + item.location.zoneTag;
    link.appendChild(approx);
  }

  const cta = document.createElement('span');
  cta.className = 'map-popup-cta';
  cta.textContent = 'View full post →';
  link.appendChild(cta);

  return link;
}

export function createItemMap(elementId) {
  const map = L.map(elementId, { scrollWheelZoom: false }).setView(
    [DEFAULT_CENTER.latitude, DEFAULT_CENTER.longitude],
    14
  );
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; OpenStreetMap contributors'
  }).addTo(map);

  const layer = L.layerGroup().addTo(map);

  // items: posts to plot. options.center: [lat, lng] search center. options.radiusMiles: number.
  // Returns how many posts were placed on the map.
  function render(items, options = {}) {
    layer.clearLayers();
    const points = [];
    const center = options.center;

    for (const item of items) {
      if (!hasCoords(item)) continue;
      const lat = Number(item.location.latitude);
      const lng = Number(item.location.longitude);

      let distance = Number(item.distanceMiles);
      if (!Number.isFinite(distance) && center) {
        distance = distanceMiles(center[0], center[1], lat, lng);
      }

      const pin = L.circleMarker([lat, lng], {
        radius: 9,
        color: '#ffffff',
        weight: 2,
        fillColor: pinColor(item),
        fillOpacity: item.location.approximate ? 0.6 : 0.95
      });
      pin.bindTooltip(item.title);
      pin.bindPopup(() => buildPopup(item, distance), { minWidth: 180, maxWidth: 240 });
      layer.addLayer(pin);
      points.push([lat, lng]);
    }

    if (center) {
      L.circleMarker(center, {
        radius: 6,
        color: '#2b59c3',
        weight: 3,
        fillColor: '#ffffff',
        fillOpacity: 1
      })
        .bindTooltip('Search center')
        .addTo(layer);
      if (options.radiusMiles) {
        const circle = L.circle(center, {
          radius: options.radiusMiles * 1609.34,
          color: '#2b59c3',
          weight: 1,
          fillOpacity: 0.05
        }).addTo(layer);
        points.push(...[circle.getBounds().getNorthWest(), circle.getBounds().getSouthEast()].map((p) => [p.lat, p.lng]));
      } else {
        points.push(center);
      }
    }

    if (points.length) {
      map.fitBounds(points, { padding: [30, 30], maxZoom: 16 });
    }
    return items.filter(hasCoords).length;
  }

  return { map, render };
}
