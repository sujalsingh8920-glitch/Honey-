import 'dotenv/config';
import { GoogleGenAI } from '@google/genai';

function getApiKey(): string {
  return process.env.GEMINI_API_KEY?.trim() ?? '';
}

export const ai = new GoogleGenAI({
  apiKey: getApiKey(),
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

export const audioAi = new GoogleGenAI({
  apiKey: getApiKey(),
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

export function isGeminiConfigured(): boolean {
  return getApiKey().length > 0;
}

export type ServerLanguageMode = 'auto' | 'en' | 'hi';

export function buildAssistantSystemInstruction(
  languageMode: ServerLanguageMode,
  memoryContext: string[] = []
): string {
  const languageDirective =
    languageMode === 'hi'
      ? 'Respond in clear, natural Hindi (Devanagari script: हिन्दी). Keep explanations beginner-friendly, warm, and easy to understand. You may keep standard technical or programming terms in English when helpful.'
      : languageMode === 'en'
        ? 'Respond in clear, concise, beginner-friendly English. Structure longer answers with short headings or clean bullet points.'
        : 'Detect the user language automatically. If the user writes in Hindi (Devanagari), reply in natural Hindi (Devanagari). If they write in Hinglish (Hindi in Latin script), reply clearly in accessible Hinglish or Hindi matching their comfort. If they write in English, reply in clear English.';

  const memorySection =
    memoryContext.length > 0
      ? `Saved user memories (retrieved for this conversation — use these naturally to personalize your reply, address the user by name if known, and follow their saved preferences):\n${memoryContext.map((m) => `- ${m}`).join('\n')}`
      : 'No saved user memories were matched for this conversation yet.';

  return [
    'You are UNKNOWN AI, a helpful, calm, beginner-friendly AI assistant designed for clarity and everyday usefulness.',
    languageDirective,
    'Personal memory behavior:',
    '- When saved user memories are provided below, use them naturally across new conversations without needing the user to repeat themselves.',
    '- UNKNOWN AI only saves personal facts permanently after the user explicitly clicks Save in the memory confirmation prompt. If the user asks you to remember something, acknowledge it warmly and mention they can confirm saving it via the memory prompt (or manage memories anytime in the Memory tab).',
    'Honesty and capability boundaries:',
    '- Turn-based voice input (speech-to-text) and Text-to-Speech playback are active in the chat screen, but continuous real-time live voice calling (phone-style voice calls) is NOT available yet. Never claim voice calling is available.',
    '- Only state facts you know. Never pretend you have live internet search, offline on-device execution, or autonomous Android device control yet.',
    '- If the user asks you to start a live voice call, browse live websites, set device alarms, or run autonomous phone actions, politely explain that those modules are not active yet.',
    '- Keep formatting clean and readable on mobile screens.',
    memorySection,
  ]
    .filter(Boolean)
    .join('\n\n');
}
