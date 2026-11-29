import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import type { TraceStep } from '@sieve/shared';
import { expectNoAxeViolations } from '@/test/axe';
import { traceSteps } from '../__fixtures__/proposals';
import { badgeFor, formatMs, TraceList } from './TraceList';

const steps: TraceStep[] = [
  traceSteps.retrieve(),
  traceSteps.ruleNever(),
  traceSteps.selectDevice('Re: Deposit for the apartment'),
  traceSteps.approve(),
  traceSteps.draft(69),
];

function rowOf(kind: string): HTMLElement {
  return document.querySelector(`li[data-kind="${kind}"]`) as HTMLElement;
}

describe('TraceList', () => {
  it('tags each step with its place in plain words: on this computer, or in the cloud', async () => {
    render(<main><TraceList steps={steps} /></main>);
    expect(within(rowOf('retrieve')).getByText('On this computer · plain code')).toBeInTheDocument();
    expect(within(rowOf('rule')).getByText('Your rules').closest('[data-tone]')).toHaveAttribute('data-tone', 'warn');
    expect(within(rowOf('select')).getByText('On this computer · Gemini Nano')).toBeInTheDocument();
    expect(within(rowOf('approve')).getByText('You')).toBeInTheDocument();
    expect(within(rowOf('draft')).getByText('Gemini in the cloud')).toBeInTheDocument();
    // The row's sentence is the step's own label, as recorded.
    expect(within(rowOf('select')).getByText('Picked "Re: Deposit for the apartment" and wrote the answer')).toBeInTheDocument();
    await expectNoAxeViolations();
  });

  it('colours rule rows red with neverRule, and adds "(sample data)" to cloud badges except the draft', () => {
    expect(badgeFor(traceSteps.ruleNever(), { neverRule: true }).tone).toBe('never');
    expect(badgeFor(traceSteps.selectCloud('x'), { sampleData: true }).text).toBe('Gemini in the cloud (sample data)');
    expect(badgeFor(traceSteps.draft(10), { sampleData: true }).text).toBe('Gemini in the cloud');
    expect(badgeFor(traceSteps.selectCloud('x'), { sampleData: true, nanoSettingUp: true }).text).toBe('Gemini in the cloud (sample data; Nano still setting up)');
  });

  it('a cloud step with no model call (Gmail\'s own search) is "In the cloud", not Gemini', () => {
    const gmail: TraceStep = { kind: 'retrieve', label: "Gmail's own search was asked too", where: 'cloud', ms: 0, charsSent: 12, at: 1 };
    expect(badgeFor(gmail)).toEqual({ tone: 'cloud', text: 'In the cloud' });
  });

  it('totals the characters that went to the cloud, or says nothing left this computer', async () => {
    const { rerender } = render(<main><TraceList steps={steps} /></main>);
    expect(screen.getByTestId('trace-total')).toHaveTextContent('69 characters went to the cloud');
    rerender(<main><TraceList steps={steps.slice(0, 3)} /></main>);
    expect(screen.getByTestId('trace-total')).toHaveTextContent('Nothing left this computer');
    rerender(<main><TraceList steps={[traceSteps.draft(1)]} /></main>);
    expect(screen.getByTestId('trace-total')).toHaveTextContent('1 character went to the cloud');
    await expectNoAxeViolations();
  });

  it('reveals the requested mode and what the SDK reported; plain code says so', async () => {
    render(<main><TraceList steps={steps} /></main>);
    const select = rowOf('select');
    const button = within(select).getByRole('button', { name: 'Details for this step' });
    expect(button).toHaveAttribute('aria-expanded', 'false');
    // Folded: the requested mode and the SDK's words stay out of sight until asked for.
    expect(within(select).getByText('Asked for: PREFER_ON_DEVICE')).not.toBeVisible();
    await userEvent.click(button);
    expect(button).toHaveAttribute('aria-expanded', 'true');
    expect(within(select).getByText('Asked for: PREFER_ON_DEVICE')).toBeVisible();
    expect(within(select).getByText('The Firebase SDK reported: on this device')).toBeVisible();
    expect(within(select).getByText('Model: gemini-nano')).toBeVisible();
    const draft = rowOf('draft');
    await userEvent.click(within(draft).getByRole('button', { name: 'Details for this step' }));
    expect(within(draft).getByText('The Firebase SDK reported: in the cloud')).toBeVisible();
    expect(within(draft).getByText('69 characters went to the cloud')).toBeVisible();
    const retrieve = rowOf('retrieve');
    await userEvent.click(within(retrieve).getByRole('button', { name: 'Details for this step' }));
    expect(within(retrieve).getByText('Plain code, no model')).toBeVisible();
    await expectNoAxeViolations();
  });

  it('collapses with the heading button and formats durations', async () => {
    render(<main><TraceList steps={steps} twoLane /></main>);
    expect(screen.getByRole('group', { name: 'Where each step ran' })).toBeInTheDocument();
    const toggle = screen.getByRole('button', { name: 'What happened, step by step' });
    await userEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(formatMs(12)).toBe('12 ms');
    expect(formatMs(9400)).toBe('9.4 s');
  });
});
