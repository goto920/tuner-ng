// src/audio/noteMath.ts
export const NOTE_NAMES = [
  'C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B',
] as const;

export interface GuitarStringRef {
  label: string;
  midi: number;
}

export const GUITAR_STANDARD_STRINGS: GuitarStringRef[] = [
  { label: '6E', midi: 40 },
  { label: '5A', midi: 45 },
  { label: '4D', midi: 50 },
  { label: '3G', midi: 55 },
  { label: '2B', midi: 59 },
  { label: '1E', midi: 64 },
];

export const BASS_5_STRINGS: GuitarStringRef[] = [
  { label: '5B', midi: 23 },
  { label: '4E', midi: 28 },
  { label: '3A', midi: 33 },
  { label: '2D', midi: 38 },
  { label: '1G', midi: 43 },
];

export interface HistoryPoint {
  t: number;
  rawCt: number | null;
  smoothCt: number | null;
}

export interface DiffResult {
  cents: number;
  hzDiff: number;
  octaveOffset: number;
}

export function freqToMidiFloat(freq: number, a4Hz: number): number {
  return 69 + 12 * Math.log2(freq / a4Hz);
}

export function midiToFreq(midi: number, a4Hz: number): number {
  return a4Hz * Math.pow(2, (midi - 69) / 12);
}

export function midiToNoteLabel(midiInt: number): string {
  const name = NOTE_NAMES[((midiInt % 12) + 12) % 12];
  const octave = Math.floor(midiInt / 12) - 1;
  return `${name}${octave}`;
}

export function median3(arr: number[]): number {
  if (arr.length < 3) return arr[arr.length - 1];
  const a = arr[arr.length - 3];
  const b = arr[arr.length - 2];
  const c = arr[arr.length - 1];
  return Math.max(Math.min(a, b), Math.min(Math.max(a, b), c));
}

export function computePitchDifference(
  curFreq: number,
  refFreq: number,
  ignoreOctave: boolean
): DiffResult {
  const absCents = 1200 * Math.log2(curFreq / refFreq);
  const hzDiff = curFreq - refFreq;
  if (!ignoreOctave) {
    return { cents: absCents, hzDiff, octaveOffset: 0 };
  }
  const wrapped = ((((absCents + 600) % 1200) + 1200) % 1200) - 600;
  const octaveOffset = Math.round((absCents - wrapped) / 1200);
  return { cents: wrapped, hzDiff, octaveOffset };
}
