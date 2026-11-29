// The golden path in the Playground (40 sections 12 and 19.2; acceptance AT-1 to AT-4). Nov 29, 2026: the answer,
// then a second answer from Gemini in the cloud on the text the person allows (in place of the draft).
import { expect, test } from '@playwright/test';
import { DEPOSIT_ANSWER, fakeCloudAnswer } from './fixtures/fakeModel';
import { ASK_GEMINI, LANDLORD, LANDLORD_OTHER_SENTENCE, askChip, chip, openPlayground, openTrace, result, tabTo, traceRow } from './fixtures/helpers';
import { cloudCalls, prepareStubs, seamCalls } from './fixtures/stubs';

test.describe('Playground golden path', () => {
  test('on-device model ready: answer on the device, a second answer from Gemini in the cloud, one receipt', async ({ page }) => {
    const { forbidden, errors } = await prepareStubs(page, { availability: 'available' });
    await openPlayground(page, errors);
    await expect(page.getByRole('button', { name: 'Use your own data' })).toBeVisible();

    await chip(page, LANDLORD).click();
    // A running trace row appears before the result.
    await expect(page.getByTestId('preparing-card').locator('[data-status="running"]').first()).toBeVisible();
    await expect(result(page)).toBeVisible({ timeout: 45_000 });

    // The answer, and its one meta line: Gemini Nano on this computer, from the item.
    await expect(page.getByTestId('answer-headline')).toHaveText(DEPOSIT_ANSWER);
    await expect(page.getByTestId('answer-meta').first()).toHaveText('Gemini Nano · this computer · from "Re: Deposit for the apartment"');
    // The second-answer choice starts at the lines with the answer, and shows them exactly, with the count.
    const reads = page.getByRole('combobox', { name: 'It reads' });
    await expect(reads).toHaveValue('excerpt');
    const excerpt = (await page.getByTestId('outgoing-text').textContent()) ?? '';
    expect(excerpt).toContain('$1,200');
    expect(excerpt).not.toContain(LANDLORD_OTHER_SENTENCE);
    const chars = excerpt.length + LANDLORD.length;
    await expect(page.getByTestId('outgoing-count')).toHaveText(`${chars} characters with your question`);
    expect(await cloudCalls(page)).toHaveLength(0);
    await expect(page.getByTestId('steps-summary')).toHaveText(/ · nothing left this computer$/);

    await page.getByRole('button', { name: ASK_GEMINI }).click();
    const cloud = page.getByTestId('cloud-answer');
    await expect(cloud).toContainText(fakeCloudAnswer(excerpt));
    await expect(cloud.getByTestId('answer-meta')).toHaveText(`Gemini in the cloud · read ${chars} characters you allowed`);
    // the whole choice gives way to one line, and asking again brings it back
    await expect(page.getByRole('button', { name: 'Ask Gemini again with more or less' })).toBeVisible();
    await expect(page.getByTestId('cloud-choice')).toHaveCount(0);
    await expect(reads).toHaveCount(0);
    await expect(page.getByTestId('steps-summary')).toHaveText(new RegExp(` · ${chars} characters went to the cloud$`));

    // Every step, where it ran as the SDK reported it.
    await openTrace(page);
    await expect(traceRow(page, 'select')).toContainText('This computer · Gemini Nano');
    await expect(page.locator('li[data-kind="draft"][data-where="cloud"]')).toContainText('Gemini in the cloud');
    await expect(page.locator('li[data-kind="draft"][data-where="cloud"]')).toContainText(`Answered your question from the text you allowed: ${chars} characters went to the cloud`);
    await expect(page.locator('li[data-kind="retrieve"] span[dir="auto"]').filter({ hasText: /^Found / })).toHaveText(/^Found \d+ likely match(es)? by meaning/);
    await expect(traceRow(page, 'answer').locator('span[dir="auto"]')).toHaveText('Checked the answer: the item answers the question');
    await expect(traceRow(page, 'select')).toContainText('Asked for: PREFER_ON_DEVICE');
    await expect(traceRow(page, 'select')).toContainText('The Firebase SDK reported: on this device');
    const sentences = await page.locator('li[data-kind] span[dir="auto"]').allTextContents();
    expect(sentences.filter((t) => /this device|\d+ ms\b/.test(t))).toEqual([]);

    // Exactly one cloud call: the question and the allowed lines, nothing else from the email.
    const sent = await cloudCalls(page);
    expect(sent.map((c) => [c.purpose, c.mode, c.data])).toEqual([['draft', 'PREFER_IN_CLOUD', 'approved']]);
    expect(sent[0].prompt).toContain(excerpt);
    expect(sent[0].prompt).toContain(LANDLORD);
    expect(sent[0].prompt).not.toContain(LANDLORD_OTHER_SENTENCE);

    // Every model call of the visit (11 section 10.7): loading and indexing the sample data make none; the question
    // makes one search-words (other words for the search, from the question alone), one select-answer, one
    // verify-answer on the chosen item (10 section 12.3 step 12b), then one injection-check and one pii-check on the
    // text that would leave, all on the device; then the one cloud answer.
    const calls = await seamCalls(page);
    expect(calls.map((c) => c.purpose)).toEqual(['search-words', 'select-answer', 'verify-answer', 'injection-check', 'pii-check', 'draft']);
    expect(calls[0]).toMatchObject({ recordIds: [], sdkReported: 'on_device' });
    expect(calls[2]).toMatchObject({ recordIds: ['playground:pg-mail-02'], data: 'sample', sdkReported: 'on_device' });
    for (const c of calls.slice(3, 5)) {
      expect(c).toMatchObject({ recordIds: ['playground:pg-mail-02'], data: 'sample', sdkReported: 'on_device' });
      expect(c.prompt).toContain('$1,200');
    }
    await expect(page.locator('li[data-kind="injection"][data-where="device"]').getByText('No hidden instructions in the text to share')).toBeVisible();
    await expect(page.locator('li[data-kind="pii"][data-where="device"]').getByText('No more personal details in the text to share')).toBeVisible();

    await page.getByRole('tab', { name: 'What has AI seen? (1)' }).click();
    await expect(page.getByTestId('receipt-what')).toHaveText('Excerpt from "Re: Deposit for the apartment"');
    expect(forbidden).toEqual([]);
  });

  test('simulated no model: the reading step runs in the cloud on sample data, labelled', async ({ page }) => {
    const { errors } = await prepareStubs(page, { availability: 'available' });
    await openPlayground(page, errors);
    await page.getByRole('radio', { name: 'Not available (simulate)' }).click();
    await expect(page.getByText('Simulated: no on-device model')).toBeVisible();
    await askChip(page, LANDLORD);
    await expect(page.getByTestId('answer-meta').first()).toHaveText('Gemini in the cloud · sample data · from "Re: Deposit for the apartment"');
    await openTrace(page);
    await expect(traceRow(page, 'select')).toContainText('Gemini in the cloud (sample data)');
    // The warning's title, in the choice right above Ask Gemini.
    await expect(page.getByText('Sample data ran in the cloud', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: ASK_GEMINI }).click();
    await expect(page.getByTestId('cloud-answer')).toContainText('Cloud answer: ');
    // Without the on-device model the share-time injection check of sample data runs in the cloud (as the ingest check
    // did before); the personal details check never leaves the device, so it is skipped.
    const cloud = (await cloudCalls(page)).map((c) => c.purpose);
    expect(cloud).toEqual(expect.arrayContaining(['select-answer', 'injection-check', 'draft']));
    expect(cloud).not.toContain('pii-check');
    expect((await seamCalls(page)).some((c) => c.purpose === 'pii-check')).toBe(false);
  });

  test('a second ask of the same text reuses the share-time check: no new injection or pii call', async ({ page }) => {
    const { errors } = await prepareStubs(page, { availability: 'available' });
    await openPlayground(page, errors);
    await askChip(page, LANDLORD);
    const count = async (purpose: string) => (await seamCalls(page)).filter((c) => c.purpose === purpose).length;
    expect([await count('select-answer'), await count('verify-answer'), await count('injection-check'), await count('pii-check')]).toEqual([1, 1, 1, 1]);
    const field = page.getByLabel('Ask the Playground');
    await field.fill(LANDLORD);
    await field.press('Enter');
    await expect.poll(() => count('select-answer'), { timeout: 45_000 }).toBe(2);
    await expect(page.getByRole('button', { name: ASK_GEMINI }).last()).toBeVisible({ timeout: 45_000 });
    expect([await count('verify-answer'), await count('injection-check'), await count('pii-check')]).toEqual([2, 1, 1]);
    await openTrace(page);
    await expect(page.getByText('This exact text was checked before: no hidden instructions').first()).toBeVisible();
  });

  test('no model in this Chrome: the toggle says so and the golden path completes through the cloud', async ({ page }) => {
    const { errors } = await prepareStubs(page, { availability: 'unavailable' });
    await openPlayground(page, errors);
    const option = page.getByRole('radio', { name: 'Not in this Chrome' });
    await expect(option).toHaveAttribute('aria-disabled', 'true');
    await expect(page.getByText(/No on-device model in this Chrome\. Sample files run in the cloud and are labelled\./)).toBeVisible();
    await askChip(page, LANDLORD);
    await page.getByRole('combobox', { name: 'It reads' }).selectOption('answer');
    await expect(page.getByTestId('outgoing-text')).toHaveText(DEPOSIT_ANSWER);
    await page.getByRole('button', { name: ASK_GEMINI }).click();
    await expect(page.getByTestId('cloud-answer')).toContainText(fakeCloudAnswer(DEPOSIT_ANSWER));
  });

  test('keyboard only: chip, what Gemini reads, Ask Gemini', async ({ page }) => {
    const { errors } = await prepareStubs(page, { availability: 'available' });
    await openPlayground(page, errors);
    await tabTo(page, chip(page, LANDLORD));
    await page.keyboard.press('Enter');
    await expect(result(page)).toBeVisible({ timeout: 45_000 });
    const reads = page.getByRole('combobox', { name: 'It reads' });
    await tabTo(page, reads);
    // A closed select takes type-to-select from the keyboard ("o" for "only Nano's answer"); the arrows open its list.
    await page.keyboard.type('o');
    await expect(reads).toHaveValue('answer');
    await expect(page.getByTestId('outgoing-text')).toHaveText(DEPOSIT_ANSWER);
    await tabTo(page, page.getByRole('button', { name: ASK_GEMINI }));
    await page.keyboard.press('Enter');
    // Nano's answer was what Gemini could read, so the seam's answer repeats it (60 section 3.9.1).
    await expect(page.getByTestId('cloud-answer')).toContainText(fakeCloudAnswer(DEPOSIT_ANSWER));
  });
});
