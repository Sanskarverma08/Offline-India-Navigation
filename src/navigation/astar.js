/**
 * A* Pathfinding Algorithm
 * Finds the shortest path between two nodes using the A* algorithm
 * with Haversine distance as the heuristic.
 */

import { haversine } from './graph.js';

/**
 * Min-heap priority queue implementation
 */
class MinHeap {
  constructor() {
    this.heap = [];
  }

  push(item) {
    this.heap.push(item);
    this._bubbleUp(this.heap.length - 1);
  }

  pop() {
    if (this.heap.length === 0) return null;
    const min = this.heap[0];
    const last = this.heap.pop();
    if (this.heap.length > 0) {
      this.heap[0] = last;
      this._sinkDown(0);
    }
    return min;
  }

  get size() {
    return this.heap.length;
  }

  _bubbleUp(i) {
    while (i > 0) {
      const parent = Math.floor((i - 1) / 2);
      if (this.heap[i].f >= this.heap[parent].f) break;
      [this.heap[i], this.heap[parent]] = [this.heap[parent], this.heap[i]];
      i = parent;
    }
  }

  _sinkDown(i) {
    const n = this.heap.length;
    while (true) {
      let smallest = i;
      const left = 2 * i + 1;
      const right = 2 * i + 2;

      if (left < n && this.heap[left].f < this.heap[smallest].f) {
        smallest = left;
      }
      if (right < n && this.heap[right].f < this.heap[smallest].f) {
        smallest = right;
      }
      if (smallest === i) break;

      [this.heap[i], this.heap[smallest]] = [this.heap[smallest], this.heap[i]];
      i = smallest;
    }
  }
}

/**
 * Run the A* pathfinding algorithm
 * @param {import('./graph.js').Graph} graph - The road network graph
 * @param {string} startId - Start node ID
 * @param {string} endId - End node ID
 * @returns {{ path: string[], distance: number, steps: number, streetNames: string[] } | null}
 */
export function astar(graph, startId, endId) {
  const startNode = graph.getNode(startId);
  const endNode = graph.getNode(endId);

  if (!startNode || !endNode) {
    return null;
  }

  // Priority queue: { nodeId, f, g }
  const openSet = new MinHeap();
  const gScore = new Map(); // Best known cost to reach each node
  const cameFrom = new Map(); // For path reconstruction
  const edgeUsed = new Map(); // Track which edge was used to reach each node
  const closedSet = new Set();

  gScore.set(startId, 0);
  const h = haversine(startNode.lat, startNode.lng, endNode.lat, endNode.lng);
  openSet.push({ nodeId: startId, f: h, g: 0 });

  let steps = 0;

  while (openSet.size > 0) {
    const current = openSet.pop();
    steps++;

    if (current.nodeId === endId) {
      // Reconstruct path
      const path = [];
      const streetNames = [];
      let node = endId;

      while (node !== undefined) {
        path.unshift(node);
        const edge = edgeUsed.get(node);
        if (edge && edge.name) {
          if (streetNames.length === 0 || streetNames[streetNames.length - 1] !== edge.name) {
            streetNames.unshift(edge.name);
          }
        }
        node = cameFrom.get(node);
      }

      return {
        path,
        distance: gScore.get(endId),
        steps,
        streetNames,
      };
    }

    if (closedSet.has(current.nodeId)) continue;
    closedSet.add(current.nodeId);

    const neighbors = graph.getNeighbors(current.nodeId);

    for (const edge of neighbors) {
      if (closedSet.has(edge.to)) continue;

      const tentativeG = current.g + edge.weight;
      const bestG = gScore.get(edge.to) ?? Infinity;

      if (tentativeG < bestG) {
        cameFrom.set(edge.to, current.nodeId);
        edgeUsed.set(edge.to, edge);
        gScore.set(edge.to, tentativeG);

        const neighborNode = graph.getNode(edge.to);
        const heuristic = haversine(
          neighborNode.lat,
          neighborNode.lng,
          endNode.lat,
          endNode.lng
        );

        openSet.push({
          nodeId: edge.to,
          f: tentativeG + heuristic,
          g: tentativeG,
        });
      }
    }
  }

  // No path found
  return null;
}

/**
 * Dijkstra's algorithm (no heuristic, for comparison/verification)
 * @param {import('./graph.js').Graph} graph
 * @param {string} startId
 * @param {string} endId
 * @returns {{ path: string[], distance: number, steps: number } | null}
 */
export function dijkstra(graph, startId, endId) {
  if (!graph.getNode(startId) || !graph.getNode(endId)) return null;

  const dist = new Map();
  const prev = new Map();
  const visited = new Set();
  const pq = new MinHeap();

  dist.set(startId, 0);
  pq.push({ nodeId: startId, f: 0 });

  let steps = 0;

  while (pq.size > 0) {
    const { nodeId } = pq.pop();
    steps++;

    if (nodeId === endId) {
      const path = [];
      let node = endId;
      while (node !== undefined) {
        path.unshift(node);
        node = prev.get(node);
      }
      return { path, distance: dist.get(endId), steps };
    }

    if (visited.has(nodeId)) continue;
    visited.add(nodeId);

    for (const edge of graph.getNeighbors(nodeId)) {
      if (visited.has(edge.to)) continue;

      const alt = dist.get(nodeId) + edge.weight;
      if (alt < (dist.get(edge.to) ?? Infinity)) {
        dist.set(edge.to, alt);
        prev.set(edge.to, nodeId);
        pq.push({ nodeId: edge.to, f: alt });
      }
    }
  }

  return null;
}
