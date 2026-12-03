/**
 * YIN pitch detection algorithm for monophonic voice and instrument audio.
 * Returns fundamental frequency in Hz, or null if no clear pitch is detected.
 */
export interface PitchResult {
  frequency: number;
  clarity: number;
  rms: number;
}

const MIN_FREQUENCY = 65; // ~C2
const MAX_FREQUENCY = 1200; // ~D6
const YIN_THRESHOLD = 0.15;
const MIN_RMS = 0.012;

export function detectPitch(
  buffer: Float32Array,
  sampleRate: number
): PitchResult | null {
  const size = buffer.length;

  // 1. Compute RMS energy to gate out silence/background hum
  let sumSquares = 0;
  for (let i = 0; i < size; i++) {
    const val = buffer[i];
    sumSquares += val * val;
  }
  const rms = Math.sqrt(sumSquares / size);
  if (rms < MIN_RMS) {
    return null;
  }

  const halfSize = Math.floor(size / 2);
  const minTau = Math.max(2, Math.floor(sampleRate / MAX_FREQUENCY));
  const maxTau = Math.min(halfSize - 1, Math.floor(sampleRate / MIN_FREQUENCY));

  if (maxTau <= minTau) {
    return null;
  }

  // 2. Difference function d(tau)
  const yinBuffer = new Float32Array(maxTau + 1);
  for (let tau = 1; tau <= maxTau; tau++) {
    let sum = 0;
    for (let i = 0; i < halfSize; i++) {
      const delta = buffer[i] - buffer[i + tau];
      sum += delta * delta;
    }
    yinBuffer[tau] = sum;
  }

  // 3. Cumulative mean normalized difference function d'(tau)
  yinBuffer[0] = 1;
  let runningSum = 0;
  for (let tau = 1; tau <= maxTau; tau++) {
    runningSum += yinBuffer[tau];
    yinBuffer[tau] = runningSum === 0 ? 1 : (yinBuffer[tau] * tau) / runningSum;
  }

  // 4. Absolute threshold search
  let tauEstimate = -1;
  for (let tau = minTau; tau <= maxTau; tau++) {
    if (yinBuffer[tau] < YIN_THRESHOLD) {
      while (tau + 1 <= maxTau && yinBuffer[tau + 1] < yinBuffer[tau]) {
        tau++;
      }
      tauEstimate = tau;
      break;
    }
  }

  if (tauEstimate === -1) {
    return null;
  }

  // 5. Parabolic interpolation for sub-sample accuracy
  let betterTau = tauEstimate;
  if (tauEstimate > minTau && tauEstimate < maxTau) {
    const s0 = yinBuffer[tauEstimate - 1];
    const s1 = yinBuffer[tauEstimate];
    const s2 = yinBuffer[tauEstimate + 1];
    const denominator = 2 * (2 * s1 - s2 - s0);
    if (denominator !== 0) {
      betterTau = tauEstimate + (s2 - s0) / denominator;
    }
  }

  const frequency = sampleRate / betterTau;
  if (frequency < MIN_FREQUENCY || frequency > MAX_FREQUENCY) {
    return null;
  }

  const clarity = Math.max(0, Math.min(1, 1 - yinBuffer[tauEstimate]));
  return { frequency, clarity, rms };
}
