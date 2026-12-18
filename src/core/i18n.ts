import type { UiLanguage } from '../core/capabilities';

export interface UiCopy {
  brandName: string;
  navChat: string;
  navHistory: string;
  navMemory: string;
  navModules: string;
  newChat: string;
  welcomeHeadline: string;
  welcomeSubtitle: string;
  promptStartersLabel: string;
  inputPlaceholder: string;
  voiceStart: string;
  voiceListening: string;
  voiceTranscribing: string;
  voiceStop: string;
  send: string;
  stopGenerating: string;
  languageLabel: string;
  langAuto: string;
  langEnglish: string;
  langHindi: string;
  uiLangToggle: string;
  historyTitle: string;
  historySubtitleCloud: string;
  historySubtitleLocal: string;
  noHistoryTitle: string;
  noHistoryBody: string;
  signInGoogle: string;
  signOut: string;
  signedInAs: string;
  localModeLabel: string;
  cloudSyncLabel: string;
  memoryTitle: string;
  memoryBannerTitle: string;
  memoryBannerBody: string;
  memorySessionTitle: string;
  memorySessionBody: string;
  memoryArchitectureTitle: string;
  memoryArchitectureBody: string;
  modulesTitle: string;
  modulesSubtitle: string;
  copyMessage: string;
  copied: string;
  deleteChat: string;
  voiceBadge: string;
  thinkingLabel: string;
  msgsShort: string;
  justNow: string;
  memoryActiveCountLabel: string;
  cloudFallbackNotice: string;
  memorySubtitleCloud: string;
  memorySubtitleLocal: string;
  memoryAddBtn: string;
  memoryAddTitle: string;
  memoryKeyLabel: string;
  memoryValueLabel: string;
  memoryCategoryLabel: string;
  memoryCatAll: string;
  memoryCatPreference: string;
  memoryCatFact: string;
  memoryCatContext: string;
  memorySaveBtn: string;
  memoryCancelBtn: string;
  memoryEditBtn: string;
  memoryDeleteBtn: string;
  memoryClearAllBtn: string;
  memoryConfirmClearBtn: string;
  memorySearchPlaceholder: string;
  memoryEmptyTitle: string;
  memoryEmptyBody: string;
  memoryCountLabel: string;
  memoryPromptTitle: string;
  memoryPromptSubtitle: string;
  memoryApproveBtn: string;
  memoryDismissBtn: string;
  memoryUpdateTag: string;
  memoryActiveNotice: string;
  memoryManageLink: string;
  listenBtn: string;
  preparingAudio: string;
  stopAudio: string;
  autoSpeakLabel: string;
  autoSpeakTitle: string;
  openSidebar: string;
  closeSidebar: string;
  historySearchPlaceholder: string;
  historyLoadingMessages: string;
}

export const UI_COPY: Record<UiLanguage, UiCopy> = {
  en: {
    brandName: 'UNKNOWN AI',
    navChat: 'Chat',
    navHistory: 'History',
    navMemory: 'Memory',
    navModules: 'Modules',
    newChat: 'New Chat',
    welcomeHeadline: 'Ask anything in English or Hindi',
    welcomeSubtitle:
      'A calm, beginner-friendly AI assistant. Type or speak naturally in हिन्दी or English.',
    promptStartersLabel: 'Try asking',
    inputPlaceholder: 'Type a message in English or हिन्दी...',
    voiceStart: 'Voice input',
    voiceListening: 'Listening... speak now',
    voiceTranscribing: 'Transcribing audio...',
    voiceStop: 'Stop',
    send: 'Send',
    stopGenerating: 'Stop',
    languageLabel: 'Reply language',
    langAuto: 'Auto',
    langEnglish: 'English',
    langHindi: 'हिन्दी',
    uiLangToggle: 'हिन्दी UI',
    historyTitle: 'Conversation History',
    historySubtitleCloud: 'Synced privately to your Google account',
    historySubtitleLocal: 'Saved locally on this device · Sign in to sync',
    noHistoryTitle: 'No saved conversations yet',
    noHistoryBody: 'Start a chat in English or Hindi and your conversations will appear here.',
    signInGoogle: 'Sign in with Google',
    signOut: 'Sign out',
    signedInAs: 'Cloud Sync',
    localModeLabel: 'Device Storage',
    cloudSyncLabel: 'Cloud Synced',
    memoryTitle: 'Memory System',
    memoryBannerTitle: 'Personal Memory is planned for a future update',
    memoryBannerBody:
      'UNKNOWN AI v1.0 does not save long-term personal facts across separate chats yet. We show this honestly instead of pretending memory is active.',
    memorySessionTitle: 'What works right now',
    memorySessionBody:
      'Within the active chat, UNKNOWN AI remembers your messages in the current conversation so you can ask follow-up questions in English or Hindi.',
    memoryArchitectureTitle: 'Ready for future activation',
    memoryArchitectureBody:
      'The MemorySystemAdapter interface and private database schema are already built into the app architecture so personal memory can be added cleanly later.',
    modulesTitle: 'Assistant Modules',
    modulesSubtitle:
      'Clear overview of what works today and what is reserved in the modular architecture for future releases.',
    copyMessage: 'Copy',
    copied: 'Copied',
    deleteChat: 'Delete conversation',
    voiceBadge: 'Voice',
    thinkingLabel: 'UNKNOWN AI is thinking...',
    msgsShort: 'msgs',
    justNow: 'Just now',
    memoryActiveCountLabel: 'Active session messages',
    cloudFallbackNotice: 'Could not sync with cloud. Saved safely on this device.',
    memorySubtitleCloud: 'Synced privately to your Google account · Retrieved when new chats start',
    memorySubtitleLocal: 'Saved on this device · Sign in to sync across devices',
    memoryAddBtn: 'Add Memory',
    memoryAddTitle: 'Add a personal memory',
    memoryKeyLabel: 'Label (e.g. Name, Reply Style, Goal)',
    memoryValueLabel: 'Details (e.g. Aarav, Prefer short Hindi replies)',
    memoryCategoryLabel: 'Category',
    memoryCatAll: 'All',
    memoryCatPreference: 'Preference',
    memoryCatFact: 'Fact',
    memoryCatContext: 'Context',
    memorySaveBtn: 'Save',
    memoryCancelBtn: 'Cancel',
    memoryEditBtn: 'Edit',
    memoryDeleteBtn: 'Delete',
    memoryClearAllBtn: 'Clear all',
    memoryConfirmClearBtn: 'Confirm clear all',
    memorySearchPlaceholder: 'Search saved memories...',
    memoryEmptyTitle: 'No saved memories yet',
    memoryEmptyBody:
      'Share your name or preferences in chat and approve saving them, or add one manually above.',
    memoryCountLabel: 'Saved memories',
    memoryPromptTitle: 'Save to permanent memory?',
    memoryPromptSubtitle:
      'UNKNOWN AI asks your permission before saving personal details for future chats.',
    memoryApproveBtn: 'Save to Memory',
    memoryDismissBtn: "Don't Save",
    memoryUpdateTag: 'Updates existing',
    memoryActiveNotice: 'saved memories retrieved for this chat',
    memoryManageLink: 'Manage',
    listenBtn: 'Listen',
    preparingAudio: 'Preparing...',
    stopAudio: 'Stop',
    autoSpeakLabel: 'Auto-speak',
    autoSpeakTitle: 'Automatically read AI replies aloud',
    openSidebar: 'Open sidebar and chat history',
    closeSidebar: 'Close sidebar',
    historySearchPlaceholder: 'Search saved chats...',
    historyLoadingMessages: 'Loading conversation...',
  },
  hi: {
    brandName: 'UNKNOWN AI',
    navChat: 'चैट',
    navHistory: 'इतिहास',
    navMemory: 'मेमोरी',
    navModules: 'मॉड्यूल',
    newChat: 'नई चैट',
    welcomeHeadline: 'अंग्रेजी या हिन्दी में कुछ भी पूछें',
    welcomeSubtitle:
      'एक सरल और आधुनिक AI सहायक। आप हिन्दी या अंग्रेजी में लिखकर या बोलकर बात कर सकते हैं।',
    promptStartersLabel: 'शुरुआत करने के लिए पूछें',
    inputPlaceholder: 'हिन्दी या English में संदेश लिखें...',
    voiceStart: 'बोलकर लिखें',
    voiceListening: 'सुन रहा हूँ... अभी बोलें',
    voiceTranscribing: 'ऑडियो लिखा जा रहा है...',
    voiceStop: 'रोकें',
    send: 'भेजें',
    stopGenerating: 'रोकें',
    languageLabel: 'उत्तर की भाषा',
    langAuto: 'ऑटो',
    langEnglish: 'English',
    langHindi: 'हिन्दी',
    uiLangToggle: 'English UI',
    historyTitle: 'बातचीत का इतिहास',
    historySubtitleCloud: 'आपके Google खाते में सुरक्षित रूप से सहेजा गया',
    historySubtitleLocal: 'इस डिवाइस पर सहेजा गया · सिंक करने के लिए साइन इन करें',
    noHistoryTitle: 'अभी कोई पुरानी चैट नहीं है',
    noHistoryBody: 'हिन्दी या अंग्रेजी में नई बातचीत शुरू करें, वह यहाँ दिखाई देगी।',
    signInGoogle: 'Google से साइन इन करें',
    signOut: 'साइन आउट',
    signedInAs: 'क्लाउड सिंक',
    localModeLabel: 'लोकल स्टोरेज',
    cloudSyncLabel: 'क्लाउड सिंक',
    memoryTitle: 'मेमोरी सिस्टम',
    memoryBannerTitle: 'पर्सनल मेमोरी सिस्टम भविष्य के अपडेट में जोड़ा जाएगा',
    memoryBannerBody:
      'UNKNOWN AI v1.0 अभी अलग-अलग चैट के बीच आपकी व्यक्तिगत बातें स्थायी रूप से याद नहीं रखता। जो सुविधा अभी चालू नहीं है, उसे हम झूठा दिखावा नहीं करते।',
    memorySessionTitle: 'अभी क्या काम करता है',
    memorySessionBody:
      'मौजूदा चैट के अंदर UNKNOWN AI आपके पिछले संदेश याद रखता है, ताकि आप हिन्दी या अंग्रेजी में आगे के सवाल पूछ सकें।',
    memoryArchitectureTitle: 'भविष्य के लिए तैयार आर्किटेक्चर',
    memoryArchitectureBody:
      'MemorySystemAdapter और सुरक्षित डेटाबेस स्कीमा पहले से तैयार हैं ताकि बाद में पर्सनल मेमोरी आसानी से जोड़ी जा सके।',
    modulesTitle: 'असिस्टेंट मॉड्यूल',
    modulesSubtitle:
      'जानें कि इस वर्ज़न में कौन-सी सुविधाएँ सक्रिय हैं और भविष्य के लिए कौन-से मॉड्यूल तैयार किए गए हैं।',
    copyMessage: 'कॉपी करें',
    copied: 'कॉपी हुआ',
    deleteChat: 'चैट हटाएं',
    voiceBadge: 'वॉयस',
    thinkingLabel: 'UNKNOWN AI सोच रहा है...',
    msgsShort: 'संदेश',
    justNow: 'अभी',
    memoryActiveCountLabel: 'सक्रिय सेशन संदेश',
    cloudFallbackNotice: 'क्लाउड सिंक नहीं हो सका। चैट इस डिवाइस पर सहेजी गई है।',
    memorySubtitleCloud: 'आपके Google खाते में सुरक्षित · नई चैट शुरू होने पर उपयोग की जाती है',
    memorySubtitleLocal: 'इस डिवाइस पर सहेजा गया · सिंक करने के लिए साइन इन करें',
    memoryAddBtn: 'मेमोरी जोड़ें',
    memoryAddTitle: 'नई व्यक्तिगत मेमोरी जोड़ें',
    memoryKeyLabel: 'शीर्षक (जैसे: नाम, भाषा पसंद, लक्ष्य)',
    memoryValueLabel: 'विवरण (जैसे: आरव, आसान हिन्दी उत्तर पसंद हैं)',
    memoryCategoryLabel: 'श्रेणी',
    memoryCatAll: 'सभी',
    memoryCatPreference: 'पसंद',
    memoryCatFact: 'तथ्य',
    memoryCatContext: 'संदर्भ',
    memorySaveBtn: 'सहेजें',
    memoryCancelBtn: 'रद्द करें',
    memoryEditBtn: 'संपादित करें',
    memoryDeleteBtn: 'हटाएं',
    memoryClearAllBtn: 'सभी हटाएं',
    memoryConfirmClearBtn: 'हटाने की पुष्टि करें',
    memorySearchPlaceholder: 'मेमोरी खोजें...',
    memoryEmptyTitle: 'अभी कोई मेमोरी सहेजी नहीं गई है',
    memoryEmptyBody:
      'चैट में अपना नाम या पसंद बताएं और सहेजने की अनुमति दें, या ऊपर से खुद जोड़ें।',
    memoryCountLabel: 'सहेजी गई मेमोरी',
    memoryPromptTitle: 'क्या इसे स्थायी मेमोरी में सहेजें?',
    memoryPromptSubtitle:
      'UNKNOWN AI भविष्य की चैट के लिए कोई भी व्यक्तिगत बात सहेजने से पहले आपकी अनुमति लेता है।',
    memoryApproveBtn: 'मेमोरी में सहेजें',
    memoryDismissBtn: 'नहीं, रहने दें',
    memoryUpdateTag: 'मौजूदा अपडेट',
    memoryActiveNotice: 'सहेजी गई मेमोरी इस चैट में सक्रिय',
    memoryManageLink: 'प्रबंधित करें',
    listenBtn: 'सुनें',
    preparingAudio: 'तैयार...',
    stopAudio: 'रोकें',
    autoSpeakLabel: 'ऑटो-स्पीक',
    autoSpeakTitle: 'AI के उत्तर अपने आप बोलकर सुनाएं',
    openSidebar: 'साइडबार और चैट इतिहास खोलें',
    closeSidebar: 'साइडबार बंद करें',
    historySearchPlaceholder: 'पुरानी चैट खोजें...',
    historyLoadingMessages: 'पुरानी बातचीत लोड हो रही है...',
  },
};

export interface StarterPrompt {
  id: string;
  languageTag: string;
  title: string;
  prompt: string;
}

export const STARTER_PROMPTS: StarterPrompt[] = [
  {
    id: 'starter-en-1',
    languageTag: 'English',
    title: 'Explain simply',
    prompt: 'Explain how artificial intelligence works in simple everyday words.',
  },
  {
    id: 'starter-hi-1',
    languageTag: 'हिन्दी',
    title: 'आसान भाषा में समझें',
    prompt: 'AI (आर्टिफिशियल इंटेलिजेंस) क्या है? मुझे आसान हिन्दी में समझाओ।',
  },
  {
    id: 'starter-en-2',
    languageTag: 'English',
    title: 'Plan my day',
    prompt: 'Help me create a clean 3-hour focused study and break schedule for today.',
  },
  {
    id: 'starter-hi-2',
    languageTag: 'हिन्दी',
    title: 'ईमेल लिखने में मदद',
    prompt: 'ऑफिस से एक दिन की छुट्टी के लिए विनम्र ईमेल हिन्दी और अंग्रेजी में लिखकर दो।',
  },
];
