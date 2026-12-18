import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  BrainCircuit,
  Cpu,
  History,
  Languages,
  Menu,
  MessageSquare,
  Plus,
  WifiOff,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { registerSW } from 'virtual:pwa-register';
import { ChatView } from './components/ChatView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HistoryView } from './components/HistoryView';
import { MemoryView } from './components/MemoryView';
import { ModulesView } from './components/ModulesView';
import { SidebarPanel, type SidebarTab } from './components/SidebarPanel';
import type {
  ChatMessage,
  Conversation,
  InputMethod,
  LanguageMode,
  MemoryRecord,
  UiLanguage,
} from './core/capabilities';
import { UI_COPY } from './core/i18n';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { useVoiceOutput } from './hooks/useVoiceOutput';
import { auth, googleProvider } from './lib/firebase';
import { activeChatEngine } from './modules/chatAdapter';
import {
  fetchMemorySuggestions,
  memoryAdapter,
  type MemorySuggestion,
} from './modules/futureAdapters';
import { loadLocalMemories } from './modules/memoryRepository';
import {
  createOrderedMessageId,
  createSafeId,
  deleteCloudConversation,
  deleteLocalConversation,
  ensureCloudUserProfile,
  listCloudConversations,
  listCloudMessages,
  loadLastActiveConversationId,
  loadLocalConversations,
  loadLocalMessages,
  loadLocalPreferences,
  persistCloudTurn,
  persistLocalTurn,
  saveCloudPreferences,
  saveLastActiveConversationId,
  saveLocalPreferences,
  updateCloudConversationTitle,
  updateLocalConversationTitle,
} from './modules/historyRepository';

type ActiveTab = SidebarTab;

function UnknownAiApp() {
  const initialPrefs = loadLocalPreferences();
  const [uiLanguage, setUiLanguage] = useState<UiLanguage>(initialPrefs.uiLanguage);
  const [languageMode, setLanguageMode] = useState<LanguageMode>(initialPrefs.preferredLanguage);
  const [activeTab, setActiveTab] = useState<ActiveTab>('chat');

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);

  const [conversations, setConversations] = useState<Conversation[]>(() =>
    loadLocalConversations()
  );
  const [activeConversationId, setActiveConversationId] = useState<string | null>(() => {
    const savedId = loadLastActiveConversationId();
    const local = loadLocalConversations();
    return savedId && local.some((c) => c.id === savedId) ? savedId : null;
  });
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    const savedId = loadLastActiveConversationId();
    const local = loadLocalConversations();
    return savedId && local.some((c) => c.id === savedId) ? loadLocalMessages(savedId) : [];
  });
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingText, setStreamingText] = useState('');
  const [chatError, setChatError] = useState<string | null>(null);
  const [serverAiReady, setServerAiReady] = useState<boolean | null>(null);

  const [memories, setMemories] = useState<MemoryRecord[]>(() => loadLocalMemories());
  const [isLoadingMemories, setIsLoadingMemories] = useState(false);
  const [pendingSuggestions, setPendingSuggestions] = useState<MemorySuggestion[]>([]);
  const [isSavingMemory, setIsSavingMemory] = useState(false);
  const [retrievedMemories, setRetrievedMemories] = useState<MemoryRecord[]>(() =>
    memoryAdapter.retrieveRelevantMemories(loadLocalMemories(), '')
  );

  const [autoSpeak, setAutoSpeak] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('unknown_ai_autospeak');
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });

  const abortControllerRef = useRef<AbortController | null>(null);
  const userInitiatedAbortRef = useRef(false);
  const currentConversationIdRef = useRef<string | null>(null);
  currentConversationIdRef.current = activeConversationId;
  const autoSpeakRef = useRef(autoSpeak);
  autoSpeakRef.current = autoSpeak;
  const copy = UI_COPY[uiLanguage];
  const isOnline = useOnlineStatus();

  useEffect(() => {
    registerSW({ immediate: true });
  }, []);

  const {
    playingMessageId,
    loadingMessageId,
    ttsError,
    playMessage,
    stopPlayback,
    unlockAudio,
    clearTtsError,
  } = useVoiceOutput(uiLanguage);

  const handleToggleAutoSpeak = useCallback(() => {
    setAutoSpeak((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('unknown_ai_autospeak', String(next));
      } catch {
        // Ignore storage error
      }
      return next;
    });
  }, []);

  // Check backend capabilities health once
  useEffect(() => {
    let active = true;
    fetch('/api/capabilities')
      .then((res) => res.json())
      .then((data: { aiReady?: boolean }) => {
        if (active) setServerAiReady(Boolean(data.aiReady));
      })
      .catch(() => {
        if (active) setServerAiReady(null);
      });
    return () => {
      active = false;
    };
  }, []);

  // Firebase Auth readiness gate + load history
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  // Close mobile sidebar drawer on Escape
  useEffect(() => {
    if (!isMobileSidebarOpen) return;
    const onKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') setIsMobileSidebarOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isMobileSidebarOpen]);

  useEffect(() => {
    if (!authReady) return;
    let cancelled = false;

    async function syncHistoryOnAuthChange() {
      setIsLoadingMemories(true);
      const localConvs = loadLocalConversations();
      const lastActiveId = loadLastActiveConversationId();

      if (user) {
        try {
          const prefs = await ensureCloudUserProfile(
            user.uid,
            user.displayName || user.email || 'UNKNOWN AI User',
            { preferredLanguage: languageMode, uiLanguage }
          );
          if (cancelled) return;
          setLanguageMode(prefs.preferredLanguage);
          setUiLanguage(prefs.uiLanguage);

          const [cloudConvs, cloudMemories] = await Promise.all([
            listCloudConversations(user.uid),
            memoryAdapter.listMemories(user.uid),
          ]);
          if (cancelled) return;

          // Merge any local-only chats not yet in cloud so nothing is lost on sign-in
          const cloudIds = new Set(cloudConvs.map((c) => c.id));
          const mergedConvs = [
            ...cloudConvs,
            ...localConvs.filter((c) => !cloudIds.has(c.id)),
          ].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

          setConversations(mergedConvs);
          setMemories(cloudMemories);
          setPendingSuggestions([]);

          const restoredConv = lastActiveId
            ? mergedConvs.find((c) => c.id === lastActiveId) ?? null
            : null;
          if (restoredConv) {
            setActiveConversationId(restoredConv.id);
            setRetrievedMemories(
              memoryAdapter.retrieveRelevantMemories(cloudMemories, restoredConv.title)
            );
            if (restoredConv.source === 'cloud') {
              const restoredMsgs = await listCloudMessages(user.uid, restoredConv.id);
              if (!cancelled) setMessages(restoredMsgs);
            } else {
              setMessages(loadLocalMessages(restoredConv.id));
            }
          } else {
            setActiveConversationId(null);
            setMessages([]);
            setRetrievedMemories(memoryAdapter.retrieveRelevantMemories(cloudMemories, ''));
          }
        } catch (err) {
          console.error('Failed loading cloud data:', err);
          if (!cancelled) {
            setChatError(
              uiLanguage === 'hi'
                ? 'क्लाउड इतिहास लोड नहीं हो सका। डिवाइस स्टोरेज का उपयोग किया जा रहा है।'
                : 'Could not load cloud history. Using device storage.'
            );
            const localMems = loadLocalMemories();
            setConversations(localConvs);
            setMemories(localMems);
            const restoredLocal = lastActiveId
              ? localConvs.find((c) => c.id === lastActiveId) ?? null
              : null;
            if (restoredLocal) {
              setActiveConversationId(restoredLocal.id);
              setMessages(loadLocalMessages(restoredLocal.id));
              setRetrievedMemories(
                memoryAdapter.retrieveRelevantMemories(localMems, restoredLocal.title)
              );
            } else {
              setRetrievedMemories(memoryAdapter.retrieveRelevantMemories(localMems, ''));
            }
          }
        } finally {
          if (!cancelled) setIsLoadingMemories(false);
        }
      } else {
        const localMems = loadLocalMemories();
        setConversations(localConvs);
        setMemories(localMems);
        setPendingSuggestions([]);

        const restoredLocal = lastActiveId
          ? localConvs.find((c) => c.id === lastActiveId) ?? null
          : null;
        if (restoredLocal) {
          setActiveConversationId(restoredLocal.id);
          setMessages(loadLocalMessages(restoredLocal.id));
          setRetrievedMemories(
            memoryAdapter.retrieveRelevantMemories(localMems, restoredLocal.title)
          );
        } else {
          setActiveConversationId(null);
          setMessages([]);
          setRetrievedMemories(memoryAdapter.retrieveRelevantMemories(localMems, ''));
        }
        setIsLoadingMemories(false);
      }
    }

    void syncHistoryOnAuthChange();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady, user?.uid]);

  const handleToggleUiLanguage = useCallback(() => {
    const nextUi: UiLanguage = uiLanguage === 'en' ? 'hi' : 'en';
    setUiLanguage(nextUi);
    const nextPrefs = { preferredLanguage: languageMode, uiLanguage: nextUi };
    saveLocalPreferences(nextPrefs);
    if (user) {
      void saveCloudPreferences(user.uid, user.displayName || 'User', nextPrefs);
    }
  }, [languageMode, uiLanguage, user]);

  const handleChangeLanguageMode = useCallback(
    (mode: LanguageMode) => {
      setLanguageMode(mode);
      const nextPrefs = { preferredLanguage: mode, uiLanguage };
      saveLocalPreferences(nextPrefs);
      if (user) {
        void saveCloudPreferences(user.uid, user.displayName || 'User', nextPrefs);
      }
    },
    [uiLanguage, user]
  );

  const handleNewChat = useCallback(() => {
    stopPlayback();
    setIsMobileSidebarOpen(false);
    if (abortControllerRef.current) {
      userInitiatedAbortRef.current = true;
      abortControllerRef.current.abort();
    }
    setIsStreaming(false);
    setStreamingText('');
    setChatError(null);
    setPendingSuggestions([]);
    setActiveConversationId(null);
    saveLastActiveConversationId(null);
    setMessages([]);
    setRetrievedMemories(memoryAdapter.retrieveRelevantMemories(memories, ''));
    setActiveTab('chat');
  }, [memories, stopPlayback]);

  const handleSelectConversation = useCallback(
    async (conv: Conversation) => {
      stopPlayback();
      setIsMobileSidebarOpen(false);
      if (abortControllerRef.current) {
        userInitiatedAbortRef.current = true;
        abortControllerRef.current.abort();
      }
      setIsStreaming(false);
      setStreamingText('');
      setChatError(null);
      setPendingSuggestions([]);
      setActiveConversationId(conv.id);
      saveLastActiveConversationId(conv.id);
      setLanguageMode(conv.languageMode);
      setRetrievedMemories(memoryAdapter.retrieveRelevantMemories(memories, conv.title));
      setActiveTab('chat');

      if (user && conv.source === 'cloud') {
        try {
          const loaded = await listCloudMessages(user.uid, conv.id);
          if (currentConversationIdRef.current === conv.id) {
            setMessages(loaded);
          }
        } catch (err) {
          setChatError(err instanceof Error ? err.message : 'Unable to load conversation messages.');
        }
      } else {
        setMessages(loadLocalMessages(conv.id));
      }
    },
    [memories, stopPlayback, user]
  );

  const handleDeleteConversation = useCallback(
    async (convId: string) => {
      const target = conversations.find((c) => c.id === convId);
      setConversations((prev) => prev.filter((c) => c.id !== convId));
      if (activeConversationId === convId) {
        stopPlayback();
        if (abortControllerRef.current) {
          userInitiatedAbortRef.current = true;
          abortControllerRef.current.abort();
        }
        setIsStreaming(false);
        setStreamingText('');
        setPendingSuggestions([]);
        setActiveConversationId(null);
        saveLastActiveConversationId(null);
        setMessages([]);
      }

      deleteLocalConversation(convId);
      if (user && target?.source === 'cloud') {
        try {
          await deleteCloudConversation(user.uid, convId);
        } catch (err) {
          setChatError(
            err instanceof Error
              ? err.message
              : uiLanguage === 'hi'
                ? 'क्लाउड से चैट हटाने में समस्या आई।'
                : 'Failed to delete conversation from cloud.'
          );
        }
      }
    },
    [activeConversationId, conversations, stopPlayback, uiLanguage, user]
  );

  const handleSignIn = useCallback(async () => {
    setIsSigningIn(true);
    setChatError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return;
      }
      if (code === 'auth/popup-blocked') {
        setChatError(
          uiLanguage === 'hi'
            ? 'ब्राउज़र ने साइन-इन पॉपअप ब्लॉक कर दिया। कृपया पॉपअप अनुमति दें या डिवाइस स्टोरेज का उपयोग जारी रखें।'
            : 'Sign-in popup was blocked by the browser. Allow popups or continue using device storage.'
        );
        return;
      }
      const msg = err instanceof Error ? err.message : 'Google sign-in was cancelled.';
      setChatError(msg);
    } finally {
      setIsSigningIn(false);
    }
  }, [uiLanguage]);

  const handleSignOut = useCallback(async () => {
    try {
      await signOut(auth);
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Sign-out failed.');
    }
  }, []);

  const handleStopStreaming = useCallback(() => {
    stopPlayback();
    if (abortControllerRef.current) {
      userInitiatedAbortRef.current = true;
      abortControllerRef.current.abort();
    }
  }, [stopPlayback]);

  const handleAddMemory = useCallback(
    async (key: string, value: string, category: MemoryRecord['category']) => {
      const saved = await memoryAdapter.saveMemory(key, value, category, { uid: user?.uid });
      setMemories((prev) => {
        const next = [saved, ...prev.filter((m) => m.id !== saved.id)];
        setRetrievedMemories(
          memoryAdapter.retrieveRelevantMemories(next, messages[0]?.content ?? '')
        );
        return next;
      });
    },
    [messages, user?.uid]
  );

  const handleUpdateMemory = useCallback(
    async (id: string, key: string, value: string, category: MemoryRecord['category']) => {
      const updated = await memoryAdapter.updateMemory(id, key, value, category, user?.uid);
      setMemories((prev) => {
        const next = prev.map((m) => (m.id === id ? updated : m));
        setRetrievedMemories(
          memoryAdapter.retrieveRelevantMemories(next, messages[0]?.content ?? '')
        );
        return next;
      });
    },
    [messages, user?.uid]
  );

  const handleDeleteMemory = useCallback(
    async (id: string) => {
      await memoryAdapter.deleteMemory(id, user?.uid);
      setMemories((prev) => {
        const next = prev.filter((m) => m.id !== id);
        setRetrievedMemories(
          memoryAdapter.retrieveRelevantMemories(next, messages[0]?.content ?? '')
        );
        return next;
      });
    },
    [messages, user?.uid]
  );

  const handleClearAllMemories = useCallback(async () => {
    await memoryAdapter.clearMemories(user?.uid);
    setMemories([]);
    setRetrievedMemories([]);
  }, [user?.uid]);

  const handleApproveMemorySuggestions = useCallback(
    async (approved: MemorySuggestion[]) => {
      if (approved.length === 0 || isSavingMemory) return;
      setIsSavingMemory(true);
      try {
        let updatedList = [...memories];
        for (const item of approved) {
          const saved = await memoryAdapter.saveMemory(item.key, item.value, item.category, {
            uid: user?.uid,
            replacesMemoryId: item.replacesMemoryId,
          });
          updatedList = [saved, ...updatedList.filter((m) => m.id !== saved.id)];
        }
        setMemories(updatedList);
        setRetrievedMemories(
          memoryAdapter.retrieveRelevantMemories(updatedList, messages[0]?.content ?? '')
        );
        setPendingSuggestions([]);
      } catch (err) {
        setChatError(err instanceof Error ? err.message : 'Unable to save memory.');
      } finally {
        setIsSavingMemory(false);
      }
    },
    [isSavingMemory, memories, messages, user?.uid]
  );

  const handleDismissMemorySuggestions = useCallback(() => {
    setPendingSuggestions([]);
  }, []);

  const handleSendMessage = useCallback(
    async (text: string, inputMethod: InputMethod) => {
      const trimmed = text.trim();
      if (!trimmed || isStreaming) return;

      setChatError(null);
      setPendingSuggestions([]);
      const convId = activeConversationId ?? createSafeId('conv');
      const turnMs = Date.now();
      const nowIso = new Date(turnMs).toISOString();

      const userMessage: ChatMessage = {
        id: createOrderedMessageId('user', turnMs),
        conversationId: convId,
        role: 'user',
        content: trimmed,
        languageMode,
        inputMethod,
        createdAt: nowIso,
      };

      const optimisticHistory = [...messages, userMessage];
      setMessages(optimisticHistory);
      setActiveConversationId(convId);
      setIsStreaming(true);
      setStreamingText('');

      const controller = new AbortController();
      userInitiatedAbortRef.current = false;
      abortControllerRef.current = controller;

      try {
        const querySeed = messages.length === 0 ? trimmed : `${messages[0].content} ${trimmed}`;
        const matchedMemories = memoryAdapter.retrieveRelevantMemories(memories, querySeed);
        setRetrievedMemories(matchedMemories);
        const memoryContext = memoryAdapter.buildPromptContext(memories, querySeed);

        const reply = await activeChatEngine.streamChat(
          {
            messages: optimisticHistory.map((m) => ({
              role: m.role,
              content: m.content,
            })),
            languageMode,
            memoryContext,
            signal: controller.signal,
          },
          (accumulated) => {
            setStreamingText(accumulated);
          }
        );

        const finalReply = reply.trim();
        if (!finalReply) {
          throw new Error(
            'Gemini completed without returning any text. Please try sending your message again.'
          );
        }

        const assistantMessage: ChatMessage = {
          id: createOrderedMessageId('assistant', turnMs),
          conversationId: convId,
          role: 'assistant',
          content: finalReply,
          languageMode,
          inputMethod: 'text',
          createdAt: new Date(turnMs + 1).toISOString(),
        };

        setMessages((prev) => [...prev, assistantMessage]);
        setStreamingText('');
        setIsStreaming(false);

        if (inputMethod === 'voice' || autoSpeakRef.current) {
          void playMessage(assistantMessage.id, finalReply, languageMode, { isAutoPlay: true });
        }

        const existingConv = conversations.find((c) => c.id === convId) ?? null;

        let savedConv: Conversation;
        if (user) {
          try {
            savedConv = await persistCloudTurn({
              uid: user.uid,
              conversationId: convId,
              existingConversation: existingConv,
              priorMessages: messages,
              userMessage,
              assistantMessage,
              languageMode,
            });
          } catch (cloudErr) {
            console.error('Cloud save failed, saving locally instead:', cloudErr);
            savedConv = persistLocalTurn({
              conversationId: convId,
              existingConversation:
                existingConv?.source === 'local' ? existingConv : null,
              priorMessages: messages,
              userMessage,
              assistantMessage,
              languageMode,
            });
            setChatError(copy.cloudFallbackNotice);
          }
        } else {
          savedConv = persistLocalTurn({
            conversationId: convId,
            existingConversation: existingConv,
            priorMessages: messages,
            userMessage,
            assistantMessage,
            languageMode,
          });
        }

        saveLastActiveConversationId(convId);
        setConversations((prev) => [savedConv, ...prev.filter((c) => c.id !== savedConv.id)]);

        // Generate a crisp natural bilingual title automatically after first turn
        if (!existingConv) {
          void fetch('/api/ai/title', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              userMessage: trimmed,
              assistantMessage: finalReply,
              languageMode,
            }),
          })
            .then((r) => (r.ok ? r.json() : null))
            .then(async (data: { title?: string } | null) => {
              const generated = data?.title?.trim();
              if (!generated || generated === savedConv.title) return;
              let exists = false;
              setConversations((prev) => {
                if (!prev.some((c) => c.id === convId)) return prev;
                exists = true;
                return prev.map((c) => (c.id === convId ? { ...c, title: generated } : c));
              });
              if (!exists) return;
              if (user && savedConv.source === 'cloud') {
                await updateCloudConversationTitle(user.uid, convId, generated).catch(() => {});
              } else {
                updateLocalConversationTitle(convId, generated);
              }
            })
            .catch(() => {});
        }

        // Ask permission before saving any detected personal facts/preferences
        void fetchMemorySuggestions({
          userMessage: trimmed,
          existingMemories: memories,
          languageMode,
          uiLanguage,
        }).then((suggestions) => {
          if (suggestions.length > 0 && currentConversationIdRef.current === convId) {
            setPendingSuggestions(suggestions);
          }
        });
      } catch (err) {
        setIsStreaming(false);
        setStreamingText('');
        if (err instanceof DOMException && err.name === 'AbortError') {
          if (userInitiatedAbortRef.current) {
            return;
          }
          setChatError(
            uiLanguage === 'hi'
              ? 'नेटवर्क रुकावट के कारण AI अनुरोध बीच में रद्द हो गया। कृपया दोबारा प्रयास करें।'
              : 'The AI request was canceled due to a connection interruption. Please try again.'
          );
          return;
        }
        setChatError(
          err instanceof Error ? err.message : 'Unable to reach Gemini AI. Please try again.'
        );
      } finally {
        userInitiatedAbortRef.current = false;
        abortControllerRef.current = null;
      }
    },
    [
      activeConversationId,
      conversations,
      copy.cloudFallbackNotice,
      isStreaming,
      languageMode,
      memories,
      messages,
      playMessage,
      uiLanguage,
      user,
    ]
  );

  const activeConversation = conversations.find((c) => c.id === activeConversationId) ?? null;

  const navItems: Array<{ id: ActiveTab; label: string; icon: typeof MessageSquare }> = [
    { id: 'chat', label: copy.navChat, icon: MessageSquare },
    { id: 'history', label: copy.navHistory, icon: History },
    { id: 'memory', label: copy.navMemory, icon: BrainCircuit },
    { id: 'modules', label: copy.navModules, icon: Cpu },
  ];

  return (
    <div className="h-dvh flex flex-col lg:flex-row bg-[#07090E] text-slate-100 overflow-hidden">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-[290px] xl:w-[310px] shrink-0 flex-col bg-[#0A0D14] border-r border-white/[0.07]">
        <SidebarPanel
          copy={copy}
          uiLanguage={uiLanguage}
          activeTab={activeTab}
          conversations={conversations}
          activeConversationId={activeConversationId}
          userDisplayName={user?.displayName ?? null}
          userEmail={user?.email ?? null}
          isSigningIn={isSigningIn}
          onToggleUiLanguage={handleToggleUiLanguage}
          onNewChat={handleNewChat}
          onSelectTab={setActiveTab}
          onSelectConversation={(conv) => void handleSelectConversation(conv)}
          onDeleteConversation={(id) => void handleDeleteConversation(id)}
          onSignIn={() => void handleSignIn()}
          onSignOut={() => void handleSignOut()}
        />
      </aside>

      {/* Mobile Slide-Over Sidebar Drawer (Android / narrow screens) */}
      {isMobileSidebarOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={copy.historyTitle}
          className="fixed inset-0 z-50 lg:hidden flex"
        >
          <div
            onClick={() => setIsMobileSidebarOpen(false)}
            className="fixed inset-0 bg-black/65 backdrop-blur-sm"
            aria-hidden="true"
          />
          <aside className="relative z-10 w-[84vw] max-w-[320px] h-full bg-[#0A0D14] border-r border-white/[0.08] pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] shadow-2xl">
            <SidebarPanel
              copy={copy}
              uiLanguage={uiLanguage}
              activeTab={activeTab}
              conversations={conversations}
              activeConversationId={activeConversationId}
              userDisplayName={user?.displayName ?? null}
              userEmail={user?.email ?? null}
              isSigningIn={isSigningIn}
              isMobileDrawer
              onCloseDrawer={() => setIsMobileSidebarOpen(false)}
              onToggleUiLanguage={handleToggleUiLanguage}
              onNewChat={handleNewChat}
              onSelectTab={(tab) => {
                setActiveTab(tab);
                setIsMobileSidebarOpen(false);
              }}
              onSelectConversation={(conv) => void handleSelectConversation(conv)}
              onDeleteConversation={(id) => void handleDeleteConversation(id)}
              onSignIn={() => void handleSignIn()}
              onSignOut={() => void handleSignOut()}
            />
          </aside>
        </div>
      )}

      {/* Mobile Compact Top App Bar */}
      <header className="lg:hidden min-h-[48px] pt-[env(safe-area-inset-top)] shrink-0 px-2.5 flex items-center justify-between border-b border-white/[0.07] bg-[#07090E]/95 backdrop-blur-md">
        <div className="flex items-center gap-1 min-w-0">
          <button
            type="button"
            aria-label={copy.openSidebar}
            title={copy.openSidebar}
            onClick={() => setIsMobileSidebarOpen(true)}
            className="min-h-[44px] min-w-[44px] rounded-xl text-slate-300 hover:text-white hover:bg-white/[0.06] inline-flex items-center justify-center shrink-0"
          >
            <Menu className="w-5 h-5" />
          </button>
          <span className="font-display text-base font-semibold tracking-tight text-white whitespace-nowrap shrink-0">
            {copy.brandName}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={handleToggleUiLanguage}
            className="min-h-[44px] px-2.5 rounded-xl text-xs font-medium text-slate-300 hover:text-white hover:bg-white/[0.06] inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Languages className="w-3.5 h-3.5 text-sky-400" />
            <span>{uiLanguage === 'en' ? 'हिन्दी' : 'EN'}</span>
          </button>

          <button
            type="button"
            aria-label={copy.newChat}
            title={copy.newChat}
            onClick={handleNewChat}
            className="min-h-[44px] min-w-[44px] rounded-xl text-sky-400 hover:bg-white/[0.06] inline-flex items-center justify-center"
          >
            <Plus className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col min-w-0 min-h-0">
        {!isOnline && (
          <div
            role="status"
            className="shrink-0 px-4 py-2 bg-amber-500/15 border-b border-amber-400/25 text-amber-200 text-xs flex items-center justify-center gap-2"
          >
            <WifiOff className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            <span>
              {uiLanguage === 'hi'
                ? 'ऑफ़लाइन मोड — सहेजी गई चैट और मेमोरी उपलब्ध हैं; AI चैट के लिए इंटरनेट आवश्यक है।'
                : 'Offline mode — saved history and memories remain available; internet is required for AI replies.'}
            </span>
          </div>
        )}
        {/* Desktop Quiet Subheader */}
        <div className="hidden lg:flex h-14 shrink-0 items-center justify-between gap-6 px-6 border-b border-white/[0.06]">
          <div className="min-w-0 flex items-center gap-2 text-sm">
            <span className="font-medium text-slate-200 truncate">
              {activeTab === 'chat'
                ? activeConversation?.title || copy.newChat
                : activeTab === 'history'
                  ? copy.historyTitle
                  : activeTab === 'memory'
                    ? copy.memoryTitle
                    : copy.modulesTitle}
            </span>
          </div>

          <div className="flex items-center gap-3 text-xs text-slate-400 shrink-0">
            <span>{user ? copy.cloudSyncLabel : copy.localModeLabel}</span>
          </div>
        </div>

        {activeTab === 'chat' && (
          <ChatView
            copy={copy}
            uiLanguage={uiLanguage}
            messages={messages}
            languageMode={languageMode}
            isStreaming={isStreaming}
            streamingText={streamingText}
            chatError={chatError}
            pendingSuggestions={pendingSuggestions}
            retrievedMemories={retrievedMemories}
            isSavingMemory={isSavingMemory}
            autoSpeak={autoSpeak}
            playingMessageId={playingMessageId}
            loadingMessageId={loadingMessageId}
            ttsError={ttsError}
            onChangeLanguageMode={handleChangeLanguageMode}
            onSendMessage={(txt, method) => void handleSendMessage(txt, method)}
            onStopStreaming={handleStopStreaming}
            onClearError={() => setChatError(null)}
            onApproveMemorySuggestions={(approved) => void handleApproveMemorySuggestions(approved)}
            onDismissMemorySuggestions={handleDismissMemorySuggestions}
            onOpenMemoryTab={() => setActiveTab('memory')}
            onToggleAutoSpeak={handleToggleAutoSpeak}
            onPlayMessage={(id, content, mode) => void playMessage(id, content, mode)}
            onStopPlayback={stopPlayback}
            onUnlockAudio={unlockAudio}
            onClearTtsError={clearTtsError}
          />
        )}

        {activeTab === 'history' && (
          <HistoryView
            copy={copy}
            conversations={conversations}
            activeConversationId={activeConversationId}
            userDisplayName={user?.displayName ?? null}
            userEmail={user?.email ?? null}
            isSigningIn={isSigningIn}
            onSelectConversation={(conv) => void handleSelectConversation(conv)}
            onDeleteConversation={(id) => void handleDeleteConversation(id)}
            onNewChat={handleNewChat}
            onSignIn={() => void handleSignIn()}
            onSignOut={() => void handleSignOut()}
          />
        )}

        {activeTab === 'memory' && (
          <MemoryView
            copy={copy}
            memories={memories}
            activeMessageCount={messages.length}
            userEmail={user?.email ?? null}
            isLoading={isLoadingMemories}
            onAddMemory={handleAddMemory}
            onUpdateMemory={handleUpdateMemory}
            onDeleteMemory={handleDeleteMemory}
            onClearAllMemories={handleClearAllMemories}
          />
        )}

        {activeTab === 'modules' && (
          <ModulesView copy={copy} uiLanguage={uiLanguage} serverAiReady={serverAiReady} />
        )}
      </main>

      {/* Mobile Bottom Navigation Bar (thumb-zone ergonomics + Android safe-area) */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden min-h-[52px] pb-[env(safe-area-inset-bottom)] shrink-0 grid grid-cols-4 border-t border-white/[0.08] bg-[#0A0D14]/95 backdrop-blur-md"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-colors ${
                isActive ? 'text-sky-400' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[10px] font-medium tracking-tight whitespace-nowrap">
                {item.label}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <UnknownAiApp />
    </ErrorBoundary>
  );
}
