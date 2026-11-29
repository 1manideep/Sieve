// Connecting the local folder, asking for its permission again, and reading one file of it (20 sections 16.1, 16.2).
import { removeRecords } from '../../index/consistency';
import type { SieveDb } from '../../index/db';
import { requestPersistence } from '../../index/storage';
import { SOURCE_COPY } from '../types';
import { asDir, asStored, directoryPicker, type DirHandle, type FileHandle, type FsPermission } from './fsTypes';

export class PermissionNeededError extends Error {
  constructor(message = 'Sieve needs your OK to read the folder again.') {
    super(message);
    this.name = 'PermissionNeededError';
  }
}

export async function permissionOf(handle: DirHandle): Promise<FsPermission> {
  if (!handle.queryPermission) return 'granted';
  try {
    return await handle.queryPermission({ mode: 'read' });
  } catch {
    return 'prompt';
  }
}

// The folder's permission, asked for in the person's next Ask press (Nov 29, 2026). Chrome forgets it when the
// browser closes, unless the person picks "Allow on every visit" in its prompt: then queryPermission says 'granted'
// on later visits and nothing is asked at all. A site cannot keep it on its own, so Sieve asks inside the Ask press
// (the click carries the user activation Chrome needs), once a page, and never holds up the answer: the index answers
// without the folder, and a choice made after the wait still counts.

/** How long an Ask waits for the person's choice before it goes on without the folder. */
export const FOLDER_ASK_WAIT_MS = 10_000;

/** The databases this page has asked for (here, or with Allow again in Sources): never again until a reload. */
const asked = new WeakSet<SieveDb>();

export function markFolderAsked(db: SieveDb): void {
  asked.add(db);
}

/** Granted: the ask goes and the folder is read again in the background. Declined or dismissed: one quiet line. */
async function afterChoice(db: SieveDb, perm: FsPermission): Promise<void> {
  if (perm !== 'granted') {
    await db.sources.update('folder', { needsAuth: false, errorCode: 'permission-needed', error: undefined });
    return;
  }
  await db.sources.update('folder', { needsAuth: false, errorCode: undefined, error: undefined });
  const { scanFolder } = await import('./scan');
  void scanFolder(db).catch(() => undefined);
}

/**
 * Inside an Ask press, before the question's work. Asks only when Chrome would show its prompt ('prompt'), and only
 * once a page; `onPrompt` gets the line to show while the prompt is open. Never throws, and waits `waitMs` at most.
 */
export async function askFolderOnce(db: SieveDb, onPrompt?: (hint: string) => void, waitMs = FOLDER_ASK_WAIT_MS): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    // Without a click there is no prompt: the one ask is kept for the next press.
    if (asked.has(db) || navigator.userActivation?.isActive === false) return;
    const row = await db.sources.get('folder');
    const handle = row?.connected && row.folderHandle ? asDir(row.folderHandle) : undefined;
    if (!handle?.requestPermission || (await handle.queryPermission?.({ mode: 'read' })) !== 'prompt') return;
    asked.add(db);
    onPrompt?.(SOURCE_COPY.folderEveryVisit);
    const choice = handle.requestPermission({ mode: 'read' }).then((perm) => afterChoice(db, perm)).catch(() => undefined);
    await Promise.race([choice, new Promise<void>((resolve) => (timer = setTimeout(resolve, waitMs)))]);
  } catch {
    // a failed or refused call: the answer goes on without the folder
  } finally {
    clearTimeout(timer);
  }
}

/** Inside a click handler. A dismissed picker (or a folder Chrome refuses) leaves the row and returns quietly. */
export async function pickFolder(db: SieveDb): Promise<DirHandle | null> {
  const pick = directoryPicker();
  if (!pick) {
    await db.sources.put({ ...(await db.sources.get('folder') ?? { kind: 'folder', connected: false, progress: { done: 0, total: 0 }, paused: false }), error: SOURCE_COPY.noFolderApi, errorCode: 'unknown' });
    return null;
  }
  let handle: DirHandle;
  try {
    handle = await pick({ id: 'sieve-folder', mode: 'read', startIn: 'pictures' });
  } catch (e) {
    if ((e as { name?: string }).name === 'AbortError') {
      const row = await db.sources.get('folder');
      if (row) await db.sources.update('folder', { error: SOURCE_COPY.noFolder });
      else await db.sources.put({ kind: 'folder', connected: false, progress: { done: 0, total: 0 }, paused: false, error: SOURCE_COPY.noFolder });
      return null;
    }
    throw e;
  }
  const prev = await db.sources.get('folder');
  if (prev?.connected && prev.folderHandle) {
    const ids = (await db.records.where('source').equals('folder').primaryKeys()) as string[];
    await removeRecords(db, ids, 'disconnected');
  }
  await db.sources.put({ kind: 'folder', connected: true, folderHandle: asStored(handle), folderName: handle.name, paused: false, progress: { done: 0, total: 0 } });
  if (db.sieveKind === 'real') void requestPersistence();
  return handle;
}

async function resolvePath(root: DirHandle, path: string): Promise<FileHandle> {
  const parts = path.split('/').filter(Boolean);
  let dir = root;
  for (const part of parts.slice(0, -1)) dir = await dir.getDirectoryHandle(part);
  return dir.getFileHandle(parts[parts.length - 1] ?? '');
}

/** The current bytes of a folder record. Throws PermissionNeededError or DOMException NotFoundError. */
export async function readFolderFile(db: SieveDb, recordId: string): Promise<File> {
  const row = await db.sources.get('folder');
  if (!row?.folderHandle) throw new DOMException('The folder is not connected.', 'NotFoundError');
  const root = asDir(row.folderHandle);
  if ((await permissionOf(root)) !== 'granted') throw new PermissionNeededError();
  const path = recordId.startsWith('folder:') ? recordId.slice('folder:'.length) : recordId;
  try {
    const fh = await resolvePath(root, path);
    return await fh.getFile();
  } catch (e) {
    const name = (e as { name?: string }).name;
    if (name === 'NotAllowedError' || name === 'SecurityError') throw new PermissionNeededError();
    if (name === 'NotFoundError' || name === 'TypeMismatchError') throw new DOMException('That file is no longer in the folder.', 'NotFoundError');
    throw e;
  }
}
