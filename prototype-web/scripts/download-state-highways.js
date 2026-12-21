/**
 * Download India's State Highways (secondary roads) from OpenStreetMap
 * Downloads in regional batches to avoid Overpass API timeouts.
 *
 * Usage: node scripts/download-state-highways.js
 */

import { writeFileSync, readFileSync, existsSync, mkdirSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUTPUT = join(__dirname, '..', 'public', 'map-data', 'india-secondary.json');

const OVERPASS_URL = 'https://overpass-api.de/api/interpreter';

// Split India into regional bounding boxes to avoid timeout
const REGIONS = [
  { name: 'North India',     bbox: '27.5,72.0,37.0,82.0' },
  { name: 'Central-West',    bbox: '20.0,68.0,27.5,78.0' },
  { name: 'Central-East',    bbox: '20.0,78.0,27.5,88.0' },
  { name: 'South-West',      bbox: '6.0,68.0,20.0,78.0' },
  { name: 'South-East',      bbox: '6.0,78.0,20.0,88.0' },
  { name: 'Northeast',       bbox: '20.0,88.0,30.0,98.0' },
];

// Douglas-Peucker simplification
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

async function downloadRegion(region) {
  const query = `
[out:json][timeout:300];
(
  way["highway"="secondary"](${region.bbox});
);
out geom;
`;

  console.log(`  Downloading ${region.name}...`);
  const resp = await fetch(OVERPASS_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'data=' + encodeURIComponent(query),
  });

  if (!resp.ok) throw new Error(`API error for ${region.name}: ${resp.status}`);
  const data = await resp.json();
  console.log(`  → ${data.elements.length} segments from ${region.name}`);
  return data.elements;
}

async function main() {
  console.log('Downloading India State Highways (secondary roads)...\n');

  const allSegments = [];

  for (const region of REGIONS) {
    try {
      const segments = await downloadRegion(region);
      allSegments.push(...segments);
      // Small delay between requests to be polite to the API
      await new Promise(r => setTimeout(r, 2000));
    } catch (err) {
      console.error(`  ✗ Failed: ${region.name} — ${err.message}`);
    }
  }

  console.log(`\nTotal segments downloaded: ${allSegments.length}`);

  // Process and simplify
  const epsilon = 0.008; // ~800m simplification
  const highways = [];
  let totalOrigPts = 0, totalSimPts = 0;

  for (const el of allSegments) {
    if (el.type !== 'way' || !el.geometry) continue;
    const pts = el.geometry.map(g => [g.lon, g.lat]);
    totalOrigPts += pts.length;

    const simplified = simplify(pts, epsilon).map(([lng, lat]) => [
      parseFloat(lng.toFixed(3)),
      parseFloat(lat.toFixed(3)),
    ]);
    totalSimPts += simplified.length;
    if (simplified.length < 2) continue;

    highways.push({
      t: 2, // type 2 = secondary/state highway
      n: el.tags?.name || el.tags?.ref || '',
      g: simplified,
    });
  }

  const output = JSON.stringify({ highways });
  mkdirSync(dirname(OUTPUT), { recursive: true });
  writeFileSync(OUTPUT, output);

  const sizeMB = (Buffer.byteLength(output) / 1024 / 1024).toFixed(2);
  console.log(`\nProcessed: ${highways.length} state highway segments`);
  console.log(`Points: ${totalOrigPts} → ${totalSimPts} (${((1 - totalSimPts / totalOrigPts) * 100).toFixed(1)}% reduction)`);
  console.log(`Output: ${sizeMB} MB → ${OUTPUT}`);
}

main().catch(err => {
  console.error('Fatal error:', err.message);
  process.exit(1);
});
