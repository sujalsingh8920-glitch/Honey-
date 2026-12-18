export type LanguageMode = 'auto' | 'en' | 'hi';
export type UiLanguage = 'en' | 'hi';
export type InputMethod = 'text' | 'voice';
export type CapabilityStatus = 'active' | 'planned' | 'unavailable';

export interface ChatMessage {
  id: string;
  conversationId: string;
  role: 'user' | 'assistant';
  content: string;
  languageMode: LanguageMode;
  inputMethod: InputMethod;
  createdAt: string;
}

export interface Conversation {
  id: string;
  title: string;
  languageMode: LanguageMode;
  lastMessagePreview: string;
  messageCount: number;
  createdAt: string;
  updatedAt: string;
  source: 'cloud' | 'local';
}

export interface MemoryRecord {
  id: string;
  key: string;
  value: string;
  category: 'preference' | 'fact' | 'context';
  createdAt: string;
  updatedAt: string;
}

export interface ChatEngineRequest {
  messages: Array<{ role: 'user' | 'assistant'; content: string }>;
  languageMode: LanguageMode;
  memoryContext?: string[];
  signal?: AbortSignal;
}

export interface ChatEngineAdapter {
  readonly id: string;
  readonly isAvailable: boolean;
  streamChat(
    request: ChatEngineRequest,
    onDelta: (chunk: string) => void
  ): Promise<string>;
}

export interface MemorySystemAdapter {
  readonly id: string;
  readonly isEnabled: boolean;
  listMemories(uid?: string | null): Promise<MemoryRecord[]>;
  saveMemory(
    key: string,
    value: string,
    category: MemoryRecord['category'],
    options?: { uid?: string | null; replacesMemoryId?: string }
  ): Promise<MemoryRecord>;
  updateMemory(
    id: string,
    key: string,
    value: string,
    category: MemoryRecord['category'],
    uid?: string | null
  ): Promise<MemoryRecord>;
  deleteMemory(id: string, uid?: string | null): Promise<void>;
  clearMemories(uid?: string | null): Promise<void>;
  retrieveRelevantMemories(memories: MemoryRecord[], queryText: string): MemoryRecord[];
  buildPromptContext(memories: MemoryRecord[], queryText: string): string[];
}

export interface OfflineInferenceAdapter {
  readonly id: string;
  readonly isAvailable: boolean;
  getModelStatus(): { loaded: boolean; modelName: string | null; reason: string };
}

export interface InternetResearchAdapter {
  readonly id: string;
  readonly isAvailable: boolean;
  searchAndSynthesize(query: string): Promise<never>;
}

export interface AutonomousTaskAdapter {
  readonly id: string;
  readonly isAvailable: boolean;
  scheduleTask(instruction: string): Promise<never>;
}

export interface CapabilityModuleDescriptor {
  id: 'online-chat' | 'voice-input' | 'memory-system' | 'offline-ai' | 'internet-research' | 'autonomous-tasks';
  name: string;
  nameHi: string;
  summary: string;
  summaryHi: string;
  status: CapabilityStatus;
  statusLabel: string;
  statusLabelHi: string;
  honestNote: string;
  honestNoteHi: string;
  architectureSlot: string;
}

export const CAPABILITY_MODULES: CapabilityModuleDescriptor[] = [
  {
    id: 'online-chat',
    name: 'Bilingual AI Chat',
    nameHi: 'द्विभाषी AI चैट',
    summary: 'Real-time streaming answers in English and Hindi via secure server-side AI.',
    summaryHi: 'सुरक्षित सर्वर-साइड AI के माध्यम से अंग्रेजी और हिन्दी में तुरंत उत्तर।',
    status: 'active',
    statusLabel: 'Active',
    statusLabelHi: 'सक्रिय',
    honestNote: 'Connected to the secure cloud AI backend for session-based conversations.',
    honestNoteHi: 'सेशन-आधारित बातचीत के लिए सुरक्षित क्लाउड AI बैकएंड से जुड़ा है।',
    architectureSlot: 'ChatEngineAdapter',
  },
  {
    id: 'voice-input',
    name: 'Voice Assistant (Input & TTS)',
    nameHi: 'वॉयस असिस्टेंट (बोलना व सुनना)',
    summary:
      'Speak in Hindi or English to send messages automatically, and listen to natural AI voice replies.',
    summaryHi:
      'हिन्दी या अंग्रेजी में बोलकर सीधे संदेश भेजें और AI के उत्तर प्राकृतिक आवाज़ में सुनें।',
    status: 'active',
    statusLabel: 'Active',
    statusLabelHi: 'सक्रिय',
    honestNote:
      'Supports turn-based speech-to-text and Text-to-Speech playback. Continuous real-time voice calling is not available yet.',
    honestNoteHi:
      'बोलकर संदेश भेजने और उत्तर सुनने की सुविधा सक्रिय है। लाइव वॉयस कॉलिंग अभी उपलब्ध नहीं है।',
    architectureSlot: 'VoiceAssistantAdapter',
  },
  {
    id: 'memory-system',
    name: 'Personal Memory System',
    nameHi: 'पर्सनल मेमोरी सिस्टम',
    summary: 'Remembers your user-approved name, preferences, and facts across new chats.',
    summaryHi: 'आपकी अनुमति से आपका नाम, पसंद और मुख्य बातें नई चैट में भी याद रखता है।',
    status: 'active',
    statusLabel: 'Active',
    statusLabelHi: 'सक्रिय',
    honestNote: 'Asks your permission before saving personal facts, and lets you view, edit, or delete memories anytime.',
    honestNoteHi: 'व्यक्तिगत जानकारी सहेजने से पहले आपकी अनुमति लेता है, और आप कभी भी मेमोरी देख, बदल या हटा सकते हैं।',
    architectureSlot: 'MemorySystemAdapter',
  },
  {
    id: 'offline-ai',
    name: 'Offline On-Device AI',
    nameHi: 'ऑफलाइन ऑन-डिवाइस AI',
    summary: 'Run compact language models locally on your Android device without internet.',
    summaryHi: 'बिना इंटरनेट के सीधे आपके डिवाइस पर छोटे AI मॉडल चलाने की क्षमता।',
    status: 'unavailable',
    statusLabel: 'Not Available Yet',
    statusLabelHi: 'अभी उपलब्ध नहीं',
    honestNote: 'Local on-device inference is not bundled in this version. An internet connection is required to chat.',
    honestNoteHi: 'इस वर्ज़न में ऑफलाइन मॉडल शामिल नहीं है। चैट करने के लिए इंटरनेट आवश्यक है।',
    architectureSlot: 'OfflineInferenceAdapter',
  },
  {
    id: 'internet-research',
    name: 'Live Internet Research',
    nameHi: 'लाइव इंटरनेट रिसर्च',
    summary: 'Search live web sources, verify current events, and cite links automatically.',
    summaryHi: 'लाइव वेब खोज करना, ताज़ा जानकारी जांचना और स्रोत लिंक दिखाना।',
    status: 'unavailable',
    statusLabel: 'Not Available Yet',
    statusLabelHi: 'अभी उपलब्ध नहीं',
    honestNote: 'Web search and live URL retrieval are not connected yet. Responses come from model knowledge only.',
    honestNoteHi: 'लाइव वेब सर्च अभी जुड़ा नहीं है। उत्तर केवल AI मॉडल के ज्ञान पर आधारित हैं।',
    architectureSlot: 'InternetResearchAdapter',
  },
  {
    id: 'autonomous-tasks',
    name: 'Autonomous Tasks',
    nameHi: 'ऑटोनॉमस टास्क',
    summary: 'Execute multi-step reminders, Android shortcuts, and background workflows.',
    summaryHi: 'मल्टी-स्टेप रिमाइंडर, Android शॉर्टकट और बैकग्राउंड कार्य स्वचालित रूप से चलाना।',
    status: 'unavailable',
    statusLabel: 'Not Available Yet',
    statusLabelHi: 'अभी उपलब्ध नहीं',
    honestNote: 'Background device automation and scheduled actions are disabled in this release.',
    honestNoteHi: 'इस रिलीज़ में बैकग्राउंड डिवाइस ऑटोमेशन और शेड्यूल्ड कार्य सक्षम नहीं हैं।',
    architectureSlot: 'AutonomousTaskAdapter',
  },
];
