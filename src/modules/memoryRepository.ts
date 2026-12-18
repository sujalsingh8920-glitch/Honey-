import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import type { MemoryRecord } from '../core/capabilities';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { createSafeId } from './historyRepository';

const LOCAL_MEMORIES_KEY = 'unknown_ai_memories_v1';

export const MEMORY_KEY_MAX = 80;
export const MEMORY_VALUE_MAX = 500;

function toIso(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

export function sanitizeMemoryInput(
  key: string,
  value: string,
  category: MemoryRecord['category']
): { key: string; value: string; category: MemoryRecord['category'] } {
  const cleanKey = key.replace(/\s+/g, ' ').trim().slice(0, MEMORY_KEY_MAX);
  const cleanValue = value.replace(/\s+/g, ' ').trim().slice(0, MEMORY_VALUE_MAX);
  const cleanCategory: MemoryRecord['category'] =
    category === 'preference' || category === 'fact' || category === 'context' ? category : 'fact';

  if (!cleanKey || !cleanValue) {
    throw new Error('Memory label and details cannot be empty.');
  }
  return { key: cleanKey, value: cleanValue, category: cleanCategory };
}

// ---------- Local Device Persistence ----------

export function loadLocalMemories(): MemoryRecord[] {
  try {
    const raw = localStorage.getItem(LOCAL_MEMORIES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as MemoryRecord[];
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (m) =>
          m &&
          typeof m.id === 'string' &&
          typeof m.key === 'string' &&
          typeof m.value === 'string'
      )
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  } catch {
    return [];
  }
}

function saveLocalMemoriesList(list: MemoryRecord[]): void {
  try {
    localStorage.setItem(LOCAL_MEMORIES_KEY, JSON.stringify(list.slice(0, 100)));
  } catch {
    // Ignore storage quota issues
  }
}

export function saveLocalMemory(
  key: string,
  value: string,
  category: MemoryRecord['category'],
  replacesMemoryId?: string
): MemoryRecord {
  const clean = sanitizeMemoryInput(key, value, category);
  const list = loadLocalMemories();
  const now = new Date().toISOString();

  if (replacesMemoryId) {
    const existing = list.find((m) => m.id === replacesMemoryId);
    if (existing) {
      const updated: MemoryRecord = {
        ...existing,
        ...clean,
        updatedAt: now,
      };
      saveLocalMemoriesList([updated, ...list.filter((m) => m.id !== replacesMemoryId)]);
      return updated;
    }
  }

  const record: MemoryRecord = {
    id: createSafeId('mem'),
    ...clean,
    createdAt: now,
    updatedAt: now,
  };
  saveLocalMemoriesList([record, ...list]);
  return record;
}

export function updateLocalMemory(
  id: string,
  key: string,
  value: string,
  category: MemoryRecord['category']
): MemoryRecord {
  const clean = sanitizeMemoryInput(key, value, category);
  const list = loadLocalMemories();
  const target = list.find((m) => m.id === id);
  const now = new Date().toISOString();
  const updated: MemoryRecord = {
    id,
    ...clean,
    createdAt: target?.createdAt ?? now,
    updatedAt: now,
  };
  saveLocalMemoriesList([updated, ...list.filter((m) => m.id !== id)]);
  return updated;
}

export function deleteLocalMemory(id: string): void {
  const updated = loadLocalMemories().filter((m) => m.id !== id);
  saveLocalMemoriesList(updated);
}

export function clearLocalMemories(): void {
  try {
    localStorage.removeItem(LOCAL_MEMORIES_KEY);
  } catch {
    // Ignore
  }
}

// ---------- Cloud Firestore Persistence ----------

export async function listCloudMemories(uid: string): Promise<MemoryRecord[]> {
  const memPath = `users/${uid}/memories`;
  try {
    const q = query(collection(db, memPath), orderBy('updatedAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        key: String(data.key || ''),
        value: String(data.value || ''),
        category:
          data.category === 'preference' || data.category === 'context' ? data.category : 'fact',
        createdAt: toIso(data.createdAt),
        updatedAt: toIso(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, memPath);
  }
}

export async function saveCloudMemory(
  uid: string,
  key: string,
  value: string,
  category: MemoryRecord['category'],
  replacesMemoryId?: string
): Promise<MemoryRecord> {
  const clean = sanitizeMemoryInput(key, value, category);
  if (replacesMemoryId) {
    return updateCloudMemory(uid, replacesMemoryId, clean.key, clean.value, clean.category);
  }

  const memoryId = createSafeId('mem');
  const memPath = `users/${uid}/memories/${memoryId}`;
  const ref = doc(db, 'users', uid, 'memories', memoryId);

  try {
    await setDoc(ref, {
      id: memoryId,
      ownerId: uid,
      key: clean.key,
      value: clean.value,
      category: clean.category,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const now = new Date().toISOString();
    return {
      id: memoryId,
      ...clean,
      createdAt: now,
      updatedAt: now,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, memPath);
  }
}

export async function updateCloudMemory(
  uid: string,
  memoryId: string,
  key: string,
  value: string,
  category: MemoryRecord['category']
): Promise<MemoryRecord> {
  const clean = sanitizeMemoryInput(key, value, category);
  const memPath = `users/${uid}/memories/${memoryId}`;
  const ref = doc(db, 'users', uid, 'memories', memoryId);

  try {
    await updateDoc(ref, {
      key: clean.key,
      value: clean.value,
      category: clean.category,
      updatedAt: serverTimestamp(),
    });
    const now = new Date().toISOString();
    return {
      id: memoryId,
      ...clean,
      createdAt: now,
      updatedAt: now,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, memPath);
  }
}

export async function deleteCloudMemory(uid: string, memoryId: string): Promise<void> {
  const memPath = `users/${uid}/memories/${memoryId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'memories', memoryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, memPath);
  }
}

export async function clearCloudMemories(uid: string): Promise<void> {
  const memPath = `users/${uid}/memories`;
  try {
    const snap = await getDocs(query(collection(db, memPath), limit(100)));
    if (snap.empty) return;
    const batch = writeBatch(db);
    for (const d of snap.docs) {
      batch.delete(d.ref);
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, memPath);
  }
}
