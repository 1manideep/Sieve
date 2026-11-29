// Environment and every constant of the AI layer (10 sections 4.2 and 4.3). The only file that reads AI env variables.
import type { Priority, Purpose } from './types';

export const CLOUD_MODEL_DRAFT = import.meta.env.VITE_CLOUD_MODEL_DRAFT || 'gemini-3.8-flash';
export const CLOUD_MODEL_FALLBACK = import.meta.env.VITE_CLOUD_MODEL_FALLBACK || 'gemini-3.5-flash-lite';
export const DEVICE_MODEL_NAME = 'gemini-nano';              // TraceStep.model for on-device runs

/** App Check settings, read by init.ts. */
export function appCheckEnv(): { siteKey: string; debugToken: string; production: boolean } {
  return {
    siteKey: (import.meta.env.VITE_RECAPTCHA_ENTERPRISE_SITE_KEY ?? '').trim(),
    debugToken: (import.meta.env.VITE_APPCHECK_DEBUG_TOKEN ?? '').trim(),
    production: import.meta.env.PROD === true,
  };
}

export const CHARS_PER_TOKEN = 3;                            // conservative estimate (Gemini docs say about 4 for English)
export const IMAGE_TOKENS_ESTIMATE = 1500;                   // per image; the spike may lower it
export const RETRY_RESERVE_TOKENS = 60;                      // room for the retry reminder
export const SELECT_TARGET_TOKENS = 2500;                    // soft target for the question-time prompt (latency)
// Measured on the on-device model (Nov 21, 2026): among lookalike items it picked the right one 19 of 20 times with 5
// passages and 16 of 20 with 7, while search holds the right item in its best 5 nearly as often as in its best 7
// (90% and 93% on the seed set with 1,974 distractors). Fewer passages, better answers.
export const SELECT_MAX_PASSAGES = 5;
/** The candidates kept before they are put in order (the latest first, an exact number's items only): VECTOR_K + KEYWORD_SAFETY_K. The best SELECT_MAX_PASSAGES of them are read. */
export const CANDIDATE_POOL = 7;
// A passage is the chunk that matched plus the sentences around it, shared out evenly over the passages. Reading
// everything is no way out: five long emails read 2,000 characters each made a 9,000-character prompt that took the
// on-device model 23 s (Nov 21, 2026), against 4 s at 6,000.
export const PASSAGE_CONTEXT_CHARS = 600;                    // extra sentences around a chunk, each side, when the budget allows
export const PASSAGE_MAX_CHARS = 1600;
export const PASSAGE_MIN_CHARS = 400;
export const PASSAGE_WINDOW_CHARS = 1000;                    // bestWindow size when no vector chunk is known (10.3)
export const PASSAGE_SNAP_CHARS = 200;                       // how far a core may move to reach a sentence boundary
export const ANSWER_MAX_CHARS = 300;
export const EXCERPT_MAX_CHARS = 600;
export const CAPTION_MAX_CHARS = 200;
export const CLOUD_ANSWER_MAX_CHARS = 1200;                  // a cloud answer kept for the screen and the next follow-up
// A follow-up resends the conversation so far (questions, text already allowed, Gemini's answers), newest first until
// either cap: at most 8 earlier turns and 12,000 characters, so a long thread never grows without limit. The largest
// single turn (8,000 characters of text, a 500-character question and an answer) always fits.
export const THREAD_MAX_TURNS = 8;
export const THREAD_MAX_CHARS = 12000;
export const CLOUD_PROMPT_MAX_CHARS = 60000;

export const LABEL_BATCH_SIZE = 10;                          // measured 6 to 9 s per 10
export const LABEL_RETRY_BATCH_SIZE = 5;                     // low-confidence re-runs
export const LABEL_FROM_CHARS = 80;
export const LABEL_TITLE_CHARS = 140;
export const LABEL_PREVIEW_CHARS = 160;

export const IMAGE_MAX_EDGE_PX = 1024;
export const IMAGE_JPEG_QUALITY = 0.85;

export const AVAILABILITY_MAX_AGE_MS = 5000;
export const CONSENT_MAX_AGE_MS = 10 * 60 * 1000;            // real data: a consent covers the request that asked for it
export const BACKGROUND_RESUME_DELAY_MS = 1500;              // background waits this long after the last foreground call
export const MAX_BASE_SESSIONS = 7;                            // one per system prompt in use (7 since the search-words task)
export const SAMPLE_QUOTA_RETRY_MS = 2000;                   // 70 R-PLAT-16: one retry for sample-data select on quota

/** Delays that unit tests may shorten. Production code reads them from here, never the constants directly. */
export const TIMING = {
  backgroundResumeDelayMs: BACKGROUND_RESUME_DELAY_MS,
  sampleQuotaRetryMs: SAMPLE_QUOTA_RETRY_MS,
};

export const TIMEOUT_MS: Record<Purpose, number> = {
  'select-answer': 45000, 'verify-answer': 30000, 'yes-no': 15000, 'search-words': 6000, label: 60000, caption: 60000, draft: 30000, 'injection-check': 30000, 'pii-check': 30000,
};
export const MAX_OUTPUT_TOKENS: Record<Purpose, number> = {
  'select-answer': 256, 'verify-answer': 128, 'yes-no': 32, 'search-words': 96, label: 1200, caption: 128, draft: 600, 'injection-check': 256, 'pii-check': 1024,
};
export const DEFAULT_PRIORITY: Record<Purpose, Priority> = {
  'select-answer': 'foreground', 'verify-answer': 'foreground', 'yes-no': 'foreground', 'search-words': 'foreground', draft: 'foreground', caption: 'background', label: 'background',
  'injection-check': 'background', 'pii-check': 'background',
};

export const TEXT_CREATE_OPTIONS = {
  expectedInputs: [{ type: 'text', languages: ['en'] }],
  expectedOutputs: [{ type: 'text', languages: ['en'] }],
} as const;
export const IMAGE_CREATE_OPTIONS = {
  expectedInputs: [{ type: 'text', languages: ['en'] }, { type: 'image' }],
  expectedOutputs: [{ type: 'text', languages: ['en'] }],
} as const;
