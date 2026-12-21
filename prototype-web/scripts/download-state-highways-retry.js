/**
 * Retry failed regions with smaller bounding boxes
 * Then merge all secondary highway data into one file
 */

import { writeFileSync, readFileSync, existsSync, mkdirSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const EXISTING = join(__dirname, '..', 'public', 'map-data', 'india-secondary.json');
const OUTPUT = join(__dirname, '..', 'public', 'map-data', 'india-secondary.json');

const OVERPASS_URL = 'https://overpass-api.de/api/interpreter';

// Smaller regions for the areas that failed
const REGIONS = [
  // North India (split into 4)
  { name: 'North-West (J&K/HP)',   bbox: '30.0,72.0,37.0,78.0' },
  { name: 'North-Central (PB/HR)', bbox: '27.5,74.0,32.0,78.0' },
  { name: 'North-UP-West',         bbox: '27.5,78.0,30.0,82.0' },
  { name: 'North-UP-East',         bbox: '25.0,80.0,28.0,85.0' },
  // Central-East (split into 3)
  { name: 'Bihar-Jharkhand',       bbox: '22.0,83.0,27.5,88.0' },
  { name: 'MP-East',               bbox: '22.0,78.0,27.5,83.0' },
  { name: 'Chhattisgarh-Odisha',   bbox: '18.0,80.0,24.0,86.0' },
  // Northeast
  { name: 'NE-West (Assam)',       bbox: '24.0,88.0,28.0,93.0' },
  { name: 'NE-East (Nagaland+)',   bbox: '22.0,93.0,30.0,98.0' },
];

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
  const query = `[out:json][timeout:300];way["highway"="secondary"](${region.bbox});out geom;`;
  console.log(`  Downloading ${region.name}...`);
  const resp = await fetch(OVERPASS_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'data=' + encodeURIComponent(query),
  });
  if (!resp.ok) throw new Error(`${resp.status}`);
  const data = await resp.json();
  console.log(`  → ${data.elements.length} segments`);
  return data.elements;
}

async function main() {
  // Load existing data
  let existing = [];
  if (existsSync(EXISTING)) {
    const data = JSON.parse(readFileSync(EXISTING, 'utf-8'));
    existing = data.highways || [];
    console.log(`Existing data: ${existing.length} segments\n`);
  }

  console.log('Downloading missing regions...\n');
  const newSegments = [];

  for (const region of REGIONS) {
    try {
      const segments = await downloadRegion(region);
      newSegments.push(...segments);
      await new Promise(r => setTimeout(r, 3000)); // polite delay
    } catch (err) {
      console.error(`  ✗ Failed: ${region.name} — ${err.message}`);
    }
  }

  console.log(`\nNew segments: ${newSegments.length}`);

  // Process new segments
  const epsilon = 0.008;
  const newHighways = [];
  for (const el of newSegments) {
    if (el.type !== 'way' || !el.geometry) continue;
    const pts = el.geometry.map(g => [g.lon, g.lat]);
    const simplified = simplify(pts, epsilon).map(([lng, lat]) => [
      parseFloat(lng.toFixed(3)),
      parseFloat(lat.toFixed(3)),
    ]);
    if (simplified.length < 2) continue;
    newHighways.push({ t: 2, n: el.tags?.name || el.tags?.ref || '', g: simplified });
  }

  // Merge (deduplicate by first/last point)
  const seen = new Set();
  for (const h of existing) {
    const key = `${h.g[0][0]},${h.g[0][1]}-${h.g[h.g.length-1][0]},${h.g[h.g.length-1][1]}`;
    seen.add(key);
  }
  let added = 0;
  for (const h of newHighways) {
    const key = `${h.g[0][0]},${h.g[0][1]}-${h.g[h.g.length-1][0]},${h.g[h.g.length-1][1]}`;
    if (!seen.has(key)) {
      existing.push(h);
      seen.add(key);
      added++;
    }
  }

  const output = JSON.stringify({ highways: existing });
  writeFileSync(OUTPUT, output);

  console.log(`Added ${added} new unique segments`);
  console.log(`Total: ${existing.length} state highway segments`);
  console.log(`Output: ${(Buffer.byteLength(output) / 1024 / 1024).toFixed(2)} MB`);
}

main().catch(err => { console.error(err); process.exit(1); });
