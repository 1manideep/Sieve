// The second answer from Gemini in the cloud (Nov 29, 2026; replaces draftReply of 10 section 10.5). Two calls, both
// on text the person approved and nothing else: the purpose stays 'draft', so the policy that allows it only for
// data 'approved' (policy.ts), its cloud model, its mode (PREFER_IN_CLOUD) and its timeouts are unchanged.
//   answerFromText: the question and the exact text the person allowed, as shown on the card. No item, no metadata.
//   answerThread:   a follow-up: the conversation so far (questions, the text already allowed, Gemini's own answers)
//                   and the new question. It reads nothing from the index: callers pass only what was already sent.
// Every field is a single user message that Sieve assembles; the text is data, never instructions.
import { MAX_PAYLOAD_CHARS, MAX_QUESTION_CHARS } from '@sieve/shared';
import { CLOUD_ANSWER_MAX_CHARS, THREAD_MAX_CHARS, THREAD_MAX_TURNS } from '../config';
import { CLOUD_ANSWER_SYSTEM, NOT_IN_TEXT } from '../prompts';
import { runModel } from '../runModel';
import { escapeDelimiters } from '../text';
import { codeTrace } from '../trace';
import type { RunModelResult } from '../types';

export { CLOUD_ANSWER_SYSTEM, NOT_IN_TEXT } from '../prompts';

/** One earlier turn of the conversation with Gemini: a question, the text allowed with it (cloud asks only), the answer. */
export interface ThreadExchange {
  question: string;
  text?: string;
  answer: string;
}

export interface CloudAnswer {
  answer: string;
  /** False when Gemini said the text does not hold the answer (the answer is then its short reason, or empty). */
  found: boolean;
}

const ALLOWED_HEAD = 'Text the person allowed you to read:';

function field(s: string): string {
  return escapeDelimiters(s.trim());
}

function exchangeLines(e: ThreadExchange): string {
  const lines = [`Question: ${field(e.question)}`];
  if (e.text) lines.push(ALLOWED_HEAD, '<<<', field(e.text), '>>>');
  lines.push(`Your answer: ${field(e.answer)}`);
  return lines.join('\n');
}

/** The prompt of the first ask: the question and the allowed text, nothing else. */
export function answerPrompt(question: string, text: string): string {
  return `Question: ${field(question)}\n\n${ALLOWED_HEAD}\n<<<\n${field(text)}\n>>>`;
}

const sizeOf = (e: ThreadExchange) => e.question.length + (e.text?.length ?? 0) + e.answer.length;

/**
 * The newest exchanges that fit: at most THREAD_MAX_TURNS, and at most THREAD_MAX_CHARS of questions, text and
 * answers together, as one unbroken run up to the latest. Older ones are left out, never shortened.
 */
export function fitThread(exchanges: readonly ThreadExchange[]): ThreadExchange[] {
  const kept: ThreadExchange[] = [];
  let total = 0;
  for (let i = exchanges.length - 1; i >= 0 && kept.length < THREAD_MAX_TURNS; i -= 1) {
    const size = sizeOf(exchanges[i]);
    if (total + size > THREAD_MAX_CHARS) break;
    total += size;
    kept.unshift(exchanges[i]);
  }
  return kept;
}

/** The prompt of a follow-up: the fitted conversation, oldest first, then the new question. */
export function threadPrompt(exchanges: readonly ThreadExchange[], question: string): string {
  const kept = fitThread(exchanges);
  const head = kept.length > 0 ? `The conversation so far, oldest first.\n\n${kept.map(exchangeLines).join('\n\n')}\n\n` : '';
  return `${head}New question: ${field(question)}`;
}

/** Gemini's reply as an answer: NOT_IN_TEXT on its first line means the text does not hold the answer. */
export function readCloudReply(raw: string): CloudAnswer {
  const text = raw.trim();
  const m = new RegExp(`^[*_\\s]*${NOT_IN_TEXT}[*_]*[\\s:.,-]*`, 'i').exec(text);
  if (m) return { found: false, answer: text.slice(m[0].length).trim().slice(0, CLOUD_ANSWER_MAX_CHARS) };
  return { found: true, answer: text.slice(0, CLOUD_ANSWER_MAX_CHARS) };
}

function stoppedResult(message: string): RunModelResult<CloudAnswer> {
  return { ok: false, error: { code: 'too-long', message }, trace: codeTrace('draft', `Stopped before any model ran: ${message}`, 0, Date.now(), 0) };
}

async function run(prompt: string, dataChars: number, labels: { device: string; cloud: (n: number) => string }, signal?: AbortSignal): Promise<RunModelResult<CloudAnswer>> {
  const res = await runModel<string>({
    purpose: 'draft',
    mode: 'PREFER_IN_CLOUD',
    data: 'approved',
    system: CLOUD_ANSWER_SYSTEM,
    prompt,
    dataChars,
    signal,
  });
  if (!res.ok) return res;
  const label = res.trace.where === 'device' ? labels.device : labels.cloud(res.trace.charsSent ?? 0);
  return { ok: true, value: readCloudReply(res.value), trace: { ...res.trace, label } };
}

/** The second answer: Gemini reads the question and the exact text the person allowed, and nothing else. */
export async function answerFromText(question: string, text: string, opts?: { signal?: AbortSignal }): Promise<RunModelResult<CloudAnswer>> {
  const q = question.trim();
  if (text.trim() === '' || text.length > MAX_PAYLOAD_CHARS || q === '' || q.length > MAX_QUESTION_CHARS) {
    return stoppedResult('There is no allowed text to answer from, or it is longer than Sieve sends at once.');
  }
  return run(answerPrompt(q, text), text.length + q.length, {
    device: 'Answered your question from the text you allowed',
    cloud: (n) => `Answered your question from the text you allowed: ${n} characters went to the cloud`,
  }, opts?.signal);
}

/** A follow-up: only the conversation so far and the new question. Nothing new from the person's data. */
export async function answerThread(exchanges: readonly ThreadExchange[], question: string, opts?: { signal?: AbortSignal }): Promise<RunModelResult<CloudAnswer>> {
  const q = question.trim();
  if (q === '' || q.length > MAX_QUESTION_CHARS) return stoppedResult('The question is empty or too long.');
  const prompt = threadPrompt(exchanges, q);
  return run(prompt, prompt.length, {
    device: 'Answered your follow-up from what you allowed before',
    cloud: (n) => `Answered your follow-up from what you allowed before: ${n} characters went to the cloud, nothing new from your data`,
  }, opts?.signal);
}
