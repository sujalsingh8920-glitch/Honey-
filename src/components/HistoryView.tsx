import { Cloud, HardDrive, LogIn, LogOut, MessageSquare, Plus, Search, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { Conversation } from '../core/capabilities';
import type { UiCopy } from '../core/i18n';

interface HistoryViewProps {
  copy: UiCopy;
  conversations: Conversation[];
  activeConversationId: string | null;
  userDisplayName: string | null;
  userEmail: string | null;
  isSigningIn: boolean;
  onSelectConversation: (conv: Conversation) => void;
  onDeleteConversation: (convId: string) => void;
  onNewChat: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
}

function formatRelativeTime(iso: string, justNowLabel: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const diffMs = Date.now() - date.getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return justNowLabel;
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function HistoryView({
  copy,
  conversations,
  activeConversationId,
  userDisplayName,
  userEmail,
  isSigningIn,
  onSelectConversation,
  onDeleteConversation,
  onNewChat,
  onSignIn,
  onSignOut,
}: HistoryViewProps) {
  const [searchQuery, setSearchQuery] = useState('');

  const filteredConversations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.lastMessagePreview.toLowerCase().includes(q)
    );
  }, [conversations, searchQuery]);

  return (
    <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-8">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-semibold text-white tracking-tight">
              {copy.historyTitle}
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              {userEmail ? copy.historySubtitleCloud : copy.historySubtitleLocal}
            </p>
          </div>
          <button
            type="button"
            onClick={onNewChat}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-sky-400 text-slate-950 font-medium text-sm hover:bg-sky-300 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>{copy.newChat}</span>
          </button>
        </div>

        {/* Cloud sync / account card */}
        <div className="rounded-2xl bg-[#0D1119] border border-white/[0.08] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-white/[0.05] border border-white/[0.08] flex items-center justify-center shrink-0 text-sky-400">
              {userEmail ? <Cloud className="w-5 h-5" /> : <HardDrive className="w-5 h-5" />}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-medium text-white truncate">
                {userDisplayName || copy.localModeLabel}
              </p>
              <p className="text-xs text-slate-400 truncate mt-0.5">
                {userEmail || copy.historySubtitleLocal}
              </p>
            </div>
          </div>

          {userEmail ? (
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] text-slate-200 text-sm font-medium transition-colors whitespace-nowrap shrink-0"
            >
              <LogOut className="w-4 h-4" />
              <span>{copy.signOut}</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={isSigningIn}
              onClick={onSignIn}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              <LogIn className="w-4 h-4 text-sky-400" />
              <span>{copy.signInGoogle}</span>
            </button>
          )}
        </div>

        {/* Search saved chats */}
        {conversations.length >= 4 && (
          <div className="relative">
            <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={copy.historySearchPlaceholder}
              className="w-full min-h-[44px] rounded-xl bg-[#0D1119] border border-white/[0.08] focus:border-sky-400/50 pl-10 pr-4 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none"
            />
          </div>
        )}

        {/* Conversation list */}
        {filteredConversations.length === 0 ? (
          <div className="rounded-2xl bg-[#0D1119] border border-white/[0.07] p-8 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-white/[0.04] border border-white/[0.07] flex items-center justify-center mx-auto text-slate-400">
              <MessageSquare className="w-5 h-5" />
            </div>
            <h2 className="text-base font-medium text-white">{copy.noHistoryTitle}</h2>
            <p className="text-sm text-slate-400 max-w-sm mx-auto leading-relaxed">
              {copy.noHistoryBody}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-white/[0.06] rounded-2xl bg-[#0D1119] border border-white/[0.08] overflow-hidden">
            {filteredConversations.map((conv) => {
              const isActive = conv.id === activeConversationId;
              return (
                <div
                  key={conv.id}
                  className={`flex items-center gap-3 px-4 py-3.5 transition-colors ${
                    isActive ? 'bg-sky-400/[0.08]' : 'hover:bg-white/[0.03]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectConversation(conv)}
                    className="flex-1 min-w-0 text-left min-h-[44px] flex flex-col justify-center"
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-white truncate">{conv.title}</span>
                    </div>
                    {conv.lastMessagePreview && (
                      <p className="text-xs text-slate-400 truncate mt-0.5">
                        {conv.lastMessagePreview}
                      </p>
                    )}
                    <div className="flex items-center gap-2 text-xs text-slate-500 mt-1 tabular-nums">
                      <span>
                        {conv.languageMode === 'hi'
                          ? 'हिन्दी'
                          : conv.languageMode === 'en'
                            ? 'English'
                            : 'Auto'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {conv.messageCount} {copy.msgsShort}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{formatRelativeTime(conv.updatedAt, copy.justNow)}</span>
                    </div>
                  </button>

                  <button
                    type="button"
                    aria-label={copy.deleteChat}
                    title={copy.deleteChat}
                    onClick={() => onDeleteConversation(conv.id)}
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
