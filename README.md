# Tuner NG (Next Generation) (`tuner-ng`)

[English](README.md) | [日本語](README.ja.md)

[![License: MIT](https://img.shields.io/badge/License-MIT-emerald.svg)](LICENSE)
[![GitHub Pages](https://img.shields.io/badge/Live%20Demo-GitHub%20Pages-blue)](https://goto920.github.io/tuner-ng/)

A precision single-note pitch tuner and vocal/instrumental pitch-matching PWA built with the Web Audio API (`AudioWorklet` + `AnalyserNode`) and the YIN pitch detection algorithm.

Designed from a multi-instrumentalist's perspective (guitar, 5-string bass, vocal, strings, wind instruments), it combines low-end 5-string bass tracking (`27 Hz+`), adjustable A4 reference (`415–466 Hz`), vibrato-suppressing display smoothing, audio file analysis, and a Reference Difference Mode (`0 ct` lock) in a lightweight offline-capable web app.

---

## 🔗 Live Demo

- **Web App**: https://goto920.github.io/tuner-ng/

---

## ✨ Key Features

- **YIN Pitch Detection via Dedicated AudioWorklet Thread**
  - Uses an `AudioWorkletProcessor` (`4096`-sample ring buffer, `1024`-sample hop) with CMNDF + parabolic interpolation + 3-frame median filtering for sub-cent precision without main-thread frame drops.
  - Supports switching to main-thread `AnalyserNode` (`getFloatTimeDomainData`) for compatibility fallback or side-by-side comparison.
- **Instrument-Specific Modes (`27 Hz – 1400 Hz`)**
  - **Guitar (`50 – 1400 Hz`)**: Covers drop tunings up to high frets (`C6+`), with standard 6-string (`6E–1E`) reference highlights.
  - **5-String Bass (`27 – 700 Hz`)**: Uses internal 2x downsampling (`48 kHz → 24 kHz`) to capture open `B0 (30.9 Hz)` directly at low CPU cost, highlights strings (`5B–1G`) by pitch class even on harmonics, and includes a toggleable **Half-Wave Rectification Harmonics Boost** (`2f0` reinforcement without odd `3f0` fifths).
  - **Vocal (`65 – 1400 Hz`)**: Rejects `50/60 Hz` AC hum while covering bass vocals up to soprano `C6`.
- **Reference Difference Mode (Hold & Compare)**
  - Lock any detected pitch (active or within the last 3 seconds) as `0 ct` via button or `R` key (`Esc` to clear).
  - Supports **Ignore Octave** (pitch-class folding into `±600 ct` with octave offset badge), ideal for **12th-fret harmonic vs. fretted intonation** and **teacher-student vocal pitch matching**.
- **Vibrato Suppression & Pitch Timeline**
  - Frame-rate-independent exponential smoothing (`0 – 400 ms`) in continuous MIDI-note space separates vibrato swings from pitch center.
  - HiDPI Canvas **Cents Meter** (`-50` to `+50 ct`) and **6-second Pitch History** display both raw pitch (blue) and smoothed pitch (green) simultaneously.
- **Mic & Audio File Input with Level / Clip Monitoring**
  - Microphone capture disables `echoCancellation`, `noiseSuppression`, and `autoGainControl` for uncolored acoustic measurement.
  - Local audio files can be played, sought, and analyzed with monitor mute toggle.
  - Tracks per-sample RMS/Peak dBFS, adjustable noise gate (`-70` to `-20 dB`), and a `1.5s` latched `CLIP!` warning.
- **Variable A4 Reference, Bilingual UI & PWA Auto-Update**
  - Adjustable A4 reference (`415.0 – 466.0 Hz`) with quick presets (`432`, `440`, `442`, `444 Hz`).
  - Auto-detects `EN` / `JA` with one-tap header switching and an integrated User Guide modal.
  - Offline PWA (`vite-plugin-pwa`, `registerType: 'prompt'`) with hourly/focus update checks and a robust direct `SKIP_WAITING` update prompt.

---

## 📱 Supported Environments

- **Desktop**: Google Chrome, Mozilla Firefox, Apple Safari, Microsoft Edge (latest versions)
- **Tablet / Smartphone**:
  - iPadOS / iOS 14.5 or later (Safari / Chrome)
  - Android 10 or later (Chrome)
  - *Note: Microphone input (`getUserMedia`) requires HTTPS or `localhost`. Audio File mode works even when opened locally.*

---

## 🛠 Tech Stack

- **Core**: React 19, TypeScript
- **Build Tool**: Vite
- **Audio Engine**: Web Audio API (`AudioWorkletNode`, `AnalyserNode`, `MediaElementAudioSourceNode`)
- **Pitch Detection**: YIN Algorithm (CMNDF + Parabolic Interpolation + 2x Downsampling for sub-50 Hz)
- **Styling**: Tailwind CSS v4 (`@tailwindcss/vite`)
- **Icons**: Lucide React
- **PWA**: `vite-plugin-pwa` (Workbox)

---

## 📂 Directory Structure

    .
    ├── index.html                   # Entry HTML with mobile/iOS PWA meta tags
    ├── vite.config.ts               # Vite, Tailwind CSS v4, & PWA (Workbox) configuration
    ├── public/
    │   ├── tuner-worklet.js         # AudioWorkletProcessor (ring buffer, RMS/clip, YIN DSP)
    │   ├── pwa-192x192.svg          # PWA icon (192x192 SVG)
    │   └── pwa-512x512.svg          # PWA icon (512x512 SVG)
    └── src/
        ├── main.tsx                 # React entry point
        ├── index.css                # Tailwind CSS v4 import & base dark theme
        ├── vite-env.d.ts            # Vite/PWA client types & __BUILD_DATE__ declaration
        ├── i18n.ts                  # Lightweight EN/JA dictionary & persistence helper
        ├── App.tsx                  # Root UI, Difference Mode, smoothing, & audio orchestration
        ├── audio/
        │   ├── noteMath.ts          # Freq/MIDI/note conversions, string presets, octave-folded diff
        │   ├── pitchYin.ts          # Pure TypeScript YIN implementation (AnalyserNode fallback)
        │   └── audioEngine.ts       # AudioContext, Mic/File routing, Worklet & AnalyserNode manager
        └── components/
            ├── CentsMeter.tsx       # HiDPI Canvas cents deviation meter (-50 to +50 ct)
            ├── PitchHistory.tsx     # HiDPI Canvas 6-second raw vs. smoothed pitch timeline
            ├── HelpModal.tsx        # Localized User Guide modal
            └── ReloadPrompt.tsx     # PWA update toast with direct SKIP_WAITING & fallback reload

---

## 🧩 File Roles & Core Methods

### Configuration & Entry

- **`vite.config.ts`**
  - Configures React, `@tailwindcss/vite`, relative `base: './'` for GitHub Pages subpath deployment, and `VitePWA` (`registerType: 'prompt'`) precaching `tuner-worklet.js` and SVG icons.
  - Injects a JST build timestamp globally as `__BUILD_DATE__`.
- **`src/i18n.ts`**
  - Holds the typed `translations` dictionary (`ja` / `en`).
  - `getInitialLanguage()`: Checks `localStorage` (`tuner_lang`) first, then falls back to `navigator.language`.
  - `saveLanguage(lang)`: Persists the selected UI language.
- **`src/App.tsx`**
  - Manages instrument modes, A4 calibration, frame-rate-independent EMA vibrato smoothing (`alpha = 1 - exp(-dt / tau)`), 3-second recent pitch caching, and keyboard shortcuts (`R` / `Esc`).
  - Key handlers:
    - `startEngine()` / `stopEngine()`: Initializes audio routing for Mic or Audio File and syncs active backend/sample rate.
    - `lockReferenceNow()` / `clearReference()`: Captures the active (or recent <=3s) pitch as the `0 ct` reference for Difference Mode.
    - `handleManualReload()`: Checks Service Worker registration, calls `reg.update()`, sends `SKIP_WAITING` if an update is waiting, and reloads.

### Audio Engine & DSP (`public/`, `src/audio/`)

- **`public/tuner-worklet.js` (`TunerWorkletProcessor`)**
  - Runs on the Web Audio rendering thread (`128` samples/block).
  - `process(inputs)`: Mixes stereo to mono for pitch, measures per-sample peak/RMS across every `1024`-sample hop (`clipped` at `>= 0.985`), maintains a `4096`-sample ring buffer, and invokes `detectYIN()` when above `gateDb`.
  - `detectYIN(buffer)` / `runYIN(src, effRate, winLen)`: Runs 2x downsampling (`winLen = 1024`) with optional half-wave rectification when `minFreq < 50 Hz`, or full-rate (`winLen = 1400`) otherwise.
- **`src/audio/audioEngine.ts` (`TunerAudioEngine`)**
  - Manages `AudioContext`, `AnalyserNode`, `AudioWorkletNode` (kept active via a muted `silentSink` `GainNode` for Safari/Chromium compatibility), `MediaStreamAudioSourceNode`, and a `WeakMap` cache for `MediaElementAudioSourceNode`.
  - `start(options)` / `stop()`: Connects mic or `<audio>` element cleanly and falls back to `AnalyserNode` if `AudioWorklet` fails to load.
  - `updateConfig(partial)` / `setMonitorEnabled(enabled)`: Pushes frequency range, YIN threshold, gate, and rectification boost to the worklet/analyser loop and toggles file monitor output.
- **`src/audio/pitchYin.ts`**
  - `detectPitchYIN(buffer, sampleRate, minFreq, maxFreq, threshold, diffScratch, rectifyBoost)`: Pure TypeScript YIN detector mirroring the worklet DSP for the `AnalyserNode` engine.
- **`src/audio/noteMath.ts`**
  - `freqToMidiFloat(freq, a4Hz)` / `midiToFreq(midi, a4Hz)` / `midiToNoteLabel(midiInt)`: Equal-temperament frequency and note math.
  - `median3(arr)`: 3-frame median filter suppressing single-frame octave glitches.
  - `computePitchDifference(curFreq, refFreq, ignoreOctave)`: Computes `cents`, `hzDiff`, and `octaveOffset` (folded into `[-600, +600)` cents when `ignoreOctave` is enabled).

### UI Components (`src/components/`)

- **`src/components/CentsMeter.tsx`**
  - Uses `ResizeObserver` and `devicePixelRatio` scaling to draw the `±50 ct` scale, `±5 ct` green target zone, ghost raw pitch dot, and smoothed needle.
- **`src/components/PitchHistory.tsx`**
  - Renders a scrolling 6-second trace of raw vs. smoothed cents deviation relative to the target note or locked reference.
- **`src/components/HelpModal.tsx`**
  - Displays a scrollable bilingual guide covering quick start, calibration, instrument ranges, Difference Mode, smoothing, and engine selection.
- **`src/components/ReloadPrompt.tsx`**
  - Polls `r.update()` hourly and on `visibilitychange`. On clicking "Update Now", queries `navigator.serviceWorker.getRegistration()` directly, posts `SKIP_WAITING` to `reg.waiting`, listens for `controllerchange`, and performs a 1.5s fallback check so the prompt never stalls.

---

## 💻 Development & Deployment

    # Install dependencies
    npm install

    # Start development server
    npm run dev

    # Type-check & build for production
    npm run build

    # Deploy dist/ to GitHub Pages
    npm run deploy

---

## 👏 Credits & Acknowledgments

- **Author**: Kunio Goto ([@goto920](https://github.com/goto920))
- **Pitch Detection Algorithm**: Based on the **YIN** fundamental frequency estimator by Alain de Cheveigné & Hideki Kawahara (*"YIN, a fundamental frequency estimator for speech and music"*, *J. Acoust. Soc. Am.*, 111(4), 1917–1930, 2002, [DOI: 10.1121/1.1458024](https://doi.org/10.1121/1.1458024))
- **UI Icons & PWA Tooling**: [Lucide](https://lucide.dev/) (`lucide-react`) / [Vite PWA](https://vite-pwa-org.netlify.app/) (`vite-plugin-pwa`)
- **Development Assistance**: Developed with the assistance of Google Gemini

## 📜 License

MIT License
