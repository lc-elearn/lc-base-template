/**
 * The dev plugin on a real Vite dev server (RTL spec §14.2; PR 1 review, item 5).
 *
 * One server, never restarted, on a temporary course whose language lives in a modal's
 * `lang` (a field the schemas accept today; span grammar arrives in PR 2). Each step
 * edits a file on disk and waits for the real watcher, so this proves regeneration and
 * recovery end to end, not just the helpers.
 */
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { createServer, type ViteDevServer } from 'vite';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { LANG_BASELINE_PATH, LANG_MAP_PATH, regenerateLangMap } from './lang-map';
import { isLangSource, langMapPlugin } from './lang-map-plugin';

const MODAL = 'lo-config/lo-01-test/modals/02-new/modal.json';
const WAIT = { timeout: 10_000, interval: 50 };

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

describe('langMapPlugin on a real dev server', () => {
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
  const mapBytes = () => readFileSync(join(root, LANG_MAP_PATH), 'utf8');
  /** Waits for the next message after `from` and returns it. */
  const nextMessage = async (from: number) => {
    await vi.waitFor(() => expect(sent.length).toBeGreaterThan(from), WAIT);
    return sent[from];
  };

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
    await new Promise<void>((resolve) => {
      server.watcher.once('ready', () => resolve());
      setTimeout(resolve, 1_000);
    });
  });

  afterAll(async () => {
    await server?.close();
    rmSync(root, { recursive: true, force: true });
  });

  it('adds a language absent from the map, and reloads', async () => {
    const from = sent.length;
    write(MODAL, JSON.stringify({ content: ['x'], lang: 'fa' }));
    expect(await nextMessage(from)).toEqual({ type: 'full-reload' });
    expect(mapTags()).toEqual(['en', 'es', 'fa']);
  });

  it('shows invalid JSON in the overlay, naming the file, and keeps the last good map', async () => {
    const before = mapBytes();
    const from = sent.length;
    write(MODAL, '{ "content": ["x"], "lang": ');
    const message = await nextMessage(from);
    expect(message.type).toBe('error');
    expect(message.err?.message).toContain(`${MODAL}: invalid JSON`);
    expect(mapBytes()).toBe(before);
  });

  it('shows a direction-ambiguous tag in the overlay, asking for a script', async () => {
    const from = sent.length;
    write(MODAL, JSON.stringify({ content: ['x'], lang: 'pa' }));
    const message = await nextMessage(from);
    expect(message.type).toBe('error');
    expect(message.err?.message).toMatch(
      new RegExp(`${MODAL}: "pa": .*explicit script subtag \\(pa-Arab or pa-Guru\\)`),
    );
  });

  it('recovers when the tag is corrected back to one already in the map', async () => {
    const before = mapBytes();
    const from = sent.length;
    write(MODAL, JSON.stringify({ content: ['x'], lang: 'fa' }));
    // No byte changes, yet the page reloads: the reload is what clears the overlay.
    expect(await nextMessage(from)).toEqual({ type: 'full-reload' });
    expect(mapBytes()).toBe(before);
  });

  it('keeps working without a restart, and is quiet when nothing changes', async () => {
    let from = sent.length;
    write(MODAL, JSON.stringify({ content: ['y'], lang: 'ar' }));
    expect(await nextMessage(from)).toEqual({ type: 'full-reload' });
    expect(mapTags()).toEqual(['ar', 'en', 'es']);

    from = sent.length;
    write(MODAL, JSON.stringify({ content: ['z'], lang: 'ar' }));
    write('lo-config/lo-01-test/lo.json', JSON.stringify({ title: 'Renamed' }));
    // A later real change proves the quiet edits above were seen and sent nothing.
    write('course.json', JSON.stringify({ languageCode: 'he' }));
    expect(await nextMessage(from)).toEqual({ type: 'full-reload' });
    expect(sent.slice(from)).toEqual([{ type: 'full-reload' }]);
    expect(mapTags()).toEqual(['ar', 'en', 'es', 'he']);
  });
});
