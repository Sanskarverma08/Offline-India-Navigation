/**
 * Offline Geocoder — India Edition (Dynamic)
 * Loads the comprehensive places database at runtime and provides
 * fuzzy string matching for voice/text commands.
 */

let placesDB = null;

/**
 * Load places from the JSON database
 */
export async function loadPlaces() {
  try {
    const resp = await fetch('/map-data/india-places.json');
    placesDB = await resp.json();
    console.log(`Geocoder loaded: ${placesDB.length} places`);
  } catch (e) {
    console.error('Failed to load places database:', e);
    placesDB = [];
  }
}

/**
 * Calculate string similarity (Levenshtein-based + substring match)
 */
function similarity(a, b) {
  const aL = a.toLowerCase().trim();
  const bL = b.toLowerCase().trim();

  if (aL === bL) return 1;
  if (aL.includes(bL) || bL.includes(aL)) return 0.88;

  // Word-level overlap
  const aWords = new Set(aL.split(/\s+/));
  const bWords = new Set(bL.split(/\s+/));
  let overlap = 0;
  for (const w of aWords) {
    if (bWords.has(w) && w.length > 2) overlap++;
  }
  const wordScore = overlap / Math.max(aWords.size, bWords.size);
  if (wordScore > 0) return 0.5 + wordScore * 0.4;

  // Levenshtein distance
  const len = Math.max(aL.length, bL.length);
  if (len === 0) return 1;

  const m = Array.from({ length: aL.length + 1 }, (_, i) =>
    Array.from({ length: bL.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0))
  );
  for (let i = 1; i <= aL.length; i++) {
    for (let j = 1; j <= bL.length; j++) {
      const c = aL[i - 1] === bL[j - 1] ? 0 : 1;
      m[i][j] = Math.min(m[i - 1][j] + 1, m[i][j - 1] + 1, m[i - 1][j - 1] + c);
    }
  }
  return 1 - m[aL.length][bL.length] / len;
}

/**
 * Look up a place name and return coordinates
 */
export function geocode(query) {
  if (!query || !placesDB) return null;

  let best = null;
  let bestScore = 0;

  for (const p of placesDB) {
    const score = similarity(query, p.name);
    if (score > bestScore) {
      bestScore = score;
      best = p;
    }
  }

  if (bestScore < 0.65 || !best) return null;

  return {
    name: best.name,
    lat: best.lat,
    lng: best.lng,
    state: best.state,
    confidence: bestScore,
  };
}

/**
 * Get all landmarks for map display
 */
export function getAllLandmarks() {
  return placesDB || [];
}

/**
 * Reverse geocode: find the nearest place name for given coordinates
 */
export function reverseGeocode(lat, lng) {
  if (!placesDB || placesDB.length === 0) return null;

  let nearest = null;
  let minDist = Infinity;

  for (const p of placesDB) {
    const dLat = p.lat - lat;
    const dLng = p.lng - lng;
    const d = dLat * dLat + dLng * dLng; // squared distance (good enough for comparison)
    if (d < minDist) {
      minDist = d;
      nearest = p;
    }
  }

  if (!nearest) return null;

  // Haversine for actual distance in km
  const R = 6371;
  const dLat = ((nearest.lat - lat) * Math.PI) / 180;
  const dLng = ((nearest.lng - lng) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat * Math.PI) / 180) *
      Math.cos((nearest.lat * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  const distKm = R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return {
    name: nearest.name,
    state: nearest.state,
    distanceKm: parseFloat(distKm.toFixed(1)),
  };
}
