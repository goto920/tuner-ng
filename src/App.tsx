// src/App.tsx
import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  Activity,
  AlertTriangle,
  Cpu,
  FileAudio,
  Lock,
  Mic,
  Play,
  RotateCcw,
  Square,
  Unlock,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  TunerAudioEngine,
  type EngineBackend,
  type InputSourceType,
  type TunerFrame,
} from './audio/audioEngine';
import {
  BASS_5_STRINGS,
  computePitchDifference,
  freqToMidiFloat,
  GUITAR_STANDARD_STRINGS,
  median3,
  midiToFreq,
  midiToNoteLabel,
  type HistoryPoint,
} from './audio/noteMath';
import { CentsMeter } from './components/CentsMeter';
import { PitchHistory } from './components/PitchHistory';

type InstrumentMode = 'guitar' | 'bass' | 'vocal';

interface ReferencePitch {
  freq: number;
  noteLabel: string;
}

interface ReadoutState {
  noteLabel: string;
  nearestMidi: number | null;
  smoothCents: number | null;
  rawCents: number | null;
  smoothFreq: number | null;
  targetFreq: number | null;
  octaveOffset: number;
  hzDiff: number | null;
  confidence: number;
  rmsDb: number;
  peakDb: number;
  clipped: boolean;
  nowMs: number;
}

const INITIAL_READOUT: ReadoutState = {
  noteLabel: '--',
  nearestMidi: null,
  smoothCents: null,
  rawCents: null,
  smoothFreq: null,
  targetFreq: null,
  octaveOffset: 0,
  hzDiff: null,
  confidence: 0,
  rmsDb: -96,
  peakDb: -96,
  clipped: false,
  nowMs: 0,
};

export function App() {
  const [running, setRunning] = useState(false);
  const [mode, setMode] = useState<InstrumentMode>('guitar');
  const [sourceType, setSourceType] = useState<InputSourceType>('mic');
  const [backend, setBackend] = useState<EngineBackend>('worklet');
  const [activeBackend, setActiveBackend] = useState<EngineBackend>('worklet');
  const [sampleRate, setSampleRate] = useState<number | null>(null);

  const [a4, setA4] = useState(440);
  const [smoothMs, setSmoothMs] = useState(70);
  const [gateDb, setGateDb] = useState(-50);
  const [rectifyBoost, setRectifyBoost] = useState(false);
  const [monitorEnabled, setMonitorEnabled] = useState(true);
  const [fileName, setFileName] = useState<string>('');
  const [fileUrl, setFileUrl] = useState<string>('');
  const [status, setStatus] = useState<{ text: string; error: boolean }>({
    text: '「計測開始」を押すとオーディオ処理を開始します。',
    error: false,
  });

  // Difference Mode (Reference Hold)
  const [lockedRef, setLockedRef] = useState<ReferencePitch | null>(null);
  const [ignoreOctave, setIgnoreOctave] = useState(true);
  const [recentCandidate, setRecentCandidate] = useState<ReferencePitch | null>(null);

  const [readout, setReadout] = useState<ReadoutState>(INITIAL_READOUT);
  const [history, setHistory] = useState<HistoryPoint[]>([]);

  const engineRef = useRef<TunerAudioEngine | null>(null);
  const audioElemRef = useRef<HTMLAudioElement | null>(null);
  const fileUrlRef = useRef<string>('');

  const cfgRef = useRef({ a4, smoothMs, gateDb, mode, lockedRef, ignoreOctave });
  cfgRef.current = { a4, smoothMs, gateDb, mode, lockedRef, ignoreOctave };

  const dspRef = useRef({
    lastTime: performance.now(),
    smoothedMidi: null as number | null,
    rawMidiWindow: [] as number[],
    holdUntil: 0,
    clipHoldUntil: 0,
    lastValid: null as { freq: number; noteLabel: string; time: number } | null,
    history: [] as HistoryPoint[],
  });

  useEffect(() => {
    const engine = new TunerAudioEngine();
    engineRef.current = engine;

    engine.setOnFrame((frame: TunerFrame) => {
      const now = performance.now();
      const dsp = dspRef.current;
      const cfg = cfgRef.current;
      const dt = Math.min(0.1, Math.max(0.001, (now - dsp.lastTime) / 1000));
      dsp.lastTime = now;

      if (frame.clipped) {
        dsp.clipHoldUntil = now + 1500;
      }
      const isClipped = now < dsp.clipHoldUntil;

      if (frame.freq !== null) {
        const rawMidi = freqToMidiFloat(frame.freq, cfg.a4);
        dsp.rawMidiWindow.push(rawMidi);
        if (dsp.rawMidiWindow.length > 3) dsp.rawMidiWindow.shift();
        const guardedMidi = median3(dsp.rawMidiWindow);

        if (
          dsp.smoothedMidi === null ||
          Math.abs(guardedMidi - dsp.smoothedMidi) > 1.5
        ) {
          dsp.smoothedMidi = guardedMidi;
        } else if (cfg.smoothMs <= 0) {
          dsp.smoothedMidi = guardedMidi;
        } else {
          const tauS = cfg.smoothMs / 1000;
          const alpha = 1 - Math.exp(-dt / tauS);
          dsp.smoothedMidi = dsp.smoothedMidi + alpha * (guardedMidi - dsp.smoothedMidi);
        }

        dsp.holdUntil = now + 350;

        const nearestMidi = Math.round(dsp.smoothedMidi);
        const smoothFreq = midiToFreq(dsp.smoothedMidi, cfg.a4);
        const noteLabel = midiToNoteLabel(nearestMidi);

        // Save last valid pitch for 3s so user can lock reference right after playing/singing
        dsp.lastValid = { freq: smoothFreq, noteLabel, time: now };
        setRecentCandidate({ freq: smoothFreq, noteLabel });

        let displaySmoothCents: number;
        let displayRawCents: number;
        let targetFreq: number;
        let octaveOffset = 0;
        let hzDiff: number | null = null;

        if (cfg.lockedRef) {
          const smoothDiff = computePitchDifference(
            smoothFreq,
            cfg.lockedRef.freq,
            cfg.ignoreOctave
          );
          const rawDiff = computePitchDifference(
            frame.freq,
            cfg.lockedRef.freq,
            cfg.ignoreOctave
          );
          displaySmoothCents = smoothDiff.cents;
          displayRawCents = rawDiff.cents;
          targetFreq = cfg.lockedRef.freq;
          octaveOffset = smoothDiff.octaveOffset;
          hzDiff = smoothDiff.hzDiff;
        } else {
          displaySmoothCents = (dsp.smoothedMidi - nearestMidi) * 100;
          displayRawCents = (rawMidi - nearestMidi) * 100;
          targetFreq = midiToFreq(nearestMidi, cfg.a4);
        }

        dsp.history.push({ t: now, rawCt: displayRawCents, smoothCt: displaySmoothCents });
        const cutoff = now - 6500;
        while (dsp.history.length > 0 && dsp.history[0].t < cutoff) {
          dsp.history.shift();
        }

        setReadout({
          noteLabel,
          nearestMidi,
          smoothCents: displaySmoothCents,
          rawCents: displayRawCents,
          smoothFreq,
          targetFreq,
          octaveOffset,
          hzDiff,
          confidence: frame.confidence,
          rmsDb: frame.rmsDb,
          peakDb: frame.peakDb,
          clipped: isClipped,
          nowMs: now,
        });
        setHistory([...dsp.history]);
      } else {
        const expired = now > dsp.holdUntil;
        if (expired) {
          dsp.smoothedMidi = null;
          dsp.rawMidiWindow = [];
        }
        if (dsp.lastValid && now - dsp.lastValid.time > 3000) {
          dsp.lastValid = null;
          setRecentCandidate(null);
        }

        dsp.history.push({ t: now, rawCt: null, smoothCt: null });
        const cutoff = now - 6500;
        while (dsp.history.length > 0 && dsp.history[0].t < cutoff) {
          dsp.history.shift();
        }

        setReadout((prev) => ({
          ...(expired ? INITIAL_READOUT : prev),
          rmsDb: frame.rmsDb,
          peakDb: frame.peakDb,
          clipped: isClipped,
          nowMs: now,
        }));
        setHistory([...dsp.history]);
      }
    });

    return () => {
      engine.stop();
      if (fileUrlRef.current) URL.revokeObjectURL(fileUrlRef.current);
    };
  }, []);

  // Sync mode parameters (Guitar 50-1400Hz / 5-string Bass 27-700Hz / Vocal 65-1400Hz)
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    if (mode === 'guitar') {
      engine.updateConfig({
        minFreq: 50,
        maxFreq: 1400,
        yinThreshold: 0.14,
        gateDb,
        rectifyBoost: false,
      });
    } else if (mode === 'bass') {
      engine.updateConfig({
        minFreq: 27,
        maxFreq: 700,
        yinThreshold: 0.16,
        gateDb,
        rectifyBoost,
      });
    } else {
      engine.updateConfig({
        minFreq: 65,
        maxFreq: 1400,
        yinThreshold: 0.17,
        gateDb,
        rectifyBoost: false,
      });
    }
  }, [mode, gateDb, rectifyBoost]);

  useEffect(() => {
    engineRef.current?.setMonitorEnabled(monitorEnabled);
  }, [monitorEnabled]);

  const lockReferenceNow = useCallback(() => {
    const lv = dspRef.current.lastValid;
    if (!lv || performance.now() - lv.time > 3000) return;
    setLockedRef({ freq: lv.freq, noteLabel: lv.noteLabel });
    dspRef.current.history = [];
    setHistory([]);
  }, []);

  const clearReference = useCallback(() => {
    setLockedRef(null);
    dspRef.current.history = [];
    setHistory([]);
  }, []);

  // Keyboard shortcuts: R = Lock/Update Reference, Esc = Clear Reference
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          (target.tagName === 'INPUT' && (target as HTMLInputElement).type !== 'range'))
      ) {
        return;
      }
      if (e.key === 'r' || e.key === 'R') {
        lockReferenceNow();
      } else if (e.key === 'Escape') {
        clearReference();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lockReferenceNow, clearReference]);

  const startEngine = async (
    overrideSource?: InputSourceType,
    overrideBackend?: EngineBackend
  ) => {
    const engine = engineRef.current;
    if (!engine) return;

    const src = overrideSource ?? sourceType;
    const bkd = overrideBackend ?? backend;

    try {
      dspRef.current.lastTime = performance.now();
      dspRef.current.smoothedMidi = null;
      dspRef.current.rawMidiWindow = [];

      const res = await engine.start({
        sourceType: src,
        backend: bkd,
        audioElement: audioElemRef.current,
        monitorEnabled,
      });

      setRunning(true);
      setActiveBackend(res.activeBackend);
      setSampleRate(res.sampleRate);
      setStatus({
        text:
          src === 'mic'
            ? `マイク計測中 (${res.activeBackend === 'worklet' ? 'AudioWorklet' : 'AnalyserNode'})`
            : fileName
              ? `ファイル解析中: ${fileName}`
              : 'オーディオファイルを選択し、下のプレーヤーで再生してください。',
        error: false,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setRunning(false);
      setStatus({ text: `エラー: ${msg}`, error: true });
    }
  };

  const stopEngine = () => {
    engineRef.current?.stop();
    setRunning(false);
    setReadout(INITIAL_READOUT);
    setStatus({ text: '停止中', error: false });
  };

  const handleModeChange = (nextMode: InstrumentMode) => {
    setMode(nextMode);
    setSmoothMs(nextMode === 'vocal' ? 180 : nextMode === 'bass' ? 90 : 70);
  };

  const handleSourceChange = async (nextSource: InputSourceType) => {
    if (nextSource === sourceType) return;
    setSourceType(nextSource);
    if (running) {
      stopEngine();
      await startEngine(nextSource, backend);
    }
  };

  const handleBackendChange = async (nextBackend: EngineBackend) => {
    if (nextBackend === backend) return;
    setBackend(nextBackend);
    if (running) {
      stopEngine();
      await startEngine(sourceType, nextBackend);
    }
  };

  const handleFilePick = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (fileUrlRef.current) URL.revokeObjectURL(fileUrlRef.current);
    const nextUrl = URL.createObjectURL(file);
    fileUrlRef.current = nextUrl;
    setFileUrl(nextUrl);
    setFileName(file.name);
    if (!running) {
      await startEngine('file', backend);
    } else {
      setStatus({ text: `ファイル読込: ${file.name}（再生で解析）`, error: false });
    }
  };

  const resetClip = () => {
    dspRef.current.clipHoldUntil = 0;
    setReadout((prev) => ({ ...prev, clipped: false }));
  };

  const rmsPct = Math.max(0, Math.min(100, ((readout.rmsDb + 70) / 70) * 100));
  const peakPct = Math.max(0, Math.min(100, ((readout.peakDb + 70) / 70) * 100));
  const gatePct = Math.max(0, Math.min(100, ((gateDb + 70) / 70) * 100));

  const inTune =
    readout.smoothCents !== null && Math.abs(readout.smoothCents) <= 5;
  const noteColorClass =
    readout.smoothCents === null
      ? 'text-slate-500'
      : inTune
        ? 'text-emerald-400'
        : readout.smoothCents < 0
          ? 'text-sky-400'
          : 'text-amber-400';

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 px-4 py-5">
      <div className="max-w-4xl mx-auto space-y-4">
        {/* Header */}
        <header className="flex flex-wrap items-center justify-between gap-3 bg-slate-900 border border-slate-800 rounded-2xl p-4">
          <div>
            <div className="flex items-center gap-2">
              <Activity className="w-5 h-5 text-sky-400" />
              <h1 className="text-lg font-bold tracking-tight">Tuner NG</h1>
              <span className="text-xs px-2 py-0.5 rounded-full bg-slate-800 text-sky-300 border border-slate-700 font-medium">
                {activeBackend === 'worklet' ? 'AudioWorklet' : 'AnalyserNode'}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              40–1400 Hz（5弦ベース 27 Hz〜）/ 基準差分モード（オクターブ調整・先生＆生徒ピッチ合わせ）
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex bg-slate-950 border border-slate-800 rounded-lg p-0.5">
              <button
                type="button"
                onClick={() => handleModeChange('guitar')}
                className={`px-3 py-1.5 text-xs rounded-md transition cursor-pointer ${
                  mode === 'guitar'
                    ? 'bg-slate-800 text-white font-semibold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                ギター
              </button>
              <button
                type="button"
                onClick={() => handleModeChange('bass')}
                className={`px-3 py-1.5 text-xs rounded-md transition cursor-pointer ${
                  mode === 'bass'
                    ? 'bg-slate-800 text-white font-semibold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                5弦ベース
              </button>
              <button
                type="button"
                onClick={() => handleModeChange('vocal')}
                className={`px-3 py-1.5 text-xs rounded-md transition cursor-pointer ${
                  mode === 'vocal'
                    ? 'bg-slate-800 text-white font-semibold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                ボーカル
              </button>
            </div>

            <div className="inline-flex bg-slate-950 border border-slate-800 rounded-lg p-0.5">
              <button
                type="button"
                onClick={() => handleSourceChange('mic')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-md transition cursor-pointer ${
                  sourceType === 'mic'
                    ? 'bg-slate-800 text-white font-semibold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Mic className="w-3.5 h-3.5" /> マイク
              </button>
              <button
                type="button"
                onClick={() => handleSourceChange('file')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-md transition cursor-pointer ${
                  sourceType === 'file'
                    ? 'bg-slate-800 text-white font-semibold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <FileAudio className="w-3.5 h-3.5" /> ファイル
              </button>
            </div>

            <button
              type="button"
              onClick={() => (running ? stopEngine() : startEngine())}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-bold transition cursor-pointer ${
                running
                  ? 'bg-rose-600 hover:bg-rose-500 text-white'
                  : 'bg-sky-400 hover:bg-sky-300 text-slate-950'
              }`}
            >
              {running ? (
                <>
                  <Square className="w-4 h-4 fill-current" /> 停止
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 fill-current" /> 計測開始
                </>
              )}
            </button>
          </div>
        </header>

        {/* Main Tuner Card */}
        <section className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
          {/* Reference Hold / Difference Mode Bar */}
          <div
            className={`flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl border text-xs ${
              lockedRef
                ? 'bg-indigo-950/50 border-indigo-500/60 text-indigo-100'
                : 'bg-slate-950/70 border-slate-800 text-slate-300'
            }`}
          >
            <div className="flex flex-wrap items-center gap-2">
              {lockedRef ? (
                <>
                  <Lock className="w-4 h-4 text-indigo-400" />
                  <span className="font-semibold text-indigo-300">基準差分モード:</span>
                  <span className="font-bold tabular-nums">
                    {lockedRef.noteLabel} ({lockedRef.freq.toFixed(1)} Hz)
                  </span>
                  <span className="text-indigo-300/80">を 0 ct として比較中</span>
                </>
              ) : (
                <>
                  <Unlock className="w-4 h-4 text-slate-500" />
                  <span className="text-slate-400">
                    基準比較（12Fオクターブ調整 / 先生の「あー」合わせ）:
                  </span>
                  {recentCandidate && (
                    <span className="text-sky-300 font-semibold tabular-nums">
                      捕捉可: {recentCandidate.noteLabel} ({recentCandidate.freq.toFixed(1)} Hz)
                    </span>
                  )}
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 cursor-pointer text-slate-300">
                <input
                  type="checkbox"
                  checked={ignoreOctave}
                  onChange={(e) => setIgnoreOctave(e.target.checked)}
                  className="accent-indigo-400"
                />
                <span>オクターブ不問</span>
              </label>

              <button
                type="button"
                disabled={!recentCandidate}
                onClick={lockReferenceNow}
                title="ショートカット: R キー"
                className={`px-2.5 py-1 rounded-md font-semibold border transition ${
                  recentCandidate
                    ? 'bg-indigo-600 hover:bg-indigo-500 border-indigo-400 text-white cursor-pointer'
                    : 'bg-slate-800 border-slate-700 text-slate-500 cursor-not-allowed'
                }`}
              >
                {lockedRef ? '基準を更新 (R)' : '現在値を基準にロック (R)'}
              </button>

              {lockedRef && (
                <button
                  type="button"
                  onClick={clearReference}
                  title="ショートカット: Esc キー"
                  className="px-2.5 py-1 rounded-md font-semibold bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 cursor-pointer"
                >
                  解除 (Esc)
                </button>
              )}
            </div>
          </div>

          {/* Readout */}
          <div className="flex flex-wrap items-baseline justify-center gap-6">
            <div className={`text-6xl font-black tracking-tight tabular-nums min-w-[130px] text-center ${noteColorClass}`}>
              {readout.noteLabel}
            </div>
            <div className="min-w-[240px] space-y-0.5">
              <div className="flex items-baseline gap-2">
                <div className={`text-2xl font-bold tabular-nums ${noteColorClass}`}>
                  {readout.smoothCents === null
                    ? '--- ct'
                    : `${lockedRef ? 'Δ ' : ''}${readout.smoothCents >= 0 ? '+' : ''}${readout.smoothCents.toFixed(1)} ct`}
                </div>
                {lockedRef && readout.smoothCents !== null && readout.octaveOffset !== 0 && (
                  <span className="text-xs px-1.5 py-0.5 rounded bg-indigo-900/70 text-indigo-200 border border-indigo-700 font-semibold">
                    {readout.octaveOffset > 0 ? `+${readout.octaveOffset}` : readout.octaveOffset} oct
                  </span>
                )}
              </div>

              <div className="text-sm text-slate-400 tabular-nums">
                検出: {readout.smoothFreq ? `${readout.smoothFreq.toFixed(1)} Hz` : '-- Hz'}
                {' / '}
                {lockedRef ? '基準ロック' : '基準'}:{' '}
                {readout.targetFreq ? `${readout.targetFreq.toFixed(1)} Hz` : '-- Hz'}
                {lockedRef && !ignoreOctave && readout.hzDiff !== null && (
                  <span className="ml-1.5 text-indigo-300">
                    ({readout.hzDiff >= 0 ? '+' : ''}{readout.hzDiff.toFixed(1)} Hz)
                  </span>
                )}
              </div>

              <div className="text-xs text-slate-500 tabular-nums">
                生ピッチ:{' '}
                {readout.rawCents === null
                  ? '-- ct'
                  : `${readout.rawCents >= 0 ? '+' : ''}${readout.rawCents.toFixed(1)} ct`}
                {' / '}
                信頼度: {readout.smoothCents !== null ? `${Math.round(readout.confidence * 100)}%` : '--'}
              </div>
            </div>
          </div>

          <CentsMeter smoothCents={readout.smoothCents} rawCents={readout.rawCents} />

          {/* Guitar / 5-String Bass Reference Bar */}
          {!lockedRef && (mode === 'guitar' || mode === 'bass') && (
            <div className="flex flex-wrap justify-center gap-2">
              {(mode === 'guitar' ? GUITAR_STANDARD_STRINGS : BASS_5_STRINGS).map((s) => {
                const isNearest =
                  readout.nearestMidi !== null &&
                  (mode === 'bass'
                    ? ((readout.nearestMidi % 12) + 12) % 12 === ((s.midi % 12) + 12) % 12
                    : readout.nearestMidi === s.midi);
                const isTuned = isNearest && inTune;
                const hz = midiToFreq(s.midi, a4);
                return (
                  <div
                    key={s.midi}
                    className={`px-2.5 py-1 rounded-lg border text-xs font-semibold tabular-nums transition ${
                      isTuned
                        ? 'bg-emerald-950/60 border-emerald-500 text-emerald-300'
                        : isNearest
                          ? 'bg-sky-950/60 border-sky-400 text-sky-200'
                          : 'bg-slate-950 border-slate-800 text-slate-400'
                    }`}
                  >
                    {s.label} ({hz.toFixed(1)}Hz)
                  </div>
                );
              })}
            </div>
          )}

          {/* 5-String Bass Half-Wave Rectification Harmonics Boost */}
          {mode === 'bass' && (
            <div className="flex justify-center">
              <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={rectifyBoost}
                  onChange={(e) => setRectifyBoost(e.target.checked)}
                  className="accent-sky-400"
                />
                <span>倍音ブースト（半波整流：偶次倍音 2f0 を補強して低音を見やすくする）</span>
              </label>
            </div>
          )}

          {/* Audio File Panel */}
          {sourceType === 'file' && (
            <div className="pt-3 border-t border-dashed border-slate-800 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <input
                  type="file"
                  accept="audio/*"
                  onChange={handleFilePick}
                  className="text-xs text-slate-300 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-slate-800 file:text-sky-300 hover:file:bg-slate-700 cursor-pointer"
                />
                <button
                  type="button"
                  onClick={() => setMonitorEnabled((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 hover:border-sky-400 cursor-pointer"
                >
                  {monitorEnabled ? (
                    <>
                      <Volume2 className="w-3.5 h-3.5 text-emerald-400" /> モニター ON
                    </>
                  ) : (
                    <>
                      <VolumeX className="w-3.5 h-3.5 text-slate-400" /> ミュート中
                    </>
                  )}
                </button>
              </div>
              <audio
                ref={audioElemRef}
                src={fileUrl || undefined}
                controls
                className="w-full h-9"
              />
            </div>
          )}

          <div
            className={`text-xs text-center ${
              status.error ? 'text-rose-400' : 'text-slate-400'
            }`}
          >
            {status.text}
          </div>
        </section>

        {/* Controls Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <section className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-4">
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-slate-400">A4 基準ピッチ</span>
                <span className="font-bold tabular-nums">{a4.toFixed(1)} Hz</span>
              </div>
              <input
                type="range"
                min={415}
                max={466}
                step={0.5}
                value={a4}
                onChange={(e) => setA4(Number(e.target.value))}
                className="w-full accent-sky-400"
              />
              <div className="flex flex-wrap gap-1.5">
                {[432, 440, 442, 444].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setA4(preset)}
                    className={`px-2.5 py-1 text-xs rounded-md border transition cursor-pointer ${
                      a4 === preset
                        ? 'border-sky-400 text-sky-300 bg-sky-950/40'
                        : 'border-slate-700 bg-slate-800 text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    {preset} Hz
                  </button>
                ))}
              </div>
            </div>

            <div className="border-t border-slate-800 pt-3 space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-slate-400">ビブラート抑制（表示スムージング）</span>
                <span className="font-bold tabular-nums">
                  {smoothMs === 0 ? '0 ms (OFF)' : `${smoothMs} ms`}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={400}
                step={10}
                value={smoothMs}
                onChange={(e) => setSmoothMs(Number(e.target.value))}
                className="w-full accent-sky-400"
              />
              <div className="flex flex-wrap gap-1.5">
                {[
                  { label: 'OFF (生値)', ms: 0 },
                  { label: '弱 (ギター)', ms: 70 },
                  { label: '中 (ボーカル)', ms: 180 },
                  { label: '強 (平均)', ms: 320 },
                ].map((p) => (
                  <button
                    key={p.ms}
                    type="button"
                    onClick={() => setSmoothMs(p.ms)}
                    className={`px-2.5 py-1 text-xs rounded-md border transition cursor-pointer ${
                      smoothMs === p.ms
                        ? 'border-sky-400 text-sky-300 bg-sky-950/40'
                        : 'border-slate-700 bg-slate-800 text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
          </section>

          <section className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-400">入力レベル &amp; クリップ警告</span>
                <div className="flex items-center gap-2">
                  <span className="font-bold tabular-nums text-xs">
                    {readout.rmsDb <= -95 ? '-∞ dBFS' : `${readout.rmsDb.toFixed(1)} dBFS`}
                  </span>
                  <button
                    type="button"
                    onClick={resetClip}
                    title="クリックでリセット"
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-extrabold border cursor-pointer ${
                      readout.clipped
                        ? 'bg-rose-600 text-white border-rose-300 animate-pulse'
                        : 'bg-slate-800 text-slate-400 border-slate-700'
                    }`}
                  >
                    {readout.clipped ? (
                      <>
                        <AlertTriangle className="w-3 h-3" /> CLIP!
                      </>
                    ) : (
                      'OK'
                    )}
                  </button>
                </div>
              </div>

              <div className="relative h-4 bg-slate-950 border border-slate-800 rounded-md overflow-hidden">
                <div
                  className="absolute inset-y-0 left-0 bg-gradient-to-r from-emerald-500 via-amber-400 to-rose-500 transition-[width] duration-75"
                  style={{ width: `${rmsPct}%` }}
                />
                <div
                  className="absolute inset-y-0 w-0.5 bg-sky-400/80"
                  style={{ left: `${gatePct}%` }}
                  title="ノイズゲート閾値"
                />
                <div
                  className="absolute inset-y-0 w-0.5 bg-white"
                  style={{ left: `${peakPct}%` }}
                  title="ピーク"
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-slate-400">ノイズゲート閾値</span>
                <span className="font-bold tabular-nums">{gateDb} dB</span>
              </div>
              <input
                type="range"
                min={-70}
                max={-20}
                step={1}
                value={gateDb}
                onChange={(e) => setGateDb(Number(e.target.value))}
                className="w-full accent-sky-400"
              />
            </div>

            <div className="border-t border-slate-800 pt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="inline-flex items-center gap-1.5 text-slate-400">
                <Cpu className="w-3.5 h-3.5" />
                <span>処理エンジン:</span>
                <div className="inline-flex bg-slate-950 border border-slate-800 rounded-md p-0.5">
                  <button
                    type="button"
                    onClick={() => handleBackendChange('worklet')}
                    className={`px-2 py-0.5 rounded transition cursor-pointer ${
                      backend === 'worklet'
                        ? 'bg-slate-800 text-sky-300 font-semibold'
                        : 'text-slate-400'
                    }`}
                  >
                    AudioWorklet
                  </button>
                  <button
                    type="button"
                    onClick={() => handleBackendChange('analyser')}
                    className={`px-2 py-0.5 rounded transition cursor-pointer ${
                      backend === 'analyser'
                        ? 'bg-slate-800 text-sky-300 font-semibold'
                        : 'text-slate-400'
                    }`}
                  >
                    AnalyserNode
                  </button>
                </div>
              </div>
              <div className="text-slate-400 tabular-nums">
                SR: <strong className="text-slate-200">{sampleRate ? `${sampleRate} Hz` : '--'}</strong>
              </div>
            </div>
          </section>
        </div>

        {/* Pitch History Timeline */}
        <section className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <RotateCcw className="w-3.5 h-3.5 text-slate-500" />
              {lockedRef
                ? `直近約6秒の基準比較推移（0 ct = ${lockedRef.noteLabel} ${lockedRef.freq.toFixed(1)} Hz）`
                : '直近約6秒のピッチ推移（セント偏差）'}
            </span>
            <div className="flex items-center gap-4">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-sky-400/70 inline-block" />
                生ピッチ
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" />
                平滑化（ビブラート抑制）
              </span>
            </div>
          </div>
          <PitchHistory history={history} nowMs={readout.nowMs} />
        </section>

        <footer className="text-center text-xs text-slate-500 pt-1">
          Tuner NG • Build: {__BUILD_DATE__}
        </footer>
      </div>
    </div>
  );
}

export default App;
