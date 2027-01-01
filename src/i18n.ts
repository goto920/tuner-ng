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
    appSubtitle: 'ギター・5弦ベース・ボーカル単音チューナー（基準差分モード搭載）',
    modeGuitar: 'ギター',
    modeBass: '5弦ベース',
    modeVocal: 'ボーカル',
    sourceMic: 'マイク',
    sourceFile: 'ファイル',
    btnStart: '計測開始',
    btnStop: '停止',
    helpTitle: '使い方ガイド',
    reloadTitle: 'アプリを手動リロード',

    // Status & Errors
    statusIdle: '「計測開始」を押すとオーディオ処理を開始します。',
    statusStopped: '停止中',
    statusMicRunning: 'マイク計測中',
    statusFileRunning: 'ファイル解析中',
    statusFilePrompt: 'オーディオファイルを選択し、下のプレーヤーで再生してください。',
    statusFileLoaded: 'ファイル読込完了（下のプレーヤーで再生してください）',
    statusErrorPrefix: 'エラー',
    errNoMic:
      'この環境ではマイク入力 (getUserMedia) を利用できません。HTTPS / localhost で開くか「ファイル」モードをお使いください。',
    errNoAudioElem: 'オーディオプレーヤーが見つかりません。',

    // Difference Mode
    diffModeActive: '基準差分モード:',
    diffZeroNote: 'を 0 ct として比較中',
    diffPrompt: '基準比較（12Fオクターブ調整 / 先生の「あー」合わせ）:',
    diffCapturable: '捕捉可:',
    ignoreOctave: 'オクターブ不問',
    btnLockRef: '現在値を基準にロック (R)',
    btnUpdateRef: '基準を更新 (R)',
    btnClearRef: '解除 (Esc)',
    lockShortcutTitle: 'ショートカット: R キー',
    clearShortcutTitle: 'ショートカット: Esc キー',

    // Readout
    detectedLabel: '検出:',
    refLockedLabel: '基準ロック:',
    refLabel: '基準:',
    rawPitchLabel: '生ピッチ:',
    confidenceLabel: '信頼度:',

    // Bass & File
    bassBoostLabel: '倍音ブースト（半波整流：偶次倍音 2f0 を補強して低音を見やすくする）',
    monitorOn: 'モニター ON',
    monitorMuted: 'ミュート中',

    // Controls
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

    // History
    historyTitleNormal: '直近約6秒のピッチ推移（セント偏差）',
    historyTitleDiffPrefix: '直近約6秒の基準比較推移（0 ct =',
    legendRaw: '生ピッチ',
    legendSmooth: '平滑化（ビブラート抑制）',

    // ReloadPrompt
    updateAvailableTitle: '新しいバージョンが利用可能です',
    updateAvailableDesc: '最新の機能と修正を反映するために更新できます。',
    btnUpdateNow: '今すぐ更新',
    btnUpdating: '更新中...',
    updateNeedsRestart: '他タブやアプリを一度閉じて開き直すと更新が完了します。',

    // HelpModal
    helpClose: '閉じる',
    helpUsageTitle: '基本的な使い方',
    helpUsageBody:
      '「マイク」または「ファイル」を選んで「計測開始」を押すと、単音のピッチとセント偏差をリアルタイムに表示します。±5 ct 以内で緑色に点灯します。オーディオファイルは再生・シークしながら解析できます。',
    helpWarnTitle: 'マイク入力とキャリブレーションの注意点',
    helpWarnBody:
      'ブラウザの仕様上、マイク入力には HTTPS（または localhost）が必要です。管楽器・弦楽器などで 442 Hz 基準を使う場合は「A4 基準ピッチ」を変更してください。CLIP! が赤く点灯するときは入力が大きすぎるため、マイクを少し離すか入力音量を下げてください。',
    helpModesTitle: '楽器モードとレンジ（27 Hz 〜 1400 Hz）',
    helpModesBody:
      'ギター (50–1400 Hz)、5弦ベース (27–700 Hz、開放 B0 対応＆倍音ブースト切替可)、ボーカル (65–1400 Hz、C6 まで対応し 50/60 Hz 電源ハムを回避) を切り替えられます。5弦ベースの弦表示は倍音（B1 等）でも音名が一致すれば点灯します。',
    helpDiffTitle: '基準差分モード（R / Esc キー）',
    helpDiffBody:
      '基準にしたい音を鳴らした直後（3秒以内）に「現在値を基準にロック」を押すと、その周波数を 0 ct とした差分表示になります。ギター／ベースの 12F ハーモニクスと 12F 押弦のオクターブ調整や、先生と生徒のボーカルピッチ合わせ（オクターブ不問 ON）に便利です。',
    helpSmoothTitle: 'ビブラート抑制とピッチ推移グラフ',
    helpSmoothBody:
      '表示スムージングを上げるとビブラートの揺れを平均化して中心音程を確認できます。メーター上の青い点やグラフの細線は「生ピッチ」、緑の太線は「平滑化後」を表します。速いフレーズやメリスマを確認するときはスムージングを弱め〜OFF にしてください。',
    helpEngineTitle: '処理エンジン（AudioWorklet / AnalyserNode）',
    helpEngineBody:
      '通常は音声専用スレッドで音取りこぼしのない AudioWorklet（YIN法）を使用します。互換性確認や比較用としてメインスレッドの AnalyserNode へも切り替えられます。',
  },
  en: {
    appSubtitle: 'Single-Note Tuner for Guitar, 5-String Bass & Vocal (with Difference Mode)',
    modeGuitar: 'Guitar',
    modeBass: '5-Str Bass',
    modeVocal: 'Vocal',
    sourceMic: 'Mic',
    sourceFile: 'Audio File',
    btnStart: 'Start',
    btnStop: 'Stop',
    helpTitle: 'User Guide',
    reloadTitle: 'Reload App Manually',

    // Status & Errors
    statusIdle: 'Press "Start" to begin audio pitch analysis.',
    statusStopped: 'Stopped',
    statusMicRunning: 'Analyzing microphone input',
    statusFileRunning: 'Analyzing audio file',
    statusFilePrompt: 'Select an audio file and press play on the player below.',
    statusFileLoaded: 'File loaded (press play below to analyze)',
    statusErrorPrefix: 'Error',
    errNoMic:
      'Microphone input (getUserMedia) is unavailable here. Please open via HTTPS / localhost or switch to "Audio File" mode.',
    errNoAudioElem: 'Audio player element not found.',

    // Difference Mode
    diffModeActive: 'Difference Mode:',
    diffZeroNote: 'locked as 0 ct',
    diffPrompt: 'Reference Compare (12F Intonation / Vocal Matching):',
    diffCapturable: 'Ready to lock:',
    ignoreOctave: 'Ignore Octave',
    btnLockRef: 'Lock Current (R)',
    btnUpdateRef: 'Update Ref (R)',
    btnClearRef: 'Clear (Esc)',
    lockShortcutTitle: 'Shortcut: R key',
    clearShortcutTitle: 'Shortcut: Esc key',

    // Readout
    detectedLabel: 'Detected:',
    refLockedLabel: 'Locked Ref:',
    refLabel: 'Target:',
    rawPitchLabel: 'Raw:',
    confidenceLabel: 'Confidence:',

    // Bass & File
    bassBoostLabel: 'Harmonics Boost (Half-wave rectification to reinforce 2f0 on low bass notes)',
    monitorOn: 'Monitor ON',
    monitorMuted: 'Muted',

    // Controls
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

    // History
    historyTitleNormal: 'Pitch History — Last ~6 Seconds (Cents Deviation)',
    historyTitleDiffPrefix: 'Reference Difference History — Last ~6s (0 ct =',
    legendRaw: 'Raw Pitch',
    legendSmooth: 'Smoothed (Vibrato Suppressed)',

    // ReloadPrompt
    updateAvailableTitle: 'New version available',
    updateAvailableDesc: 'Reload to apply the latest updates and improvements.',
    btnUpdateNow: 'Update Now',
    btnUpdating: 'Updating...',
    updateNeedsRestart: 'Please close other tabs or reopen the app to finish updating.',

    // HelpModal
    helpClose: 'Close',
    helpUsageTitle: 'Quick Start',
    helpUsageBody:
      'Choose "Mic" or "Audio File" and press "Start" to see real-time note names and cents deviation. The readout turns green within ±5 cents. In Audio File mode, you can play and seek freely while analyzing.',
    helpWarnTitle: 'Microphone & Calibration Notes',
    helpWarnBody:
      'Browser security requires HTTPS (or localhost) for microphone access. Adjust "A4 Reference Pitch" (e.g. 442 Hz) for orchestral or wind instruments. If the red CLIP! badge flashes, move further from the mic or lower the input gain.',
    helpModesTitle: 'Instrument Modes & Range (27 Hz – 1400 Hz)',
    helpModesBody:
      'Switch between Guitar (50–1400 Hz), 5-String Bass (27–700 Hz, supports open B0 + optional Harmonics Boost), and Vocal (65–1400 Hz, up to C6 while rejecting 50/60 Hz mains hum). Bass string badges highlight by pitch class even on harmonics.',
    helpDiffTitle: 'Reference Difference Mode (R / Esc)',
    helpDiffBody:
      'Click "Lock Current (R)" while playing/singing (or within 3 seconds after) to set that pitch as 0 ct. Ideal for 12th-fret harmonic vs. fretted intonation adjustments or matching a teacher’s vocal pitch (with "Ignore Octave" enabled).',
    helpSmoothTitle: 'Vibrato Suppression & Pitch Timeline',
    helpSmoothBody:
      'Increase smoothing to average out vibrato and check your pitch center. The faint blue dot/trace shows raw pitch, while the bold green trace shows smoothed pitch. Lower smoothing to 0–30 ms to inspect fast phrases or melisma runs.',
    helpEngineTitle: 'Processing Engine (AudioWorklet / AnalyserNode)',
    helpEngineBody:
      'Uses AudioWorklet (YIN algorithm) on a dedicated audio thread for drop-free analysis by default. You can also switch to main-thread AnalyserNode for comparison or compatibility.',
  },
} satisfies Record<Language, Record<string, string>>;
