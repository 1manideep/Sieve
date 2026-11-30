// The text that goes with a file sent as itself (Nov 29, 2026). Chat assistants such as Claude on the web cannot
// open a download link from a tool result, so the file alone reached them as a name and a size. The full step's
// own text now goes with it: the file's text (or a photo's description, or the email and its attachment's text),
// masked like any full share, after the line that names the file. The person sees all of it before approving.
import { MAX_PAYLOAD_CHARS } from '@sieve/shared';

/** Said where the text had to be cut to fit what Sieve sends at once. */
export const FILE_TEXT_CUT = '\n\n(The text stops here to fit. The file has all of it.)';

/** Cut at a space or line break at or before `room`, never inside a mask such as "[card ending 1234]". */
function cutAt(text: string, room: number): string {
  let kept = text.slice(0, Math.max(0, room));
  const open = kept.lastIndexOf('[');
  if (open > kept.lastIndexOf(']')) kept = kept.slice(0, open);
  const space = Math.max(kept.lastIndexOf(' '), kept.lastIndexOf('\n'));
  if (space > 0 && kept.length < text.length) kept = kept.slice(0, space);
  return kept.trimEnd();
}

/** The line that names the file, then the full step's text, within what Sieve sends at once. */
export function fileWithText(line: string, body: string, max: number = MAX_PAYLOAD_CHARS): string {
  const text = body.trim();
  if (!text) return line;
  const head = `${line}\n\n`;
  if (head.length + text.length <= max) return head + text;
  const kept = cutAt(text, max - head.length - FILE_TEXT_CUT.length);
  return kept ? head + kept + FILE_TEXT_CUT : line;
}
