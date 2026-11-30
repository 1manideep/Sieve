// The bench seam (60 section 4.7): on only in the dev server with the emulators and VITE_RELAY_FROM_PLAYGROUND=1,
// and its source mapping lets a default grant reach Playground records and nothing else.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { relayFromPlayground, withPlaygroundSource } from './benchMode';

afterEach(() => vi.unstubAllEnvs());

describe('relayFromPlayground', () => {
  it('is on only with both the emulators and the flag', () => {
    vi.stubEnv('VITE_USE_EMULATORS', '1');
    vi.stubEnv('VITE_RELAY_FROM_PLAYGROUND', '1');
    expect(relayFromPlayground()).toBe(true);
    vi.stubEnv('VITE_USE_EMULATORS', 'true');
    expect(relayFromPlayground()).toBe(true);
    vi.stubEnv('VITE_RELAY_FROM_PLAYGROUND', '0');
    expect(relayFromPlayground()).toBe(false);
    vi.stubEnv('VITE_RELAY_FROM_PLAYGROUND', '1');
    vi.stubEnv('VITE_USE_EMULATORS', '');
    expect(relayFromPlayground()).toBe(false);
  });

  it('is off outside the dev server, whatever the flags say', () => {
    vi.stubEnv('VITE_USE_EMULATORS', '1');
    vi.stubEnv('VITE_RELAY_FROM_PLAYGROUND', '1');
    vi.stubEnv('DEV', false);
    expect(relayFromPlayground()).toBe(false);
  });
});

describe('withPlaygroundSource', () => {
  it('adds the Playground to a grant that allows any real source', () => {
    expect(withPlaygroundSource(['gmail', 'folder', 'upload'])).toEqual(['gmail', 'folder', 'upload', 'playground']);
    expect(withPlaygroundSource(['folder'])).toEqual(['folder', 'playground']);
  });

  it('leaves a grant with no real source, or one that already has the Playground, as it is', () => {
    expect(withPlaygroundSource([])).toEqual([]);
    expect(withPlaygroundSource(['playground'])).toEqual(['playground']);
    expect(withPlaygroundSource(['gmail', 'playground'])).toEqual(['gmail', 'playground']);
  });
});
