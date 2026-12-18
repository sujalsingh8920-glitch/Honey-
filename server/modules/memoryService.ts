import { ai, isGeminiConfigured, type ServerLanguageMode } from './geminiClient.ts';

export type MemoryCategory = 'preference' | 'fact' | 'context';

export interface ExistingMemorySummary {
  id: string;
  key: string;
  value: string;
  category: MemoryCategory;
}

export interface SuggestedMemoryCandidate {
  key: string;
  value: string;
  category: MemoryCategory;
  reason: string;
  replacesMemoryId?: string;
}

export interface SuggestMemoryPayload {
  userMessage: string;
  existingMemories?: ExistingMemorySummary[];
  languageMode?: ServerLanguageMode;
  uiLanguage?: 'en' | 'hi';
}

export async function suggestMemoryCandidates(
  payload: SuggestMemoryPayload
): Promise<{ suggestions: SuggestedMemoryCandidate[]; error?: string; status?: number }> {
  if (!isGeminiConfigured()) {
    return { suggestions: [] };
  }

  const message = typeof payload.userMessage === 'string' ? payload.userMessage.trim() : '';
  if (!message || message.length < 4) {
    return { suggestions: [] };
  }

  const existing = Array.isArray(payload.existingMemories)
    ? payload.existingMemories.slice(0, 40)
    : [];

  const uiLang = payload.uiLanguage === 'hi' ? 'hi' : 'en';
  const existingBlock =
    existing.length > 0
      ? existing
          .map((m) => `- [${m.id}] (${m.category}) ${m.key}: ${m.value}`)
          .join('\n')
      : 'None yet.';

  const prompt = [
    'Analyze the latest user message and extract ONLY durable, genuinely useful personal facts, identity details (such as name, profession, location, goals), or assistant preferences (such as preferred language, reply length, tone, learning style) that would be helpful to remember across future chats.',
    'Rules:',
    '- Return an empty array [] for ordinary questions, general trivia, greetings without personal info, or temporary one-off requests.',
    '- Do NOT extract sensitive secrets (passwords, OTPs, bank/card numbers, government IDs).',
    '- Do NOT duplicate facts already stored in Existing Memories with the same meaning.',
    '- If the user updates an existing memory (e.g. changes their preferred language or name), include replacesMemoryId matching the existing memory id.',
    '- Keep key concise (2 to 4 words, max 60 chars, e.g. "Name", "Reply Preference", "City", "Goal").',
    '- Keep value clear and self-contained (max 250 chars).',
    `- Write "reason" as a short friendly 1-sentence explanation in ${uiLang === 'hi' ? 'Hindi (Devanagari)' : 'English'} explaining why saving this helps future chats.`,
    '- Return at most 3 items.',
    '',
    'Existing Memories:',
    existingBlock,
    '',
    `Latest User Message:\n${message.slice(0, 2000)}`,
  ].join('\n');

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-3.5-flash-lite',
      input: prompt,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            suggestions: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  key: { type: 'string' },
                  value: { type: 'string' },
                  category: { type: 'string', enum: ['preference', 'fact', 'context'] },
                  reason: { type: 'string' },
                  replacesMemoryId: { type: 'string' },
                },
                required: ['key', 'value', 'category', 'reason'],
              },
            },
          },
          required: ['suggestions'],
        },
      },
      store: false,
    });

    const raw = interaction.output_text?.trim() || '{"suggestions":[]}';
    const parsed = JSON.parse(raw) as { suggestions?: unknown[] };
    if (!Array.isArray(parsed.suggestions)) {
      return { suggestions: [] };
    }

    const existingIds = new Set(existing.map((m) => m.id));
    const existingPairs = new Set(
      existing.map((m) => `${m.key.trim().toLowerCase()}::${m.value.trim().toLowerCase()}`)
    );

    const cleaned: SuggestedMemoryCandidate[] = [];
    for (const item of parsed.suggestions.slice(0, 3)) {
      if (!item || typeof item !== 'object') continue;
      const obj = item as Record<string, unknown>;
      const key = typeof obj.key === 'string' ? obj.key.trim().slice(0, 80) : '';
      const value = typeof obj.value === 'string' ? obj.value.trim().slice(0, 500) : '';
      const category =
        obj.category === 'preference' || obj.category === 'fact' || obj.category === 'context'
          ? obj.category
          : 'fact';
      const reason = typeof obj.reason === 'string' ? obj.reason.trim().slice(0, 200) : '';
      const replacesMemoryId =
        typeof obj.replacesMemoryId === 'string' && existingIds.has(obj.replacesMemoryId)
          ? obj.replacesMemoryId
          : undefined;

      if (!key || !value) continue;
      if (existingPairs.has(`${key.toLowerCase()}::${value.toLowerCase()}`)) continue;

      cleaned.push({
        key,
        value,
        category,
        reason,
        replacesMemoryId,
      });
    }

    return { suggestions: cleaned };
  } catch (err) {
    console.error('Memory suggestion extraction failed:', err);
    return { suggestions: [] };
  }
}
