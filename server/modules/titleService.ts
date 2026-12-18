import { ai, isGeminiConfigured, type ServerLanguageMode } from './geminiClient.ts';

export interface TitleRequestPayload {
  userMessage: string;
  assistantMessage?: string;
  languageMode?: ServerLanguageMode;
}

const TITLE_MODEL = 'gemini-3.5-flash-lite';
const DEVANAGARI_REGEX = /[\u0900-\u097F]/;

export function buildFallbackTitle(rawPrompt: string): string {
  const withoutGreetings = rawPrompt
    .replace(/\s+/g, ' ')
    .trim()
    .replace(
      /^(?:(?:hi|hello|hey|please|can you|could you|tell me|explain|नमस्ते|हैलो|कृपया|मुझे बताओ|बताओ|क्या आप)(?=$|[\s,:-])[\s,:-]*)+/i,
      ''
    )
    .trim();

  const source = withoutGreetings.length >= 6 ? withoutGreetings : rawPrompt.replace(/\s+/g, ' ').trim();
  if (!source) return 'New Conversation';
  if (source.length <= 48) return source.replace(/[?!।.]+$/, '') || source;

  const sliced = source.slice(0, 48);
  const lastSpace = sliced.lastIndexOf(' ');
  const clean = (lastSpace > 20 ? sliced.slice(0, lastSpace) : sliced).trim();
  return `${clean}…`;
}

export async function generateConversationTitle(payload: TitleRequestPayload): Promise<string> {
  const userMessage = typeof payload.userMessage === 'string' ? payload.userMessage.trim() : '';
  if (!userMessage) return 'New Conversation';

  const fallback = buildFallbackTitle(userMessage);
  if (!isGeminiConfigured()) return fallback;

  const assistantSnippet =
    typeof payload.assistantMessage === 'string'
      ? payload.assistantMessage.trim().slice(0, 260)
      : '';

  const isHindi =
    payload.languageMode === 'hi' ||
    (payload.languageMode !== 'en' && DEVANAGARI_REGEX.test(userMessage));

  try {
    const response = await ai.interactions.create({
      model: TITLE_MODEL,
      input: [
        `Generate a concise, natural 3 to 6 word chat title in ${isHindi ? 'Hindi (Devanagari script)' : 'English'} summarizing this user request.`,
        'Rules: Return ONLY the title text. No quotes, no markdown, no emojis, no trailing period.',
        `User message: ${userMessage.slice(0, 400)}`,
        assistantSnippet ? `Assistant reply excerpt: ${assistantSnippet}` : '',
      ]
        .filter(Boolean)
        .join('\n'),
      store: false,
    });

    const raw = (response.output_text ?? '')
      .replace(/[\r\n]+/g, ' ')
      .replace(/^["'`*#-]+|["'`*#.-]+$/g, '')
      .trim();

    if (!raw || raw.length < 2) return fallback;
    return raw.length > 64 ? `${raw.slice(0, 64).trim()}…` : raw;
  } catch {
    return fallback;
  }
}
