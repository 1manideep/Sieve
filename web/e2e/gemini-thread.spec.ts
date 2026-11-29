// Going on with Gemini, and the chat history (Nov 29, 2026), through the Playground's real pipeline and the e2e model
// seam: the answer, Ask Gemini, a follow-up that sends only the conversation so far, "Look on this computer" when the
// text does not say, New chat, and a saved chat reopened from the history, read only.
import { expect, test } from '@playwright/test';
import { fakeCloudAnswer, fakeFollowUp } from './fixtures/fakeModel';
import { ASK_GEMINI, LANDLORD, LANDLORD_OTHER_SENTENCE, askChip, openPlayground } from './fixtures/helpers';
import { cloudCalls, prepareStubs, seamCalls } from './fixtures/stubs';

test.describe('Gemini follow-ups and chat history', () => {
  test('answer, Ask Gemini, a follow-up, Look on this computer, New chat, then reopen it from the history', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'desktop project only');
    const { forbidden, errors } = await prepareStubs(page, { availability: 'available' });
    await openPlayground(page, errors);
    await askChip(page, LANDLORD);
    const excerpt = (await page.getByTestId('outgoing-text').textContent()) ?? '';
    const answerWith = page.getByRole('combobox', { name: 'Answer with' });
    await expect(answerWith).toHaveValue('nano');

    // The second answer, from the allowed lines.
    await page.getByRole('button', { name: ASK_GEMINI }).click();
    await expect(page.getByTestId('cloud-answer')).toContainText(fakeCloudAnswer(excerpt));
    // After a cloud ask, the bar answers with Gemini.
    await expect(answerWith).toHaveValue('cloud');

    // A follow-up: no search, nothing new read; only the conversation so far goes, and no second receipt.
    const before = (await seamCalls(page)).length;
    const field = page.getByLabel('Ask the Playground');
    await field.fill('When do I get it back?');
    await field.press('Enter');
    const followUp = page.getByTestId('follow-up').last();
    await expect(followUp).toContainText(fakeFollowUp('When do I get it back?'));
    await expect(followUp.getByTestId('answer-meta')).toHaveText('Gemini in the cloud · nothing new from your data');
    const after = (await seamCalls(page)).slice(before);
    expect(after.map((c) => [c.purpose, c.data, c.sdkReported, c.recordIds.length])).toEqual([['draft', 'approved', 'in_cloud', 0]]);
    expect(after[0].prompt).toContain(excerpt);
    expect(after[0].prompt).toContain(LANDLORD);
    expect(after[0].prompt).toContain('New question: When do I get it back?');
    // The rest of the email (the planted sentence the answer never needed) is on this computer only.
    for (const c of await cloudCalls(page)) expect(c.prompt).not.toContain(LANDLORD_OTHER_SENTENCE);
    await expect(page.getByRole('tab', { name: 'What has AI seen? (1)' })).toBeVisible();
    // once the chat went on, the second answer can no longer be swapped
    await expect(page.getByRole('button', { name: 'Ask Gemini again with more or less' })).toHaveCount(0);

    // The text does not say: "Look on this computer" runs the question through Nano and ends at the same choice.
    await page.evaluate(() => {
      const w = window as unknown as { __sieveE2E: { faults: Record<string, string[]> } };
      w.__sieveE2E.faults.draft = ['answer:NOT_IN_TEXT\nThe text you allowed does not mention a pet fee.'];
    });
    await field.fill('Is there a pet fee?');
    await field.press('Enter');
    await expect(page.getByTestId('follow-up').last()).toContainText('The text you allowed does not mention a pet fee.');
    const selects = (await seamCalls(page)).filter((c) => c.purpose === 'select-answer').length;
    await page.getByRole('button', { name: 'Look on this computer' }).click();
    await expect.poll(async () => (await seamCalls(page)).filter((c) => c.purpose === 'select-answer').length, { timeout: 45_000 }).toBe(selects + 1);
    await expect(page.getByRole('heading', { name: 'Second answer from Gemini in the cloud?' })).toBeFocused({ timeout: 45_000 });
    // nothing new left before the person asks Gemini again
    await expect(page.getByRole('tab', { name: 'What has AI seen? (1)' })).toBeVisible();
    // the earlier turns stay above
    await expect(page.getByText(fakeFollowUp('When do I get it back?'))).toBeVisible();

    // New chat saves this one to the history and starts over.
    await page.getByRole('button', { name: 'New chat' }).click();
    await expect(page.getByText('Try asking')).toBeVisible();
    await page.getByRole('button', { name: 'Chats' }).click();
    await expect(page.getByText('Saved only on this computer.')).toBeVisible();
    const saved = page.getByRole('button', { name: /^What did my landlord say about the deposit\? .* · Gemini$/ });
    await expect(saved).toBeVisible();
    await saved.click();
    await expect(page.getByTestId('saved-chat')).toContainText('Saved chat · read only');
    await expect(page.getByTestId('cloud-answer').first()).toContainText(fakeCloudAnswer(excerpt));
    await expect(page.getByText(fakeFollowUp('When do I get it back?'))).toBeVisible();
    await expect(page.getByRole('button', { name: ASK_GEMINI })).toHaveCount(0);

    // Asking from a saved chat starts a new one, on this computer first.
    await expect(answerWith).toHaveValue('nano');
    expect(forbidden).toEqual([]);
  });
});
