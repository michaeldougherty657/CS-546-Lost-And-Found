const stopWords = [
    "a", "an", "the", "in", "on",
    "at", "of", "with", "and", "is"
];

function normalize(text) {
    return text.trim().toLowerCase();
}

// Extract keywords from descriptions
function getWords(text) {
    return [...new Set(
        normalize(text)
            .split(/\W+/)
            .filter(word =>
                word && !stopWords.includes(word)
            )
    )];
}

// Calculate the matching score
export function calculateMatchScore(lost, found) {
    let score = 0;

    // 1. Category matching
    if (normalize(lost.category) ===
        normalize(found.category)) {
        score += 2;
    }

    // 2. Description matching
    const lostWords = getWords(lost.description);
    const foundWords = getWords(found.description);

    const commonWords = lostWords.filter(word =>
        foundWords.includes(word)
    );

    score += commonWords.length;

    // 3. Tag matching
    const lostTags = [...new Set(
        (lost.tags || []).map(normalize)
    )];

    const foundTags = (found.tags || []).map(normalize);

    const commonTags = lostTags.filter(tag =>
        tag && foundTags.includes(tag)
    );

    score += commonTags.length;

    // 4. Location matching
    const a = lost.location;
    const b = found.location;

    const sameLocation =
        a.locationName && b.locationName &&
        normalize(a.locationName) ===
        normalize(b.locationName);

    const sameZone =
        a.zoneTag && b.zoneTag &&
        normalize(a.zoneTag) === normalize(b.zoneTag);

    const sameCoordinates =
        Number.isFinite(a.latitude) &&
        Number.isFinite(a.longitude) &&
        a.latitude === b.latitude &&
        a.longitude === b.longitude;

    if (sameLocation || sameZone || sameCoordinates) {
        score += 2;
    }

    // 5. Date matching
    const lostDate = new Date(lost.eventDate);
    const foundDate = new Date(found.eventDate);

    const days =
        Math.floor(foundDate.getTime() / 86400000) -
        Math.floor(lostDate.getTime() / 86400000);

    if (!Number.isFinite(days) || days < 0) {
        return null;
    }

    if (days>= 0 && days <= 7) {
        score += 2;
    } else if (days > 7){
        score += 1;
    }

    return score;
}

// Find and rank potential matches
export function findMatches(item, allItems) {
    const itemType = normalize(item.type);

    const targetType =
        itemType === "lost" ? "found" : "lost";

    return allItems
        .filter(candidate =>
            normalize(candidate.type) === targetType &&
            normalize(candidate.status) !== "returned"
        )
        .map(candidate => ({
            itemId: candidate._id,
            title: candidate.title,
            matchScore: itemType === "lost"
                ? calculateMatchScore(item, candidate)
                : calculateMatchScore(candidate, item)
        }))
        .sort((a, b) => b.matchScore - a.matchScore);
}