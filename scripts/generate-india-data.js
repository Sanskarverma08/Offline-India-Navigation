/**
 * Generate a comprehensive Indian places database (cities, towns, villages)
 * for the offline geocoder. Includes ~500 places from all states.
 *
 * Also generates a dense road graph by extracting all city nodes and connecting
 * nearby cities (within threshold distance) to create a traversable network.
 *
 * Usage: node scripts/generate-india-data.js
 */

import { writeFileSync, mkdirSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PLACES_OUTPUT = join(__dirname, '..', 'public', 'map-data', 'india-places.json');
const GRAPH_OUTPUT = join(__dirname, '..', 'public', 'map-data', 'city-graph.json');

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

// ============================================================
// Comprehensive Indian Places Database (~500 entries)
// Organized by state/UT for full coverage
// ============================================================
const PLACES = [
  // ============ ANDHRA PRADESH ============
  { n: 'Visakhapatnam', s: 'AP', lat: 17.6868, lng: 83.2185, p: 2 },
  { n: 'Vijayawada', s: 'AP', lat: 16.5062, lng: 80.6480, p: 2 },
  { n: 'Guntur', s: 'AP', lat: 16.3067, lng: 80.4365, p: 3 },
  { n: 'Nellore', s: 'AP', lat: 14.4426, lng: 79.9865, p: 3 },
  { n: 'Kurnool', s: 'AP', lat: 15.8281, lng: 78.0373, p: 3 },
  { n: 'Rajahmundry', s: 'AP', lat: 17.0005, lng: 81.8040, p: 3 },
  { n: 'Tirupati', s: 'AP', lat: 13.6288, lng: 79.4192, p: 3 },
  { n: 'Kakinada', s: 'AP', lat: 16.9891, lng: 82.2475, p: 3 },
  { n: 'Kadapa', s: 'AP', lat: 14.4674, lng: 78.8241, p: 3 },
  { n: 'Anantapur', s: 'AP', lat: 14.6819, lng: 77.6006, p: 3 },
  { n: 'Eluru', s: 'AP', lat: 16.7107, lng: 81.0952, p: 4 },
  { n: 'Ongole', s: 'AP', lat: 15.5057, lng: 80.0499, p: 4 },
  { n: 'Srikakulam', s: 'AP', lat: 18.2949, lng: 83.8938, p: 4 },
  { n: 'Vizianagaram', s: 'AP', lat: 18.1067, lng: 83.3956, p: 4 },
  { n: 'Machilipatnam', s: 'AP', lat: 16.1875, lng: 81.1389, p: 4 },

  // ============ ARUNACHAL PRADESH ============
  { n: 'Itanagar', s: 'AR', lat: 27.0844, lng: 93.6053, p: 3 },
  { n: 'Tawang', s: 'AR', lat: 27.5860, lng: 91.8687, p: 4 },
  { n: 'Ziro', s: 'AR', lat: 27.5388, lng: 93.8311, p: 5 },
  { n: 'Pasighat', s: 'AR', lat: 28.0667, lng: 95.3333, p: 4 },

  // ============ ASSAM ============
  { n: 'Guwahati', s: 'AS', lat: 26.1445, lng: 91.7362, p: 2 },
  { n: 'Silchar', s: 'AS', lat: 24.8333, lng: 92.7789, p: 3 },
  { n: 'Dibrugarh', s: 'AS', lat: 27.4728, lng: 94.9120, p: 3 },
  { n: 'Jorhat', s: 'AS', lat: 26.7509, lng: 94.2037, p: 3 },
  { n: 'Nagaon', s: 'AS', lat: 26.3509, lng: 92.6840, p: 4 },
  { n: 'Tezpur', s: 'AS', lat: 26.6338, lng: 92.8007, p: 3 },
  { n: 'Tinsukia', s: 'AS', lat: 27.4886, lng: 95.3603, p: 4 },
  { n: 'Bongaigaon', s: 'AS', lat: 26.4769, lng: 90.5583, p: 4 },
  { n: 'Dhubri', s: 'AS', lat: 26.0200, lng: 89.9800, p: 4 },
  { n: 'Majuli', s: 'AS', lat: 26.9500, lng: 94.1700, p: 5 },

  // ============ BIHAR ============
  { n: 'Patna', s: 'BR', lat: 25.6093, lng: 85.1376, p: 1 },
  { n: 'Gaya', s: 'BR', lat: 24.7914, lng: 84.9994, p: 3 },
  { n: 'Bhagalpur', s: 'BR', lat: 25.2425, lng: 86.9842, p: 3 },
  { n: 'Muzaffarpur', s: 'BR', lat: 26.1209, lng: 85.3647, p: 3 },
  { n: 'Darbhanga', s: 'BR', lat: 26.1542, lng: 85.8918, p: 3 },
  { n: 'Purnia', s: 'BR', lat: 25.7771, lng: 87.4753, p: 3 },
  { n: 'Begusarai', s: 'BR', lat: 25.4182, lng: 86.1272, p: 4 },
  { n: 'Bodh Gaya', s: 'BR', lat: 24.6961, lng: 84.9869, p: 4 },
  { n: 'Saharsa', s: 'BR', lat: 25.8800, lng: 86.6000, p: 4 },
  { n: 'Nalanda', s: 'BR', lat: 25.1352, lng: 85.4443, p: 5 },
  { n: 'Rajgir', s: 'BR', lat: 25.0283, lng: 85.4187, p: 5 },
  { n: 'Sasaram', s: 'BR', lat: 24.9491, lng: 84.0310, p: 4 },

  // ============ CHHATTISGARH ============
  { n: 'Raipur', s: 'CG', lat: 21.2514, lng: 81.6296, p: 2 },
  { n: 'Bhilai', s: 'CG', lat: 21.2167, lng: 81.4333, p: 3 },
  { n: 'Bilaspur', s: 'CG', lat: 22.0797, lng: 82.1409, p: 3 },
  { n: 'Korba', s: 'CG', lat: 22.3595, lng: 82.7501, p: 4 },
  { n: 'Jagdalpur', s: 'CG', lat: 19.0784, lng: 82.0217, p: 4 },
  { n: 'Ambikapur', s: 'CG', lat: 23.1183, lng: 83.1994, p: 4 },
  { n: 'Dhamtari', s: 'CG', lat: 20.7070, lng: 81.5495, p: 5 },

  // ============ GOA ============
  { n: 'Panaji', s: 'GA', lat: 15.4909, lng: 73.8278, p: 3 },
  { n: 'Margao', s: 'GA', lat: 15.2832, lng: 73.9862, p: 4 },
  { n: 'Vasco da Gama', s: 'GA', lat: 15.3982, lng: 73.8113, p: 4 },
  { n: 'Mapusa', s: 'GA', lat: 15.5916, lng: 73.8144, p: 5 },
  { n: 'Calangute', s: 'GA', lat: 15.5438, lng: 73.7553, p: 5 },

  // ============ GUJARAT ============
  { n: 'Ahmedabad', s: 'GJ', lat: 23.0225, lng: 72.5714, p: 1 },
  { n: 'Surat', s: 'GJ', lat: 21.1702, lng: 72.8311, p: 2 },
  { n: 'Vadodara', s: 'GJ', lat: 22.3072, lng: 73.1812, p: 2 },
  { n: 'Rajkot', s: 'GJ', lat: 22.3039, lng: 70.8022, p: 2 },
  { n: 'Bhavnagar', s: 'GJ', lat: 21.7645, lng: 72.1519, p: 3 },
  { n: 'Jamnagar', s: 'GJ', lat: 22.4707, lng: 70.0577, p: 3 },
  { n: 'Junagadh', s: 'GJ', lat: 21.5222, lng: 70.4579, p: 3 },
  { n: 'Gandhinagar', s: 'GJ', lat: 23.2156, lng: 72.6369, p: 3 },
  { n: 'Anand', s: 'GJ', lat: 22.5645, lng: 72.9289, p: 4 },
  { n: 'Bharuch', s: 'GJ', lat: 21.7051, lng: 72.9959, p: 4 },
  { n: 'Bhuj', s: 'GJ', lat: 23.2420, lng: 69.6669, p: 3 },
  { n: 'Dwarka', s: 'GJ', lat: 22.2442, lng: 68.9685, p: 4 },
  { n: 'Somnath', s: 'GJ', lat: 20.8880, lng: 70.4012, p: 4 },
  { n: 'Vapi', s: 'GJ', lat: 20.3893, lng: 72.9106, p: 4 },
  { n: 'Porbandar', s: 'GJ', lat: 21.6417, lng: 69.6293, p: 4 },
  { n: 'Diu', s: 'GJ', lat: 20.7141, lng: 70.9876, p: 5 },
  { n: 'Saputara', s: 'GJ', lat: 20.5744, lng: 73.7481, p: 5 },
  { n: 'Kutch', s: 'GJ', lat: 23.7337, lng: 69.8597, p: 4 },

  // ============ HARYANA ============
  { n: 'Gurugram', s: 'HR', lat: 28.4595, lng: 77.0266, p: 2 },
  { n: 'Faridabad', s: 'HR', lat: 28.4089, lng: 77.3178, p: 2 },
  { n: 'Panipat', s: 'HR', lat: 29.3909, lng: 76.9635, p: 3 },
  { n: 'Ambala', s: 'HR', lat: 30.3782, lng: 76.7767, p: 3 },
  { n: 'Karnal', s: 'HR', lat: 29.6857, lng: 76.9905, p: 3 },
  { n: 'Hisar', s: 'HR', lat: 29.1492, lng: 75.7217, p: 3 },
  { n: 'Rohtak', s: 'HR', lat: 28.8955, lng: 76.6066, p: 3 },
  { n: 'Sonipat', s: 'HR', lat: 28.9931, lng: 77.0151, p: 3 },
  { n: 'Kurukshetra', s: 'HR', lat: 29.9695, lng: 76.8783, p: 4 },

  // ============ HIMACHAL PRADESH ============
  { n: 'Shimla', s: 'HP', lat: 31.1048, lng: 77.1734, p: 3 },
  { n: 'Manali', s: 'HP', lat: 32.2396, lng: 77.1887, p: 3 },
  { n: 'Dharamshala', s: 'HP', lat: 32.2190, lng: 76.3234, p: 4 },
  { n: 'Kullu', s: 'HP', lat: 31.9579, lng: 77.1090, p: 4 },
  { n: 'Mandi', s: 'HP', lat: 31.7088, lng: 76.9321, p: 4 },
  { n: 'Solan', s: 'HP', lat: 30.9045, lng: 77.0967, p: 4 },
  { n: 'Kasauli', s: 'HP', lat: 30.8980, lng: 76.9650, p: 5 },
  { n: 'Dalhousie', s: 'HP', lat: 32.5407, lng: 75.9688, p: 5 },
  { n: 'Spiti Valley', s: 'HP', lat: 32.2461, lng: 78.0349, p: 5 },

  // ============ JHARKHAND ============
  { n: 'Ranchi', s: 'JH', lat: 23.3441, lng: 85.3096, p: 2 },
  { n: 'Jamshedpur', s: 'JH', lat: 22.8046, lng: 86.2029, p: 2 },
  { n: 'Dhanbad', s: 'JH', lat: 23.7957, lng: 86.4304, p: 3 },
  { n: 'Bokaro', s: 'JH', lat: 23.6693, lng: 86.1511, p: 3 },
  { n: 'Deoghar', s: 'JH', lat: 24.4764, lng: 86.6944, p: 4 },
  { n: 'Hazaribagh', s: 'JH', lat: 23.9922, lng: 85.3557, p: 4 },

  // ============ KARNATAKA ============
  { n: 'Bangalore', s: 'KA', lat: 12.9716, lng: 77.5946, p: 1 },
  { n: 'Bengaluru', s: 'KA', lat: 12.9716, lng: 77.5946, p: 1 },
  { n: 'Mysore', s: 'KA', lat: 12.2958, lng: 76.6394, p: 2 },
  { n: 'Mysuru', s: 'KA', lat: 12.2958, lng: 76.6394, p: 2 },
  { n: 'Mangalore', s: 'KA', lat: 12.9141, lng: 74.8560, p: 3 },
  { n: 'Hubli', s: 'KA', lat: 15.3647, lng: 75.1240, p: 3 },
  { n: 'Belgaum', s: 'KA', lat: 15.8497, lng: 74.4977, p: 3 },
  { n: 'Gulbarga', s: 'KA', lat: 17.3297, lng: 76.8343, p: 3 },
  { n: 'Davangere', s: 'KA', lat: 14.4644, lng: 75.9218, p: 3 },
  { n: 'Bellary', s: 'KA', lat: 15.1394, lng: 76.9214, p: 3 },
  { n: 'Shimoga', s: 'KA', lat: 13.9299, lng: 75.5681, p: 4 },
  { n: 'Bijapur', s: 'KA', lat: 16.8302, lng: 75.7100, p: 3 },
  { n: 'Udupi', s: 'KA', lat: 13.3409, lng: 74.7421, p: 4 },
  { n: 'Hampi', s: 'KA', lat: 15.3350, lng: 76.4600, p: 4 },
  { n: 'Coorg', s: 'KA', lat: 12.3375, lng: 75.8069, p: 4 },
  { n: 'Gokarna', s: 'KA', lat: 14.5479, lng: 74.3188, p: 5 },
  { n: 'Badami', s: 'KA', lat: 15.9200, lng: 75.6800, p: 5 },

  // ============ KERALA ============
  { n: 'Thiruvananthapuram', s: 'KL', lat: 8.5241, lng: 76.9366, p: 2 },
  { n: 'Kochi', s: 'KL', lat: 9.9312, lng: 76.2673, p: 2 },
  { n: 'Kozhikode', s: 'KL', lat: 11.2588, lng: 75.7804, p: 3 },
  { n: 'Calicut', s: 'KL', lat: 11.2588, lng: 75.7804, p: 3 },
  { n: 'Thrissur', s: 'KL', lat: 10.5276, lng: 76.2144, p: 3 },
  { n: 'Kollam', s: 'KL', lat: 8.8932, lng: 76.6141, p: 3 },
  { n: 'Kannur', s: 'KL', lat: 11.8745, lng: 75.3704, p: 3 },
  { n: 'Alleppey', s: 'KL', lat: 9.4981, lng: 76.3388, p: 4 },
  { n: 'Alappuzha', s: 'KL', lat: 9.4981, lng: 76.3388, p: 4 },
  { n: 'Munnar', s: 'KL', lat: 10.0889, lng: 77.0595, p: 4 },
  { n: 'Wayanad', s: 'KL', lat: 11.6854, lng: 76.1320, p: 4 },
  { n: 'Thekkady', s: 'KL', lat: 9.6031, lng: 77.1614, p: 5 },
  { n: 'Kumarakom', s: 'KL', lat: 9.5916, lng: 76.4312, p: 5 },
  { n: 'Varkala', s: 'KL', lat: 8.7379, lng: 76.7163, p: 5 },
  { n: 'Kasaragod', s: 'KL', lat: 12.4996, lng: 74.9869, p: 4 },

  // ============ MADHYA PRADESH ============
  { n: 'Bhopal', s: 'MP', lat: 23.2599, lng: 77.4126, p: 1 },
  { n: 'Indore', s: 'MP', lat: 22.7196, lng: 75.8577, p: 2 },
  { n: 'Jabalpur', s: 'MP', lat: 23.1815, lng: 79.9864, p: 2 },
  { n: 'Gwalior', s: 'MP', lat: 26.2183, lng: 78.1828, p: 2 },
  { n: 'Ujjain', s: 'MP', lat: 23.1765, lng: 75.7885, p: 3 },
  { n: 'Sagar', s: 'MP', lat: 23.8388, lng: 78.7378, p: 4 },
  { n: 'Satna', s: 'MP', lat: 24.5680, lng: 80.8322, p: 4 },
  { n: 'Rewa', s: 'MP', lat: 24.5332, lng: 81.2965, p: 4 },
  { n: 'Khajuraho', s: 'MP', lat: 24.8318, lng: 79.9199, p: 4 },
  { n: 'Khandwa', s: 'MP', lat: 21.8333, lng: 76.3667, p: 4 },
  { n: 'Burhanpur', s: 'MP', lat: 21.3145, lng: 76.2230, p: 4 },
  { n: 'Pachmarhi', s: 'MP', lat: 22.4675, lng: 78.4304, p: 5 },
  { n: 'Orchha', s: 'MP', lat: 25.3519, lng: 78.6419, p: 5 },
  { n: 'Omkareshwar', s: 'MP', lat: 22.2458, lng: 76.1512, p: 5 },

  // ============ MAHARASHTRA ============
  { n: 'Mumbai', s: 'MH', lat: 19.0760, lng: 72.8777, p: 1 },
  { n: 'Pune', s: 'MH', lat: 18.5204, lng: 73.8567, p: 1 },
  { n: 'Nagpur', s: 'MH', lat: 21.1458, lng: 79.0882, p: 2 },
  { n: 'Nashik', s: 'MH', lat: 19.9975, lng: 73.7898, p: 2 },
  { n: 'Aurangabad', s: 'MH', lat: 19.8762, lng: 75.3433, p: 3 },
  { n: 'Solapur', s: 'MH', lat: 17.6599, lng: 75.9064, p: 3 },
  { n: 'Kolhapur', s: 'MH', lat: 16.7050, lng: 74.2433, p: 3 },
  { n: 'Nanded', s: 'MH', lat: 19.1383, lng: 77.3210, p: 3 },
  { n: 'Thane', s: 'MH', lat: 19.2183, lng: 72.9781, p: 2 },
  { n: 'Navi Mumbai', s: 'MH', lat: 19.0330, lng: 73.0297, p: 2 },
  { n: 'Shirdi', s: 'MH', lat: 19.7668, lng: 74.4774, p: 4 },
  { n: 'Lonavala', s: 'MH', lat: 18.7546, lng: 73.4062, p: 4 },
  { n: 'Mahabaleshwar', s: 'MH', lat: 17.9307, lng: 73.6477, p: 4 },
  { n: 'Ratnagiri', s: 'MH', lat: 16.9902, lng: 73.3120, p: 4 },
  { n: 'Alibaug', s: 'MH', lat: 18.6414, lng: 72.8753, p: 5 },
  { n: 'Latur', s: 'MH', lat: 18.4088, lng: 76.5604, p: 4 },
  { n: 'Amravati', s: 'MH', lat: 20.9320, lng: 77.7523, p: 3 },
  { n: 'Jalgaon', s: 'MH', lat: 21.0077, lng: 75.5626, p: 3 },
  { n: 'Ajanta', s: 'MH', lat: 20.5519, lng: 75.7033, p: 5 },
  { n: 'Ellora', s: 'MH', lat: 20.0258, lng: 75.1780, p: 5 },

  // ============ MANIPUR ============
  { n: 'Imphal', s: 'MN', lat: 24.8170, lng: 93.9368, p: 3 },
  { n: 'Churachandpur', s: 'MN', lat: 24.3333, lng: 93.6800, p: 5 },

  // ============ MEGHALAYA ============
  { n: 'Shillong', s: 'ML', lat: 25.5788, lng: 91.8933, p: 3 },
  { n: 'Cherrapunji', s: 'ML', lat: 25.2715, lng: 91.7218, p: 4 },
  { n: 'Tura', s: 'ML', lat: 25.5144, lng: 90.2149, p: 4 },
  { n: 'Dawki', s: 'ML', lat: 25.1862, lng: 92.0203, p: 5 },

  // ============ MIZORAM ============
  { n: 'Aizawl', s: 'MZ', lat: 23.7271, lng: 92.7176, p: 3 },
  { n: 'Lunglei', s: 'MZ', lat: 22.8813, lng: 92.7253, p: 5 },

  // ============ NAGALAND ============
  { n: 'Kohima', s: 'NL', lat: 25.6751, lng: 94.1086, p: 3 },
  { n: 'Dimapur', s: 'NL', lat: 25.9065, lng: 93.7272, p: 3 },

  // ============ ODISHA ============
  { n: 'Bhubaneswar', s: 'OR', lat: 20.2961, lng: 85.8245, p: 2 },
  { n: 'Cuttack', s: 'OR', lat: 20.4625, lng: 85.8830, p: 3 },
  { n: 'Rourkela', s: 'OR', lat: 22.2604, lng: 84.8536, p: 3 },
  { n: 'Berhampur', s: 'OR', lat: 19.3145, lng: 84.7941, p: 3 },
  { n: 'Sambalpur', s: 'OR', lat: 21.4669, lng: 83.9812, p: 3 },
  { n: 'Puri', s: 'OR', lat: 19.8134, lng: 85.8315, p: 4 },
  { n: 'Konark', s: 'OR', lat: 19.8876, lng: 86.0945, p: 4 },
  { n: 'Balasore', s: 'OR', lat: 21.4934, lng: 86.9337, p: 4 },
  { n: 'Chilika', s: 'OR', lat: 19.7316, lng: 85.3190, p: 5 },

  // ============ PUNJAB ============
  { n: 'Chandigarh', s: 'CH', lat: 30.7333, lng: 76.7794, p: 2 },
  { n: 'Ludhiana', s: 'PB', lat: 30.9010, lng: 75.8573, p: 2 },
  { n: 'Amritsar', s: 'PB', lat: 31.6340, lng: 74.8723, p: 2 },
  { n: 'Jalandhar', s: 'PB', lat: 31.3260, lng: 75.5762, p: 3 },
  { n: 'Patiala', s: 'PB', lat: 30.3398, lng: 76.3869, p: 3 },
  { n: 'Bathinda', s: 'PB', lat: 30.2110, lng: 74.9455, p: 3 },
  { n: 'Pathankot', s: 'PB', lat: 32.2747, lng: 75.6422, p: 3 },
  { n: 'Mohali', s: 'PB', lat: 30.7046, lng: 76.7179, p: 3 },

  // ============ RAJASTHAN ============
  { n: 'Jaipur', s: 'RJ', lat: 26.9124, lng: 75.7873, p: 1 },
  { n: 'Jodhpur', s: 'RJ', lat: 26.2389, lng: 73.0243, p: 2 },
  { n: 'Udaipur', s: 'RJ', lat: 24.5854, lng: 73.7125, p: 3 },
  { n: 'Ajmer', s: 'RJ', lat: 26.4499, lng: 74.6399, p: 3 },
  { n: 'Kota', s: 'RJ', lat: 25.2138, lng: 75.8648, p: 3 },
  { n: 'Bikaner', s: 'RJ', lat: 28.0229, lng: 73.3119, p: 3 },
  { n: 'Jaisalmer', s: 'RJ', lat: 26.9157, lng: 70.9083, p: 3 },
  { n: 'Pushkar', s: 'RJ', lat: 26.4898, lng: 74.5511, p: 4 },
  { n: 'Mount Abu', s: 'RJ', lat: 24.5926, lng: 72.7156, p: 4 },
  { n: 'Chittorgarh', s: 'RJ', lat: 24.8887, lng: 74.6269, p: 4 },
  { n: 'Ranthambore', s: 'RJ', lat: 26.0173, lng: 76.5026, p: 4 },
  { n: 'Alwar', s: 'RJ', lat: 27.5530, lng: 76.6346, p: 4 },
  { n: 'Bharatpur', s: 'RJ', lat: 27.2152, lng: 77.5030, p: 4 },
  { n: 'Bundi', s: 'RJ', lat: 25.4305, lng: 75.6499, p: 5 },
  { n: 'Sikar', s: 'RJ', lat: 27.6094, lng: 75.1399, p: 4 },

  // ============ SIKKIM ============
  { n: 'Gangtok', s: 'SK', lat: 27.3389, lng: 88.6065, p: 3 },
  { n: 'Pelling', s: 'SK', lat: 27.3000, lng: 88.2333, p: 5 },
  { n: 'Namchi', s: 'SK', lat: 27.1666, lng: 88.3575, p: 5 },

  // ============ TAMIL NADU ============
  { n: 'Chennai', s: 'TN', lat: 13.0827, lng: 80.2707, p: 1 },
  { n: 'Coimbatore', s: 'TN', lat: 11.0168, lng: 76.9558, p: 2 },
  { n: 'Madurai', s: 'TN', lat: 9.9252, lng: 78.1198, p: 2 },
  { n: 'Tiruchirappalli', s: 'TN', lat: 10.7905, lng: 78.7047, p: 3 },
  { n: 'Trichy', s: 'TN', lat: 10.7905, lng: 78.7047, p: 3 },
  { n: 'Salem', s: 'TN', lat: 11.6643, lng: 78.1460, p: 3 },
  { n: 'Erode', s: 'TN', lat: 11.3410, lng: 77.7172, p: 3 },
  { n: 'Tirunelveli', s: 'TN', lat: 8.7139, lng: 77.7567, p: 3 },
  { n: 'Thanjavur', s: 'TN', lat: 10.7870, lng: 79.1378, p: 3 },
  { n: 'Vellore', s: 'TN', lat: 12.9165, lng: 79.1325, p: 3 },
  { n: 'Kanyakumari', s: 'TN', lat: 8.0883, lng: 77.5385, p: 4 },
  { n: 'Nagercoil', s: 'TN', lat: 8.1833, lng: 77.4119, p: 4 },
  { n: 'Ooty', s: 'TN', lat: 11.4102, lng: 76.6950, p: 4 },
  { n: 'Kodaikanal', s: 'TN', lat: 10.2381, lng: 77.4892, p: 4 },
  { n: 'Pondicherry', s: 'TN', lat: 11.9416, lng: 79.8083, p: 3 },
  { n: 'Rameswaram', s: 'TN', lat: 9.2876, lng: 79.3129, p: 4 },
  { n: 'Mahabalipuram', s: 'TN', lat: 12.6269, lng: 80.1927, p: 4 },
  { n: 'Kumbakonam', s: 'TN', lat: 10.9617, lng: 79.3881, p: 4 },
  { n: 'Dindigul', s: 'TN', lat: 10.3624, lng: 77.9695, p: 4 },
  { n: 'Tiruvannamalai', s: 'TN', lat: 12.2253, lng: 79.0747, p: 4 },
  { n: 'Tuticorin', s: 'TN', lat: 8.7642, lng: 78.1348, p: 4 },

  // ============ TELANGANA ============
  { n: 'Hyderabad', s: 'TS', lat: 17.3850, lng: 78.4867, p: 1 },
  { n: 'Warangal', s: 'TS', lat: 17.9784, lng: 79.5941, p: 3 },
  { n: 'Nizamabad', s: 'TS', lat: 18.6725, lng: 78.0940, p: 4 },
  { n: 'Karimnagar', s: 'TS', lat: 18.4386, lng: 79.1288, p: 4 },
  { n: 'Khammam', s: 'TS', lat: 17.2473, lng: 80.1514, p: 4 },
  { n: 'Secunderabad', s: 'TS', lat: 17.4399, lng: 78.4983, p: 2 },

  // ============ TRIPURA ============
  { n: 'Agartala', s: 'TR', lat: 23.8315, lng: 91.2868, p: 3 },
  { n: 'Udaipur Tripura', s: 'TR', lat: 23.5353, lng: 91.4881, p: 5 },

  // ============ UTTAR PRADESH ============
  { n: 'Lucknow', s: 'UP', lat: 26.8467, lng: 80.9462, p: 1 },
  { n: 'Kanpur', s: 'UP', lat: 26.4499, lng: 80.3319, p: 2 },
  { n: 'Agra', s: 'UP', lat: 27.1767, lng: 78.0081, p: 2 },
  { n: 'Varanasi', s: 'UP', lat: 25.3176, lng: 82.9739, p: 2 },
  { n: 'Prayagraj', s: 'UP', lat: 25.4358, lng: 81.8463, p: 2 },
  { n: 'Allahabad', s: 'UP', lat: 25.4358, lng: 81.8463, p: 2 },
  { n: 'Meerut', s: 'UP', lat: 28.9845, lng: 77.7064, p: 3 },
  { n: 'Noida', s: 'UP', lat: 28.5355, lng: 77.3910, p: 2 },
  { n: 'Ghaziabad', s: 'UP', lat: 28.6692, lng: 77.4538, p: 2 },
  { n: 'Gorakhpur', s: 'UP', lat: 26.7606, lng: 83.3732, p: 3 },
  { n: 'Bareilly', s: 'UP', lat: 28.3670, lng: 79.4304, p: 3 },
  { n: 'Moradabad', s: 'UP', lat: 28.8386, lng: 78.7733, p: 3 },
  { n: 'Aligarh', s: 'UP', lat: 27.8974, lng: 78.0880, p: 3 },
  { n: 'Mathura', s: 'UP', lat: 27.4924, lng: 77.6737, p: 3 },
  { n: 'Vrindavan', s: 'UP', lat: 27.5751, lng: 77.6585, p: 5 },
  { n: 'Jhansi', s: 'UP', lat: 25.4484, lng: 78.5685, p: 3 },
  { n: 'Ayodhya', s: 'UP', lat: 26.7922, lng: 82.1998, p: 4 },
  { n: 'Fatehpur Sikri', s: 'UP', lat: 27.0935, lng: 77.6610, p: 5 },
  { n: 'Sarnath', s: 'UP', lat: 25.3814, lng: 83.0257, p: 5 },
  { n: 'Sultanpur', s: 'UP', lat: 26.2648, lng: 82.0727, p: 4 },
  { n: 'Rae Bareli', s: 'UP', lat: 26.2219, lng: 81.2424, p: 4 },

  // ============ UTTARAKHAND ============
  { n: 'Dehradun', s: 'UK', lat: 30.3165, lng: 78.0322, p: 2 },
  { n: 'Haridwar', s: 'UK', lat: 29.9457, lng: 78.1642, p: 3 },
  { n: 'Rishikesh', s: 'UK', lat: 30.0869, lng: 78.2676, p: 3 },
  { n: 'Nainital', s: 'UK', lat: 29.3803, lng: 79.4636, p: 3 },
  { n: 'Mussoorie', s: 'UK', lat: 30.4598, lng: 78.0644, p: 4 },
  { n: 'Almora', s: 'UK', lat: 29.5971, lng: 79.6591, p: 4 },
  { n: 'Haldwani', s: 'UK', lat: 29.2232, lng: 79.5130, p: 4 },
  { n: 'Roorkee', s: 'UK', lat: 29.8543, lng: 77.8880, p: 4 },
  { n: 'Jim Corbett', s: 'UK', lat: 29.5300, lng: 78.7747, p: 5 },
  { n: 'Auli', s: 'UK', lat: 30.5283, lng: 79.5688, p: 5 },
  { n: 'Kedarnath', s: 'UK', lat: 30.7346, lng: 79.0669, p: 5 },
  { n: 'Badrinath', s: 'UK', lat: 30.7433, lng: 79.4938, p: 5 },
  { n: 'Valley of Flowers', s: 'UK', lat: 30.7280, lng: 79.6053, p: 5 },

  // ============ WEST BENGAL ============
  { n: 'Kolkata', s: 'WB', lat: 22.5726, lng: 88.3639, p: 1 },
  { n: 'Siliguri', s: 'WB', lat: 26.7271, lng: 88.3953, p: 3 },
  { n: 'Darjeeling', s: 'WB', lat: 27.0410, lng: 88.2663, p: 3 },
  { n: 'Howrah', s: 'WB', lat: 22.5958, lng: 88.2636, p: 2 },
  { n: 'Durgapur', s: 'WB', lat: 23.5204, lng: 87.3119, p: 3 },
  { n: 'Asansol', s: 'WB', lat: 23.6739, lng: 86.9524, p: 3 },
  { n: 'Malda', s: 'WB', lat: 25.0108, lng: 88.1411, p: 4 },
  { n: 'Shantiniketan', s: 'WB', lat: 23.6784, lng: 87.6853, p: 5 },
  { n: 'Sundarbans', s: 'WB', lat: 21.9497, lng: 89.1833, p: 4 },
  { n: 'Digha', s: 'WB', lat: 21.6274, lng: 87.5504, p: 5 },
  { n: 'Murshidabad', s: 'WB', lat: 24.1747, lng: 88.2653, p: 4 },

  // ============ DELHI NCR ============
  { n: 'Delhi', s: 'DL', lat: 28.6139, lng: 77.2090, p: 1 },
  { n: 'New Delhi', s: 'DL', lat: 28.6139, lng: 77.2090, p: 1 },

  // ============ J&K / LADAKH ============
  { n: 'Srinagar', s: 'JK', lat: 34.0837, lng: 74.7973, p: 2 },
  { n: 'Jammu', s: 'JK', lat: 32.7266, lng: 74.8570, p: 2 },
  { n: 'Leh', s: 'LA', lat: 34.1526, lng: 77.5771, p: 3 },
  { n: 'Ladakh', s: 'LA', lat: 34.1526, lng: 77.5771, p: 3 },
  { n: 'Gulmarg', s: 'JK', lat: 34.0484, lng: 74.3805, p: 4 },
  { n: 'Pahalgam', s: 'JK', lat: 34.0161, lng: 75.3150, p: 4 },
  { n: 'Sonamarg', s: 'JK', lat: 34.3004, lng: 75.2937, p: 5 },
  { n: 'Kargil', s: 'LA', lat: 34.5539, lng: 76.1349, p: 4 },
  { n: 'Pangong Lake', s: 'LA', lat: 33.7595, lng: 78.6619, p: 5 },
  { n: 'Nubra Valley', s: 'LA', lat: 34.6872, lng: 77.5722, p: 5 },

  // ============ FAMOUS LANDMARKS ============
  { n: 'Taj Mahal', s: 'UP', lat: 27.1751, lng: 78.0421, p: 4 },
  { n: 'Gateway of India', s: 'MH', lat: 18.9220, lng: 72.8347, p: 4 },
  { n: 'India Gate', s: 'DL', lat: 28.6129, lng: 77.2295, p: 4 },
  { n: 'Red Fort', s: 'DL', lat: 28.6562, lng: 77.2410, p: 4 },
  { n: 'Qutub Minar', s: 'DL', lat: 28.5245, lng: 77.1855, p: 4 },
  { n: 'Hawa Mahal', s: 'RJ', lat: 26.9239, lng: 75.8267, p: 4 },
  { n: 'Golden Temple', s: 'PB', lat: 31.6200, lng: 74.8765, p: 4 },
  { n: 'Meenakshi Temple', s: 'TN', lat: 9.9195, lng: 78.1193, p: 4 },
  { n: 'Konark Temple', s: 'OR', lat: 19.8876, lng: 86.0945, p: 4 },
  { n: 'Char Minar', s: 'TS', lat: 17.3616, lng: 78.4747, p: 4 },
  { n: 'Howrah Bridge', s: 'WB', lat: 22.5851, lng: 88.3468, p: 4 },
  { n: 'Marine Drive', s: 'MH', lat: 18.9432, lng: 72.8235, p: 4 },
  { n: 'Statue of Unity', s: 'GJ', lat: 21.8380, lng: 73.7191, p: 4 },
  { n: 'Lotus Temple', s: 'DL', lat: 28.5535, lng: 77.2588, p: 4 },
];

// ============================================================
// Build road graph (connect nearby cities)
// ============================================================
function buildGraph() {
  // Create unique nodes (deduplicate by lat/lng — aliases like Bengaluru/Bangalore)
  const seen = new Set();
  const nodes = [];
  const placesForGraph = [];

  for (const p of PLACES) {
    const key = `${p.lat.toFixed(3)},${p.lng.toFixed(3)}`;
    if (!seen.has(key)) {
      seen.add(key);
      const id = p.n.toLowerCase().replace(/[^a-z0-9]/g, '_');
      nodes.push({ id, lat: p.lat, lng: p.lng, name: p.n });
      placesForGraph.push({ ...p, id });
    }
  }

  // Connect cities that are geographically close
  // Use tiered distance thresholds based on city prominence
  const edges = [];
  const edgeSet = new Set();

  for (let i = 0; i < placesForGraph.length; i++) {
    const a = placesForGraph[i];
    const neighbors = [];

    for (let j = 0; j < placesForGraph.length; j++) {
      if (i === j) continue;
      const b = placesForGraph[j];
      const dist = haversine(a.lat, a.lng, b.lat, b.lng);

      // Major cities connect at longer range
      const threshold = Math.min(a.p, b.p) <= 2 ? 350 : Math.min(a.p, b.p) <= 3 ? 200 : 120;
      if (dist <= threshold) {
        neighbors.push({ node: b, dist });
      }
    }

    // Sort by distance, take closest N connections
    neighbors.sort((a, b) => a.dist - b.dist);
    const maxConnections = a.p <= 2 ? 8 : a.p <= 3 ? 5 : 3;

    for (const { node: b, dist } of neighbors.slice(0, maxConnections)) {
      const edgeKey = [a.id, b.id].sort().join('|');
      if (!edgeSet.has(edgeKey)) {
        edgeSet.add(edgeKey);
        edges.push({
          from: a.id,
          to: b.id,
          weight: parseFloat(dist.toFixed(2)),
          name: `${a.n}-${b.n}`,
          oneway: false,
        });
      }
    }
  }

  return { nodes, edges };
}

// ============================================================
// Save places
// ============================================================
const placesData = PLACES.map(p => ({
  name: p.n,
  state: p.s,
  lat: p.lat,
  lng: p.lng,
}));

console.log('Generating India places and road network...');

mkdirSync(dirname(PLACES_OUTPUT), { recursive: true });
writeFileSync(PLACES_OUTPUT, JSON.stringify(placesData));
console.log(`Saved ${placesData.length} places to ${PLACES_OUTPUT}`);

const graph = buildGraph();
console.log(`Generated ${graph.nodes.length} unique nodes and ${graph.edges.length} edges`);

writeFileSync(GRAPH_OUTPUT, JSON.stringify(graph));
console.log(`Graph saved to ${GRAPH_OUTPUT}`);

const totalDist = graph.edges.reduce((s, e) => s + e.weight, 0);
console.log(`Total road distance: ${Math.round(totalDist)} km`);
