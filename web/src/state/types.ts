// Shared view types (40 section 9.0).
import type { GrantMeta, Receipt, RelayRequest, TraceKind, TraceStep, Where } from '@sieve/shared';

export type DbKind = 'real' | 'playground';
export interface RelayRequestView extends Omit<RelayRequest, 'createdAt' | 'claimedAt' | 'answeredAt' | 'collectedAt' | 'expireAt'> {
  id: string;
  createdAt: number; claimedAt?: number; answeredAt?: number; collectedAt?: number; expireAt: number;   // epoch ms
  questionRemoved?: { invisible: number; bidi: number; tagText: string[]; html: boolean };   // 70 R-IN-03, R-IN-04
}
export type ReceiptView = Receipt;          // createdAt converted to ms on read
export interface GrantView extends Omit<GrantMeta, 'createdAt' | 'expiresAt' | 'revokedAt' | 'lastUsedAt'> {
  id: string; createdAt: number; expiresAt: number; revokedAt?: number; lastUsedAt?: number;
  state: 'active' | 'expiring' | 'expired' | 'revoked';       // expiring: within 3 days
}
export interface DeviceView { id: string; label: string; isHomeBase: boolean; hasPush: boolean; updatedAt: number; isThisDevice: boolean }

/** One line of the live trace while a pipeline runs (from CR-3 onProgress). */
export interface LiveStep {
  id: string;
  kind: TraceKind;
  label: string;                // the pipeline's running label, e.g. "Reading 3 emails with the on-device model…"
  where: Where;
  status: 'running' | 'done';
  startedAt: number;
  step?: TraceStep;             // set when done; its label replaces the running label
}

/**
 * One turn of a chat as the chat history keeps it (Nov 29, 2026): what the screen showed, nothing more. 'nano' is a
 * question answered on this computer (with the second answer from Gemini, when the person asked for one); 'gemini' is
 * a follow-up Gemini answered from what was allowed before. The text that was allowed is never kept here.
 */
export interface ChatTurn {
  kind: 'nano' | 'gemini';
  question: string;
  /** Nano's answer, or the one sentence of any other outcome; for 'gemini', Gemini's answer. */
  answer: string;
  /** 'nano': the item the answer came from. */
  title?: string;
  /** Where the answer was written, as the trace recorded it. */
  where?: Where;
  /** 'nano' in the cloud: sample data (the Playground) rather than the person's own, allowed item. */
  sample?: boolean;
  /** 'nano': the second answer, from Gemini, and the characters the person allowed for it. */
  cloud?: { answer: string; found: boolean; where: Where; chars: number };
  /** 'gemini': false when the text allowed before did not hold the answer. */
  found?: boolean;
}

/** A saved chat (the `chats` store of the database of its kind). Only on this computer. */
export interface StoredChat {
  id: string;
  /** The first question. */
  title: string;
  createdAt: number;
  updatedAt: number;
  /** Gemini in the cloud answered at least once in this chat. */
  gemini: boolean;
  turns: ChatTurn[];
}
