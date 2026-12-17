import { ZONE_CENTERS, ZONES, DEFAULT_CENTER, ZONE_RADIUS_METERS, nearestZone } from './zones.js';

(function () {
  const form = document.getElementById('item-form');
  if (!form) return;

  const errorList = document.getElementById('error-list');
  const submitButton = document.getElementById('submit-button');
  const latInput = document.getElementById('latitude');
  const lngInput = document.getElementById('longitude');
  const pinStatus = document.getElementById('pin-status');
  const photosInput = document.getElementById('photos');
  const preview = document.getElementById('photo-preview');
  const description = document.getElementById('description');
  const descriptionCount = document.getElementById('description-count');

  const CATEGORIES = [
    'Electronics', 'Clothing', 'Accessories', 'Bags/Luggage', 'Keys/Access Cards',
    'Wallets', 'Books/Documents', 'Medical/Personal Care', 'Sports/Outdoors'
  ];
  const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
  const MAX_PHOTOS = 5;
  const MAX_SIZE = 5 * 1024 * 1024;

  function showErrors(errors) {
    errorList.innerHTML = '';
    errors.forEach((msg) => {
      const li = document.createElement('li');
      li.textContent = msg; 
      errorList.appendChild(li);
    });
    errorList.hidden = errors.length === 0;
    if (errors.length > 0) errorList.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  // ----- Location: map pin, address search, or area only -----
  const mapDiv = document.getElementById('map');
  const methodInput = document.getElementById('locationMethod');
  const zoneSelect = document.getElementById('zoneTag');
  const locationNameInput = document.getElementById('locationName');
  const findButton = document.getElementById('find-address');

  const startLat = parseFloat(mapDiv.dataset.lat);
  const startLng = parseFloat(mapDiv.dataset.lng);
  const startIsExact =
    Number.isFinite(startLat) && Number.isFinite(startLng) && mapDiv.dataset.approximate !== 'true';

  const map = L.map('map').setView(
    startIsExact ? [startLat, startLng] : [DEFAULT_CENTER.latitude, DEFAULT_CENTER.longitude],
    15
  );
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; OpenStreetMap contributors'
  }).addTo(map);

  let marker = null;
  let areaCircle = null;

  function removeAreaCircle() {
    if (areaCircle) {
      map.removeLayer(areaCircle);
      areaCircle = null;
    }
  }

  // No exact pin: shade the chosen area so the user sees what will be saved.
  function showArea() {
    removeAreaCircle();
    if (marker) return;
    const center = ZONE_CENTERS[zoneSelect.value];
    if (!center) {
      pinStatus.textContent = 'No pin yet. Click on the map, search an address, or choose an area.';
      return;
    }
    areaCircle = L.circle([center.latitude, center.longitude], {
      radius: ZONE_RADIUS_METERS,
      color: '#2b59c3',
      dashArray: '6 6',
      fillOpacity: 0.12
    }).addTo(map);
    map.setView([center.latitude, center.longitude], 15);
    pinStatus.textContent = `No exact pin. Your post will show the general ${zoneSelect.value} area.`;
  }

  function setPin(lat, lng, method) {
    removeAreaCircle();
    if (marker) marker.setLatLng([lat, lng]);
    else marker = L.marker([lat, lng]).addTo(map);
    latInput.value = lat.toFixed(6);
    lngInput.value = lng.toFixed(6);
    methodInput.value = method;
    if (!zoneSelect.value) {
      const zone = nearestZone(lat, lng);
      if (zone) zoneSelect.value = zone;
    }
    const where = `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
    pinStatus.textContent = method === 'address' ? `Found the address. Pinned at ${where}` : `Pinned at ${where}`;
  }

  function clearPin() {
    if (marker) {
      map.removeLayer(marker);
      marker = null;
    }
    latInput.value = '';
    lngInput.value = '';
    methodInput.value = 'zone';
    showArea();
  }

  if (startIsExact) {
    setPin(startLat, startLng, mapDiv.dataset.method === 'address' ? 'address' : 'pin');
  } else {
    showArea();
  }

  map.on('click', (event) => setPin(event.latlng.lat, event.latlng.lng, 'pin'));
  zoneSelect.addEventListener('change', showArea);
  document.getElementById('clear-pin').addEventListener('click', clearPin);

  document.getElementById('use-my-location').addEventListener('click', () => {
    if (!navigator.geolocation) {
      pinStatus.textContent = 'Your browser does not support location.';
      return;
    }
    pinStatus.textContent = 'Finding your location...';
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setPin(pos.coords.latitude, pos.coords.longitude, 'pin');
        map.setView([pos.coords.latitude, pos.coords.longitude], 16);
      },
      () => {
        pinStatus.textContent = 'Could not get your location. Please click on the map instead.';
      }
    );
  });

  // Address / landmark search using OpenStreetMap's free geocoder.
  async function findAddress() {
    const query = locationNameInput.value.trim();
    if (query.length < 3) {
      pinStatus.textContent = 'Type an address or landmark first, then click "Find on map".';
      locationNameInput.focus();
      return;
    }
    findButton.disabled = true;
    pinStatus.textContent = 'Searching for that place...';
    try {
      const params = new URLSearchParams({
        q: query,
        format: 'json',
        limit: '1',
        countrycodes: 'us',
        viewbox: '-74.05,40.76,-74.01,40.73' // prefer results around Hoboken
      });
      const response = await fetch('https://nominatim.openstreetmap.org/search?' + params.toString(), {
        headers: { Accept: 'application/json' }
      });
      if (!response.ok) throw new Error('Geocoder error');
      const places = await response.json();
      const lat = places.length ? Number(places[0].lat) : NaN;
      const lng = places.length ? Number(places[0].lon) : NaN;
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
        pinStatus.textContent = 'Could not find that place. Try a fuller address, click the map, or just choose an area.';
      } else {
        setPin(lat, lng, 'address');
        map.setView([lat, lng], 17);
      }
    } catch (e) {
      pinStatus.textContent = 'Address search is not available right now. Click the map or choose an area instead.';
    }
    findButton.disabled = false;
  }

  findButton.addEventListener('click', findAddress);
  locationNameInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      findAddress();
    }
  });

  function updateCount() {
    descriptionCount.textContent = description.value.length;
  }
  description.addEventListener('input', updateCount);
  updateCount();

  photosInput.addEventListener('change', () => {
    preview.innerHTML = '';
    Array.from(photosInput.files).forEach((file) => {
      if (!IMAGE_TYPES.includes(file.type)) return;
      const img = document.createElement('img');
      img.alt = 'Preview of a selected photo';
      img.src = URL.createObjectURL(file);
      preview.appendChild(img);
    });
  });

  function validate() {
    const errors = [];
    const type = form.querySelector('input[name="type"]:checked');
    const title = form.elements.title.value.trim();
    const category = form.elements.category.value;
    const desc = form.elements.description.value.trim();
    const tags = form.elements.tags.value.split(',').map((t) => t.trim()).filter((t) => t);
    const locationName = form.elements.locationName.value.trim();
    const zoneTag = form.elements.zoneTag.value;
    const files = Array.from(photosInput.files);
    const kept = form.querySelectorAll('input[name="keepPhotos[]"]:checked').length;

    if (!type) errors.push('Please choose Lost or Found.');
    if (!title) errors.push('Title is required.');
    else if (title.length > 80) errors.push('Title must be under 80 characters.');
    if (!CATEGORIES.includes(category)) errors.push('Please choose a category.');
    if (!desc) errors.push('Description is required.');
    else if (desc.length > 500) errors.push('Description must be under 500 characters.');
    if (tags.length > 10) errors.push('You can add at most 10 tags.');
    if (tags.some((t) => t.length > 20)) errors.push('Each tag must be under 20 characters.');
    if (!locationName) errors.push('Location name is required.');
    else if (locationName.length > 50) errors.push('Location name must be under 50 characters.');
    if (!ZONES.includes(zoneTag)) errors.push('Please choose an area.');
    if (files.length + kept > MAX_PHOTOS) errors.push(`A post can have at most ${MAX_PHOTOS} photos.`);
    if (files.some((f) => !IMAGE_TYPES.includes(f.type))) errors.push('Photos must be JPG, PNG, GIF or WEBP images.');
    if (files.some((f) => f.size > MAX_SIZE)) errors.push('Each photo must be smaller than 5 MB.');

    return errors;
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const errors = validate();
    if (errors.length > 0) {
      showErrors(errors);
      return;
    }
    showErrors([]);

    const originalText = submitButton.textContent;
    submitButton.disabled = true;
    submitButton.textContent = 'Saving...';

    try {
      const response = await fetch(form.dataset.action, {
        method: form.dataset.method,
        body: new FormData(form)
      });
      const result = await response.json();
      if (!response.ok) {
        showErrors(result.errors || ['Something went wrong. Please try again.']);
      } else {
        window.location.href = result.redirect;
        return;
      }
    } catch (e) {
      showErrors(['Could not reach the server. Please try again.']);
    }

    submitButton.disabled = false;
    submitButton.textContent = originalText;
  });
})();