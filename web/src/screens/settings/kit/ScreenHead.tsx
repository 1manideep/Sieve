// The head of a control screen (docs/design/final-flow.md, F5): a plain h1 at 400 weight and the screen's actions
// on the right, then (with `tryNow`) a link to the demo computer: the white "Try now" on Requests, Seen and Sources,
// a quiet blue text link, "Try on a real computer", on Settings. The rail with the screen names is MainLayout's, so
// there is no lead and no second title.
import type { ReactNode } from 'react';
import { LinkButton } from '@/components/Button/Button';
import { CONSOLE } from '@/copy/screens-controls';
import styles from './kit.module.css';

export interface ScreenHeadProps {
  title: string;
  actions?: ReactNode;
  /** The control screens end the row with a link to /try: true is the white "Try now"; 'quiet' is a ghost text link,
   *  "Try on a real computer", like How to install (Settings: someone there needs no loud Try now). First-run setup
   *  has neither. */
  tryNow?: boolean | 'quiet';
}

export function ScreenHead({ title, actions, tryNow = false }: ScreenHeadProps) {
  const quiet = tryNow === 'quiet';
  return (
    <div className={styles.head}>
      <h1 className={styles.title}>{title}</h1>
      {actions || tryNow ? (
        <div className={styles.headActions}>
          {actions}
          {tryNow ? (
            <LinkButton to="/try" variant={quiet ? 'ghost' : 'primary'} size="sm">
              {quiet ? CONSOLE.tryComputer : CONSOLE.tryNow}
            </LinkButton>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
