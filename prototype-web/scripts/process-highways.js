/**
 * Process the downloaded highway data into:
 * 1. A compact rendering file (highways for visual display)
 * 2. A routing graph built from the actual road geometry
 *
 * Usage: node scripts/process-highways.js
 */

import { readFileSync, writeFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const INPUT = join(__dirname, '..', 'public', 'map-data', 'india-highways.json');
const RENDER_OUTPUT = join(__dirname, '..', 'public', 'map-data', 'india-roads-render.json');
const GRAPH_OUTPUT = join(__dirname, '..', 'public', 'map-data', 'city-graph.json');
const PLACES_PATH = join(__dirname, '..', 'public', 'map-data', 'india-places.json');

function haversine(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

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

console.log('Processing highway data...');
const raw = JSON.parse(readFileSync(INPUT, 'utf-8'));
const places = JSON.parse(readFileSync(PLACES_PATH, 'utf-8'));

let allHighways = raw.highways || [];
const secondaryPath = join(__dirname, '..', 'public', 'map-data', 'india-secondary.json');
try {
  const secData = JSON.parse(readFileSync(secondaryPath, 'utf-8'));
  if (secData.highways) {
    allHighways = allHighways.concat(secData.highways);
    console.log(`Merged ${secData.highways.length} state highway segments.`);
  }
} catch (e) {
  console.log('Skipping secondary highways: file not found');
}

// ============================================================
// 1. Create compact rendering data (more aggressive simplification)
// ============================================================
const renderEpsilon = 0.015; // ~1.5km tolerance for rendering
const renderRoads = [];
let totalRenderPts = 0;

for (const hw of allHighways) {
  const simplified = simplify(hw.g, renderEpsilon).map(([lng, lat]) => [
    parseFloat(lng.toFixed(3)),
    parseFloat(lat.toFixed(3)),
  ]);

  // Skip very short segments
  if (simplified.length < 2) continue;

  renderRoads.push({
    t: hw.t,        // type: 0=motorway, 1=trunk
    g: simplified,  // [lng, lat] pairs
  });
  totalRenderPts += simplified.length;
}

const renderJSON = JSON.stringify({ roads: renderRoads });
writeFileSync(RENDER_OUTPUT, renderJSON);
console.log(`Rendering data: ${renderRoads.length} segments, ${totalRenderPts} points, ${(Buffer.byteLength(renderJSON) / 1024 / 1024).toFixed(2)} MB`);

// ============================================================
// 2. Build routing graph from real highway data
// ============================================================
// Strategy: Grid-based vertex snapping to create intersections,
// then connect the road segments through shared vertices

const GRID_SIZE = 0.02; // ~2km grid cells for snapping
const gridNodes = new Map(); // grid key → node data

function gridKey(lat, lng) {
  return `${Math.round(lat / GRID_SIZE) * GRID_SIZE},${Math.round(lng / GRID_SIZE) * GRID_SIZE}`;
}

let nodeCounter = 0;

// Pass 1: Create graph nodes at grid-snapped intersections
for (const hw of allHighways) {
  const pts = hw.g;
  for (const [lng, lat] of pts) {
    const key = gridKey(lat, lng);
    if (!gridNodes.has(key)) {
      const snappedLat = parseFloat((Math.round(lat / GRID_SIZE) * GRID_SIZE).toFixed(4));
      const snappedLng = parseFloat((Math.round(lng / GRID_SIZE) * GRID_SIZE).toFixed(4));
      gridNodes.set(key, {
        id: `n${nodeCounter++}`,
        lat: snappedLat,
        lng: snappedLng,
        name: '',
      });
    }
  }
}

console.log(`Grid nodes: ${gridNodes.size}`);

// Pass 2: Create edges by walking along each highway segment
const edgeSet = new Set();
const edges = [];

for (const hw of allHighways) {
  const pts = hw.g;
  if (pts.length < 2) continue;

  let prevKey = gridKey(pts[0][1], pts[0][0]);

  for (let i = 1; i < pts.length; i++) {
    const curKey = gridKey(pts[i][1], pts[i][0]);
    if (curKey === prevKey) continue;

    const fromNode = gridNodes.get(prevKey);
    const toNode = gridNodes.get(curKey);
    if (!fromNode || !toNode) { prevKey = curKey; continue; }

    const edgeKey = [fromNode.id, toNode.id].sort().join('|');
    if (!edgeSet.has(edgeKey)) {
      edgeSet.add(edgeKey);
      const dist = haversine(fromNode.lat, fromNode.lng, toNode.lat, toNode.lng);
      edges.push({
        from: fromNode.id,
        to: toNode.id,
        weight: parseFloat(dist.toFixed(2)),
        name: hw.n || '',
        oneway: false,
      });
    }
    prevKey = curKey;
  }
}

// Pass 3: Add named city nodes — snap each city to nearest grid node
const cityNodes = new Map();
for (const place of places) {
  const key = gridKey(place.lat, place.lng);
  if (gridNodes.has(key)) {
    const node = gridNodes.get(key);
    node.name = place.name;
    cityNodes.set(place.name.toLowerCase().replace(/[^a-z0-9]/g, '_'), node);
  } else {
    // Find nearest grid node
    let minDist = Infinity;
    let nearest = null;
    for (const node of gridNodes.values()) {
      const d = haversine(place.lat, place.lng, node.lat, node.lng);
      if (d < minDist) { minDist = d; nearest = node; }
    }
    if (nearest && minDist < 50) {
      nearest.name = nearest.name || place.name;
      cityNodes.set(place.name.toLowerCase().replace(/[^a-z0-9]/g, '_'), nearest);
    } else {
      // City is far from any highway — add it and connect to nearest
      const cityId = `c_${place.name.toLowerCase().replace(/[^a-z0-9]/g, '_')}`;
      const cityNode = { id: cityId, lat: place.lat, lng: place.lng, name: place.name };
      gridNodes.set(`city_${place.name}`, cityNode);

      if (nearest) {
        const d = haversine(place.lat, place.lng, nearest.lat, nearest.lng);
        edges.push({
          from: cityId,
          to: nearest.id,
          weight: parseFloat(d.toFixed(2)),
          name: `${place.name} connector`,
          oneway: false,
        });
      }
    }
  }
}

// Create final graph
const allNodes = Array.from(gridNodes.values());
const graphJSON = JSON.stringify({ nodes: allNodes, edges });
writeFileSync(GRAPH_OUTPUT, graphJSON);

const graphSize = Buffer.byteLength(graphJSON) / 1024 / 1024;
console.log(`\nRouting graph: ${allNodes.length} nodes, ${edges.length} edges, ${graphSize.toFixed(2)} MB`);
console.log(`Cities mapped to road network: ${cityNodes.size}/${places.length}`);
const totalDist = edges.reduce((s, e) => s + e.weight, 0);
console.log(`Total road distance: ${Math.round(totalDist)} km`);
