// FollowUp (the final design, F3): the bar fixed at the bottom of the conversation column: the question field again,
// "Answer with" (Nov 29: Gemini Nano on this computer, or Gemini in the cloud, which asks first), the mic, the round
// white submit the screen passes in, and the footer line. Dock is that bottom strip alone, so the Ask page can keep its
// prompt card in the same place before the first question.
import { forwardRef, useId, type ReactNode } from 'react';
import type { AnswerWith } from '@/state/ask';
import { CLOUD_COPY, CONVERSATION_COPY } from '@/copy/screens-main';
import { QuestionInput, type QuestionInputHandle } from '../QuestionInput/QuestionInput';
import { Glyph } from './glyphs';
import { MicButton } from './PromptCard';
import styles from './FollowUp.module.css';

export interface FollowUpProps {
  label: string;
  placeholder: string;
  value: string;
  onChange(q: string): void;
  onSubmit(q: string): void;
  button: ReactNode;
  answerWith: AnswerWith;
  onAnswerWith(w: AnswerWith): void;
  describedBy?: string;
  children?: ReactNode;
  /** True while Gemini is asked: a new question would replace the one being approved. */
  disabled?: boolean;
}

/** The strip at the bottom of the conversation column: the question box, any rows under it, then the footer line. */
export function Dock({ children }: { children: ReactNode }) {
  return (
    <div className={styles.followUp}>
      {children}
      <p className={styles.note}>{CONVERSATION_COPY.footer}</p>
    </div>
  );
}

export const FollowUp = forwardRef<QuestionInputHandle, FollowUpProps>(function FollowUp(
  { label, placeholder, value, onChange, onSubmit, button, answerWith, onAnswerWith, describedBy, children, disabled = false },
  ref,
) {
  const withId = useId();
  return (
    <Dock>
      <QuestionInput
        ref={ref}
        variant="followup"
        label={label}
        placeholder={placeholder}
        value={value}
        onChange={onChange}
        onSubmit={onSubmit}
        describedBy={describedBy}
        disabled={disabled}
        button={button}
        leading={<Glyph name="plus" size={20} className={styles.plus} />}
        trailing={
          <>
            <span className={styles.with}>
              <label htmlFor={withId} className={styles.withLabel}>
                {CLOUD_COPY.answerWith}
              </label>
              <select id={withId} className={styles.select} value={answerWith} onChange={(e) => onAnswerWith(e.target.value as AnswerWith)}>
                <option value="nano">{CLOUD_COPY.answerWithNano}</option>
                <option value="cloud">{CLOUD_COPY.answerWithCloud}</option>
              </select>
            </span>
            <MicButton onText={onChange} compact />
          </>
        }
      />
      {children}
    </Dock>
  );
});
