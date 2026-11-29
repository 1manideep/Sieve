// ChatsMenu (Nov 29, 2026): one dropdown with the past chats of this kind, newest first: the first question, the date,
// and a small mark when Gemini answered in it. Choosing one opens it read only; each has Delete, and the list ends with
// "Clear chat history". Everything here reads and writes this computer's database only (state/chats.ts).
import { useEffect, useId, useRef, useState } from 'react';
import { clearChats, deleteChat, listChats, type ChatSummary } from '@/state/chats';
import type { DbKind } from '@/state/types';
import { CHATS_COPY, fill } from '@/copy/screens-main';
import type { AskStore } from '../AskResult/AskResult';
import { Icon } from '../icons';
import styles from './ChatsMenu.module.css';

const when = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });

export function ChatsMenu({ useAsk, kind }: { useAsk: AskStore; kind: DbKind }) {
  const [open, setOpen] = useState(false);
  const [chats, setChats] = useState<ChatSummary[] | null>(null);
  const [confirm, setConfirm] = useState(false);
  const panelId = useId();
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  const load = () => {
    listChats(kind).then(setChats, (error: unknown) => {
      console.error('chats not read', (error as { name?: string } | null)?.name ?? '');
      setChats([]);
    });
  };

  // Escape or a click outside closes the list.
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      button.current?.focus();
    };
    const onDown = (e: MouseEvent) => {
      if (root.current && !root.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onDown);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onDown);
    };
  }, [open]);

  const toggle = () => {
    if (!open) load();
    setConfirm(false);
    setOpen(!open);
  };

  const remove = (id: string) => {
    deleteChat(kind, id)
      .then(() => {
        useAsk.getState().forget(id);
        load();
      })
      .catch((error: unknown) => console.error(error));
  };

  const clear = () => {
    clearChats(kind)
      .then(() => {
        useAsk.getState().forget();
        setConfirm(false);
        load();
      })
      .catch((error: unknown) => console.error(error));
  };

  return (
    <div ref={root} className={styles.menu}>
      <button ref={button} type="button" className={styles.toggle} aria-expanded={open} aria-controls={panelId} onClick={toggle}>
        {CHATS_COPY.chats}
        <Icon name="chevron-down" size={16} />
      </button>
      <div id={panelId} className={styles.panel} hidden={!open}>
        {chats === null ? null : chats.length === 0 ? (
          <p className={styles.note}>{CHATS_COPY.empty}</p>
        ) : (
          <ul className={styles.list}>
            {chats.map((c) => (
              <li key={c.id} className={styles.row}>
                <button
                  type="button"
                  className={styles.open}
                  onClick={() => {
                    setOpen(false);
                    useAsk.getState().openChat(c.id).catch((error: unknown) => console.error(error));
                  }}
                >
                  <span className={styles.title} dir="auto">
                    {c.title}
                  </span>
                  <span className={styles.meta}>
                    {when.format(c.updatedAt)}
                    {c.gemini ? (
                      <span className={styles.gemini} title={CHATS_COPY.geminiLabel}>
                        {` · ${CHATS_COPY.gemini}`}
                      </span>
                    ) : null}
                  </span>
                </button>
                <button type="button" className={styles.delete} aria-label={fill(CHATS_COPY.deleteLabel, { title: c.title })} onClick={() => remove(c.id)}>
                  <Icon name="close" size={16} />
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className={styles.foot}>
          <p className={styles.note}>{CHATS_COPY.kept}</p>
          {chats && chats.length > 0 ? (
            confirm ? (
              <span className={styles.confirm}>
                {CHATS_COPY.clearConfirm}
                <button type="button" className={styles.link} onClick={clear}>
                  {CHATS_COPY.clearYes}
                </button>
                <button type="button" className={styles.link} onClick={() => setConfirm(false)}>
                  {CHATS_COPY.cancel}
                </button>
              </span>
            ) : (
              <button type="button" className={styles.link} onClick={() => setConfirm(true)}>
                {CHATS_COPY.clear}
              </button>
            )
          ) : null}
        </div>
      </div>
    </div>
  );
}
