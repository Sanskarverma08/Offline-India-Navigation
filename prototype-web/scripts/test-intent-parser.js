/**
 * Intent Parser Test Suite
 * Tests the regex-based intent parser with various command patterns.
 *
 * Usage: node scripts/test-intent-parser.js
 */

import { parseIntent } from '../src/intent/parser.js';

const GREEN = '\x1b[32m';
const RED = '\x1b[31m';
const YELLOW = '\x1b[33m';
const CYAN = '\x1b[36m';
const RESET = '\x1b[0m';
const BOLD = '\x1b[1m';

const TEST_CASES = [
  // === NAVIGATION ===
  {
    input: 'navigate to Central Park',
    expectedAction: 'NAVIGATE',
    expectedTarget: 'Central Park',
  },
  {
    input: 'take me to Times Square',
    expectedAction: 'NAVIGATE',
    expectedTarget: 'Times Square',
  },
  {
    input: 'uh go to the Empire State Building please',
    expectedAction: 'NAVIGATE',
    expectedTarget: 'Empire State Building',
  },
  {
    input: 'directions to Wall Street',
    expectedAction: 'NAVIGATE',
    expectedTarget: 'Wall Street',
  },
  {
    input: 'how do I get to Brooklyn Bridge',
    expectedAction: 'NAVIGATE',
    expectedTarget: 'Brooklyn Bridge',
  },
  {
    input: 'um like drive to Grand Central',
    expectedAction: 'NAVIGATE',
    expectedTarget: 'Grand Central',
  },
  {
    input: 'head towards Battery Park',
    expectedAction: 'NAVIGATE',
    expectedTarget: 'Battery Park',
  },

  // === PLAY MEDIA ===
  {
    input: 'play Midnight Drive',
    expectedAction: 'PLAY',
    expectedTarget: 'Midnight Drive',
  },
  {
    input: 'uh play that song by the beatles',
    expectedAction: 'PLAY',
    expectedTarget: 'Beatles',
  },
  {
    input: 'play some music',
    expectedAction: 'PLAY',
    expectedTarget: 'Music',
  },
  {
    input: 'put on Neon Highways',
    expectedAction: 'PLAY',
    expectedTarget: 'Neon Highways',
  },
  {
    input: 'listen to jazz',
    expectedAction: 'PLAY',
    expectedTarget: 'Jazz',
  },

  // === PAUSE ===
  {
    input: 'pause',
    expectedAction: 'PAUSE',
    expectedTarget: '',
  },
  {
    input: 'stop the music',
    expectedAction: 'PAUSE',
    expectedTarget: '',
  },

  // === SKIP ===
  {
    input: 'next song',
    expectedAction: 'SKIP',
    expectedTarget: '',
  },
  {
    input: 'skip this track',
    expectedAction: 'SKIP',
    expectedTarget: '',
  },

  // === PREVIOUS ===
  {
    input: 'previous song',
    expectedAction: 'PREVIOUS',
    expectedTarget: '',
  },
  {
    input: 'go back',
    expectedAction: 'PREVIOUS',
    expectedTarget: '',
  },

  // === VOLUME ===
  {
    input: 'turn the volume up',
    expectedAction: 'VOLUME_UP',
    expectedTarget: '',
  },
  {
    input: 'louder',
    expectedAction: 'VOLUME_UP',
    expectedTarget: '',
  },
  {
    input: 'volume down',
    expectedAction: 'VOLUME_DOWN',
    expectedTarget: '',
  },
  {
    input: 'quieter please',
    expectedAction: 'VOLUME_DOWN',
    expectedTarget: '',
  },

  // === EDGE CASES ===
  {
    input: '',
    expectedAction: 'UNKNOWN',
    expectedTarget: '',
  },
  {
    input: 'asdfghjkl',
    expectedAction: 'UNKNOWN',
    expectedTarget: '',
  },
  {
    input: 'what time is it',
    expectedAction: 'UNKNOWN',
    expectedTarget: '',
  },
];

// Run tests
console.log(`\n${BOLD}${CYAN}╔═══════════════════════════════════════╗${RESET}`);
console.log(`${BOLD}${CYAN}║   Intent Parser Test Suite            ║${RESET}`);
console.log(`${BOLD}${CYAN}╚═══════════════════════════════════════╝${RESET}\n`);

let passed = 0;
let failed = 0;

for (const tc of TEST_CASES) {
  const result = parseIntent(tc.input);
  const actionMatch = result.action === tc.expectedAction;

  // Target matching is flexible — check if contains expected words
  const targetMatch =
    tc.expectedTarget === '' ||
    result.target.toLowerCase().includes(tc.expectedTarget.toLowerCase()) ||
    tc.expectedTarget.toLowerCase().includes(result.target.toLowerCase());

  const ok = actionMatch && targetMatch;

  if (ok) {
    passed++;
    console.log(`${GREEN}  ✓ PASS${RESET}  "${tc.input}"`);
    console.log(`          → ACTION: ${result.action}, TARGET: "${result.target}" (conf: ${result.confidence.toFixed(2)})`);
  } else {
    failed++;
    console.log(`${RED}  ✗ FAIL${RESET}  "${tc.input}"`);
    console.log(`          Expected: ACTION: ${tc.expectedAction}, TARGET: "${tc.expectedTarget}"`);
    console.log(`          Got:      ACTION: ${result.action}, TARGET: "${result.target}"`);
  }
}

console.log(`\n${BOLD}─────────────────────────────────────────${RESET}`);
console.log(`  ${GREEN}${passed} passed${RESET}  ${failed > 0 ? RED : ''}${failed} failed${RESET}  (${TEST_CASES.length} total)`);
console.log(`${BOLD}─────────────────────────────────────────${RESET}\n`);

process.exit(failed > 0 ? 1 : 0);
