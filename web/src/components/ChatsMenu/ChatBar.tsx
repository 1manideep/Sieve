// ChatBar (Nov 29, 2026): the slim row at the top of Ask and the Playground's Ask tab: "Chats" (one dropdown with the
// past chats) and "New chat". The menu loads with a dynamic import on first render, so the history code is in its own
// chunk, out of the first load and out of the after-sign-in budget.
import { lazy, Suspense } from 'react';
import { useShallow } from 'zustand/shallow';
import type { DbKind } from '@/state/types';
import { CHATS_COPY } from '@/copy/screens-main';
import type { AskStore } from '../AskResult/AskResult';
import { Button } from '../Button/Button';
import styles from './ChatsMenu.module.css';

const ChatsMenu = lazy(() => import('./ChatsMenu').then((m) => ({ default: m.ChatsMenu })));

export interface ChatBarProps {
  useAsk: AskStore;
  kind: DbKind;
  /** Called when "New chat" is pressed (the screen puts focus back in the question box once the home shows). */
  onNewChat?(): void;
}

export function ChatBar({ useAsk, kind, onNewChat }: ChatBarProps) {
  const { live, approving } = useAsk(useShallow((s) => ({ live: s.phase !== 'idle' || s.turns.length > 0 || s.opened !== undefined, approving: s.approving })));
  return (
    <div className={styles.bar}>
      <Suspense fallback={null}>
        <ChatsMenu useAsk={useAsk} kind={kind} />
      </Suspense>
      {live ? (
        <Button
          variant="ghost"
          size="sm"
          aria-disabled={approving || undefined}
          onClick={() => {
            if (approving) return;
            onNewChat?.();
            useAsk.getState().newChat().catch((error: unknown) => console.error(error));
          }}
        >
          {CHATS_COPY.newChat}
        </Button>
      ) : null}
    </div>
  );
}
