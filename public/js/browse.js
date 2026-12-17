import { validateSearchFilters } from './searchValidation.js';
import { createItemMap } from './item_map.js';

// Interactive results map: shows whatever is currently listed as color-coded pins.
const resultsMap = createItemMap('results-map');
const mapSummary = document.getElementById('map-summary');

function renderResultsMap(items, center, radiusMiles) {
    const placed = resultsMap.render(items, { center, radiusMiles });
    const missing = items.length - placed;
    mapSummary.textContent =
        placed + (placed === 1 ? ' item' : ' items') + ' on the map' +
        (missing > 0 ? ' (' + missing + ' without a location)' : '');
}

const form = document.getElementById('browse-form');
const filterPanel = document.getElementById('browse-filters');
const results = document.getElementById('browse-results');
const errorList = document.getElementById('browse-errors');
const emptyResults = document.getElementById('empty-results');
const submitButton = document.getElementById('browse-submit');

const sortSelect = document.getElementById('sortBy');
const eventDateField = document.getElementById('event-date-field');
const eventDateInput = document.getElementById('eventDate');

function updateEventDate() {
    const matching = sortSelect.value === 'relevance';

    eventDateField.hidden = !matching;
    eventDateInput.disabled = !matching;
}

sortSelect.addEventListener('change', updateEventDate);

updateEventDate();

const originalCards = Array.from(results.children);

let latitude = '';
let longitude = '';

// Initialize map
const map = L.map('browse-map')
    .setView([40.7448, -74.0256], 14);

L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap contributors'
}).addTo(map);

filterPanel.addEventListener('toggle', () => {
    if (filterPanel.open) {
        map.invalidateSize();
    }
});
let marker;

map.on('click', event => {
    latitude = String(event.latlng.lat);
    longitude = String(event.latlng.lng);

    if (marker) {
        marker.setLatLng(event.latlng);
    } else {
        marker = L.marker(event.latlng).addTo(map);
    }

    document.getElementById('pin-status').textContent =
        'Location selected';
});

document.getElementById('clear-pin').addEventListener('click', () => {
    if (marker) {
        map.removeLayer(marker);
        marker = null;
    }

    latitude = '';
    longitude = '';

    document.getElementById('pin-status').textContent =
        'No location selected';
});

// Display search or matching results
function displayResults(items) {
    results.replaceChildren();

    for (const item of items) {
        const id = item.itemId || item._id;
        const href = '/items/' + encodeURIComponent(id);

        const original = originalCards.find(card =>
            card.getAttribute('href') === href
        );

        let card;

        if (original) {
            card = original.cloneNode(true);
        } else {
            card = document.createElement('a');
            card.className = 'item-card';
            card.href = href;

            const body = document.createElement('div');
            body.className = 'item-card-body';

            const title = document.createElement('h2');
            title.textContent = item.title;

            body.appendChild(title);
            card.appendChild(body);
        }


        if (Number.isFinite(item.distanceMiles)) {
            const distance = document.createElement('p');
            distance.className = 'hint';
            distance.textContent =
            item.distanceMiles.toFixed(2) + ' miles away';

        card.querySelector('.item-card-body').appendChild(distance);
    }
        results.appendChild(card);
    }

    emptyResults.hidden = items.length !== 0;
}

// Submit search form
form.addEventListener('submit', async event => {
    event.preventDefault();

    errorList.hidden = true;
    errorList.replaceChildren();
    submitButton.disabled = true;

    try {
        const params = new URLSearchParams();

        for (const key of [
            'keyword',
            'type',
            'category',
            'tag',
            'startDate',
            'endDate',
            'eventDate',
            'locationName',
            'zoneTag'
        ]) {
            if (form.elements[key].disabled) {
            continue;
        }

        const value = form.elements[key].value.trim();

        if (value) {
            params.set(key, value);
        }
        }

        const sortBy = form.elements.sortBy.value;
        const radius = form.elements.radiusMiles.value;

        params.set('sortBy', sortBy);

        if ((radius || sortBy === 'nearby') &&
            (!latitude || !longitude)) {
            filterPanel.open = true;
            throw new Error('Please select a location on the map');
        }

        if (latitude && longitude) {
            params.set('latitude', latitude);
            params.set('longitude', longitude);
        }

        if (radius) {
            params.set('radiusMiles', radius);
        }

        validateSearchFilters(Object.fromEntries(params));

        const response = await fetch('/search?' + params.toString());

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || 'Search failed.');
        }

        document.getElementById('results-heading').textContent =
            'Search Results';
        displayResults(data);
        renderResultsMap(
            data,
            latitude && longitude ? [Number(latitude), Number(longitude)] : null,
            radius ? Number(radius) : null
        );

        sessionStorage.setItem('browseSearch', JSON.stringify({
            filtersOpen: filterPanel.open,
            fields: Object.fromEntries(new FormData(form)),
            latitude,
            longitude
        }));

    } catch (e) {
        const li = document.createElement('li');
        li.textContent = e.message;
        errorList.appendChild(li);
        errorList.hidden = false;

    } finally {
        submitButton.disabled = false;
    }
});

const savedSearch = sessionStorage.getItem('browseSearch');

if (savedSearch) {
    const saved = JSON.parse(savedSearch);

    filterPanel.open = saved.filtersOpen === true;

    for (const key of Object.keys(saved.fields)) {
        if (form.elements[key]) {
            form.elements[key].value = saved.fields[key];
        }
    }

    latitude = saved.latitude;
    longitude = saved.longitude;

    if (latitude && longitude) {
        const point = [Number(latitude), Number(longitude)];

        marker = L.marker(point).addTo(map);
        map.setView(point, 14);

        document.getElementById('pin-status').textContent =
            'Location selected.';
    }

    updateEventDate();
    form.requestSubmit();
} else {
    // No saved search: plot every listed post on the results map.
    fetch('/search?sortBy=recent')
        .then(response => response.ok ? response.json() : [])
        .then(items => renderResultsMap(items, null, null))
        .catch(() => {
            mapSummary.textContent = 'Could not load the map pins.';
        });
}
const resetLink = form.querySelector('a[href="/items"]');

resetLink.addEventListener('click', () => {
    sessionStorage.removeItem('browseSearch');
});