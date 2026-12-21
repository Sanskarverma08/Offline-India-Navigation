# Aura Drive

**A hands-free, Hindi-first driving co-pilot that works with no network.**

Say *"Nagpur le chalo"*, *"agla petrol pump kahan hai"* or *"gaana bajao"* in Hindi, Hinglish or English. Aura Drive plans the route on the device, speaks directions in your language and controls your music, all with zero mobile data.

It is built for India's highways and dead zones, starting with truck and long-haul drivers and owners of Android car head units.

## Repository layout

| Folder | What it is |
|---|---|
| [`android/`](android) | **The product.** Native Android app (Kotlin, Jetpack Compose, MapLibre). |
| [`android/core`](android/core) | Pure-Kotlin logic with no Android dependency: voice-command parser (Hindi / Hinglish / English), offline place search, A* routing, navigation progress, the assistant's replies. Fully unit-tested. |
| [`android/app`](android/app) | Android app: dashboard UI, map, microphone, text-to-speech, GPS, media control. |
| [`prototype-web/`](prototype-web) | The original browser prototype (Vite + Whisper + canvas map) and the scripts that built the highway data from OpenStreetMap. Kept for reference and the data pipeline. Full docs: [`prototype-web/README.md`](prototype-web/README.md). |

## What works today (v0.1)

- **Voice commands in 3 forms.** Devanagari Hindi (`नागपुर ले चलो`), Hinglish (`mujhe jaipur jaana hai`) and English (`navigate to Pune`). Replies come back in the language you used.
- **Offline routing** over a 77k-node Indian highway graph. It picks the fastest route using road-class speeds (expressway, NH, SH, MDR), with realistic ETAs.
- **Spoken turn-by-turn.** "Continue on NH48 for 120 km", a warning 2 km before each road change, arrival, and automatic rerouting when you leave the route.
- **Place search that understands how people speak.** Hindi script, old names (Bombay, Gurgaon, Banaras) and near-misses, via phonetic matching.
- **Media control.** Play, pause, next, previous and volume for whatever music app is running. "Play Arijit Singh" asks the music app to search.
- **Car-screen layout.** Map and controls side by side in landscape, stacked in portrait, dark theme, screen stays on.
- **Works on head units without Google Play Services.** GPS goes through the platform LocationManager.

Not done yet (see the roadmap): offline map tiles, petrol pumps, dhabas and other places along the route, on-device Hindi speech recognition, and truck-specific routing.

## Build and run

Requirements: Android Studio (latest), JDK 17+.

```bash
cd android
./gradlew :core:test          # runs anywhere with a JDK, no Android SDK needed
./gradlew :app:assembleDebug  # needs the Android SDK (Android Studio installs it)
```

Or open `android/` in Android Studio and press Run. Every push and PR is built by GitHub Actions, and the debug APK is attached to the workflow run under **Artifacts**.

**Testing without driving:** type commands in the text box (e.g. `Jaipur le chalo`). On the emulator, set a location under *Extended controls → Location*, or play back a GPX route to simulate a drive.

**Voice:** v0.1 uses the device's speech service in offline mode. For Hindi, install the offline Hindi speech pack in the device's voice settings. Switch between Hindi and English with the `हिं / EN` button.

## Roadmap

| Milestone | Scope | Status |
|---|---|---|
| **M1: Foundation** | Native app, Hindi/Hinglish/English commands, offline routing on highway graph, spoken directions, CI | ✅ this release |
| **M2: Offline maps** | Per-state vector tiles (PMTiles) built from OpenStreetMap, downloaded in-app; Survey-of-India-compliant boundaries | Next |
| **M3: Real router** | Valhalla on-device routing with full road network, truck profile (height/weight, city no-entry hours) | Specialist help planned |
| **M4: On-device Hindi voice** | sherpa-onnx / Vosk Hindi + Indian-English models, "Hey Aura" wake word, tuned for cabin noise | Specialist help planned |
| **M5: Highway places** | Fuel, dhabas, truck parking, mechanics, hospitals, tolls along the route | |
| **M6: Field pilot** | 5–10 vehicles on one corridor; measure voice accuracy, routing quality, battery | |

## Data and licences

Road and place data © OpenStreetMap contributors, available under the [Open Database Licence](https://www.openstreetmap.org/copyright). Until offline tiles land, the map display uses the free [OpenFreeMap](https://openfreemap.org) style. Before any public release in India, map boundaries must follow Survey of India guidelines.
