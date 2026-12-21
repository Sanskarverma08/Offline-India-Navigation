<p align="center">
  <img src="https://img.shields.io/badge/Status-Active-brightgreen?style=for-the-badge" alt="Status" />
  <img src="https://img.shields.io/badge/License-MIT-blue?style=for-the-badge" alt="License" />
  <img src="https://img.shields.io/badge/Platform-Web%20(Offline)-orange?style=for-the-badge" alt="Platform" />
  <img src="https://img.shields.io/badge/Node.js-18+-339933?style=for-the-badge&logo=node.js&logoColor=white" alt="Node.js" />
</p>

<h1 align="center">🚗 AURA DRIVE — Offline India Navigation</h1>
<h3 align="center">A fully offline-first voice assistant for in-car navigation and media control, purpose-built for India's road network.</h3>

<p align="center">
  <em>Voice-controlled • A* Pathfinding • Whisper STT • Turn-by-Turn Navigation • Zero Internet Required</em>
</p>

---

## 📋 Table of Contents

- [Overview](#-overview)
- [Key Features](#-key-features)
- [Tech Stack](#-tech-stack)
- [System Architecture](#-system-architecture)
- [Project Structure](#-project-structure)
- [Getting Started](#-getting-started)
- [Voice Commands](#-voice-commands)
- [How It Works](#-how-it-works)
  - [Speech-to-Text Pipeline](#1-speech-to-text-pipeline)
  - [Intent Parsing (NLP)](#2-intent-parsing-nlp)
  - [Navigation Engine](#3-navigation-engine)
  - [GPS & Location Tracking](#4-gps--location-tracking)
  - [Media Player](#5-media-player)
- [Map Data Pipeline](#-map-data-pipeline)
- [Configuration](#%EF%B8%8F-configuration)
- [Scripts Reference](#-scripts-reference)
- [Browser Compatibility](#-browser-compatibility)
- [Limitations](#-limitations)
- [Contributing](#-contributing)
- [License](#-license)

---

## 🌟 Overview

**AURA DRIVE** is a browser-based, offline-first voice assistant designed for in-car use across India. It combines on-device speech recognition (OpenAI Whisper running locally via WebAssembly), regex-based intent parsing, A\* pathfinding over India's national & state highway network, and a live GPS-tracked turn-by-turn navigation system — all without requiring any internet connection after the initial model download.

The application features a sleek, dark-themed automotive dashboard UI with glassmorphism panels, a real-time audio visualizer, a live speedometer, an interactive canvas-rendered map of India, and an integrated media player — all running entirely in the browser.

---

## ✨ Key Features

### 🎤 Voice Control
- **On-device speech recognition** using OpenAI Whisper (tiny.en) via `@huggingface/transformers`
- Runs in a **Web Worker** for non-blocking, real-time transcription
- Audio captured at **16kHz mono** with echo cancellation & noise suppression
- Fallback **text input** for manual command entry

### 🗺️ Offline Navigation
- **500+ Indian cities, towns & landmarks** across all 28 states and 8 UTs
- **A\* pathfinding** with Haversine heuristic over a pre-built road graph
- **Dijkstra's algorithm** included for comparison/verification
- **Real-time route rendering** on an interactive Canvas-based map
- Displays **distance, estimated time, and route waypoints**

### 🧭 Turn-by-Turn Directions
- **Automatic instruction generation** from computed route paths
- **Voice announcements** using the Web Speech Synthesis API (offline TTS)
- Bearing calculation for turn detection (left, right, U-turn, bear left/right)
- **GPS-driven step advancement** — instructions auto-update as you drive
- Collapse algorithm to filter closely-spaced turns (>5km apart)

### 📍 Live GPS Tracking
- **Continuous GPS tracking** via `navigator.geolocation.watchPosition()`
- **Live speedometer** with animated SVG ring display
- **Speed calculation** from position history when GPS speed is unavailable
- **Position caching** in `localStorage` for offline recovery (7-day TTL)
- **Manual location setting** via voice command ("I am in Mumbai")

### 🎵 Media Player
- Integrated audio player with **play, pause, skip, previous, volume controls**
- **Voice-controlled** — "play music", "next song", "volume up"
- Simulated playlist with synthesized tones (Web Audio API oscillator)
- Fuzzy track search by title and artist name

### 🎨 Premium Dashboard UI
- **Dark automotive theme** with glassmorphism panels
- Fonts: **Inter** (body) + **Orbitron** (headers) from Google Fonts
- **Real-time audio waveform visualizer** on Canvas
- **Animated route path** with gradient rendering
- India boundary & highway overlay from GeoJSON
- Pulsing mic button, status bar with live clock, offline badge

---

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| **Runtime** | Browser (ES Modules) |
| **Build Tool** | [Vite](https://vitejs.dev/) 6.x |
| **STT Engine** | [OpenAI Whisper tiny.en](https://huggingface.co/onnx-community/whisper-tiny.en) via `@huggingface/transformers` (ONNX + WASM) |
| **NLP** | Custom regex-based intent parser (zero dependencies) |
| **Pathfinding** | A\* algorithm with min-heap priority queue + Haversine heuristic |
| **Map Rendering** | HTML5 Canvas API (custom 2D renderer) |
| **GPS** | Geolocation API (`watchPosition`) |
| **TTS** | Web Speech Synthesis API |
| **Audio Capture** | Web Audio API (AudioContext, ScriptProcessorNode) |
| **Media Playback** | Web Audio API (OscillatorNode) |
| **Map Data** | OpenStreetMap (pre-processed to JSON graphs) |
| **Styling** | Vanilla CSS with CSS Custom Properties |
| **Fonts** | Google Fonts (Inter, Orbitron) |

---

## 🏗️ System Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                         AURA DRIVE                              │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  ┌──────────┐    ┌──────────────┐    ┌───────────────────────┐  │
│  │ Mic/Text │───▶│ Audio Record │───▶│ Whisper Web Worker    │  │
│  │  Input   │    │  (16kHz PCM) │    │ (ONNX WASM Pipeline)  │  │
│  └──────────┘    └──────────────┘    └──────────┬────────────┘  │
│                                                  │               │
│                                          transcript text         │
│                                                  │               │
│                                      ┌───────────▼────────────┐  │
│                                      │   Intent Parser        │  │
│                                      │ (Regex NLP + Cleanup)  │  │
│                                      └───────────┬────────────┘  │
│                                                  │               │
│                          ┌───────────┬───────────┼────────┐      │
│                          │           │           │        │      │
│                ┌─────────▼──┐ ┌──────▼───┐ ┌────▼────┐   │      │
│                │ Navigation │ │  Media   │ │ Volume  │   │      │
│                │  Engine    │ │  Player  │ │ Control │  ...     │
│                └─────┬──────┘ └──────────┘ └─────────┘          │
│                      │                                           │
│         ┌────────────┼──────────────┐                            │
│         │            │              │                            │
│  ┌──────▼───┐  ┌─────▼──────┐  ┌───▼──────────┐                │
│  │ Geocoder │  │ A* Router  │  │ Turn-by-Turn │                │
│  │ (Fuzzy)  │  │ (Min-Heap) │  │ (TTS + GPS)  │                │
│  └──────────┘  └────────────┘  └──────────────┘                 │
│                                                                 │
│  ┌─────────────────────────────────────────────────────────┐    │
│  │                    Dashboard UI                          │    │
│  │  ┌──────────┐  ┌──────────────┐  ┌───────────────────┐  │    │
│  │  │ Map      │  │ Voice Panel  │  │ Media Panel       │  │    │
│  │  │ (Canvas) │  │ (Visualizer) │  │ (Now Playing)     │  │    │
│  │  └──────────┘  └──────────────┘  └───────────────────┘  │    │
│  └─────────────────────────────────────────────────────────┘    │
│                                                                 │
│  ┌─────────────────────────────────────────────────────────┐    │
│  │  GPS Tracker (watchPosition + localStorage cache)        │    │
│  └─────────────────────────────────────────────────────────┘    │
└─────────────────────────────────────────────────────────────────┘
```

---

## 📁 Project Structure

```
car-voice-assistant/
├── index.html                     # Main entry point (dashboard layout)
├── package.json                   # Dependencies & scripts
├── vite.config.js                 # Vite config (COOP/COEP headers, worker format)
│
├── src/
│   ├── main.js                    # App orchestrator — wires all modules together
│   │
│   ├── stt/                       # Speech-to-Text
│   │   ├── recorder.js            # Mic capture → 16kHz mono Float32Array
│   │   └── whisper-worker.js      # Web Worker — Whisper ONNX pipeline
│   │
│   ├── intent/                    # Natural Language Understanding
│   │   └── parser.js              # Regex NLP — filler removal, intent extraction
│   │
│   ├── navigation/                # Routing & Maps
│   │   ├── astar.js               # A* pathfinding + Dijkstra (min-heap)
│   │   ├── graph.js               # Graph data structure (adjacency list)
│   │   ├── geocoder.js            # Fuzzy geocoding (Levenshtein + substring)
│   │   ├── gps-tracker.js         # Live GPS tracking + caching
│   │   ├── osm-loader.js          # Loads pre-processed JSON graph
│   │   └── turn-by-turn.js        # Driving instruction generator + TTS
│   │
│   ├── media/                     # Audio Playback
│   │   └── player.js              # Playlist + Web Audio oscillator
│   │
│   ├── ui/                        # User Interface
│   │   ├── dashboard.js           # Dashboard state manager
│   │   ├── map-renderer.js        # Canvas-based India map renderer
│   │   └── visualizer.js          # Audio waveform visualizer
│   │
│   └── styles/
│       └── index.css              # Complete CSS design system
│
├── public/
│   └── map-data/                  # Pre-processed map data (bundled)
│       ├── city-graph.json        # Road network graph (nodes + edges)
│       ├── india-places.json      # 500+ geocoded Indian places
│       ├── india-roads-render.json# Highway polylines for rendering
│       ├── india-secondary.json   # State highway render data
│       ├── india-highways.json    # Raw highway data
│       ├── india_simplified.json  # India boundary GeoJSON (simplified)
│       └── india_states.geojson   # State boundaries
│
└── scripts/                       # Data generation & testing
    ├── generate-india-data.js     # Generates places DB + city graph
    ├── osm-to-graph.js            # Converts OSM data to routing graph
    ├── download-highways.js       # Downloads highway data from OSM
    ├── download-state-highways.js # Downloads state highway data
    ├── download-state-highways-retry.js  # Retry mechanism for downloads
    ├── process-highways.js        # Processes raw highway data
    ├── simplify-geojson.js        # Simplifies GeoJSON for rendering
    ├── test-astar.js              # Unit tests for A* pathfinding
    └── test-intent-parser.js      # Unit tests for intent parser
```

---

## 🚀 Getting Started

### Prerequisites

- **Node.js** 18+ (for the build tool and scripts)
- **npm** (comes with Node.js)
- A modern browser (Chrome, Edge, or Firefox — see [Browser Compatibility](#-browser-compatibility))
- A microphone (for voice commands)

### Installation

```bash
# 1. Clone the repository
git clone https://github.com/Sanskarverma08/Offline-India-Navigation.git
cd Offline-India-Navigation

# 2. Install dependencies
npm install

# 3. Start the development server
npm run dev
```

The app will be available at `http://localhost:5173`. On first launch, the Whisper STT model (~40MB) will be downloaded and cached by the browser for subsequent offline use.

### Build for Production

```bash
npm run build
npm run preview
```

---

## 🎙️ Voice Commands

Tap the **microphone button** or press **Space** (when not typing) to start voice recording. Tap again to stop and process the command. You can also type commands in the text input field.

### Navigation

| Command | Example |
|---|---|
| Navigate to a city | *"Navigate to Mumbai"* |
| Directions to a place | *"Directions to Taj Mahal"* |
| Drive somewhere | *"Drive to Bangalore"* |
| Take me to | *"Take me to Jaipur"* |
| Find a route | *"Route to Chennai"* |
| How to get somewhere | *"How do I get to Goa?"* |

### Set Your Location (Offline)

| Command | Example |
|---|---|
| Set your location | *"Set my location to Pune"* |
| I am in a city | *"I am in Hyderabad"* |
| Start from a place | *"Start from Kolkata"* |
| Currently at | *"Currently at Delhi"* |

### Media Control

| Command | Example |
|---|---|
| Play music | *"Play music"* / *"Play Midnight Drive"* |
| Pause | *"Pause"* / *"Stop music"* |
| Next track | *"Next song"* / *"Skip"* |
| Previous track | *"Previous song"* / *"Go back"* |
| Volume up | *"Volume up"* / *"Louder"* |
| Volume down | *"Volume down"* / *"Quieter"* |

> **💡 Tip:** The intent parser automatically strips filler words like *"uh"*, *"um"*, *"please"*, *"can you"*, *"actually"*, etc., so natural speech works great.

---

## 🔧 How It Works

### 1. Speech-to-Text Pipeline

```
Microphone → AudioRecorder (16kHz, mono, Float32Array)
                    ↓
           Whisper Web Worker
           (onnx-community/whisper-tiny.en)
           (Quantized INT8 • ONNX Runtime WASM)
                    ↓
              Transcript Text
```

- Audio is captured via `navigator.mediaDevices.getUserMedia()` with `echoCancellation` and `noiseSuppression` enabled
- A `ScriptProcessorNode` captures raw PCM chunks at 16kHz
- The audio buffer is transferred (zero-copy) to a Web Worker running the Whisper pipeline
- The model uses ONNX Runtime compiled to WASM — no server, no API calls
- Chunk length: 30 seconds, stride: 5 seconds for long-form audio

### 2. Intent Parsing (NLP)

The intent parser uses a priority-ordered regex pipeline:

1. **Clean transcript** — strips filler words ("uh", "um", "please", etc.) and normalizes whitespace
2. **Pattern match** — tests against ordered regex patterns for each intent type
3. **Target extraction** — extracts the relevant noun phrase from capture groups
4. **Confidence scoring** — calculated from match coverage + keyword strength

**Supported Intents:** `NAVIGATE`, `PLAY`, `PAUSE`, `SKIP`, `PREVIOUS`, `VOLUME_UP`, `VOLUME_DOWN`, `SET_LOCATION`

### 3. Navigation Engine

#### Geocoding (Fuzzy Matching)
- **500+ places** database covering all Indian states/UTs
- **Fuzzy matching** using Levenshtein distance + substring matching + word overlap
- Confidence threshold of **0.65** to prevent false positives
- Supports both formal names (*"Thiruvananthapuram"*) and common names (*"Trivandrum"*)

#### A\* Pathfinding
- Custom **min-heap priority queue** for O(log n) operations
- **Haversine distance** as the admissible heuristic (great-circle distance)
- Road graph built from city-to-city connections with distance-based edge weights
- Returns: path, total distance, step count, and street/route names
- Also includes **Dijkstra's algorithm** for correctness verification

#### Turn-by-Turn Navigation
- **Bearing analysis** at each waypoint to detect turns
- Turn types: bear left/right, turn left/right, U-turn, continue straight
- **Minimum 25° angle** threshold for generating a turn instruction
- **Instruction collapsing** — removes turns closer than 5km apart
- **GPS-driven advancement** — auto-progresses to next step within 500m proximity
- **Voice announcements** via Web Speech Synthesis API (prefers `en-IN` voice)

### 4. GPS & Location Tracking

- **Continuous tracking** via `watchPosition()` with high accuracy enabled
- **Speed calculation** from GPS `speed` property, or derived from position history
- **LocalStorage caching** — last known position persists for 7 days
- **Graceful fallback chain:** Live GPS → Cached position → Manual set → Delhi default
- **Position history buffer** — keeps last 100 positions for smoothing

### 5. Media Player

- **Web Audio API** oscillator-based tone generator (sine waves: C, D, E, F, G)
- 5 demo tracks with simulated playback timer
- **Fuzzy search** — voice search matches against track titles and artist names
- Volume control with smooth gain adjustment
- Auto-advances to next track at end of duration

---

## 🗺️ Map Data Pipeline

The map data is pre-generated from OpenStreetMap and bundled with the app. The pipeline includes several scripts:

```bash
# Generate the places database + city-to-city road graph
npm run generate-map

# Download national highway data from OSM Overpass API
node scripts/download-highways.js

# Download state/secondary highway data
node scripts/download-state-highways.js

# Process raw highway data into render-ready JSON
node scripts/process-highways.js

# Simplify GeoJSON boundaries for efficient rendering
node scripts/simplify-geojson.js
```

### Data Files

| File | Size | Description |
|---|---|---|
| `city-graph.json` | ~10 MB | Road network graph (nodes + weighted edges) |
| `india-roads-render.json` | ~11 MB | National highway polylines for map rendering |
| `india-secondary.json` | ~6 MB | State highway render data |
| `india-highways.json` | ~10 MB | Raw highway data from OSM |
| `india_simplified.json` | ~158 KB | Simplified India boundary (GeoJSON) |
| `india_states.geojson` | ~23 MB | Detailed state boundaries |
| `india-places.json` | ~18 KB | 500+ geocoded Indian places |

---

## ⚙️ Configuration

### Vite Configuration (`vite.config.js`)

```js
{
  server: {
    headers: {
      // Required for SharedArrayBuffer (used by ONNX Runtime WASM)
      'Cross-Origin-Opener-Policy': 'same-origin',
      'Cross-Origin-Embedder-Policy': 'require-corp',
    },
  },
  optimizeDeps: {
    exclude: ['@huggingface/transformers'], // Don't pre-bundle the large ONNX library
  },
  worker: {
    format: 'es', // ES module workers for Whisper
  },
}
```

> **⚠️ Important:** The `Cross-Origin-Opener-Policy` and `Cross-Origin-Embedder-Policy` headers are **required** for the Whisper WASM runtime. Without them, `SharedArrayBuffer` won't be available and the STT engine will fail.

---

## 📜 Scripts Reference

| Script | Command | Description |
|---|---|---|
| `dev` | `npm run dev` | Start Vite dev server (localhost:5173) |
| `build` | `npm run build` | Production build to `dist/` |
| `preview` | `npm run preview` | Preview production build |
| `generate-map` | `npm run generate-map` | Convert OSM data to routing graph |
| `test:intent` | `npm run test:intent` | Run intent parser test suite |
| `test:astar` | `npm run test:astar` | Run A\* pathfinding tests |

---

## 🌐 Browser Compatibility

| Browser | Supported | Notes |
|---|---|---|
| **Chrome** 90+ | ✅ | Full support (recommended) |
| **Edge** 90+ | ✅ | Full support |
| **Firefox** 100+ | ⚠️ | Requires `about:config` flags for `SharedArrayBuffer` |
| **Safari** 16+ | ⚠️ | Limited WASM threading support |
| **Mobile Chrome** | ✅ | Works on Android with GPS |
| **iOS Safari** | ⚠️ | Limited Web Worker / WASM support |

### Required Browser APIs
- `navigator.mediaDevices.getUserMedia()` — Microphone access
- `navigator.geolocation` — GPS location
- `AudioContext` / `webkitAudioContext` — Audio processing
- `Worker` (ES Module type) — Background Whisper processing
- `SharedArrayBuffer` — ONNX Runtime WASM threading
- `speechSynthesis` — Voice announcements
- `localStorage` — GPS position caching

---

## ⚠️ Limitations

- **First launch requires internet** — The Whisper model (~40MB) must be downloaded once; it is then cached by the browser for offline use
- **Map data is pre-bundled** — Real-time map tile rendering (like Google Maps) is not supported; the map is a custom Canvas rendering of pre-processed data
- **City-level routing** — Pathfinding operates between cities/towns (not street-level within a city)
- **No traffic data** — ETAs are estimated based on average highway speeds (~60 km/h)
- **English only** — The Whisper `tiny.en` model supports English speech recognition only
- **Demo media tracks** — The media player uses synthesized tones rather than actual audio files

---

## 🤝 Contributing

Contributions are welcome! Here's how to get started:

1. **Fork** the repository
2. **Create** a feature branch: `git checkout -b feature/amazing-feature`
3. **Commit** your changes: `git commit -m 'Add amazing feature'`
4. **Push** to the branch: `git push origin feature/amazing-feature`
5. **Open** a Pull Request

### Areas for Contribution
- 🌍 Add more places to the geocoder database
- 🗣️ Add multilingual STT support (Hindi, Tamil, etc.)
- 🛣️ Improve graph density with more road connections
- 🎨 Add map zoom/pan interaction on mobile
- 📱 Implement a Progressive Web App (PWA) manifest
- 🎵 Add real audio file playback support
- 🧪 Expand test coverage for all modules

---

## 📄 License

This project is open source and available under the [MIT License](LICENSE).

---

<p align="center">
  <strong>Built with ❤️ for India's roads</strong><br/>
  <em>Designed to work where the network doesn't.</em>
</p>
