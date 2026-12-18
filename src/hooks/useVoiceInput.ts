import { useCallback, useEffect, useRef, useState } from 'react';
import type { LanguageMode, UiLanguage } from '../core/capabilities';

export type VoiceStatus = 'idle' | 'listening' | 'transcribing' | 'error';

interface SpeechRecognitionResultItem {
  transcript: string;
}

interface SpeechRecognitionResult {
  isFinal: boolean;
  0: SpeechRecognitionResultItem;
}

interface SpeechRecognitionEventLike extends Event {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResult>;
}

interface SpeechRecognitionErrorEventLike extends Event {
  error: string;
}

interface SpeechRecognitionLike extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
}

declare global {
  interface Window {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  }
}

type MicErrorType = 'denied' | 'not-found' | 'busy' | 'unsupported' | 'no-speech' | 'unexpected';

function getMicErrorMessage(type: MicErrorType, uiLanguage: UiLanguage): string {
  if (uiLanguage === 'hi') {
    switch (type) {
      case 'denied':
        return 'माइक्रोफ़ोन की अनुमति नहीं मिली। कृपया ब्राउज़र या Android साइट सेटिंग्स में माइक्रोफ़ोन अनुमति चालू करें।';
      case 'not-found':
        return 'इस डिवाइस पर कोई माइक्रोफ़ोन नहीं मिला।';
      case 'busy':
        return 'माइक्रोफ़ोन अभी किसी अन्य ऐप में उपयोग हो रहा है।';
      case 'unsupported':
        return 'इस ब्राउज़र में माइक्रोफ़ोन रिकॉर्डिंग समर्थित नहीं है।';
      case 'no-speech':
        return 'कोई आवाज़ सुनाई नहीं दी। माइक बटन दबाकर साफ बोलें।';
      default:
        return 'वॉयस इनपुट पूरा नहीं हो सका। कृपया दोबारा प्रयास करें।';
    }
  }

  switch (type) {
    case 'denied':
      return 'Microphone permission was denied. Please allow microphone access in your browser or Android site settings.';
    case 'not-found':
      return 'No microphone was found on this device.';
    case 'busy':
      return 'Your microphone is currently in use by another application.';
    case 'unsupported':
      return 'Microphone access is not supported in this browser.';
    case 'no-speech':
      return 'No speech was detected. Tap the microphone and speak clearly.';
    default:
      return 'Voice recognition stopped unexpectedly. Please try again.';
  }
}

export function useVoiceInput(options: {
  languageMode: LanguageMode;
  uiLanguage: UiLanguage;
  onInterimTranscript: (text: string) => void;
  onFinalTranscript: (text: string) => void;
}) {
  const { languageMode, uiLanguage, onInterimTranscript, onFinalTranscript } = options;
  const [status, setStatus] = useState<VoiceStatus>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordingModeRef = useRef<'speech' | 'audio' | null>(null);
  const latestTranscriptRef = useRef('');
  const finalEmittedRef = useRef(false);
  const hasErroredRef = useRef(false);

  const onInterimRef = useRef(onInterimTranscript);
  onInterimRef.current = onInterimTranscript;
  const onFinalRef = useRef(onFinalTranscript);
  onFinalRef.current = onFinalTranscript;
  const uiLangRef = useRef(uiLanguage);
  uiLangRef.current = uiLanguage;

  const cleanupMedia = useCallback(() => {
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    mediaRecorderRef.current = null;
    audioChunksRef.current = [];
  }, []);

  useEffect(() => {
    return () => {
      recognitionRef.current?.abort();
      cleanupMedia();
    };
  }, [cleanupMedia]);

  const stopVoiceInput = useCallback(() => {
    const mode = recordingModeRef.current;
    if (mode === 'speech' && recognitionRef.current) {
      recognitionRef.current.stop();
    } else if (mode === 'audio' && mediaRecorderRef.current) {
      if (mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
    } else {
      setStatus('idle');
      recordingModeRef.current = null;
    }
  }, []);

  const startAudioFallback = useCallback(async () => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setStatus('error');
      setErrorMessage(getMicErrorMessage('unsupported', uiLangRef.current));
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      const preferredMime = MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : MediaRecorder.isTypeSupported('audio/mp4')
          ? 'audio/mp4'
          : '';
      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);

      audioChunksRef.current = [];
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) {
          audioChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        const mimeType = recorder.mimeType || 'audio/webm';
        const blob = new Blob(audioChunksRef.current, { type: mimeType });
        cleanupMedia();

        if (blob.size < 400) {
          setStatus('error');
          recordingModeRef.current = null;
          setErrorMessage(getMicErrorMessage('no-speech', uiLangRef.current));
          return;
        }

        setStatus('transcribing');
        try {
          const base64 = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onloadend = () => resolve(String(reader.result || ''));
            reader.onerror = () => reject(new Error('Failed to read recorded audio.'));
            reader.readAsDataURL(blob);
          });

          const res = await fetch('/api/ai/transcribe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              audioBase64: base64,
              mimeType,
              languageMode,
            }),
          });

          const data = (await res.json()) as { text?: string; error?: string };
          if (!res.ok) {
            throw new Error(data.error || 'Voice transcription failed.');
          }
          const recognized = data.text?.trim() ?? '';
          setStatus('idle');
          recordingModeRef.current = null;

          if (recognized) {
            onFinalRef.current(recognized);
          } else {
            setStatus('error');
            setErrorMessage(getMicErrorMessage('no-speech', uiLangRef.current));
          }
        } catch (err) {
          setStatus('error');
          recordingModeRef.current = null;
          setErrorMessage(
            err instanceof Error ? err.message : getMicErrorMessage('unexpected', uiLangRef.current)
          );
        }
      };

      setErrorMessage(null);
      recordingModeRef.current = 'audio';
      setStatus('listening');
      recorder.start();
    } catch (err) {
      cleanupMedia();
      setStatus('error');
      recordingModeRef.current = null;
      const errName = err instanceof DOMException ? err.name : '';
      const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();

      if (
        errName === 'NotAllowedError' ||
        errName === 'PermissionDeniedError' ||
        msg.includes('denied') ||
        msg.includes('permission')
      ) {
        setErrorMessage(getMicErrorMessage('denied', uiLangRef.current));
      } else if (errName === 'NotFoundError' || errName === 'DevicesNotFoundError') {
        setErrorMessage(getMicErrorMessage('not-found', uiLangRef.current));
      } else if (errName === 'NotReadableError' || errName === 'TrackStartError') {
        setErrorMessage(getMicErrorMessage('busy', uiLangRef.current));
      } else {
        setErrorMessage(getMicErrorMessage('unexpected', uiLangRef.current));
      }
    }
  }, [cleanupMedia, languageMode]);

  const startVoiceInput = useCallback(async () => {
    setErrorMessage(null);

    if (status === 'listening') {
      stopVoiceInput();
      return;
    }

    // Proactively check microphone permission if Permissions API supports it
    try {
      if (navigator.permissions?.query) {
        const perm = await navigator.permissions.query({ name: 'microphone' as PermissionName });
        if (perm.state === 'denied') {
          setStatus('error');
          setErrorMessage(getMicErrorMessage('denied', uiLangRef.current));
          return;
        }
      }
    } catch {
      // Permissions API for 'microphone' is optional across browsers
    }

    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      void startAudioFallback();
      return;
    }

    try {
      const recognition = new SpeechRec();
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.lang = languageMode === 'hi' ? 'hi-IN' : languageMode === 'en' ? 'en-US' : 'en-IN';

      latestTranscriptRef.current = '';
      finalEmittedRef.current = false;
      hasErroredRef.current = false;

      recognition.onresult = (event) => {
        let finalPart = '';
        let interimPart = '';
        for (let i = 0; i < event.results.length; i += 1) {
          const result = event.results[i];
          const piece = result[0]?.transcript?.trim() ?? '';
          if (!piece) continue;
          if (result.isFinal) {
            finalPart += (finalPart ? ' ' : '') + piece;
          } else {
            interimPart += (interimPart ? ' ' : '') + piece;
          }
        }
        const combined = [finalPart, interimPart].filter(Boolean).join(' ').trim();
        if (combined) {
          latestTranscriptRef.current = combined;
          onInterimRef.current(combined);
        }
      };

      recognition.onerror = (event) => {
        recognitionRef.current = null;
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          hasErroredRef.current = true;
          setStatus('error');
          recordingModeRef.current = null;
          setErrorMessage(getMicErrorMessage('denied', uiLangRef.current));
          return;
        }
        if (
          event.error === 'network' ||
          event.error === 'audio-capture' ||
          event.error === 'language-not-supported'
        ) {
          hasErroredRef.current = true;
          void startAudioFallback();
          return;
        }
        if (event.error === 'no-speech') {
          hasErroredRef.current = true;
          setStatus('error');
          recordingModeRef.current = null;
          setErrorMessage(getMicErrorMessage('no-speech', uiLangRef.current));
          return;
        }
        if (event.error === 'aborted') {
          setStatus('idle');
          recordingModeRef.current = null;
          return;
        }
        hasErroredRef.current = true;
        setStatus('error');
        recordingModeRef.current = null;
        setErrorMessage(getMicErrorMessage('unexpected', uiLangRef.current));
      };

      recognition.onend = () => {
        recognitionRef.current = null;
        recordingModeRef.current = null;
        setStatus((prev) => (prev === 'listening' ? 'idle' : prev));

        const captured = latestTranscriptRef.current.trim();
        if (!hasErroredRef.current && !finalEmittedRef.current && captured) {
          finalEmittedRef.current = true;
          onFinalRef.current(captured);
        }
      };

      recognitionRef.current = recognition;
      recordingModeRef.current = 'speech';
      setStatus('listening');
      recognition.start();
    } catch {
      void startAudioFallback();
    }
  }, [languageMode, startAudioFallback, status, stopVoiceInput]);

  const clearError = useCallback(() => {
    setErrorMessage(null);
    setStatus('idle');
  }, []);

  return {
    status,
    errorMessage,
    isListening: status === 'listening',
    isTranscribing: status === 'transcribing',
    startVoiceInput,
    stopVoiceInput,
    clearError,
  };
}
