/**
 * Live GPS Tracker
 *
 * Uses navigator.geolocation.watchPosition() to continuously track
 * the user's real-time position. Feeds updates to the map renderer
 * and turn-by-turn navigation.
 */

const GPS_CACHE_KEY = 'carAssist_lastGPSPosition';

export class GPSTracker {
  constructor() {
    this.watchId = null;
    this.currentPos = null;
    this.currentSpeed = 0;     // m/s
    this.currentHeading = null; // degrees from north
    this.isTracking = false;
    this.history = [];          // Track position history for ETA
    this.source = 'none';      // 'gps' | 'cached' | 'manual' | 'none'

    // Callbacks
    this.onPositionUpdate = null;  // (pos) => {}
    this.onSpeedUpdate = null;     // (speedKmh) => {}
    this.onError = null;           // (error) => {}

    // Try to restore last known position from localStorage
    this._restoreCachedPosition();
  }

  /**
   * Start continuous GPS tracking
   */
  start() {
    if (this.isTracking) return;
    if (!navigator.geolocation) {
      console.warn('Geolocation not available');
      return;
    }

    this.isTracking = true;

    this.watchId = navigator.geolocation.watchPosition(
      (position) => this._onSuccess(position),
      (error) => this._onError(error),
      {
        enableHighAccuracy: true,
        maximumAge: 3000,      // Accept 3-second old positions
        timeout: 10000,
      }
    );

    console.log('GPS tracking started');
  }

  /**
   * Stop tracking
   */
  stop() {
    if (this.watchId !== null) {
      navigator.geolocation.clearWatch(this.watchId);
      this.watchId = null;
    }
    this.isTracking = false;
    console.log('GPS tracking stopped');
  }

  /**
   * Get current position
   */
  getPosition() {
    return this.currentPos;
  }

  /**
   * Get the source of the current position
   * @returns {'gps'|'cached'|'manual'|'none'}
   */
  getSource() {
    return this.source;
  }

  /**
   * Manually set the user's location (e.g., via voice command)
   */
  setManualPosition(lat, lng, name) {
    this.currentPos = { lat, lng, accuracy: 0, timestamp: Date.now() };
    this.source = 'manual';
    this._saveToCache(lat, lng);

    console.log(`Manual position set: ${name || ''} (${lat.toFixed(4)}, ${lng.toFixed(4)})`);

    if (this.onPositionUpdate) {
      this.onPositionUpdate(this.currentPos);
    }
  }

  /**
   * Get current speed in km/h
   */
  getSpeedKmh() {
    return this.currentSpeed * 3.6; // m/s to km/h
  }

  /**
   * Get ETA to a destination (in minutes) based on current speed
   */
  getETA(distanceKm) {
    const speedKmh = this.getSpeedKmh();
    if (speedKmh < 5) return null; // Too slow / stationary
    return Math.round((distanceKm / speedKmh) * 60);
  }

  // --- Private ---

  _onSuccess(position) {
    const { latitude, longitude, speed, heading, accuracy } = position.coords;

    this.currentPos = {
      lat: latitude,
      lng: longitude,
      accuracy: accuracy,
      timestamp: position.timestamp,
    };
    this.source = 'gps';

    this.currentSpeed = speed || 0;
    this.currentHeading = heading;

    // Persist position to localStorage for offline recovery
    this._saveToCache(latitude, longitude);

    // Keep last 100 positions for smoothing
    this.history.push({
      lat: latitude,
      lng: longitude,
      time: position.timestamp,
      speed: speed || 0,
    });
    if (this.history.length > 100) this.history.shift();

    // Calculate speed from position history if GPS speed not available
    if (!speed && this.history.length >= 2) {
      const prev = this.history[this.history.length - 2];
      const dt = (position.timestamp - prev.time) / 1000; // seconds
      if (dt > 0) {
        const dist = this._haversine(prev.lat, prev.lng, latitude, longitude) * 1000; // meters
        this.currentSpeed = dist / dt;
      }
    }

    // Notify listeners
    if (this.onPositionUpdate) {
      this.onPositionUpdate(this.currentPos);
    }

    if (this.onSpeedUpdate) {
      this.onSpeedUpdate(this.getSpeedKmh());
    }
  }

  _onError(error) {
    console.warn(`GPS error (${error.code}): ${error.message}`);

    // If GPS fails (offline), the cached position is already restored in constructor
    if (!this.currentPos) {
      console.warn('No cached position available — GPS required for initial fix');
    } else if (this.source === 'cached') {
      console.log('Using cached last-known position from localStorage');
    }

    if (this.onError) this.onError(error);
  }

  // --- Cache helpers ---

  _saveToCache(lat, lng) {
    try {
      localStorage.setItem(GPS_CACHE_KEY, JSON.stringify({
        lat, lng, savedAt: Date.now(),
      }));
    } catch (e) { /* localStorage might be full or disabled */ }
  }

  _restoreCachedPosition() {
    try {
      const raw = localStorage.getItem(GPS_CACHE_KEY);
      if (!raw) return;

      const cached = JSON.parse(raw);
      // Only use cache if it's less than 7 days old
      const ageMs = Date.now() - (cached.savedAt || 0);
      if (ageMs > 7 * 24 * 60 * 60 * 1000) {
        console.log('Cached GPS position too old, ignoring');
        return;
      }

      this.currentPos = {
        lat: cached.lat,
        lng: cached.lng,
        accuracy: -1, // indicates cached
        timestamp: cached.savedAt,
      };
      this.source = 'cached';
      console.log(`Restored cached GPS: ${cached.lat.toFixed(4)}, ${cached.lng.toFixed(4)}`);
    } catch (e) { /* corrupted cache, ignore */ }
  }

  _haversine(lat1, lng1, lat2, lng2) {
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
}
