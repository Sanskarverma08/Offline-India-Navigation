/**
 * Dashboard UI Controller
 * Manages the main dashboard interface — voice commands, transcript display,
 * intent results, and connecting all UI elements.
 */

export class Dashboard {
  constructor() {
    // DOM elements
    this.clock = document.getElementById('clock');
    this.sttStatus = document.getElementById('stt-status');
    this.sttStatusText = this.sttStatus.querySelector('.status-text');

    this.micBtn = document.getElementById('mic-btn');
    this.micLabel = document.getElementById('mic-label');

    this.transcriptBox = document.getElementById('transcript-box');
    this.intentResult = document.getElementById('intent-result');
    this.intentAction = document.getElementById('intent-action-value');
    this.intentTarget = document.getElementById('intent-target-value');

    this.routeInfo = document.getElementById('route-info');
    this.routeDistance = document.getElementById('route-distance');
    this.routeTime = document.getElementById('route-time');
    this.routeVia = document.getElementById('route-via');

    this.trackTitle = document.getElementById('track-title');
    this.trackArtist = document.getElementById('track-artist');
    this.currentTimeEl = document.getElementById('current-time');
    this.totalTimeEl = document.getElementById('total-time');
    this.progressFill = document.getElementById('progress-fill');
    this.playIcon = document.getElementById('play-icon');
    this.pauseIcon = document.getElementById('pause-icon');
    this.albumArt = document.getElementById('album-art');

    this.loadingOverlay = document.getElementById('loading-overlay');
    this.loadingStatus = document.getElementById('loading-status');
    this.loaderProgressFill = document.getElementById('loader-progress-fill');

    // Speedometer
    this.speedWidget = document.getElementById('speedometer-widget');
    this.speedValue = document.getElementById('speed-value');
    this.speedRingFill = document.getElementById('speed-ring-fill');

    // Start clock
    this._updateClock();
    setInterval(() => this._updateClock(), 1000);
  }

  /**
   * Update STT model status
   */
  setSTTStatus(status, text) {
    this.sttStatus.className = `status-item ${status}`;
    this.sttStatusText.textContent = text;
  }

  /**
   * Update loading overlay
   */
  setLoadingProgress(progress, message) {
    this.loadingStatus.textContent = message;
    this.loaderProgressFill.style.width = `${progress}%`;
  }

  /**
   * Hide the loading overlay
   */
  hideLoading() {
    this.loadingOverlay.classList.add('hidden');
  }

  /**
   * Show the loading overlay
   */
  showLoading() {
    this.loadingOverlay.classList.remove('hidden');
  }

  /**
   * Set recording state on mic button
   */
  setRecording(isRecording) {
    if (isRecording) {
      this.micBtn.classList.add('recording');
      this.micLabel.textContent = 'Listening…';
    } else {
      this.micBtn.classList.remove('recording');
      this.micLabel.textContent = 'Tap to speak';
    }
  }

  /**
   * Display transcript text
   */
  setTranscript(text) {
    this.transcriptBox.innerHTML = `<span class="transcript-text">${this._escapeHtml(text)}</span>`;
  }

  /**
   * Show processing status in transcript
   */
  setTranscriptProcessing() {
    this.transcriptBox.innerHTML = `<span class="transcript-placeholder">Processing audio…</span>`;
  }

  /**
   * Reset transcript to placeholder
   */
  resetTranscript() {
    this.transcriptBox.innerHTML = `<span class="transcript-placeholder">Your voice command will appear here…</span>`;
  }

  /**
   * Display parsed intent
   */
  showIntent(action, target) {
    this.intentAction.textContent = action;
    this.intentTarget.textContent = target || '—';
    this.intentResult.classList.remove('hidden');
  }

  /**
   * Hide intent display
   */
  hideIntent() {
    this.intentResult.classList.add('hidden');
  }

  /**
   * Show route information
   */
  showRouteInfo(distance, time, via) {
    this.routeDistance.textContent = distance;
    this.routeTime.textContent = time;
    this.routeVia.textContent = via;
    this.routeInfo.classList.remove('hidden');
  }

  /**
   * Hide route information
   */
  hideRouteInfo() {
    this.routeInfo.classList.add('hidden');
  }

  /**
   * Update media player display
   */
  updateMediaState(state) {
    if (!state || !state.track) return;

    this.trackTitle.textContent = state.track.title;
    this.trackArtist.textContent = state.track.artist;
    this.totalTimeEl.textContent = this._formatTime(state.track.duration);
    this.currentTimeEl.textContent = this._formatTime(state.currentTime);
    this.progressFill.style.width = `${state.progress * 100}%`;

    if (state.isPlaying) {
      this.playIcon.classList.add('hidden');
      this.pauseIcon.classList.remove('hidden');
      this.albumArt.classList.add('playing');
    } else {
      this.playIcon.classList.remove('hidden');
      this.pauseIcon.classList.add('hidden');
      this.albumArt.classList.remove('playing');
    }
  }

  /**
   * Update the live speedometer overlay
   * @param {number} speedKmh 
   */
  updateSpeed(speedKmh) {
    if (!this.speedWidget) return;
    
    // Always show the widget once we have a GPS fix or are using navigation
    this.speedWidget.classList.remove('hidden');

    const displaySpeed = Math.round(speedKmh || 0);
    this.speedValue.textContent = displaySpeed.toString();

    // SVG Circular Progress Math
    // Radius = 45 -> Circumference = 2 * PI * 45 ≈ 283
    const circumference = 283;
    const maxSpeed = 160; // Max speed on the dial (km/h)
    
    // Calculate fill percentage (clamp to 0-1)
    const pct = Math.min(Math.max(displaySpeed / maxSpeed, 0), 1);
    
    // Calculate offset (283 when 0%, 0 when 100%)
    const offset = circumference - (pct * circumference);
    
    if (this.speedRingFill) {
      this.speedRingFill.style.strokeDasharray = circumference;
      this.speedRingFill.style.strokeDashoffset = offset;
    }
  }

  // --- Private ---

  _updateClock() {
    const now = new Date();
    const hours = now.getHours().toString().padStart(2, '0');
    const minutes = now.getMinutes().toString().padStart(2, '0');
    this.clock.textContent = `${hours}:${minutes}`;
  }

  _formatTime(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60).toString().padStart(2, '0');
    return `${mins}:${secs}`;
  }

  _escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }
}
