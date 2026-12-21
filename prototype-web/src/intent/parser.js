/**
 * Intent Parser Module
 * Regex-based NLP to extract Action and Target from messy voice transcripts.
 *
 * Supported intents:
 *   NAVIGATE  — "navigate to X", "take me to X", "go to X", "directions to X"
 *   PLAY      — "play X", "play song by X"
 *   PAUSE     — "pause", "stop music"
 *   SKIP      — "next song", "skip"
 *   PREVIOUS  — "previous song", "go back"
 *   VOLUME_UP — "volume up", "louder"
 *   VOLUME_DOWN — "volume down", "quieter"
 */

// Filler words to strip before parsing
const FILLER_WORDS = [
  'uh', 'um', 'uhh', 'umm', 'ah', 'ahh', 'er', 'hmm',
  'like', 'actually', 'basically', 'literally', 'just',
  'kind of', 'sort of', 'you know', 'i mean',
  'please', 'can you', 'could you', 'would you',
  'hey', 'okay', 'ok', 'so', 'well', 'right',
];

// Intent definitions: ordered by priority (first match wins)
const INTENT_PATTERNS = [
  // Navigation
  {
    action: 'NAVIGATE',
    patterns: [
      /(?:navigate|drive|go|head|take\s+me|get\s+me|directions?)\s+(?:to|towards?|for)\s+(.+)/i,
      /(?:how\s+(?:do\s+i|to)\s+get\s+to)\s+(.+)/i,
      /(?:route|find)\s+(?:to|for)\s+(.+)/i,
      /(?:take\s+me)\s+(.+)/i,
    ],
  },
  // Play media
  {
    action: 'PLAY',
    patterns: [
      /play\s+(?:(?:the\s+)?song\s+)?(?:by\s+)?(.+)/i,
      /(?:put\s+on|start\s+playing|listen\s+to)\s+(.+)/i,
      /play\s+(.*)/i,
    ],
  },
  // Pause / Stop
  {
    action: 'PAUSE',
    patterns: [
      /(?:pause|stop)\s*(?:the\s+)?(?:music|song|track|playback|playing|audio)?/i,
    ],
  },
  // Skip / Next
  {
    action: 'SKIP',
    patterns: [
      /(?:skip|next)\s*(?:this\s+)?(?:song|track|one)?/i,
    ],
  },
  // Previous
  {
    action: 'PREVIOUS',
    patterns: [
      /(?:previous|prev|last|go\s+back)\s*(?:song|track|one)?/i,
    ],
  },
  // Volume Up
  {
    action: 'VOLUME_UP',
    patterns: [
      /(?:turn\s+(?:the\s+)?(?:volume\s+)?up|volume\s+up|louder|increase\s+volume|crank\s+it\s+up)/i,
    ],
  },
  // Volume Down
  {
    action: 'VOLUME_DOWN',
    patterns: [
      /(?:turn\s+(?:the\s+)?(?:volume\s+)?down|volume\s+down|quieter|softer|decrease\s+volume|lower\s+(?:the\s+)?volume)/i,
    ],
  },
  // Set Location (for offline manual positioning)
  {
    action: 'SET_LOCATION',
    patterns: [
      /(?:set|change|update)\s+(?:my\s+)?(?:location|position|start)\s+(?:to|as|at|in)\s+(.+)/i,
      /(?:i\s+am|i'm|we\s+are|we're)\s+(?:in|at|near|around)\s+(.+)/i,
      /(?:my\s+location\s+is|currently\s+(?:in|at))\s+(.+)/i,
      /(?:start\s+from|starting\s+from|depart\s+from)\s+(.+)/i,
    ],
  },
];

/**
 * Clean up the raw transcript by removing filler words and normalizing whitespace
 * @param {string} text - Raw transcript
 * @returns {string} Cleaned text
 */
function cleanTranscript(text) {
  let cleaned = text.toLowerCase().trim();

  // Remove punctuation except apostrophes in contractions
  cleaned = cleaned.replace(/[^\w\s']/g, ' ');

  // Remove filler words (as whole words)
  for (const filler of FILLER_WORDS) {
    const fillerRegex = new RegExp(`\\b${filler}\\b`, 'gi');
    cleaned = cleaned.replace(fillerRegex, ' ');
  }

  // Normalize whitespace
  cleaned = cleaned.replace(/\s+/g, ' ').trim();

  return cleaned;
}

/**
 * Capitalize the first letter of each word
 * @param {string} text
 * @returns {string}
 */
function titleCase(text) {
  return text
    .split(' ')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

/**
 * Parse a voice transcript into an intent object
 * @param {string} rawText - The raw transcript from STT
 * @returns {{ action: string, target: string, confidence: number, raw: string, cleaned: string }}
 */
export function parseIntent(rawText) {
  if (!rawText || typeof rawText !== 'string' || rawText.trim().length === 0) {
    return {
      action: 'UNKNOWN',
      target: '',
      confidence: 0,
      raw: rawText || '',
      cleaned: '',
    };
  }

  const cleaned = cleanTranscript(rawText);

  for (const intent of INTENT_PATTERNS) {
    for (const pattern of intent.patterns) {
      const match = cleaned.match(pattern);
      if (match) {
        // Extract target from capture group, if any
        let target = (match[1] || '').trim();

        // Further clean the target
        target = target
          .replace(/\b(the|a|an|some|that|this)\b/gi, '')
          .replace(/\s+/g, ' ')
          .trim();

        // Capitalize target nicely
        if (target) {
          target = titleCase(target);
        }

        // Calculate confidence based on match quality
        const confidence = calculateConfidence(cleaned, match[0], intent.action);

        return {
          action: intent.action,
          target,
          confidence,
          raw: rawText,
          cleaned,
        };
      }
    }
  }

  // No intent matched
  return {
    action: 'UNKNOWN',
    target: '',
    confidence: 0,
    raw: rawText,
    cleaned,
  };
}

/**
 * Calculate confidence score for a match
 * @param {string} cleaned - Cleaned input text
 * @param {string} matchStr - The matched portion of the text
 * @param {string} action - The matched action
 * @returns {number} Confidence from 0 to 1
 */
function calculateConfidence(cleaned, matchStr, action) {
  // Base confidence for having a match
  let confidence = 0.6;

  // Boost if the match covers most of the input
  const coverage = matchStr.length / cleaned.length;
  confidence += coverage * 0.3;

  // Boost for exact action keywords
  const strongKeywords = {
    NAVIGATE: ['navigate', 'directions', 'route'],
    PLAY: ['play', 'listen'],
    PAUSE: ['pause', 'stop'],
    SKIP: ['skip', 'next'],
    PREVIOUS: ['previous', 'prev'],
    VOLUME_UP: ['volume up', 'louder'],
    VOLUME_DOWN: ['volume down', 'quieter'],
    SET_LOCATION: ['set location', 'i am in', 'start from', 'my location'],
  };

  const keywords = strongKeywords[action] || [];
  if (keywords.some((kw) => cleaned.includes(kw))) {
    confidence += 0.1;
  }

  return Math.min(confidence, 1.0);
}
