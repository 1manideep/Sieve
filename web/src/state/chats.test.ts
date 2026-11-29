// Chat history (Nov 29, 2026): saved only in this computer's database of its kind, newest first, at most 50, and gone
// with every wipe of that database. The ask store saves a chat as it goes and on New chat; Reset never lets a queued
// save land after it.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_CATEGORY_RULES, type Proposal } from '@sieve/shared';
import type { PrepareInput } from '@/pipeline';
import { proposal } from '@/relay/__tests__/fixtures';
import type { StoredChat } from './types';

vi.mock('@/ai', async () => (await import('../../../tests/harness/aiMock')).aiModule);
vi.mock('@/privacy', async () => (await import('../../../tests/harness/privacyMock')).privacyModule);
vi.mock('@/privacy/sanitize/sanitize', async () => ({ sanitizeIncoming: (await import('../../../tests/harness/privacyMock')).sanitizeIncoming }));
const prepareProposal = vi.fn(async (input: PrepareInput): Promise<Proposal> => proposal({ requestId: input.requestId, requester: input.requester, question: input.question }));
vi.mock('@/pipeline', () => ({ prepareProposal, composeOutgoingText: () => '' }));

const { MAX_CHATS, clearChats, deleteChat, getChat, listChats, saveChat } = await import('./chats');
const { createAskStore } = await import('./ask');
const { useSession } = await import('./session');
const { useSettings } = await import('./settings');
const { wipeDb } = await import('@/index/lifecycle');

function chat(id: string, at: number, extra: Partial<StoredChat> = {}): StoredChat {
  return { id, title: `Question ${id}`, createdAt: at, updatedAt: at, gemini: false, turns: [{ kind: 'nano', question: `Question ${id}`, answer: 'An answer.' }], ...extra };
}

beforeEach(async () => {
  useSession.setState({ status: 'ready', kind: 'google', user: { uid: 'u1', isAnonymous: false }, ownerConflict: false });
  useSettings.setState({ settings: { categoryRules: { ...DEFAULT_CATEGORY_RULES }, defaultStep: 'answer', cloudFallbackForOwnData: false, pushEnabled: false } });
  await clearChats('real');
  await clearChats('playground');
});
afterEach(() => {
  vi.clearAllMocks();
});

describe('chat history: the chats store', () => {
  it('saves, lists newest first with the Gemini mark, reads, deletes and clears; each kind keeps its own', async () => {
    await saveChat('real', chat('a', 1000));
    await saveChat('real', chat('b', 3000, { gemini: true }));
    await saveChat('real', chat('c', 2000));
    await saveChat('playground', chat('p', 5000));
    expect(await listChats('real')).toEqual([
      { id: 'b', title: 'Question b', updatedAt: 3000, gemini: true },
      { id: 'c', title: 'Question c', updatedAt: 2000, gemini: false },
      { id: 'a', title: 'Question a', updatedAt: 1000, gemini: false },
    ]);
    expect((await getChat('real', 'b'))?.turns).toEqual([{ kind: 'nano', question: 'Question b', answer: 'An answer.' }]);
    await saveChat('real', chat('a', 4000, { title: 'Question a again' }));
    expect((await listChats('real')).map((c) => c.id)).toEqual(['a', 'b', 'c']);
    await deleteChat('real', 'b');
    expect((await listChats('real')).map((c) => c.id)).toEqual(['a', 'c']);
    await clearChats('real');
    expect(await listChats('real')).toEqual([]);
    expect((await listChats('playground')).map((c) => c.id)).toEqual(['p']);
  });

  it(`keeps only the newest ${MAX_CHATS}`, async () => {
    expect(MAX_CHATS).toBe(50);
    for (let i = 0; i < 4; i += 1) await saveChat('real', chat(`k${i}`, 1000 + i), 3);
    expect((await listChats('real')).map((c) => c.id)).toEqual(['k3', 'k2', 'k1']);
  });

  it('a wipe of the database takes the chats with it (Delete my account, "Clear it and continue", Reset)', async () => {
    await saveChat('playground', chat('p', 1));
    await saveChat('real', chat('r', 1));
    await wipeDb('playground');
    expect(await listChats('playground')).toEqual([]);
    await wipeDb('real');
    expect(await listChats('real')).toEqual([]);
  });

  it('never keeps the text that was allowed: a saved turn holds what the screen showed', async () => {
    const store = createAskStore('playground');
    await store.getState().ask('What did my landlord say about the deposit?');
    store.setState({ cloud: { answer: 'It arrived on March 3.', found: true, where: 'cloud', chars: 90 } });
    await store.getState().newChat();
    const [saved] = await listChats('playground');
    const full = await getChat('playground', saved.id);
    expect(full?.gemini).toBe(true);
    expect(full?.turns).toEqual([
      expect.objectContaining({ kind: 'nano', question: 'What did my landlord say about the deposit?', answer: proposal().options[0].text, cloud: { answer: 'It arrived on March 3.', found: true, where: 'cloud', chars: 90 } }),
    ]);
    expect(JSON.stringify(full)).not.toContain(proposal().options[1].text);   // the excerpt, never allowed here
  });
});

describe('chat history: the ask store', () => {
  it('saves the chat as it goes, and New chat saves it before starting over', async () => {
    const store = createAskStore('real');
    await store.getState().ask('first');
    await vi.waitFor(async () => expect((await listChats('real')).map((c) => c.title)).toEqual(['first']));
    await store.getState().ask('second');
    await store.getState().newChat();
    expect(store.getState()).toMatchObject({ phase: 'idle', turns: [], chatId: undefined });
    const [one] = await listChats('real');
    expect((await getChat('real', one.id))?.turns.map((t) => t.question)).toEqual(['first', 'second']);
  });

  it('opens a saved chat read only; asking from there starts a new chat', async () => {
    await saveChat('real', chat('old', 1000));
    const store = createAskStore('real');
    await store.getState().openChat('old');
    expect(store.getState().opened?.id).toBe('old');
    await store.getState().ask('a new question');
    const s = store.getState();
    expect(s.opened).toBeUndefined();
    expect(s.chatId).not.toBe('old');
    expect(s.turns).toEqual([]);
  });

  it('Reset clears without saving: nothing of the chat is saved after it', async () => {
    const store = createAskStore('playground');
    await store.getState().ask('kept?');
    await vi.waitFor(async () => expect(await listChats('playground')).toHaveLength(1));
    await clearChats('playground');
    store.getState().reset();
    await store.getState().newChat();   // nothing left to save
    expect(await listChats('playground')).toEqual([]);
  });

  it('deleting the chat that is open, or every chat, clears it so nothing saves it again', async () => {
    const store = createAskStore('real');
    await store.getState().ask('to forget');
    await vi.waitFor(async () => expect(await listChats('real')).toHaveLength(1));
    const id = store.getState().chatId!;
    await deleteChat('real', id);
    store.getState().forget(id);
    await store.getState().newChat();
    expect(await listChats('real')).toEqual([]);
    await store.getState().ask('and this one');
    await vi.waitFor(async () => expect(await listChats('real')).toHaveLength(1));
    await clearChats('real');
    store.getState().forget();
    await store.getState().newChat();
    expect(await listChats('real')).toEqual([]);
  });

  it('the real index saves nothing while the owner check waits or for another kind of session', async () => {
    useSession.setState({ ownerConflict: true });
    const store = createAskStore('real');
    await store.getState().ask('not mine');
    await store.getState().newChat();
    useSession.setState({ ownerConflict: false, kind: 'anonymous' });
    await store.getState().ask('anonymous');
    await store.getState().newChat();
    expect(await listChats('real')).toEqual([]);
  });
});
