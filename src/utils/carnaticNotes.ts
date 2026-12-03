export interface SwaraDefinition {
  semitone: number;
  label: string;
  short: string;
  fullName: string;
  altLabel?: string;
}

export const CARNATIC_SWARAS: SwaraDefinition[] = [
  { semitone: 0, label: 'Sa', short: 'S', fullName: 'Shadjam' },
  { semitone: 1, label: 'Ri₁', short: 'R₁', fullName: 'Shuddha Rishabham' },
  {
    semitone: 2,
    label: 'Ri₂',
    short: 'R₂',
    fullName: 'Chatushruti Rishabham',
    altLabel: 'Ga₁',
  },
  {
    semitone: 3,
    label: 'Ga₂',
    short: 'G₂',
    fullName: 'Sadharana Gandharam',
    altLabel: 'Ri₃',
  },
  { semitone: 4, label: 'Ga₃', short: 'G₃', fullName: 'Antara Gandharam' },
  { semitone: 5, label: 'Ma₁', short: 'M₁', fullName: 'Shuddha Madhyamam' },
  { semitone: 6, label: 'Ma₂', short: 'M₂', fullName: 'Prati Madhyamam' },
  { semitone: 7, label: 'Pa', short: 'P', fullName: 'Panchamam' },
  { semitone: 8, label: 'Da₁', short: 'D₁', fullName: 'Shuddha Dhaivatam' },
  {
    semitone: 9,
    label: 'Da₂',
    short: 'D₂',
    fullName: 'Chatushruti Dhaivatam',
    altLabel: 'Ni₁',
  },
  {
    semitone: 10,
    label: 'Ni₂',
    short: 'N₂',
    fullName: 'Kaishiki Nishadam',
    altLabel: 'Da₃',
  },
  { semitone: 11, label: 'Ni₃', short: 'N₃', fullName: 'Kakali Nishadam' },
];

export interface ShrutiOption {
  name: string;
  kattai: string;
  /** Base frequency in Hz for Madhya Sthayi (octave 4 / 3 range) */
  frequency: number;
  midiOffset: number;
}

/**
 * Standard 12 Shruti (Adhara Shadja) options in Carnatic music.
 * Frequencies are centered around C3–B3 (130.81 Hz – 246.94 Hz) or C4–B4;
 * swara calculation wraps across octaves automatically, and octaveOffset
 * indicates Mandra / Madhya / Tara sthayi relative to the chosen Sa.
 */
export const SHRUTI_OPTIONS: ShrutiOption[] = [
  { name: 'C', kattai: '1 Kattai', frequency: 261.63, midiOffset: 0 },
  { name: 'C#', kattai: '1½ Kattai', frequency: 277.18, midiOffset: 1 },
  { name: 'D', kattai: '2 Kattai', frequency: 293.66, midiOffset: 2 },
  { name: 'D#', kattai: '2½ Kattai', frequency: 311.13, midiOffset: 3 },
  { name: 'E', kattai: '3 Kattai', frequency: 329.63, midiOffset: 4 },
  { name: 'F', kattai: '4 Kattai', frequency: 349.23, midiOffset: 5 },
  { name: 'F#', kattai: '4½ Kattai', frequency: 369.99, midiOffset: 6 },
  { name: 'G', kattai: '5 Kattai', frequency: 196.0, midiOffset: 7 },
  { name: 'G#', kattai: '5½ Kattai', frequency: 207.65, midiOffset: 8 },
  { name: 'A', kattai: '6 Kattai', frequency: 220.0, midiOffset: 9 },
  { name: 'A#', kattai: '6½ Kattai', frequency: 233.08, midiOffset: 10 },
  { name: 'B', kattai: '7 Kattai', frequency: 246.94, midiOffset: 11 },
];

const WESTERN_NOTE_NAMES = [
  'C',
  'C#',
  'D',
  'D#',
  'E',
  'F',
  'F#',
  'G',
  'G#',
  'A',
  'A#',
  'B',
];

export interface DetectedNote {
  swara: SwaraDefinition;
  cents: number;
  octaveOffset: number;
  sthayiLabel: string;
  frequency: number;
  westernNote: string;
}

export function frequencyToCarnaticNote(
  frequency: number,
  saFrequency: number
): DetectedNote {
  // Semitones relative to chosen Sa
  const semitonesFromSa = 12 * Math.log2(frequency / saFrequency);
  const roundedSemitones = Math.round(semitonesFromSa);
  const cents = Math.round((semitonesFromSa - roundedSemitones) * 100);

  // Wrap into 0..11
  const swaraIndex = ((roundedSemitones % 12) + 12) % 12;
  const octaveOffset = Math.floor(roundedSemitones / 12);

  let sthayiLabel = 'Madhya';
  if (octaveOffset < 0) sthayiLabel = 'Mandra';
  else if (octaveOffset > 0) sthayiLabel = 'Tara';

  // Western note reference (A4 = 440 Hz = MIDI 69)
  const midiFloat = 69 + 12 * Math.log2(frequency / 440);
  const midi = Math.round(midiFloat);
  const westernName = WESTERN_NOTE_NAMES[((midi % 12) + 12) % 12];
  const westernOctave = Math.floor(midi / 12) - 1;

  return {
    swara: CARNATIC_SWARAS[swaraIndex],
    cents,
    octaveOffset,
    sthayiLabel,
    frequency,
    westernNote: `${westernName}${westernOctave}`,
  };
}
