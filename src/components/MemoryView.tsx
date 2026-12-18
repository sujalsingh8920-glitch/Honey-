import {
  BrainCircuit,
  Check,
  Cloud,
  HardDrive,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type { MemoryRecord } from '../core/capabilities';
import type { UiCopy } from '../core/i18n';
import { MEMORY_KEY_MAX, MEMORY_VALUE_MAX } from '../modules/memoryRepository';

interface MemoryViewProps {
  copy: UiCopy;
  memories: MemoryRecord[];
  activeMessageCount: number;
  userEmail: string | null;
  isLoading: boolean;
  onAddMemory: (
    key: string,
    value: string,
    category: MemoryRecord['category']
  ) => Promise<void>;
  onUpdateMemory: (
    id: string,
    key: string,
    value: string,
    category: MemoryRecord['category']
  ) => Promise<void>;
  onDeleteMemory: (id: string) => Promise<void>;
  onClearAllMemories: () => Promise<void>;
}

type CategoryFilter = 'all' | MemoryRecord['category'];

function formatRelative(iso: string, justNowLabel: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const mins = Math.floor((Date.now() - d.getTime()) / 60000);
  if (mins < 1) return justNowLabel;
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function MemoryView({
  copy,
  memories,
  activeMessageCount,
  userEmail,
  isLoading,
  onAddMemory,
  onUpdateMemory,
  onDeleteMemory,
  onClearAllMemories,
}: MemoryViewProps) {
  const [filter, setFilter] = useState<CategoryFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [isAdding, setIsAdding] = useState(false);
  const [newKey, setNewKey] = useState('');
  const [newValue, setNewValue] = useState('');
  const [newCategory, setNewCategory] = useState<MemoryRecord['category']>('preference');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editKey, setEditKey] = useState('');
  const [editValue, setEditValue] = useState('');
  const [editCategory, setEditCategory] = useState<MemoryRecord['category']>('fact');

  const [isSaving, setIsSaving] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const categoryLabel = (cat: MemoryRecord['category']) => {
    switch (cat) {
      case 'preference':
        return copy.memoryCatPreference;
      case 'context':
        return copy.memoryCatContext;
      default:
        return copy.memoryCatFact;
    }
  };

  const filteredMemories = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return memories.filter((m) => {
      if (filter !== 'all' && m.category !== filter) return false;
      if (!q) return true;
      return m.key.toLowerCase().includes(q) || m.value.toLowerCase().includes(q);
    });
  }, [filter, memories, searchQuery]);

  const handleSaveNew = async () => {
    if (!newKey.trim() || !newValue.trim() || isSaving) return;
    setLocalError(null);
    setIsSaving(true);
    try {
      await onAddMemory(newKey.trim(), newValue.trim(), newCategory);
      setNewKey('');
      setNewValue('');
      setNewCategory('preference');
      setIsAdding(false);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Unable to save memory.');
    } finally {
      setIsSaving(false);
    }
  };

  const startEdit = (mem: MemoryRecord) => {
    setEditingId(mem.id);
    setEditKey(mem.key);
    setEditValue(mem.value);
    setEditCategory(mem.category);
    setLocalError(null);
  };

  const handleSaveEdit = async () => {
    if (!editingId || !editKey.trim() || !editValue.trim() || isSaving) return;
    setLocalError(null);
    setIsSaving(true);
    try {
      await onUpdateMemory(editingId, editKey.trim(), editValue.trim(), editCategory);
      setEditingId(null);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Unable to update memory.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleClearAll = async () => {
    if (!confirmClear) {
      setConfirmClear(true);
      return;
    }
    setIsSaving(true);
    setLocalError(null);
    try {
      await onClearAllMemories();
      setConfirmClear(false);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Unable to clear memories.');
    } finally {
      setIsSaving(false);
    }
  };

  const categories: Array<{ id: MemoryRecord['category']; label: string }> = [
    { id: 'preference', label: copy.memoryCatPreference },
    { id: 'fact', label: copy.memoryCatFact },
    { id: 'context', label: copy.memoryCatContext },
  ];

  return (
    <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-8">
      <div className="max-w-3xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-semibold text-white tracking-tight">
              {copy.memoryTitle}
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              {userEmail ? copy.memorySubtitleCloud : copy.memorySubtitleLocal}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setIsAdding((v) => !v);
              setLocalError(null);
            }}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-sky-400 text-slate-950 font-medium text-sm hover:bg-sky-300 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>{copy.memoryAddBtn}</span>
          </button>
        </div>

        {/* Summary metrics bar (clean unboxed metadata + storage icon) */}
        <div className="rounded-2xl bg-[#0D1119] border border-white/[0.08] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-sky-400/10 border border-sky-400/20 flex items-center justify-center text-sky-400 shrink-0">
              {userEmail ? <Cloud className="w-5 h-5" /> : <HardDrive className="w-5 h-5" />}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-sm font-medium text-white tabular-nums">
                <span>
                  {copy.memoryCountLabel}: {memories.length}
                </span>
                <span aria-hidden="true" className="text-slate-600">
                  ·
                </span>
                <span className="text-slate-300 font-normal">
                  {copy.memoryActiveCountLabel}: {activeMessageCount}
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5 truncate">
                {userEmail || copy.localModeLabel}
              </p>
            </div>
          </div>

          {memories.length > 0 && (
            <div className="flex items-center gap-2 shrink-0">
              {confirmClear && (
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="min-h-[40px] px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] text-slate-300 text-xs font-medium transition-colors whitespace-nowrap"
                >
                  {copy.memoryCancelBtn}
                </button>
              )}
              <button
                type="button"
                disabled={isSaving}
                onClick={() => void handleClearAll()}
                className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-medium transition-colors whitespace-nowrap ${
                  confirmClear
                    ? 'bg-rose-500 text-white hover:bg-rose-400'
                    : 'bg-white/[0.05] hover:bg-rose-500/15 text-slate-300 hover:text-rose-300'
                }`}
              >
                {confirmClear ? copy.memoryConfirmClearBtn : copy.memoryClearAllBtn}
              </button>
            </div>
          )}
        </div>

        {localError && (
          <div className="rounded-xl bg-rose-500/10 border border-rose-500/25 px-4 py-3 text-xs text-rose-200 flex items-center justify-between gap-3">
            <span>{localError}</span>
            <button
              type="button"
              onClick={() => setLocalError(null)}
              className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg hover:bg-white/10"
              aria-label="Dismiss"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Add Memory Form */}
        {isAdding && (
          <div className="rounded-2xl bg-[#0D1119] border border-sky-400/25 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-white">{copy.memoryAddTitle}</h2>
              <button
                type="button"
                onClick={() => setIsAdding(false)}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.06]"
                aria-label={copy.memoryCancelBtn}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1.5">
                  {copy.memoryCategoryLabel}
                </label>
                <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#07090E] border border-white/[0.08]">
                  {categories.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setNewCategory(cat.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                        newCategory === cat.id
                          ? 'bg-sky-400 text-slate-950'
                          : 'text-slate-300 hover:text-white hover:bg-white/[0.05]'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <input
                  type="text"
                  maxLength={MEMORY_KEY_MAX}
                  value={newKey}
                  onChange={(e) => setNewKey(e.target.value)}
                  placeholder={copy.memoryKeyLabel}
                  className="w-full min-h-[44px] rounded-xl bg-[#07090E] border border-white/[0.1] focus:border-sky-400/50 px-3.5 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none"
                />
              </div>

              <div>
                <textarea
                  rows={2}
                  maxLength={MEMORY_VALUE_MAX}
                  value={newValue}
                  onChange={(e) => setNewValue(e.target.value)}
                  placeholder={copy.memoryValueLabel}
                  className="w-full rounded-xl bg-[#07090E] border border-white/[0.1] focus:border-sky-400/50 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setIsAdding(false)}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.09] text-slate-200 text-sm font-medium transition-colors"
                >
                  {copy.memoryCancelBtn}
                </button>
                <button
                  type="button"
                  disabled={!newKey.trim() || !newValue.trim() || isSaving}
                  onClick={() => void handleSaveNew()}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 text-sm font-medium transition-colors disabled:opacity-40"
                >
                  {copy.memorySaveBtn}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Filter & Search Bar */}
        {memories.length > 0 && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#0D1119] border border-white/[0.08] overflow-x-auto">
              {(
                [
                  { id: 'all', label: copy.memoryCatAll },
                  { id: 'preference', label: copy.memoryCatPreference },
                  { id: 'fact', label: copy.memoryCatFact },
                  { id: 'context', label: copy.memoryCatContext },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    filter === tab.id
                      ? 'bg-sky-400 text-slate-950'
                      : 'text-slate-300 hover:text-white hover:bg-white/[0.05]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="relative flex-1 sm:max-w-xs">
              <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={copy.memorySearchPlaceholder}
                className="w-full min-h-[40px] rounded-xl bg-[#0D1119] border border-white/[0.08] focus:border-sky-400/50 pl-9 pr-3 py-1.5 text-sm text-white placeholder:text-slate-500 focus:outline-none"
              />
            </div>
          </div>
        )}

        {/* Saved Memories List */}
        {isLoading ? (
          <div className="rounded-2xl bg-[#0D1119] border border-white/[0.07] p-8 text-center text-sm text-slate-400">
            Loading memories...
          </div>
        ) : filteredMemories.length === 0 ? (
          <div className="rounded-2xl bg-[#0D1119] border border-white/[0.07] p-8 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-white/[0.04] border border-white/[0.07] flex items-center justify-center mx-auto text-sky-400">
              <BrainCircuit className="w-5 h-5" />
            </div>
            <h2 className="text-base font-medium text-white">{copy.memoryEmptyTitle}</h2>
            <p className="text-sm text-slate-400 max-w-md mx-auto leading-relaxed">
              {copy.memoryEmptyBody}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-white/[0.06] rounded-2xl bg-[#0D1119] border border-white/[0.08] overflow-hidden">
            {filteredMemories.map((mem) => {
              const isEditing = editingId === mem.id;

              if (isEditing) {
                return (
                  <div key={mem.id} className="p-4 sm:p-5 space-y-3 bg-white/[0.02]">
                    <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#07090E] border border-white/[0.08]">
                      {categories.map((cat) => (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => setEditCategory(cat.id)}
                          className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                            editCategory === cat.id
                              ? 'bg-sky-400 text-slate-950'
                              : 'text-slate-300 hover:text-white'
                          }`}
                        >
                          {cat.label}
                        </button>
                      ))}
                    </div>

                    <input
                      type="text"
                      maxLength={MEMORY_KEY_MAX}
                      value={editKey}
                      onChange={(e) => setEditKey(e.target.value)}
                      className="w-full min-h-[42px] rounded-xl bg-[#07090E] border border-white/[0.12] focus:border-sky-400/50 px-3 py-2 text-sm text-white focus:outline-none"
                    />

                    <textarea
                      rows={2}
                      maxLength={MEMORY_VALUE_MAX}
                      value={editValue}
                      onChange={(e) => setEditValue(e.target.value)}
                      className="w-full rounded-xl bg-[#07090E] border border-white/[0.12] focus:border-sky-400/50 px-3 py-2 text-sm text-white focus:outline-none resize-none"
                    />

                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] text-slate-200 text-xs font-medium transition-colors"
                      >
                        {copy.memoryCancelBtn}
                      </button>
                      <button
                        type="button"
                        disabled={!editKey.trim() || !editValue.trim() || isSaving}
                        onClick={() => void handleSaveEdit()}
                        className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-1.5 rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 text-xs font-medium transition-colors disabled:opacity-40"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>{copy.memorySaveBtn}</span>
                      </button>
                    </div>
                  </div>
                );
              }

              return (
                <div
                  key={mem.id}
                  className="p-4 sm:px-5 flex items-start justify-between gap-3 hover:bg-white/[0.02] transition-colors"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 text-xs text-slate-400 tabular-nums">
                      <span className="text-sky-400 font-medium">{categoryLabel(mem.category)}</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatRelative(mem.updatedAt, copy.justNow)}</span>
                    </div>
                    <h3 className="text-sm font-semibold text-white break-words">{mem.key}</h3>
                    <p className="text-sm text-slate-300 leading-relaxed break-words">
                      {mem.value}
                    </p>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      aria-label={copy.memoryEditBtn}
                      title={copy.memoryEditBtn}
                      onClick={() => startEdit(mem)}
                      className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-white hover:bg-white/[0.06] transition-colors"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      aria-label={copy.memoryDeleteBtn}
                      title={copy.memoryDeleteBtn}
                      onClick={() => void onDeleteMemory(mem.id)}
                      className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
