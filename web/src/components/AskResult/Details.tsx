// The details under an answer (Nov 29, 2026; the approved "answer details" design). Open, with hairline dividers and
// no boxes. Part one, for an answer: "Second answer from Gemini in the cloud?" with the one choice of what it reads,
// the exact text and its count, the warnings that apply, Ask Gemini and No thanks; once asked, one line in its place
// ("Ask Gemini again with more or less", the receipt). It replaces the draft gate; the
// approval, the receipt and every rule behind them are the same (the store's askGemini). Part two: "What happened"
// as a progress bar (StepBar). Any other outcome shows its panel (the reason, consent, Try again) and the steps.
// The relay keeps ApprovalCard: an outside assistant's approval never goes through here.
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useShallow } from 'zustand/shallow';
import { MAX_PAYLOAD_CHARS, warningTitle, WARNING_ORDER, type Proposal, type Warning } from '@sieve/shared';
import { scopeName } from '@/state/ask';
import type { RecordMeta } from '@/state/records';
import { formatCount } from '@/copy/format';
import { CLOUD_COPY, DECISION_COPY, OUTCOME_COPY, RELATED_COPY, fill } from '@/copy/screens-main';
import type { AskCardView } from '../ApprovalCard/askView';
import { Button } from '../Button/Button';
import { ConsentPanel } from '../ConsentPanel/ConsentPanel';
import { Icon } from '../icons';
import { ItemSummary } from '../ItemSummary/ItemSummary';
import { draftDiscarded, OutcomePanel } from '../OutcomePanel/OutcomePanel';
import { RedactedText } from '../RedactedText/RedactedText';
import { RelatedList } from '../RelatedList/RelatedList';
import { Spinner } from '../Spinner/Spinner';
import { StepBar } from '../StepBar/StepBar';
import type { AskStore } from './AskResult';
import styles from './Details.module.css';

export interface DetailsProps {
  useAsk: AskStore;
  variant: 'in-app' | 'playground';
  proposal: Proposal;
  view: AskCardView;
  meta: Record<string, RecordMeta | null>;
  sampleData: boolean;
  nanoSettingUp?: boolean;
  /** Real data: "receipt saved" links to the receipts page (the Playground switches its tab instead). */
  receiptsHref?: string;
  onSeeReceipts(): void;
  onOpenItem(recordId: string): void;
  onAllowCloud(recordId: string): void;
  onRetry(): void;
  /** The cloud choice takes focus when it appears (after "Answer with: Gemini" or "Look on this computer"). */
  focusChoice?: boolean;
  /** The Playground's cloud-while-setting-up tag, "Ask again on this device" and the before and now timings. */
  headerSlot?: ReactNode;
}

/** Warnings in the order of 40 section 16.6, ask-first last: the line read just before the buttons. */
function sortWarnings(warnings: Warning[]): Warning[] {
  const rank = (k: Warning['kind']) => (k === 'ask-first' ? WARNING_ORDER.length : WARNING_ORDER.indexOf(k));
  return [...warnings].sort((a, b) => rank(a.kind) - rank(b.kind));
}

function CloudChoice({ useAsk, proposal, view, meta, receiptsHref, onSeeReceipts, focusChoice }: Omit<DetailsProps, 'variant' | 'sampleData' | 'nanoSettingUp' | 'onOpenItem' | 'onAllowCloud' | 'onRetry' | 'headerSlot'>) {
  const s = useAsk(
    useShallow((st) => ({
      phase: st.phase, step: st.step, outcome: st.outcome, cloudError: st.cloudError, approving: st.approving,
      followUps: st.followUps.length, relatedSelected: st.relatedSelected, relatedLoading: st.relatedLoading, relatedFailed: st.relatedFailed,
    })),
  );
  const titleId = useId();
  const reasonId = useId();
  const relatedId = useId();
  const titleRef = useRef<HTMLHeadingElement>(null);
  const [relatedOpen, setRelatedOpen] = useState(false);
  const kind = proposal.item?.kind;
  const offer = view.composed.filter((o) => o.available);
  const selected = view.selected;
  // The question goes with the text, so it counts too (Sieve sends at most 8,000 characters at once).
  const chars = selected.chars + proposal.question.length;
  const decided = view.cardPhase === 'decided';
  const reason = view.approveBlockedReason ?? (chars > MAX_PAYLOAD_CHARS ? DECISION_COPY.tooLong : undefined);
  const blocked = !view.canApprove || reason !== undefined;

  useEffect(() => {
    if (focusChoice && !decided) titleRef.current?.focus();
  }, [focusChoice, decided]);

  if (offer.length === 0) return null;
  const failed = s.phase === 'done' && s.outcome?.kind === 'shared' && !!s.cloudError;

  // After Ask Gemini (or No thanks) the choice gives way to one line, as in the design: "Ask Gemini again with more
  // or less" (until the chat goes on) and the receipt. Asking again brings the whole choice back.
  if (decided) {
    const action = failed ? (
      <Button variant="ghost" size="sm" className={styles.flush} onClick={() => useAsk.getState().retryCloud().catch((error: unknown) => console.error(error))}>
        {CLOUD_COPY.retry}
      </Button>
    ) : s.phase === 'done' && s.followUps === 0 ? (
      <Button variant="ghost" size="sm" className={styles.flush} onClick={() => useAsk.getState().askGeminiAgain()}>
        {CLOUD_COPY.again}
      </Button>
    ) : null;
    return (
      <div className={styles.part} data-testid="cloud-after">
        {s.phase === 'asking' ? (
          <p className={styles.note} role="status">
            <Spinner size={16} labelled={false} /> {CLOUD_COPY.asking}
          </p>
        ) : null}
        {s.cloudError ? (
          <p className={styles.error} role="alert">
            {s.cloudError}
          </p>
        ) : null}
        {s.outcome?.kind === 'kept-local' ? (
          <p className={styles.note} tabIndex={-1} data-result-line>
            {CLOUD_COPY.kept}
          </p>
        ) : null}
        {s.phase === 'done' && s.outcome?.kind === 'shared' ? (
          <div className={styles.after}>
            {action}
            {action ? <span aria-hidden="true">·</span> : null}
            {receiptsHref ? (
              <Link to={receiptsHref} className={styles.receipt} aria-label={CLOUD_COPY.receiptLabel}>
                {CLOUD_COPY.receipt}
              </Link>
            ) : (
              <button type="button" className={`${styles.receipt} ${styles.link}`} aria-label={CLOUD_COPY.receiptLabel} onClick={onSeeReceipts}>
                {CLOUD_COPY.receipt}
              </button>
            )}
          </div>
        ) : null}
      </div>
    );
  }

  const warnings = sortWarnings(proposal.warnings);
  return (
    <section className={styles.part} aria-labelledby={titleId} data-testid="cloud-choice">
      <div className={styles.head}>
        <h2 id={titleId} ref={titleRef} tabIndex={-1} className={styles.title}>
          {CLOUD_COPY.title}
        </h2>
        <label className={styles.reads}>
          {CLOUD_COPY.reads}
          <select className={styles.select} value={selected.step} onChange={(e) => useAsk.getState().setStep(e.target.value as typeof selected.step)}>
            {offer.map((o) => (
              <option key={o.step} value={o.step}>
                {scopeName(o.step, kind)}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p className={styles.text}>
        <span data-testid="outgoing-text">
          <RedactedText text={selected.text} />
        </span>{' '}
        <span className={styles.count} data-testid="outgoing-count">
          {fill(CLOUD_COPY.chars, { n: formatCount(chars) })}
        </span>
      </p>
      {/* The warnings right above the buttons: an ask-first warning is the last thing read (40 section 16.6). */}
      {warnings.length > 0 ? (
        <ul className={styles.warnings}>
          {warnings.map((w, i) => (
            <li key={`${w.kind}-${i}`} data-warning={w.kind}>
              {warningTitle(w.kind, proposal.item?.category) ?? w.message}
            </li>
          ))}
        </ul>
      ) : null}
      <div className={styles.actions}>
        <Button
          variant="primary"
          aria-disabled={blocked || s.approving || undefined}
          aria-describedby={blocked && reason ? reasonId : undefined}
          busy={s.approving}
          onClick={() => {
            if (blocked || s.approving) return;
            useAsk.getState().askGemini().catch((error: unknown) => console.error(error));
          }}
        >
          {CLOUD_COPY.ask}
        </Button>
        <Button variant="ghost" aria-disabled={s.approving || undefined} onClick={() => !s.approving && useAsk.getState().keepLocal()}>
          {CLOUD_COPY.noThanks}
        </Button>
      </div>
      {reason ? (
        <p id={reasonId} className={styles.note}>
          {reason}
        </p>
      ) : null}
      {s.cloudError ? (
        <p className={styles.error} role="alert">
          {s.cloudError}
        </p>
      ) : null}
      {/* Related items come last, so nothing stands between the exact text and its buttons. */}
      {proposal.related.length > 0 ? (
        <div className={styles.related}>
          <button type="button" className={styles.link} aria-expanded={relatedOpen} aria-controls={relatedId} onClick={() => setRelatedOpen((v) => !v)}>
            <Icon name={relatedOpen ? 'chevron-down' : 'chevron-right'} size={16} />
            {fill(RELATED_COPY.disclosure, { n: proposal.related.length })}
          </button>
          <div id={relatedId} hidden={!relatedOpen}>
            <RelatedList
              variant="aside"
              related={proposal.related}
              meta={meta}
              selected={s.relatedSelected}
              loading={s.relatedLoading}
              errors={Object.fromEntries(s.relatedFailed.map((id) => [id, RELATED_COPY.error]))}
              onToggle={(id) => {
                useAsk.getState().toggleRelated(id).catch((error: unknown) => console.error(error));
              }}
              headingless
            />
          </div>
        </div>
      ) : null}
    </section>
  );
}

export function Details(props: DetailsProps) {
  const { useAsk, variant, proposal, sampleData, nanoSettingUp, onOpenItem, onAllowCloud, onRetry, headerSlot } = props;
  const { extraTrace, allowedChars } = useAsk(useShallow((st) => ({ extraTrace: st.extraTrace, allowedChars: st.allowedChars })));
  const item = proposal.item;
  const steps = <StepBar steps={[...proposal.trace, ...extraTrace]} allowed={allowedChars} sampleData={sampleData} nanoSettingUp={nanoSettingUp} />;
  if (proposal.outcome === 'ready') {
    return (
      <>
        <CloudChoice {...props} />
        {/* After the choice's heading, so the before and now lists (h3) keep the heading levels in order. */}
        {headerSlot}
        <div className={styles.part}>{steps}</div>
      </>
    );
  }
  const never = proposal.rule === 'never' || proposal.outcome === 'blocked-never';
  return (
    <>
      <div className={styles.part} data-outcome={proposal.outcome}>
        {item ? <ItemSummary item={item} rule={proposal.rule} minimal={never} onOpen={never ? undefined : () => onOpenItem(item.recordId)} /> : null}
        {proposal.outcome === 'needs-cloud-consent' && item ? (
          <ConsentPanel
            variant={variant === 'playground' ? 'playground-upload' : 'own'}
            item={item}
            fullOption={proposal.options[2]}
            onAllow={() => onAllowCloud(item.recordId)}
            onDecline={() => useAsk.getState().reset()}
          />
        ) : proposal.outcome !== 'needs-cloud-consent' ? (
          <OutcomePanel
            outcome={proposal.outcome}
            category={item?.category}
            secret={proposal.outcome === 'blocked-never' && proposal.options[0]?.unavailableReason === `${OUTCOME_COPY.secretTitle}.`}
            oneFact={proposal.outcome === 'unsupported' && proposal.options[0]?.unavailableReason === OUTCOME_COPY.oneFactLine}
            discarded={draftDiscarded(proposal)}
            variant={variant === 'playground' ? 'playground' : 'real'}
            onRetry={onRetry}
          />
        ) : null}
      </div>
      {headerSlot}
      <div className={styles.part}>{steps}</div>
    </>
  );
}
