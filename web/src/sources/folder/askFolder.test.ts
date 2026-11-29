// The folder's permission asked for in an Ask press (Nov 29, 2026): granted, prompt then granted, prompt then
// denied or dismissed, a throwing call, a hanging call, no API, no click, and Allow again in Sources. Chrome's own
// prompt cannot be driven in a test, so queryPermission and requestPermission are stubbed on the in-memory folder.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createHashEmbedClient } from '../../../../tests/harness/hashEmbedder';
import { dropDb, freshDb } from '../../../../tests/harness/indexEnv';
import { attachMemFolder, MemFolder } from '../../../../tests/harness/memFs';
import type { SieveDb } from '../../index/db';
import { ready } from '../../index/lifecycle';
import { setMlClient } from '../../ml/client';
import { connectFolder, reauthorize } from '../registry';
import { SOURCE_COPY } from '../types';
import { askFolderOnce } from './connect';
import type { DirHandle, FsPermission } from './fsTypes';
import { scanFolder } from './scan';

vi.mock('@/ai', async () => (await import('../../../../tests/harness/aiMock')).aiModule);
vi.mock('@/privacy', async () => (await import('../../../../tests/harness/privacyMock')).privacyModule);
vi.mock('@/privacy/sanitize/sanitize', async () => ({ sanitizeIncoming: (await import('../../../../tests/harness/privacyMock')).sanitizeIncoming }));

let db: SieveDb;
let folder: MemFolder;

beforeEach(async () => {
  setMlClient(createHashEmbedClient());
  db = freshDb('real');
  await ready(db);
  attachMemFolder(db, (folder = new MemFolder('Taxes')));
  (globalThis as unknown as { showDirectoryPicker: unknown }).showDirectoryPicker = async () => folder.root;
});

afterEach(async () => {
  await dropDb(db);
  setMlClient(null);
  delete (globalThis as unknown as { showDirectoryPicker?: unknown }).showDirectoryPicker;
});

const ids = async () => ((await db.records.where('source').equals('folder').primaryKeys()) as string[]).sort();
const folderRow = async () => db.sources.get('folder');
/** The live handle the row hands back (memFs keeps one per database), to stub its permission calls. */
const handle = async () => (await folderRow())!.folderHandle as unknown as DirHandle;

/** A folder indexed yesterday, whose permission Chrome forgot when the browser closed. */
async function lapsed(): Promise<void> {
  folder.write('w2.txt', 'Wages 2025');
  await connectFolder(db);
  await scanFolder(db);
  folder.setPermission('prompt');
  await scanFolder(db);   // what the app start does: the row asks for permission
  expect(await folderRow()).toMatchObject({ needsAuth: true, errorCode: 'permission-needed' });
}

describe('askFolderOnce: the folder ask in an Ask press', () => {
  it('granted: nothing is asked and nothing shows', async () => {
    folder.write('w2.txt', 'Wages 2025');
    await connectFolder(db);
    await scanFolder(db);
    const request = vi.spyOn(await handle(), 'requestPermission');
    const onPrompt = vi.fn();
    await askFolderOnce(db, onPrompt);
    expect(request).not.toHaveBeenCalled();
    expect(onPrompt).not.toHaveBeenCalled();
    expect((await folderRow())?.needsAuth).toBe(false);
    expect((await folderRow())?.errorCode).toBeUndefined();
  });

  it('prompt then granted: asks once with the hint, the ask goes, and the folder is read again quietly', async () => {
    await lapsed();
    folder.requestAnswer = 'granted';
    folder.write('1099.txt', 'Interest 2025');
    const onPrompt = vi.fn();
    await askFolderOnce(db, onPrompt);
    expect(onPrompt).toHaveBeenCalledWith('Choose "Allow on every visit" so Sieve doesn\'t ask again.');
    expect(onPrompt.mock.calls[0]![0]).toBe(SOURCE_COPY.folderEveryVisit);
    expect(await folderRow()).toMatchObject({ needsAuth: false });
    expect((await folderRow())?.errorCode).toBeUndefined();
    await scanFolder(db);   // the background rescan, already running
    expect(await ids()).toEqual(['folder:1099.txt', 'folder:w2.txt']);
    // once a page: a permission that lapses again is not asked for in this page's next Ask
    folder.setPermission('prompt');
    const request = vi.spyOn(await handle(), 'requestPermission');
    await askFolderOnce(db, onPrompt);
    expect(request).not.toHaveBeenCalled();
    expect(onPrompt).toHaveBeenCalledTimes(1);
  });

  it.each<FsPermission>(['denied', 'prompt'])('prompt then %s: one quiet line, never asked again on this page, rescans stay quiet', async (answer) => {
    await lapsed();
    folder.requestAnswer = answer;
    await askFolderOnce(db);
    const row = await folderRow();
    expect(row).toMatchObject({ needsAuth: false, errorCode: 'permission-needed' });
    expect(row?.error).toBeUndefined();
    // the timers and focus rescans keep the quiet line instead of asking again
    await scanFolder(db);
    expect(await folderRow()).toMatchObject({ needsAuth: false, errorCode: 'permission-needed' });
    const request = vi.spyOn(await handle(), 'requestPermission');
    const onPrompt = vi.fn();
    await askFolderOnce(db, onPrompt);
    expect(request).not.toHaveBeenCalled();
    expect(onPrompt).not.toHaveBeenCalled();
    // the index still answers from what it holds
    expect(await ids()).toEqual(['folder:w2.txt']);
  });

  it('a throwing call goes on, changes nothing, and is not tried again on this page', async () => {
    await lapsed();
    const h = await handle();
    const request = vi.spyOn(h, 'requestPermission').mockRejectedValue(new DOMException('User activation is required to request permissions.', 'SecurityError'));
    await expect(askFolderOnce(db)).resolves.toBeUndefined();
    expect(await folderRow()).toMatchObject({ needsAuth: true, errorCode: 'permission-needed' });
    await askFolderOnce(db);
    expect(request).toHaveBeenCalledTimes(1);
  });

  it('a throwing permission check goes on without asking', async () => {
    await lapsed();
    const h = await handle();
    vi.spyOn(h, 'queryPermission').mockRejectedValue(new Error('boom'));
    const request = vi.spyOn(h, 'requestPermission');
    await expect(askFolderOnce(db)).resolves.toBeUndefined();
    expect(request).not.toHaveBeenCalled();
  });

  it('a hanging call goes on after the wait, and a late yes still counts', async () => {
    await lapsed();
    let answer: (p: FsPermission) => void = () => undefined;
    vi.spyOn(await handle(), 'requestPermission').mockReturnValue(new Promise<FsPermission>((resolve) => (answer = resolve)));
    const started = Date.now();
    await askFolderOnce(db, undefined, 30);
    expect(Date.now() - started).toBeLessThan(2_000);
    expect((await folderRow())?.needsAuth).toBe(true);
    folder.setPermission('granted');
    answer('granted');
    await vi.waitFor(async () => expect((await folderRow())?.errorCode).toBeUndefined());
    expect((await folderRow())?.needsAuth).toBe(false);
  });

  it('waits ten seconds at most by default', async () => {
    await lapsed();
    vi.spyOn(await handle(), 'requestPermission').mockReturnValue(new Promise<FsPermission>(() => undefined));
    vi.useFakeTimers();
    try {
      let done = false;
      const asking = askFolderOnce(db).then(() => (done = true));
      await vi.advanceTimersByTimeAsync(9_000);
      expect(done).toBe(false);
      await vi.advanceTimersByTimeAsync(1_000);
      await asking;
      expect(done).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it('without a click it does not ask, and keeps the one ask for the next press', async () => {
    await lapsed();
    folder.requestAnswer = 'granted';
    const onPrompt = vi.fn();
    const activation = (isActive: boolean) => Object.defineProperty(navigator, 'userActivation', { value: { isActive, hasBeenActive: true }, configurable: true });
    try {
      activation(false);
      await askFolderOnce(db, onPrompt);
      expect(onPrompt).not.toHaveBeenCalled();
      activation(true);
      await askFolderOnce(db, onPrompt);
      expect(onPrompt).toHaveBeenCalledTimes(1);
      expect((await folderRow())?.needsAuth).toBe(false);
    } finally {
      delete (navigator as { userActivation?: unknown }).userActivation;
    }
  });

  it('a browser without requestPermission, no folder, or the Playground: nothing is asked', async () => {
    const onPrompt = vi.fn();
    await askFolderOnce(db, onPrompt);   // no folder connected
    const playground = freshDb('playground');
    await ready(playground);
    await askFolderOnce(playground, onPrompt);
    await dropDb(playground);
    await lapsed();
    const h = await handle();
    delete (h as { requestPermission?: unknown }).requestPermission;
    await askFolderOnce(db, onPrompt);
    expect(onPrompt).not.toHaveBeenCalled();
  });

  it('Allow again in Sources counts as the ask: the next Ask press does not ask again', async () => {
    await lapsed();
    folder.requestAnswer = 'prompt';   // the person closed Chrome's prompt
    await reauthorize(db, 'folder');
    const request = vi.spyOn(await handle(), 'requestPermission');
    await askFolderOnce(db);
    expect(request).not.toHaveBeenCalled();
  });
});

describe('the scan and the folder ask', () => {
  it('allowed again on a later visit: the old ask goes before the scan reads anything', async () => {
    await lapsed();
    folder.setPermission('granted');   // "Allow on every visit": Chrome answers 'granted' with no prompt
    let duringScan: unknown;
    const h = await handle();
    const entries = h.entries.bind(h);
    h.entries = () => {
      duringScan = undefined;
      void folderRow().then((r) => (duringScan = r?.needsAuth));
      return entries();
    };
    await scanFolder(db);
    expect(duringScan).toBe(false);
    expect((await folderRow())?.errorCode).toBeUndefined();
  });

  it('a paused folder that is allowed again shows no ask either', async () => {
    await lapsed();
    await db.sources.update('folder', { paused: true });
    folder.setPermission('granted');
    await scanFolder(db);
    expect(await folderRow()).toMatchObject({ needsAuth: false, paused: true });
    expect((await folderRow())?.errorCode).toBeUndefined();
  });
});
