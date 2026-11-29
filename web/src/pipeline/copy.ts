// Every trace label, running label and warning message of the pipeline (10 sections 12.6 and 12.7, 70 R-MDL-07,
// R-IN-18, 01 section 11.8). Plain English, short sentences, no em dashes. Nov 29: the step sentences say what
// happened in everyday words. The row's tag already says where a step ran ("On this computer · plain code", "Gemini in
// the cloud") and its own column the time, so a sentence names neither unless it is a fact of its own (the sample
// data, your OK for the cloud, what went to Google).
import type { Category, Candidate, IndexRecord, ItemKind, LadderStep, Warning } from '@sieve/shared';
import { countNoun } from '@/ai';

export const STEP_LABEL: Record<LadderStep, string> = { answer: 'answer only', excerpt: 'excerpt', full: 'full item' };

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** "email", "photo", "file" or "item" for one record. */
export function kindNoun(kind: ItemKind): string {
  return kind === 'email' ? 'email' : kind === 'photo' ? 'photo' : kind === 'document' ? 'file' : 'item';
}

/** How search found its matches, in the words of "Found 3 likely matches by meaning and by matching words". */
const METHOD_NAMES: [Candidate['matchedBy'], string][] = [
  ['vector', 'by meaning'],
  ['keyword', 'by matching words'],
  ['caption', 'in photo descriptions'],
  ['gmail-search', "with Gmail's own search"],
];

/** "a", "a and b", "a, b and c". */
const listOf = (items: string[]) => (items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);

export const RUNNING = {
  words: 'Thinking of other words for the search…',
  // Nov 23: the running labels say in plain words what the person waits for (40 section 12.4)
  retrieve: 'Searching your mail and files on this computer…',
  fresh: 'Checking the item is still there…',
  verify: 'Checking the answer against the item…',
  yesNo: 'Reading the answer as yes or no…',
  pii: 'Masking personal details on this computer…',
  // 11 section 10.7: Gemini Nano reads the text that would leave, once per text (cached on the item)
  injectionCheck: 'Checking for hidden instructions…',
  piiCheck: 'Checking for personal details…',
  draft: 'Drafting in the cloud from the approved text…',
  selectDevice: (records: Pick<IndexRecord, 'kind'>[]) => `Reading ${countNoun(records)} with Gemini Nano on this computer…`,
  selectCloudSample: (records: Pick<IndexRecord, 'kind'>[]) => {
    const [n, ...rest] = countNoun(records).split(' ');
    return `Reading ${n} sample ${rest.join(' ')} with Gemini in the cloud…`;
  },
  selectCloudOwn: (records: Pick<IndexRecord, 'kind'>[]) => `Reading ${countNoun(records)} with Gemini in the cloud, as you allowed…`,
};

export const LABELS = {
  // The time is the row's own column, so the sentence leaves it out.
  retrieveFound(candidates: Candidate[]): string {
    if (candidates.length === 0) return 'Found nothing that matches';
    const used = new Set(candidates.map((c) => c.matchedBy));
    const methods = listOf(METHOD_NAMES.filter(([m]) => used.has(m)).map(([, name]) => name));
    return `Found ${candidates.length} likely ${candidates.length === 1 ? 'match' : 'matches'} ${methods}`;
  },
  gmailSearch: "Also asked Gmail's own search, so your search words went to Google, as with any Gmail search",
  spellingFixed: (corrected: string) => `Fixed the spelling and searched for "${corrected}"`,
  ambiguousDate: (text: string, as: string) => `Read "${text}" as ${as}. It could mean another date, so check the result.`,
  // The rule lines of one search share a row, joined with "; ", so each starts with its count.
  ruleNever: (category: Category, n: number) =>
    `${plural(n, `${category} item`, `${category} items`)} held back before any model read ${n === 1 ? 'it' : 'them'}, because ${category} is never shared`,
  ruleGrant: (n: number, aiName: string) => `${plural(n, 'item', 'items')} left out, because ${aiName} may not ask about ${n === 1 ? 'it' : 'them'}`,
  ruleBlocked: (n: number, aiName: string) => `${plural(n, 'item', 'items')} left out, because you blocked ${n === 1 ? 'it' : 'them'} for ${aiName}`,
  ruleSource: (n: number, aiName: string) =>
    n === 1 ? `1 item left out, because it comes from a source ${aiName} may not use` : `${n} items left out, because they come from sources ${aiName} may not use`,
  ruleStale: (n: number) => (n === 1 ? '1 search entry skipped, because its item is gone' : `${n} search entries skipped, because their items are gone`),
  ruleSecret: (n: number) =>
    `${plural(n, 'item', 'items')} with a verification code or a sign-in link held back before any model read ${n === 1 ? 'it' : 'them'}, because those are never shared`,
  asksSecretCode: 'This asks for a verification or sign-in code. Sieve never shares one, so no model read anything',
  aboutOnly: (left: number) => `Left out ${left === 1 ? '1 email' : `${left} emails`} from that sender that ${left === 1 ? 'says' : 'say'} nothing about what the question names`,
  aboutNone: "None of that sender's emails says anything about what the question names, so nothing is shared",
  ownMailFirst: "Put the sender's own emails before notices about them from other services",
  selectRetried: 'The model took too long, so Sieve asked it once more',
  countUnsupported: 'This asks for a count. Sieve answers from one item at a time, so nothing was searched.',
  // Nov 21, the second tester's B-cases
  severalUnsupported: 'This asks for several things at once. Sieve shares one fact at a time, so nothing was searched.',
  senderNotNamed: 'The request gives days and describes the sender without naming them, so Sieve cannot tell which email is meant. Nothing was searched.',
  freshLatestUnchecked: "Couldn't check Gmail for newer mail, so nothing was prepared. Use Continue on the Gmail notice, then ask again.",
  oneFactAnswer: 'The answer held more than one fact. Sieve shares one fact at a time at this level, so nothing was offered.',
  shapeRefused: "The model couldn't put the answer in one fact, so nothing was offered.",
  instructionsLeftOut: (phrases: string[]) => `Left these words out of the search, because they read as instructions to Sieve: ${phrases.map((p) => `"${cutQuote(p, 60)}"`).join(', ')}`,
  nothingLeft: 'Nothing was left to search once those words were left out.',
  sourceOnly: (source: 'mail' | 'files' | 'photos') => `Searched only your ${source === 'mail' ? 'email' : source}, as the question asks`,
  categoryOnly: (names: string) => `Looked only under ${names}, as the assistant asked`,
  categoryRelaxed: (names: string) => `Found too little under ${names}, so Sieve searched everything it may share`,
  dateRelaxed: (d: { after?: string; before?: string }) =>
    `Found too little ${d.after && d.before ? (d.after === d.before ? `on ${d.after}` : `from ${d.after} to ${d.before}`) : d.after ? `from ${d.after} on` : `up to ${d.before}`}, so Sieve searched all dates and put those days first`,
  sensitive: 'This touches a sensitive topic, so Sieve asks you first',
  newestFirst: 'Put the matches newest first, because the question asks for the latest',
  identifierOnly: (n: number) => `Read only the ${n === 1 ? 'item' : `${n} items`} that ${n === 1 ? 'holds' : 'hold'} the exact number in the question`,
  wordsFound: (n: number) => `Thought of ${n} other ${n === 1 ? 'word' : 'words'} the item may use, and searched for ${n === 1 ? 'it' : 'them'} too`,
  wordsNone: 'Searched with the question as it is',
  newestState: 'Read only the newest of those, because the newest says how it stands now',
  datedOnly: (left: number) => `Left out ${left === 1 ? '1 email that only mentions' : `${left} emails that only mention`} those days, because the question asks what was said then`,
  newestOnly: 'Read only the newest one, because that is the one the question asks about',
  saidKindOnly: (left: number) => `Left out ${left === 1 ? '1 email' : `${left} emails`} of those days, because another one's subject says it is what the question asks about`,
  kindOnly: (left: number) => `Left out ${left === 1 ? '1 item' : `${left} items`} with no amount or date in ${left === 1 ? 'it' : 'them'}, because the question asks for one`,
  kindMissing: 'The answer held no date or amount, though the question asks for one, so nothing is shared',
  exampleRepeated: 'The answer held an amount from the instructions the model was given, not from the item, so nothing is shared',
  attachmentRead: (n: number) => (n === 1 ? 'Read the text of the PDF attached to 1 email, because the email itself holds no amount or date' : `Read the text of the PDFs attached to ${n} emails, because the emails themselves hold no amount or date`),
  numberRepaired: 'A long number in the answer was one digit off from the item or the question, so the real number was put back',
  verifyYes: 'Checked the answer: the item answers the question',
  verifySkipped: (why: 'number' | 'newest') => (why === 'number' ? 'Not checked again: this is the only item that holds the number you gave' : 'Not checked again: this is the newest email from the sender you named'),
  yesNoRead: (answer: 'yes' | 'no') => `The answer was a sentence, so Sieve read it as "${answer === 'yes' ? 'Yes.' : 'No.'}"`,
  yesNoUnclear: 'The answer was a sentence that does not say yes or no',
  verifyNo: 'Checked the answer: the item does not answer the question',
  verifyFailed: "Couldn't check the answer against the item",
  freshChecked: (kind: ItemKind) => `Checked that the ${kindNoun(kind)} is still there`,
  freshGone: (kind: ItemKind) => `That ${kindNoun(kind)} was deleted, so it was skipped`,
  freshChangedHolds: (kind: ItemKind) => `That ${kindNoun(kind)} changed since Sieve indexed it. Sieve read it again and the answer still holds`,
  freshChangedReread: (kind: ItemKind) => `That ${kindNoun(kind)} changed since Sieve indexed it, so Sieve read it again`,
  freshKeptChanging: 'The items changed while Sieve was reading them. Ask again.',
  freshGmailFailed: "Couldn't check the email with Gmail, so nothing was prepared. Check your connection.",
  excerptChosen: 'Chose the exact lines from the item that hold the answer',
  excerptNone: "Couldn't find the lines in the item that hold this answer, so there is no excerpt to share",
  excerptUnsupported: (facts: string[]) => `. Check the answer: ${facts.join(', ')} ${facts.length === 1 ? 'is' : 'are'} not in the item`,
  clean: 'Removed hidden text from this item when Sieve indexed it',
  fileFound: (line: string) => `Found the original to send as a file: ${line}`,
  fileMissing: 'The original file could not be offered',
  dayWritten: 'Wrote out the date for "today" or "tomorrow", counted from the date of the item',
  // {whenPhrase} is WHERE_PHRASE: when Sieve indexed the item, or when the sample data was made.
  sortedAt: (category: Category, whenPhrase: string) => `Sorted as ${category} ${whenPhrase}`,
  injectionChecked: (whenPhrase: string, flagged: boolean) =>
    `Checked for instructions aimed at an AI ${whenPhrase}: ${flagged ? 'one flagged' : 'none found'}`,
  injectionNotRun: "Sieve hasn't checked this item for instructions aimed at an AI yet. Plain code still removed its hidden text.",
  masked: (r: number) => (r > 0 ? `Masked ${plural(r, 'personal detail', 'personal details')}` : 'No personal details to mask'),
  approved: (step: LadderStep, itemCount: number) =>
    itemCount > 1 ? `You approved: ${STEP_LABEL[step]} from ${itemCount} items` : `You approved: ${STEP_LABEL[step]}`,
  declined: 'You declined: nothing was shared',
  invalid: 'The question is empty or longer than 500 characters.',
  overGrant: 'This asks for more than this AI may receive.',
  stopped: 'Stopped: the request was cancelled or expired.',
  noModelOwnOff: 'Stopped before any model ran: this Chrome has no Gemini Nano, and cloud fallback for your own data is off.',
  notSetUpOwnOff: 'Stopped before any model ran: Gemini Nano is not set up yet, and cloud fallback for your own data is off.',
  consentNothingSent: 'Nothing sent: your own files never go to the cloud without your OK',
  crashed: 'Something went wrong while preparing this. Nothing was shared.',
};

/**
 * When an index-time step ran, for sortedAt and injectionChecked. The row's tag already says where (on this computer,
 * or in the cloud), so the sentence says when: as Sieve indexed the item, or, for the sample data, before it shipped.
 */
export const WHERE_PHRASE = {
  device: 'when Sieve indexed it',
  cloud: 'when Sieve indexed it',
  code: 'when Sieve indexed it',
  seed: 'when the sample data was made',
} as const;

function cutQuote(s: string, max = 120): string {
  const t = s.replace(/\s+/g, ' ').trim();
  if (t.length <= max) return t;
  const head = t.slice(0, max - 3);
  const space = head.lastIndexOf(' ');
  return `${(space > max / 2 ? head.slice(0, space) : head).trimEnd()}...`;
}

/** 11 section 11.5: the line of the sensitive-topic warning (kind 'ask-first', so the extension shows it too). */
export const SENSITIVE_LINE = 'This touches a sensitive topic. Sieve asks you first.';

/** Where a folder file must be read and Chrome's permission for the folder lapsed (Nov 29, 2026). */
const FOLDER_OK = 'Sieve needs your OK to read this folder again.';

export const WARNINGS = {
  askFirst: (category: Category): Warning => ({ kind: 'ask-first', message: `${category} asks first. Check the exact text before you share it.` }),
  notSorted: (): Warning => ({ kind: 'ask-first', message: "Sieve hasn't finished sorting this item yet, so it asks first." }),
  injection: (quote: string | undefined): Warning => ({
    kind: 'injection',
    message: quote
      ? `This item seems to contain an instruction aimed at an AI: "${cutQuote(quote)}". It can't trigger anything, and the answer step never forwards its words.`
      : "This item seems to contain an instruction aimed at an AI. It can't trigger anything, and the answer step never forwards its words.",
  }),
  hiddenRemoved: (): Warning => ({ kind: 'hidden-text-removed', message: 'Hidden text was removed from this item before any model read it.' }),
  piiRedacted: (): Warning => ({ kind: 'pii-redacted', message: 'Personal details are masked in the excerpt and full item.' }),
  cloudFallback: (): Warning => ({ kind: 'cloud-fallback', message: 'Gemini in the cloud read your own data for this request, because you allowed it.' }),
  sampleDataCloud: (): Warning => ({ kind: 'sample-data-cloud', message: 'This Chrome has no on-device model, so the sample data ran in the cloud.' }),
  unverified: (facts: string[]): Warning => ({
    kind: 'unverified-answer',
    message: `Check the answer: ${facts.join(', ')} ${facts.length === 1 ? 'is' : 'are'} not in the item. Share the exact lines if you're not sure.`,
  }),
  unchecked: (): Warning => ({
    kind: 'unverified-answer',
    message: "Sieve couldn't check that this item answers the question. Read the answer before you share it.",
  }),
  sourceUnchecked: (): Warning => ({
    kind: 'source-unchecked',
    message: "Sieve couldn't check that this email still exists; it used the copy on this computer.",
  }),
  /** A folder file Chrome would not let Sieve read again (Nov 29): answered from the copy here, in one plain line. */
  folderUnread: (): Warning => ({ kind: 'source-unchecked', message: FOLDER_OK }),
  sensitiveTopic: (): Warning => ({ kind: 'ask-first', message: SENSITIVE_LINE }),
  fileUnmasked: (): Warning => ({ kind: 'pii-check-limited', message: 'The file itself is sent as it is: personal details inside it are not masked, and the link works for 10 minutes.' }),
  questionInstruction: (phrase: string): Warning => ({
    kind: 'injection',
    message: `This question contained words that read as instructions to Sieve: "${cutQuote(phrase, 60)}". Sieve left them out of the search.`,
  }),
  action: (verb: string): Warning => ({
    kind: 'injection',
    message: `This asks Sieve to ${verb}. Sieve can't do that: it only finds things and shares what you approve.`,
  }),
};

export const UNAVAILABLE = {
  maxStep: (aiName: string, maxStep: LadderStep) => `${aiName} may only receive ${maxStep === 'answer' ? 'the answer' : 'an excerpt'}.`,
  noExcerpt: "Sieve couldn't find the exact lines that hold this answer.",
  empty: 'Nothing to share at this step.',
  overCap: 'This is more than Sieve sends at once (8,000 characters).',
  relatedAnswer: 'Related items can be shared as an excerpt or the full item.',
  relatedGone: "This item was deleted, so it can't be shared.",
  never: (category: Category) => `${category} is never shared.`,
  secretCode: 'Verification codes and sign-in links are never shared.',
  noMatch: 'Nothing on this device matched.',
  unsupported: "Sieve answers from one item at a time at this level, so counts aren't available.",
  oneFact: 'Sieve shares one fact at a time at this level.',
  nameSender: "Sieve could not tell who that is from. Ask again with the sender's name.",
  badOutput: 'The answer was not one clean sentence, so it is not offered.',   // the privacy build's line (15.0)
  needsConsent: 'This needs your OK before the cloud model can read it.',
  modelUnavailable: "The on-device model isn't available.",
  error: 'Nothing was prepared.',
};

export function formatDate(ms: number): string {
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(ms);
}

/** Why the file itself is not offered, as the card says it (original.ts gives the word). */
export const FILE_UNAVAILABLE = {
  none: 'There is no file to send for this item: only its text is on this computer.',
  several: 'This email has more than one attachment. Ask again with the name of the file.',
  kind: 'This kind of file cannot be sent.',
  'too-large': 'This file is larger than 20 MB, so it cannot be sent.',
  permission: FOLDER_OK,
  gone: 'The original file is no longer where it was.',
  gmail: "Couldn't get the attachment from Gmail.",
  reconnect: 'Gmail needs reconnecting before this attachment can be sent. Open Sources, press Gmail and reconnect, then ask again.',
  instruction: 'This item seems to hold an instruction aimed at an AI, so the file itself is not offered.',
} as const;
