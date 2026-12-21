/**
 * A* Routing Algorithm Test Suite
 * Validates A* pathfinding correctness on the generated Manhattan graph.
 *
 * Usage: node scripts/test-astar.js
 */

import { readFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { Graph, haversine } from '../src/navigation/graph.js';
import { astar, dijkstra } from '../src/navigation/astar.js';
import { geocode } from '../src/navigation/geocoder.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const GRAPH_PATH = join(__dirname, '..', 'public', 'map-data', 'city-graph.json');

const GREEN = '\x1b[32m';
const RED = '\x1b[31m';
const CYAN = '\x1b[36m';
const RESET = '\x1b[0m';
const BOLD = '\x1b[1m';

// Load graph
function loadGraph() {
  const data = JSON.parse(readFileSync(GRAPH_PATH, 'utf-8'));
  const graph = new Graph();

  for (const node of data.nodes) {
    graph.addNode(node.id, node.lat, node.lng, node.name);
  }
  for (const edge of data.edges) {
    if (edge.oneway) {
      graph.addEdge(edge.from, edge.to, edge.weight, edge.name);
    } else {
      graph.addBidirectionalEdge(edge.from, edge.to, edge.weight, edge.name);
    }
  }

  return graph;
}

// Tests
console.log(`\n${BOLD}${CYAN}╔═══════════════════════════════════════╗${RESET}`);
console.log(`${BOLD}${CYAN}║   A* Routing Test Suite               ║${RESET}`);
console.log(`${BOLD}${CYAN}╚═══════════════════════════════════════╝${RESET}\n`);

const graph = loadGraph();
const stats = graph.getStats();
console.log(`  Graph: ${stats.nodes} nodes, ${stats.edges} edges\n`);

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`${GREEN}  ✓ PASS${RESET}  ${name}`);
  } catch (error) {
    failed++;
    console.log(`${RED}  ✗ FAIL${RESET}  ${name}`);
    console.log(`          ${error.message}`);
  }
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

// --- Test 1: Basic pathfinding ---
test('Basic A* pathfinding between two nodes', () => {
  const result = astar(graph, 'n0_0', 'n5_5');
  assert(result !== null, 'Should find a path');
  assert(result.path.length >= 2, 'Path should have at least 2 nodes');
  assert(result.path[0] === 'n0_0', 'Path should start at source');
  assert(result.path[result.path.length - 1] === 'n5_5', 'Path should end at destination');
  assert(result.distance > 0, 'Distance should be positive');
  console.log(`          Distance: ${result.distance.toFixed(2)} km, Path: ${result.path.length} nodes, Steps: ${result.steps}`);
});

// --- Test 2: A* vs Dijkstra correctness ---
test('A* finds same distance as Dijkstra', () => {
  const astarResult = astar(graph, 'n0_0', 'n10_5');
  const dijkstraResult = dijkstra(graph, 'n0_0', 'n10_5');

  assert(astarResult !== null, 'A* should find a path');
  assert(dijkstraResult !== null, 'Dijkstra should find a path');

  const diff = Math.abs(astarResult.distance - dijkstraResult.distance);
  assert(diff < 0.001, `Distances should match: A*=${astarResult.distance.toFixed(4)}, Dijkstra=${dijkstraResult.distance.toFixed(4)}`);

  console.log(`          A*: ${astarResult.distance.toFixed(4)} km (${astarResult.steps} steps)`);
  console.log(`          Dijkstra: ${dijkstraResult.distance.toFixed(4)} km (${dijkstraResult.steps} steps)`);
  console.log(`          A* explored ${((1 - astarResult.steps / dijkstraResult.steps) * 100).toFixed(0)}% fewer nodes`);
});

// --- Test 3: Same start and end ---
test('Pathfinding with same start and end', () => {
  const result = astar(graph, 'n5_5', 'n5_5');
  assert(result !== null, 'Should return a path');
  assert(result.distance === 0 || result.path.length === 1, 'Distance should be 0 for same node');
});

// --- Test 4: Invalid nodes ---
test('Invalid node IDs return null', () => {
  const result = astar(graph, 'nonexistent', 'n5_5');
  assert(result === null, 'Should return null for invalid start');

  const result2 = astar(graph, 'n0_0', 'nonexistent');
  assert(result2 === null, 'Should return null for invalid end');
});

// --- Test 5: Long route across Manhattan ---
test('Long route across Manhattan', () => {
  // Battery Park area to Central Park area
  const start = graph.findNearestNode(40.703, -74.013);
  const end = graph.findNearestNode(40.790, -73.970);

  assert(start !== null, 'Should find start node');
  assert(end !== null, 'Should find end node');

  const result = astar(graph, start.id, end.id);
  assert(result !== null, 'Should find a route');
  assert(result.distance > 5, 'Cross-Manhattan route should be > 5km');
  assert(result.distance < 30, 'Route should be < 30km');

  console.log(`          Distance: ${result.distance.toFixed(2)} km, Path: ${result.path.length} nodes`);
  if (result.streetNames.length > 0) {
    console.log(`          Via: ${result.streetNames.slice(0, 5).join(' → ')}`);
  }
});

// --- Test 6: Geocoder → Router integration ---
test('Geocoder + Router integration: Times Square to Central Park', () => {
  const start = geocode('Times Square');
  const end = geocode('Central Park');

  assert(start !== null, 'Should geocode Times Square');
  assert(end !== null, 'Should geocode Central Park');

  const startNode = graph.findNearestNode(start.lat, start.lng);
  const endNode = graph.findNearestNode(end.lat, end.lng);

  const result = astar(graph, startNode.id, endNode.id);
  assert(result !== null, 'Should find route');
  assert(result.distance > 0, 'Distance should be positive');

  console.log(`          ${start.name} → ${end.name}: ${result.distance.toFixed(2)} km`);
});

// --- Test 7: Performance test ---
test('Performance: 100 random routes', () => {
  const nodeIds = [...graph.nodes.keys()];
  const startTime = performance.now();

  for (let i = 0; i < 100; i++) {
    const from = nodeIds[Math.floor(Math.random() * nodeIds.length)];
    const to = nodeIds[Math.floor(Math.random() * nodeIds.length)];
    astar(graph, from, to);
  }

  const elapsed = performance.now() - startTime;
  assert(elapsed < 5000, `Should complete in < 5s, took ${elapsed.toFixed(0)}ms`);
  console.log(`          100 routes in ${elapsed.toFixed(0)}ms (${(elapsed / 100).toFixed(1)}ms avg)`);
});

// --- Test 8: Haversine distance sanity ---
test('Haversine distance calculation', () => {
  // Known: Times Square to Central Park is ~2.8km
  const dist = haversine(40.7580, -73.9855, 40.7829, -73.9654);
  assert(dist > 2.0 && dist < 4.0, `Expected ~2.8km, got ${dist.toFixed(2)}km`);
  console.log(`          Times Square → Central Park: ${dist.toFixed(2)} km`);
});

// Results
console.log(`\n${BOLD}─────────────────────────────────────────${RESET}`);
console.log(`  ${GREEN}${passed} passed${RESET}  ${failed > 0 ? RED : ''}${failed} failed${RESET}  (${passed + failed} total)`);
console.log(`${BOLD}─────────────────────────────────────────${RESET}\n`);

process.exit(failed > 0 ? 1 : 0);
