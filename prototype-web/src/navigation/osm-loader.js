/**
 * OSM Data Loader
 * Loads pre-processed road network graph from bundled JSON data.
 */

import { Graph } from './graph.js';

/**
 * Load graph from pre-processed JSON data
 * @param {string} url - URL to the JSON graph data file
 * @returns {Promise<Graph>}
 */
export async function loadGraphFromJSON(url) {
  const response = await fetch(url);
  const data = await response.json();

  const graph = new Graph();

  // Add nodes
  for (const node of data.nodes) {
    graph.addNode(node.id, node.lat, node.lng, node.name);
  }

  // Add edges
  for (const edge of data.edges) {
    if (edge.oneway) {
      graph.addEdge(edge.from, edge.to, edge.weight, edge.name);
    } else {
      graph.addBidirectionalEdge(edge.from, edge.to, edge.weight, edge.name);
    }
  }

  return graph;
}
