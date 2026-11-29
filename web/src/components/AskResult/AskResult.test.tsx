// AskResult as a chat (Nov 29, 2026): the answer with one meta line and its actions; Details with the second-answer
// choice (in place of the draft gate) and "What happened" as a progress bar; Gemini's answer under Nano's; follow-ups,
// "Look on this computer", earlier turns and a saved chat, read only.
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { StepOption } from '@sieve/shared';
import { createAskStore } from '@/state/ask';
import { useRecords } from '@/state/records';
import { expectNoAxeViolations } from '@/test/axe';
import { bankAskFirst, DEPOSIT_ANSWER, DEPOSIT_EXCERPT, healthBlocked, landlordReady, noMatch, parcelInjection, traceSteps, uploadNeedsConsent } from '../__fixtures__/proposals';
import { AskResult, nanoMeta } from './AskResult';

vi.mock('@/index', () => ({ openDb: () => ({}), getRecord: async () => undefined }));

const compose = (o: StepOption[]) => o.map((x) => x.text).join('\n\n');
const useAsk = createAskStore('playground');
const Q = landlordReady.question;
const CHARS = DEPOSIT_EXCERPT.length + Q.length;

function renderResult(opts: { online?: boolean; detailsOpen?: boolean; onSeeReceipts?: () => void } = {}) {
  return render(
    <MemoryRouter>
      <main>
        <AskResult
          useAsk={useAsk}
          variant="playground"
          dbKind="playground"
          compose={compose}
          online={opts.online ?? true}
          onSeeReceipts={opts.onSeeReceipts ?? vi.fn()}
          idle={<p>Pick a question</p>}
          sampleData
          detailsOpen={opts.detailsOpen ?? true}
        />
      </main>
    </MemoryRouter>,
  );
}

const ready = (extra: Partial<ReturnType<typeof useAsk.getState>> = {}) =>
  act(() => {
    useAsk.setState({ phase: 'ready', requestId: 'r1', asked: Q, proposal: landlordReady, step: 'excerpt', ...extra });
  });

const cloudDone = {
  phase: 'done' as const,
  outcome: { kind: 'shared' as const, receiptId: 'rc1', chars: CHARS, step: 'excerpt' as const, itemCount: 1 },
  cloud: { answer: 'Your landlord confirmed the $1,200 deposit on March 3.', found: true, where: 'cloud' as const, chars: CHARS },
  extraTrace: [traceSteps.approve(), traceSteps.draft(CHARS)],
  allowedChars: [CHARS],
};

beforeEach(() => {
  useRecords.setState({ ensure: vi.fn(async () => undefined) });
});
afterEach(() => {
  act(() => useAsk.getState().reset());
});

describe('AskResult', () => {
  it('idle: the idle hint', async () => {
    renderResult();
    expect(screen.getByText('Pick a question')).toBeInTheDocument();
    await expectNoAxeViolations();
  });

  it('preparing: the live steps and the streamed answer under Details; Stop stops', async () => {
    const stop = vi.fn();
    act(() => {
      useAsk.setState({
        phase: 'preparing', requestId: 'r1', asked: Q, stop,
        liveSteps: [{ id: 'r1:1', kind: 'retrieve', label: 'Searching this device…', where: 'code', status: 'running', startedAt: Date.now() }],
        answerPreview: 'Your deposit',
      });
    });
    renderResult();
    expect(screen.getAllByText('Searching this device…').length).toBeGreaterThan(0);
    expect(screen.getByTestId('streamed-answer').textContent).toBe('Your deposit');
    await userEvent.click(screen.getByRole('button', { name: 'Stop' }));
    expect(stop).toHaveBeenCalledOnce();
    await expectNoAxeViolations();
  });

  it('the answer: one meta line (who, where, from which item), then Copy, Open the email and Details', async () => {
    ready();
    renderResult({ detailsOpen: false });
    expect(screen.getByText(Q)).toBeInTheDocument();
    expect(screen.getByTestId('answer-headline').textContent).toBe(DEPOSIT_ANSWER);
    expect(screen.getByTestId('answer-meta')).toHaveTextContent('Gemini Nano · this computer · from "Re: Deposit for the apartment"');
    expect(screen.getByTestId('answer-meta').querySelector('[data-place]')).toHaveAttribute('data-place', 'nano');
    expect(screen.getByRole('button', { name: 'Copy' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Open the email' })).toBeInTheDocument();
    expect(screen.queryByText(/^Searched/)).toBeNull();   // folded into the meta line and the Open action
    const details = screen.getByRole('button', { name: 'Details' });
    expect(details).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByTestId('cloud-choice')).toBeNull();
    await userEvent.click(details);
    expect(screen.getByTestId('cloud-choice')).toBeInTheDocument();
    await expectNoAxeViolations();
  });

  it('meta lines say where the answer was written: Nano here, the cloud on sample data, or the cloud with your OK', () => {
    expect(nanoMeta('device', 'A', true)).toBe('Gemini Nano · this computer · from "A"');
    expect(nanoMeta('cloud', 'A', true)).toBe('Gemini in the cloud · sample data · from "A"');
    expect(nanoMeta('cloud', 'A', false)).toBe('Gemini in the cloud · with your OK · from "A"');
  });

  it('the second-answer choice: one select ("It reads"), the exact text with its count, the warnings, Ask Gemini and No thanks', async () => {
    const askGemini = vi.fn(async () => {
      useAsk.setState(cloudDone);
    });
    ready({ askGemini });
    renderResult();
    const choice = screen.getByTestId('cloud-choice');
    expect(within(choice).getByRole('heading', { level: 2, name: 'Second answer from Gemini in the cloud?' })).toBeInTheDocument();
    const select = within(choice).getByRole('combobox', { name: 'It reads' });
    expect(select).toHaveValue('excerpt');
    expect(within(select).getAllByRole('option').map((o) => o.textContent)).toEqual([
      "only Nano's answer",
      'the lines with the answer',
      'the whole email, details hidden',
    ]);
    expect(within(choice).getByTestId('outgoing-text').textContent).toBe(DEPOSIT_EXCERPT);
    expect(within(choice).getByTestId('outgoing-count')).toHaveTextContent(`${CHARS} characters with your question`);
    expect(within(choice).getByText('Personal details hidden')).toBeInTheDocument();
    // nothing between the exact text and its buttons: the related items come after them
    const buttons = within(choice).getByRole('button', { name: 'Ask Gemini' });
    expect(buttons.compareDocumentPosition(within(choice).getByRole('button', { name: 'Might also matter (2)' }))).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    // text only: no icon on Ask Gemini, no instruction field, no draft
    const ask = within(choice).getByRole('button', { name: 'Ask Gemini' });
    expect(ask.querySelector('svg')).toBeNull();
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(within(choice).getByRole('button', { name: 'No thanks' })).toBeInTheDocument();
    await userEvent.selectOptions(select, 'answer');
    expect(useAsk.getState().step).toBe('answer');
    act(() => useAsk.setState({ step: 'excerpt' }));
    await expectNoAxeViolations();
    await userEvent.click(within(choice).getByRole('button', { name: 'Ask Gemini' }));
    expect(askGemini).toHaveBeenCalledOnce();
    // Gemini's answer right under Nano's, with its yellow meta line; the choice gives way to "again" and the receipt
    const cloud = await screen.findByTestId('cloud-answer');
    expect(cloud).toHaveTextContent('Your landlord confirmed the $1,200 deposit on March 3.');
    expect(within(cloud).getByTestId('answer-meta')).toHaveTextContent(`Gemini in the cloud · read ${CHARS} characters you allowed`);
    expect(within(cloud).getByTestId('answer-meta').querySelector('[data-place]')).toHaveAttribute('data-place', 'cloud');
    expect(screen.getByTestId('answer-headline').compareDocumentPosition(cloud)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    // the whole choice gives way to one line: "Ask Gemini again with more or less" and the receipt
    expect(screen.queryByTestId('cloud-choice')).toBeNull();
    expect(screen.queryByRole('combobox', { name: 'It reads' })).toBeNull();
    expect(screen.queryByTestId('outgoing-text')).toBeNull();
    expect(screen.queryByText('Personal details hidden')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Might also matter (2)' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Ask Gemini' })).toBeNull();
    expect(screen.getByTestId('cloud-after')).toHaveTextContent(/^Ask Gemini again with more or less·receipt saved$/);
    expect(screen.getByTestId('steps-summary')).toHaveTextContent(`${CHARS} characters went to the cloud`);
    await expectNoAxeViolations();
  });

  it('Ask Gemini again brings the choice back; receipt saved opens the receipts', async () => {
    const askGeminiAgain = vi.fn(() => useAsk.setState({ phase: 'ready', cloud: undefined, outcome: undefined }));
    const onSeeReceipts = vi.fn();
    ready({ ...cloudDone, askGeminiAgain });
    renderResult({ onSeeReceipts });
    await userEvent.click(screen.getByRole('button', { name: 'receipt saved, open it in What has AI seen?' }));
    expect(onSeeReceipts).toHaveBeenCalledOnce();
    await userEvent.click(screen.getByRole('button', { name: 'Ask Gemini again with more or less' }));
    expect(askGeminiAgain).toHaveBeenCalledOnce();
    expect(screen.getByRole('button', { name: 'Ask Gemini' })).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'It reads' })).toBeInTheDocument();
    expect(screen.getByTestId('outgoing-text')).toBeInTheDocument();
  });

  it('a "Money asks first" warning is the last line before Ask Gemini; a hidden instruction is named', () => {
    ready({ proposal: bankAskFirst });
    const { unmount } = renderResult();
    const warnings = [...document.querySelectorAll('[data-warning]')];
    expect(warnings.at(-1)).toHaveTextContent('Money asks first');
    expect(warnings.at(-1)!.compareDocumentPosition(screen.getByRole('button', { name: 'Ask Gemini' }))).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    unmount();
    ready({ proposal: parcelInjection });
    renderResult();
    expect(screen.getByText('Possible instruction aimed at an AI')).toBeInTheDocument();
    expect(screen.getByText('Hidden text removed before any model read it')).toBeInTheDocument();
  });

  it('offline: Ask Gemini stays focusable but blocked, with its reason', () => {
    ready();
    renderResult({ online: false });
    const ask = screen.getByRole('button', { name: 'Ask Gemini' });
    expect(ask).toHaveAttribute('aria-disabled', 'true');
    expect(ask).toHaveAccessibleDescription("You're offline. Asking Gemini needs a connection.");
  });

  it('No thanks keeps it on this computer', async () => {
    const keepLocal = vi.fn(() => useAsk.setState({ phase: 'done', outcome: { kind: 'kept-local' } }));
    ready({ keepLocal });
    renderResult();
    await userEvent.click(screen.getByRole('button', { name: 'No thanks' }));
    expect(keepLocal).toHaveBeenCalledOnce();
    expect(await screen.findByText('Kept on this computer. Nothing was shared.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Ask Gemini' })).toBeNull();
    expect(screen.queryByTestId('cloud-choice')).toBeNull();
  });

  it('a failed cloud answer: its error and Try again (no second receipt: retryCloud)', async () => {
    const retryCloud = vi.fn(async () => undefined);
    ready({ ...cloudDone, cloud: undefined, cloudError: 'Gemini in the cloud is busy right now. Try again in a minute.', retryCloud });
    renderResult();
    expect(screen.getByRole('alert')).toHaveTextContent('Gemini in the cloud is busy right now.');
    expect(screen.queryByTestId('cloud-choice')).toBeNull();
    expect(screen.getByRole('button', { name: 'receipt saved, open it in What has AI seen?' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(retryCloud).toHaveBeenCalledOnce();
  });

  it('error: "Sieve took too long" under Details, and Try again under the reply asks again', async () => {
    const ask = vi.fn(async () => undefined);
    act(() => {
      useAsk.setState({ phase: 'error', asked: Q, error: 'Sieve took too long on this device. Nothing was shared.', ask });
    });
    renderResult();
    expect(screen.getByRole('heading', { name: 'Sieve took too long' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(ask).toHaveBeenCalledWith(Q);
    await expectNoAxeViolations();
  });

  it.each([
    [noMatch, 'Nothing on this device matched.', 'Nothing on this device matched'],
    [healthBlocked, 'Health is never shared.', 'Health is never shared'],
  ])('any other outcome: one sentence, and under Details its panel and the steps (%#)', async (proposal, sentence, title) => {
    ready({ proposal });
    renderResult();
    expect(screen.getByText(sentence)).toBeInTheDocument();
    expect(screen.getByText(title, { exact: true })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'What happened' })).toBeInTheDocument();
    expect(screen.queryByTestId('cloud-choice')).toBeNull();
    expect(screen.queryByRole('button', { name: /^Open the/ })).toBeNull();
    await expectNoAxeViolations();
  });

  it('a consent question: the sentence, its two buttons under it, and the consent panel under Details', async () => {
    const allowCloudFor = vi.fn(async () => undefined);
    ready({ proposal: uploadNeedsConsent, allowCloudFor });
    renderResult();
    expect(screen.getByRole('heading', { name: 'Allow the cloud model to read this item?' })).toBeInTheDocument();
    await userEvent.click(screen.getAllByRole('button', { name: 'Allow the cloud for this file' })[0]);
    expect(allowCloudFor).toHaveBeenCalledWith('upload:upload-1');
  });

  it('"Answer with: Gemini" opens the details at the cloud choice, with focus on it', () => {
    ready({ cloudFirst: true });
    renderResult({ detailsOpen: false });
    expect(screen.getByRole('heading', { name: 'Second answer from Gemini in the cloud?' })).toHaveFocus();
  });

  it('follow-ups: Gemini is answering, an answer with its meta line, and "Look on this computer" when the text does not say', async () => {
    const lookHere = vi.fn(async () => undefined);
    ready({
      ...cloudDone,
      lookHere,
      followUps: [
        { id: 'f1', question: 'When do I get it back?', status: 'done', answer: 'Within 30 days of move-out.', found: true, where: 'cloud' },
        { id: 'f2', question: 'Is there a pet fee?', status: 'done', answer: '', found: false, where: 'cloud' },
        { id: 'f3', question: 'And the keys?', status: 'asking' },
      ],
    });
    renderResult();
    const [one, two, three] = screen.getAllByTestId('follow-up');
    expect(one).toHaveTextContent('Within 30 days of move-out.');
    expect(within(one).getByTestId('answer-meta')).toHaveTextContent('Gemini in the cloud · nothing new from your data');
    expect(within(one).queryByRole('button', { name: 'Look on this computer' })).toBeNull();
    expect(two).toHaveTextContent("The text you allowed doesn't say.");
    expect(three).toHaveTextContent('Gemini is answering in the cloud…');
    // once the chat went on, the second answer can no longer be replaced: the line keeps only the receipt
    expect(screen.queryByRole('button', { name: 'Ask Gemini again with more or less' })).toBeNull();
    expect(screen.getByTestId('cloud-after')).toHaveTextContent(/^receipt saved$/);
    await userEvent.click(within(two).getByRole('button', { name: 'Look on this computer' }));
    expect(lookHere).toHaveBeenCalledWith('Is there a pet fee?');
    await expectNoAxeViolations();
  });

  it('earlier turns stay above the question, read only, with their own meta lines', () => {
    ready({
      turns: [
        { kind: 'nano', question: 'First?', answer: 'First answer.', title: 'An email', where: 'device', cloud: { answer: 'Cloud first.', found: true, where: 'cloud', chars: 80 } },
        { kind: 'gemini', question: 'And?', answer: 'And answer.', found: true, where: 'cloud' },
      ],
    });
    renderResult({ detailsOpen: false });
    const metas = screen.getAllByTestId('answer-meta').map((m) => m.textContent);
    expect(metas).toEqual([
      'Gemini Nano · this computer · from "An email"',
      'Gemini in the cloud · read 80 characters you allowed',
      'Gemini in the cloud · nothing new from your data',
      'Gemini Nano · this computer · from "Re: Deposit for the apartment"',
    ]);
    expect(screen.getByText('First?').compareDocumentPosition(screen.getByText(Q))).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it('a saved chat opens read only: its turns and no actions', async () => {
    act(() => {
      useAsk.setState({
        opened: { id: 'c1', title: 'Old?', createdAt: 1, updatedAt: Date.UTC(2026, 10, 28, 15), gemini: true, turns: [{ kind: 'nano', question: 'Old?', answer: 'Old answer.', title: 'An email', where: 'device' }] },
      });
    });
    renderResult();
    expect(screen.getByTestId('saved-chat')).toHaveTextContent(/^Saved chat · read only · Nov 28/);
    expect(screen.getByText('Old answer.')).toBeInTheDocument();
    expect(screen.queryByRole('button')).toBeNull();
    await expectNoAxeViolations();
  });
});
