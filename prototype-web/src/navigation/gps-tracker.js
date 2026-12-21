/**
 * Live GPS Tracker
 *
 * Uses navigator.geolocation.watchPosition() to continuously track
 * the user's real-time position. Feeds updates to the map renderer
 * and turn-by-turn navigation.
 */

export class GPSTracker {
  constructor() {
    this.watchId = null;
    this.currentPos = null;
    this.currentSpeed = 0;     // m/s
    this.currentHeading = null; // degrees from north
    this.isTracking = false;
    this.history = [];          // Track position history for ETA

    // Callbacks
    this.onPositionUpdate = null;  // (pos) => {}
    this.onSpeedUpdate = null;     // (speedKmh) => {}
    this.onError = null;           // (error) => {}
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

    this.currentSpeed = speed || 0;
    this.currentHeading = heading;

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
    if (this.onError) this.onError(error);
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
