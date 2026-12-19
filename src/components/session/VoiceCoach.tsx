import { useEffect, useRef, useCallback } from 'react';
import { useSessionStore } from '@/stores/sessionStore';
import type { CoachingCue } from '@/types/coaching';

interface VoiceCoachOptions {
  enabled: boolean;
  rate?: number;
  pitch?: number;
  volume?: number;
  voiceURI?: string;
}

const DEFAULT_OPTIONS: VoiceCoachOptions = {
  enabled: true,
  rate: 1.0,
  pitch: 1.0,
  volume: 1.0,
};

let utteranceQueue: SpeechSynthesisUtterance[] = [];
let isProcessingQueue = false;

function processQueue() {
  if (isProcessingQueue || utteranceQueue.length === 0) return;

  isProcessingQueue = true;
  const utterance = utteranceQueue.shift()!;

  utterance.onend = () => {
    isProcessingQueue = false;
    processQueue();
  };

  utterance.onerror = () => {
    isProcessingQueue = false;
    processQueue();
  };

  window.speechSynthesis.speak(utterance);
}

function speakText(text: string, options: VoiceCoachOptions) {
  if (!options.enabled || !window.speechSynthesis) return;

  // Cancel any pending speech to avoid queue buildup
  window.speechSynthesis.cancel();
  utteranceQueue = [];
  isProcessingQueue = false;

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.rate = options.rate ?? 1.0;
  utterance.pitch = options.pitch ?? 1.0;
  utterance.volume = options.volume ?? 1.0;

  // Try to find a good voice
  if (options.voiceURI) {
    const voices = window.speechSynthesis.getVoices();
    const voice = voices.find(v => v.voiceURI === options.voiceURI);
    if (voice) utterance.voice = voice;
  } else {
    // Prefer English voices
    const voices = window.speechSynthesis.getVoices();
    const englishVoice = voices.find(v => v.lang.startsWith('en'));
    if (englishVoice) utterance.voice = englishVoice;
  }

  utteranceQueue.push(utterance);
  processQueue();
}

export function VoiceCoach({
  enabled = true,
  rate = 1.0,
  pitch = 1.0,
  volume = 1.0,
}: Partial<VoiceCoachOptions>) {
  const currentCue = useSessionStore((s) => s.currentCue);
  const status = useSessionStore((s) => s.status);
  const repCount = useSessionStore((s) => s.repCount);
  const prevCueRef = useRef<CoachingCue | null>(null);
  const prevRepCountRef = useRef(0);
  const prevStatusRef = useRef(status);
  const optionsRef = useRef({ enabled, rate, pitch, volume });

  // Update options ref when they change
  useEffect(() => {
    optionsRef.current = { enabled, rate, pitch, volume };
  }, [enabled, rate, pitch, volume]);

  // Announce coaching cues
  useEffect(() => {
    if (
      currentCue &&
      currentCue !== prevCueRef.current &&
      optionsRef.current.enabled
    ) {
      prevCueRef.current = currentCue;
      speakText(currentCue.message, optionsRef.current);
    }
  }, [currentCue]);

  // Announce rep completions
  useEffect(() => {
    if (
      repCount > prevRepCountRef.current &&
      repCount > 0 &&
      optionsRef.current.enabled
    ) {
      prevRepCountRef.current = repCount;
      const message = repCount === 1 ? 'First rep complete' : `Rep ${repCount} complete`;
      speakText(message, optionsRef.current);
    }
  }, [repCount]);

  // Announce session state changes
  useEffect(() => {
    if (status !== prevStatusRef.current && optionsRef.current.enabled) {
      prevStatusRef.current = status;
      const messages: Record<string, string> = {
        active: 'Session started',
        paused: 'Session paused',
        resting: 'Rest period',
        completed: 'Session complete. Great work!',
      };
      if (messages[status]) {
        speakText(messages[status], optionsRef.current);
      }
    }
  }, [status]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      window.speechSynthesis.cancel();
      utteranceQueue = [];
      isProcessingQueue = false;
    };
  }, []);

  // This component doesn't render anything visible
  return null;
}

// Hook for manual voice announcements
export function useVoiceAnnouncer() {
  const announce = useCallback((text: string, options?: Partial<VoiceCoachOptions>) => {
    speakText(text, { ...DEFAULT_OPTIONS, ...options });
  }, []);

  return { announce };
}