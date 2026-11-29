// "What happened" as a progress bar (Nov 29, 2026): the stage grouping, the colours, the honesty rules (a stage never
// mixes places, every step lands in one stage, times are the recorded ones) and the full list for every step.
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import type { TraceStep } from '@sieve/shared';
import { expectNoAxeViolations } from '@/test/axe';
import { traceSteps } from '../__fixtures__/proposals';
import { StepBar, summaryLine } from './StepBar';
import { defaultStage, isEarlier, questionMs, stagesOf } from './stages';

const AT = Date.UTC(2026, 10, 17, 15, 0, 0);
const step = (kind: TraceStep['kind'], where: TraceStep['where'], label: string, ms: number, extra: Partial<TraceStep> = {}): TraceStep => ({ kind, where, label, ms, at: AT, ...extra });

/** The Playground's trace in the order the pipeline writes it (Nano ready, seeded sample data). */
const PLAYGROUND: TraceStep[] = [
  step('retrieve', 'device', 'Thought of 2 other words the item may use, and searched for them too', 300, { model: 'gemini-nano', sdkReported: 'on_device' }),
  step('retrieve', 'code', 'Found 5 likely matches by meaning and by matching words', 27),
  step('select', 'device', 'Picked "Re: Deposit for the apartment" and wrote the answer', 9400, { model: 'gemini-nano', sdkReported: 'on_device', modeRequested: 'PREFER_ON_DEVICE' }),
  step('answer', 'device', 'Checked the answer: the item answers the question', 1100, { model: 'gemini-nano', sdkReported: 'on_device' }),
  step('clean', 'code', 'Removed hidden text from this item when Sieve indexed it', 0),
  step('label', 'code', 'Sorted as Home when the sample data was made', 0),
  step('injection', 'code', 'Checked for instructions aimed at an AI when the sample data was made: none found', 0),
  step('pii', 'code', 'Masked 3 personal details', 3),
  step('injection', 'device', 'No hidden instructions in the text to share', 800, { model: 'gemini-nano', sdkReported: 'on_device' }),
  step('pii', 'device', 'No more personal details in the text to share', 900, { model: 'gemini-nano', sdkReported: 'on_device' }),
];

describe('stagesOf: the stages of a trace', () => {
  it('groups the steps into a few stages, coloured by where each ran, with the index-time steps first', () => {
    const stages = stagesOf(PLAYGROUND);
    expect(stages.map((s) => [s.label, s.tone, s.ms])).toEqual([
      ['Indexed', 'code', 0],
      ['Words', 'nano', 300],
      ['Searched', 'code', 27],
      ['Answered', 'nano', 9400],
      ['Checked', 'nano', 1100],
      ['Cleaned', 'code', 3],
      ['Screened', 'nano', 1700],
    ]);
    // every step is in exactly one stage
    expect(stages.flatMap((s) => s.steps)).toHaveLength(PLAYGROUND.length);
    expect(new Set(stages.flatMap((s) => s.steps))).toEqual(new Set(PLAYGROUND));
    // a stage's sentence is its steps' own sentences
    expect(stages[0].sentence).toBe('Removed hidden text from this item when Sieve indexed it. Sorted as Home when the sample data was made. Checked for instructions aimed at an AI when the sample data was made: none found.');
    expect(stages[0].earlier).toBe(true);
    expect(stages.find((s) => s.label === 'Answered')?.where).toBe('This computer · Gemini Nano');
    expect(stages.find((s) => s.label === 'Searched')?.where).toBe('This computer · plain code');
  });

  it('never colours a stage as one place when its steps ran in different places: it splits', () => {
    const mixed = [
      step('pii', 'code', 'Masked 1 personal detail', 2),
      step('pii', 'device', 'No more personal details in the text to share', 500, { model: 'gemini-nano', sdkReported: 'on_device' }),
      step('pii', 'cloud', 'Checked in the cloud', 400, { model: 'gemini-flash', sdkReported: 'in_cloud' }),
    ];
    const stages = stagesOf(mixed);
    expect(stages.map((s) => [s.label, s.tone])).toEqual([['Cleaned', 'code'], ['Screened', 'nano'], ['Screened', 'cloud']]);
    for (const s of stagesOf([...PLAYGROUND, ...mixed])) expect(new Set(s.steps.map((x) => x.where)).size).toBe(1);
  });

  it('a cloud answer: "You allowed" in white with the characters, then Gemini in yellow; each ask its own pair', () => {
    const trace = [...PLAYGROUND, traceSteps.approve('You let Gemini read the lines with the answer and your question: 115 characters, nothing else.'), traceSteps.draft(115), traceSteps.approve(), traceSteps.draft(90), traceSteps.draft(300)];
    const stages = stagesOf(trace, { allowed: [115, 90] });
    expect(stages.slice(-5).map((s) => [s.label, s.tone, s.allowed])).toEqual([
      ['You allowed', 'you', 115],
      ['Gemini', 'cloud', undefined],
      ['You allowed', 'you', 90],
      ['Gemini', 'cloud', undefined],
      ['Gemini', 'cloud', undefined],
    ]);
    expect(defaultStage(stages)).toBe(stages.length - 1);
    expect(stages.at(-1)?.where).toBe('Gemini in the cloud');
  });

  it('sample data in the cloud says so; Gmail search is the cloud but not Gemini; a cloud answer that ran here is blue', () => {
    const select = step('select', 'cloud', 'Picked "x" and wrote the answer', 1800, { model: 'gemini-flash-lite', sdkReported: 'in_cloud' });
    expect(stagesOf([select], { sampleData: true })[0]).toMatchObject({ tone: 'cloud', where: 'Gemini in the cloud (sample data)' });
    expect(stagesOf([step('retrieve', 'cloud', "Also asked Gmail's own search", 0, { charsSent: 20 })])[0]).toMatchObject({ label: 'Gmail', tone: 'cloud', where: 'In the cloud' });
    expect(stagesOf([step('draft', 'device', 'Answered your question from the text you allowed', 900, { sdkReported: 'on_device', model: 'gemini-nano' })])[0]).toMatchObject({ label: 'Gemini', tone: 'nano' });
  });

  it('the time of the question leaves out what ran when the item was indexed; the default stage is the answer', () => {
    expect(isEarlier(PLAYGROUND[5])).toBe(true);
    expect(isEarlier(PLAYGROUND[2])).toBe(false);
    const indexed = [...PLAYGROUND, step('label', 'device', 'Sorted as Home when Sieve indexed it', 6000, { sdkReported: 'on_device' })];
    expect(questionMs(indexed)).toBe(300 + 27 + 9400 + 1100 + 3 + 800 + 900);
    const stages = stagesOf(indexed);
    expect(stages[defaultStage(stages)].label).toBe('Answered');
    expect(summaryLine(PLAYGROUND)).toBe('12.5 s · nothing left this computer');
    expect(summaryLine([...PLAYGROUND, traceSteps.approve(), traceSteps.draft(115)])).toBe('13.9 s · 115 characters went to the cloud');
  });
});

describe('StepBar', () => {
  it('one dot per stage with its label and time; pressing one shows its sentence; Show all steps lists every step', async () => {
    render(<main><StepBar steps={[...PLAYGROUND, traceSteps.approve(), traceSteps.draft(115)]} allowed={[115]} /></main>);
    expect(screen.getByRole('heading', { level: 2, name: 'What happened' })).toBeInTheDocument();
    expect(screen.getByTestId('steps-summary')).toHaveTextContent('13.9 s · 115 characters went to the cloud');
    const dots = screen.getAllByRole('button', { pressed: false }).concat(screen.getAllByRole('button', { pressed: true }));
    expect(dots.length).toBe(9);
    // after a cloud answer, Gemini's stage shows first
    const gemini = screen.getByRole('button', { pressed: true });
    expect(gemini).toHaveTextContent('Gemini');
    expect(screen.getByTestId('step-sentence')).toHaveTextContent('Gemini in the cloud');
    expect(screen.getByRole('button', { name: /^You allowed 115 chars/ })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /^Answered/ }));
    expect(screen.getByTestId('step-sentence')).toHaveTextContent('This computer · Gemini Nano Picked "Re: Deposit for the apartment" and wrote the answer.');
    const toggle = screen.getByRole('button', { name: 'Show all steps' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(document.getElementById(toggle.getAttribute('aria-controls') ?? '')).not.toBeVisible();
    await userEvent.click(toggle);
    expect(toggle).toHaveAccessibleName('Hide all steps');
    const list = screen.getByRole('list', { name: 'Every step' });
    const rows = within(list).getAllByRole('listitem');
    expect(rows).toHaveLength(PLAYGROUND.length + 2);
    // each row: where it ran as the SDK reported it, and the technical facts behind it
    const select = list.querySelector('li[data-kind="select"][data-where="device"]') as HTMLElement;
    expect(select).toHaveTextContent('This computer · Gemini Nano');
    expect(select).toHaveTextContent('Asked for: PREFER_ON_DEVICE');
    expect(select).toHaveTextContent('The Firebase SDK reported: on this device');
    expect(list.querySelector('li[data-kind="draft"][data-where="cloud"]')).toHaveTextContent('115 characters went to the cloud');
    await expectNoAxeViolations();
  });

  it('shows nothing for an empty trace', () => {
    const { container } = render(<StepBar steps={[]} />);
    expect(container).toBeEmptyDOMElement();
  });
});
