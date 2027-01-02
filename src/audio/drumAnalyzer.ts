// src/audio/drumAnalyzer.ts
export type DrumPresetId = 'wide' | 'snare';

export interface DrumPreset {
  id: DrumPresetId;
  minFreq: number;
  maxFreq: number;
  attackSkipMs: number;
  lowFreqPriority: boolean;
}

export const DRUM_PRESETS: DrumPreset[] = [
  { id: 'wide', minFreq: 25, maxFreq: 1000, attackSkipMs: 18, lowFreqPriority: true },
  { id: 'snare', minFreq: 110, maxFreq: 650, attackSkipMs: 15, lowFreqPriority: false },
];

export interface DrumPeak {
  freq: number;
  dbRel: number;
}

export interface DrumAnalysisResult {
  peakFreq: number;
  peaks: DrumPeak[];
  score: number;
  purityScore: number;
  smoothnessScore: number;
  fundamentalRatio: number; // 0 - 100% energy in fundamental vs upper overtones
  chokedHint: boolean;      // true when overtones dominate (>85Hz to avoid mic low-cut false positive)
  activeMs: number;
  spectrumBins: Float32Array;
  binHz: number;
  viewMaxHz: number;
  coreLowHz: number;
  coreHighHz: number;
}

const FFT_N = 32768;

const bitRev = new Int32Array(FFT_N);
const cosTab = new Float64Array(FFT_N >> 1);
const sinTab = new Float64Array(FFT_N >> 1);
{
  let j = 0;
  for (let i = 0; i < FFT_N; i++) {
    bitRev[i] = j;
    let bit = FFT_N >> 1;
    while (j & bit) {
      j ^= bit;
      bit >>= 1;
    }
    j |= bit;
  }
  const half = FFT_N >> 1;
  for (let k = 0; k < half; k++) {
    const a = (-2 * Math.PI * k) / FFT_N;
    cosTab[k] = Math.cos(a);
    sinTab[k] = Math.sin(a);
  }
}

const reBuf = new Float64Array(FFT_N);
const imBuf = new Float64Array(FFT_N);

function fft32768(re: Float64Array, im: Float64Array) {
  for (let i = 0; i < FFT_N; i++) {
    const j = bitRev[i];
    if (i < j) {
      const tr = re[i];
      re[i] = re[j];
      re[j] = tr;
      const ti = im[i];
      im[i] = im[j];
      im[j] = ti;
    }
  }
  for (let size = 2; size <= FFT_N; size <<= 1) {
    const half = size >> 1;
    const step = FFT_N / size;
    for (let start = 0; start < FFT_N; start += size) {
      for (let k = 0; k < half; k++) {
        const idx = k * step;
        const wr = cosTab[idx];
        const wi = sinTab[idx];
        const even = start + k;
        const odd = even + half;
        const tr = wr * re[odd] - wi * im[odd];
        const ti = wr * im[odd] + wi * re[odd];
        re[odd] = re[even] - tr;
        im[odd] = im[even] - ti;
        re[even] = re[even] + tr;
        im[even] = im[even] + ti;
      }
    }
  }
}

function parabolicPeakBin(logMag: Float64Array, bin: number, maxValidBin: number): number {
  if (bin <= 1 || bin >= maxValidBin - 1) return bin;
  const y0 = logMag[bin - 1];
  const y1 = logMag[bin];
  const y2 = logMag[bin + 1];
  const denom = 2 * (y0 - 2 * y1 + y2);
  if (denom < -1e-12) {
    return bin + Math.max(-0.5, Math.min(0.5, (y0 - y2) / denom));
  }
  return bin;
}

export function analyzeDrumHit(
  samples: Float32Array,
  sampleRate: number,
  minFreq: number,
  maxFreq: number,
  lowFreqPriority = true
): DrumAnalysisResult | null {
  if (samples.length < 1024) return null;

  // 1. 10ms RMS envelope for silent tail trimming
  const frameLen = Math.max(128, Math.round(sampleRate * 0.01));
  const numFrames = Math.floor(samples.length / frameLen);
  const env: number[] = [];
  let maxEnv = 0;

  for (let f = 0; f < numFrames; f++) {
    let sumSq = 0;
    const start = f * frameLen;
    for (let i = 0; i < frameLen; i++) {
      const v = samples[start + i];
      sumSq += v * v;
    }
    const rms = Math.sqrt(sumSq / frameLen);
    env.push(rms);
    if (rms > maxEnv) maxEnv = rms;
  }

  if (maxEnv < 1e-5) return null;

  const minFrames = Math.max(4, Math.ceil(0.07 / 0.01));
  let lastActiveFrame = minFrames - 1;
  const tailCutoff = maxEnv * 0.0316;
  for (let f = minFrames; f < numFrames; f++) {
    if (env[f] >= tailCutoff) {
      lastActiveFrame = f;
    }
  }
  const activeLen = Math.min(samples.length, (lastActiveFrame + 1) * frameLen);
  const activeMs = (activeLen / sampleRate) * 1000;

  // 2. DC removal + Hann window over activeLen + zero-pad to 32768
  let mean = 0;
  for (let i = 0; i < activeLen; i++) mean += samples[i];
  mean /= activeLen;

  reBuf.fill(0);
  imBuf.fill(0);
  const denomW = Math.max(1, activeLen - 1);
  for (let i = 0; i < activeLen; i++) {
    const hann = 0.5 * (1 - Math.cos((2 * Math.PI * i) / denomW));
    reBuf[i] = (samples[i] - mean) * hann;
  }

  fft32768(reBuf, imBuf);

  const binHz = sampleRate / FFT_N;
  const minBin = Math.max(2, Math.floor(minFreq / binHz));
  const maxBin = Math.min((FFT_N >> 1) - 3, Math.ceil(maxFreq / binHz));
  if (maxBin <= minBin + 2) return null;

  const viewMaxHz = Math.min(sampleRate * 0.45, Math.max(maxFreq * 1.15, 700));
  const analysisMaxHz = Math.min(sampleRate * 0.45, Math.max(viewMaxHz, 2200));
  const viewBins = Math.min((FFT_N >> 1) - 1, Math.ceil(viewMaxHz / binHz));
  const analysisBins = Math.min((FFT_N >> 1) - 1, Math.ceil(analysisMaxHz / binHz));

  const powSpec = new Float64Array(analysisBins + 1);
  const logMag = new Float64Array(analysisBins + 1);
  for (let k = 0; k <= analysisBins; k++) {
    const p = reBuf[k] * reBuf[k] + imBuf[k] * imBuf[k];
    powSpec[k] = p;
    logMag[k] = 0.5 * Math.log(p + 1e-24);
  }

  // 3. Find global max peak in [minBin, maxBin]
  let maxPeakBin = minBin;
  let maxPeakPow = -1;
  for (let k = minBin; k <= maxBin; k++) {
    if (powSpec[k] > maxPeakPow) {
      maxPeakPow = powSpec[k];
      maxPeakBin = k;
    }
  }
  if (maxPeakPow <= 0) return null;

  // 4. Collect prominent local maxima within -16 dB of maxPeakPow
  const minCandPow = maxPeakPow * Math.pow(10, -16 / 10);
  const prominentPeaks: { bin: number; freq: number; pow: number }[] = [];

  for (let k = minBin; k <= maxBin; k++) {
    const p = powSpec[k];
    if (p < minCandPow) continue;
    if (p < powSpec[k - 1] || p < powSpec[k + 1]) continue;

    // Topographic prominence check: must rise >= 4.5 dB above surrounding valleys
    const spanBins = Math.ceil(Math.max(20, k * binHz * 0.35) / binHz);
    let leftMin = p;
    for (let j = k - 1; j >= Math.max(1, k - spanBins); j--) {
      if (powSpec[j] > p) break;
      if (powSpec[j] < leftMin) leftMin = powSpec[j];
    }
    let rightMin = p;
    for (let j = k + 1; j <= Math.min(analysisBins, k + spanBins); j++) {
      if (powSpec[j] > p) break;
      if (powSpec[j] < rightMin) rightMin = powSpec[j];
    }
    const valley = Math.max(leftMin, rightMin);
    const prominenceDb = 10 * Math.log10(Math.max(p / Math.max(valley, 1e-24), 1));

    if (prominenceDb >= 4.5 || k === maxPeakBin) {
      const b = parabolicPeakBin(logMag, k, analysisBins);
      prominentPeaks.push({ bin: k, freq: b * binHz, pow: p });
    }
  }

  // Pick primary peak: lowest prominent peak if lowFreqPriority, else tallest peak
  let chosen = prominentPeaks[0];
  if (!chosen) {
    const b = parabolicPeakBin(logMag, maxPeakBin, analysisBins);
    chosen = { bin: maxPeakBin, freq: b * binHz, pow: maxPeakPow };
  } else if (!lowFreqPriority) {
    chosen = prominentPeaks.reduce((a, b) => (b.pow > a.pow ? b : a), prominentPeaks[0]);
  } else {
    // Low-frequency priority: first distinct peak in ascending frequency order
    prominentPeaks.sort((a, b) => a.freq - b.freq);
    chosen = prominentPeaks[0];
  }

  const peakFreq = chosen.freq;
  const peakPow = chosen.pow;

  // Build peak summary list (chosen first, then other peaks sorted by power)
  const others = prominentPeaks
    .filter((p) => Math.abs(p.freq - peakFreq) >= Math.max(8, peakFreq * 0.12))
    .sort((a, b) => b.pow - a.pow);

  const peaks: DrumPeak[] = [{ freq: peakFreq, dbRel: 10 * Math.log10(peakPow / maxPeakPow) }];
  for (const cand of others) {
    const tooClose = peaks.some((p) => Math.abs(p.freq - cand.freq) < Math.max(10, p.freq * 0.12));
    if (!tooClose) {
      peaks.push({
        freq: cand.freq,
        dbRel: 10 * Math.log10(Math.max(cand.pow / maxPeakPow, 1e-12)),
      });
      if (peaks.length >= 4) break;
    }
  }

  // 5. Tuning Cleanliness Score (0 - 100)
  const coreHalfHz = Math.max(peakFreq * 0.055, 2.2 * (sampleRate / activeLen));
  const coreLowHz = Math.max(minFreq * 0.85, peakFreq - coreHalfHz);
  const coreHighHz = Math.min(viewMaxHz, peakFreq + coreHalfHz);

  const neighLowHz = Math.max(15, peakFreq * 0.7);
  const neighHighHz = Math.min(analysisMaxHz, peakFreq * 1.42);

  const cLoBin = Math.max(1, Math.floor(coreLowHz / binHz));
  const cHiBin = Math.min(analysisBins, Math.ceil(coreHighHz / binHz));
  const nLoBin = Math.max(1, Math.floor(neighLowHz / binHz));
  const nHiBin = Math.min(analysisBins, Math.ceil(neighHighHz / binHz));

  let coreEnergy = 0;
  let neighEnergy = 0;
  for (let k = nLoBin; k <= nHiBin; k++) {
    const p = powSpec[k];
    neighEnergy += p;
    if (k >= cLoBin && k <= cHiBin) {
      coreEnergy += p;
    }
  }
  const purityRatio = neighEnergy > 0 ? coreEnergy / neighEnergy : 0;
  const purityScore = Math.max(0, Math.min(100, ((purityRatio - 0.35) / 0.59) * 100));

  let bounceSum = 0;
  let envSum = 0;
  const activeEndFrame = Math.min(env.length - 1, lastActiveFrame);
  for (let f = 0; f < activeEndFrame; f++) {
    envSum += env[f];
    const diff = env[f + 1] - env[f];
    if (diff > 0) bounceSum += diff;
  }
  const wobbleRatio = envSum > 0 ? bounceSum / envSum : 0;
  const smoothnessScore = Math.max(0, Math.min(100, (1 - wobbleRatio / 0.22) * 100));
  const score = Math.round(0.6 * purityScore + 0.4 * smoothnessScore);

  // 6. Fundamental vs Overtone Ratio (Over-tension / choked indicator)
  const overLowBin = Math.min(analysisBins, Math.ceil((peakFreq * 1.42) / binHz));
  const overHighBin = Math.min(analysisBins, Math.floor(Math.min(analysisMaxHz, peakFreq * 4.5) / binHz));
  let overEnergy = 0;
  for (let k = overLowBin; k <= overHighBin; k++) {
    overEnergy += powSpec[k];
  }
  const fundamentalRatio =
    neighEnergy + overEnergy > 0
      ? Math.round((neighEnergy / (neighEnergy + overEnergy)) * 100)
      : 100;
  const chokedHint = peakFreq >= 85 && fundamentalRatio < 32;

  // View spectrum normalized to max peak in view range
  let viewMaxPow = maxPeakPow;
  for (let k = 1; k <= viewBins; k++) {
    if (powSpec[k] > viewMaxPow) viewMaxPow = powSpec[k];
  }
  const spectrumBins = new Float32Array(viewBins + 1);
  for (let k = 0; k <= viewBins; k++) {
    const db = 10 * Math.log10(Math.max(powSpec[k] / viewMaxPow, 1e-6));
    spectrumBins[k] = Math.max(-60, Math.min(0, db));
  }

  return {
    peakFreq,
    peaks,
    score,
    purityScore: Math.round(purityScore),
    smoothnessScore: Math.round(smoothnessScore),
    fundamentalRatio,
    chokedHint,
    activeMs,
    spectrumBins,
    binHz,
    viewMaxHz,
    coreLowHz,
    coreHighHz,
  };
}
