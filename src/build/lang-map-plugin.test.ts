/**
 * The dev plugin on a real Vite dev server (RTL spec §14.2; PR 1 review, item 5).
 *
 * One server, never restarted, on a temporary course whose language lives in a modal's
 * `lang` (a field the schemas accept today; span grammar arrives in PR 2). Each step
 * edits a file on disk and waits for the real watcher, so this proves regeneration and
 * recovery end to end, not just the helpers.
 *
 * Before the first step, a sentinel handshake proves the watcher is live in the folder the
 * steps write to: the sentinel (not JSON, so the plugin ignores it) is rewritten until the
 * watcher reports it, within READY_MS, or the hook fails saying so. The steps themselves
 * write once each and are never retried, so the first real write must be observed.
 */
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { createServer, type ViteDevServer } from 'vite';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { LANG_BASELINE_PATH, LANG_MAP_PATH, regenerateLangMap } from './lang-map';
import { isLangSource, langMapPlugin } from './lang-map-plugin';

const MODAL = 'lo-config/lo-01-test/modals/02-new/modal.json';
/** How long one step waits for the watcher's message. */
const WAIT = { timeout: 10_000, interval: 50 };
/** How long the watcher has to report the sentinel before the hook fails. */
const READY_MS = 15_000;
/** Each step: its wait, plus room for a slow CI runner. */
const STEP_TIMEOUT = 20_000;
/** beforeAll: server start plus the readiness check. */
const SETUP_TIMEOUT = 30_000;
const SENTINEL = 'lo-config/lo-01-test/modals/.watch-sentinel';
/**
 * The watcher Vite bundles (chokidar) drops a second `change` to the same file within
 * 50 ms of the first: `_throttle(EV_CHANGE, path, 50)`, with no trailing event. An author
 * edits seconds apart; the steps rewrite one file right after the last message, so each
 * step write first waits out that window. One write per step, never a retry.
 */
const CHANGE_THROTTLE_MS = 50;
const STEP_GAP_MS = CHANGE_THROTTLE_MS + 50;

describe('isLangSource', () => {
  it.each([
    ['/r/course.json', true],
    ['/r/lo-config/lo-01/lo.json', true],
    ['/r/lo-config/lo-01/modals/m/modal.json', true],
    ['/r/src/App.tsx', false],
    ['/r/src/generated/lang-map.json', false],
    ['/r/lo-config/lo-01/audio/a.mp3', false],
    ['/elsewhere/course.json', false],
  ])('%s → %s', (file, expected) => {
    expect(isLangSource('/r', file)).toBe(expected);
  });
});

/**
 * Rewrites `path` every 100 ms until `watcher` reports it, failing explicitly after
 * `limitMs`. Only the sentinel is retried; it never reaches the plugin.
 */
async function waitForWatcher(
  watcher: ViteDevServer['watcher'],
  path: string,
  touch: () => void,
  limitMs: number,
): Promise<void> {
  let seen = false;
  const onEvent = (_event: string, file: string) => {
    if (file === path) seen = true;
  };
  watcher.on('all', onEvent);
  try {
    const start = Date.now();
    for (let n = 0; !seen; n += 1) {
      if (Date.now() - start > limitMs) {
        throw new Error(`the dev server's watcher did not report ${path} within ${limitMs} ms`);
      }
      touch();
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  } finally {
    watcher.off('all', onEvent);
  }
}

describe('langMapPlugin on a real dev server', { timeout: STEP_TIMEOUT }, () => {
  let root: string;
  let server: ViteDevServer;
  const sent: { type: string; err?: { message: string } }[] = [];

  const write = (path: string, text: string) => {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  };
  const mapTags = () =>
    (
      JSON.parse(readFileSync(join(root, LANG_MAP_PATH), 'utf8')) as { tags: { tag: string }[] }
    ).tags.map((t) => t.tag);
  /** One step's single write, after the watcher's per-file throttle window. */
  const writeStep = async (path: string, text: string) => {
    await new Promise((resolve) => setTimeout(resolve, STEP_GAP_MS));
    write(path, text);
  };
  const mapBytes = () => readFileSync(join(root, LANG_MAP_PATH), 'utf8');
  /** Waits for the next message after `from` and returns it. */
  /**
   * Waits until a message has arrived since `from` and the latest one matches `expected`.
   * The latest, not the first: one write can reach the watcher as two events (truncate,
   * then write), so a late duplicate of the previous step's message may arrive first.
   * A duplicate repeats the previous step's message, so it can never match this one.
   */
  const settle = async (from: number, expected: unknown) => {
    await vi.waitFor(() => {
      expect(sent.length).toBeGreaterThan(from);
      expect(sent.at(-1)).toEqual(expected);
    }, WAIT);
  };
  const reload = { type: 'full-reload' };
  const overlay = (message: string | RegExp) => ({
    type: 'error',
    err: {
      message:
        typeof message === 'string'
          ? expect.stringContaining(message)
          : expect.stringMatching(message),
      stack: '',
    },
  });

  beforeAll(async () => {
    root = realpathSync(mkdtempSync(join(tmpdir(), 'lang-map-dev-')));
    write(LANG_BASELINE_PATH, '["en"]');
    write('course.json', JSON.stringify({ languageCode: 'es' }));
    write('lo-config/lo-01-test/lo.json', JSON.stringify({ title: 'Test' }));
    write(
      'lo-config/lo-01-test/modals/01-note/modal.json',
      JSON.stringify({ content: ['x'], lang: 'es' }),
    );
    expect(regenerateLangMap(root).errors).toEqual([]);

    server = await createServer({
      root,
      configFile: false,
      logLevel: 'silent',
      server: { middlewareMode: true, ws: false },
      plugins: [langMapPlugin()],
    });
    const send = server.ws.send.bind(server.ws);
    vi.spyOn(server.ws, 'send').mockImplementation((...args: unknown[]) => {
      sent.push(args[0] as (typeof sent)[number]);
      return (send as (...a: unknown[]) => void)(...args);
    });
    let touches = 0;
    await waitForWatcher(
      server.watcher,
      join(root, SENTINEL),
      () => write(SENTINEL, String((touches += 1))),
      READY_MS,
    );
    // The handshake reached nothing but the sentinel: no regeneration, no message.
    expect(sent).toEqual([]);
  }, SETUP_TIMEOUT);

  afterAll(async () => {
    await server?.close();
    rmSync(root, { recursive: true, force: true });
  }, SETUP_TIMEOUT);

  it('adds a language absent from the map, and reloads', async () => {
    const from = sent.length;
    await writeStep(MODAL, JSON.stringify({ content: ['x'], lang: 'fa' }));
    await settle(from, reload);
    expect(mapTags()).toEqual(['en', 'es', 'fa']);
  });

  it('shows invalid JSON in the overlay, naming the file, and keeps the last good map', async () => {
    const before = mapBytes();
    const from = sent.length;
    await writeStep(MODAL, '{ "content": ["x"], "lang": ');
    await settle(from, overlay(`${MODAL}: invalid JSON`));
    expect(mapBytes()).toBe(before);
  });

  it('shows a direction-ambiguous tag in the overlay, asking for a script', async () => {
    const from = sent.length;
    await writeStep(MODAL, JSON.stringify({ content: ['x'], lang: 'pa' }));
    await settle(
      from,
      overlay(new RegExp(`${MODAL}: "pa": .*explicit script subtag \\(pa-Arab or pa-Guru\\)`)),
    );
  });

  it('recovers when the tag is corrected back to one already in the map', async () => {
    const before = mapBytes();
    const from = sent.length;
    await writeStep(MODAL, JSON.stringify({ content: ['x'], lang: 'fa' }));
    // No byte changes, yet the page reloads: the reload is what clears the overlay.
    await settle(from, reload);
    expect(mapBytes()).toBe(before);
  });

  it('keeps working without a restart, and is quiet when nothing changes', async () => {
    let from = sent.length;
    await writeStep(MODAL, JSON.stringify({ content: ['y'], lang: 'ar' }));
    await settle(from, reload);
    expect(mapTags()).toEqual(['ar', 'en', 'es']);

    from = sent.length;
    await writeStep(MODAL, JSON.stringify({ content: ['z'], lang: 'ar' }));
    await writeStep('lo-config/lo-01-test/lo.json', JSON.stringify({ title: 'Renamed' }));
    // A later real change proves the quiet edits above were seen and sent nothing.
    await writeStep('course.json', JSON.stringify({ languageCode: 'he' }));
    await settle(from, reload);
    // Duplicate events of an unchanged, valid map send nothing, so exactly one reload.
    expect(sent.slice(from)).toEqual([reload]);
    expect(mapTags()).toEqual(['ar', 'en', 'es', 'he']);
  });
});
