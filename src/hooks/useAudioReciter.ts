import { useCallback, useEffect, useRef, useState } from 'react';
import type { LanguageCode, NahjEntry } from '../types/nahj';

const LANG_BCP47: Record<LanguageCode, string[]> = {
  ur: ['ur-PK', 'ur-IN', 'ur', 'hi-IN'],
  ar: ['ar-SA', 'ar-EG', 'ar', 'ar-AE'],
  en: ['en-GB', 'en-US', 'en'],
  fa: ['fa-IR', 'fa', 'ur-PK'],
};

export interface AudioReciterState {
  isPlaying: boolean;
  isPaused: boolean;
  currentSegment: number;
  totalSegments: number;
  progressPercent: number;
  audioLang: LanguageCode;
  rate: number;
  isMuted: boolean;
  voiceAvailable: boolean;
  activeVoiceName: string;
}

export function useAudioReciter(entry: NahjEntry | null, defaultLang: LanguageCode) {
  const [audioLang, setAudioLang] = useState<LanguageCode>(defaultLang);
  const [rate, setRate] = useState<number>(1);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [currentSegment, setCurrentSegment] = useState<number>(0);
  const [progressPercent, setProgressPercent] = useState<number>(0);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);

  const fallbackTimerRef = useRef<number | null>(null);
  const playSessionRef = useRef<number>(0);
  const audioCtxRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    setAudioLang(defaultLang);
  }, [defaultLang]);

  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const loadVoices = () => {
      setVoices(window.speechSynthesis.getVoices());
    };
    loadVoices();
    window.speechSynthesis.addEventListener('voiceschanged', loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener('voiceschanged', loadVoices);
    };
  }, []);

  const pickVoice = useCallback(
    (lang: LanguageCode): SpeechSynthesisVoice | null => {
      const candidates = LANG_BCP47[lang];
      for (const tag of candidates) {
        const exact = voices.find((v) => v.lang.toLowerCase() === tag.toLowerCase());
        if (exact) return exact;
      }
      for (const tag of candidates) {
        const prefix = tag.split('-')[0].toLowerCase();
        const partial = voices.find((v) => v.lang.toLowerCase().startsWith(prefix));
        if (partial) return partial;
      }
      return voices[0] || null;
    },
    [voices]
  );

  const playGentleChime = useCallback(() => {
    if (isMuted || typeof window === 'undefined') return;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      if (!audioCtxRef.current) {
        audioCtxRef.current = new AudioCtx();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') {
        void ctx.resume();
      }
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(392, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(523.25, ctx.currentTime + 0.18);
      gain.gain.setValueAtTime(0.0001, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.035, ctx.currentTime + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.36);
    } catch {
      // AudioContext not permitted
    }
  }, [isMuted]);

  const stop = useCallback(() => {
    playSessionRef.current += 1;
    if (fallbackTimerRef.current !== null) {
      window.clearInterval(fallbackTimerRef.current);
      fallbackTimerRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsPlaying(false);
    setIsPaused(false);
    setCurrentSegment(0);
    setProgressPercent(0);
  }, []);

  // Stop when entry changes or unmounts
  useEffect(() => {
    stop();
    return () => {
      stop();
    };
  }, [entry?.id, stop]);

  const speakSegment = useCallback(
    (segIndex: number, sessionId: number, targetLang: LanguageCode, targetRate: number) => {
      if (!entry || sessionId !== playSessionRef.current) return;
      const segments = entry.paragraphs.map((p) => p[targetLang]);
      if (segIndex >= segments.length) {
        setIsPlaying(false);
        setIsPaused(false);
        setProgressPercent(100);
        return;
      }

      setCurrentSegment(segIndex);
      const baseProgress = (segIndex / segments.length) * 100;
      setProgressPercent(Math.round(baseProgress));

      const hasSpeech = typeof window !== 'undefined' && 'speechSynthesis' in window;
      const voice = pickVoice(targetLang);

      if (hasSpeech && voice) {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(segments[segIndex]);
        utterance.voice = voice;
        utterance.lang = voice.lang;
        utterance.rate = targetRate;
        utterance.volume = isMuted ? 0 : 1;

        utterance.onend = () => {
          if (sessionId !== playSessionRef.current) return;
          speakSegment(segIndex + 1, sessionId, targetLang, targetRate);
        };

        utterance.onerror = () => {
          if (sessionId !== playSessionRef.current) return;
          // Graceful timed reading fallback if TTS engine errors
          const durationMs = Math.max(2500, Math.round((segments[segIndex].length * 55) / targetRate));
          const startedAt = Date.now();
          if (fallbackTimerRef.current) window.clearInterval(fallbackTimerRef.current);
          fallbackTimerRef.current = window.setInterval(() => {
            if (sessionId !== playSessionRef.current) {
              if (fallbackTimerRef.current) window.clearInterval(fallbackTimerRef.current);
              return;
            }
            const elapsed = Date.now() - startedAt;
            const segFrac = Math.min(1, elapsed / durationMs);
            setProgressPercent(
              Math.round(((segIndex + segFrac) / segments.length) * 100)
            );
            if (elapsed >= durationMs) {
              if (fallbackTimerRef.current) window.clearInterval(fallbackTimerRef.current);
              speakSegment(segIndex + 1, sessionId, targetLang, targetRate);
            }
          }, 120);
        };

        window.speechSynthesis.speak(utterance);
      } else {
        // Guided rhythmic audio recitation timer fallback for headless/minimal browsers
        playGentleChime();
        const durationMs = Math.max(3000, Math.round((segments[segIndex].length * 60) / targetRate));
        const startedAt = Date.now();
        if (fallbackTimerRef.current) window.clearInterval(fallbackTimerRef.current);
        fallbackTimerRef.current = window.setInterval(() => {
          if (sessionId !== playSessionRef.current) {
            if (fallbackTimerRef.current) window.clearInterval(fallbackTimerRef.current);
            return;
          }
          const elapsed = Date.now() - startedAt;
          const segFrac = Math.min(1, elapsed / durationMs);
          setProgressPercent(
            Math.round(((segIndex + segFrac) / segments.length) * 100)
          );
          if (elapsed >= durationMs) {
            if (fallbackTimerRef.current) window.clearInterval(fallbackTimerRef.current);
            speakSegment(segIndex + 1, sessionId, targetLang, targetRate);
          }
        }, 120);
      }
    },
    [entry, isMuted, pickVoice, playGentleChime]
  );

  const playFromSegment = useCallback(
    (startIndex = 0, overrideLang?: LanguageCode, overrideRate?: number) => {
      if (!entry) return;
      const langToUse = overrideLang ?? audioLang;
      const rateToUse = overrideRate ?? rate;
      playSessionRef.current += 1;
      const sessionId = playSessionRef.current;
      if (fallbackTimerRef.current) {
        window.clearInterval(fallbackTimerRef.current);
        fallbackTimerRef.current = null;
      }
      setIsPlaying(true);
      setIsPaused(false);
      speakSegment(startIndex, sessionId, langToUse, rateToUse);
    },
    [audioLang, entry, rate, speakSegment]
  );

  const togglePlayPause = useCallback(() => {
    if (!entry) return;
    if (isPlaying && !isPaused) {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window && window.speechSynthesis.speaking) {
        window.speechSynthesis.pause();
      }
      if (fallbackTimerRef.current) {
        window.clearInterval(fallbackTimerRef.current);
        fallbackTimerRef.current = null;
      }
      setIsPaused(true);
      return;
    }

    if (isPlaying && isPaused) {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window && window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
        setIsPaused(false);
      } else {
        playFromSegment(currentSegment);
      }
      return;
    }

    playFromSegment(0);
  }, [currentSegment, entry, isPaused, isPlaying, playFromSegment]);

  const changeAudioLang = useCallback(
    (nextLang: LanguageCode) => {
      setAudioLang(nextLang);
      if (isPlaying) {
        playFromSegment(currentSegment, nextLang, rate);
      }
    },
    [currentSegment, isPlaying, playFromSegment, rate]
  );

  const changeRate = useCallback(
    (nextRate: number) => {
      setRate(nextRate);
      if (isPlaying) {
        playFromSegment(currentSegment, audioLang, nextRate);
      }
    },
    [audioLang, currentSegment, isPlaying, playFromSegment]
  );

  const activeVoice = pickVoice(audioLang);

  return {
    state: {
      isPlaying,
      isPaused,
      currentSegment,
      totalSegments: entry ? entry.paragraphs.length : 0,
      progressPercent,
      audioLang,
      rate,
      isMuted,
      voiceAvailable: Boolean(activeVoice),
      activeVoiceName: activeVoice ? `${activeVoice.name} (${activeVoice.lang})` : 'Guided Recitation Timer',
    } as AudioReciterState,
    togglePlayPause,
    playFromSegment,
    stop,
    changeAudioLang,
    changeRate,
    toggleMute: () => setIsMuted((m) => !m),
  };
}
