// /how, "How Sieve works" (F4 in docs/design/final-flow.md): the hero with the statement and the demo video, then
// the white paper in one card with a sticky "On this page" rail beside it. Below 1040px the rail is hidden and a
// folded "On this page" list opens the paper instead. The words live in copy/screens-how.ts; this file lays them out.
// In-page links are router links, so ScrollRestoration scrolls to the section instead of undoing the jump.
// The section on tests shows four numbers; a button opens every test behind them.
import { useEffect, useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { env } from '@/app/env';
import { useDocumentTitle } from '@/app/useDocumentTitle';
import { Button, LinkButton } from '@/components/Button/Button';
import { HOW_COPY, HOW_SECTIONS, type HowBlock, type HowListItem, type HowMore, type HowTable } from '@/copy/screens-how';
import { PUBLIC_NAV, SCREENS, TITLES } from '@/copy/strings';
import { ArchitectureFigure, LadderFigure, RelayFigure, StepsFigure } from './figures';
import styles from './how.module.css';

/** The 20-second demo and its first frame, served from web/public/media (same origin, so the CSP allows them). */
export const HOW_VIDEO = { src: '/media/sieve-demo.mp4', poster: '/media/sieve-demo-first-frame.jpg' } as const;

const SECTION_IDS = HOW_SECTIONS.map((s) => s.id);

const FIGURES = { architecture: ArchitectureFigure, steps: StepsFigure, ladder: LadderFigure, relay: RelayFigure };

/** The section being read: the first one that crosses the band from 10% to 30% down the window. */
export function useActiveSection(ids: readonly string[]): string | undefined {
  const [active, setActive] = useState(ids[0]);
  useEffect(() => {
    if (!('IntersectionObserver' in window)) return;
    const seen = new Set<string>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) seen.add(entry.target.id);
          else seen.delete(entry.target.id);
        }
        const current = ids.find((id) => seen.has(id));
        if (current) setActive(current);
      },
      { rootMargin: '-10% 0px -70% 0px' },
    );
    for (const id of ids) {
      const section = document.getElementById(id);
      if (section) observer.observe(section);
    }
    return () => observer.disconnect();
  }, [ids]);
  return active;
}

/** The copy's **strong** and `code` marks as elements; the rest stays plain text. */
function Rich({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\*\*[^*]+\*\*|`[^`]+`)/).map((part, i) =>
        part.startsWith('**') ? (
          <strong key={i}>{part.slice(2, -2)}</strong>
        ) : part.startsWith('`') ? (
          <code key={i}>{part.slice(1, -1)}</code>
        ) : (
          part
        ),
      )}
    </>
  );
}

function List({ items, ordered }: { items: readonly HowListItem[]; ordered?: boolean }) {
  const Tag = ordered ? 'ol' : 'ul';
  return (
    <Tag>
      {items.map((item, i) => (
        <li key={i}>
          {typeof item === 'string' ? (
            <Rich text={item} />
          ) : (
            <>
              {item.text}
              <ul>
                {item.items.map((sub) => (
                  <li key={sub}>{sub}</li>
                ))}
              </ul>
            </>
          )}
        </li>
      ))}
    </Tag>
  );
}

function Table({ table }: { table: HowTable }) {
  return (
    <div className={styles.scroll}>
      <table>
        <caption>{table.caption}</caption>
        <thead>
          <tr>
            {table.head.map((head, i) => (
              <th key={i} scope="col">
                {head || <span className="visually-hidden">{HOW_COPY.number}</span>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row, r) => (
            <tr key={r}>
              {row.map((cell, c) => (
                <td key={c} className={table.head[c] ? undefined : styles.num}>
                  <Rich text={cell} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** A button that opens the blocks behind it, in place. They are not in the page until it is pressed. */
function More({ more }: { more: HowMore }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <>
      <Button variant="secondary" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
        {open ? more.hide : more.show}
      </Button>
      <div id={id} className={styles.more} hidden={!open}>
        {open ? more.blocks.map((block, i) => <Block key={i} block={block} />) : null}
      </div>
    </>
  );
}

function Block({ block }: { block: HowBlock }) {
  if ('p' in block) return <p><Rich text={block.p} /></p>;
  if ('h3' in block) return <h3>{block.h3}</h3>;
  if ('ul' in block) return <List items={block.ul} />;
  if ('ol' in block) return <List items={block.ol} ordered />;
  if ('table' in block) return <Table table={block.table} />;
  if ('note' in block) {
    return (
      <div className={styles.note}>
        <p><Rich text={block.note} /></p>
      </div>
    );
  }
  if ('figure' in block) {
    const Figure = FIGURES[block.figure];
    return <Figure />;
  }
  if ('stats' in block) {
    return (
      <ul className={styles.stats}>
        {block.stats.map((stat) => (
          <li key={stat.label}>
            <b>{stat.value}</b>
            {stat.label}
          </li>
        ))}
      </ul>
    );
  }
  if ('more' in block) return <More more={block.more} />;
  return (
    <div className={styles.next}>
      <LinkButton to="/try" variant="primary">
        {PUBLIC_NAV.tryComputer}
      </LinkButton>
      <LinkButton to={env.repoUrl} external variant="secondary">
        {HOW_COPY.source}
      </LinkButton>
    </div>
  );
}

/** The demo video with its caption. It never plays by itself: the poster holds the 16:9 place until it is pressed,
 *  and only the file's metadata loads before that. */
function DemoVideo() {
  const id = useId();
  return (
    <figure>
      <video
        className={styles.video}
        src={HOW_VIDEO.src}
        poster={HOW_VIDEO.poster}
        width={1920}
        height={1080}
        controls
        playsInline
        preload="metadata"
        aria-label={HOW_COPY.video.label}
        aria-describedby={id}
      />
      <figcaption id={id}>{HOW_COPY.video.caption}</figcaption>
    </figure>
  );
}

function Contents({ active }: { active?: string }) {
  return (
    <ol>
      {HOW_SECTIONS.map(({ id, title }) => (
        <li key={id}>
          <Link to={`#${id}`} aria-current={id === active ? 'location' : undefined}>
            {title}
          </Link>
        </li>
      ))}
    </ol>
  );
}

export function HowScreen() {
  const active = useActiveSection(SECTION_IDS);
  return (
    <div className={styles.page}>
      <div className={styles.hero}>
        <div>
          <h1>{SCREENS.how.heading}</h1>
          <p className={styles.lead}>{HOW_COPY.lead}</p>
          <p className={styles.status}>{HOW_COPY.status}</p>
        </div>
        <DemoVideo />
      </div>

      <div className={styles.frame}>
        <article className={styles.paper}>
          <details className={styles.toc}>
            <summary className={styles.label}>{HOW_COPY.onThisPage}</summary>
            <Contents />
          </details>
          {HOW_SECTIONS.map((section) => (
            <section key={section.id} id={section.id}>
              <h2>{section.title}</h2>
              {section.blocks.map((block, i) => (
                <Block key={i} block={block} />
              ))}
            </section>
          ))}
        </article>

        <nav className={styles.rail} aria-label={HOW_COPY.onThisPage}>
          <p className={styles.label}>{HOW_COPY.onThisPage}</p>
          <Contents active={active} />
        </nav>
      </div>
    </div>
  );
}

export function Component() {
  useDocumentTitle(TITLES.how);
  return <HowScreen />;
}
