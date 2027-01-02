// src/audio/audioEngine.ts
import { detectPitchYIN } from './pitchYin';

export type EngineBackend = 'worklet' | 'analyser';
export type InputSourceType = 'mic' | 'file';

export interface TunerFrame {
  rmsDb: number;
  peakDb: number;
  clipped: boolean;
  freq: number | null;
  confidence: number;
  sampleRate: number;
}

export interface DrumCaptureEvent {
  samples: Float32Array;
  sampleRate: number;
  hitPeakDb: number;
  clipped: boolean;
}

export interface TunerEngineConfig {
  mode: 'pitch' | 'drum';
  minFreq: number;
  maxFreq: number;
  yinThreshold: number;
  gateDb: number;
  rectifyBoost: boolean;
  drumTriggerDb: number;
  attackSkipMs: number;
  captureMs: number;
}

const FFT_SIZE = 4096;

export class TunerAudioEngine {
  private audioCtx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private workletNode: AudioWorkletNode | null = null;
  private workletLoaded = false;
  private silentSink: GainNode | null = null;
  private monitorGain: GainNode | null = null;

  private micStream: MediaStream | null = null;
  private micSource: MediaStreamAudioSourceNode | null = null;
  private mediaElementSources = new WeakMap<HTMLMediaElement, MediaElementAudioSourceNode>();
  private activeFileSource: MediaElementAudioSourceNode | null = null;

  private rafId: number | null = null;
  private timeData = new Float32Array(FFT_SIZE);
  private yinScratch = new Float32Array(FFT_SIZE >> 1);

  private running = false;
  private activeBackend: EngineBackend = 'worklet';
  private config: TunerEngineConfig = {
    mode: 'pitch',
    minFreq: 50,
    maxFreq: 1400,
    yinThreshold: 0.14,
    gateDb: -50,
    rectifyBoost: false,
    drumTriggerDb: -28,
    attackSkipMs: 18,
    captureMs: 250,
  };

  private onFrameCallback: ((frame: TunerFrame) => void) | null = null;
  private onDrumTriggerCallback: (() => void) | null = null;
  private onDrumCaptureCallback: ((ev: DrumCaptureEvent) => void) | null = null;

  setOnFrame(cb: (frame: TunerFrame) => void) {
    this.onFrameCallback = cb;
  }

  setOnDrumEvents(
    onTrigger: () => void,
    onCapture: (ev: DrumCaptureEvent) => void
  ) {
    this.onDrumTriggerCallback = onTrigger;
    this.onDrumCaptureCallback = onCapture;
  }

  updateConfig(partial: Partial<TunerEngineConfig>) {
    this.config = { ...this.config, ...partial };
    if (this.workletNode) {
      this.workletNode.port.postMessage({
        type: 'config',
        ...this.config,
      });
    }
  }

  setMonitorEnabled(enabled: boolean) {
    if (this.monitorGain && this.audioCtx) {
      this.monitorGain.gain.setTargetAtTime(
        enabled ? 1 : 0,
        this.audioCtx.currentTime,
        0.02
      );
    }
  }

  getActiveBackend(): EngineBackend {
    return this.activeBackend;
  }

  getSampleRate(): number | null {
    return this.audioCtx ? this.audioCtx.sampleRate : null;
  }

  private async ensureContext(preferredBackend: EngineBackend) {
    if (!this.audioCtx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      this.audioCtx = new AC();

      this.analyser = this.audioCtx.createAnalyser();
      this.analyser.fftSize = FFT_SIZE;
      this.analyser.smoothingTimeConstant = 0;

      this.monitorGain = this.audioCtx.createGain();
      this.monitorGain.gain.value = 1;
      this.monitorGain.connect(this.audioCtx.destination);

      this.silentSink = this.audioCtx.createGain();
      this.silentSink.gain.value = 0;
      this.silentSink.connect(this.audioCtx.destination);
    }

    if (this.audioCtx.state === 'suspended') {
      await this.audioCtx.resume();
    }

    // Drum mode always requires AudioWorklet for sample-accurate transient capture
    const targetBackend: EngineBackend =
      this.config.mode === 'drum' ? 'worklet' : preferredBackend;

    if (targetBackend === 'worklet') {
      try {
        if (!this.workletLoaded) {
          await this.audioCtx.audioWorklet.addModule('./tuner-worklet.js');
          this.workletLoaded = true;
        }
        if (!this.workletNode) {
          this.workletNode = new AudioWorkletNode(
            this.audioCtx,
            'tuner-worklet-processor',
            { numberOfInputs: 1, numberOfOutputs: 1 }
          );
          this.workletNode.connect(this.silentSink!);
          this.workletNode.port.onmessage = (e) => {
            if (!this.running || this.activeBackend !== 'worklet') return;
            const msg = e.data;
            if (!msg) return;
            if (msg.type === 'frame' && this.onFrameCallback) {
              this.onFrameCallback(msg as TunerFrame);
            } else if (msg.type === 'drum-trigger' && this.onDrumTriggerCallback) {
              this.onDrumTriggerCallback();
            } else if (msg.type === 'drum-capture' && this.onDrumCaptureCallback) {
              this.onDrumCaptureCallback(msg as DrumCaptureEvent);
            }
          };
        }
        this.workletNode.port.postMessage({ type: 'config', ...this.config });
        this.activeBackend = 'worklet';
      } catch (err) {
        if (this.config.mode === 'drum') {
          throw new Error('ERR_DRUM_NEEDS_WORKLET');
        }
        console.warn('AudioWorklet fallback to AnalyserNode:', err);
        this.activeBackend = 'analyser';
      }
    } else {
      this.activeBackend = 'analyser';
    }
  }

  async start(options: {
    sourceType: InputSourceType;
    backend: EngineBackend;
    audioElement: HTMLMediaElement | null;
    monitorEnabled: boolean;
  }): Promise<{ activeBackend: EngineBackend; sampleRate: number }> {
    await this.ensureContext(options.backend);
    this.disconnectSources();

    const ctx = this.audioCtx!;
    this.setMonitorEnabled(options.monitorEnabled);

    if (options.sourceType === 'mic') {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('ERR_NO_MIC');
      }
      this.micStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
      });
      this.micSource = ctx.createMediaStreamSource(this.micStream);
      this.connectNode(this.micSource);
    } else {
      if (!options.audioElement) {
        throw new Error('ERR_NO_AUDIO_ELEM');
      }
      let elemSource = this.mediaElementSources.get(options.audioElement);
      if (!elemSource) {
        elemSource = ctx.createMediaElementSource(options.audioElement);
        this.mediaElementSources.set(options.audioElement, elemSource);
      }
      this.activeFileSource = elemSource;
      this.connectNode(elemSource);
      elemSource.connect(this.monitorGain!);
    }

    this.running = true;
    if (this.activeBackend === 'analyser') {
      this.startAnalyserLoop();
    }

    return {
      activeBackend: this.activeBackend,
      sampleRate: ctx.sampleRate,
    };
  }

  private connectNode(source: AudioNode) {
    if (this.analyser) source.connect(this.analyser);
    if (this.activeBackend === 'worklet' && this.workletNode) {
      source.connect(this.workletNode);
    }
  }

  private startAnalyserLoop() {
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    const tick = () => {
      if (!this.running || this.activeBackend !== 'analyser' || !this.analyser || !this.audioCtx) {
        return;
      }
      this.rafId = requestAnimationFrame(tick);

      this.analyser.getFloatTimeDomainData(this.timeData);
      let sumSq = 0;
      let peak = 0;
      for (let i = 0; i < this.timeData.length; i++) {
        const v = this.timeData[i];
        const av = v < 0 ? -v : v;
        if (av > peak) peak = av;
        sumSq += v * v;
      }
      const rms = Math.sqrt(sumSq / this.timeData.length);
      const rmsDb = 20 * Math.log10(Math.max(rms, 1e-6));
      const peakDb = 20 * Math.log10(Math.max(peak, 1e-6));
      const clipped = peak >= 0.985;

      let freq: number | null = null;
      let confidence = 0;
      if (rmsDb >= this.config.gateDb) {
        const res = detectPitchYIN(
          this.timeData,
          this.audioCtx.sampleRate,
          this.config.minFreq,
          this.config.maxFreq,
          this.config.yinThreshold,
          this.yinScratch,
          this.config.rectifyBoost
        );
        if (res) {
          freq = res.freq;
          confidence = res.confidence;
        }
      }

      if (this.onFrameCallback) {
        this.onFrameCallback({
          rmsDb,
          peakDb,
          clipped,
          freq,
          confidence,
          sampleRate: this.audioCtx.sampleRate,
        });
      }
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private disconnectSources() {
    if (this.micSource) {
      try {
        this.micSource.disconnect();
      } catch {
        // ignore
      }
      this.micSource = null;
    }
    if (this.micStream) {
      this.micStream.getTracks().forEach((t) => t.stop());
      this.micStream = null;
    }
    if (this.activeFileSource) {
      try {
        this.activeFileSource.disconnect();
      } catch {
        // ignore
      }
      this.activeFileSource = null;
    }
  }

  stop() {
    this.running = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.disconnectSources();
  }
}
