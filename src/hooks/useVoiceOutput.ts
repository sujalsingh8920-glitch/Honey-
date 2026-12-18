import { useCallback, useEffect, useRef, useState } from 'react';
import type { LanguageMode, UiLanguage } from '../core/capabilities';

const DEVANAGARI_REGEX = /[\u0900-\u097F]/;

function stripMarkdownClient(raw: string): string {
  return raw
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/^\s*[-*•]\s+/gm, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function useVoiceOutput(uiLanguage: UiLanguage) {
  const [playingMessageId, setPlayingMessageId] = useState<string | null>(null);
  const [loadingMessageId, setLoadingMessageId] = useState<string | null>(null);
  const [ttsError, setTtsError] = useState<string | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const cacheRef = useRef<Map<string, string>>(new Map());
  const requestSeqRef = useRef(0);
  const uiLangRef = useRef(uiLanguage);
  uiLangRef.current = uiLanguage;

  const stopPlayback = useCallback(() => {
    requestSeqRef.current += 1;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore synthesis cancel issues
      }
    }
    setPlayingMessageId(null);
    setLoadingMessageId(null);
  }, []);

  useEffect(() => {
    return () => {
      stopPlayback();
    };
  }, [stopPlayback]);

  /**
   * Call synchronously inside a user tap handler (mic or speaker click) so Android Chrome
   * allows audio playback once TTS audio resolves asynchronously.
   */
  const unlockAudio = useCallback(() => {
    if (typeof Audio === 'undefined') return;
    if (!audioRef.current) {
      audioRef.current = new Audio();
    }
  }, []);

  const speakWithBrowserFallback = useCallback(
    (messageId: string, text: string, languageMode: LanguageMode): boolean => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        return false;
      }
      const clean = stripMarkdownClient(text);
      if (!clean) return false;

      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(clean);
        const targetLang =
          DEVANAGARI_REGEX.test(clean) || languageMode === 'hi' ? 'hi-IN' : 'en-US';
        utterance.lang = targetLang;
        const voices = window.speechSynthesis.getVoices?.() ?? [];
        const langPrefix = targetLang.slice(0, 2).toLowerCase();
        const femaleHints = [
          'female',
          'heera',
          'kalpana',
          'lekha',
          'aditi',
          'samantha',
          'zira',
          'karen',
          'victoria',
          'google हिन्दी',
        ];
        const matchedVoice =
          voices.find(
            (v) =>
              v.lang.toLowerCase().startsWith(langPrefix) &&
              femaleHints.some((h) => v.name.toLowerCase().includes(h))
          ) ?? voices.find((v) => v.lang.toLowerCase().startsWith(langPrefix));
        if (matchedVoice) {
          utterance.voice = matchedVoice;
        }
        utterance.rate = 1;
        utterance.onend = () => {
          setPlayingMessageId((curr) => (curr === messageId ? null : curr));
        };
        utterance.onerror = () => {
          setPlayingMessageId((curr) => (curr === messageId ? null : curr));
        };
        setPlayingMessageId(messageId);
        window.speechSynthesis.speak(utterance);
        return true;
      } catch {
        return false;
      }
    },
    []
  );

  const playMessage = useCallback(
    async (
      messageId: string,
      text: string,
      languageMode: LanguageMode,
      options?: { isAutoPlay?: boolean }
    ) => {
      if (playingMessageId === messageId || loadingMessageId === messageId) {
        stopPlayback();
        return;
      }

      stopPlayback();
      setTtsError(null);

      const seq = ++requestSeqRef.current;
      let audioSrc = cacheRef.current.get(messageId);

      if (!audioSrc) {
        setLoadingMessageId(messageId);
        try {
          const res = await fetch('/api/ai/tts', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text, languageMode }),
          });

          if (seq !== requestSeqRef.current) return;

          if (!res.ok) {
            const errBody = (await res.json().catch(() => ({}))) as { error?: string };
            throw new Error(errBody.error || `Text-to-Speech failed (HTTP ${res.status}).`);
          }

          const data = (await res.json()) as { audioBase64?: string; mimeType?: string };
          if (!data.audioBase64) {
            throw new Error('Text-to-Speech returned no audio data.');
          }

          audioSrc = `data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`;
          cacheRef.current.set(messageId, audioSrc);
        } catch (err) {
          if (seq !== requestSeqRef.current) return;
          setLoadingMessageId(null);

          // Fallback to built-in device speech synthesis if available
          const fallbackOk = speakWithBrowserFallback(messageId, text, languageMode);
          if (!fallbackOk) {
            setTtsError(
              err instanceof Error
                ? err.message
                : uiLangRef.current === 'hi'
                  ? 'आवाज़ चलाने में समस्या आई। कृपया दोबारा प्रयास करें।'
                  : 'Unable to play voice response. Please try again.'
            );
          }
          return;
        }
      }

      if (seq !== requestSeqRef.current) return;
      setLoadingMessageId(null);

      if (!audioRef.current) {
        audioRef.current = new Audio();
      }
      const audio = audioRef.current;
      audio.src = audioSrc;

      audio.onended = () => {
        if (seq === requestSeqRef.current) {
          setPlayingMessageId(null);
        }
      };

      audio.onerror = () => {
        if (seq === requestSeqRef.current) {
          setPlayingMessageId(null);
          setTtsError(
            uiLangRef.current === 'hi'
              ? 'ऑडियो चलाने में त्रुटि हुई।'
              : 'Audio playback failed on this device.'
          );
        }
      };

      try {
        setPlayingMessageId(messageId);
        await audio.play();
      } catch {
        if (seq === requestSeqRef.current) {
          setPlayingMessageId(null);
          if (!options?.isAutoPlay) {
            setTtsError(
              uiLangRef.current === 'hi'
                ? 'ब्राउज़र ने ऑडियो रोक दिया। दोबारा स्पीकर बटन दबाएं।'
                : 'Audio playback was blocked by the browser. Tap the speaker button to listen.'
            );
          }
        }
      }
    },
    [loadingMessageId, playingMessageId, speakWithBrowserFallback, stopPlayback]
  );

  const clearTtsError = useCallback(() => {
    setTtsError(null);
  }, []);

  return {
    playingMessageId,
    loadingMessageId,
    ttsError,
    playMessage,
    stopPlayback,
    unlockAudio,
    clearTtsError,
  };
}
