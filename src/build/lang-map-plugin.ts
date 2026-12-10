/**
 * lang-map-plugin.ts — keep the language map current in the dev server (RTL spec §14.2).
 *
 * On a change to course.json or a JSON file under lo-config/, regenerate the map:
 * - the bytes changed → full reload;
 * - invalid JSON or a bad tag → Vite's error overlay, naming the file and the tag, while
 *   the map keeps its last good version;
 * - the first good run after an error → full reload even if the bytes did not change
 *   (a tag corrected back to one already in the map), because the reload is what clears
 *   the overlay;
 * - otherwise nothing, so an edit that adds no tag costs nothing and cannot loop.
 * Serve only. Reachable from vite.config.ts: relative imports only (hard constraint 1).
 */
import { relative, sep } from 'node:path';
import type { Plugin } from 'vite';
import { regenerateLangMap } from './lang-map';

export interface RegenerateResult {
  changed: boolean;
  errors: string[];
}
export type LangMapMessage =
  | { type: 'full-reload' }
  | { type: 'error'; err: { message: string; stack: string } };

/** True for the files the collector reads: course.json and JSON under lo-config/. */
export function isLangSource(root: string, file: string): boolean {
  const rel = relative(root, file).split(sep).join('/');
  return rel === 'course.json' || (rel.startsWith('lo-config/') && rel.endsWith('.json'));
}

/** A change handler that remembers whether it is showing an error. */
export function createLangSourceHandler(
  regenerate: () => RegenerateResult,
  send: (message: LangMapMessage) => void,
): () => void {
  let showingError = false;
  return () => {
    const { changed, errors } = regenerate();
    if (errors.length > 0) {
      showingError = true;
      send({
        type: 'error',
        err: { message: `Language map not updated:\n${errors.join('\n')}`, stack: '' },
      });
      return;
    }
    if (changed || showingError) send({ type: 'full-reload' });
    showingError = false;
  };
}

export function langMapPlugin(): Plugin {
  return {
    name: 'lc-lang-map',
    apply: 'serve',
    configureServer(server) {
      const root = server.config.root;
      const handle = createLangSourceHandler(
        () => regenerateLangMap(root),
        (message) => server.ws.send(message),
      );
      const onChange = (file: string) => {
        if (isLangSource(root, file)) handle();
      };
      server.watcher.add([`${root}/course.json`, `${root}/lo-config`]);
      server.watcher.on('add', onChange).on('change', onChange).on('unlink', onChange);
    },
  };
}
