// The Ask home's question box (40 section 13.4): while the home fits the window the box sits at the bottom of it; on a
// shorter window the page scrolls and the box follows the chips, never on top of them. In a chat the follow-up pill
// stays at the bottom of the window while the conversation scrolls under it.
// /ask needs a Google session and this suite has no account, so the page signs in through the app's own session
// store: the dev server serves the app's modules, and importing one in the page gives the instance the app runs on.
// Nothing reaches Firebase: the receipts listener is a no-op and requests to the local emulators are aborted.
import { expect, test, type Locator, type Page } from '@playwright/test';
import { prepareStubs, type StubAvailability } from './fixtures/stubs';

interface Box { top: number; bottom: number }

/** Opens /ask, signed in, with a folder connected or with no source at all (the 'empty' notice). */
async function openAsk(page: Page, availability: StubAvailability, source: boolean): Promise<void> {
  await prepareStubs(page, { availability });
  await page.route(/^http:\/\/127\.0\.0\.1:(5001|8080|9000|9099)\//, (route) => route.abort());
  await page.goto('/');
  await page.evaluate(async (withSource) => {
    interface Store { setState(state: object): void }
    const load = (path: string): Promise<unknown> => import(path);
    const session = (await load('/src/state/session.ts')) as { whenAuthReady(): Promise<void>; useSession: Store };
    const { useReceipts } = (await load('/src/state/receipts.ts')) as { useReceipts: Store };
    const { openDb } = (await load('/src/index/index.ts')) as { openDb(kind: 'real'): { table(name: string): { put(row: object): Promise<unknown> } } };
    const { router } = (await load('/src/app/router.tsx')) as { router: { navigate(to: string): Promise<void> } };
    await session.whenAuthReady();
    useReceipts.setState({ start: () => () => undefined });
    session.useSession.setState({ status: 'ready', kind: 'google', user: { uid: 'e2e-owner', isAnonymous: false }, ownerConflict: false });
    if (withSource) await openDb('real').table('sources').put({ kind: 'folder', connected: true, paused: false, progress: { done: 10, total: 10 } });
    await router.navigate('/ask');
  }, source);
  await expect(page.getByRole('heading', { level: 1, name: 'Ask your own data. Only one line leaves.' })).toBeVisible();
}

const card = (page: Page) => page.locator('section[aria-label="Ask about your own data"]');
const lastChip = (page: Page) => page.getByText('Try:', { exact: true }).locator('..').getByRole('button').last();
/** The last row of the page: the dock with the prompt card on the home, the follow-up pill in a chat. */
const bottomRow = (page: Page) => page.locator('main > [data-phase] > :last-child');

async function box(target: Locator): Promise<Box> {
  return target.evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { top: r.top, bottom: r.bottom };
  });
}

/** True when the element is what the page shows at its centre (nothing paints over it there). */
async function onTop(target: Locator): Promise<boolean> {
  return target.evaluate((el) => {
    const r = el.getBoundingClientRect();
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return hit !== null && el.contains(hit);
  });
}

const scrollTo = (page: Page, at: 'top' | 'middle' | 'bottom') =>
  page.evaluate((where) => {
    const max = document.documentElement.scrollHeight - innerHeight;
    window.scrollTo(0, where === 'top' ? 0 : where === 'middle' ? max / 2 : max);
  }, at);

test.describe('Ask: the question box', () => {
  test('a home taller than the window scrolls, and the box follows the chips without covering them', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 600 });
    // No source and the model still to set up: two notices, the first visit of a new person.
    await openAsk(page, 'downloadable', false);
    await expect(page.getByText('Your private index is empty. Connect Gmail or a folder first.')).toBeVisible();
    await expect(card(page)).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollHeight > innerHeight)).toBe(true);
    for (const at of ['top', 'bottom'] as const) {
      await scrollTo(page, at);
      await expect(lastChip(page)).toBeInViewport();
      const chip = await box(lastChip(page));
      expect(chip.bottom, `the box starts below the last chip (${at} of the page)`).toBeLessThanOrEqual((await box(card(page))).top);
      expect(await onTop(lastChip(page)), `nothing covers the last chip (${at} of the page)`).toBe(true);
    }
  });

  test('a home that fits keeps the box at the bottom of the window', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await openAsk(page, 'available', true);
    await expect(card(page)).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(800);
    expect((await box(bottomRow(page))).bottom).toBeCloseTo(800, 0);
    expect((await box(lastChip(page))).bottom).toBeLessThanOrEqual((await box(card(page))).top);
  });

  test('in a chat the follow-up pill stays at the bottom of the window while the conversation scrolls', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 600 });
    await openAsk(page, 'available', true);
    await page.evaluate(async () => {
      const load = (path: string): Promise<unknown> => import(path);
      const { landlordReady } = (await load('/src/components/__fixtures__/proposals.ts')) as { landlordReady: { question: string; requestId: string } };
      const { useAskReal } = (await load('/src/state/ask.ts')) as { useAskReal: { setState(state: object): void } };
      useAskReal.setState({ asked: landlordReady.question, question: '', phase: 'ready', proposal: landlordReady, step: 'answer', requestId: landlordReady.requestId });
    });
    await expect(page.getByLabel('Ask a follow-up')).toBeVisible();
    await page.getByRole('button', { name: 'Details', exact: true }).click();   // the card makes the chat longer than the window
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBeGreaterThan(200);
    for (const at of ['top', 'middle', 'bottom'] as const) {
      await scrollTo(page, at);
      expect((await box(bottomRow(page))).bottom, `pinned at the ${at} of the chat`).toBeCloseTo(600, 0);
      await expect(page.getByLabel('Ask a follow-up')).toBeInViewport();
    }
  });
});
