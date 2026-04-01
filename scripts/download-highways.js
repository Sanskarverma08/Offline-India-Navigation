/**
 * Download India's National Highways from OpenStreetMap Overpass API
 * and process them into a compact format for canvas rendering.
 *
 * Downloads: motorway, trunk, primary highways
 * Simplifies geometries using Douglas-Peucker
 * Outputs a compact JSON for web rendering
 *
 * Usage: node scripts/download-highways.js
 */

import { writeFileSync, mkdirSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUTPUT = join(__dirname, '..', 'public', 'map-data', 'india-highways.json');

// Overpass query: Get motorway and trunk highways in India (major NHs)
const OVERPASS_URL = 'https://overpass-api.de/api/interpreter';
const QUERY = `
[out:json][timeout:300];
area["ISO3166-1"="IN"]->.india;
(
  way["highway"="motorway"](area.india);
  way["highway"="trunk"](area.india);
);
out geom;
`;

// Douglas-Peucker line simplification
function perpDist(p, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return Math.sqrt((p[0] - a[0]) ** 2 + (p[1] - a[1]) ** 2);
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2));
  return Math.sqrt((p[0] - a[0] - t * dx) ** 2 + (p[1] - a[1] - t * dy) ** 2);
}

function simplify(pts, eps) {
  if (pts.length <= 2) return pts;
  let maxD = 0, maxI = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const d = perpDist(pts[i], pts[0], pts[pts.length - 1]);
    if (d > maxD) { maxD = d; maxI = i; }
  }
  if (maxD > eps) {
    const left = simplify(pts.slice(0, maxI + 1), eps);
    const right = simplify(pts.slice(maxI), eps);
    return left.slice(0, -1).concat(right);
  }
  return [pts[0], pts[pts.length - 1]];
}

async function downloadHighways() {
  console.log('Downloading India highways from OpenStreetMap...');
  console.log('This may take 2-5 minutes for motorway+trunk+primary roads...\n');

  const resp = await fetch(OVERPASS_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'data=' + encodeURIComponent(QUERY),
  });

  if (!resp.ok) {
    throw new Error(`Overpass API error: ${resp.status} ${resp.statusText}`);
  }

  const data = await resp.json();
  console.log(`Downloaded ${data.elements.length} highway segments`);

  // Process ways into simplified polylines
  const epsilon = 0.005; // ~500m simplification tolerance
  const highways = [];
  let totalOriginalPts = 0;
  let totalSimplifiedPts = 0;

  for (const el of data.elements) {
    if (el.type !== 'way' || !el.geometry) continue;

    const pts = el.geometry.map(g => [g.lon, g.lat]);
    totalOriginalPts += pts.length;

    const simplified = simplify(pts, epsilon).map(([lng, lat]) => [
      parseFloat(lng.toFixed(4)),
      parseFloat(lat.toFixed(4)),
    ]);
    totalSimplifiedPts += simplified.length;

    const hwType = el.tags?.highway || 'road';
    const name = el.tags?.name || el.tags?.ref || '';

    highways.push({
      t: hwType === 'motorway' ? 0 : hwType === 'trunk' ? 1 : 2, // type: 0=motorway, 1=trunk, 2=primary
      n: name,
      g: simplified, // geometry points as [lng, lat]
    });
  }

  // Sort: motorways first, then trunk, then primary
  highways.sort((a, b) => a.t - b.t);

  const output = JSON.stringify({ highways });
  mkdirSync(dirname(OUTPUT), { recursive: true });
  writeFileSync(OUTPUT, output);

  const sizeMB = (Buffer.byteLength(output) / 1024 / 1024).toFixed(2);
  console.log(`\nProcessed ${highways.length} highway segments`);
  console.log(`Points: ${totalOriginalPts} → ${totalSimplifiedPts} (${((1 - totalSimplifiedPts / totalOriginalPts) * 100).toFixed(1)}% reduction)`);
  console.log(`Output: ${sizeMB} MB → ${OUTPUT}`);
  console.log(`\nBreakdown:`);
  console.log(`  Motorways: ${highways.filter(h => h.t === 0).length}`);
  console.log(`  Trunk:     ${highways.filter(h => h.t === 1).length}`);
  console.log(`  Primary:   ${highways.filter(h => h.t === 2).length}`);
}

downloadHighways().catch(err => {
  console.error('Failed:', err.message);
  process.exit(1);
});
