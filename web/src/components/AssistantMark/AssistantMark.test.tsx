import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { AssistantMark } from './AssistantMark';
import { ASSISTANT_KINDS, assistantKindOf } from './assistants';

describe('assistantKindOf', () => {
  it('maps a connection name to its assistant, longer names first', () => {
    expect(assistantKindOf('Claude')).toBe('claude');
    expect(assistantKindOf('claude code on my mac')).toBe('claudeCode');
    expect(assistantKindOf('Claude-Code')).toBe('claudeCode');
    expect(assistantKindOf('Gemini')).toBe('gemini');
    expect(assistantKindOf('Gemini CLI')).toBe('geminiCli');
    expect(assistantKindOf('ChatGPT')).toBe('chatgpt');
    expect(assistantKindOf('OpenAI agent')).toBe('chatgpt');
    expect(assistantKindOf('Cursor')).toBe('cursor');
    expect(assistantKindOf('Notes helper')).toBe('other');
    expect(assistantKindOf(undefined)).toBe('other');
  });
});

describe('AssistantMark', () => {
  it('draws every kind, hidden from assistive tech, grey when not live', () => {
    for (const kind of ASSISTANT_KINDS) {
      const { container, unmount } = render(<AssistantMark kind={kind} live={kind === 'claude'} />);
      const disc = container.firstElementChild as HTMLElement;
      expect(disc.getAttribute('aria-hidden')).toBe('true');
      expect(disc.querySelector('path')).not.toBeNull();
      expect(disc.className.includes('dim')).toBe(kind !== 'claude');
      unmount();
    }
  });

  it('marks the command-line variants with a terminal badge', () => {
    const { container } = render(<AssistantMark kind="geminiCli" />);
    expect(container.querySelectorAll('svg')).toHaveLength(2);
  });

  it("draws Gemini's own mark: the spark as a mask over its blue, red, yellow and green, not the old gradient", () => {
    for (const kind of ['gemini', 'geminiCli'] as const) {
      const { container, unmount } = render(<AssistantMark kind={kind} size={44} />);
      const art = container.querySelector('svg') as SVGSVGElement;
      expect(art.getAttribute('viewBox')).toBe('0 0 296 298');
      expect(art.getAttribute('width')).toBe('44');
      expect(art.querySelector('mask path')?.getAttribute('d')).toMatch(/^M141\.201 4\.886/);
      const fills = new Set(Array.from(art.querySelectorAll('g[filter] > *')).map((el) => el.getAttribute('fill')));
      expect(fills).toEqual(new Set(['#3689FF', '#F6C013', '#FA4340', '#14BB69']));
      expect(container.querySelector('linearGradient')).toBeNull();
      expect(Array.from(container.querySelectorAll('[fill]')).map((el) => el.getAttribute('fill'))).not.toContain('#8E7CF8');
      unmount();
    }
  });

  it('gives every Gemini mark ids of its own, so several on one page each point at their own mask and blurs', () => {
    const { container } = render(
      <>
        <AssistantMark kind="gemini" size={24} />
        <AssistantMark kind="gemini" size={24} live={false} />
        <AssistantMark kind="geminiCli" size={44} />
      </>,
    );
    const marks = Array.from(container.children) as HTMLElement[];
    const ids = Array.from(container.querySelectorAll('[id]')).map((el) => el.id);
    expect(ids).toHaveLength(9);   // a mask and two blurs in each of the three
    expect(new Set(ids).size).toBe(ids.length);
    for (const mark of marks) {
      const refs = Array.from(mark.querySelectorAll('[mask], [filter]')).map((el) => /^url\(#(.+)\)$/.exec(el.getAttribute('mask') ?? el.getAttribute('filter') ?? '')?.[1]);
      expect(refs.length).toBeGreaterThan(0);
      for (const ref of refs) expect(mark.querySelector(`[id="${ref}"]`)).not.toBeNull();
    }
    // the grey state is the same class as every other mark's
    expect(marks[1].className.includes('dim')).toBe(true);
    expect(marks[0].className.includes('dim')).toBe(false);
  });
});
