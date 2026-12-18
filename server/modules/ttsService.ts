import { mapGeminiErrorMessage } from './chatService.ts';
import { audioAi, isGeminiConfigured, type ServerLanguageMode } from './geminiClient.ts';

export interface TtsRequestPayload {
  text: string;
  languageMode?: ServerLanguageMode;
}

const MAX_TTS_CHARS = 2400;
const DEVANAGARI_REGEX = /[\u0900-\u097F]/;

export function stripMarkdownForSpeech(raw: string): string {
  return raw
    .replace(/```[\s\S]*?```/g, ' Code snippet omitted. ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/^\s*[-*•]\s+/gm, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_TTS_CHARS);
}

export async function synthesizeSpeech(
  payload: TtsRequestPayload
): Promise<{ audioBase64?: string; mimeType?: string; error?: string; status?: number }> {
  if (!isGeminiConfigured()) {
    return {
      status: 503,
      error: 'GEMINI_API_KEY is not configured on the server for Text-to-Speech.',
    };
  }

  const rawText = typeof payload.text === 'string' ? payload.text : '';
  const cleanText = stripMarkdownForSpeech(rawText);

  if (!cleanText) {
    return {
      status: 400,
      error: 'No readable text provided for speech playback.',
    };
  }

  const hasHindiScript = DEVANAGARI_REGEX.test(cleanText);
  const speechLanguage = hasHindiScript || payload.languageMode === 'hi' ? 'hi-IN' : 'en-US';

  try {
    const interaction = await audioAi.interactions.create({
      model: 'gemini-3.8-flash-lite-tts',
      input: [
        {
          type: 'text',
          text: cleanText,
          annotations: [
            {
              type: 'speech_metadata',
              style: 'Clear, warm, natural conversational assistant',
            },
          ],
        },
      ],
      response_format: { type: 'audio' },
      generation_config: {
        speech_config: [
          {
            language: speechLanguage,
            voice: 'Kore',
          },
        ],
      },
      store: false,
    });

    const audio = interaction.output_audio;
    if (!audio?.data) {
      return {
        status: 502,
        error: 'Text-to-Speech model completed without returning audio data.',
      };
    }

    return {
      audioBase64: audio.data,
      mimeType: audio.mime_type || 'audio/wav',
    };
  } catch (err) {
    console.error('Gemini TTS error:', err);
    const mapped = mapGeminiErrorMessage(err);
    return { status: mapped.status, error: mapped.message };
  }
}
