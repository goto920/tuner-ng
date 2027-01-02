// src/i18n.ts
export type Language = 'ja' | 'en';

const STORAGE_KEY = 'tuner_lang';

export function getInitialLanguage(): Language {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'ja' || saved === 'en') return saved;
  } catch {
    // ignore storage errors
  }
  const nav =
    navigator.language ||
    (navigator.languages && navigator.languages[0]) ||
    '';
  return nav.toLowerCase().startsWith('ja') ? 'ja' : 'en';
}

export function saveLanguage(lang: Language) {
  try {
    localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    // ignore storage errors
  }
}

export const translations = {
  ja: {
    appSubtitle: 'ギター・5弦ベース・ボーカル・ドラム向け単音/スペクトルチューナー',
    modeGuitar: 'ギター',
    modeBass: '5弦ベース',
    modeVocal: 'ボーカル',
    modeDrum: 'ドラム (実験)',
    sourceMic: 'マイク',
    sourceFile: 'ファイル',
    btnStart: '計測開始',
    btnStop: '停止',
    helpTitle: '使い方ガイド',
    reloadTitle: 'アプリを手動リロード',

    statusIdle: '「計測開始」を押すとオーディオ処理を開始します。',
    statusStopped: '停止中',
    statusMicRunning: 'マイク計測中',
    statusFileRunning: 'ファイル解析中',
    statusFilePrompt: 'オーディオファイルを選択し、下のプレーヤーで再生してください。',
    statusFileLoaded: 'ファイル読込完了',
    statusErrorPrefix: 'エラー',
    errNoMic:
      'この環境ではマイク入力 (getUserMedia) を利用できません。HTTPS / localhost で開くか「ファイル」モードをお使いください。',
    errNoAudioElem: 'オーディオプレーヤーが見つかりません。',
    errDrumNeedsWorklet: 'ドラムモードは AudioWorklet が有効な環境が必要です。',

    diffModeActive: '基準差分モード:',
    diffZeroNote: 'を 0 ct として比較中',
    diffPrompt: '基準比較（12Fオクターブ調整 / 先生＆生徒 / ラグ比較）:',
    diffCapturable: '捕捉可:',
    ignoreOctave: 'オクターブ不問',
    btnLockRef: '現在値を基準にロック (R)',
    btnUpdateRef: '基準を更新 (R)',
    btnClearRef: '解除 (Esc)',
    lockShortcutTitle: 'ショートカット: R キー',
    clearShortcutTitle: 'ショートカット: Esc キー',

    detectedLabel: '検出:',
    refLockedLabel: '基準ロック:',
    refLabel: '基準:',
    rawPitchLabel: '生ピッチ:',
    confidenceLabel: '信頼度:',

    bassBoostLabel: '倍音ブースト（半波整流：偶次倍音 2f0 を補強して低音を見やすくする）',
    monitorOn: 'モニター ON',
    monitorMuted: 'ミュート中',

    a4Label: 'A4 基準ピッチ',
    smoothLabel: 'ビブラート抑制（表示スムージング）',
    smoothOff: '0 ms (OFF)',
    smoothPresetOff: 'OFF (生値)',
    smoothPresetWeak: '弱 (ギター)',
    smoothPresetMed: '中 (ボーカル)',
    smoothPresetStrong: '強 (平均)',
    levelClipLabel: '入力レベル & クリップ警告',
    clipResetTitle: 'クリックでリセット',
    clipOk: 'OK',
    gateLabel: 'ノイズゲート閾値',
    gateMarkerTitle: 'ノイズゲート閾値',
    peakMarkerTitle: 'ピーク',
    engineLabel: '処理エンジン:',
    srLabel: 'SR:',

    historyTitleNormal: '直近約6秒のピッチ推移（セント偏差）',
    historyTitleDiffPrefix: '直近約6秒の基準比較推移（0 ct =',
    legendRaw: '生ピッチ',
    legendSmooth: '平滑化（ビブラート抑制）',

    // Drum Mode
    drumPresetWide: 'ワイド / キック・タム (25–1000Hz)',
    drumPresetSnare: 'スネア / ワイヤON (110–650Hz)',
    drumLowPriority: '低音優先（2倍音より低くても明確な最低ピークを優先）',
    drumScoreTitle: 'チューニング整い度 (実験スコア)',
    drumScorePurity: '集中度',
    drumScoreSmoothness: '滑らかさ',
    drumFundRatio: '基音比',
    drumChokedHint: '倍音過多（張りすぎ/上限超え?）',
    drumPeaksLabel: '検出ピーク:',
    drumTriggerLabel: 'トリガー感度',
    drumAttackSkipLabel: 'アタック除去',
    drumBandMinLabel: '解析下限 (Hz)',
    drumBandMaxLabel: '解析上限 (Hz)',
    drumSpectrumTitle: '打撃直後の FFT スペクトル（緑帯＝主ピークコア、点線＝解析帯域）',
    drumHitHint: '叩くと自動ホールド（プリセットや低音優先の切替で直前の打撃を即座に再計算）',

    updateAvailableTitle: '新しいバージョンが利用可能です',
    updateAvailableDesc: '最新の機能と修正を反映するために更新できます。',
    btnUpdateNow: '今すぐ更新',
    btnUpdating: '更新中...',
    updateNeedsRestart: '他タブやアプリを一度閉じて開き直すと更新が完了します。',

    helpClose: '閉じる',
    helpUsageTitle: '基本的な使い方',
    helpUsageBody:
      '「マイク」または「ファイル」を選んで「計測開始」を押すと、単音のピッチとセント偏差をリアルタイムに表示します。±5 ct 以内で緑色に点灯します。オーディオファイルは再生・シークしながら解析できます。',
    helpWarnTitle: 'マイク入力とキャリブレーションの注意点',
    helpWarnBody:
      'ブラウザの仕様上、マイク入力には HTTPS（または localhost）が必要です。管楽器・弦楽器などで 442 Hz 基準を使う場合は「A4 基準ピッチ」を変更してください。CLIP! が赤く点灯するときは入力が大きすぎるため、マイクを少し離すか入力音量を下げてください。',
    helpModesTitle: '楽器モードとドラム実験モード',
    helpModesBody:
      'ギター (50–1400 Hz)、5弦ベース (27–700 Hz)、ボーカル (65–1400 Hz) に加え、ドラム (実験) モードを搭載しています。ドラムモードでは打撃アタック除去後の減衰波形を 32768点 FFT で解析・自動ホールドし、スペクトル集中度と減衰の滑らかさから「チューニング整い度 (0–100点)」を算出します。',
    helpDiffTitle: '基準差分モード（R / Esc キー）',
    helpDiffBody:
      '基準にしたい音を鳴らした直後（3秒以内、またはドラムのホールド中）に「現在値を基準にロック」を押すと、その周波数を 0 ct とした差分表示になります。ギター／ベースの 12F オクターブ調整、先生と生徒のボーカル合わせ、ドラムのラグ間比較に便利です。',
    helpSmoothTitle: 'ビブラート抑制とピッチ推移グラフ',
    helpSmoothBody:
      '表示スムージングを上げるとビブラートの揺れを平均化して中心音程を確認できます。メーター上の青い点やグラフの細線は「生ピッチ」、緑の太線は「平滑化後」を表します。速いフレーズやメリスマを確認するときはスムージングを弱め〜OFF にしてください。',
    helpEngineTitle: '処理エンジン（AudioWorklet / AnalyserNode）',
    helpEngineBody:
      '通常は音声専用スレッドで音取りこぼしのない AudioWorklet を使用します（ドラムモードは AudioWorklet 必須）。ギター／ベース／ボーカル時は互換性確認や比較用として AnalyserNode へも切り替えられます。',
  },
  en: {
    appSubtitle: 'Pitch & Drum Spectrum Tuner (Guitar / 5-Str Bass / Vocal / Drum)',
    modeGuitar: 'Guitar',
    modeBass: '5-Str Bass',
    modeVocal: 'Vocal',
    modeDrum: 'Drum (Exp)',
    sourceMic: 'Mic',
    sourceFile: 'Audio File',
    btnStart: 'Start',
    btnStop: 'Stop',
    helpTitle: 'User Guide',
    reloadTitle: 'Reload App Manually',

    statusIdle: 'Press "Start" to begin audio analysis.',
    statusStopped: 'Stopped',
    statusMicRunning: 'Analyzing microphone input',
    statusFileRunning: 'Analyzing audio file',
    statusFilePrompt: 'Select an audio file and press play on the player below.',
    statusFileLoaded: 'File loaded',
    statusErrorPrefix: 'Error',
    errNoMic:
      'Microphone input (getUserMedia) is unavailable here. Please open via HTTPS / localhost or switch to "Audio File" mode.',
    errNoAudioElem: 'Audio player element not found.',
    errDrumNeedsWorklet: 'Drum mode requires AudioWorklet support.',

    diffModeActive: 'Difference Mode:',
    diffZeroNote: 'locked as 0 ct',
    diffPrompt: 'Reference Compare (12F Intonation / Vocal / Drum Lugs):',
    diffCapturable: 'Ready to lock:',
    ignoreOctave: 'Ignore Octave',
    btnLockRef: 'Lock Current (R)',
    btnUpdateRef: 'Update Ref (R)',
    btnClearRef: 'Clear (Esc)',
    lockShortcutTitle: 'Shortcut: R key',
    clearShortcutTitle: 'Shortcut: Esc key',

    detectedLabel: 'Detected:',
    refLockedLabel: 'Locked Ref:',
    refLabel: 'Target:',
    rawPitchLabel: 'Raw:',
    confidenceLabel: 'Confidence:',

    bassBoostLabel: 'Harmonics Boost (Half-wave rectification to reinforce 2f0 on low bass notes)',
    monitorOn: 'Monitor ON',
    monitorMuted: 'Muted',

    a4Label: 'A4 Reference Pitch',
    smoothLabel: 'Vibrato Suppression (Display Smoothing)',
    smoothOff: '0 ms (OFF)',
    smoothPresetOff: 'OFF (Raw)',
    smoothPresetWeak: 'Light (Guitar)',
    smoothPresetMed: 'Medium (Vocal)',
    smoothPresetStrong: 'Strong (Avg)',
    levelClipLabel: 'Input Level & Clip Warning',
    clipResetTitle: 'Click to reset',
    clipOk: 'OK',
    gateLabel: 'Noise Gate Threshold',
    gateMarkerTitle: 'Noise gate threshold',
    peakMarkerTitle: 'Peak',
    engineLabel: 'Engine:',
    srLabel: 'SR:',

    historyTitleNormal: 'Pitch History — Last ~6 Seconds (Cents Deviation)',
    historyTitleDiffPrefix: 'Reference Difference History — Last ~6s (0 ct =',
    legendRaw: 'Raw Pitch',
    legendSmooth: 'Smoothed (Vibrato Suppressed)',

    drumPresetWide: 'Wide / Kick & Toms (25–1000Hz)',
    drumPresetSnare: 'Snare / Wires ON (110–650Hz)',
    drumLowPriority: 'Lowest Peak Priority (prefer fundamental over taller 2nd harmonic)',
    drumScoreTitle: 'Tuning Cleanliness (Experimental)',
    drumScorePurity: 'Purity',
    drumScoreSmoothness: 'Smoothness',
    drumFundRatio: 'Fund. Ratio',
    drumChokedHint: 'Overtone-heavy (Over-tightened?)',
    drumPeaksLabel: 'Peaks:',
    drumTriggerLabel: 'Trigger Sensitivity',
    drumAttackSkipLabel: 'Attack Skip',
    drumBandMinLabel: 'Band Min (Hz)',
    drumBandMaxLabel: 'Band Max (Hz)',
    drumSpectrumTitle: 'Post-Hit FFT Spectrum (Green = peak core, Dashed = active filter band)',
    drumHitHint: 'Auto-holds on each hit (toggling presets or Lowest Peak re-analyzes immediately)',

    updateAvailableTitle: 'New version available',
    updateAvailableDesc: 'Reload to apply the latest updates and improvements.',
    btnUpdateNow: 'Update Now',
    btnUpdating: 'Updating...',
    updateNeedsRestart: 'Please close other tabs or reopen the app to finish updating.',

    helpClose: 'Close',
    helpUsageTitle: 'Quick Start',
    helpUsageBody:
      'Choose "Mic" or "Audio File" and press "Start" to see real-time note names and cents deviation. The readout turns green within ±5 cents. In Audio File mode, you can play and seek freely while analyzing.',
    helpWarnTitle: 'Microphone & Calibration Notes',
    helpWarnBody:
      'Browser security requires HTTPS (or localhost) for microphone access. Adjust "A4 Reference Pitch" (e.g. 442 Hz) for orchestral or wind instruments. If the red CLIP! badge flashes, move further from the mic or lower the input gain.',
    helpModesTitle: 'Instrument Modes & Drum Mode',
    helpModesBody:
      'Supports Guitar (50–1400 Hz), 5-String Bass (27–700 Hz), Vocal (65–1400 Hz), plus experimental Drum Mode. Drum Mode skips the stick attack, runs a 32768-point FFT with auto-hold, and scores Tuning Cleanliness (0–100) from spectral concentration and decay smoothness.',
    helpDiffTitle: 'Reference Difference Mode (R / Esc)',
    helpDiffBody:
      'Click "Lock Current (R)" while playing/singing (or while a drum hit is held) to set that pitch as 0 ct. Ideal for 12th-fret intonation, teacher-student vocal matching, and comparing drum lugs.',
    helpSmoothTitle: 'Vibrato Suppression & Pitch Timeline',
    helpSmoothBody:
      'Increase smoothing to average out vibrato and check your pitch center. The faint blue dot/trace shows raw pitch, while the bold green trace shows smoothed pitch. Lower smoothing to 0–30 ms to inspect fast phrases or melisma runs.',
    helpEngineTitle: 'Processing Engine (AudioWorklet / AnalyserNode)',
    helpEngineBody:
      'Uses AudioWorklet on a dedicated audio thread for drop-free analysis (required for Drum Mode). For Guitar/Bass/Vocal, you can also switch to main-thread AnalyserNode for comparison.',
  },
} satisfies Record<Language, Record<string, string>>;
