// The stages of "What happened" (Nov 29, 2026): the trace steps of one question, grouped into a few readable stages
// for the progress bar. Pure, so the grouping and the colours are tested on their own.
// Honesty rules: a stage never mixes places (a run of steps is split wherever the place changes), every step lands in
// exactly one stage, a stage's time is the sum of its steps' times as recorded, and its sentence is the steps' own
// sentences. Where a step ran comes from the trace (the SDK's report for model calls), never from the stage.
import type { TraceStep } from '@sieve/shared';
import { STEPS_COPY, TRACE_COPY } from '@/copy/screens-main';

/** blue: Gemini Nano on this computer; grey: plain code on this computer; white: you; yellow: the cloud. */
export type StageTone = 'nano' | 'code' | 'you' | 'cloud';

export interface Stage {
  /** Stable within one trace: the index of its first step. */
  key: string;
  label: string;
  tone: StageTone;
  /** "This computer · Gemini Nano" and so on: the place, in the trace's own words. */
  where: string;
  steps: TraceStep[];
  ms: number;
  /** The steps' sentences, joined. */
  sentence: string;
  /** An approval: the characters the person allowed (shown in place of a time). */
  allowed?: number;
  /** The steps ran when the item was indexed, before this question. */
  earlier: boolean;
}

/** Index-time steps say so in their sentence (pipeline/copy.ts WHERE_PHRASE and privacy/trace.ts). */
const EARLIER = /when (?:Sieve indexed it|the sample data was made|this item was indexed)/;

export function isEarlier(step: TraceStep): boolean {
  return step.kind === 'label' || EARLIER.test(step.label);
}

export function toneOf(step: TraceStep): StageTone {
  if (step.kind === 'approve') return 'you';
  if (step.where === 'device') return 'nano';
  if (step.where === 'cloud') return 'cloud';
  return 'code';
}

/** The place of a step in plain words; a cloud step with no model call (Gmail's own search) is not Gemini. */
export function whereOf(step: TraceStep, sampleData = false, nanoSettingUp = false): string {
  const tone = toneOf(step);
  if (tone === 'you') return TRACE_COPY.badgeYou;
  if (tone === 'nano') return STEPS_COPY.whereNano;
  if (tone === 'code') return STEPS_COPY.whereCode;
  const name = step.model || step.sdkReported ? TRACE_COPY.badgeCloud : TRACE_COPY.badgeCloudPlain;
  if (!sampleData || step.kind === 'draft') return name;
  return name + (nanoSettingUp ? TRACE_COPY.settingUpSuffix : TRACE_COPY.sampleSuffix);
}

function labelOf(step: TraceStep): string {
  const L = STEPS_COPY.stage;
  if (isEarlier(step)) return L.indexed;
  switch (step.kind) {
    case 'retrieve':
      if (step.where === 'device') return L.words;
      if (step.where === 'cloud') return L.gmail;
      return L.searched;
    case 'rule':
      return L.searched;
    case 'select':
    case 'caption':
      return L.answered;
    case 'answer':
      return L.checked;
    case 'excerpt':
    case 'clean':
      return L.cleaned;
    case 'pii':
    case 'injection':
      // plain code masks and cleans; a model reading the text that would leave screens it
      return step.where === 'code' ? L.cleaned : L.screened;
    case 'approve':
      return L.you;
    case 'draft':
      return L.gemini;
    case 'deliver':
      return L.sent;
    default:
      return L.cleaned;
  }
}

function sentenceOf(steps: TraceStep[]): string {
  return steps
    .map((s) => s.label.trim())
    .filter(Boolean)
    .map((t) => (/[.!?…]$/.test(t) ? t : `${t}.`))
    .join(' ');
}

/**
 * The stages, in order: the steps that ran when the item was indexed first (they happened before the question), then
 * the question's own steps as they ran. Neighbours with the same label and place merge; an approval and each Gemini
 * call stay a stage of their own. `allowed` gives the characters of each approval, in order.
 */
export function stagesOf(trace: readonly TraceStep[], opts: { allowed?: readonly number[]; sampleData?: boolean; nanoSettingUp?: boolean } = {}): Stage[] {
  const ordered = [...trace.map((s, i) => ({ s, i })).filter((x) => isEarlier(x.s)), ...trace.map((s, i) => ({ s, i })).filter((x) => !isEarlier(x.s))];
  const out: Stage[] = [];
  let approvals = 0;
  for (const { s, i } of ordered) {
    const label = labelOf(s);
    const tone = toneOf(s);
    const where = whereOf(s, opts.sampleData, opts.nanoSettingUp);
    const last = out[out.length - 1];
    const alone = s.kind === 'approve' || s.kind === 'draft';
    if (last && !alone && last.label === label && last.tone === tone && last.where === where && last.steps[0].kind !== 'approve' && last.steps[0].kind !== 'draft') {
      last.steps.push(s);
      last.ms += Math.max(0, s.ms);
      continue;
    }
    const stage: Stage = { key: String(i), label, tone, where, steps: [s], ms: Math.max(0, s.ms), sentence: '', earlier: isEarlier(s) };
    if (s.kind === 'approve') {
      const n = opts.allowed?.[approvals];
      if (n !== undefined) stage.allowed = n;
      approvals += 1;
    }
    out.push(stage);
  }
  for (const stage of out) stage.sentence = sentenceOf(stage.steps);
  return out;
}

/** The time of this question: every step but those that ran when the item was indexed. */
export function questionMs(trace: readonly TraceStep[]): number {
  return trace.reduce((sum, s) => (isEarlier(s) ? sum : sum + Math.max(0, s.ms)), 0);
}

/** The stage shown first: the latest Gemini answer once there is one, else Nano's answer, else the last stage. */
export function defaultStage(stages: readonly Stage[]): number {
  for (let i = stages.length - 1; i >= 0; i -= 1) if (stages[i].steps[0].kind === 'draft') return i;
  const answered = stages.findIndex((s) => s.steps.some((x) => x.kind === 'select'));
  return answered >= 0 ? answered : Math.max(0, stages.length - 1);
}
