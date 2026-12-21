/**
 * Graph Data Structure
 * Adjacency list graph for road network representation.
 * Nodes store lat/lng; edges store distance weights.
 */

export class Graph {
  constructor() {
    /** @type {Map<string, { lat: number, lng: number, name?: string }>} */
    this.nodes = new Map();

    /** @type {Map<string, Array<{ to: string, weight: number, name?: string }>>} */
    this.adjacency = new Map();
  }

  /**
   * Add a node to the graph
   * @param {string} id - Unique node ID
   * @param {number} lat - Latitude
   * @param {number} lng - Longitude
   * @param {string} [name] - Optional place name
   */
  addNode(id, lat, lng, name) {
    this.nodes.set(id, { lat, lng, name });
    if (!this.adjacency.has(id)) {
      this.adjacency.set(id, []);
    }
  }

  /**
   * Add a directed edge between two nodes
   * @param {string} from - Source node ID
   * @param {string} to - Target node ID
   * @param {number} weight - Edge weight (distance in km)
   * @param {string} [name] - Optional street name
   */
  addEdge(from, to, weight, name) {
    if (!this.adjacency.has(from)) {
      this.adjacency.set(from, []);
    }
    this.adjacency.get(from).push({ to, weight, name });
  }

  /**
   * Add a bidirectional edge
   */
  addBidirectionalEdge(from, to, weight, name) {
    this.addEdge(from, to, weight, name);
    this.addEdge(to, from, weight, name);
  }

  /**
   * Get neighbors of a node
   * @param {string} id - Node ID
   * @returns {Array<{ to: string, weight: number, name?: string }>}
   */
  getNeighbors(id) {
    return this.adjacency.get(id) || [];
  }

  /**
   * Get node data
   * @param {string} id
   * @returns {{ lat: number, lng: number, name?: string } | undefined}
   */
  getNode(id) {
    return this.nodes.get(id);
  }

  /**
   * Find the nearest node to given coordinates
   * @param {number} lat
   * @param {number} lng
   * @returns {{ id: string, distance: number } | null}
   */
  findNearestNode(lat, lng) {
    let nearest = null;
    let minDist = Infinity;

    for (const [id, node] of this.nodes) {
      const dist = haversine(lat, lng, node.lat, node.lng);
      if (dist < minDist) {
        minDist = dist;
        nearest = { id, distance: dist };
      }
    }

    return nearest;
  }

  /**
   * Get graph statistics
   */
  getStats() {
    let edgeCount = 0;
    for (const edges of this.adjacency.values()) {
      edgeCount += edges.length;
    }
    return {
      nodes: this.nodes.size,
      edges: edgeCount,
    };
  }

  /**
   * Get bounding box of all nodes
   */
  getBounds() {
    let minLat = Infinity, maxLat = -Infinity;
    let minLng = Infinity, maxLng = -Infinity;

    for (const node of this.nodes.values()) {
      minLat = Math.min(minLat, node.lat);
      maxLat = Math.max(maxLat, node.lat);
      minLng = Math.min(minLng, node.lng);
      maxLng = Math.max(maxLng, node.lng);
    }

    return { minLat, maxLat, minLng, maxLng };
  }
}

/**
 * Calculate the Haversine distance between two lat/lng points
 * @param {number} lat1 - Latitude of point 1
 * @param {number} lng1 - Longitude of point 1
 * @param {number} lat2 - Latitude of point 2
 * @param {number} lng2 - Longitude of point 2
 * @returns {number} Distance in kilometers
 */
export function haversine(lat1, lng1, lat2, lng2) {
  const R = 6371; // Earth's radius in km
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function toRad(deg) {
  return (deg * Math.PI) / 180;
}
