// Chat history (Nov 29, 2026): past chats of the Ask page and the Playground, in the `chats` store of the database of
// their kind (index/db.ts, version 2). Only on this computer: never Firestore, never a server. A chat holds the answers
// the screen showed, never the text that was allowed, so a saved chat reopens read only. Loaded with a dynamic import
// by the ask store and the Chats menu, so none of it is in the bundle until a chat is saved or the menu opens.
import type { DbKind, StoredChat } from './types';

/** The newest chats kept; older ones are deleted when a chat is saved. */
export const MAX_CHATS = 50;

export interface ChatSummary {
  id: string;
  title: string;
  updatedAt: number;
  gemini: boolean;
}

interface ChatTable {
  put(chat: StoredChat): Promise<unknown>;
  get(id: string): Promise<StoredChat | undefined>;
  delete(id: string): Promise<void>;
  clear(): Promise<void>;
  orderBy(index: 'updatedAt'): { reverse(): { toArray(): Promise<StoredChat[]> }; keys(): Promise<unknown[]>; primaryKeys(): Promise<string[]> };
  bulkDelete(ids: string[]): Promise<void>;
}

async function table(kind: DbKind): Promise<ChatTable> {
  const { openDb } = await import('@/index');
  return (openDb(kind) as unknown as { table(name: 'chats'): ChatTable }).table('chats');
}

/** Saves a chat (replacing the one with its id) and keeps only the newest MAX_CHATS. */
export async function saveChat(kind: DbKind, chat: StoredChat, keep = MAX_CHATS): Promise<void> {
  const chats = await table(kind);
  await chats.put(chat);
  const ids = await chats.orderBy('updatedAt').primaryKeys();   // oldest first
  if (ids.length > keep) await chats.bulkDelete(ids.slice(0, ids.length - keep));
}

/** Every saved chat, newest first: title, date and whether Gemini answered in it. */
export async function listChats(kind: DbKind): Promise<ChatSummary[]> {
  const chats = await table(kind);
  const rows = await chats.orderBy('updatedAt').reverse().toArray();
  return rows.map((c) => ({ id: c.id, title: c.title, updatedAt: c.updatedAt, gemini: c.gemini }));
}

export async function getChat(kind: DbKind, id: string): Promise<StoredChat | undefined> {
  return (await table(kind)).get(id);
}

export async function deleteChat(kind: DbKind, id: string): Promise<void> {
  await (await table(kind)).delete(id);
}

/** "Clear chat history": every saved chat of this kind. */
export async function clearChats(kind: DbKind): Promise<void> {
  await (await table(kind)).clear();
}
