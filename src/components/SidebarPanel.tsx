import {
  BrainCircuit,
  Cloud,
  Cpu,
  HardDrive,
  History,
  Languages,
  LogIn,
  LogOut,
  MessageSquare,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type { Conversation, UiLanguage } from '../core/capabilities';
import type { UiCopy } from '../core/i18n';
import { PWAInstallButton } from './PWAInstallButton';

export type SidebarTab = 'chat' | 'history' | 'memory' | 'modules';

interface SidebarPanelProps {
  copy: UiCopy;
  uiLanguage: UiLanguage;
  activeTab: SidebarTab;
  conversations: Conversation[];
  activeConversationId: string | null;
  userDisplayName: string | null;
  userEmail: string | null;
  isSigningIn: boolean;
  isMobileDrawer?: boolean;
  onCloseDrawer?: () => void;
  onToggleUiLanguage: () => void;
  onNewChat: () => void;
  onSelectTab: (tab: SidebarTab) => void;
  onSelectConversation: (conv: Conversation) => void;
  onDeleteConversation: (convId: string) => void;
  onSignIn: () => void;
  onSignOut: () => void;
}

function formatSidebarTime(iso: string, justNowLabel: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const mins = Math.floor((Date.now() - d.getTime()) / 60000);
  if (mins < 1) return justNowLabel;
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h`;
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function SidebarPanel({
  copy,
  uiLanguage,
  activeTab,
  conversations,
  activeConversationId,
  userDisplayName,
  userEmail,
  isSigningIn,
  isMobileDrawer = false,
  onCloseDrawer,
  onToggleUiLanguage,
  onNewChat,
  onSelectTab,
  onSelectConversation,
  onDeleteConversation,
  onSignIn,
  onSignOut,
}: SidebarPanelProps) {
  const [searchQuery, setSearchQuery] = useState('');

  const navItems: Array<{ id: SidebarTab; label: string; icon: typeof MessageSquare }> = [
    { id: 'chat', label: copy.navChat, icon: MessageSquare },
    { id: 'history', label: copy.navHistory, icon: History },
    { id: 'memory', label: copy.navMemory, icon: BrainCircuit },
    { id: 'modules', label: copy.navModules, icon: Cpu },
  ];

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
    <div className="flex flex-col h-full min-h-0">
      {/* Brand Header */}
      <div className="h-14 px-4 sm:px-5 flex items-center justify-between gap-2 border-b border-white/[0.06] shrink-0">
        <span className="font-display text-lg font-semibold tracking-tight text-white whitespace-nowrap shrink-0">
          {copy.brandName}
        </span>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onToggleUiLanguage}
            className="inline-flex items-center gap-1.5 min-h-[40px] text-xs font-medium text-slate-300 hover:text-white px-2.5 py-1.5 rounded-lg hover:bg-white/[0.06] transition-colors whitespace-nowrap shrink-0"
          >
            <Languages className="w-3.5 h-3.5 text-sky-400" />
            <span>{copy.uiLangToggle}</span>
          </button>

          {isMobileDrawer && onCloseDrawer && (
            <button
              type="button"
              onClick={onCloseDrawer}
              aria-label={copy.closeSidebar}
              title={copy.closeSidebar}
              className="min-h-[44px] min-w-[44px] -mr-1.5 flex items-center justify-center rounded-xl text-slate-400 hover:text-white hover:bg-white/[0.06] transition-colors shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>

      {/* New Chat + Primary Nav */}
      <div className="p-3 space-y-2 border-b border-white/[0.06] shrink-0">
        <button
          type="button"
          onClick={onNewChat}
          className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 font-medium text-sm flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>{copy.newChat}</span>
        </button>

        <nav className="grid grid-cols-2 gap-1 pt-1" aria-label="Sidebar navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`min-h-[42px] px-3 py-1.5 rounded-xl text-xs font-medium flex items-center gap-2 transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-white/[0.09] text-white'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-white/[0.04]'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-sky-400' : ''}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Chat History List inside Sidebar */}
      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-2 min-h-0">
        <div className="flex items-center justify-between px-2">
          <p className="text-xs font-medium text-slate-400">{copy.historyTitle}</p>
          {conversations.length > 0 && (
            <span className="text-[11px] text-slate-500 tabular-nums">{conversations.length}</span>
          )}
        </div>

        {conversations.length >= 4 && (
          <div className="relative px-1">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={copy.historySearchPlaceholder}
              className="w-full min-h-[38px] rounded-xl bg-[#07090E] border border-white/[0.08] focus:border-sky-400/50 pl-8 pr-3 py-1 text-xs text-white placeholder:text-slate-500 focus:outline-none"
            />
          </div>
        )}

        {conversations.length === 0 ? (
          <p className="px-2 py-3 text-xs text-slate-500 leading-relaxed">
            {copy.noHistoryBody}
          </p>
        ) : filteredConversations.length === 0 ? (
          <p className="px-2 py-3 text-xs text-slate-500 leading-relaxed">
            {copy.noHistoryTitle}
          </p>
        ) : (
          <div className="space-y-1">
            {filteredConversations.map((conv) => {
              const isSelected = conv.id === activeConversationId && activeTab === 'chat';
              return (
                <div
                  key={conv.id}
                  className={`flex items-center gap-1 rounded-xl transition-colors ${
                    isSelected
                      ? 'bg-sky-400/12 text-white'
                      : 'text-slate-300 hover:bg-white/[0.04] hover:text-white'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectConversation(conv)}
                    className="flex-1 min-w-0 text-left px-3 py-2 min-h-[44px] flex flex-col justify-center"
                  >
                    <span className="text-[13px] font-medium truncate">{conv.title}</span>
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-500 truncate tabular-nums mt-0.5">
                      <span>
                        {conv.messageCount} {copy.msgsShort}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{formatSidebarTime(conv.updatedAt, copy.justNow)}</span>
                    </div>
                  </button>

                  <button
                    type="button"
                    aria-label={`${copy.deleteChat}: ${conv.title}`}
                    title={copy.deleteChat}
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteConversation(conv.id);
                    }}
                    className="min-h-[44px] min-w-[40px] mr-0.5 flex items-center justify-center rounded-xl text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Install & Account Footer */}
      <div className="p-3 border-t border-white/[0.06] shrink-0 space-y-2">
        <PWAInstallButton uiLanguage={uiLanguage} />
        {userEmail ? (
          <div className="flex items-center justify-between gap-2 px-2 py-1.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <Cloud className="w-4 h-4 text-sky-400 shrink-0" />
              <div className="min-w-0">
                <p className="text-xs font-medium text-white truncate">
                  {userDisplayName || userEmail}
                </p>
                <p className="text-[11px] text-slate-500 truncate">{copy.cloudSyncLabel}</p>
              </div>
            </div>
            <button
              type="button"
              aria-label={copy.signOut}
              title={copy.signOut}
              onClick={onSignOut}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.08] transition-colors shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            disabled={isSigningIn}
            onClick={onSignIn}
            className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.09] border border-white/[0.08] text-xs font-medium text-slate-200 flex items-center justify-between gap-2 transition-colors disabled:opacity-60"
          >
            <span className="flex items-center gap-2 truncate">
              <HardDrive className="w-4 h-4 text-slate-400 shrink-0" />
              <span className="truncate">{copy.signInGoogle}</span>
            </span>
            <LogIn className="w-3.5 h-3.5 text-sky-400 shrink-0" />
          </button>
        )}
      </div>
    </div>
  );
}
