import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  writeBatch,
} from 'firebase/firestore';
import type { ChatMessage, Conversation, InputMethod, LanguageMode, UiLanguage } from '../core/capabilities';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';

const LOCAL_CONVS_KEY = 'unknown_ai_conversations_v1';
const LOCAL_MSGS_KEY = 'unknown_ai_messages_v1';
const LOCAL_PREFS_KEY = 'unknown_ai_prefs_v1';
const LOCAL_ACTIVE_CONV_KEY = 'unknown_ai_active_conv_v1';

export interface UserPreferences {
  preferredLanguage: LanguageMode;
  uiLanguage: UiLanguage;
}

export function createSafeId(prefix = 'id'): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}_${rand}`.slice(0, 64);
}

export function createOrderedMessageId(role: 'user' | 'assistant', turnMs = Date.now()): string {
  const ts = Math.max(0, turnMs).toString(36).padStart(9, '0');
  const seq = role === 'user' ? '0' : '1';
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 10)
      : Math.random().toString(36).slice(2, 12);
  return `msg_${ts}_${seq}_${rand}`.slice(0, 64);
}

function toIso(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

export function deriveConversationTitle(firstPrompt: string): string {
  const normalized = firstPrompt.replace(/\s+/g, ' ').trim();
  const stripped = normalized
    .replace(
      /^(?:(?:hi|hello|hey|please|can you|could you|tell me|explain|नमस्ते|हैलो|कृपया|मुझे बताओ|बताओ|क्या आप)(?=$|[\s,:-])[\s,:-]*)+/i,
      ''
    )
    .trim();
  const source = stripped.length >= 6 ? stripped : normalized;
  if (!source) return 'New Conversation';
  if (source.length <= 48) return source.replace(/[?!।.]+$/, '') || source;

  const sliced = source.slice(0, 48);
  const lastSpace = sliced.lastIndexOf(' ');
  const clean = (lastSpace > 20 ? sliced.slice(0, lastSpace) : sliced).trim();
  return `${clean}…`;
}

function buildPreview(text: string): string {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  return cleaned.length > 140 ? `${cleaned.slice(0, 140).trim()}…` : cleaned;
}

export function loadLastActiveConversationId(): string | null {
  try {
    const val = localStorage.getItem(LOCAL_ACTIVE_CONV_KEY);
    return val && val.trim() ? val.trim() : null;
  } catch {
    return null;
  }
}

export function saveLastActiveConversationId(conversationId: string | null): void {
  try {
    if (conversationId) {
      localStorage.setItem(LOCAL_ACTIVE_CONV_KEY, conversationId);
    } else {
      localStorage.removeItem(LOCAL_ACTIVE_CONV_KEY);
    }
  } catch {
    // Ignore storage issues
  }
}

// ---------- Local Guest Persistence ----------

export function loadLocalPreferences(): UserPreferences {
  try {
    const raw = localStorage.getItem(LOCAL_PREFS_KEY);
    if (!raw) return { preferredLanguage: 'auto', uiLanguage: 'en' };
    const parsed = JSON.parse(raw) as Partial<UserPreferences>;
    return {
      preferredLanguage:
        parsed.preferredLanguage === 'hi' || parsed.preferredLanguage === 'en'
          ? parsed.preferredLanguage
          : 'auto',
      uiLanguage: parsed.uiLanguage === 'hi' ? 'hi' : 'en',
    };
  } catch {
    return { preferredLanguage: 'auto', uiLanguage: 'en' };
  }
}

export function saveLocalPreferences(prefs: UserPreferences): void {
  try {
    localStorage.setItem(LOCAL_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota issues
  }
}

export function loadLocalConversations(): Conversation[] {
  try {
    const raw = localStorage.getItem(LOCAL_CONVS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Conversation[];
    return Array.isArray(parsed)
      ? parsed.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      : [];
  } catch {
    return [];
  }
}

function saveLocalConversations(convs: Conversation[]): void {
  try {
    localStorage.setItem(LOCAL_CONVS_KEY, JSON.stringify(convs.slice(0, 200)));
  } catch {
    // Ignore storage quota issues
  }
}

export function loadLocalMessages(conversationId: string): ChatMessage[] {
  try {
    const raw = localStorage.getItem(LOCAL_MSGS_KEY);
    if (!raw) return [];
    const map = JSON.parse(raw) as Record<string, ChatMessage[]>;
    const list = Array.isArray(map[conversationId]) ? map[conversationId] : [];
    return [...list].sort(
      (a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id)
    );
  } catch {
    return [];
  }
}

function saveLocalMessages(conversationId: string, messages: ChatMessage[]): void {
  try {
    const raw = localStorage.getItem(LOCAL_MSGS_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, ChatMessage[]>) : {};
    map[conversationId] = messages;
    try {
      localStorage.setItem(LOCAL_MSGS_KEY, JSON.stringify(map));
    } catch {
      // Prune oldest inactive conversations if browser storage quota is tight
      const activeIds = new Set(loadLocalConversations().slice(0, 30).map((c) => c.id));
      activeIds.add(conversationId);
      const trimmed: Record<string, ChatMessage[]> = {};
      for (const id of Object.keys(map)) {
        if (activeIds.has(id)) {
          trimmed[id] = map[id];
        }
      }
      localStorage.setItem(LOCAL_MSGS_KEY, JSON.stringify(trimmed));
    }
  } catch {
    // Ignore unrecoverable storage restrictions (e.g. private browsing)
  }
}

export function deleteLocalConversation(conversationId: string): void {
  const updated = loadLocalConversations().filter((c) => c.id !== conversationId);
  saveLocalConversations(updated);
  try {
    const raw = localStorage.getItem(LOCAL_MSGS_KEY);
    if (raw) {
      const map = JSON.parse(raw) as Record<string, ChatMessage[]>;
      delete map[conversationId];
      localStorage.setItem(LOCAL_MSGS_KEY, JSON.stringify(map));
    }
  } catch {
    // Ignore
  }
}

export function updateLocalConversationTitle(conversationId: string, title: string): void {
  const clean = title.trim().slice(0, 160);
  if (!clean) return;
  const all = loadLocalConversations();
  const next = all.map((c) => (c.id === conversationId ? { ...c, title: clean } : c));
  saveLocalConversations(next);
}

export function persistLocalTurn(params: {
  conversationId: string;
  existingConversation: Conversation | null;
  priorMessages?: ChatMessage[];
  userMessage: ChatMessage;
  assistantMessage: ChatMessage;
  languageMode: LanguageMode;
}): Conversation {
  const now = new Date().toISOString();
  const storedMsgs = loadLocalMessages(params.conversationId);
  const seedMsgs = storedMsgs.length > 0 ? storedMsgs : (params.priorMessages ?? []);
  const nextMsgs = [...seedMsgs, params.userMessage, params.assistantMessage];
  saveLocalMessages(params.conversationId, nextMsgs);

  const conv: Conversation = params.existingConversation
    ? {
        ...params.existingConversation,
        languageMode: params.languageMode,
        lastMessagePreview: buildPreview(params.assistantMessage.content),
        messageCount: nextMsgs.length,
        updatedAt: now,
      }
    : {
        id: params.conversationId,
        title: deriveConversationTitle(params.userMessage.content),
        languageMode: params.languageMode,
        lastMessagePreview: buildPreview(params.assistantMessage.content),
        messageCount: nextMsgs.length,
        createdAt: now,
        updatedAt: now,
        source: 'local',
      };

  const all = loadLocalConversations().filter((c) => c.id !== conv.id);
  saveLocalConversations([conv, ...all]);
  return conv;
}

// ---------- Cloud Firestore Persistence ----------

export async function ensureCloudUserProfile(
  uid: string,
  displayName: string,
  fallbackPrefs: UserPreferences
): Promise<UserPreferences> {
  const userPath = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data();
      return {
        preferredLanguage:
          data.preferredLanguage === 'hi' || data.preferredLanguage === 'en'
            ? data.preferredLanguage
            : 'auto',
        uiLanguage: data.uiLanguage === 'hi' ? 'hi' : 'en',
      };
    }

    await setDoc(ref, {
      uid,
      displayName: (displayName || 'UNKNOWN AI User').slice(0, 120),
      preferredLanguage: fallbackPrefs.preferredLanguage,
      uiLanguage: fallbackPrefs.uiLanguage,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return fallbackPrefs;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

export async function saveCloudPreferences(
  uid: string,
  displayName: string,
  prefs: UserPreferences
): Promise<void> {
  const userPath = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid,
        displayName: (displayName || 'UNKNOWN AI User').slice(0, 120),
        preferredLanguage: prefs.preferredLanguage,
        uiLanguage: prefs.uiLanguage,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return;
    }
    await setDoc(
      ref,
      {
        preferredLanguage: prefs.preferredLanguage,
        uiLanguage: prefs.uiLanguage,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }
}

export async function listCloudConversations(uid: string): Promise<Conversation[]> {
  const convPath = `users/${uid}/conversations`;
  try {
    const q = query(
      collection(db, convPath),
      orderBy('updatedAt', 'desc'),
      limit(120)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        title: String(data.title || 'Conversation'),
        languageMode:
          data.languageMode === 'hi' || data.languageMode === 'en' ? data.languageMode : 'auto',
        lastMessagePreview: String(data.lastMessagePreview || ''),
        messageCount: typeof data.messageCount === 'number' ? data.messageCount : 0,
        createdAt: toIso(data.createdAt),
        updatedAt: toIso(data.updatedAt),
        source: 'cloud' as const,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, convPath);
  }
}

export async function listCloudMessages(
  uid: string,
  conversationId: string
): Promise<ChatMessage[]> {
  const msgPath = `users/${uid}/conversations/${conversationId}/messages`;
  try {
    const q = query(
      collection(db, msgPath),
      orderBy('createdAt', 'asc'),
      limit(300)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          conversationId,
          role: (data.role === 'assistant' ? 'assistant' : 'user') as ChatMessage['role'],
          content: String(data.content || ''),
          languageMode: (
            data.languageMode === 'hi' || data.languageMode === 'en' ? data.languageMode : 'auto'
          ) as LanguageMode,
          inputMethod: (data.inputMethod === 'voice' ? 'voice' : 'text') as InputMethod,
          createdAt: toIso(data.createdAt),
        };
      })
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, msgPath);
  }
}

export async function updateCloudConversationTitle(
  uid: string,
  conversationId: string,
  title: string
): Promise<void> {
  const clean = title.trim().slice(0, 160);
  if (!clean) return;
  const convPath = `users/${uid}/conversations/${conversationId}`;
  try {
    await setDoc(
      doc(db, 'users', uid, 'conversations', conversationId),
      {
        title: clean,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, convPath);
  }
}

export async function persistCloudTurn(params: {
  uid: string;
  conversationId: string;
  existingConversation: Conversation | null;
  priorMessages?: ChatMessage[];
  userMessage: ChatMessage;
  assistantMessage: ChatMessage;
  languageMode: LanguageMode;
}): Promise<Conversation> {
  const convPath = `users/${params.uid}/conversations/${params.conversationId}`;
  const convRef = doc(db, 'users', params.uid, 'conversations', params.conversationId);
  const userMsgRef = doc(
    db,
    'users',
    params.uid,
    'conversations',
    params.conversationId,
    'messages',
    params.userMessage.id
  );
  const aiMsgRef = doc(
    db,
    'users',
    params.uid,
    'conversations',
    params.conversationId,
    'messages',
    params.assistantMessage.id
  );

  const isExistingCloud = params.existingConversation?.source === 'cloud';
  const prior = !isExistingCloud ? (params.priorMessages ?? []) : [];

  const title = params.existingConversation
    ? params.existingConversation.title.slice(0, 160)
    : deriveConversationTitle(params.userMessage.content).slice(0, 160);
  const preview = buildPreview(params.assistantMessage.content).slice(0, 240);
  const nextCount = isExistingCloud
    ? (params.existingConversation?.messageCount ?? 0) + 2
    : prior.length + 2;

  try {
    const batch = writeBatch(db);

    if (!isExistingCloud) {
      batch.set(convRef, {
        id: params.conversationId,
        ownerId: params.uid,
        title,
        languageMode: params.languageMode,
        lastMessagePreview: preview,
        messageCount: nextCount,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      for (const oldMsg of prior.slice(-200)) {
        const oldRef = doc(
          db,
          'users',
          params.uid,
          'conversations',
          params.conversationId,
          'messages',
          oldMsg.id
        );
        batch.set(oldRef, {
          id: oldMsg.id,
          conversationId: params.conversationId,
          ownerId: params.uid,
          role: oldMsg.role,
          content: oldMsg.content.slice(0, 32000),
          languageMode: oldMsg.languageMode,
          inputMethod: oldMsg.inputMethod,
          createdAt: serverTimestamp(),
        });
      }
    } else {
      batch.update(convRef, {
        lastMessagePreview: preview,
        messageCount: nextCount,
        languageMode: params.languageMode,
        updatedAt: serverTimestamp(),
      });
    }

    batch.set(userMsgRef, {
      id: params.userMessage.id,
      conversationId: params.conversationId,
      ownerId: params.uid,
      role: 'user',
      content: params.userMessage.content.slice(0, 32000),
      languageMode: params.languageMode,
      inputMethod: params.userMessage.inputMethod,
      createdAt: serverTimestamp(),
    });

    batch.set(aiMsgRef, {
      id: params.assistantMessage.id,
      conversationId: params.conversationId,
      ownerId: params.uid,
      role: 'assistant',
      content: params.assistantMessage.content.slice(0, 32000),
      languageMode: params.languageMode,
      inputMethod: 'text' satisfies InputMethod,
      createdAt: serverTimestamp(),
    });

    await batch.commit();

    const nowIso = new Date().toISOString();
    return {
      id: params.conversationId,
      title,
      languageMode: params.languageMode,
      lastMessagePreview: preview,
      messageCount: nextCount,
      createdAt: params.existingConversation?.createdAt ?? nowIso,
      updatedAt: nowIso,
      source: 'cloud',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, convPath);
  }
}

export async function deleteCloudConversation(uid: string, conversationId: string): Promise<void> {
  const convPath = `users/${uid}/conversations/${conversationId}`;
  try {
    const msgsSnap = await getDocs(
      query(
        collection(db, `${convPath}/messages`),
        limit(450)
      )
    );
    const batch = writeBatch(db);
    for (const msgDoc of msgsSnap.docs) {
      batch.delete(msgDoc.ref);
    }
    batch.delete(doc(db, 'users', uid, 'conversations', conversationId));
    await batch.commit();
  } catch (error) {
    // Fallback to deleting the conversation doc directly if empty
    try {
      await deleteDoc(doc(db, 'users', uid, 'conversations', conversationId));
    } catch {
      handleFirestoreError(error, OperationType.DELETE, convPath);
    }
  }
}
