import { mapGeminiErrorMessage } from './chatService.ts';
import { audioAi, isGeminiConfigured, type ServerLanguageMode } from './geminiClient.ts';

export interface TranscribeRequestPayload {
  audioBase64?: string;
  mimeType?: string;
  languageMode?: ServerLanguageMode;
}

export async function transcribeAudioClip(
  payload: TranscribeRequestPayload
): Promise<{ text?: string; error?: string; status?: number }> {
  if (!isGeminiConfigured()) {
    return {
      status: 503,
      error: 'GEMINI_API_KEY is not configured on the server for voice transcription.',
    };
  }

  const rawAudio = typeof payload.audioBase64 === 'string' ? payload.audioBase64.trim() : '';
  if (!rawAudio) {
    return {
      status: 400,
      error: 'Missing audio data.',
    };
  }

  const cleanBase64 = rawAudio.includes(',') ? rawAudio.split(',', 2)[1].trim() : rawAudio;
  if (!cleanBase64) {
    return {
      status: 400,
      error: 'Invalid audio data.',
    };
  }

  const mimeType =
    typeof payload.mimeType === 'string' && payload.mimeType.trim()
      ? payload.mimeType.trim().split(';')[0]
      : 'audio/webm';

  const langHint =
    payload.languageMode === 'hi'
      ? 'Transcribe accurately in Hindi (Devanagari script) or English if spoken in English. Return only the spoken text.'
      : payload.languageMode === 'en'
        ? 'Transcribe accurately in English. Return only the spoken text.'
        : 'Transcribe accurately in Hindi (Devanagari script for Hindi) or English, matching the spoken language. Return only the spoken text.';

  try {
    const interaction = await audioAi.interactions.create({
      model: 'gemini-3.5-transcribe',
      input: [
        {
          type: 'audio',
          data: cleanBase64,
          mime_type: mimeType,
        },
        {
          type: 'text',
          text: langHint,
        },
      ],
      store: false,
    });

    const text = interaction.output_text?.trim() ?? '';
    return { text };
  } catch (err) {
    console.error('Gemini transcription error:', err);
    const mapped = mapGeminiErrorMessage(err);
    return { status: mapped.status, error: mapped.message };
  }
}
