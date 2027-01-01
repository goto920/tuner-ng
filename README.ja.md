# Tuner NG (Next Generation) (`tuner-ng`)

[English](README.md) | [日本語](README.ja.md)

[![License: MIT](https://img.shields.io/badge/License-MIT-emerald.svg)](LICENSE)
[![GitHub Pages](https://img.shields.io/badge/Live%20Demo-GitHub%20Pages-blue)](https://goto920.github.io/tuner-ng/)

Web Audio API（`AudioWorklet` + `AnalyserNode`）と YIN ピッチ検出アルゴリズムを用いた、ギター・5弦ベース・ボーカル向けの単音チューナー＆ピッチ比較 PWA です。

演奏者（ギター、ベース、ボーカル、弦楽器、管楽器）の視点から設計されており、5弦ベース開放（`27 Hz〜`）の検出、A4基準ピッチ可変（`415〜466 Hz`）、ビブラートを抑える表示スムージング、オーディオファイル解析、さらに基準音からのズレを測る「基準差分モード」をオフライン対応の軽量な Web アプリにまとめています。

---

## 🔗 ライブデモ

- **Web アプリ**: https://goto920.github.io/tuner-ng/

---

## ✨ 主な機能

- **AudioWorklet 専用スレッドでの高精度 YIN ピッチ検出**
  - `AudioWorkletProcessor`（`4096` サンプルリングバッファ、`1024` サンプルホップ）上で CMNDF ＋ 放物線補間 ＋ 3フレーム中央値フィルタを実行し、描画負荷による音データの取りこぼしを防ぎます。
  - 互換性フォールバックや比較検証用に、メインスレッドの `AnalyserNode`（`getFloatTimeDomainData`）エンジンへもワンクリックで切り替え可能です。
- **楽器別チューニングモード（`27 Hz 〜 1400 Hz`）**
  - **ギター (`50 – 1400 Hz`)**: ドロップチューニングからハイフレット（`C6` 超）まで対応し、標準6弦（`6E–1E`）のリファレンス表示を行います。
  - **5弦ベース (`27 – 700 Hz`)**: 内部で 2 倍ダウンサンプリング（`48 kHz → 24 kHz`）を行うことで低負荷のまま開放 `B0 (30.9 Hz)` を直接捕捉可能。倍音でのチューニング時も音名一致で弦表示（`5B–1G`）が点灯し、奇数倍音（`3f0`: 5度上）を出さずに偶次倍音（`2f0`）を補う **倍音ブースト（半波整流）** スイッチも搭載しています。
  - **ボーカル (`65 – 1400 Hz`)**: `50/60 Hz` の電源ハムを回避しつつ、男声低音から女声 `C6` 付近まで対応します。
- **基準差分モード（Difference Mode）**
  - 鳴らした単音（演奏中または直近 3 秒以内）をボタンまたは `R` キーで `0 ct` の基準としてロックできます（`Esc` キーで解除）。
  - **オクターブ不問**（`±600 ct` 範囲への折り返し＋オクターブ差バッジ表示）に対応しており、**ギター／ベースの 12F オクターブ調整** や **先生と生徒の声域差をまたいだボーカルピッチ合わせ** に活用できます。
- **ビブラート抑制スムージング＆ピッチ推移タイムライン**
  - 対数周波数（MIDIノート）空間でフレームレート非依存の指数移動平均（`0 – 400 ms`）を適用し、ビブラートの揺れを抑えて中心音程を確認できます。
  - HiDPI Canvas による **セント偏差メーター**（`-50 〜 +50 ct`）と **直近約6秒のピッチ推移グラフ** 上で、生ピッチ（青）と平滑化後（緑）を同時に可視化します。
- **マイク＆オーディオファイル入力・クリップ監視**
  - マイク入力時は `echoCancellation` / `noiseSuppression` / `autoGainControl` を無効化し、加工されない生音で計測します。
  - ローカルのオーディオファイルを選択し、再生・シーク・モニターミュート切替をしながら解析できます。
  - 全サンプル単位の RMS / Peak（dBFS）計測、ノイズゲート閾値調整（`-70 〜 -20 dB`）、`1.5` 秒ラッチ付きの `CLIP!` 警告を備えています。
- **A4基準ピッチ可変・日英バイリンガルUI・PWA 自動更新**
  - `415.0 〜 466.0 Hz` の可変スライダーとクイックプリセット（`432` / `440` / `442` / `444 Hz`）を搭載。
  - ブラウザ言語自動判定とヘッダーのワンタップ `日本語 / EN` 切替、スマホ対応の `?` 使い方ガイドモーダルを実装。
  - Workbox によるオフライン対応と、1時間ごと／タブ復帰時の更新確認＋確実な `SKIP_WAITING` 更新プロンプトを備えています。

---

## 📱 対応環境

- **PC**: Google Chrome, Mozilla Firefox, Apple Safari, Microsoft Edge（最新版）
- **タブレット / スマートフォン**:
  - iPadOS / iOS 14.5 以降（Safari / Chrome）
  - Android 10 以降（Chrome）
  - *注意：マイク入力（`getUserMedia`）には HTTPS または `localhost` が必要です。オーディオファイル解析はローカル環境でも動作します。*

---

## 🛠 技術スタック

- **コア**: React 19, TypeScript
- **ビルドツール**: Vite
- **オーディオエンジン**: Web Audio API (`AudioWorkletNode`, `AnalyserNode`, `MediaElementAudioSourceNode`)
- **ピッチ検出**: YIN 法（CMNDF ＋ 放物線補間 ＋ 低域用 2 倍ダウンサンプリング）
- **スタイリング**: Tailwind CSS v4 (`@tailwindcss/vite`)
- **アイコン**: Lucide React
- **PWA**: `vite-plugin-pwa` (Workbox)

---

## 📂 ディレクトリ構成

    .
    ├── index.html                   # スマホ/iOS PWA メタタグ入りエントリーHTML
    ├── vite.config.ts               # Vite, Tailwind CSS v4, PWA (Workbox) 設定
    ├── public/
    │   ├── tuner-worklet.js         # AudioWorkletProcessor（リングバッファ, RMS/クリップ, YIN DSP）
    │   ├── pwa-192x192.svg          # PWA アイコン (192x192 SVG)
    │   └── pwa-512x512.svg          # PWA アイコン (512x512 SVG)
    └── src/
        ├── main.tsx                 # React エントリーポイント
        ├── index.css                # Tailwind CSS v4 読み込み＆ダークテーマ基底スタイル
        ├── vite-env.d.ts            # Vite/PWA 型宣言＆ __BUILD_DATE__ 型定義
        ├── i18n.ts                  # 軽量 日/英辞書＆言語永続化ヘルパー
        ├── App.tsx                  # 全体UI、基準差分モード、スムージング、オーディオ制御統合
        ├── audio/
        │   ├── noteMath.ts          # 周波数/MIDI/音名換算、弦定義、オクターブ折り返し差分計算
        │   ├── pitchYin.ts          # 純粋 TypeScript 版 YIN 検出（AnalyserNode フォールバック用）
        │   └── audioEngine.ts       # AudioContext、マイク/ファイル切替、Worklet/Analyser管理
        └── components/
            ├── CentsMeter.tsx       # HiDPI Canvas セント偏差メーター (-50 〜 +50 ct)
            ├── PitchHistory.tsx     # HiDPI Canvas 直近6秒ピッチ推移（生 vs 平滑化）
            ├── HelpModal.tsx        # 日英対応 使い方ガイドモーダル
            └── ReloadPrompt.tsx     # 直接 SKIP_WAITING＋保険リロード付き PWA 更新通知

---

## 🧩 各ファイルの役割と主要メソッド

### 設定・エントリー・国際化

- **`vite.config.ts`**
  - React、`@tailwindcss/vite`、GitHub Pages サブディレクトリ対応の `base: './'`、および `VitePWA`（`registerType: 'prompt'`、`tuner-worklet.js` や SVG のプリキャッシュ）を設定します。
  - ビルド時の日本標準時（JST）をグローバル定数 `__BUILD_DATE__` として埋め込みます。
- **`src/i18n.ts`**
  - 型安全な日英翻訳辞書 `translations`（`ja` / `en`）を保持します。
  - `getInitialLanguage()`: `localStorage`（`tuner_lang`）を確認し、未保存時は `navigator.language` から初期言語を決定します。
  - `saveLanguage(lang)`: 選択した言語を `localStorage` に保存します。
- **`src/App.tsx`**
  - 楽器モード、A4基準値、フレームレート非依存 EMA スムージング（`alpha = 1 - exp(-dt / tau)`）、直近3秒の有効ピッチ保持、ショートカットキー（`R` / `Esc`）を統括します。
  - 主要ハンドラ:
    - `startEngine()` / `stopEngine()`: マイクまたはオーディオファイルの入力接続を開始・停止し、稼働エンジンとサンプルレートを更新します。
    - `lockReferenceNow()` / `clearReference()`: 現在（または直近3秒以内）の有効ピッチを `0 ct` の基準としてロック／解除します。
    - `handleManualReload()`: Service Worker 登録状態を確認して `reg.update()` を実行し、待機中 SW があれば `SKIP_WAITING` を送ってからリロードします。

### オーディオエンジン・DSP (`public/`, `src/audio/`)

- **`public/tuner-worklet.js` (`TunerWorkletProcessor`)**
  - Web Audio の専用レンダリングスレッド（`128` サンプル単位）で動作します。
  - `process(inputs)`: ピッチ用にステレオをモノラル化し、`1024` サンプルごとに全サンプルの RMS / Peak / クリップ（`>= 0.985`）を計測しながら `4096` サンプルのリングバッファを更新し、ノイズゲート以上なら `detectYIN()` を実行します。
  - `detectYIN(buffer)` / `runYIN(src, effRate, winLen)`: `minFreq < 50 Hz` の場合は 2 倍ダウンサンプリング（`winLen = 1024`）と任意の半波整流ブーストを適用し、それ以外はフルレート（`winLen = 1400`）で YIN を実行します。
- **`src/audio/audioEngine.ts` (`TunerAudioEngine`)**
  - `AudioContext`、`AnalyserNode`、`AudioWorkletNode`（Safari/Chromium 対策として無音の `silentSink` `GainNode` へ接続）、`MediaStreamAudioSourceNode`、および `WeakMap` で管理する `MediaElementAudioSourceNode` を制御します。
  - `start(options)` / `stop()`: マイクまたは `<audio>` 要素をルーティングし、`AudioWorklet` 読み込み失敗時は `AnalyserNode` へ自動フォールバックします。
  - `updateConfig(partial)` / `setMonitorEnabled(enabled)`: 周波数帯域・YIN閾値・ゲート・整流ブーストを反映し、ファイル再生時のモニター出力 ON/OFF を切り替えます。
- **`src/audio/pitchYin.ts`**
  - `detectPitchYIN(buffer, sampleRate, minFreq, maxFreq, threshold, diffScratch, rectifyBoost)`: `AnalyserNode` モード向けに Worklet と同等の 2 倍ダウンサンプリング＆半波整流を含む YIN 検出を提供します。
- **`src/audio/noteMath.ts`**
  - `freqToMidiFloat(freq, a4Hz)` / `midiToFreq(midi, a4Hz)` / `midiToNoteLabel(midiInt)`: 平均律の周波数・MIDI番号・音名変換を行います。
  - `median3(arr)`: 単発のオクターブ飛びを除去する 3 フレーム中央値フィルタです。
  - `computePitchDifference(curFreq, refFreq, ignoreOctave)`: 基準音とのセント差・Hz差・オクターブ差（`ignoreOctave` 有効時は `[-600, +600)` セントへ折り返し）を算出します。

### UI コンポーネント (`src/components/`)

- **`src/components/CentsMeter.tsx`**
  - `ResizeObserver` と `devicePixelRatio` スケーリングを用いて、`±50 ct` 目盛・`±5 ct` 緑帯・生ピッチの青い点・平滑化後の針を高精細に描画します。
- **`src/components/PitchHistory.tsx`**
  - 直近約 6 秒間の生ピッチ（細線）と平滑化ピッチ（太線）のセント推移をリアルタイムにスクロール描画します。
- **`src/components/HelpModal.tsx`**
  - 日英対応の操作ガイド（使い方・キャリブレーション・楽器レンジ・基準差分モード・スムージング・処理エンジン解説）をモーダル表示します。
- **`src/components/ReloadPrompt.tsx`**
  - 1 時間ごとおよび `visibilitychange` 時に `r.update()` を呼び出し、「今すぐ更新」押下時はその瞬間の `navigator.serviceWorker.getRegistration()` から `reg.waiting` へ直接 `SKIP_WAITING` を送信＋`controllerchange` 監視＋1.5秒フォールバック判定を行うことで、ポップアップが固まらず確実に更新されます。

---

## 💻 開発・ビルド・デプロイ

    # 依存パッケージのインストール
    npm install

    # 開発サーバー起動
    npm run dev

    # 型チェック＆本番ビルド
    npm run build

    # GitHub Pages へデプロイ
    npm run deploy

---

## 👏 クレジット・謝辞

- **Author**: Kunio Goto ([@goto920](https://github.com/goto920))
- **ピッチ検出アルゴリズム**: Alain de Cheveigné・河原英紀 両氏による **YIN** 基本周波数推定法（*"YIN, a fundamental frequency estimator for speech and music"*, *J. Acoust. Soc. Am.*, 111(4), 1917–1930, 2002, [DOI: 10.1121/1.1458024](https://doi.org/10.1121/1.1458024)）に基づく実装
- **UI アイコン & PWA 基盤**: [Lucide](https://lucide.dev/) (`lucide-react`) / [Vite PWA](https://vite-pwa-org.netlify.app/) (`vite-plugin-pwa`)
- **Development Assistance**: Developed with the assistance of Google Gemini

## 📜 ライセンス

MIT License
