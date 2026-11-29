// AskResult (40 sections 12.4, 13.4 and 13.9): the conversation of Ask and the Playground for one useAsk store, as a
// chat. Every question gets a bubble and a plain reply: the answer, one meta line (who wrote it, where, from which
// item), then Copy, Open the item and Details. Details open the second-answer choice and "What happened" (Details.tsx).
// Nov 29, 2026: Gemini's second answer sits under Nano's, its follow-ups come after, earlier turns of the chat stay
// above, and a saved chat opens read only. The relay never comes here (Requests keeps ApprovalCard).
import { useEffect, useRef, useState, type ReactNode, type Ref } from 'react';
import type { StoreApi, UseBoundStore } from 'zustand';
import { useShallow } from 'zustand/shallow';
import { KIND_NOUNS, type Proposal, type Where } from '@sieve/shared';
import { useNow } from '@/app/useNow';
import { nanoAnswer, type AskState, type CloudReply, type FollowUpTurn } from '@/state/ask';
import { useRecords } from '@/state/records';
import type { ChatTurn, DbKind, StoredChat } from '@/state/types';
import { formatCount } from '@/copy/format';
import { ASK_COPY, CHATS_COPY, CLOUD_COPY, CONSENT_COPY, CONVERSATION_COPY, OUTCOME_COPY, fill } from '@/copy/screens-main';
import { ASK_FLOW } from '@/copy/strings';
import { askCardView } from '../ApprovalCard/askView';
import type { Compose } from '../ApprovalCard/composedOptions';
import { Button } from '../Button/Button';
import { ErrorBoundary } from '../ErrorBoundary/ErrorBoundary';
import { ItemViewer } from '../ItemViewer/ItemViewer';
import { draftDiscarded, outcomeTitle } from '../OutcomePanel/OutcomePanel';
import { PreparingCard, waitingLines } from '../PreparingCard/PreparingCard';
import { SieveOrb } from '../SieveOrb/SieveOrb';
import { Spinner } from '../Spinner/Spinner';
import { Details } from './Details';
import styles from './AskResult.module.css';

export type AskStore = UseBoundStore<StoreApi<AskState>>;

export interface AskResultProps {
  useAsk: AskStore;
  variant: 'in-app' | 'playground';
  dbKind: DbKind;
  /** The pipeline's composeOutgoingText; loaded with the pipeline when not given (tests inject one). */
  compose?: Compose;
  online: boolean;
  onSeeReceipts(): void;
  /** Real data: "receipt saved" is a link to this page (the Playground switches its tab instead). */
  receiptsHref?: string;
  idle?: ReactNode;
  headerSlot?: ReactNode;
  sampleData?: boolean;
  nanoSettingUp?: boolean;
  /** The screen's notices, shown above the details while they are open. */
  notices?: ReactNode;
  /** The on-device model is still being set up (percent): the waiting line says so. */
  setupPct?: number;
  /** Details start open for every answer (the Playground, where the steps are the point). */
  detailsOpen?: boolean;
}

/** The pipeline's text composer, loaded on first use (the store has already loaded the pipeline by then). */
function useCompose(injected?: Compose): Compose | null {
  const [loaded, setLoaded] = useState<{ compose: Compose } | null>(null);
  useEffect(() => {
    if (injected) return undefined;
    let live = true;
    import('@/pipeline')
      .then((m) => {
        if (live) setLoaded({ compose: m.composeOutgoingText });
      })
      .catch((error: unknown) => console.error(error));
    return () => {
      live = false;
    };
  }, [injected]);
  return injected ?? loaded?.compose ?? null;
}

function PreparingSlot({ useAsk, setupPct }: { useAsk: AskStore; setupPct?: number }) {
  const [mountedAt] = useState(() => Date.now());
  const { liveSteps, answerPreview, startedAt } = useAsk(
    useShallow((s) => ({ liveSteps: s.liveSteps, answerPreview: s.answerPreview, startedAt: s.startedAt })),
  );
  return (
    <PreparingCard
      liveSteps={liveSteps}
      answerPreview={answerPreview}
      startedAt={startedAt ?? liveSteps[0]?.startedAt ?? mountedAt}
      onStop={() => useAsk.getState().stop()}
      progressSupported
      setupPct={setupPct}
    />
  );
}

/**
 * While the answer is prepared, one quiet line with the step it is on, or the answer as it is being written.
 * From 3 seconds a second line says how long since the question and what is usual, and why when it is slow (Nov 23).
 */
function PreparingLine({ useAsk, setupPct }: { useAsk: AskStore; setupPct?: number }) {
  const [mountedAt] = useState(() => Date.now());
  const { liveSteps, answerPreview, startedAt } = useAsk(useShallow((s) => ({ liveSteps: s.liveSteps, answerPreview: s.answerPreview, startedAt: s.startedAt })));
  const now = useNow(1000);
  const lines = waitingLines(now - (startedAt ?? mountedAt), { setupPct });
  const current = liveSteps[liveSteps.length - 1];
  return (
    <>
      {answerPreview ? (
        // Nov 24: a draft, not the answer. The second check may still throw it out (an Uber trip for an insurance
        // question), so it is labelled and dimmed until the result replaces it.
        <>
          <p className={styles.searched} role="status">
            <SieveOrb checkingDraft className={styles.orb} />
            <span>{CONVERSATION_COPY.draftChecking}</span>
          </p>
          <p className={`${styles.replyText} ${styles.draft}`} dir="auto" data-testid="draft-answer">{answerPreview}</p>
        </>
      ) : (
        <p className={styles.searched} role="status">
          <SieveOrb kind={current?.kind} className={styles.orb} />
          <span>{current?.label ?? CONVERSATION_COPY.looking}</span>
        </p>
      )}
      {lines.length > 0 ? <p className={styles.searched} data-testid="waiting-line">{lines.join(' ')}</p> : null}
    </>
  );
}

/** Any outcome but an answer, in one plain sentence, in the words the details and the announcement use. */
function chatSentence(p: Proposal): string {
  const reason = p.options[0]?.unavailableReason;
  switch (p.outcome) {
    case 'ready':
      return ASK_FLOW.foundMatch;
    case 'needs-cloud-consent':
      return CONSENT_COPY.title;
    case 'unsupported':
      return reason === OUTCOME_COPY.oneFactLine ? reason : ASK_FLOW.unsupported;
    case 'error':
      return ASK_FLOW.somethingWrong;
    case 'no-match':
      if (draftDiscarded(p)) return `${OUTCOME_COPY.noMatchTitle}. ${OUTCOME_COPY.draftDiscarded}`;
      return `${OUTCOME_COPY.noMatchTitle}.`;
    default:
      return `${outcomeTitle(p.outcome, p.item?.category, reason === `${OUTCOME_COPY.secretTitle}.`)}.`;
  }
}

type Tone = 'nano' | 'code' | 'cloud';
const toneOf = (where: Where | undefined): Tone => (where === 'device' ? 'nano' : where === 'cloud' ? 'cloud' : 'code');

/** The meta line under an answer: a dot in the colour of where it was written, then who, where and from what. */
function Meta({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <p className={styles.meta} data-testid="answer-meta">
      <span className={styles.dot} data-place={tone} aria-hidden="true" />
      <span>{children}</span>
    </p>
  );
}

/** "Gemini Nano · this computer · from "Re: Deposit"", or the cloud's line when the answer was written there. */
export function nanoMeta(where: Where | undefined, title: string, sample: boolean): string {
  if (where === 'device') return fill(CONVERSATION_COPY.metaNano, { title });
  if (where === 'cloud') return fill(sample ? CONVERSATION_COPY.metaCloudSample : CONVERSATION_COPY.metaCloudOwn, { title });
  return fill(CONVERSATION_COPY.metaCode, { title });
}

/** Gemini's second answer, right under Nano's. */
function CloudAnswer({ cloud }: { cloud: CloudReply }) {
  const n = formatCount(cloud.chars);
  return (
    <div className={styles.reply} data-testid="cloud-answer">
      <p className={styles.cloudText} dir="auto">
        {cloud.found ? cloud.answer : cloud.answer || CLOUD_COPY.notFound}
      </p>
      <Meta tone={toneOf(cloud.where)}>{fill(cloud.where === 'cloud' ? CLOUD_COPY.meta : CLOUD_COPY.metaDevice, { n })}</Meta>
    </div>
  );
}

function Bubble({ children, bubbleRef }: { children: ReactNode; bubbleRef?: Ref<HTMLParagraphElement> }) {
  return (
    <div className={styles.bubbleRow}>
      <p ref={bubbleRef} className={styles.bubble} dir="auto" tabIndex={bubbleRef ? -1 : undefined}>
        <span className="visually-hidden">{CONVERSATION_COPY.you} </span>
        {children}
      </p>
    </div>
  );
}

/** A turn that is over: an earlier question of this chat, or a turn of a saved chat. Read only. */
function PastTurn({ turn }: { turn: ChatTurn }) {
  const notFound = turn.kind === 'gemini' && turn.found === false;
  return (
    <>
      <Bubble>{turn.question}</Bubble>
      <div className={styles.reply}>
        <p className={turn.kind === 'gemini' ? styles.cloudText : turn.title ? `${styles.replyText} ${styles.answer}` : styles.replyText} dir="auto">
          {notFound ? turn.answer || CLOUD_COPY.notFound : turn.answer}
        </p>
        {turn.kind === 'gemini' ? (
          <Meta tone={toneOf(turn.where)}>{turn.where === 'cloud' ? CLOUD_COPY.followMeta : CLOUD_COPY.followMetaDevice}</Meta>
        ) : turn.title ? (
          <Meta tone={toneOf(turn.where)}>{nanoMeta(turn.where, turn.title, turn.sample === true)}</Meta>
        ) : null}
      </div>
      {turn.cloud ? <CloudAnswer cloud={turn.cloud} /> : null}
    </>
  );
}

/** A follow-up Gemini answered (or is answering) from the conversation so far. */
function FollowUpView({ turn, onLookHere }: { turn: FollowUpTurn; onLookHere(): void }) {
  return (
    <>
      <Bubble>{turn.question}</Bubble>
      <div className={styles.reply} data-testid="follow-up">
        {turn.status === 'asking' ? (
          <p className={styles.searched} role="status">
            <Spinner size={16} labelled={false} />
            <span>{CLOUD_COPY.asking}</span>
          </p>
        ) : turn.status === 'error' ? (
          <p className={styles.replyText}>{turn.error}</p>
        ) : (
          <>
            <p className={styles.cloudText} dir="auto">
              {turn.found ? turn.answer : turn.answer || CLOUD_COPY.notFound}
            </p>
            <Meta tone={toneOf(turn.where)}>{turn.where === 'cloud' ? CLOUD_COPY.followMeta : CLOUD_COPY.followMetaDevice}</Meta>
            {turn.found === false ? (
              <div className={styles.replyActions}>
                <Button variant="ghost" size="sm" onClick={onLookHere}>
                  {CLOUD_COPY.lookHere}
                </Button>
              </div>
            ) : null}
          </>
        )}
      </div>
    </>
  );
}

const savedDate = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

/** A saved chat, read only: asking a question from here starts a new chat. */
function SavedChat({ chat }: { chat: StoredChat }) {
  return (
    <>
      <p className={styles.searched} data-testid="saved-chat">
        {fill(CHATS_COPY.saved, { date: savedDate.format(chat.updatedAt) })}
      </p>
      {chat.turns.map((t, i) => (
        <PastTurn key={i} turn={t} />
      ))}
    </>
  );
}

interface ChatReplyProps {
  /** The answer, a sentence, or the line while it is prepared. */
  children: ReactNode;
  meta?: ReactNode;
  /** The answer, when there is one to copy. */
  copyText?: string;
  openLabel: string;
  onOpenItem?(): void;
  /** The one or two buttons a decision needs (allow the cloud, try again), right under the reply. */
  decision?: ReactNode;
  open: boolean;
  onToggle(): void;
}

/** The reply, its meta line, then the quiet actions under it: Copy, Open the item and Details. */
function ChatReply({ children, meta, copyText, openLabel, onOpenItem, decision, open, onToggle }: ChatReplyProps) {
  const [copied, setCopied] = useState(false);
  return (
    <div className={styles.reply}>
      {children}
      {meta}
      {decision ? <div className={styles.decision}>{decision}</div> : null}
      <div className={styles.replyActions}>
        {copyText !== undefined ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              navigator.clipboard?.writeText(copyText).then(() => setCopied(true), () => undefined);
            }}
          >
            {copied ? CONVERSATION_COPY.copied : CONVERSATION_COPY.copy}
          </Button>
        ) : null}
        {onOpenItem ? (
          <Button variant="ghost" size="sm" onClick={onOpenItem}>
            {openLabel}
          </Button>
        ) : null}
        <Button variant="ghost" size="sm" aria-expanded={open} onClick={onToggle}>
          {open ? CONVERSATION_COPY.hideDetails : CONVERSATION_COPY.details}
        </Button>
      </div>
    </div>
  );
}

/** The error card shown under Details; the reply above it already offers Try again. */
function ErrorCard({ message }: { message: string }) {
  const timeout = message === ASK_COPY.timeoutError;
  return (
    <section className={styles.errorCard} aria-labelledby="ask-error-title">
      <h2 id="ask-error-title" className={styles.errorTitle}>
        {timeout ? ASK_COPY.timeoutTitle : ASK_COPY.errorTitle}
      </h2>
      <p className={styles.errorBody}>{message}</p>
    </section>
  );
}

export function AskResult(props: AskResultProps) {
  const { useAsk, variant, dbKind, compose: injectedCompose, online, onSeeReceipts, receiptsHref, idle, headerSlot, sampleData = false, nanoSettingUp = false, notices, setupPct, detailsOpen: openByDefault = false } = props;
  const s = useAsk(
    useShallow((st) => ({
      phase: st.phase,
      requestId: st.requestId,
      proposal: st.proposal,
      step: st.step,
      relatedSelected: st.relatedSelected,
      relatedOptions: st.relatedOptions,
      relatedLoading: st.relatedLoading,
      cloud: st.cloud,
      error: st.error,
      turns: st.turns,
      followUps: st.followUps,
      cloudFirst: st.cloudFirst,
      opened: st.opened,
      asked: st.proposal?.question ?? st.asked,
    })),
  );
  const meta = useRecords((r) => r.meta);
  const [viewing, setViewing] = useState<string | null>(null);
  /** Details as the person last set them for a request; until then, open by default or after "Answer with: Gemini". */
  const [toggled, setToggled] = useState<{ id?: string; open: boolean } | null>(null);
  const bubbleRef = useRef<HTMLParagraphElement>(null);
  const startedFor = useRef<string | undefined>(undefined);
  const lastFollowUp = useRef<HTMLDivElement>(null);
  const asked = s.asked;

  // The first question replaces the prompt card (F2 becomes F3), so the field or chip that had focus is gone. Focus
  // then starts the conversation at the question bubble, once per request; a follow-up keeps focus in its own field.
  useEffect(() => {
    if (s.phase === 'idle') return;
    const key = s.requestId ?? s.phase;
    if (startedFor.current === key) return;
    startedFor.current = key;
    const active = document.activeElement;
    if (active === null || active === document.body) bubbleRef.current?.focus();
  }, [s.phase, s.requestId]);

  // A new follow-up comes into view at the bottom of the chat.
  const followCount = s.followUps.length;
  useEffect(() => {
    if (followCount > 0) lastFollowUp.current?.scrollIntoView?.({ block: 'nearest' });
  }, [followCount]);

  // Titles of related items for the list (ids only; no content kept).
  const relatedIds = s.proposal?.related.map((c) => c.recordId).join('|') ?? '';
  useEffect(() => {
    if (!relatedIds) return;
    useRecords.getState().ensure(dbKind, relatedIds.split('|')).catch((error: unknown) => console.error(error));
  }, [dbKind, relatedIds]);

  const compose = useCompose(injectedCompose);
  const view = compose ? askCardView(s, { online, compose }) : null;

  if (s.opened) {
    return (
      <div className={styles.container} data-phase="saved">
        <SavedChat chat={s.opened} />
      </div>
    );
  }

  // Try again asks the same question again, whatever the field below holds by now.
  const ask = () => {
    useAsk.getState().ask(asked).catch((error: unknown) => console.error(error));
  };
  const allowCloud = (id: string) => {
    useAsk.getState().allowCloudFor(id).catch((error: unknown) => console.error(error));
  };
  const lookHere = (q: string) => {
    useAsk.getState().lookHere(q).catch((error: unknown) => console.error(error));
  };

  const conversation = s.phase !== 'idle';
  const p = s.proposal;
  const ready = p?.outcome === 'ready' && p.item !== undefined;
  const detailsOpen = toggled && toggled.id === s.requestId ? toggled.open : openByDefault || (s.cloudFirst && ready);

  let content: ReactNode = null;
  if (s.phase === 'preparing') {
    content = <PreparingSlot key={s.requestId ?? 'preparing'} useAsk={useAsk} setupPct={setupPct} />;
  } else if (s.phase === 'error') {
    content = <ErrorCard message={s.error ?? ASK_COPY.errorTitle} />;
  } else if (p && view) {
    content = (
      <Details
        key={s.requestId}
        useAsk={useAsk}
        variant={variant}
        proposal={p}
        view={view}
        meta={meta}
        sampleData={sampleData}
        nanoSettingUp={nanoSettingUp}
        receiptsHref={receiptsHref}
        onSeeReceipts={onSeeReceipts}
        onOpenItem={setViewing}
        onAllowCloud={allowCloud}
        onRetry={ask}
        focusChoice={s.cloudFirst}
        headerSlot={headerSlot}
      />
    );
  }

  let reply: ReactNode = null;
  if (conversation) {
    const answer = ready ? nanoAnswer(p) : undefined;
    const sentence = s.phase === 'error' ? (s.error ?? ASK_FLOW.somethingWrong) : p ? (answer ?? chatSentence(p)) : '';
    const consentItem = p?.outcome === 'needs-cloud-consent' ? p.item : undefined;
    const openable = p?.item && p.rule !== 'never' ? p.item : undefined;
    const select = p?.trace.find((t) => t.kind === 'select');
    let decision: ReactNode;
    if (s.phase === 'error' || p?.outcome === 'error') {
      decision = (
        <Button variant="secondary" size="sm" onClick={ask}>
          {ASK_COPY.retry}
        </Button>
      );
    } else if (consentItem) {
      decision = (
        <>
          <Button variant="primary" tone="blue" size="sm" onClick={() => allowCloud(consentItem.recordId)}>
            {CONSENT_COPY.allowItem}
          </Button>
          <Button variant="ghost" size="sm" onClick={() => useAsk.getState().reset()}>
            {CONSENT_COPY.notNow}
          </Button>
        </>
      );
    }
    reply = (
      <ChatReply
        key={s.requestId}
        copyText={answer}
        meta={ready && p.item ? <Meta tone={toneOf(select?.where)}>{nanoMeta(select?.where, p.item.title, sampleData)}</Meta> : undefined}
        openLabel={openable ? fill(CONVERSATION_COPY.openKind, { noun: KIND_NOUNS[openable.kind] }) : CONVERSATION_COPY.openItem}
        onOpenItem={openable ? () => setViewing(openable.recordId) : undefined}
        decision={decision}
        open={detailsOpen}
        onToggle={() => setToggled({ id: s.requestId, open: !detailsOpen })}
      >
        {s.phase === 'preparing' ? (
          <PreparingLine useAsk={useAsk} setupPct={setupPct} />
        ) : (
          <p className={answer !== undefined ? `${styles.replyText} ${styles.answer}` : styles.replyText} dir="auto" data-testid={answer !== undefined ? 'answer-headline' : undefined}>
            {sentence}
          </p>
        )}
      </ChatReply>
    );
  }

  return (
    <div className={styles.container} data-phase={s.phase}>
      {s.turns.map((t, i) => (
        <PastTurn key={`turn-${i}`} turn={t} />
      ))}
      {conversation && asked ? <Bubble bubbleRef={bubbleRef}>{asked}</Bubble> : null}
      {reply}
      {conversation && s.cloud ? <CloudAnswer cloud={s.cloud} /> : null}
      {conversation && detailsOpen ? (
        <div className={styles.details}>
          {notices}
          <ErrorBoundary onReset={() => useAsk.getState().reset()}>{content}</ErrorBoundary>
        </div>
      ) : null}
      {!conversation && s.turns.length === 0 ? idle : null}
      {s.followUps.map((f, i) => (
        <div key={f.id} ref={i === s.followUps.length - 1 ? lastFollowUp : undefined} className={styles.turn}>
          <FollowUpView turn={f} onLookHere={() => lookHere(f.question)} />
        </div>
      ))}
      <ItemViewer dbKind={dbKind} recordId={viewing} onClose={() => setViewing(null)} />
    </div>
  );
}
