import type {
  AutonomousTaskAdapter,
  InternetResearchAdapter,
  LanguageMode,
  MemoryRecord,
  MemorySystemAdapter,
  OfflineInferenceAdapter,
  UiLanguage,
} from '../core/capabilities';
import {
  clearCloudMemories,
  clearLocalMemories,
  deleteCloudMemory,
  deleteLocalMemory,
  listCloudMemories,
  loadLocalMemories,
  saveCloudMemory,
  saveLocalMemory,
  updateCloudMemory,
  updateLocalMemory,
} from './memoryRepository';

export class CapabilityUnavailableError extends Error {
  constructor(moduleName: string) {
    super(`${moduleName} is not active in UNKNOWN AI yet.`);
    this.name = 'CapabilityUnavailableError';
  }
}

export interface MemorySuggestion {
  id: string;
  key: string;
  value: string;
  category: MemoryRecord['category'];
  reason: string;
  replacesMemoryId?: string;
}

const IDENTITY_OR_PREF_KEY_REGEX =
  /\b(name|naam|language|lang|tone|style|preference|prefer|goal|role|city|location|study|work)\b|नाम|भाषा|पसंद|शैली/i;

function tokenizeForRetrieval(text: string): Set<string> {
  const cleaned = text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2);
  return new Set(cleaned);
}

/**
 * Active persistent memory adapter supporting user-approved facts and preferences,
 * cross-chat retrieval, and Firestore cloud sync (with local device fallback).
 */
export class PersistentMemorySystemAdapter implements MemorySystemAdapter {
  public readonly id = 'persistent-memory-system';
  public readonly isEnabled = true;

  public async listMemories(uid?: string | null): Promise<MemoryRecord[]> {
    if (uid) {
      return listCloudMemories(uid);
    }
    return loadLocalMemories();
  }

  public async saveMemory(
    key: string,
    value: string,
    category: MemoryRecord['category'],
    options?: { uid?: string | null; replacesMemoryId?: string }
  ): Promise<MemoryRecord> {
    if (options?.uid) {
      return saveCloudMemory(options.uid, key, value, category, options.replacesMemoryId);
    }
    return saveLocalMemory(key, value, category, options?.replacesMemoryId);
  }

  public async updateMemory(
    id: string,
    key: string,
    value: string,
    category: MemoryRecord['category'],
    uid?: string | null
  ): Promise<MemoryRecord> {
    if (uid) {
      return updateCloudMemory(uid, id, key, value, category);
    }
    return updateLocalMemory(id, key, value, category);
  }

  public async deleteMemory(id: string, uid?: string | null): Promise<void> {
    if (uid) {
      await deleteCloudMemory(uid, id);
      return;
    }
    deleteLocalMemory(id);
  }

  public async clearMemories(uid?: string | null): Promise<void> {
    if (uid) {
      await clearCloudMemories(uid);
      return;
    }
    clearLocalMemories();
  }

  public retrieveRelevantMemories(memories: MemoryRecord[], queryText: string): MemoryRecord[] {
    if (memories.length === 0) return [];

    const queryTokens = tokenizeForRetrieval(queryText);

    const scored = memories.map((mem, index) => {
      let score = 0;

      // Always keep user's name and preferences available across every new conversation
      if (mem.category === 'preference') score += 50;
      if (IDENTITY_OR_PREF_KEY_REGEX.test(mem.key)) score += 45;

      // Boost keyword/topic match against the current conversation prompt
      const memTokens = tokenizeForRetrieval(`${mem.key} ${mem.value}`);
      let overlap = 0;
      for (const tok of queryTokens) {
        if (memTokens.has(tok)) {
          overlap += 1;
        }
      }
      score += overlap * 25;

      // Gentle recency preference
      score += Math.max(0, 10 - index * 0.2);

      return { mem, score, overlap };
    });

    scored.sort((a, b) => b.score - a.score);

    // Retrieve up to 12 memories: all core preferences/identity + top relevant facts/context
    return scored.slice(0, 12).map((item) => item.mem);
  }

  public buildPromptContext(memories: MemoryRecord[], queryText: string): string[] {
    const selected = this.retrieveRelevantMemories(memories, queryText);
    return selected.map((m) => `[${m.category}] ${m.key}: ${m.value}`);
  }
}

export async function fetchMemorySuggestions(params: {
  userMessage: string;
  existingMemories: MemoryRecord[];
  languageMode: LanguageMode;
  uiLanguage: UiLanguage;
}): Promise<MemorySuggestion[]> {
  try {
    const res = await fetch('/api/ai/memory/suggest', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userMessage: params.userMessage,
        existingMemories: params.existingMemories.slice(0, 40).map((m) => ({
          id: m.id,
          key: m.key,
          value: m.value,
          category: m.category,
        })),
        languageMode: params.languageMode,
        uiLanguage: params.uiLanguage,
      }),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      suggestions?: Array<{
        key: string;
        value: string;
        category: MemoryRecord['category'];
        reason: string;
        replacesMemoryId?: string;
      }>;
    };
    if (!Array.isArray(data.suggestions)) return [];
    return data.suggestions.map((s, idx) => ({
      id: `sug_${Date.now()}_${idx}`,
      key: s.key,
      value: s.value,
      category: s.category,
      reason: s.reason,
      replacesMemoryId: s.replacesMemoryId,
    }));
  } catch {
    return [];
  }
}

export class PlannedOfflineInferenceAdapter implements OfflineInferenceAdapter {
  public readonly id = 'planned-offline-ai';
  public readonly isAvailable = false;

  public getModelStatus() {
    return {
      loaded: false,
      modelName: null,
      reason: 'On-device offline models are not bundled yet.',
    };
  }
}

export class PlannedInternetResearchAdapter implements InternetResearchAdapter {
  public readonly id = 'planned-internet-research';
  public readonly isAvailable = false;

  public async searchAndSynthesize(): Promise<never> {
    throw new CapabilityUnavailableError('Live Internet Research');
  }
}

export class PlannedAutonomousTaskAdapter implements AutonomousTaskAdapter {
  public readonly id = 'planned-autonomous-tasks';
  public readonly isAvailable = false;

  public async scheduleTask(): Promise<never> {
    throw new CapabilityUnavailableError('Autonomous Tasks');
  }
}

export const memoryAdapter: MemorySystemAdapter = new PersistentMemorySystemAdapter();
export const offlineAdapter: OfflineInferenceAdapter = new PlannedOfflineInferenceAdapter();
export const researchAdapter: InternetResearchAdapter = new PlannedInternetResearchAdapter();
export const taskAdapter: AutonomousTaskAdapter = new PlannedAutonomousTaskAdapter();
