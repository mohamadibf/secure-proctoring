import { useState, useEffect, useRef, useCallback } from "react";

interface UseAudioDetectionOptions {
  onVoiceDetected?: (volume: number) => void;
  threshold?: number; // Seuil de volume pour détecter la voix (0-100)
  sampleRate?: number; // Fréquence d'échantillonnage en ms
}

interface UseAudioDetectionReturn {
  isActive: boolean;
  currentVolume: number;
  peakVolume: number;
  voiceDetected: boolean;
  startAudioDetection: () => Promise<void>;
  stopAudioDetection: () => void;
  error: string | null;
}

export function useAudioDetection(
  options: UseAudioDetectionOptions = {},
): UseAudioDetectionReturn {
  const { onVoiceDetected, threshold = 30, sampleRate = 100 } = options;

  const [isActive, setIsActive] = useState(false);
  const [currentVolume, setCurrentVolume] = useState(0);
  const [peakVolume, setPeakVolume] = useState(0);
  const [voiceDetected, setVoiceDetected] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const animationRef = useRef<number | null>(null);

  const startAudioDetection = useCallback(async () => {
    console.log("[useAudioDetection] Starting...");
    try {
      setError(null);

      // Demander l'accès au microphone
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: false,
        },
      });

      console.log("[useAudioDetection] Microphone access granted");
      streamRef.current = stream;

      // Créer le contexte audio
      const audioContext = new AudioContext();
      audioContextRef.current = audioContext;

      // Créer l'analyseur
      const analyser = audioContext.createAnalyser();
      analyser.fftSize = 2048;
      analyser.smoothingTimeConstant = 0.8;
      analyserRef.current = analyser;

      // Connecter le flux au contexte audio
      const source = audioContext.createMediaStreamSource(stream);
      source.connect(analyser);

      console.log("[useAudioDetection] Audio context and analyser created");
      setIsActive(true);
    } catch (err) {
      console.error("[useAudioDetection] Error:", err);
      setError("Impossible d'accéder au microphone. Vérifiez les permissions.");
    }
  }, []);

  const stopAudioDetection = useCallback(() => {
    if (animationRef.current) {
      cancelAnimationFrame(animationRef.current);
      animationRef.current = null;
    }

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }

    if (audioContextRef.current) {
      audioContextRef.current.close();
      audioContextRef.current = null;
    }

    analyserRef.current = null;
    setIsActive(false);
    setCurrentVolume(0);
    setVoiceDetected(false);
  }, []);

  // Boucle d'analyse du volume
  useEffect(() => {
    if (!isActive || !analyserRef.current) return;

    console.log(
      "[useAudioDetection] Starting analysis loop with threshold:",
      threshold,
    );

    const analyseAudio = () => {
      if (!analyserRef.current) return;

      const bufferLength = analyserRef.current.frequencyBinCount;
      const dataArray = new Uint8Array(bufferLength);

      analyserRef.current.getByteFrequencyData(dataArray);

      // Calculer le volume moyen
      let sum = 0;
      for (let i = 0; i < bufferLength; i++) {
        sum += dataArray[i];
      }
      const average = sum / bufferLength;

      // Normaliser sur 0-100
      const normalizedVolume = Math.min(100, (average / 255) * 100);

      setCurrentVolume(normalizedVolume);

      // Mettre à jour le pic
      setPeakVolume((prev) => Math.max(prev, normalizedVolume));

      // Détecter la voix
      const isVoice = normalizedVolume > threshold;
      setVoiceDetected(isVoice);

      // Log périodique (toutes les 60 frames ~ 1 seconde)
      if (Math.random() < 0.016) {
        console.log(
          "[useAudioDetection] Volume:",
          normalizedVolume.toFixed(2),
          "Voice:",
          isVoice,
        );
      }

      if (isVoice && onVoiceDetected) {
        onVoiceDetected(normalizedVolume);
      }

      animationRef.current = requestAnimationFrame(analyseAudio);
    };

    analyseAudio();

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [isActive, threshold, onVoiceDetected]);

  return {
    isActive,
    currentVolume,
    peakVolume,
    voiceDetected,
    startAudioDetection,
    stopAudioDetection,
    error,
  };
}
