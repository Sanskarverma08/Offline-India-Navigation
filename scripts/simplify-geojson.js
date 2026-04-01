/**
 * Simplify the India GeoJSON file for efficient web rendering.
 * Reduces coordinate count using the Ramer-Douglas-Peucker algorithm
 * and rounds coordinates to reasonable precision.
 *
 * Usage: node scripts/simplify-geojson.js
 */

import { readFileSync, writeFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const INPUT = join(__dirname, '..', 'public', 'map-data', 'india_states.geojson');
const OUTPUT = join(__dirname, '..', 'public', 'map-data', 'india_simplified.json');

// Ramer-Douglas-Peucker line simplification
function perpendicularDistance(point, lineStart, lineEnd) {
  const dx = lineEnd[0] - lineStart[0];
  const dy = lineEnd[1] - lineStart[1];
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return Math.sqrt((point[0] - lineStart[0]) ** 2 + (point[1] - lineStart[1]) ** 2);
  let t = ((point[0] - lineStart[0]) * dx + (point[1] - lineStart[1]) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const projX = lineStart[0] + t * dx;
  const projY = lineStart[1] + t * dy;
  return Math.sqrt((point[0] - projX) ** 2 + (point[1] - projY) ** 2);
}

function simplifyLine(points, epsilon) {
  if (points.length <= 2) return points;

  let maxDist = 0;
  let maxIdx = 0;
  for (let i = 1; i < points.length - 1; i++) {
    const d = perpendicularDistance(points[i], points[0], points[points.length - 1]);
    if (d > maxDist) {
      maxDist = d;
      maxIdx = i;
    }
  }

  if (maxDist > epsilon) {
    const left = simplifyLine(points.slice(0, maxIdx + 1), epsilon);
    const right = simplifyLine(points.slice(maxIdx), epsilon);
    return left.slice(0, -1).concat(right);
  }
  return [points[0], points[points.length - 1]];
}

function simplifyCoords(coords, epsilon) {
  return simplifyLine(coords, epsilon).map(([lng, lat]) => [
    parseFloat(lng.toFixed(3)),
    parseFloat(lat.toFixed(3)),
  ]);
}

function simplifyGeometry(geometry, epsilon) {
  if (geometry.type === 'Polygon') {
    return {
      type: 'Polygon',
      coordinates: geometry.coordinates.map(ring => simplifyCoords(ring, epsilon)),
    };
  }
  if (geometry.type === 'MultiPolygon') {
    return {
      type: 'MultiPolygon',
      coordinates: geometry.coordinates.map(polygon =>
        polygon.map(ring => simplifyCoords(ring, epsilon))
      ),
    };
  }
  return geometry;
}

console.log('Reading India GeoJSON...');
const raw = JSON.parse(readFileSync(INPUT, 'utf-8'));

const epsilon = 0.02; // ~2km simplification tolerance

const simplified = {
  type: 'FeatureCollection',
  features: raw.features.map(feature => ({
    type: 'Feature',
    properties: {
      name: feature.properties.NAME_1 || feature.properties.name || feature.properties.NAME || '',
    },
    geometry: simplifyGeometry(feature.geometry, epsilon),
  })),
};

const output = JSON.stringify(simplified);
writeFileSync(OUTPUT, output);

const originalSize = readFileSync(INPUT).length;
const simplifiedSize = Buffer.byteLength(output);
const totalPoints = simplified.features.reduce((sum, f) => {
  const geom = f.geometry;
  if (geom.type === 'Polygon') return sum + geom.coordinates.reduce((s, r) => s + r.length, 0);
  if (geom.type === 'MultiPolygon') return sum + geom.coordinates.reduce((s, p) => s + p.reduce((s2, r) => s2 + r.length, 0), 0);
  return sum;
}, 0);

console.log(`Original: ${(originalSize / 1024 / 1024).toFixed(1)} MB`);
console.log(`Simplified: ${(simplifiedSize / 1024).toFixed(0)} KB (${((1 - simplifiedSize / originalSize) * 100).toFixed(1)}% reduction)`);
console.log(`States: ${simplified.features.length}, Total coordinate points: ${totalPoints}`);
console.log(`Saved to ${OUTPUT}`);
