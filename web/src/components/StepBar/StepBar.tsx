// StepBar (Nov 29, 2026): "What happened" as a progress bar. One dot per stage (stages.ts), joined by a line, with a
// one-word label and the time under it; the dot's colour says where it ran. Pressing a dot shows that stage's one
// plain sentence under the bar, the only step text on screen. "Show all steps" opens every trace step with where it
// ran and what the SDK reported, for screen readers, keyboards and anyone who wants the evidence.
import { useId, useState } from 'react';
import type { TraceStep } from '@sieve/shared';
import { formatCount } from '@/copy/format';
import { STEPS_COPY, fill } from '@/copy/screens-main';
import { detailLines, formatMs, totalCharsSent } from '../TraceList/TraceList';
import { defaultStage, questionMs, stagesOf, toneOf, whereOf } from './stages';
import styles from './StepBar.module.css';

export interface StepBarProps {
  steps: TraceStep[];
  /** The characters of each approval, in order (the "You allowed" stages). */
  allowed?: number[];
  sampleData?: boolean;
  /** The Playground while Nano sets up: sample data in the cloud says so. */
  nanoSettingUp?: boolean;
}

/** "10.5 s · nothing left this computer", "12.3 s · 248 characters went to the cloud". */
export function summaryLine(steps: readonly TraceStep[]): string {
  const t = formatMs(questionMs(steps));
  const n = totalCharsSent([...steps]);
  if (n === 0) return fill(STEPS_COPY.summaryNone, { t });
  return fill(n === 1 ? STEPS_COPY.summaryOne : STEPS_COPY.summaryMany, { t, n: formatCount(n) });
}

export function StepBar({ steps, allowed, sampleData = false, nanoSettingUp = false }: StepBarProps) {
  const stages = stagesOf(steps, { allowed, sampleData, nanoSettingUp });
  // The pick holds while the stages stay the same; a new stage (an approval, Gemini's answer) is then the one shown.
  const [picked, setPicked] = useState<{ count: number; at: number } | null>(null);
  const [all, setAll] = useState(false);
  const headingId = useId();
  const listId = useId();
  const count = stages.length;
  if (count === 0) return null;
  const at = picked !== null && picked.count === count ? picked.at : defaultStage(stages);
  const shown = stages[at];
  return (
    <section className={styles.bar} aria-labelledby={headingId}>
      <div className={styles.head}>
        <h2 id={headingId} className={styles.heading}>
          {STEPS_COPY.heading}
        </h2>
        <span className={styles.summary} data-testid="steps-summary">
          {summaryLine(steps)}
        </span>
      </div>
      <ol className={styles.dots}>
        {stages.map((stage, i) => (
          <li key={stage.key} className={styles.stage} data-place={stage.tone} data-next={i < count - 1 ? stages[i + 1].tone : undefined}>
            <button type="button" className={styles.dotButton} aria-pressed={i === at} onClick={() => setPicked({ count, at: i })} data-stage={stage.label}>
              <span className={styles.track} aria-hidden="true">
                <span className={styles.dot} />
              </span>
              <span className={styles.label}>{stage.label}</span>{' '}
              <span className={styles.time}>
                {stage.allowed !== undefined ? fill(STEPS_COPY.chars, { n: formatCount(stage.allowed) }) : stage.earlier ? STEPS_COPY.earlier : formatMs(stage.ms)}
              </span>
              <span className="visually-hidden">{`, ${stage.where}`}</span>
            </button>
          </li>
        ))}
      </ol>
      <p className={styles.picked} aria-live="polite" data-testid="step-sentence">
        <span className={styles.where} data-place={shown.tone}>
          {shown.where}
        </span>{' '}
        <span dir="auto">{shown.sentence}</span>
      </p>
      <button type="button" className={styles.allToggle} aria-expanded={all} aria-controls={listId} onClick={() => setAll((v) => !v)}>
        {all ? STEPS_COPY.hideAll : STEPS_COPY.showAll}
      </button>
      <ol id={listId} className={styles.all} hidden={!all} aria-label={STEPS_COPY.allLabel}>
        {steps.map((s, i) => (
          <li key={`${s.kind}-${s.at}-${i}`} className={styles.row} data-kind={s.kind} data-where={s.where}>
            <span className={styles.rowDot} data-place={toneOf(s)} aria-hidden="true" />
            <span>{whereOf(s, sampleData, nanoSettingUp)}</span>
            <span dir="auto">{s.label}</span>
            <span>{formatMs(s.ms)}</span>
            {detailLines(s).length > 0 ? <span className={styles.details}>{detailLines(s).join(' · ')}</span> : null}
          </li>
        ))}
      </ol>
    </section>
  );
}
