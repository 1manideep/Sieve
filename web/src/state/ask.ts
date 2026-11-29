// useAsk (40 sections 9.6 and 12): the in-app golden path. One factory, two instances (real data and the Playground).
// The pipeline, the index, the AI layer and the receipts service load with dynamic imports, so none of them is in the
// /welcome bundle (this module is reachable from useSession).
// Nov 29, 2026: a chat. After Nano answers, the person may ask Gemini in the cloud for a second answer from text they
// allow (the same approval and receipt as before; the draft is gone), then go on with Gemini: a follow-up sends only
// the conversation so far, never anything new from their data. Past chats are kept on this computer (./chats).
import { create } from 'zustand';
import {
  KIND_NOUNS,
  LADDER_STEPS,
  MAX_PAYLOAD_CHARS,
  type Decision,
  type ItemKind,
  type LadderStep,
  type Proposal,
  type RequesterRef,
  type StepOption,
  type TraceStep,
  type Where,
} from '@sieve/shared';
import type { PipelineProgress } from '@/pipeline';
import type { ModelErrorCode, ThreadExchange } from '@/ai';
import { formatCount } from '@/copy/format';
import { ASK_FLOW, CLOUD_ERRORS, CLOUD_SCOPES, DECIDE_ERRORS, SEND_CHECK } from '@/copy/strings';
import { ASK_TIMEOUT_MS } from '@/relay/constants';
import { normalizeQuestion } from '@/robust/question';
import { announce } from './announcer';
import { loadAi } from './availability';
import { useIndexing } from './indexing';
import { tables } from './localDb';
import { useNetwork } from './network';
import { PLAYGROUND_SETTINGS, useSettings } from './settings';
import { useToasts } from './toasts';
import type { ChatTurn, DbKind, LiveStep, StoredChat } from './types';

export type AskPhase = 'idle' | 'preparing' | 'ready' | 'asking' | 'done' | 'error';
/** "Answer with" in the question bar: Gemini Nano on this computer, or Gemini in the cloud (which asks first). */
export type AnswerWith = 'nano' | 'cloud';

/** The second answer, from Gemini in the cloud: where it ran (as the SDK reported) and the characters allowed for it. */
export interface CloudReply {
  answer: string;
  found: boolean;
  where: Where;
  chars: number;
}

/** A follow-up Gemini answers from the conversation so far. */
export interface FollowUpTurn {
  id: string;
  question: string;
  status: 'asking' | 'done' | 'error';
  answer?: string;
  found?: boolean;
  where?: Where;
  error?: string;
}

export interface AskState {
  /** The text in the question box. */
  question: string;
  /** The question as it was asked: the bubble, Try again and Allow the cloud read this, not the box. */
  asked: string;
  phase: AskPhase;
  requestId?: string;
  /** Epoch ms when the current question started (the PreparingCard's slow line counts from here). */
  startedAt?: number;
  liveSteps: LiveStep[];
  answerPreview: string;                           // streamed on-device answer (local only)
  proposal?: Proposal;
  /** What Gemini in the cloud may read for the second answer (the ladder step). */
  step: LadderStep;
  relatedSelected: string[];
  relatedOptions: Record<string, StepOption[]>;
  relatedLoading: string[];
  /** Related items whose options could not be built; the row shows "Couldn't prepare this item." (40 section 12.3). */
  relatedFailed: string[];
  extraTrace: TraceStep[];                         // approvals, the cloud answer and follow-ups, after the proposal
  /** The characters of each approval, in order: the "You allowed" steps of the trace. */
  allowedChars: number[];
  cloud?: CloudReply;
  outcome?: { kind: 'kept-local' } | { kind: 'shared'; receiptId: string; chars: number; step: LadderStep; itemCount: number };
  cloudError?: string;
  error?: string;
  /** Ask Gemini (or Try again) is running: the follow-up question waits until it ends. */
  approving: boolean;
  /** The chat: its id once a question was asked, its earlier turns, and the follow-ups after this question. */
  chatId?: string;
  chatStartedAt?: number;
  turns: ChatTurn[];
  followUps: FollowUpTurn[];
  answerWith: AnswerWith;
  /** This question came from "Answer with: Gemini" or "Look on this computer": its details open at the cloud choice. */
  cloudFirst: boolean;
  /** A saved chat, open read only. */
  opened?: StoredChat;
  setQuestion(q: string): void;
  ask(q?: string, opts?: { cloudFirst?: boolean }): Promise<void>;   // aborts a run in progress first
  /** The question bar: Gemini for a follow-up when "Answer with" says so and Gemini has answered in this chat; else ask. */
  send(q?: string): Promise<void>;
  /** "Look on this computer": the question through Nano, ending at the cloud choice. */
  lookHere(q: string): Promise<void>;
  stop(): void;
  setStep(step: LadderStep): void;
  setAnswerWith(w: AnswerWith): void;
  toggleRelated(recordId: string): Promise<void>;
  keepLocal(): void;
  /** Approves the chosen step and asks Gemini. After a failed answer it does what retryCloud does (no second receipt). */
  askGemini(): Promise<void>;
  /** "Try again" on a failed cloud answer: the same allowed text and question, with no second receipt. */
  retryCloud(): Promise<void>;
  /** "Ask Gemini again with more or less": the scope choice comes back (before any follow-up only). */
  askGeminiAgain(): void;
  allowCloudFor(recordId: string): Promise<void>;
  /** Clears the chat without saving it (sign-out, Reset, Delete). */
  reset(): void;
  /** "New chat": saves this chat to the history first, then starts over. */
  newChat(): Promise<void>;
  /** Opens a saved chat read only (this one is saved first). */
  openChat(id: string): Promise<void>;
  closeChat(): void;
  /** A saved chat was deleted (or all of them, without an id): if it is this one, it is cleared so nothing saves it again. */
  forget(id?: string): void;
}

export const IN_APP_REQUESTER: RequesterRef = { kind: 'in-app', aiName: 'Gemini (in Sieve)' };

type AskData = Omit<AskState,
  'setQuestion' | 'ask' | 'send' | 'lookHere' | 'stop' | 'setStep' | 'setAnswerWith' | 'toggleRelated' | 'keepLocal' | 'askGemini'
  | 'retryCloud' | 'askGeminiAgain' | 'allowCloudFor' | 'reset' | 'newChat' | 'openChat' | 'closeChat' | 'forget'>;

const initial = (): AskData => ({
  question: '',
  asked: '',
  phase: 'idle',
  requestId: undefined,
  startedAt: undefined,
  liveSteps: [],
  answerPreview: '',
  proposal: undefined,
  step: 'excerpt',
  relatedSelected: [],
  relatedOptions: {},
  relatedLoading: [],
  relatedFailed: [],
  extraTrace: [],
  allowedChars: [],
  cloud: undefined,
  outcome: undefined,
  cloudError: undefined,
  error: undefined,
  approving: false,
  chatId: undefined,
  chatStartedAt: undefined,
  turns: [],
  followUps: [],
  answerWith: 'nano',
  cloudFirst: false,
  opened: undefined,
});

const stepIndex = (s: LadderStep) => LADDER_STEPS.indexOf(s);

/** 40 section 12.2: the default step if available; else the highest available below it; else the lowest above it. */
export function startingStep(options: StepOption[], defaultStep: LadderStep): LadderStep {
  const at = (s: LadderStep) => options[stepIndex(s)]?.available === true;
  if (at(defaultStep)) return defaultStep;
  for (let i = stepIndex(defaultStep) - 1; i >= 0; i -= 1) if (at(LADDER_STEPS[i])) return LADDER_STEPS[i];
  for (let i = stepIndex(defaultStep) + 1; i < LADDER_STEPS.length; i += 1) if (at(LADDER_STEPS[i])) return LADDER_STEPS[i];
  return defaultStep;
}

/**
 * Where the cloud choice starts (Nov 29): the lines with the answer, as the design asks, or the whole item when the
 * person set "Full item" as their default step. Nothing leaves until they press Ask Gemini.
 */
export function cloudScopeStart(defaultStep: LadderStep): LadderStep {
  return defaultStep === 'full' ? 'full' : 'excerpt';
}

/** "only Nano's answer", "the lines with the answer", "the whole email, details hidden". */
export function scopeName(step: LadderStep, kind?: ItemKind): string {
  return CLOUD_SCOPES[step].replace('{noun}', kind ? KIND_NOUNS[kind] : 'item');
}

/** 40 section 12.3 error table, for the cloud answer and its follow-ups. Null for 'aborted' (silent). */
export function cloudErrorFor(code: ModelErrorCode): string | null {
  switch (code) {
    case 'quota': return CLOUD_ERRORS.quota;
    case 'app-check': return CLOUD_ERRORS.appCheck;
    case 'timeout': return CLOUD_ERRORS.timeout;
    case 'too-long': return CLOUD_ERRORS.tooLong;
    case 'bad-output': return CLOUD_ERRORS.badOutput;
    case 'aborted': return null;
    default: return CLOUD_ERRORS.other;
  }
}

function outcomeAnnouncement(p: Proposal): { text: string; politeness: 'polite' | 'assertive' } {
  switch (p.outcome) {
    case 'ready': return { text: ASK_FLOW.foundMatch, politeness: 'polite' };
    case 'blocked-never': return { text: ASK_FLOW.neverShared(p.item?.category ?? 'This category'), politeness: 'polite' };
    case 'no-match': return { text: ASK_FLOW.noMatch, politeness: 'polite' };
    case 'unsupported': return { text: ASK_FLOW.unsupported, politeness: 'polite' };
    case 'needs-cloud-consent': return { text: ASK_FLOW.needsConsent, politeness: 'polite' };
    case 'model-unavailable': return { text: ASK_FLOW.modelUnavailable, politeness: 'polite' };
    default: return { text: ASK_FLOW.somethingWrong, politeness: 'assertive' };
  }
}

/** The answer the chat shows for a ready proposal: Nano's answer, else the first step that has text. */
export function nanoAnswer(p: Proposal): string | undefined {
  const option = p.options.find((o) => o.step === 'answer' && o.available && o.text.trim()) ?? p.options.find((o) => o.available && o.text.trim());
  return option?.text;
}

function online(): boolean {
  return useNetwork.getState().online && (typeof navigator === 'undefined' || navigator.onLine !== false);
}

const frame = (fn: () => void) => (typeof requestAnimationFrame === 'function' ? requestAnimationFrame(() => fn()) : setTimeout(fn, 16));

/** An exchange with Gemini kept for follow-ups, with the items its text came from (re-checked before each follow-up). */
type Exchange = ThreadExchange & { itemIds: string[] };

export function createAskStore(kind: DbKind) {
  let ctl: AbortController | null = null;
  let runId = 0;
  /** What the last approval allowed, for Try again after a failed cloud answer. */
  let lastAllowed: { text: string; question: string; itemIds: string[] } | null = null;
  let frameText: string | null = null;
  let frameScheduled = false;
  let pipelineModule: typeof import('@/pipeline') | undefined;
  let approvingRun: number | null = null;   // the run whose Ask Gemini (or Try again) is in progress
  /** The conversation with Gemini in this chat: only what already went to the cloud. Never saved. */
  let exchanges: Exchange[] = [];
  /** The last exchange is this question's second answer (Ask Gemini again replaces it). */
  let liveExchange = false;
  /** Bumped by reset: a save queued before it never lands after it (Reset wipes the database right after). */
  let generation = 0;
  let saving: Promise<void> = Promise.resolve();

  const loadPipeline = async () => (pipelineModule ??= await import('@/pipeline'));
  const settingsNow = () => (kind === 'real' ? useSettings.getState().settings : PLAYGROUND_SETTINGS);
  const dataClass = kind === 'real' ? ('own' as const) : ('sample' as const);
  const openDb = async () => (await import('@/index')).openDb(kind);

  return create<AskState>()((set, get) => {
    /**
     * Nov 29, 2026: a connected folder whose permission lapsed is asked for in this press, once a page, while the
     * preparing line says how not to be asked again (sources/folder/connect.ts). Stop, an error or the wait goes on.
     */
    async function askFolder(mine: number, signal: AbortSignal): Promise<void> {
      try {
        const index = await import('@/index');
        const hint = (label: string) => mine === runId && set({ liveSteps: [{ id: 'folder', kind: 'retrieve', label, where: 'device', status: 'running', startedAt: Date.now() }] });
        await Promise.race([index.askFolderOnce(index.openDb(kind), hint), new Promise((resolve) => signal.addEventListener('abort', resolve))]);
      } catch {
        // the answer never waits on the folder
      }
      if (mine === runId) set((s) => ({ liveSteps: s.liveSteps.filter((x) => x.id !== 'folder') }));
    }

    function onProgress(mine: number, e: PipelineProgress): void {
      if (mine !== runId) return;
      if (e.type === 'step-start') {
        const step: LiveStep = { id: e.id, kind: e.kind, label: e.label, where: e.where, status: 'running', startedAt: Date.now() };
        set((s) => ({ liveSteps: [...s.liveSteps.filter((x) => x.id !== e.id), step] }));
      } else if (e.type === 'step-end') {
        set((s) => ({
          liveSteps: s.liveSteps.some((x) => x.id === e.id)
            ? s.liveSteps.map((x) => (x.id === e.id ? { ...x, status: 'done' as const, label: e.step.label, where: e.step.where, step: e.step } : x))
            : [...s.liveSteps, { id: e.id, kind: e.step.kind, label: e.step.label, where: e.step.where, status: 'done' as const, startedAt: e.step.at, step: e.step }],
        }));
      } else {
        // One store update per animation frame (40 section 17.3).
        frameText = e.text;
        if (!frameScheduled) {
          frameScheduled = true;
          frame(() => {
            frameScheduled = false;
            if (mine === runId && get().phase === 'preparing' && frameText !== null) set({ answerPreview: frameText });
          });
        }
      }
    }

    /** The main option plus the ticked related options at `step`, or null when any part is missing. */
    function parts(s: AskState, step: LadderStep): StepOption[] | null {
      const main = s.proposal?.options[stepIndex(step)];
      if (!main) return null;
      const related = s.relatedSelected.map((id) => s.relatedOptions[id]?.[stepIndex(step)]);
      if (related.some((o) => o === undefined)) return null;
      return [main, ...(related as StepOption[])];
    }

    function composedAvailable(s: AskState, step: LadderStep): boolean {
      const p = parts(s, step);
      if (!p || !p.every((o) => o.available)) return false;
      if (!pipelineModule) return p.length === 1;
      return pipelineModule.composeOutgoingText(p).length <= MAX_PAYLOAD_CHARS;
    }

    /**
     * When the current step is no longer available for the composed set, drop to the highest available step below it.
     * When none is below (a related item has no answer step), take the smallest step above: the preview shows it
     * before anything can be approved, and nothing is raised further than needed.
     */
    function adjustStep(): void {
      const s = get();
      if (composedAvailable(s, s.step)) return;
      for (let i = stepIndex(s.step) - 1; i >= 0; i -= 1) {
        if (composedAvailable(s, LADDER_STEPS[i])) {
          set({ step: LADDER_STEPS[i] });
          return;
        }
      }
      for (let i = stepIndex(s.step) + 1; i < LADDER_STEPS.length; i += 1) {
        if (composedAvailable(s, LADDER_STEPS[i])) {
          set({ step: LADDER_STEPS[i] });
          return;
        }
      }
    }

    // ------------------------------------------------------------------------------------------- the chat history

    /** This question, its second answer and its answered follow-ups, as the history keeps them. */
    function liveTurns(s: AskState): ChatTurn[] {
      const out: ChatTurn[] = [];
      const p = s.proposal;
      if (s.asked && (s.phase === 'error' || (p && (s.phase === 'ready' || s.phase === 'asking' || s.phase === 'done')))) {
        const ready = p?.outcome === 'ready' && p.item !== undefined;
        const select = p?.trace.find((t) => t.kind === 'select');
        const answer = s.phase === 'error' || !p ? (s.error ?? ASK_FLOW.somethingWrong) : ready ? (nanoAnswer(p) ?? ASK_FLOW.foundMatch) : outcomeAnnouncement(p).text;
        out.push({
          kind: 'nano',
          question: p?.question ?? s.asked,
          answer,
          ...(ready ? { title: p.item?.title, where: select?.where, sample: dataClass === 'sample' && !p.item?.recordId.startsWith('upload:') } : {}),
          ...(s.cloud ? { cloud: { ...s.cloud } } : {}),
        });
      }
      for (const f of s.followUps) {
        if (f.status === 'done') out.push({ kind: 'gemini', question: f.question, answer: f.answer ?? '', found: f.found, where: f.where });
      }
      return out;
    }

    function snapshot(s: AskState): StoredChat | null {
      if (!s.chatId || s.opened) return null;
      const turns = [...s.turns, ...liveTurns(s)];
      if (turns.length === 0) return null;
      return {
        id: s.chatId,
        title: turns[0].question,
        createdAt: s.chatStartedAt ?? Date.now(),
        updatedAt: Date.now(),
        gemini: turns.some((t) => t.kind === 'gemini' || t.cloud !== undefined),
        turns,
      };
    }

    /** Saves this chat on this computer, after the saves before it. Never throws; a failed save is logged only. */
    function persist(): Promise<void> {
      const chat = snapshot(get());
      if (!chat) return saving;
      const gen = generation;
      saving = saving
        .then(async () => {
          if (gen !== generation) return;
          if (kind === 'real') {
            // The real index's chats are its owner's: nothing is written for anyone else, or while the owner check waits.
            const { useSession } = await import('./session');
            const session = useSession.getState();
            if (session.kind !== 'google' || session.ownerConflict) return;
          }
          const [{ saveChat }] = await Promise.all([import('./chats'), import('@/index')]);
          if (gen !== generation) return;
          await saveChat(kind, chat);
        })
        .catch((error: unknown) => console.error('chat not saved', (error as { name?: string } | null)?.name ?? ''));
      return saving;
    }

    // ------------------------------------------------------------------------------------------- Gemini in the cloud

    /** `mine`: the run this answer belongs to. A new question or a reset in the meantime drops its result. */
    async function runCloud(mine: number, allowed: { text: string; question: string; itemIds: string[] }, shared: NonNullable<AskState['outcome']>): Promise<void> {
      if (mine !== runId) return;
      set({ phase: 'asking', cloudError: undefined });
      const end = useIndexing.getState().beginForeground();
      let reply: CloudReply | undefined;
      let cloudError: string | undefined;
      try {
        const ai = await loadAi();
        const result = await ai.answerFromText(allowed.question, allowed.text);
        if (mine !== runId) return;
        set((s) => ({ extraTrace: [...s.extraTrace, result.trace] }));   // success or not: the trace stays truthful
        if (result.ok) {
          reply = { answer: result.value.answer, found: result.value.found, where: result.trace.where, chars: shared.kind === 'shared' ? shared.chars : 0 };
        } else {
          cloudError = cloudErrorFor(result.error.code) ?? undefined;
        }
      } catch {
        cloudError = CLOUD_ERRORS.other;
      } finally {
        end();
      }
      if (mine !== runId) return;
      if (reply) {
        exchanges.push({ question: allowed.question, text: allowed.text, answer: reply.answer, itemIds: allowed.itemIds });
        liveExchange = true;
        // After a cloud ask, the next question goes to Gemini (the person can switch back).
        set({ phase: 'done', outcome: shared, cloud: reply, cloudError: undefined, answerWith: 'cloud' });
        announce(ASK_FLOW.cloudReady);
      } else {
        set({ phase: 'done', outcome: shared, cloudError });
      }
      void persist();
    }

    /** True after an approval whose receipt was written and whose cloud answer then failed. */
    function cloudFailed(s: AskState): boolean {
      return s.phase === 'done' && s.outcome?.kind === 'shared' && !!s.cloudError && lastAllowed !== null;
    }

    /** "Try again" after a failed cloud answer: the same allowed text and question, no second receipt. */
    async function retry(): Promise<void> {
      const s = get();
      const again = lastAllowed;
      if (!cloudFailed(s) || !again || s.outcome?.kind !== 'shared') return;
      if (!online()) {
        set({ cloudError: CLOUD_ERRORS.offline });
        return;
      }
      await runCloud(runId, again, s.outcome);
    }

    async function approve(): Promise<void> {
      const s = get();
      if (cloudFailed(s)) {
        await retry();
        return;
      }
      // Every await below may outlive this question (a new question, a new chat): nothing is written for an old run.
      const mine = runId;
      const stale = () => mine !== runId;
      const proposal = s.proposal;
      if (!proposal || s.phase !== 'ready' || !proposal.item) return;
      if (!online()) {
        set({ cloudError: CLOUD_ERRORS.offline });
        return;
      }
      const step = s.step;
      const p = parts(s, step);
      if (!p || !p.every((o) => o.available)) {
        set({ cloudError: DECIDE_ERRORS.invalidStep });
        return;
      }
      const [pipeline, index] = await Promise.all([loadPipeline(), import('@/index')]);
      if (stale()) return;
      const composed = pipeline.composeOutgoingText(p);
      if (composed.length === 0) {
        set({ cloudError: SEND_CHECK.empty });
        return;
      }
      // The question goes with the text, so both count (a receipt holds at most 8,000 characters).
      const question = proposal.question;
      if (composed.length > MAX_PAYLOAD_CHARS || composed.length + question.length > MAX_PAYLOAD_CHARS) {
        set({ cloudError: DECIDE_ERRORS.tooLong });
        return;
      }
      const itemIds = [proposal.item.recordId, ...s.relatedSelected];
      const decision: Decision = {
        requestId: s.requestId ?? proposal.requestId,
        approved: true,
        step,
        itemIds,
        decidedBy: 'app',
        decidedAt: Date.now(),
      };
      const relatedOptions: Record<string, StepOption[]> = {};
      for (const id of s.relatedSelected) {
        const o = s.relatedOptions[id];
        if (o) relatedOptions[id] = o;
      }
      const db = index.openDb(kind);
      let result: Awaited<ReturnType<typeof pipeline.finalizeDecision>>;
      try {
        result = await pipeline.finalizeDecision(proposal, decision, { relatedOptions, db });
      } catch (error) {
        if (stale()) return;
        const message = (error as { message?: unknown } | null)?.message;
        set({ cloudError: typeof message === 'string' && message ? message : ASK_FLOW.somethingWrong });
        return;
      }
      if (stale() || get().proposal !== proposal) return;
      const payload = result.payload;
      if (!payload || payload.text !== composed) {
        console.error('payload mismatch', decision.requestId);
        useToasts.getState().push({ tone: 'error', title: ASK_FLOW.mismatch });
        return;
      }
      // 70 section 3.3: rules read fresh, items still here, the text unchanged.
      const { checkBeforeSend } = await import('@/relay/sendCheck');
      if (stale()) return;
      const guard = await checkBeforeSend({
        step,
        approvedText: composed,
        payloadText: payload.text,
        itemIds,
        requester: IN_APP_REQUESTER,
        settings: settingsNow(),
        blockedRecordIds: [],
        now: Date.now(),
        getRecord: (id) => index.getRecord(db, id),
      });
      if (stale()) return;
      if (!guard.ok) {
        set({ cloudError: guard.message });
        return;
      }
      const chars = payload.chars + question.length;
      const approveStep: TraceStep = {
        kind: 'approve',
        label: ASK_FLOW.approveTrace(scopeName(step, proposal.item.kind), formatCount(chars)),
        where: 'device',
        ms: 0,
        at: Date.now(),
      };
      set((x) => ({ extraTrace: [...x.extraTrace, approveStep], allowedChars: [...x.allowedChars, chars] }));
      // The receipt is saved before the cloud call: the text may leave even if the call then fails. It records the
      // question (which now goes to Gemini with the text) and every character that leaves.
      try {
        if (kind === 'real') {
          const { useSession } = await import('./session');
          const uid = useSession.getState().user?.uid;
          if (!uid) throw new Error('no user');
          const { saveReceipt } = await import('@/app/services/receipts');
          if (stale()) return;
          await saveReceipt(uid, { ...result.receipt, chars });
        } else {
          await tables(db).receipts.put({ ...result.receipt, chars });
        }
      } catch (error) {
        console.error('receipt not saved', (error as { code?: string }).code ?? '');
        if (!stale()) set({ cloudError: ASK_FLOW.receiptFailed });
        return;
      }
      // The receipt is kept even when the question changed meanwhile: it records what was approved.
      if (stale()) return;
      const shared = { kind: 'shared' as const, receiptId: result.receipt.id, chars, step, itemCount: itemIds.length };
      lastAllowed = { text: payload.text, question, itemIds };
      await runCloud(mine, lastAllowed, shared);
    }

    async function guarded(run: () => Promise<void>): Promise<void> {
      const mine = runId;
      if (approvingRun === mine) return;
      approvingRun = mine;
      set({ approving: true });
      try {
        await run();
      } finally {
        if (approvingRun === mine) {
          approvingRun = null;
          set({ approving: false });
        }
      }
    }

    /**
     * The conversation a follow-up may resend: every exchange up to the first whose items are gone or now never
     * shared. That one and every later one (their answers may carry its facts) are left out.
     */
    async function usableExchanges(): Promise<ThreadExchange[]> {
      const index = await import('@/index');
      const db = index.openDb(kind);
      const rules = settingsNow().categoryRules;
      const out: ThreadExchange[] = [];
      for (const e of exchanges) {
        let ok = true;
        for (const id of e.itemIds) {
          const rec = await index.getRecord(db, id).catch(() => undefined);
          if (!rec || rules[rec.category] === 'never') {
            ok = false;
            break;
          }
        }
        if (!ok) break;
        out.push(e.text !== undefined ? { question: e.question, text: e.text, answer: e.answer } : { question: e.question, answer: e.answer });
      }
      return out;
    }

    /** A follow-up to Gemini: only the conversation so far and the new question. Nothing is searched or read. */
    async function followUp(raw: string): Promise<void> {
      const check = normalizeQuestion(raw);
      if (check.error === 'empty') return;
      const question = check.text;
      const mine = runId;
      const id = crypto.randomUUID();
      const update = (patch: Partial<FollowUpTurn>) => set((s) => ({ followUps: s.followUps.map((f) => (f.id === id ? { ...f, ...patch } : f)) }));
      if (!online()) {
        set((s) => ({ followUps: [...s.followUps, { id, question, status: 'error', error: CLOUD_ERRORS.offline }] }));
        return;
      }
      set((s) => ({ followUps: [...s.followUps, { id, question, status: 'asking' }] }));
      const end = useIndexing.getState().beginForeground();
      try {
        const context = await usableExchanges();
        if (mine !== runId) return;
        const ai = await loadAi();
        const result = await ai.answerThread(context, question);
        if (mine !== runId) return;
        set((s) => ({ extraTrace: [...s.extraTrace, result.trace] }));
        if (result.ok) {
          update({ status: 'done', answer: result.value.answer, found: result.value.found, where: result.trace.where });
          exchanges.push({ question, answer: result.value.answer, itemIds: [] });
          announce(ASK_FLOW.cloudReady);
        } else {
          update({ status: 'error', error: cloudErrorFor(result.error.code) ?? CLOUD_ERRORS.other });
        }
      } catch {
        if (mine === runId) update({ status: 'error', error: CLOUD_ERRORS.other });
      } finally {
        end();
      }
      if (mine === runId) void persist();
    }

    return {
      ...initial(),

      setQuestion: (q) => set({ question: q }),

      async ask(q, opts) {
        // 70 section 3.1: one cleaning step for every question (invisible, direction and tag characters, pasted HTML).
        // QuestionInput's maxLength and paste note (R-IN-02) keep typed questions within the limit.
        const check = normalizeQuestion(q ?? get().question);
        if (check.error === 'empty') {
          set({ error: ASK_FLOW.emptyQuestion });
          return;
        }
        const question = check.text;
        ctl?.abort('superseded');
        const mine = ++runId;
        const c = new AbortController();
        ctl = c;
        frameText = null;
        const requestId = crypto.randomUUID();
        // The chat goes on: this question and its follow-ups join the earlier turns. Asking the same question again
        // (Try again, Allow the cloud, Ask again on this device) replaces it instead, with its second answer.
        const prev = get();
        const again = !prev.opened && prev.followUps.length === 0 && (prev.proposal?.question ?? prev.asked) === question;
        if (again && liveExchange) exchanges.pop();
        liveExchange = false;
        lastAllowed = null;
        const fresh = prev.opened !== undefined || !prev.chatId;
        if (prev.opened) exchanges = [];
        // The box is left as the screen has it (the Ask page empties it once a question is sent).
        set({
          ...initial(),
          question: prev.question,
          asked: question,
          requestId,
          startedAt: Date.now(),
          phase: 'preparing',
          chatId: fresh ? crypto.randomUUID() : prev.chatId,
          chatStartedAt: fresh ? Date.now() : prev.chatStartedAt,
          turns: fresh ? [] : again ? prev.turns : [...prev.turns, ...liveTurns(prev)],
          answerWith: prev.answerWith,
          cloudFirst: opts?.cloudFirst === true,
        });
        const settings = settingsNow();
        const end = useIndexing.getState().beginForeground();
        const timer = setTimeout(() => c.abort('timeout'), ASK_TIMEOUT_MS);
        let proposal: Proposal | undefined;
        let thrown = false;
        try {
          if (kind === 'real') await askFolder(mine, c.signal);
          const [pipeline, db] = await Promise.all([loadPipeline(), openDb()]);
          if (mine !== runId) return;
          proposal = await pipeline.prepareProposal({
            db,
            requestId,
            question,
            requester: IN_APP_REQUESTER,
            requestedStep: settings.defaultStep,
            maxStep: 'full',
            settings,
            dataClass,
            signal: c.signal,
            onProgress: (e) => onProgress(mine, e),
          });
        } catch {
          thrown = true;
        } finally {
          end();
          clearTimeout(timer);
        }
        if (mine !== runId) return;   // superseded, or reset
        ctl = null;
        const reason = c.signal.aborted ? (c.signal.reason as string) : undefined;
        if (reason === 'stopped') {
          set({ phase: 'idle', answerPreview: '', liveSteps: [] });
          announce(ASK_FLOW.stopped);
          return;
        }
        if (reason === 'timeout' || thrown || !proposal) {
          const error = reason === 'timeout' ? ASK_FLOW.tooSlow : ASK_FLOW.somethingWrong;
          set({ phase: 'error', error, answerPreview: '' });
          announce(error, 'assertive');
          void persist();
          return;
        }
        set({ phase: 'ready', proposal, step: startingStep(proposal.options, cloudScopeStart(settings.defaultStep)), answerPreview: '' });
        const a = outcomeAnnouncement(proposal);
        announce(a.text, a.politeness);
        void persist();
      },

      async send(q) {
        const s = get();
        if (s.answerWith === 'cloud' && exchanges.length > 0 && !s.opened && s.phase !== 'preparing') {
          await followUp(q ?? s.question);
          return;
        }
        await get().ask(q, { cloudFirst: s.answerWith === 'cloud' });
      },

      lookHere: (q) => get().ask(q, { cloudFirst: true }),

      stop() {
        ctl?.abort('stopped');
      },

      setStep: (step) => set({ step }),

      setAnswerWith: (w) => set({ answerWith: w }),

      async toggleRelated(recordId) {
        const s = get();
        const proposal = s.proposal;
        if (!proposal || s.phase !== 'ready') return;
        if (s.relatedSelected.includes(recordId)) {
          set({ relatedSelected: s.relatedSelected.filter((x) => x !== recordId) });
          return;
        }
        set({
          relatedSelected: [...s.relatedSelected, recordId],
          relatedFailed: s.relatedFailed.filter((x) => x !== recordId),
        });
        if (!s.relatedOptions[recordId]) {
          set((x) => ({ relatedLoading: [...x.relatedLoading, recordId] }));
          try {
            const [pipeline, db] = await Promise.all([loadPipeline(), openDb()]);
            const options = await pipeline.buildRelatedOptions({ db, proposal, recordId, dataClass });
            if (get().proposal !== proposal) return;
            set((x) => ({ relatedOptions: { ...x.relatedOptions, [recordId]: options } }));
          } catch {
            if (get().proposal !== proposal) return;
            set((x) => ({
              relatedSelected: x.relatedSelected.filter((id) => id !== recordId),
              relatedFailed: [...x.relatedFailed, recordId],
            }));
          } finally {
            set((x) => ({ relatedLoading: x.relatedLoading.filter((id) => id !== recordId) }));
          }
        }
        adjustStep();
      },

      keepLocal() {
        if (get().phase !== 'ready') return;
        set({ outcome: { kind: 'kept-local' }, phase: 'done' });
        announce(ASK_FLOW.keptLocal);
        void persist();
      },

      // A double click must not write two receipts or ask twice. The guard is per question: an approval still
      // finishing for an old question does not hold up the new one.
      askGemini: () => guarded(approve),
      retryCloud: () => guarded(retry),

      askGeminiAgain() {
        const s = get();
        if (s.phase !== 'done' || s.outcome?.kind !== 'shared' || s.followUps.length > 0 || s.approving) return;
        // The second answer leaves the screen and the conversation; its receipt stays.
        if (liveExchange) exchanges.pop();
        liveExchange = false;
        lastAllowed = null;
        set({ phase: 'ready', cloud: undefined, cloudError: undefined, outcome: undefined });
      },

      async allowCloudFor(recordId) {
        const db = await openDb();
        await tables(db).consents.put({ recordId, cloudAllowedAt: Date.now() });
        await get().ask(get().asked);
      },

      reset() {
        ctl?.abort('reset');
        ctl = null;
        runId += 1;
        generation += 1;
        lastAllowed = null;
        exchanges = [];
        liveExchange = false;
        set({ ...initial(), question: get().question });
      },

      async newChat() {
        await persist();
        get().reset();
      },

      async openChat(id) {
        await persist();
        const { getChat } = await import('./chats');
        const chat = await getChat(kind, id);
        get().reset();
        if (chat) set({ opened: chat });
      },

      closeChat: () => set({ opened: undefined }),

      forget(id) {
        const s = get();
        if (id === undefined || id === s.chatId) get().reset();
        else if (s.opened?.id === id) set({ opened: undefined });
      },
    };
  });
}

export const useAskReal = createAskStore('real');
export const useAskPlayground = createAskStore('playground');
