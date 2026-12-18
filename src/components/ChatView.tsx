import {
  AlertCircle,
  BrainCircuit,
  Check,
  Copy,
  Loader2,
  Mic,
  SendHorizontal,
  Sparkles,
  Square,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import type { ChatMessage, LanguageMode, MemoryRecord, UiLanguage } from '../core/capabilities';
import { STARTER_PROMPTS, type UiCopy } from '../core/i18n';
import { useVoiceInput } from '../hooks/useVoiceInput';
import type { MemorySuggestion } from '../modules/futureAdapters';
import { MessageContent } from './MessageContent';

const EMBLEM_SRC = '/pwa-192x192.png';

interface ChatViewProps {
  copy: UiCopy;
  uiLanguage: UiLanguage;
  messages: ChatMessage[];
  languageMode: LanguageMode;
  isStreaming: boolean;
  streamingText: string;
  chatError: string | null;
  pendingSuggestions: MemorySuggestion[];
  retrievedMemories: MemoryRecord[];
  isSavingMemory: boolean;
  autoSpeak: boolean;
  playingMessageId: string | null;
  loadingMessageId: string | null;
  ttsError: string | null;
  onChangeLanguageMode: (mode: LanguageMode) => void;
  onSendMessage: (text: string, inputMethod: 'text' | 'voice') => void;
  onStopStreaming: () => void;
  onClearError: () => void;
  onApproveMemorySuggestions: (approved: MemorySuggestion[]) => void;
  onDismissMemorySuggestions: () => void;
  onOpenMemoryTab: () => void;
  onToggleAutoSpeak: () => void;
  onPlayMessage: (messageId: string, content: string, languageMode: LanguageMode) => void;
  onStopPlayback: () => void;
  onUnlockAudio: () => void;
  onClearTtsError: () => void;
}

function formatTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function ChatView({
  copy,
  uiLanguage,
  messages,
  languageMode,
  isStreaming,
  streamingText,
  chatError,
  pendingSuggestions,
  retrievedMemories,
  isSavingMemory,
  autoSpeak,
  playingMessageId,
  loadingMessageId,
  ttsError,
  onChangeLanguageMode,
  onSendMessage,
  onStopStreaming,
  onClearError,
  onApproveMemorySuggestions,
  onDismissMemorySuggestions,
  onOpenMemoryTab,
  onToggleAutoSpeak,
  onPlayMessage,
  onStopPlayback,
  onUnlockAudio,
  onClearTtsError,
}: ChatViewProps) {
  const [draft, setDraft] = useState('');
  const [lastUsedVoice, setLastUsedVoice] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [emblemFailed, setEmblemFailed] = useState(false);
  const [deselectedIds, setDeselectedIds] = useState<Record<string, boolean>>({});

  const feedEndRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const baseDraftRef = useRef('');
  const voiceSentManuallyRef = useRef(false);

  const {
    errorMessage: voiceError,
    isListening,
    isTranscribing,
    startVoiceInput,
    stopVoiceInput,
    clearError: clearVoiceError,
  } = useVoiceInput({
    languageMode,
    uiLanguage,
    onInterimTranscript: (transcript) => {
      const prefix = baseDraftRef.current.trim();
      const combined = prefix ? `${prefix} ${transcript}` : transcript;
      setDraft(combined);
      setLastUsedVoice(true);
    },
    onFinalTranscript: (transcript) => {
      if (voiceSentManuallyRef.current) {
        voiceSentManuallyRef.current = false;
        return;
      }
      const prefix = baseDraftRef.current.trim();
      const combined = (prefix ? `${prefix} ${transcript}` : transcript).trim();
      baseDraftRef.current = '';
      setDraft('');
      setLastUsedVoice(false);
      if (combined && !isStreaming) {
        onUnlockAudio();
        onSendMessage(combined, 'voice');
      }
    },
  });

  useEffect(() => {
    feedEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, streamingText, isStreaming, pendingSuggestions.length]);

  useEffect(() => {
    setDeselectedIds({});
  }, [pendingSuggestions]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 136)}px`;
  }, [draft]);

  const handleToggleVoice = () => {
    if (!isListening) {
      onStopPlayback();
      onUnlockAudio();
      voiceSentManuallyRef.current = false;
      baseDraftRef.current = draft;
    }
    void startVoiceInput();
  };

  const handleSubmit = () => {
    const trimmed = draft.trim();
    if (!trimmed || isStreaming || isTranscribing) return;
    if (isListening) {
      voiceSentManuallyRef.current = true;
      stopVoiceInput();
    }
    onUnlockAudio();
    const method = lastUsedVoice ? 'voice' : 'text';
    setDraft('');
    baseDraftRef.current = '';
    setLastUsedVoice(false);
    onSendMessage(trimmed, method);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleCopyMessage = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const showWelcome = messages.length === 0 && !isStreaming;
  const selectedSuggestions = pendingSuggestions.filter((s) => !deselectedIds[s.id]);

  const toggleSuggestion = (id: string) => {
    setDeselectedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="flex-1 flex flex-col min-h-0">
      {/* Scrollable chat canvas */}
      <div className="flex-1 overflow-y-auto px-4 py-5 sm:px-8">
        {showWelcome ? (
          <div className="max-w-2xl mx-auto min-h-full flex flex-col items-center justify-center py-4 space-y-7">
            <div className="flex flex-col items-center text-center space-y-4">
              <div className="w-20 h-20 rounded-2xl overflow-hidden bg-[#0D1119] border border-white/[0.1] flex items-center justify-center shadow-lg shadow-black/40">
                {!emblemFailed ? (
                  <img
                    src={EMBLEM_SRC}
                    alt="UNKNOWN AI geometric core emblem"
                    referrerPolicy="no-referrer"
                    onError={() => setEmblemFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <Sparkles className="w-8 h-8 text-sky-400" />
                )}
              </div>

              <div className="space-y-2 max-w-lg">
                <h1 className="text-2xl sm:text-3xl font-semibold text-white tracking-tight text-balance">
                  {copy.welcomeHeadline}
                </h1>
                <p className="text-sm sm:text-[15px] text-slate-400 leading-relaxed text-balance">
                  {copy.welcomeSubtitle}
                </p>
              </div>
            </div>

            <div className="w-full space-y-2.5">
              <p className="text-xs font-medium text-slate-400 px-1">{copy.promptStartersLabel}</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {STARTER_PROMPTS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSendMessage(item.prompt, 'text')}
                    className="text-left rounded-2xl bg-[#0D1119] hover:bg-[#131926] border border-white/[0.08] hover:border-sky-400/35 p-4 transition-colors min-h-[44px] flex flex-col justify-between gap-2"
                  >
                    <div className="flex items-center gap-2 text-xs text-slate-400">
                      <span className="text-sky-400 font-medium">{item.languageTag}</span>
                      <span aria-hidden="true">·</span>
                      <span>{item.title}</span>
                    </div>
                    <p className="text-sm text-slate-200 leading-snug line-clamp-2">{item.prompt}</p>
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="max-w-3xl mx-auto space-y-6 pb-2">
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                >
                  {isUser ? (
                    <div className="max-w-[88%] sm:max-w-[78%] space-y-1.5">
                      <div className="rounded-2xl bg-[#141C2B] border border-white/[0.09] px-4 py-3 text-[15px] leading-relaxed text-white whitespace-pre-wrap break-words">
                        {msg.content}
                      </div>
                      <div className="flex items-center justify-end gap-2 text-[11px] text-slate-500 px-1 tabular-nums">
                        {msg.inputMethod === 'voice' && (
                          <>
                            <span className="text-sky-400/80">{copy.voiceBadge}</span>
                            <span aria-hidden="true">·</span>
                          </>
                        )}
                        <span>{formatTime(msg.createdAt)}</span>
                      </div>
                    </div>
                  ) : (
                    <div className="w-full space-y-2">
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-xs font-medium text-sky-400 font-display tracking-wide">
                          UNKNOWN AI
                        </span>
                        <div className="flex items-center gap-1.5 text-[11px] text-slate-500 tabular-nums">
                          <span className="hidden sm:inline mr-1">{formatTime(msg.createdAt)}</span>
                          <button
                            type="button"
                            onClick={() => {
                              onUnlockAudio();
                              onPlayMessage(msg.id, msg.content, msg.languageMode);
                            }}
                            aria-label={
                              loadingMessageId === msg.id
                                ? copy.preparingAudio
                                : playingMessageId === msg.id
                                  ? copy.stopAudio
                                  : copy.listenBtn
                            }
                            className={`inline-flex items-center gap-1.5 min-h-[40px] px-2.5 rounded-lg transition-colors whitespace-nowrap ${
                              playingMessageId === msg.id || loadingMessageId === msg.id
                                ? 'text-sky-300 bg-sky-400/10'
                                : 'text-slate-400 hover:text-white hover:bg-white/[0.06]'
                            }`}
                          >
                            {loadingMessageId === msg.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-400" />
                            ) : playingMessageId === msg.id ? (
                              <Square className="w-3.5 h-3.5 text-sky-400" />
                            ) : (
                              <Volume2 className="w-3.5 h-3.5" />
                            )}
                            <span>
                              {loadingMessageId === msg.id
                                ? copy.preparingAudio
                                : playingMessageId === msg.id
                                  ? copy.stopAudio
                                  : copy.listenBtn}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleCopyMessage(msg.id, msg.content)}
                            className="inline-flex items-center gap-1 min-h-[40px] px-2.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.06] transition-colors whitespace-nowrap"
                          >
                            {copiedId === msg.id ? (
                              <Check className="w-3.5 h-3.5 text-sky-400" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                            <span>{copiedId === msg.id ? copy.copied : copy.copyMessage}</span>
                          </button>
                        </div>
                      </div>
                      <div className="rounded-2xl bg-[#0D1119] border border-white/[0.07] px-4 py-3.5 sm:px-5 sm:py-4">
                        <MessageContent content={msg.content} />
                      </div>
                    </div>
                  )}
                </div>
              );
            })}

            {isStreaming && (
              <div className="w-full space-y-2">
                <span className="text-xs font-medium text-sky-400 font-display tracking-wide">
                  UNKNOWN AI
                </span>
                <div className="rounded-2xl bg-[#0D1119] border border-sky-400/20 px-4 py-3.5 sm:px-5 sm:py-4">
                  {streamingText ? (
                    <MessageContent content={streamingText} />
                  ) : (
                    <p className="text-sm text-slate-400">{copy.thinkingLabel}</p>
                  )}
                </div>
              </div>
            )}

            {/* User-approved Memory Permission Prompt */}
            {pendingSuggestions.length > 0 && !isStreaming && (
              <div className="rounded-2xl bg-[#0D1119] border border-sky-400/30 p-4 sm:p-5 space-y-3.5">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-sky-400/10 border border-sky-400/20 flex items-center justify-center text-sky-400 shrink-0">
                    <BrainCircuit className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h2 className="text-sm font-semibold text-white">{copy.memoryPromptTitle}</h2>
                    <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                      {copy.memoryPromptSubtitle}
                    </p>
                  </div>
                </div>

                <div className="space-y-2">
                  {pendingSuggestions.map((sug) => {
                    const checked = !deselectedIds[sug.id];
                    return (
                      <label
                        key={sug.id}
                        className={`flex items-start gap-3 p-3 rounded-xl border transition-colors cursor-pointer ${
                          checked
                            ? 'bg-sky-400/[0.06] border-sky-400/25'
                            : 'bg-[#07090E]/60 border-white/[0.07] opacity-70'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleSuggestion(sug.id)}
                          className="mt-1 h-4 w-4 rounded accent-sky-400 shrink-0"
                        />
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="flex items-center gap-2 text-xs text-slate-400">
                            <span className="text-sky-400 font-medium">{sug.key}</span>
                            {sug.replacesMemoryId && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-amber-300">{copy.memoryUpdateTag}</span>
                              </>
                            )}
                          </div>
                          <p className="text-sm text-white break-words">{sug.value}</p>
                          {sug.reason && (
                            <p className="text-xs text-slate-400 leading-relaxed">{sug.reason}</p>
                          )}
                        </div>
                      </label>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    disabled={isSavingMemory}
                    onClick={onDismissMemorySuggestions}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] text-slate-200 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap"
                  >
                    {copy.memoryDismissBtn}
                  </button>
                  <button
                    type="button"
                    disabled={isSavingMemory || selectedSuggestions.length === 0}
                    onClick={() => onApproveMemorySuggestions(selectedSuggestions)}
                    className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap disabled:opacity-40"
                  >
                    <Check className="w-4 h-4" />
                    <span>{copy.memoryApproveBtn}</span>
                  </button>
                </div>
              </div>
            )}

            <div ref={feedEndRef} />
          </div>
        )}
      </div>

      {/* Bottom Composer Dock */}
      <div className="shrink-0 px-3 pb-3 pt-2 sm:px-6 sm:pb-5 bg-gradient-to-t from-[#07090E] via-[#07090E] to-transparent">
        <div className="max-w-3xl mx-auto space-y-2">
          {retrievedMemories.length > 0 && (
            <div className="flex items-center justify-between gap-2 px-1 text-xs text-slate-400">
              <div className="flex items-center gap-1.5 min-w-0">
                <BrainCircuit className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                <span className="truncate tabular-nums">
                  {retrievedMemories.length} {copy.memoryActiveNotice}
                </span>
              </div>
              <button
                type="button"
                onClick={onOpenMemoryTab}
                className="text-sky-400 hover:text-sky-300 font-medium whitespace-nowrap shrink-0 py-1 px-1"
              >
                {copy.memoryManageLink}
              </button>
            </div>
          )}
          {(chatError || voiceError || ttsError) && (
            <div className="rounded-xl bg-rose-500/10 border border-rose-500/25 px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs text-rose-200">
              <div className="flex items-center gap-2 min-w-0">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                <span className="truncate sm:whitespace-normal">
                  {chatError || voiceError || ttsError}
                </span>
              </div>
              <button
                type="button"
                aria-label="Dismiss error"
                onClick={() => {
                  onClearError();
                  clearVoiceError();
                  onClearTtsError();
                }}
                className="min-h-[44px] min-w-[44px] -mr-1.5 flex items-center justify-center rounded-lg hover:bg-white/10 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {(isListening || isTranscribing) && (
            <div className="rounded-xl bg-sky-400/10 border border-sky-400/25 px-3.5 py-2 flex items-center justify-between gap-3 text-xs text-sky-200">
              <div className="flex items-center gap-2.5">
                <span className="w-2 h-2 rounded-full bg-sky-400 animate-pulse shrink-0" />
                <span>{isTranscribing ? copy.voiceTranscribing : copy.voiceListening}</span>
              </div>
              {isListening && (
                <button
                  type="button"
                  onClick={stopVoiceInput}
                  className="min-h-[36px] text-xs font-medium text-white bg-white/10 hover:bg-white/20 px-3 py-1.5 rounded-lg transition-colors whitespace-nowrap"
                >
                  {copy.voiceStop}
                </button>
              )}
            </div>
          )}

          {/* Language mode bar & Auto-speak toggle */}
          <div className="flex items-center justify-between gap-2 px-1">
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                aria-pressed={autoSpeak}
                title={copy.autoSpeakTitle}
                onClick={() => {
                  if (!autoSpeak) {
                    onUnlockAudio();
                  } else {
                    onStopPlayback();
                  }
                  onToggleAutoSpeak();
                }}
                className={`inline-flex items-center gap-1.5 min-h-[36px] px-2.5 rounded-xl border text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  autoSpeak
                    ? 'bg-sky-400/10 border-sky-400/30 text-sky-300'
                    : 'bg-[#0D1119] border-white/[0.08] text-slate-400 hover:text-slate-200'
                }`}
              >
                {autoSpeak ? (
                  <Volume2 className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                ) : (
                  <VolumeX className="w-3.5 h-3.5 shrink-0" />
                )}
                <span>{copy.autoSpeakLabel}</span>
              </button>
              <span className="hidden sm:inline text-xs text-slate-500 whitespace-nowrap">
                {copy.languageLabel}
              </span>
            </div>
            <div
              role="group"
              aria-label={copy.languageLabel}
              className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#0D1119] border border-white/[0.08] shrink-0"
            >
              {(
                [
                  { id: 'auto', label: copy.langAuto },
                  { id: 'en', label: copy.langEnglish },
                  { id: 'hi', label: copy.langHindi },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeLanguageMode(opt.id)}
                  className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    languageMode === opt.id
                      ? 'bg-sky-400 text-slate-950'
                      : 'text-slate-300 hover:text-white hover:bg-white/[0.05]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Input Container */}
          <div className="rounded-2xl bg-[#0D1119] border border-white/[0.1] focus-within:border-sky-400/50 transition-colors p-2 flex items-end gap-2">
            <button
              type="button"
              onClick={handleToggleVoice}
              disabled={isStreaming || isTranscribing}
              aria-label={isListening ? copy.voiceStop : copy.voiceStart}
              title={isListening ? copy.voiceStop : copy.voiceStart}
              className={`min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center transition-colors shrink-0 ${
                isListening
                  ? 'bg-rose-500 text-white hover:bg-rose-400'
                  : 'bg-white/[0.05] text-slate-300 hover:text-white hover:bg-white/[0.1]'
              } disabled:opacity-50`}
            >
              {isListening ? <Square className="w-4 h-4" /> : <Mic className="w-5 h-5" />}
            </button>

            <textarea
              ref={textareaRef}
              rows={1}
              enterKeyHint="send"
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value);
                if (!e.target.value.trim()) setLastUsedVoice(false);
              }}
              onKeyDown={handleKeyDown}
              placeholder={copy.inputPlaceholder}
              className="flex-1 bg-transparent text-[15px] text-white placeholder:text-slate-500 resize-none focus:outline-none py-2.5 px-1.5 max-h-[136px] leading-relaxed"
            />

            {isStreaming ? (
              <button
                type="button"
                onClick={onStopStreaming}
                aria-label={copy.stopGenerating}
                title={copy.stopGenerating}
                className="min-h-[44px] min-w-[44px] rounded-xl bg-white/[0.1] hover:bg-white/[0.18] text-white flex items-center justify-center transition-colors shrink-0"
              >
                <Square className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSubmit}
                disabled={!draft.trim() || isTranscribing}
                aria-label={copy.send}
                title={copy.send}
                className="min-h-[44px] min-w-[44px] rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 flex items-center justify-center transition-colors shrink-0 disabled:opacity-40 disabled:hover:bg-sky-400"
              >
                <SendHorizontal className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
