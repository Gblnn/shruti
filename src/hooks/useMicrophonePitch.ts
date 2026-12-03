import { useCallback, useEffect, useRef, useState } from 'react';
import {
  type DetectedNote,
  frequencyToCarnaticNote,
} from '../utils/carnaticNotes';
import { detectPitch } from '../utils/pitchDetector';

export interface RecentNoteItem {
  id: number;
  label: string;
  octaveOffset: number;
}

const FFT_SIZE = 4096;
const NOTE_HOLD_MS = 450;
const TRAIL_MAX_ITEMS = 10;

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted[mid];
}

export function useMicrophonePitch(saFrequency: number) {
  const [isListening, setIsListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [currentNote, setCurrentNote] = useState<DetectedNote | null>(null);
  const [volume, setVolume] = useState(0);
  const [recentNotes, setRecentNotes] = useState<RecentNoteItem[]>([]);

  const saFrequencyRef = useRef(saFrequency);
  useEffect(() => {
    saFrequencyRef.current = saFrequency;
  }, [saFrequency]);

  const audioContextRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const bufferRef = useRef<Float32Array<ArrayBuffer> | null>(null);
  const rafRef = useRef<number | null>(null);

  const pitchWindowRef = useRef<number[]>([]);
  const lastValidTimeRef = useRef<number>(0);
  const lastTrailKeyRef = useRef<string>('');
  const noteIdCounterRef = useRef<number>(0);

  const stop = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (audioContextRef.current) {
      void audioContextRef.current.close();
      audioContextRef.current = null;
    }
    analyserRef.current = null;
    bufferRef.current = null;
    pitchWindowRef.current = [];
    setIsListening(false);
    setVolume(0);
    setCurrentNote(null);
  }, []);

  const start = useCallback(async () => {
    setError(null);

    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Microphone access is not supported in this browser.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
      });

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      const audioContext = new AudioCtx();
      if (audioContext.state === 'suspended') {
        await audioContext.resume();
      }

      const source = audioContext.createMediaStreamSource(stream);
      const analyser = audioContext.createAnalyser();
      analyser.fftSize = FFT_SIZE;
      analyser.smoothingTimeConstant = 0;

      source.connect(analyser);

      streamRef.current = stream;
      audioContextRef.current = audioContext;
      analyserRef.current = analyser;
      bufferRef.current = new Float32Array(analyser.fftSize);
      pitchWindowRef.current = [];
      lastValidTimeRef.current = 0;
      setIsListening(true);

      const tick = () => {
        const activeAnalyser = analyserRef.current;
        const activeBuffer = bufferRef.current;
        const activeCtx = audioContextRef.current;

        if (!activeAnalyser || !activeBuffer || !activeCtx) {
          return;
        }

        activeAnalyser.getFloatTimeDomainData(activeBuffer);

        // Compute normalized RMS for live level meter
        let sumSq = 0;
        for (let i = 0; i < activeBuffer.length; i++) {
          sumSq += activeBuffer[i] * activeBuffer[i];
        }
        const rms = Math.sqrt(sumSq / activeBuffer.length);
        setVolume(Math.min(1, rms * 6));

        const result = detectPitch(activeBuffer, activeCtx.sampleRate);
        const now = performance.now();

        if (result && result.clarity > 0.72) {
          const windowArr = pitchWindowRef.current;
          windowArr.push(result.frequency);
          if (windowArr.length > 3) {
            windowArr.shift();
          }

          const smoothedFreq =
            windowArr.length >= 2 ? median(windowArr) : result.frequency;
          const detected = frequencyToCarnaticNote(
            smoothedFreq,
            saFrequencyRef.current
          );

          lastValidTimeRef.current = now;
          setCurrentNote(detected);

          const trailKey = `${detected.swara.label}:${detected.octaveOffset}`;
          if (trailKey !== lastTrailKeyRef.current) {
            lastTrailKeyRef.current = trailKey;
            const nextId = ++noteIdCounterRef.current;
            setRecentNotes((prev) => {
              const next = [
                ...prev,
                {
                  id: nextId,
                  label: detected.swara.label,
                  octaveOffset: detected.octaveOffset,
                },
              ];
              return next.slice(-TRAIL_MAX_ITEMS);
            });
          }
        } else if (now - lastValidTimeRef.current > NOTE_HOLD_MS) {
          pitchWindowRef.current = [];
          lastTrailKeyRef.current = '';
          setCurrentNote(null);
        }

        rafRef.current = requestAnimationFrame(tick);
      };

      rafRef.current = requestAnimationFrame(tick);
    } catch (err) {
      stop();
      if (err instanceof DOMException && err.name === 'NotAllowedError') {
        setError(
          'Microphone permission was denied. Please allow mic access and try again.'
        );
      } else {
        setError('Could not access microphone. Please check your audio input.');
      }
    }
  }, [stop]);

  const clearTrail = useCallback(() => {
    setRecentNotes([]);
    lastTrailKeyRef.current = '';
  }, []);

  useEffect(() => {
    return () => {
      stop();
    };
  }, [stop]);

  return {
    isListening,
    error,
    currentNote,
    volume,
    recentNotes,
    start,
    stop,
    clearTrail,
  };
}
