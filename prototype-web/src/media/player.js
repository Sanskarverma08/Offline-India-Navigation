/**
 * Media Player Module
 * Local audio playback using HTML5 Audio API.
 * Manages a playlist of bundled demo tracks.
 */

// Demo track definitions (using generated tones since we need to work offline)
const DEMO_TRACKS = [
  { id: 1, title: 'Midnight Drive', artist: 'Synthwave Collective', duration: 185 },
  { id: 2, title: 'Neon Highways', artist: 'Retro Pulse', duration: 210 },
  { id: 3, title: 'Starlight Cruise', artist: 'Dream Frequency', duration: 195 },
  { id: 4, title: 'Coastal Drift', artist: 'Ocean Waves', duration: 220 },
  { id: 5, title: 'Urban Echo', artist: 'City Lights', duration: 175 },
];

export class MediaPlayer {
  constructor() {
    this.tracks = DEMO_TRACKS;
    this.currentIndex = 0;
    this.isPlaying = false;
    this.volume = 0.7;
    this.currentTime = 0;
    this._interval = null;
    this._audioCtx = null;
    this._oscillator = null;
    this._gainNode = null;

    // Callbacks
    this.onStateChange = null;
    this.onTimeUpdate = null;
  }

  /**
   * Get the current track
   */
  getCurrentTrack() {
    return this.tracks[this.currentIndex] || null;
  }

  /**
   * Play the current track or a specific track by search query
   * @param {string} [query] - Optional search query to find a track
   */
  play(query) {
    if (query) {
      const index = this._findTrack(query);
      if (index >= 0) {
        this.currentIndex = index;
        this.currentTime = 0;
      }
    }

    this.isPlaying = true;
    this._startPlayback();
    this._notifyStateChange();
  }

  /**
   * Pause playback
   */
  pause() {
    this.isPlaying = false;
    this._stopPlayback();
    this._notifyStateChange();
  }

  /**
   * Toggle play/pause
   */
  togglePlay() {
    if (this.isPlaying) {
      this.pause();
    } else {
      this.play();
    }
  }

  /**
   * Skip to next track
   */
  next() {
    this.currentIndex = (this.currentIndex + 1) % this.tracks.length;
    this.currentTime = 0;
    if (this.isPlaying) {
      this._stopPlayback();
      this._startPlayback();
    }
    this._notifyStateChange();
  }

  /**
   * Go to previous track
   */
  previous() {
    this.currentIndex = (this.currentIndex - 1 + this.tracks.length) % this.tracks.length;
    this.currentTime = 0;
    if (this.isPlaying) {
      this._stopPlayback();
      this._startPlayback();
    }
    this._notifyStateChange();
  }

  /**
   * Set volume (0 to 1)
   */
  setVolume(vol) {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this._gainNode) {
      this._gainNode.gain.setValueAtTime(this.volume * 0.15, this._audioCtx.currentTime);
    }
    this._notifyStateChange();
  }

  /**
   * Increase volume
   */
  volumeUp() {
    this.setVolume(this.volume + 0.15);
  }

  /**
   * Decrease volume
   */
  volumeDown() {
    this.setVolume(this.volume - 0.15);
  }

  /**
   * Get current player state
   */
  getState() {
    const track = this.getCurrentTrack();
    return {
      track,
      isPlaying: this.isPlaying,
      volume: this.volume,
      currentTime: this.currentTime,
      progress: track ? this.currentTime / track.duration : 0,
    };
  }

  // --- Private methods ---

  /**
   * Start a simulated playback with a pleasant tone
   */
  _startPlayback() {
    // Create Audio Context for generating a tone
    if (!this._audioCtx) {
      this._audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }

    this._stopOscillator();

    // Create a pleasant ambient chord
    const track = this.getCurrentTrack();
    const baseFreqs = [261.63, 293.66, 329.63, 349.23, 392.00]; // C D E F G
    const freq = baseFreqs[this.currentIndex % baseFreqs.length];

    this._gainNode = this._audioCtx.createGain();
    this._gainNode.gain.setValueAtTime(this.volume * 0.15, this._audioCtx.currentTime);
    this._gainNode.connect(this._audioCtx.destination);

    this._oscillator = this._audioCtx.createOscillator();
    this._oscillator.type = 'sine';
    this._oscillator.frequency.setValueAtTime(freq, this._audioCtx.currentTime);
    this._oscillator.connect(this._gainNode);
    this._oscillator.start();

    // Time tracking
    this._interval = setInterval(() => {
      if (!this.isPlaying) return;
      this.currentTime += 1;
      if (this.currentTime >= track.duration) {
        this.next();
      }
      if (this.onTimeUpdate) {
        this.onTimeUpdate(this.getState());
      }
    }, 1000);
  }

  _stopPlayback() {
    this._stopOscillator();
    if (this._interval) {
      clearInterval(this._interval);
      this._interval = null;
    }
  }

  _stopOscillator() {
    if (this._oscillator) {
      try {
        this._oscillator.stop();
        this._oscillator.disconnect();
      } catch (e) { /* ignore */ }
      this._oscillator = null;
    }
    if (this._gainNode) {
      try { this._gainNode.disconnect(); } catch (e) { /* ignore */ }
      this._gainNode = null;
    }
  }

  /**
   * Search for a track by name or artist
   */
  _findTrack(query) {
    const q = query.toLowerCase();
    let bestIndex = -1;
    let bestScore = 0;

    for (let i = 0; i < this.tracks.length; i++) {
      const track = this.tracks[i];
      const title = track.title.toLowerCase();
      const artist = track.artist.toLowerCase();

      if (title.includes(q) || q.includes(title)) {
        return i; // Exact title match
      }
      if (artist.includes(q) || q.includes(artist)) {
        return i; // Exact artist match
      }

      // Word overlap
      const qWords = q.split(/\s+/);
      let score = 0;
      for (const word of qWords) {
        if (word.length < 3) continue;
        if (title.includes(word)) score += 2;
        if (artist.includes(word)) score += 1;
      }
      if (score > bestScore) {
        bestScore = score;
        bestIndex = i;
      }
    }

    return bestScore > 0 ? bestIndex : 0; // Default to first track
  }

  _notifyStateChange() {
    if (this.onStateChange) {
      this.onStateChange(this.getState());
    }
  }
}
