// src/audio/pitchYin.ts
export interface PitchResult {
  freq: number;
  confidence: number;
}

function runYIN(
  src: Float32Array,
  effRate: number,
  winLen: number,
  minFreq: number,
  maxFreq: number,
  threshold: number,
  diffScratch?: Float32Array
): PitchResult | null {
  const minTau = Math.max(2, Math.floor(effRate / maxFreq));
  const maxTau = Math.min(src.length - winLen - 2, Math.floor(effRate / minFreq));
  if (maxTau <= minTau + 2) return null;

  const diff =
    diffScratch && diffScratch.length >= maxTau + 2
      ? diffScratch
      : new Float32Array(maxTau + 2);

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
    if (diff[tau] < threshold) {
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

export function detectPitchYIN(
  buffer: Float32Array,
  sampleRate: number,
  minFreq: number,
  maxFreq: number,
  threshold: number,
  diffScratch?: Float32Array,
  rectifyBoost = false
): PitchResult | null {
  if (minFreq < 50) {
    const dsLen = buffer.length >> 1;
    const ds = new Float32Array(dsLen);
    for (let i = 0; i < dsLen; i++) {
      let v = 0.5 * (buffer[2 * i] + buffer[2 * i + 1]);
      if (rectifyBoost) v = v > 0 ? v : 0;
      ds[i] = v;
    }
    return runYIN(ds, sampleRate * 0.5, 1024, minFreq, maxFreq, threshold, diffScratch);
  }

  return runYIN(buffer, sampleRate, Math.min(buffer.length >> 1, 1400), minFreq, maxFreq, threshold, diffScratch);
}
