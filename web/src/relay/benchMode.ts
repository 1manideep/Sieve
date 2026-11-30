// The bench seam (60 section 4.7). With the emulators and VITE_RELAY_FROM_PLAYGROUND=1 in the dev server
// (`npm run bench:stack` runs `npm run dev -w web -- --mode bench`), the signed-in Google home base serves relay
// requests from the Playground database: the made-up sample data, through the normal pipeline, lock, presence,
// device doc, extension side-panel approvals and Firestore receipts in the emulator. A production build never has
// it: googleSession.ts loads this module only inside an `import.meta.env.DEV` branch, which Vite removes from a
// production build, and relayFromPlayground() itself is false outside the dev server.
import type { SourceKind } from '@sieve/shared';

const REAL_SOURCES: readonly SourceKind[] = ['gmail', 'folder', 'upload'];

export function relayFromPlayground(): boolean {
  if (!import.meta.env.DEV) return false;
  const emulators = import.meta.env.VITE_USE_EMULATORS;
  return (emulators === '1' || emulators === 'true') && import.meta.env.VITE_RELAY_FROM_PLAYGROUND === '1';
}

/**
 * Playground records have the source 'playground', while a grant made in Settings lists real sources. In bench mode
 * a Playground record counts as allowed when the grant allows any real source (the bench grant keeps the defaults:
 * Gmail, folders and uploads). A grant that allows none of them still matches nothing.
 */
export function withPlaygroundSource(allowed: readonly SourceKind[]): SourceKind[] {
  if (allowed.includes('playground') || !allowed.some((s) => REAL_SOURCES.includes(s))) return [...allowed];
  return [...allowed, 'playground'];
}
