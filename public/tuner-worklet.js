// public/tuner-worklet.js
class TunerWorkletProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.fftSize = 4096;
    this.hopSize = 1024;
    this.ring = new Float32Array(this.fftSize);
    this.workBuf = new Float32Array(this.fftSize);
    this.dsBuf = new Float32Array(this.fftSize >> 1);
    this.yinDiff = new Float32Array(this.fftSize >> 1);
    this.writeIdx = 0;
    this.hopCount = 0;
    this.filled = false;

    this.hopSumSq = 0;
    this.hopPeak = 0;
    this.hopSamples = 0;

    // Mode: 'pitch' | 'drum'
    this.mode = 'pitch';
    this.minFreq = 50;
    this.maxFreq = 1400;
    this.yinThreshold = 0.14;
    this.gateDb = -50;
    this.rectifyBoost = false;

    // Drum capture state
    this.drumTriggerDb = -28;
    this.attackSkipMs = 18;
    this.captureMs = 250;
    this.drumState = 'IDLE'; // 'IDLE' | 'SKIP' | 'CAPTURE' | 'COOLDOWN'
    this.skipRemain = 0;
    this.captureLen = 0;
    this.captureIdx = 0;
    this.captureBuf = null;
    this.cooldownRemain = 0;
    this.drumHitPeak = 0;

    this.port.onmessage = (e) => {
      const msg = e.data;
      if (!msg || msg.type !== 'config') return;
      if (msg.mode === 'pitch' || msg.mode === 'drum') {
        if (this.mode !== msg.mode) {
          this.mode = msg.mode;
          this.drumState = 'IDLE';
        }
      }
      if (typeof msg.minFreq === 'number') this.minFreq = msg.minFreq;
      if (typeof msg.maxFreq === 'number') this.maxFreq = msg.maxFreq;
      if (typeof msg.yinThreshold === 'number') this.yinThreshold = msg.yinThreshold;
      if (typeof msg.gateDb === 'number') this.gateDb = msg.gateDb;
      if (typeof msg.rectifyBoost === 'boolean') this.rectifyBoost = msg.rectifyBoost;
      if (typeof msg.drumTriggerDb === 'number') this.drumTriggerDb = msg.drumTriggerDb;
      if (typeof msg.attackSkipMs === 'number') this.attackSkipMs = msg.attackSkipMs;
      if (typeof msg.captureMs === 'number') this.captureMs = msg.captureMs;
    };
  }

  runYIN(src, effRate, winLen) {
    const minTau = Math.max(2, Math.floor(effRate / this.maxFreq));
    const maxTau = Math.min(src.length - winLen - 2, Math.floor(effRate / this.minFreq));
    if (maxTau <= minTau + 2) return null;

    const diff = this.yinDiff;
    diff[0] = 1;
    let runningSum = 0;

    for (let tau = 1; tau <= maxTau; tau++) {
      let sum = 0;
      for (let j = 0; j < winLen; j++) {
        const d = src[j] - src[j + tau];
        sum += d * d;
      }
      runningSum += sum;
      diff[tau] = runningSum > 0 ? (sum * tau) / runningSum : 1;
    }

    let tauEst = -1;
    for (let tau = minTau; tau < maxTau; tau++) {
      if (diff[tau] < this.yinThreshold) {
        while (tau + 1 < maxTau && diff[tau + 1] < diff[tau]) {
          tau++;
        }
        tauEst = tau;
        break;
      }
    }

    if (tauEst === -1) {
      let minVal = 1;
      let minIdx = -1;
      for (let tau = minTau; tau < maxTau; tau++) {
        if (diff[tau] < minVal) {
          minVal = diff[tau];
          minIdx = tau;
        }
      }
      if (minIdx !== -1 && minVal < 0.25) {
        tauEst = minIdx;
      } else {
        return null;
      }
    }

    const confidence = Math.max(0, Math.min(1, 1 - diff[tauEst]));
    let betterTau = tauEst;
    if (tauEst > 1 && tauEst < maxTau - 1) {
      const s0 = diff[tauEst - 1];
      const s1 = diff[tauEst];
      const s2 = diff[tauEst + 1];
      const denom = 2 * (s0 - 2 * s1 + s2);
      if (denom > 1e-9) {
        const shift = Math.max(-0.5, Math.min(0.5, (s0 - s2) / denom));
        betterTau = tauEst + shift;
      }
    }

    return {
      freq: effRate / betterTau,
      confidence,
    };
  }

  detectYIN(buffer) {
    if (this.minFreq < 50) {
      const dsLen = buffer.length >> 1;
      const ds = this.dsBuf;
      const boost = this.rectifyBoost;
      for (let i = 0; i < dsLen; i++) {
        let v = 0.5 * (buffer[2 * i] + buffer[2 * i + 1]);
        if (boost) v = v > 0 ? v : 0;
        ds[i] = v;
      }
      return this.runYIN(ds, sampleRate * 0.5, 1024);
    }

    return this.runYIN(buffer, sampleRate, 1400);
  }

  process(inputs) {
    const input = inputs[0];
    if (!input || input.length === 0 || !input[0]) return true;

    const ch0 = input[0];
    const ch1 = input.length > 1 ? input[1] : null;
    const len = ch0.length;
    const triggerAmp = Math.pow(10, this.drumTriggerDb / 20);

    for (let i = 0; i < len; i++) {
      const s0 = ch0[i];
      const s = ch1 ? 0.5 * (s0 + ch1[i]) : s0;

      const abs0 = s0 < 0 ? -s0 : s0;
      if (abs0 > this.hopPeak) this.hopPeak = abs0;
      if (ch1) {
        const abs1 = ch1[i] < 0 ? -ch1[i] : ch1[i];
        if (abs1 > this.hopPeak) this.hopPeak = abs1;
      }

      this.hopSumSq += s * s;
      this.hopSamples++;

      if (this.mode === 'drum') {
        const absS = s < 0 ? -s : s;

        if (this.drumState === 'IDLE') {
          if (absS >= triggerAmp) {
            this.drumHitPeak = absS;
            this.skipRemain = Math.max(0, Math.round((sampleRate * this.attackSkipMs) / 1000));
            this.captureLen = Math.min(
              16384,
              Math.max(2048, Math.round((sampleRate * this.captureMs) / 1000))
            );
            this.captureBuf = new Float32Array(this.captureLen);
            this.captureIdx = 0;
            this.drumState = this.skipRemain > 0 ? 'SKIP' : 'CAPTURE';
            this.port.postMessage({ type: 'drum-trigger' });
          }
        } else if (this.drumState === 'SKIP') {
          if (absS > this.drumHitPeak) this.drumHitPeak = absS;
          this.skipRemain--;
          if (this.skipRemain <= 0) {
            this.drumState = 'CAPTURE';
          }
        } else if (this.drumState === 'CAPTURE') {
          if (absS > this.drumHitPeak) this.drumHitPeak = absS;
          this.captureBuf[this.captureIdx++] = s;
          if (this.captureIdx >= this.captureLen) {
            const buf = this.captureBuf;
            this.captureBuf = null;
            const hitPeakDb = 20 * Math.log10(Math.max(this.drumHitPeak, 1e-6));
            const clipped = this.drumHitPeak >= 0.985;
            this.port.postMessage(
              {
                type: 'drum-capture',
                samples: buf,
                sampleRate,
                hitPeakDb,
                clipped,
              },
              [buf.buffer]
            );
            this.cooldownRemain = Math.round(sampleRate * 0.16);
            this.drumState = 'COOLDOWN';
          }
        } else if (this.drumState === 'COOLDOWN') {
          this.cooldownRemain--;
          if (this.cooldownRemain <= 0) {
            this.drumState = 'IDLE';
          }
        }
      } else {
        this.ring[this.writeIdx] = s;
        this.writeIdx++;
        if (this.writeIdx >= this.fftSize) {
          this.writeIdx = 0;
          this.filled = true;
        }
      }

      this.hopCount++;
      if (this.hopCount >= this.hopSize) {
        this.hopCount = 0;

        const rms = Math.sqrt(this.hopSumSq / Math.max(1, this.hopSamples));
        const rmsDb = 20 * Math.log10(Math.max(rms, 1e-6));
        const peakDb = 20 * Math.log10(Math.max(this.hopPeak, 1e-6));
        const clipped = this.hopPeak >= 0.985;

        let freq = null;
        let confidence = 0;

        if (this.mode === 'pitch' && this.filled && rmsDb >= this.gateDb) {
          const tailLen = this.fftSize - this.writeIdx;
          this.workBuf.set(this.ring.subarray(this.writeIdx), 0);
          this.workBuf.set(this.ring.subarray(0, this.writeIdx), tailLen);
          const res = this.detectYIN(this.workBuf);
          if (res) {
            freq = res.freq;
            confidence = res.confidence;
          }
        }

        this.port.postMessage({
          type: 'frame',
          rmsDb,
          peakDb,
          clipped,
          freq,
          confidence,
          sampleRate,
        });

        this.hopSumSq = 0;
        this.hopPeak = 0;
        this.hopSamples = 0;
      }
    }

    return true;
  }
}

registerProcessor('tuner-worklet-processor', TunerWorkletProcessor);
