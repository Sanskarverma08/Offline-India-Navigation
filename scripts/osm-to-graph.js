/**
 * India Road Network Graph Generator
 * Generates a realistic road network connecting major Indian cities,
 * towns, and villages based on actual highway corridors.
 *
 * Usage: node scripts/osm-to-graph.js
 */

import { writeFileSync, mkdirSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUTPUT_PATH = join(__dirname, '..', 'public', 'map-data', 'city-graph.json');

/**
 * Haversine distance in km
 */
function haversine(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLng = (lng2 - lng1) * Math.PI / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// ================================================================
// Indian Cities/Towns/Villages as graph nodes
// ================================================================
const CITIES = [
  // Metro Cities
  { id: 'mumbai', lat: 19.0760, lng: 72.8777, name: 'Mumbai' },
  { id: 'delhi', lat: 28.6139, lng: 77.2090, name: 'Delhi' },
  { id: 'bangalore', lat: 12.9716, lng: 77.5946, name: 'Bangalore' },
  { id: 'hyderabad', lat: 17.3850, lng: 78.4867, name: 'Hyderabad' },
  { id: 'chennai', lat: 13.0827, lng: 80.2707, name: 'Chennai' },
  { id: 'kolkata', lat: 22.5726, lng: 88.3639, name: 'Kolkata' },
  { id: 'pune', lat: 18.5204, lng: 73.8567, name: 'Pune' },
  { id: 'ahmedabad', lat: 23.0225, lng: 72.5714, name: 'Ahmedabad' },

  // Major Cities
  { id: 'jaipur', lat: 26.9124, lng: 75.7873, name: 'Jaipur' },
  { id: 'lucknow', lat: 26.8467, lng: 80.9462, name: 'Lucknow' },
  { id: 'kanpur', lat: 26.4499, lng: 80.3319, name: 'Kanpur' },
  { id: 'nagpur', lat: 21.1458, lng: 79.0882, name: 'Nagpur' },
  { id: 'indore', lat: 22.7196, lng: 75.8577, name: 'Indore' },
  { id: 'bhopal', lat: 23.2599, lng: 77.4126, name: 'Bhopal' },
  { id: 'patna', lat: 25.6093, lng: 85.1376, name: 'Patna' },
  { id: 'surat', lat: 21.1702, lng: 72.8311, name: 'Surat' },
  { id: 'vadodara', lat: 22.3072, lng: 73.1812, name: 'Vadodara' },
  { id: 'kochi', lat: 9.9312, lng: 76.2673, name: 'Kochi' },
  { id: 'coimbatore', lat: 11.0168, lng: 76.9558, name: 'Coimbatore' },
  { id: 'chandigarh', lat: 30.7333, lng: 76.7794, name: 'Chandigarh' },
  { id: 'amritsar', lat: 31.6340, lng: 74.8723, name: 'Amritsar' },
  { id: 'varanasi', lat: 25.3176, lng: 82.9739, name: 'Varanasi' },
  { id: 'agra', lat: 27.1767, lng: 78.0081, name: 'Agra' },
  { id: 'goa', lat: 15.2993, lng: 74.1240, name: 'Goa' },
  { id: 'vizag', lat: 17.6868, lng: 83.2185, name: 'Visakhapatnam' },
  { id: 'trivandrum', lat: 8.5241, lng: 76.9366, name: 'Thiruvananthapuram' },
  { id: 'mysore', lat: 12.2958, lng: 76.6394, name: 'Mysore' },
  { id: 'udaipur', lat: 24.5854, lng: 73.7125, name: 'Udaipur' },
  { id: 'jodhpur', lat: 26.2389, lng: 73.0243, name: 'Jodhpur' },
  { id: 'guwahati', lat: 26.1445, lng: 91.7362, name: 'Guwahati' },
  { id: 'bhubaneswar', lat: 20.2961, lng: 85.8245, name: 'Bhubaneswar' },
  { id: 'ranchi', lat: 23.3441, lng: 85.3096, name: 'Ranchi' },
  { id: 'dehradun', lat: 30.3165, lng: 78.0322, name: 'Dehradun' },
  { id: 'shimla', lat: 31.1048, lng: 77.1734, name: 'Shimla' },
  { id: 'manali', lat: 32.2396, lng: 77.1887, name: 'Manali' },
  { id: 'rishikesh', lat: 30.0869, lng: 78.2676, name: 'Rishikesh' },
  { id: 'haridwar', lat: 29.9457, lng: 78.1642, name: 'Haridwar' },

  // Tier 2 / Towns
  { id: 'jaisalmer', lat: 26.9157, lng: 70.9083, name: 'Jaisalmer' },
  { id: 'ajmer', lat: 26.4499, lng: 74.6399, name: 'Ajmer' },
  { id: 'mathura', lat: 27.4924, lng: 77.6737, name: 'Mathura' },
  { id: 'prayagraj', lat: 25.4358, lng: 81.8463, name: 'Prayagraj' },
  { id: 'gwalior', lat: 26.2183, lng: 78.1828, name: 'Gwalior' },
  { id: 'jabalpur', lat: 23.1815, lng: 79.9864, name: 'Jabalpur' },
  { id: 'raipur', lat: 21.2514, lng: 81.6296, name: 'Raipur' },
  { id: 'nashik', lat: 19.9975, lng: 73.7898, name: 'Nashik' },
  { id: 'aurangabad', lat: 19.8762, lng: 75.3433, name: 'Aurangabad' },
  { id: 'madurai', lat: 9.9252, lng: 78.1198, name: 'Madurai' },
  { id: 'trichy', lat: 10.7905, lng: 78.7047, name: 'Tiruchirappalli' },
  { id: 'salem', lat: 11.6643, lng: 78.1460, name: 'Salem' },
  { id: 'hubli', lat: 15.3647, lng: 75.1240, name: 'Hubli' },
  { id: 'belgaum', lat: 15.8497, lng: 74.4977, name: 'Belgaum' },
  { id: 'mangalore', lat: 12.9141, lng: 74.8560, name: 'Mangalore' },
  { id: 'thrissur', lat: 10.5276, lng: 76.2144, name: 'Thrissur' },
  { id: 'kozhikode', lat: 11.2588, lng: 75.7804, name: 'Kozhikode' },
  { id: 'vijayawada', lat: 16.5062, lng: 80.6480, name: 'Vijayawada' },
  { id: 'tirupati', lat: 13.6288, lng: 79.4192, name: 'Tirupati' },
  { id: 'warangal', lat: 17.9784, lng: 79.5941, name: 'Warangal' },
  { id: 'nellore', lat: 14.4426, lng: 79.9865, name: 'Nellore' },
  { id: 'guntur', lat: 16.3067, lng: 80.4365, name: 'Guntur' },
  { id: 'siliguri', lat: 26.7271, lng: 88.3953, name: 'Siliguri' },
  { id: 'darjeeling', lat: 27.0410, lng: 88.2663, name: 'Darjeeling' },
  { id: 'gangtok', lat: 27.3389, lng: 88.6065, name: 'Gangtok' },
  { id: 'shillong', lat: 25.5788, lng: 91.8933, name: 'Shillong' },
  { id: 'imphal', lat: 24.8170, lng: 93.9368, name: 'Imphal' },
  { id: 'dibrugarh', lat: 27.4728, lng: 94.9120, name: 'Dibrugarh' },

  // Small towns / Villages / Pilgrimage
  { id: 'hampi', lat: 15.3350, lng: 76.4600, name: 'Hampi' },
  { id: 'khajuraho', lat: 24.8318, lng: 79.9199, name: 'Khajuraho' },
  { id: 'bodhgaya', lat: 24.6961, lng: 84.9869, name: 'Bodh Gaya' },
  { id: 'pushkar', lat: 26.4898, lng: 74.5511, name: 'Pushkar' },
  { id: 'pondicherry', lat: 11.9416, lng: 79.8083, name: 'Pondicherry' },
  { id: 'ooty', lat: 11.4102, lng: 76.6950, name: 'Ooty' },
  { id: 'munnar', lat: 10.0889, lng: 77.0595, name: 'Munnar' },
  { id: 'kodaikanal', lat: 10.2381, lng: 77.4892, name: 'Kodaikanal' },
  { id: 'alleppey', lat: 9.4981, lng: 76.3388, name: 'Alleppey' },
  { id: 'shirdi', lat: 19.7668, lng: 74.4774, name: 'Shirdi' },
  { id: 'dwarka', lat: 22.2442, lng: 68.9685, name: 'Dwarka' },
  { id: 'somnath', lat: 20.8880, lng: 70.4012, name: 'Somnath' },
  { id: 'mountabu', lat: 24.5926, lng: 72.7156, name: 'Mount Abu' },
  { id: 'leh', lat: 34.1526, lng: 77.5771, name: 'Leh' },
  { id: 'srinagar', lat: 34.0837, lng: 74.7973, name: 'Srinagar' },
  { id: 'jammu', lat: 32.7266, lng: 74.8570, name: 'Jammu' },

  // Intermediate waypoints for realistic routing
  { id: 'anand', lat: 22.5645, lng: 72.9289, name: 'Anand' },
  { id: 'vapi', lat: 20.3893, lng: 72.9106, name: 'Vapi' },
  { id: 'bharuch', lat: 21.7051, lng: 72.9959, name: 'Bharuch' },
  { id: 'rajkot', lat: 22.3039, lng: 70.8022, name: 'Rajkot' },
  { id: 'bhuj', lat: 23.2420, lng: 69.6669, name: 'Bhuj' },
  { id: 'ujjain', lat: 23.1765, lng: 75.7885, name: 'Ujjain' },
  { id: 'satna', lat: 24.5680, lng: 80.8322, name: 'Satna' },
  { id: 'jhansi', lat: 25.4484, lng: 78.5685, name: 'Jhansi' },
  { id: 'durgapur', lat: 23.5204, lng: 87.3119, name: 'Durgapur' },
  { id: 'asansol', lat: 23.6739, lng: 86.9524, name: 'Asansol' },
  { id: 'dhanbad', lat: 23.7957, lng: 86.4304, name: 'Dhanbad' },
  { id: 'jamshedpur', lat: 22.8046, lng: 86.2029, name: 'Jamshedpur' },
  { id: 'cuttack', lat: 20.4625, lng: 85.8830, name: 'Cuttack' },
  { id: 'sambalpur', lat: 21.4669, lng: 83.9812, name: 'Sambalpur' },
  { id: 'bilaspur', lat: 22.0797, lng: 82.1409, name: 'Bilaspur' },
  { id: 'nanded', lat: 19.1383, lng: 77.3210, name: 'Nanded' },
  { id: 'solapur', lat: 17.6599, lng: 75.9064, name: 'Solapur' },
  { id: 'kolhapur', lat: 16.7050, lng: 74.2433, name: 'Kolhapur' },
  { id: 'ratnagiri', lat: 16.9902, lng: 73.3120, name: 'Ratnagiri' },
  { id: 'davangere', lat: 14.4644, lng: 75.9218, name: 'Davangere' },
  { id: 'bellary', lat: 15.1394, lng: 76.9214, name: 'Bellary' },
  { id: 'gulbarga', lat: 17.3297, lng: 76.8343, name: 'Gulbarga' },
  { id: 'bijapur', lat: 16.8302, lng: 75.7100, name: 'Bijapur' },
  { id: 'erode', lat: 11.3410, lng: 77.7172, name: 'Erode' },
  { id: 'tirunelveli', lat: 8.7139, lng: 77.7567, name: 'Tirunelveli' },
  { id: 'tanjore', lat: 10.7870, lng: 79.1378, name: 'Thanjavur' },
  { id: 'karnal', lat: 29.6857, lng: 76.9905, name: 'Karnal' },
  { id: 'panipat', lat: 29.3909, lng: 76.9635, name: 'Panipat' },
  { id: 'ambala', lat: 30.3782, lng: 76.7767, name: 'Ambala' },
  { id: 'ludhiana', lat: 30.9010, lng: 75.8573, name: 'Ludhiana' },
  { id: 'jalandhar', lat: 31.3260, lng: 75.5762, name: 'Jalandhar' },
  { id: 'pathankot', lat: 32.2747, lng: 75.6422, name: 'Pathankot' },
  { id: 'meerut', lat: 28.9845, lng: 77.7064, name: 'Meerut' },
  { id: 'moradabad', lat: 28.8386, lng: 78.7733, name: 'Moradabad' },
  { id: 'bareilly', lat: 28.3670, lng: 79.4304, name: 'Bareilly' },
  { id: 'gorakhpur', lat: 26.7606, lng: 83.3732, name: 'Gorakhpur' },
  { id: 'muzaffarpur', lat: 26.1209, lng: 85.3647, name: 'Muzaffarpur' },
  { id: 'darbhanga', lat: 26.1542, lng: 85.8918, name: 'Darbhanga' },
  { id: 'purnia', lat: 25.7771, lng: 87.4753, name: 'Purnia' },
  { id: 'tezpur', lat: 26.6338, lng: 92.8007, name: 'Tezpur' },
  { id: 'jorhat', lat: 26.7509, lng: 94.2037, name: 'Jorhat' },
  { id: 'nagercoil', lat: 8.1833, lng: 77.4119, name: 'Nagercoil' },
  { id: 'kanyakumari', lat: 8.0883, lng: 77.5385, name: 'Kanyakumari' },
  { id: 'rameswaram', lat: 9.2876, lng: 79.3129, name: 'Rameswaram' },
  { id: 'jagdalpur', lat: 19.0784, lng: 82.0217, name: 'Jagdalpur' },
];

// ================================================================
// Highway / Road connections (based on real NH routes)
// ================================================================
const CONNECTIONS = [
  // === NH 44 (Delhi-Chennai - India's longest highway) ===
  ['delhi', 'agra'],
  ['agra', 'gwalior'],
  ['gwalior', 'jhansi'],
  ['jhansi', 'bhopal'],
  ['bhopal', 'nagpur'],
  ['nagpur', 'hyderabad'],
  ['hyderabad', 'bangalore'],
  ['bangalore', 'chennai'],

  // === NH 48 / Mumbai-Delhi (via Ahmedabad) ===
  ['mumbai', 'nashik'],
  ['nashik', 'shirdi'],
  ['mumbai', 'pune'],
  ['mumbai', 'surat'],
  ['surat', 'bharuch'],
  ['bharuch', 'vadodara'],
  ['vadodara', 'anand'],
  ['anand', 'ahmedabad'],
  ['ahmedabad', 'udaipur'],
  ['udaipur', 'ajmer'],
  ['ajmer', 'jaipur'],
  ['jaipur', 'delhi'],

  // === NH 8 Gujarat Coastal ===
  ['ahmedabad', 'rajkot'],
  ['rajkot', 'dwarka'],
  ['rajkot', 'somnath'],
  ['rajkot', 'bhuj'],
  ['ahmedabad', 'mountabu'],

  // === NH 2 (Delhi-Kolkata Grand Trunk Road) ===
  ['delhi', 'mathura'],
  ['mathura', 'agra'],
  ['agra', 'kanpur'],
  ['kanpur', 'lucknow'],
  ['lucknow', 'prayagraj'],
  ['prayagraj', 'varanasi'],
  ['varanasi', 'patna'],
  ['patna', 'muzaffarpur'],
  ['patna', 'bodhgaya'],
  ['patna', 'ranchi'],
  ['ranchi', 'dhanbad'],
  ['dhanbad', 'asansol'],
  ['asansol', 'durgapur'],
  ['durgapur', 'kolkata'],

  // === Delhi-Chandigarh-Shimla-Manali ===
  ['delhi', 'panipat'],
  ['panipat', 'karnal'],
  ['karnal', 'ambala'],
  ['ambala', 'chandigarh'],
  ['chandigarh', 'shimla'],
  ['shimla', 'manali'],
  ['chandigarh', 'ludhiana'],
  ['ludhiana', 'jalandhar'],
  ['jalandhar', 'amritsar'],
  ['jalandhar', 'pathankot'],
  ['pathankot', 'jammu'],
  ['jammu', 'srinagar'],
  ['srinagar', 'leh'],

  // === Delhi-Dehradun ===
  ['delhi', 'meerut'],
  ['meerut', 'haridwar'],
  ['haridwar', 'rishikesh'],
  ['rishikesh', 'dehradun'],

  // === UP Eastern corridor ===
  ['lucknow', 'gorakhpur'],
  ['varanasi', 'gorakhpur'],
  ['meerut', 'moradabad'],
  ['moradabad', 'bareilly'],
  ['bareilly', 'lucknow'],

  // === Rajasthan ===
  ['jaipur', 'jodhpur'],
  ['jodhpur', 'jaisalmer'],
  ['jaipur', 'ajmer'],
  ['ajmer', 'pushkar'],
  ['ajmer', 'udaipur'],

  // === MP corridor ===
  ['bhopal', 'indore'],
  ['indore', 'ujjain'],
  ['ujjain', 'bhopal'],
  ['bhopal', 'jabalpur'],
  ['jabalpur', 'satna'],
  ['satna', 'prayagraj'],
  ['jabalpur', 'khajuraho'],
  ['jabalpur', 'nagpur'],

  // === Maharashtra ===
  ['pune', 'nashik'],
  ['pune', 'solapur'],
  ['nashik', 'aurangabad'],
  ['aurangabad', 'nanded'],
  ['nanded', 'nagpur'],
  ['nagpur', 'raipur'],
  ['solapur', 'hyderabad'],
  ['pune', 'kolhapur'],
  ['kolhapur', 'belgaum'],
  ['mumbai', 'ratnagiri'],
  ['ratnagiri', 'goa'],
  ['shirdi', 'aurangabad'],

  // === Chhattisgarh ===
  ['raipur', 'bilaspur'],
  ['bilaspur', 'sambalpur'],
  ['raipur', 'jagdalpur'],

  // === Odisha ===
  ['sambalpur', 'bhubaneswar'],
  ['bhubaneswar', 'cuttack'],
  ['bhubaneswar', 'vizag'],
  ['kolkata', 'bhubaneswar'],

  // === Jharkhand-Bengal ===
  ['ranchi', 'jamshedpur'],
  ['jamshedpur', 'kolkata'],

  // === Northeast ===
  ['kolkata', 'siliguri'],
  ['siliguri', 'darjeeling'],
  ['siliguri', 'gangtok'],
  ['siliguri', 'guwahati'],
  ['guwahati', 'shillong'],
  ['guwahati', 'tezpur'],
  ['tezpur', 'jorhat'],
  ['jorhat', 'dibrugarh'],
  ['guwahati', 'imphal'],
  ['patna', 'purnia'],
  ['purnia', 'siliguri'],
  ['patna', 'darbhanga'],
  ['darbhanga', 'muzaffarpur'],

  // === AP-Telangana coastal ===
  ['hyderabad', 'warangal'],
  ['hyderabad', 'vijayawada'],
  ['vijayawada', 'guntur'],
  ['guntur', 'nellore'],
  ['nellore', 'chennai'],
  ['nellore', 'tirupati'],
  ['vizag', 'vijayawada'],

  // === Karnataka ===
  ['bangalore', 'mysore'],
  ['mysore', 'ooty'],
  ['mysore', 'mangalore'],
  ['bangalore', 'hubli'],
  ['hubli', 'belgaum'],
  ['hubli', 'goa'],
  ['hubli', 'hampi'],
  ['hampi', 'bellary'],
  ['bellary', 'davangere'],
  ['davangere', 'hubli'],
  ['davangere', 'bangalore'],
  ['belgaum', 'goa'],
  ['bangalore', 'tirupati'],
  ['gulbarga', 'hyderabad'],
  ['gulbarga', 'solapur'],
  ['bijapur', 'belgaum'],
  ['bijapur', 'gulbarga'],
  ['mangalore', 'kochi'],

  // === Tamil Nadu ===
  ['chennai', 'pondicherry'],
  ['chennai', 'salem'],
  ['salem', 'erode'],
  ['erode', 'coimbatore'],
  ['coimbatore', 'ooty'],
  ['coimbatore', 'kochi'],
  ['salem', 'trichy'],
  ['trichy', 'tanjore'],
  ['trichy', 'madurai'],
  ['madurai', 'rameswaram'],
  ['madurai', 'tirunelveli'],
  ['tirunelveli', 'nagercoil'],
  ['nagercoil', 'kanyakumari'],
  ['nagercoil', 'trivandrum'],
  ['pondicherry', 'trichy'],
  ['madurai', 'kodaikanal'],
  ['coimbatore', 'munnar'],

  // === Kerala ===
  ['trivandrum', 'alleppey'],
  ['alleppey', 'kochi'],
  ['kochi', 'thrissur'],
  ['thrissur', 'kozhikode'],
  ['kozhikode', 'mangalore'],
  ['kochi', 'munnar'],
];

function generateGraph() {
  const nodes = CITIES.map(c => ({
    id: c.id,
    lat: c.lat,
    lng: c.lng,
    name: c.name,
  }));

  const nodeMap = {};
  for (const c of CITIES) {
    nodeMap[c.id] = c;
  }

  // Also add intermediate points along long highways for more realistic routing
  const intermediateNodes = [];
  const allEdges = [];

  for (const [fromId, toId] of CONNECTIONS) {
    const from = nodeMap[fromId];
    const to = nodeMap[toId];
    if (!from || !to) {
      console.warn(`Missing node: ${fromId} or ${toId}`);
      continue;
    }

    const dist = haversine(from.lat, from.lng, to.lat, to.lng);

    // For long stretches (>200km), add intermediate waypoints
    if (dist > 200) {
      const segments = Math.ceil(dist / 120);
      let prevId = fromId;

      for (let i = 1; i < segments; i++) {
        const frac = i / segments;
        const intLat = from.lat + (to.lat - from.lat) * frac + (Math.random() - 0.5) * 0.1;
        const intLng = from.lng + (to.lng - from.lng) * frac + (Math.random() - 0.5) * 0.1;
        const intId = `wp_${fromId}_${toId}_${i}`;
        const intName = `NH waypoint`;

        intermediateNodes.push({
          id: intId,
          lat: parseFloat(intLat.toFixed(4)),
          lng: parseFloat(intLng.toFixed(4)),
          name: intName,
        });
        nodeMap[intId] = { lat: intLat, lng: intLng };

        const prevNode = nodeMap[prevId];
        const segDist = haversine(prevNode.lat, prevNode.lng, intLat, intLng);
        allEdges.push({
          from: prevId,
          to: intId,
          weight: parseFloat(segDist.toFixed(2)),
          name: `${from.name}-${to.name} Highway`,
          oneway: false,
        });

        prevId = intId;
      }

      // Last segment to destination
      const lastNode = nodeMap[prevId];
      const lastDist = haversine(lastNode.lat, lastNode.lng, to.lat, to.lng);
      allEdges.push({
        from: prevId,
        to: toId,
        weight: parseFloat(lastDist.toFixed(2)),
        name: `${from.name}-${to.name} Highway`,
        oneway: false,
      });
    } else {
      allEdges.push({
        from: fromId,
        to: toId,
        weight: parseFloat(dist.toFixed(2)),
        name: `${from.name}-${to.name} Rd`,
        oneway: false,
      });
    }
  }

  return {
    nodes: [...nodes, ...intermediateNodes],
    edges: allEdges,
  };
}

// Main execution
console.log('Generating India road network graph...');
const graph = generateGraph();
console.log(`Generated ${graph.nodes.length} nodes and ${graph.edges.length} edges`);

mkdirSync(dirname(OUTPUT_PATH), { recursive: true });
writeFileSync(OUTPUT_PATH, JSON.stringify(graph, null, 0));
console.log(`Graph saved to ${OUTPUT_PATH}`);

const totalDistance = graph.edges.reduce((sum, e) => sum + e.weight, 0);
console.log(`Total road length: ${totalDistance.toFixed(0)} km`);
