import type { ChatMessage } from "@/components/noc/types";

const MAX_MESSAGES = 50;
const STORAGE_KEY_PREFIX = "noc-finder-messages";

/** In-memory cache survives Next.js route changes within the same tab. */
const sessionCache = new Map<string, ChatMessage[]>();

type StoredNocChatMessage = Omit<ChatMessage, "timestamp"> & {
  timestamp: string;
};

function storageKey(userId: string): string {
  return `${STORAGE_KEY_PREFIX}:${userId}`;
}

function cloneMessages(messages: ChatMessage[]): ChatMessage[] {
  return messages.map((m) => ({
    ...m,
    timestamp: new Date(m.timestamp),
  }));
}

function reviveMessage(raw: unknown): ChatMessage | null {
  if (!raw || typeof raw !== "object") return null;
  const m = raw as StoredNocChatMessage;
  if (typeof m.id !== "string" || !m.id) return null;
  if (m.role !== "user" && m.role !== "assistant") return null;
  if (typeof m.content !== "string") return null;
  const ts = m.timestamp ? new Date(m.timestamp) : new Date();
  if (Number.isNaN(ts.getTime())) return null;
  return { ...m, timestamp: ts };
}

function loadNocChatMessagesFromLocalStorage(userId: string): ChatMessage[] {
  if (!userId || typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(storageKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.map(reviveMessage).filter((m): m is ChatMessage => m !== null);
  } catch {
    return [];
  }
}

function writeNocChatMessagesToLocalStorage(messages: ChatMessage[], userId: string): void {
  if (!userId || typeof window === "undefined") return;
  try {
    const trimmed = messages.slice(-MAX_MESSAGES);
    const stored: StoredNocChatMessage[] = trimmed.map((m) => ({
      ...m,
      timestamp: m.timestamp.toISOString(),
    }));
    localStorage.setItem(storageKey(userId), JSON.stringify(stored));
  } catch {
    // Storage full or unavailable — fail silently.
  }
}

function setSessionCache(userId: string, messages: ChatMessage[]): void {
  sessionCache.set(userId, cloneMessages(messages.slice(-MAX_MESSAGES)));
}

/** Session hit — synchronous read for instant restore after page navigation. */
export function getNocChatSessionCache(userId: string): ChatMessage[] | null {
  if (!sessionCache.has(userId)) return null;
  return cloneMessages(sessionCache.get(userId)!);
}

/**
 * Prefer session memory; fall back to localStorage and warm the session cache.
 */
export function hydrateNocChatMessages(userId: string): ChatMessage[] {
  if (!userId) return [];
  if (sessionCache.has(userId)) {
    return cloneMessages(sessionCache.get(userId)!);
  }
  const fromLocal = loadNocChatMessagesFromLocalStorage(userId);
  setSessionCache(userId, fromLocal);
  return cloneMessages(fromLocal);
}

/** @deprecated Use hydrateNocChatMessages — kept for compatibility. */
export function loadNocChatMessages(userId: string): ChatMessage[] {
  return hydrateNocChatMessages(userId);
}

export function saveNocChatMessages(messages: ChatMessage[], userId: string): void {
  if (!userId) return;
  const trimmed = messages.slice(-MAX_MESSAGES);
  setSessionCache(userId, trimmed);
  writeNocChatMessagesToLocalStorage(trimmed, userId);
}

export function clearNocChatMessages(userId: string): void {
  if (!userId) return;
  sessionCache.delete(userId);
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(storageKey(userId));
  } catch {
    // ignore
  }
}

export function clearAllNocChatSessionCaches(): void {
  sessionCache.clear();
}
