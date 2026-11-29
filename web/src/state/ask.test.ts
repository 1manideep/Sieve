import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_CATEGORY_RULES, LADDER_STEPS, type Decision, type IndexRecord, type Proposal, type Receipt } from '@sieve/shared';
import type { PrepareInput } from '@/pipeline';
import { ASK_FLOW, CLOUD_ERRORS, DECIDE_ERRORS } from '@/copy/strings';
import { compose, option, proposal, T0 } from '@/relay/__tests__/fixtures';

const calls: string[] = [];
const receiptsPut = vi.fn(async (r: Receipt) => {
  calls.push('db.receipts.put');
  return r.id;
});
const consentsPut = vi.fn(async () => undefined);
const fakeDb = { name: 'db', receipts: { put: receiptsPut }, consents: { put: consentsPut } };
/** Planted in the index on this computer: a follow-up must never carry it (only what was allowed may go again). */
const SECRET = 'The alarm code is 7731 and the spare key is under the blue pot.';
const records: Record<string, IndexRecord> = {
  'gmail:m1': { id: 'gmail:m1', source: 'gmail', sourceRef: 'm1', kind: 'email', title: 't', date: T0, preview: '', text: `The deposit of $1,200 was received on March 3. ${SECRET}`, category: 'Home', categoryBy: 'code', hiddenRemoved: [], pii: [], sizeBytes: 1, indexedAt: T0, contentHash: 'h', version: 1 },
  'gmail:secret': { id: 'gmail:secret', source: 'gmail', sourceRef: 'secret', kind: 'email', title: 'House notes', date: T0, preview: SECRET, text: SECRET, category: 'Home', categoryBy: 'code', hiddenRemoved: [], pii: [], sizeBytes: 1, indexedAt: T0, contentHash: 'h', version: 1 },
  'playground:e1': { id: 'playground:e1', source: 'playground', sourceRef: 'e1', kind: 'email', title: 't', date: T0, preview: '', category: 'Home', categoryBy: 'seed', hiddenRemoved: [], pii: [], sizeBytes: 1, indexedAt: T0, contentHash: 'h', version: 1 },
};

const prepareProposal = vi.fn(async (input: PrepareInput): Promise<Proposal> => {
  input.onProgress?.({ type: 'step-start', id: 'x:1', kind: 'answer', label: 'Reading 3 emails on this device…', where: 'device' });
  input.onProgress?.({ type: 'answer-progress', text: 'Your deposit' });
  input.onProgress?.({ type: 'step-end', id: 'x:1', step: { kind: 'answer', label: 'Read 3 emails in 9 s', where: 'device', ms: 9000, at: T0 } });
  return proposal({ requestId: input.requestId, requester: input.requester, maxStep: 'full', question: input.question });
});
const finalizeDecision = vi.fn(async (p: Proposal, d: Decision) => {
  calls.push('finalizeDecision');
  const i = LADDER_STEPS.indexOf(d.step!);
  const text = p.options[i].text;
  return {
    payload: { step: d.step!, text, chars: text.length, itemCount: d.itemIds.length },
    receipt: { id: 'rcpt1', requestId: p.requestId, requester: p.requester, question: p.question, step: d.step, itemIds: d.itemIds, status: 'delivered', decidedBy: 'app', chars: text.length, createdAt: d.decidedAt } as Receipt,
  };
});
const buildRelatedOptions = vi.fn(async () => [option('answer', '', { available: false }), option('excerpt', 'rel e'), option('full', 'rel f')]);
vi.mock('@/pipeline', () => ({ prepareProposal, finalizeDecision, buildRelatedOptions, composeOutgoingText: compose }));
/** A database with a connected folder, for the folder ask (Nov 29); fakeDb has no sources table. */
let folderDb: object | null = null;
vi.mock('@/index', async () => ({
  openDb: () => folderDb ?? fakeDb,
  getRecord: async (_db: unknown, id: string) => records[id],
  // the real folder ask, against the fake database's sources table
  askFolderOnce: (await import('@/sources/folder/connect')).askFolderOnce,
}));

const answerFromText = vi.fn(async (question: string, text: string) => {
  calls.push(`answerFromText:${question}|${text}`);
  return { ok: true as const, value: { answer: 'It arrived on March 3.', found: true }, trace: { kind: 'draft' as const, label: 'Answered', where: 'cloud' as const, ms: 900, at: T0, charsSent: text.length + question.length } };
});
const answerThread = vi.fn(async (exchanges: unknown[], question: string) => {
  calls.push(`answerThread:${question}`);
  return { ok: true as const, value: { answer: `Follow-up: ${question}`, found: true }, trace: { kind: 'draft' as const, label: 'Answered your follow-up', where: 'cloud' as const, ms: 700, at: T0, charsSent: JSON.stringify(exchanges).length } };
});
vi.mock('@/ai', () => ({ answerFromText, answerThread, getNanoAvailability: async () => ({ text: 'available', image: 'available' }) }));

const saveReceipt = vi.fn(async (_uid: string, _r: Receipt) => {
  calls.push('saveReceipt');
});
vi.mock('@/app/services/receipts', () => ({ saveReceipt }));
// The chat history has its own tests (chats.test.ts); here a save is a no-op.
vi.mock('./chats', () => ({ saveChat: vi.fn(async () => undefined) }));

const { createAskStore, startingStep, cloudErrorFor } = await import('./ask');
const { useNetwork } = await import('./network');
const { useSettings } = await import('./settings');
const { useSession } = await import('./session');
const { useToasts } = await import('./toasts');

beforeEach(() => {
  calls.length = 0;
  vi.clearAllMocks();
  useNetwork.setState({ online: true });
  useSettings.setState({ settings: { categoryRules: { ...DEFAULT_CATEGORY_RULES }, defaultStep: 'answer', cloudFallbackForOwnData: false, pushEnabled: false } });
  useSession.setState({ user: { uid: 'u1', isAnonymous: false }, kind: 'google' });
  useToasts.setState({ toasts: [] });
});
afterEach(() => {
  vi.useRealTimers();
  folderDb = null;
});

describe('useAsk: ask', () => {
  it('runs prepareProposal with the in-app requester and fills the live trace', async () => {
    const store = createAskStore('real');
    await store.getState().ask('What did my landlord say about the deposit?');
    const input = prepareProposal.mock.calls[0][0];
    expect(input).toMatchObject({ requester: { kind: 'in-app', aiName: 'Gemini (in Sieve)' }, requestedStep: 'answer', maxStep: 'full', dataClass: 'own' });
    const s = store.getState();
    expect(s.phase).toBe('ready');
    expect(s.liveSteps).toHaveLength(1);
    expect(s.liveSteps[0]).toMatchObject({ status: 'done', label: 'Read 3 emails in 9 s' });
    // Nov 29: the cloud choice starts at the lines with the answer (the default step is 'answer')
    expect(s.step).toBe('excerpt');
    expect(s.chatId).toEqual(expect.any(String));
    expect(s.answerPreview).toBe('');
  });

  it('an empty question shows the error and does nothing else', async () => {
    const store = createAskStore('real');
    await store.getState().ask('   ');
    expect(store.getState().error).toBe(ASK_FLOW.emptyQuestion);
    expect(prepareProposal).not.toHaveBeenCalled();
  });

  it('keeps the question asked apart from the box: the box is left as it is, Allow the cloud asks the same question', async () => {
    const store = createAskStore('real');
    await store.getState().ask('What did my landlord say about the deposit?');
    expect(store.getState()).toMatchObject({ question: '', asked: 'What did my landlord say about the deposit?', phase: 'ready' });
    store.getState().setQuestion('a follow-up being typed');
    await store.getState().allowCloudFor('gmail:m1');
    expect(consentsPut).toHaveBeenCalledWith(expect.objectContaining({ recordId: 'gmail:m1' }));
    expect(prepareProposal).toHaveBeenCalledTimes(2);
    expect(prepareProposal.mock.calls[1][0].question).toBe('What did my landlord say about the deposit?');
    expect(store.getState()).toMatchObject({ question: 'a follow-up being typed', asked: 'What did my landlord say about the deposit?' });
  });

  it('stop returns to idle; a timeout is an error', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    prepareProposal.mockImplementationOnce(
      (i: PrepareInput) => new Promise((resolve) => i.signal?.addEventListener('abort', () => resolve(proposal({ outcome: 'error' })))),
    );
    const store = createAskStore('playground');
    const run = store.getState().ask('q');
    await vi.advanceTimersByTimeAsync(0);
    store.getState().stop();
    await run;
    expect(store.getState().phase).toBe('idle');
    prepareProposal.mockImplementationOnce(
      (i: PrepareInput) => new Promise((resolve) => i.signal?.addEventListener('abort', () => resolve(proposal({ outcome: 'error' })))),
    );
    const run2 = store.getState().ask('q');
    await vi.advanceTimersByTimeAsync(120_000);
    await run2;
    expect(store.getState()).toMatchObject({ phase: 'error', error: ASK_FLOW.tooSlow });
  });
});

describe('useAsk: a folder whose permission lapsed (Nov 29)', () => {
  const HINT = 'Choose "Allow on every visit" so Sieve doesn\'t ask again.';

  /** A connected folder that Chrome would ask about; `request` is the person's answer to Chrome's prompt. */
  function lapsedFolder(request: () => Promise<string>) {
    const handle = { queryPermission: vi.fn(async () => 'prompt'), requestPermission: vi.fn(request) };
    const update = vi.fn(async () => 1);
    const row = { kind: 'folder', connected: true, paused: false, needsAuth: true, errorCode: 'permission-needed', folderName: 'Taxes', folderHandle: handle };
    folderDb = { ...fakeDb, sources: { get: async () => row, update } };
    return { handle, update };
  }

  it('asks inside the press, before the question, then answers; declined, it is never asked again on this page', async () => {
    const { handle, update } = lapsedFolder(async () => {
      calls.push('requestPermission');
      return 'denied';
    });
    prepareProposal.mockImplementationOnce(async (input: PrepareInput) => {
      calls.push('prepareProposal');
      return proposal({ requestId: input.requestId, requester: input.requester, maxStep: 'full', question: input.question });
    });
    const store = createAskStore('real');
    await store.getState().ask('What was my 2025 interest?');
    expect(calls).toEqual(['requestPermission', 'prepareProposal']);
    expect(store.getState().phase).toBe('ready');
    expect(update).toHaveBeenCalledWith('folder', { needsAuth: false, errorCode: 'permission-needed', error: undefined });
    await createAskStore('real').getState().ask('And 2024?');
    expect(handle.requestPermission).toHaveBeenCalledTimes(1);
    expect(prepareProposal).toHaveBeenCalledTimes(2);
  });

  it('still answers when the permission call throws', async () => {
    const { handle } = lapsedFolder(async () => {
      throw new DOMException('User activation is required to request permissions.', 'SecurityError');
    });
    const store = createAskStore('real');
    await store.getState().ask('What was my 2025 interest?');
    expect(handle.requestPermission).toHaveBeenCalledTimes(1);
    expect(prepareProposal).toHaveBeenCalledTimes(1);
    expect(store.getState().phase).toBe('ready');
    expect(store.getState().proposal?.outcome).toBe('ready');
  });

  it('still answers when the permission call hangs: the hint shows meanwhile, and the answer goes on after 10 seconds', async () => {
    const { FOLDER_ASK_WAIT_MS } = await import('@/sources/folder/connect');
    lapsedFolder(() => new Promise<string>(() => undefined));
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const store = createAskStore('real');
    const run = store.getState().ask('What was my 2025 interest?');
    await vi.advanceTimersByTimeAsync(0);
    expect(store.getState().phase).toBe('preparing');
    expect(store.getState().liveSteps).toEqual([expect.objectContaining({ id: 'folder', label: HINT, status: 'running' })]);
    expect(prepareProposal).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(FOLDER_ASK_WAIT_MS);
    await run;
    expect(prepareProposal).toHaveBeenCalledTimes(1);
    expect(store.getState().phase).toBe('ready');
    expect(store.getState().liveSteps.some((s) => s.id === 'folder')).toBe(false);
  });

  it('Stop while Chrome asks goes back at once', async () => {
    lapsedFolder(() => new Promise<string>(() => undefined));
    prepareProposal.mockImplementationOnce(async (i: PrepareInput) => {
      if (i.signal?.aborted) throw new DOMException('stopped', 'AbortError');
      return proposal();
    });
    const store = createAskStore('real');
    const run = store.getState().ask('What was my 2025 interest?');
    await vi.waitFor(() => expect(store.getState().liveSteps[0]?.id).toBe('folder'));
    store.getState().stop();
    await run;
    expect(store.getState().phase).toBe('idle');
  });

  it('the Playground never asks for a folder', async () => {
    const { handle } = lapsedFolder(async () => 'granted');
    await createAskStore('playground').getState().ask('q');
    expect(handle.queryPermission).not.toHaveBeenCalled();
    expect(handle.requestPermission).not.toHaveBeenCalled();
    expect(prepareProposal).toHaveBeenCalledTimes(1);
  });
});

const EXCERPT = proposal().options[1].text;

describe('useAsk: askGemini (the second answer, Nov 29)', () => {
  it('order: finalizeDecision, then saveReceipt (the question asked, chars include it), then the cloud answer', async () => {
    const store = createAskStore('real');
    await store.getState().ask('What did my landlord say about the deposit?');
    await store.getState().askGemini();
    expect(calls).toEqual(['finalizeDecision', 'saveReceipt', `answerFromText:What did my landlord say about the deposit?|${EXCERPT}`]);
    const [uid, saved] = saveReceipt.mock.calls[0];
    expect(uid).toBe('u1');
    // the question now goes to Gemini with the text, so the receipt names it and counts it
    expect(saved.question).toBe('What did my landlord say about the deposit?');
    const chars = EXCERPT.length + 'What did my landlord say about the deposit?'.length;
    expect(saved.chars).toBe(chars);
    expect(saved).toMatchObject({ step: 'excerpt', itemIds: ['gmail:m1'] });
    const s = store.getState();
    expect(s.phase).toBe('done');
    expect(s.cloud).toEqual({ answer: 'It arrived on March 3.', found: true, where: 'cloud', chars });
    expect(s.outcome).toMatchObject({ kind: 'shared', receiptId: 'rcpt1', step: 'excerpt', itemCount: 1, chars });
    expect(s.extraTrace.map((t) => t.kind)).toEqual(['approve', 'draft']);
    expect(s.extraTrace[0]).toMatchObject({ where: 'device', label: `You let Gemini read the lines with the answer and your question: ${chars} characters, nothing else.` });
    expect(s.allowedChars).toEqual([chars]);
    // after a cloud ask, the question bar answers with Gemini
    expect(s.answerWith).toBe('cloud');
  });

  it('offline: nothing is approved and nothing is written', async () => {
    const store = createAskStore('real');
    await store.getState().ask('q');
    useNetwork.setState({ online: false });
    await store.getState().askGemini();
    expect(store.getState().cloudError).toBe(CLOUD_ERRORS.offline);
    expect(finalizeDecision).not.toHaveBeenCalled();
    expect(saveReceipt).not.toHaveBeenCalled();
    expect(answerFromText).not.toHaveBeenCalled();
  });

  it('the text and the question over 8,000 characters together: nothing is approved or written', async () => {
    prepareProposal.mockImplementationOnce(async (input: PrepareInput) =>
      proposal({ requestId: input.requestId, requester: input.requester, question: input.question, options: proposal().options.map((o) => (o.step === 'excerpt' ? option('excerpt', 'x'.repeat(7990)) : o)) }),
    );
    const store = createAskStore('real');
    await store.getState().ask('a question that pushes it over');
    await store.getState().askGemini();
    expect(store.getState().cloudError).toBe(DECIDE_ERRORS.tooLong);
    expect(finalizeDecision).not.toHaveBeenCalled();
    expect(saveReceipt).not.toHaveBeenCalled();
  });

  it('maps every error code; a failed answer keeps the receipt and "Try again" writes no second one', async () => {
    expect(cloudErrorFor('quota')).toBe(CLOUD_ERRORS.quota);
    expect(cloudErrorFor('app-check')).toBe(CLOUD_ERRORS.appCheck);
    expect(cloudErrorFor('timeout')).toBe(CLOUD_ERRORS.timeout);
    expect(cloudErrorFor('too-long')).toBe(CLOUD_ERRORS.tooLong);
    expect(cloudErrorFor('bad-output')).toBe(CLOUD_ERRORS.badOutput);
    expect(cloudErrorFor('aborted')).toBeNull();
    expect(cloudErrorFor('unknown')).toBe(CLOUD_ERRORS.other);
    answerFromText.mockResolvedValueOnce({ ok: false, error: { code: 'quota', message: 'busy' }, trace: { kind: 'draft', label: 'x', where: 'cloud', ms: 1, at: T0 } } as never);
    const store = createAskStore('real');
    await store.getState().ask('q');
    await store.getState().askGemini();
    expect(store.getState()).toMatchObject({ phase: 'done', cloudError: CLOUD_ERRORS.quota, outcome: { kind: 'shared' }, cloud: undefined, answerWith: 'nano' });
    await store.getState().askGemini();
    expect(saveReceipt).toHaveBeenCalledTimes(1);
    expect(answerFromText).toHaveBeenCalledTimes(2);
    expect(store.getState().cloud?.answer).toBe('It arrived on March 3.');
  });

  it('retryCloud asks again with the same allowed text and question; it does nothing before a failed answer', async () => {
    const store = createAskStore('real');
    const before = Date.now();
    const asked = store.getState().ask('q');
    expect(store.getState().startedAt).toBeGreaterThanOrEqual(before);
    await asked;
    await store.getState().retryCloud();
    expect(answerFromText).not.toHaveBeenCalled();
    answerFromText.mockResolvedValueOnce({ ok: false, error: { code: 'timeout', message: 'slow' }, trace: { kind: 'draft', label: 'x', where: 'cloud', ms: 1, at: T0 } } as never);
    await store.getState().askGemini();
    expect(store.getState()).toMatchObject({ phase: 'done', cloudError: CLOUD_ERRORS.timeout });
    store.getState().setStep('full');
    calls.length = 0;
    await store.getState().retryCloud();
    expect(calls).toEqual([`answerFromText:q|${EXCERPT}`]);
    expect(finalizeDecision).toHaveBeenCalledTimes(1);
    expect(saveReceipt).toHaveBeenCalledTimes(1);
    expect(store.getState()).toMatchObject({ phase: 'done', cloudError: undefined, outcome: { kind: 'shared' } });
  });

  it('a payload that differs from the composed text stops with a toast', async () => {
    finalizeDecision.mockImplementationOnce(async (p: Proposal, d: Decision) => ({
      payload: { step: d.step!, text: 'something else', chars: 14, itemCount: 1 },
      receipt: { id: 'r', requestId: p.requestId, requester: p.requester, question: p.question, itemIds: d.itemIds, status: 'delivered', chars: 14, createdAt: 1 } as Receipt,
    }));
    const store = createAskStore('real');
    await store.getState().ask('q');
    await store.getState().askGemini();
    expect(saveReceipt).not.toHaveBeenCalled();
    expect(answerFromText).not.toHaveBeenCalled();
    expect(useToasts.getState().toasts.at(-1)?.title).toBe(ASK_FLOW.mismatch);
  });

  it('No thanks (keepLocal) writes no receipt', async () => {
    const store = createAskStore('real');
    await store.getState().ask('q');
    store.getState().keepLocal();
    expect(store.getState()).toMatchObject({ phase: 'done', outcome: { kind: 'kept-local' } });
    expect(saveReceipt).not.toHaveBeenCalled();
    expect(receiptsPut).not.toHaveBeenCalled();
  });

  it('Playground receipts go to db.receipts with the question, counted with the text', async () => {
    prepareProposal.mockImplementationOnce(async (input: PrepareInput) =>
      proposal({ requestId: input.requestId, requester: input.requester, question: input.question, item: { ...proposal().item!, recordId: 'playground:e1' } }),
    );
    const store = createAskStore('playground');
    await store.getState().ask('What did my landlord say?');
    expect(prepareProposal.mock.calls[0][0].dataClass).toBe('sample');
    await store.getState().askGemini();
    expect(saveReceipt).not.toHaveBeenCalled();
    const put = receiptsPut.mock.calls[0][0];
    expect(put.question).toBe('What did my landlord say?');
    expect(put.chars).toBe(EXCERPT.length + 'What did my landlord say?'.length);
    expect(calls.indexOf('db.receipts.put')).toBeLessThan(calls.findIndex((c) => c.startsWith('answerFromText')));
  });

  it('Ask Gemini again with more or less: the choice comes back and a new approval writes its own receipt', async () => {
    const store = createAskStore('real');
    await store.getState().ask('q');
    await store.getState().askGemini();
    store.getState().askGeminiAgain();
    expect(store.getState()).toMatchObject({ phase: 'ready', cloud: undefined, outcome: undefined });
    store.getState().setStep('answer');
    await store.getState().askGemini();
    expect(saveReceipt).toHaveBeenCalledTimes(2);
    expect(saveReceipt.mock.calls[1][1].step).toBe('answer');
    expect(store.getState().allowedChars).toHaveLength(2);
    // the replaced second answer leaves the conversation: a follow-up carries only the one shown now
    await store.getState().send('And then?');
    const context = answerThread.mock.calls[0][0] as { text?: string }[];
    expect(context.map((e) => e.text)).toEqual([proposal().options[0].text]);
  });

  it('ticking a related item that cannot be built unticks it and marks the row', async () => {
    buildRelatedOptions.mockRejectedValueOnce(new Error('x'));
    const store = createAskStore('real');
    await store.getState().ask('q');
    await store.getState().toggleRelated('gmail:m2');
    expect(store.getState()).toMatchObject({ relatedSelected: [], relatedFailed: ['gmail:m2'], relatedLoading: [] });
  });

  it('a related item without an answer step moves the step to the smallest available one', async () => {
    const store = createAskStore('real');
    await store.getState().ask('q');
    store.getState().setStep('answer');
    await store.getState().toggleRelated('gmail:m2');
    expect(store.getState().step).toBe('excerpt');
  });
});

describe('useAsk: an old approval never writes over a new question', () => {
  it('a new question while finalizeDecision runs: the old approval stops, nothing is saved or asked', async () => {
    const store = createAskStore('real');
    await store.getState().ask('first question');
    let release!: () => void;
    finalizeDecision.mockImplementationOnce(async (p: Proposal, d: Decision) => {
      await new Promise<void>((r) => {
        release = r;
      });
      const text = p.options[0].text;
      return {
        payload: { step: d.step!, text, chars: text.length, itemCount: 1 },
        receipt: { id: 'old', requestId: p.requestId, requester: p.requester, question: p.question, step: d.step, itemIds: d.itemIds, status: 'delivered', decidedBy: 'app', chars: text.length, createdAt: d.decidedAt } as Receipt,
      };
    });
    const approving = store.getState().askGemini();
    await vi.waitFor(() => expect(finalizeDecision).toHaveBeenCalled());
    expect(store.getState().approving).toBe(true);
    await store.getState().ask('second question');
    expect(store.getState()).toMatchObject({ asked: 'second question', phase: 'ready', approving: false });
    // the new question can be approved while the old approval is still waiting
    release();
    await approving;
    const s = store.getState();
    expect(s).toMatchObject({ asked: 'second question', phase: 'ready', cloud: undefined, outcome: undefined, cloudError: undefined });
    expect(s.extraTrace).toEqual([]);
    expect(saveReceipt).not.toHaveBeenCalled();
    expect(answerFromText).not.toHaveBeenCalled();
  });

  it('a new question while Gemini answers: the old answer does not land on it', async () => {
    const store = createAskStore('real');
    await store.getState().ask('first question');
    let release!: () => void;
    answerFromText.mockImplementationOnce(async (question: string, text: string) => {
      await new Promise<void>((r) => {
        release = r;
      });
      return { ok: true as const, value: { answer: 'Old answer.', found: true }, trace: { kind: 'draft' as const, label: 'Answered', where: 'cloud' as const, ms: 900, at: T0, charsSent: text.length + question.length } };
    });
    const approving = store.getState().askGemini();
    await vi.waitFor(() => expect(store.getState().phase).toBe('asking'));
    await store.getState().ask('second question');
    release();
    await approving;
    const s = store.getState();
    expect(s).toMatchObject({ asked: 'second question', phase: 'ready', cloud: undefined, outcome: undefined });
    expect(s.extraTrace).toEqual([]);
    // and the new question's own approval runs normally
    await store.getState().askGemini();
    expect(store.getState()).toMatchObject({ phase: 'done', cloud: { answer: 'It arrived on March 3.' } });
  });

  it('a step that is not available says so instead of doing nothing', async () => {
    const store = createAskStore('real');
    prepareProposal.mockImplementationOnce(async (input: PrepareInput) => {
      const p = proposal({ requestId: input.requestId, requester: input.requester, maxStep: 'full', question: input.question });
      return { ...p, options: p.options.map((o) => ({ ...o, available: false })) };
    });
    await store.getState().ask('q');
    await store.getState().askGemini();
    expect(store.getState().cloudError).toBe(DECIDE_ERRORS.invalidStep);
    expect(finalizeDecision).not.toHaveBeenCalled();
  });
});

describe('useAsk: follow-ups with Gemini (Nov 29)', () => {
  it('the bar asks Nano while "Answer with" is Nano', async () => {
    const store = createAskStore('real');
    await store.getState().ask('q');
    await store.getState().askGemini();
    store.getState().setAnswerWith('nano');
    await store.getState().send('another question');
    expect(prepareProposal).toHaveBeenCalledTimes(2);
    expect(answerThread).not.toHaveBeenCalled();
    // the first question and its second answer stay above, as an earlier turn of the chat
    expect(store.getState().turns).toEqual([
      expect.objectContaining({ kind: 'nano', question: 'q', answer: proposal().options[0].text, title: 'Re: Deposit for the apartment', cloud: expect.objectContaining({ answer: 'It arrived on March 3.' }) }),
    ]);
  });

  it('a follow-up goes to Gemini with only the conversation so far: no search, no new data, no new receipt, and never the planted secret', async () => {
    const store = createAskStore('real');
    await store.getState().ask('What did my landlord say about the deposit?');
    await store.getState().askGemini();
    calls.length = 0;
    await store.getState().send('When do I get it back?');
    await store.getState().send('And the amount again?');
    expect(calls).toEqual(['answerThread:When do I get it back?', 'answerThread:And the amount again?']);
    expect(prepareProposal).toHaveBeenCalledTimes(1);
    expect(finalizeDecision).toHaveBeenCalledTimes(1);
    expect(saveReceipt).toHaveBeenCalledTimes(1);
    expect(answerThread.mock.calls[0][0]).toEqual([{ question: 'What did my landlord say about the deposit?', text: EXCERPT, answer: 'It arrived on March 3.' }]);
    expect(answerThread.mock.calls[1][0]).toEqual([
      { question: 'What did my landlord say about the deposit?', text: EXCERPT, answer: 'It arrived on March 3.' },
      { question: 'When do I get it back?', answer: 'Follow-up: When do I get it back?' },
    ]);
    // The secret sits in the same email and in another one on this computer: none of it ever reaches a payload.
    const payloads = JSON.stringify([answerThread.mock.calls, answerFromText.mock.calls]);
    expect(payloads).not.toContain('alarm code');
    expect(payloads).not.toContain(SECRET);
    const s = store.getState();
    expect(s.followUps.map((f) => [f.question, f.status, f.answer])).toEqual([
      ['When do I get it back?', 'done', 'Follow-up: When do I get it back?'],
      ['And the amount again?', 'done', 'Follow-up: And the amount again?'],
    ]);
    expect(s.extraTrace.map((t) => t.kind)).toEqual(['approve', 'draft', 'draft', 'draft']);
  });

  it('"Answer with: Gemini" before Gemini has answered in this chat runs Nano first, its details opening at the cloud choice', async () => {
    const store = createAskStore('real');
    store.getState().setAnswerWith('cloud');
    await store.getState().send('q');
    expect(prepareProposal).toHaveBeenCalledTimes(1);
    expect(answerThread).not.toHaveBeenCalled();
    expect(store.getState()).toMatchObject({ phase: 'ready', cloudFirst: true });
  });

  it('"Look on this computer" runs the question through Nano and ends at the cloud choice; the thread stays above', async () => {
    answerThread.mockResolvedValueOnce({ ok: true, value: { answer: 'The text does not say.', found: false }, trace: { kind: 'draft', label: 'x', where: 'cloud', ms: 1, at: T0, charsSent: 10 } } as never);
    const store = createAskStore('real');
    await store.getState().ask('q');
    await store.getState().askGemini();
    await store.getState().send('Is there a pet fee?');
    expect(store.getState().followUps[0]).toMatchObject({ status: 'done', found: false });
    await store.getState().lookHere('Is there a pet fee?');
    const s = store.getState();
    expect(prepareProposal).toHaveBeenCalledTimes(2);
    expect(prepareProposal.mock.calls[1][0].question).toBe('Is there a pet fee?');
    expect(s).toMatchObject({ phase: 'ready', cloudFirst: true, asked: 'Is there a pet fee?', followUps: [], cloud: undefined });
    expect(s.turns.map((t) => [t.kind, t.question])).toEqual([['nano', 'q'], ['gemini', 'Is there a pet fee?']]);
    // anything new leaves only through the same approval: no receipt until Ask Gemini
    expect(saveReceipt).toHaveBeenCalledTimes(1);
  });

  it('a follow-up re-checks the rules: text from an item now never shared, or gone, is not sent again', async () => {
    const store = createAskStore('real');
    await store.getState().ask('q');
    await store.getState().askGemini();
    useSettings.setState({ settings: { ...useSettings.getState().settings, categoryRules: { ...DEFAULT_CATEGORY_RULES, Home: 'never' } } });
    await store.getState().send('When do I get it back?');
    expect(answerThread.mock.calls[0][0]).toEqual([]);
  });

  it('a follow-up offline asks nothing and says so', async () => {
    const store = createAskStore('real');
    await store.getState().ask('q');
    await store.getState().askGemini();
    useNetwork.setState({ online: false });
    await store.getState().send('When?');
    expect(answerThread).not.toHaveBeenCalled();
    expect(store.getState().followUps[0]).toMatchObject({ status: 'error', error: CLOUD_ERRORS.offline });
  });

  it('a new chat forgets the conversation: the next Gemini question starts on this computer again', async () => {
    const store = createAskStore('real');
    await store.getState().ask('q');
    await store.getState().askGemini();
    store.getState().reset();
    expect(store.getState()).toMatchObject({ answerWith: 'nano', turns: [], followUps: [], chatId: undefined });
    store.getState().setAnswerWith('cloud');
    await store.getState().send('When?');
    expect(answerThread).not.toHaveBeenCalled();
    expect(prepareProposal).toHaveBeenCalledTimes(2);
  });
});

describe('startingStep', () => {
  it('uses the default, else the highest below, else the lowest above', () => {
    const opts = (a: boolean, e: boolean, f: boolean) => [option('answer', 'a', { available: a }), option('excerpt', 'e', { available: e }), option('full', 'f', { available: f })];
    expect(startingStep(opts(true, true, true), 'excerpt')).toBe('excerpt');
    expect(startingStep(opts(true, false, true), 'excerpt')).toBe('answer');
    expect(startingStep(opts(false, false, true), 'excerpt')).toBe('full');
  });
});
