// ApprovalCard (40 section 16.15): one proposal from an outside assistant, in the order the person reads before
// approving: the list column, the ladder, the exact text, Approve and Decline. Used by Requests and the Playground's
// relay column. The outgoing text is always composedOptions[step].text, exactly. Nov 29, 2026: the in-app and
// Playground answers left this card for the chat's own details (components/AskResult/Details.tsx), so this is the
// relay's card alone; its flow, copy and order are unchanged.
import { useEffect, useId, useRef, type ReactNode } from 'react';
import { MAX_PAYLOAD_CHARS, type LadderStep, type Proposal, type StepOption, type TraceStep } from '@sieve/shared';
import type { RecordMeta } from '@/state/records';
import { APPROVAL_COPY, LADDER_COPY, OUTCOME_COPY, OUTGOING_COPY, fill } from '@/copy/screens-main';
import { ConsentPanel } from '../ConsentPanel/ConsentPanel';
import { DecisionBar } from '../DecisionBar/DecisionBar';
import { ItemSummary } from '../ItemSummary/ItemSummary';
import { LadderControl } from '../LadderControl/LadderControl';
import { draftDiscarded, OutcomePanel } from '../OutcomePanel/OutcomePanel';
import { footerText, OutgoingPreview } from '../OutgoingPreview/OutgoingPreview';
import { RelatedList } from '../RelatedList/RelatedList';
import { TraceList } from '../TraceList/TraceList';
import { WarningList } from '../WarningBanner/WarningBanner';
import styles from './ApprovalCard.module.css';

export interface ApprovalCardProps {
  variant: 'relay';
  proposal: Proposal;
  aiName: string;
  meta: Record<string, RecordMeta | null>;
  step: LadderStep;
  onStepChange(step: LadderStep): void;
  composedOptions: StepOption[];               // three, from composeOptions()
  relatedSelected: string[];
  relatedLoading: string[];
  relatedErrors?: Record<string, string>;
  onToggleRelated(id: string): void;
  phase: 'open' | 'deciding' | 'decided';
  canApprove: boolean;
  approveBlockedReason?: string;
  onApprove(): void;
  onDeny(): void;
  onAllowCloud(recordId: string): void;
  onOpenItem(recordId: string): void;
  resultSlot?: ReactNode;                      // RelayResult
  extraTrace?: TraceStep[];
  sampleData?: boolean;
  onRetry?(): void;                            // outcome 'error'
  headerSlot?: ReactNode;
  nanoSettingUp?: boolean;                     // cloud badges read "(sample data; Nano still setting up)"
  consentBusy?: boolean;
}

export function ApprovalCard(props: ApprovalCardProps) {
  const {
    variant, proposal, aiName, meta, step, onStepChange, composedOptions, relatedSelected, relatedLoading,
    relatedErrors, onToggleRelated, phase, canApprove, approveBlockedReason, onApprove, onDeny, onAllowCloud,
    resultSlot, extraTrace = [], sampleData = false, onRetry, headerSlot, nanoSettingUp = false, consentBusy = false,
  } = props;
  const previewId = useId();
  const cardRef = useRef<HTMLElement>(null);
  const focusedResult = useRef(false);
  const decided = phase === 'decided';
  const item = proposal.item;
  const trace = [...proposal.trace, ...extraTrace];

  // After a decision, focus moves to the result line once it appears (40 section 14.1).
  useEffect(() => {
    if (!decided) {
      focusedResult.current = false;
      return;
    }
    if (focusedResult.current) return;
    const line = cardRef.current?.querySelector<HTMLElement>('[data-result-line]');
    if (line) {
      focusedResult.current = true;
      line.focus();
    }
  });

  const traceList = (
    <TraceList
      steps={trace}
      sampleData={sampleData}
      neverRule={proposal.outcome === 'blocked-never'}
      nanoSettingUp={nanoSettingUp}
      twoLane
      defaultOpen
    />
  );

  if (proposal.outcome !== 'ready') {
    return (
      <article ref={cardRef} className={`${styles.card} ${styles[variant]}`} aria-label={APPROVAL_COPY.cardLabel} data-outcome={proposal.outcome}>
        <div className={styles.main}>
          {headerSlot}
          {item ? (
            <ItemSummary
              item={item}
              rule={proposal.rule}
              minimal={proposal.rule === 'never' || proposal.outcome === 'blocked-never'}
            />
          ) : null}
          {proposal.outcome === 'needs-cloud-consent' && item ? (
            <ConsentPanel
              variant="relay"
              item={item}
              fullOption={proposal.options[2]}
              busy={consentBusy}
              onAllow={() => onAllowCloud(item.recordId)}
              onDecline={onDeny}
            />
          ) : proposal.outcome !== 'needs-cloud-consent' ? (
            <OutcomePanel
              outcome={proposal.outcome}
              category={item?.category}
              secret={proposal.outcome === 'blocked-never' && proposal.options[0]?.unavailableReason === `${OUTCOME_COPY.secretTitle}.`}
              oneFact={proposal.outcome === 'unsupported' && proposal.options[0]?.unavailableReason === OUTCOME_COPY.oneFactLine}
              discarded={draftDiscarded(proposal)}
              variant="real"
              onRetry={onRetry}
            />
          ) : null}
          {resultSlot}
          {traceList}
        </div>
      </article>
    );
  }

  const selected = composedOptions.find((o) => o.step === step) ?? composedOptions[0];
  const overLimit = selected.chars > MAX_PAYLOAD_CHARS;
  const related = (
    <RelatedList
      variant="list"
      mainId={item?.recordId}
      related={proposal.related}
      meta={meta}
      selected={relatedSelected}
      loading={relatedLoading}
      errors={relatedErrors}
      onToggle={onToggleRelated}
      disabled={decided}
    />
  );

  return (
    <article ref={cardRef} className={`${styles.card} ${styles.relay}`} aria-label={APPROVAL_COPY.cardLabel} data-outcome="ready">
      <div className={styles.relayList}>{related}</div>
      <div className={styles.main}>
        {headerSlot}
        <LadderControl
          label={fill(LADDER_COPY.labelRelay, { aiName })}
          options={composedOptions}
          value={step}
          onChange={onStepChange}
          kind={item?.kind}
          requestedStep={proposal.requestedStep}
          aiName={aiName}
          disabled={decided}
          previewId={previewId}
        />
        <OutgoingPreview id={previewId} label={fill(OUTGOING_COPY.labelRelay, { aiName })} option={selected} overLimit={overLimit} hideFooter={!decided} />
        <WarningList warnings={proposal.warnings} category={item?.category} showCleanCheck={proposal.trace.some((s) => s.kind === 'injection')} />
        {!decided ? (
          <p className={styles.askedNote} dir="auto">
            {fill(APPROVAL_COPY.approveOnlyIfAsked, { aiName })}
          </p>
        ) : null}
        {!decided ? (
          <DecisionBar
            variant="relay"
            canApprove={canApprove}
            approveBlockedReason={approveBlockedReason}
            busy={phase === 'deciding' ? 'approve' : undefined}
            onApprove={onApprove}
            onDeny={onDeny}
            chars={selected.chars}
            note={footerText(selected)}
          />
        ) : null}
        {resultSlot}
        {traceList}
      </div>
    </article>
  );
}
