function normalize(text) {
    return (text || "").trim().toLowerCase();
}

// Calculate distance in miles
function getDistance(lat1, lon1, lat2, lon2) {
    const R = 3958.8;
    const toRadians = degrees => degrees * Math.PI / 180;

    const dLat = toRadians(lat2 - lat1);
    const dLon = toRadians(lon2 - lon1);

    const a =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(toRadians(lat1)) *
        Math.cos(toRadians(lat2)) *
        Math.sin(dLon / 2) ** 2;

    return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}

// Search and filter items
export function filterItems(allItems, filters = {}) {
    const {
        keyword,
        type,
        category,
        tag,
        startDate,
        endDate,
        latitude,
        longitude,
        radiusMiles
    } = filters;

    return allItems.filter(item => {

        // 1. Keyword search
        if (keyword) {
            const text = [
                item.title,
                item.description,
                ...(item.tags || [])
            ].join(" ");

            if (!normalize(text).includes(normalize(keyword))) {
                return false;
            }
        }

        // 2. Type filter
        if (type && normalize(item.type) !== normalize(type)) {
            return false;
        }

        // 3. Category filter
        if (category &&
            normalize(item.category) !== normalize(category)) {
            return false;
        }

        // 4. Tag filter
        if (tag) {
            const tags = (item.tags || []).map(normalize);

            if (!tags.includes(normalize(tag))) {
                return false;
            }
        }

        // 5. Date filter
        if (startDate || endDate) {
            const date = new Date(item.eventDate);

            if (!item.eventDate ||
                !Number.isFinite(date.getTime())) {
                return false;
            }

            const itemDate = date.toISOString().slice(0, 10);

            if (startDate && itemDate < startDate) {
                return false;
            }

            if (endDate && itemDate > endDate) {
                return false;
            }
        }

        // 6. Distance filter
        if (radiusMiles !== undefined) {
            const loc = item.location;

            if (!loc ||
                !Number.isFinite(loc.latitude) ||
                !Number.isFinite(loc.longitude)) {
                return false;
            }

            const distance = getDistance(
                latitude,
                longitude,
                loc.latitude,
                loc.longitude
            );

            if (!Number.isFinite(distance) ||
                distance > radiusMiles) {
                return false;
            }
        }

        return true;
    });
}