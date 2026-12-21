/**
 * Car Voice Assistant — Main Entry Point
 *
 * Wires together all modules:
 *   STT (Whisper) → Intent Parser → Navigation/Media → Dashboard UI
 *
 * Orchestrates the complete voice → transcript → intent → action pipeline.
 */

import { Dashboard } from './ui/dashboard.js';
import { MapRenderer } from './ui/map-renderer.js';
import { AudioVisualizer } from './ui/visualizer.js';
import { AudioRecorder } from './stt/recorder.js';
import { parseIntent } from './intent/parser.js';
import { loadGraphFromJSON } from './navigation/osm-loader.js';
import { astar } from './navigation/astar.js';
import { geocode, getAllLandmarks, loadPlaces, reverseGeocode } from './navigation/geocoder.js';
import { GPSTracker } from './navigation/gps-tracker.js';
import { TurnByTurnNav } from './navigation/turn-by-turn.js';
import { MediaPlayer } from './media/player.js';

// ============================================================
// Module Instances
// ============================================================
let dashboard;
let mapRenderer;
let visualizer;
let recorder;
let mediaPlayer;
let graph;
let whisperWorker;
let gpsTracker;
let navEngine;
let isRecording = false;
let isModelReady = false;

// User's current location — detected via GPS, cached, or manual
let currentLocation = null; // Will be set during init

// ============================================================
// Initialization
// ============================================================
async function init() {
  // Initialize UI
  dashboard = new Dashboard();
  mapRenderer = new MapRenderer(document.getElementById('map-canvas'));
  visualizer = new AudioVisualizer(document.getElementById('visualizer'));

  // Initialize media player
  mediaPlayer = new MediaPlayer();
  mediaPlayer.onStateChange = (state) => dashboard.updateMediaState(state);
  mediaPlayer.onTimeUpdate = (state) => dashboard.updateMediaState(state);

  // Initialize Nav & GPS Tracking
  navEngine = new TurnByTurnNav();
  navEngine.onInstructionChange = (instruction) => {
    mapRenderer.setNavInstruction(instruction);
  };

  gpsTracker = new GPSTracker();

  // Initialize currentLocation from GPS cache if available
  const cachedPos = gpsTracker.getPosition();
  if (cachedPos) {
    const nearest = reverseGeocode(cachedPos.lat, cachedPos.lng);
    const locName = nearest && nearest.distanceKm < 50
      ? `Last Known (${nearest.name})`
      : `Last Known (${cachedPos.lat.toFixed(2)}°, ${cachedPos.lng.toFixed(2)}°)`;
    currentLocation = { lat: cachedPos.lat, lng: cachedPos.lng, name: locName };
    console.log(`Using cached position: ${locName}`);
  } else {
    // Ultimate fallback — Delhi
    currentLocation = { lat: 28.6139, lng: 77.2090, name: 'Current Location (Delhi)' };
  }

  gpsTracker.onPositionUpdate = (pos) => {
    currentLocation = {
      lat: pos.lat,
      lng: pos.lng,
      name: currentLocation.name || 'Current Location',
    };
    mapRenderer.setGPSPosition(pos.lat, pos.lng);
    navEngine.updatePosition(pos.lat, pos.lng);
  };
  gpsTracker.onSpeedUpdate = (speed) => {
    dashboard.updateSpeed(speed);
  };
  gpsTracker.start();

  // Load places database
  dashboard.setLoadingProgress(5, 'Loading places database…');
  await loadPlaces();

  // Load graph data
  dashboard.setLoadingProgress(10, 'Loading road network…');
  try {
    graph = await loadGraphFromJSON('/map-data/city-graph.json');
    const stats = graph.getStats();
    console.log(`Graph loaded: ${stats.nodes} nodes, ${stats.edges} edges`);

    // Load India boundary GeoJSON for map rendering
    dashboard.setLoadingProgress(15, 'Loading India boundaries…');
    const boundaryResp = await fetch('/map-data/india_simplified.json');
    const indiaGeoJSON = await boundaryResp.json();
    mapRenderer.setIndiaBoundary(indiaGeoJSON);

    // Load real highway render data from OSM
    dashboard.setLoadingProgress(20, 'Loading highway network…');
    const hwResp = await fetch('/map-data/india-roads-render.json');
    const hwData = await hwResp.json();
    mapRenderer.setHighways(hwData);
    console.log(`Highways loaded: ${hwData.roads.length} segments`);

    // Load secondary/state highway render data
    dashboard.setLoadingProgress(25, 'Loading state highways…');
    try {
      const secResp = await fetch('/map-data/india-secondary.json');
      if (secResp.ok) {
        const secData = await secResp.json();
        mapRenderer.setSecondaryRoads(secData);
        console.log(`State highways loaded: ${secData.highways ? secData.highways.length : 0} segments`);
      }
    } catch (e) {
      console.log('State highways not found or failed to load:', e.message);
    }

    mapRenderer.setGraph(graph);
    mapRenderer.setLandmarks(getAllLandmarks());
    dashboard.setLoadingProgress(30, 'India map loaded');
  } catch (error) {
    console.error('Failed to load graph:', error);
    dashboard.setLoadingProgress(30, 'Map loaded (fallback)');
  }

  // Detect user's real GPS location
  dashboard.setLoadingProgress(35, 'Detecting your location…');
  await detectLocation();

  // Initialize Whisper STT Web Worker
  dashboard.setLoadingProgress(40, 'Initializing Speech-to-Text engine…');
  initWhisperWorker();

  // Set up event listeners
  setupEventListeners();

  // Initialize media display
  dashboard.updateMediaState(mediaPlayer.getState());
}

// ============================================================
// GPS Location Detection
// ============================================================
function detectLocation() {
  return new Promise((resolve) => {
    if (!navigator.geolocation) {
      console.warn('Geolocation not supported');
      if (gpsTracker.getSource() === 'cached') {
        console.log('Using cached GPS position (geolocation API unavailable)');
      } else {
        console.log('No GPS and no cache — using Delhi fallback');
      }
      resolve();
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        console.log(`GPS location detected: ${latitude.toFixed(4)}, ${longitude.toFixed(4)}`);

        // Reverse geocode to get nearest city name
        const nearest = reverseGeocode(latitude, longitude);
        let locationName;

        if (nearest && nearest.distanceKm < 50) {
          locationName = `Current Location (${nearest.name})`;
        } else if (nearest) {
          locationName = `Current Location (near ${nearest.name})`;
        } else {
          locationName = `Current Location (${latitude.toFixed(2)}°, ${longitude.toFixed(2)}°)`;
        }

        currentLocation = {
          lat: latitude,
          lng: longitude,
          name: locationName,
        };

        console.log(`Location set: ${locationName}`);
        dashboard.setLoadingProgress(38, locationName);
        resolve();
      },
      (error) => {
        if (gpsTracker.getSource() === 'cached') {
          const nearest = reverseGeocode(currentLocation.lat, currentLocation.lng);
          const cityHint = nearest ? nearest.name : 'unknown';
          console.log(`GPS offline — using cached position near ${cityHint}`);
          dashboard.setLoadingProgress(38, `📍 Last known: ${cityHint} (offline)`);
        } else {
          console.warn(`Geolocation error (${error.code}): ${error.message} — using Delhi fallback`);
          dashboard.setLoadingProgress(38, '📍 Default: Delhi (set your location)');
        }
        resolve();
      },
      {
        enableHighAccuracy: true,
        timeout: 8000,
        maximumAge: 300000, // 5 min cache
      }
    );
  });
}

// ============================================================
// Whisper STT Worker
// ============================================================
function initWhisperWorker() {
  whisperWorker = new Worker(
    new URL('./stt/whisper-worker.js', import.meta.url),
    { type: 'module' }
  );

  whisperWorker.onmessage = (event) => {
    const { type, text, message, progress } = event.data;

    switch (type) {
      case 'progress':
        dashboard.setLoadingProgress(40 + (progress || 0) * 0.5, message);
        dashboard.setSTTStatus('loading', message);
        break;

      case 'ready':
        isModelReady = true;
        dashboard.setSTTStatus('ready', 'Whisper Ready');
        dashboard.setLoadingProgress(100, 'All systems ready!');
        setTimeout(() => dashboard.hideLoading(), 600);
        break;

      case 'transcript':
        handleTranscript(text);
        break;

      case 'status':
        dashboard.setSTTStatus('loading', message);
        break;

      case 'error':
        console.error('STT Error:', message);
        dashboard.setSTTStatus('error', 'STT Error');
        dashboard.setTranscript(`❌ ${message}`);
        // Reset status after showing error so user can retry
        if (isModelReady) {
          setTimeout(() => dashboard.setSTTStatus('ready', 'Whisper Ready'), 3000);
        } else {
          dashboard.setLoadingProgress(100, `Error: ${message}`);
          setTimeout(() => dashboard.hideLoading(), 2000);
        }
        break;
    }
  };

  // Start loading the model
  whisperWorker.postMessage({ type: 'load' });
}

// ============================================================
// Event Listeners
// ============================================================
function setupEventListeners() {
  const micBtn = document.getElementById('mic-btn');
  const textInput = document.getElementById('text-command');
  const textSubmit = document.getElementById('text-submit');

  // Mic button — toggle recording
  micBtn.addEventListener('click', toggleRecording);

  // Text command input — Enter to submit
  textInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && textInput.value.trim()) {
      e.preventDefault();
      handleTextCommand(textInput.value.trim());
      textInput.value = '';
    }
  });

  // Text command submit button
  textSubmit.addEventListener('click', () => {
    if (textInput.value.trim()) {
      handleTextCommand(textInput.value.trim());
      textInput.value = '';
    }
  });

  // Keyboard shortcut: Space to toggle recording (only when not typing)
  document.addEventListener('keydown', (e) => {
    if (e.code === 'Space' && e.target === document.body) {
      e.preventDefault();
      toggleRecording();
    }
  });

  // Media controls
  document.getElementById('play-btn').addEventListener('click', () => {
    mediaPlayer.togglePlay();
  });
  document.getElementById('next-btn').addEventListener('click', () => {
    mediaPlayer.next();
  });
  document.getElementById('prev-btn').addEventListener('click', () => {
    mediaPlayer.previous();
  });
  document.getElementById('vol-btn').addEventListener('click', () => {
    mediaPlayer.volumeUp();
  });
}

/**
 * Handle a typed text command (bypasses STT)
 */
function handleTextCommand(text) {
  handleTranscript(text);
}

// ============================================================
// Recording Logic
// ============================================================
async function toggleRecording() {
  if (!isModelReady) {
    dashboard.setTranscript('⏳ Please wait for the STT model to finish loading…');
    return;
  }

  if (isRecording) {
    stopRecording();
  } else {
    await startRecording();
  }
}

async function startRecording() {
  try {
    if (!recorder) {
      recorder = new AudioRecorder();
      await recorder.init();
    }

    isRecording = true;
    dashboard.setRecording(true);
    dashboard.resetTranscript();
    dashboard.hideIntent();

    // Start audio visualization
    visualizer.start(recorder.getAnalyser());

    // Start capturing audio
    recorder.startRecording();
  } catch (error) {
    console.error('Recording error:', error);
    dashboard.setTranscript('❌ Microphone access denied. Please allow microphone access.');
    isRecording = false;
    dashboard.setRecording(false);
  }
}

function stopRecording() {
  if (!recorder) return;

  isRecording = false;
  dashboard.setRecording(false);
  visualizer.stop();

  // Get the recorded audio
  const audioData = recorder.stopRecording();

  if (audioData.length < 1600) {
    // Less than 0.1 seconds - too short
    dashboard.setTranscript('Recording too short. Please try again.');
    return;
  }

  // Send to Whisper for transcription
  dashboard.setTranscriptProcessing();
  dashboard.setSTTStatus('loading', 'Transcribing…');
  // Transfer the buffer to the worker (avoids copying large arrays)
  const audioDataCopy = new Float32Array(audioData);
  whisperWorker.postMessage(
    { type: 'transcribe', audioData: audioDataCopy },
    [audioDataCopy.buffer]
  );
}

// ============================================================
// Intent Handling Pipeline
// ============================================================
function handleTranscript(text) {
  // Reset STT status back to ready
  dashboard.setSTTStatus('ready', 'Whisper Ready');

  if (!text || text.trim().length === 0) {
    dashboard.setTranscript('No speech detected. Please try again.');
    return;
  }

  // Display transcript
  dashboard.setTranscript(`"${text}"`);

  // Parse intent
  const intent = parseIntent(text);
  console.log('Parsed intent:', intent);

  // Display intent
  dashboard.showIntent(intent.action, intent.target);

  // Execute action
  executeAction(intent);
}

function executeAction(intent) {
  switch (intent.action) {
    case 'NAVIGATE':
      handleNavigate(intent.target);
      break;
    case 'PLAY':
      handlePlay(intent.target);
      break;
    case 'PAUSE':
      mediaPlayer.pause();
      break;
    case 'SKIP':
      mediaPlayer.next();
      break;
    case 'PREVIOUS':
      mediaPlayer.previous();
      break;
    case 'VOLUME_UP':
      mediaPlayer.volumeUp();
      break;
    case 'VOLUME_DOWN':
      mediaPlayer.volumeDown();
      break;
    case 'SET_LOCATION':
      handleSetLocation(intent.target);
      break;
    case 'UNKNOWN':
      dashboard.showIntent('UNKNOWN', 'Could not understand command');
      break;
  }
}

// ============================================================
// Navigation Handler
// ============================================================
function handleNavigate(target) {
  if (!graph) {
    dashboard.showRouteInfo('—', '—', 'Map data not loaded');
    return;
  }

  // Geocode the destination
  const destination = geocode(target);

  if (!destination) {
    dashboard.showRouteInfo('—', '—', `"${target}" not found`);
    return;
  }

  // Find nearest graph nodes
  const startNode = graph.findNearestNode(currentLocation.lat, currentLocation.lng);
  const endNode = graph.findNearestNode(destination.lat, destination.lng);

  if (!startNode || !endNode) {
    dashboard.showRouteInfo('—', '—', 'Cannot find route nodes');
    return;
  }

  // Run A* pathfinding
  const result = astar(graph, startNode.id, endNode.id);

  if (!result) {
    dashboard.showRouteInfo('—', '—', 'No route found');
    return;
  }

  // Display results
  const distKm = result.distance.toFixed(1);
  const distMi = (result.distance * 0.621371).toFixed(1);

  // Estimate time: ~60 km/h average highway speed
  const timeMinutes = Math.round((result.distance / 60) * 60);
  const timeStr = timeMinutes < 60
    ? `${timeMinutes} min`
    : `${Math.floor(timeMinutes / 60)}h ${timeMinutes % 60}m`;

  const viaStr = result.streetNames.length > 0
    ? result.streetNames.slice(0, 3).join(' → ')
    : 'Direct';

  dashboard.showRouteInfo(`${distKm} km (${distMi} mi)`, timeStr, viaStr);

  // Display route on map
  mapRenderer.showRoute(result.path, currentLocation.name, destination.name);
  mapRenderer.startAnimation();

  // Generate turns and start voice navigation
  const routeNodes = result.path.map(id => graph.getNode(id));
  navEngine.generateInstructions(routeNodes, currentLocation.name, destination.name);
  navEngine.speakCurrent();

  console.log(`Route: ${distKm} km, ${result.path.length} waypoints, ${result.steps} A* iterations`);
}

// ============================================================
// Set Location Handler  (for offline manual positioning)
// ============================================================
function handleSetLocation(target) {
  if (!target) {
    dashboard.showRouteInfo('—', '—', 'Please specify a city name');
    return;
  }

  const place = geocode(target);
  if (!place) {
    dashboard.showRouteInfo('—', '—', `"${target}" not found`);
    return;
  }

  // Update GPS tracker with manual position
  gpsTracker.setManualPosition(place.lat, place.lng, place.name);

  currentLocation = {
    lat: place.lat,
    lng: place.lng,
    name: `📍 ${place.name} (manual)`,
  };

  // Move the map dot and re-center
  mapRenderer.setGPSPosition(place.lat, place.lng);

  dashboard.showRouteInfo('Location set', place.state || '', place.name);
  console.log(`Manual location set to: ${place.name} (${place.lat}, ${place.lng})`);

  // Announce via TTS
  if (window.speechSynthesis) {
    const msg = new SpeechSynthesisUtterance(`Location set to ${place.name}`);
    msg.rate = 1.1;
    window.speechSynthesis.speak(msg);
  }
}

// ============================================================
// Media Handler
// ============================================================
function handlePlay(target) {
  mediaPlayer.play(target || '');
}

// ============================================================
// Start the application
// ============================================================
init().catch((error) => {
  console.error('Initialization failed:', error);
});
