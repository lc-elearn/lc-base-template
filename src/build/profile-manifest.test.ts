import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  MARKER_FILE,
  buildOutputProblems,
  distManifest,
  withdrawMarker,
  diffManifests,
  formatManifest,
  hashTree,
  parseManifest,
  readMarker,
  treeManifest,
  verifyBuilt,
  verifyServable,
  withdrawCompletion,
  writeCompletion,
  writeMarker,
} from './profile-manifest';

const made: string[] = [];
afterEach(() => {
  for (const dir of made.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function tree(files: Record<string, string>): string {
  // Canonical, as every real caller's paths are (namespaceFor resolves the staging base):
  // on macOS tmpdir() is under /var, a link to /private/var, which the reader refuses.
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'profile-manifest-')));
  made.push(root);
  for (const [path, body] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), body);
  }
  return root;
}

const HELLO = '2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824';

describe('hashTree', () => {
  it('maps every file by relative POSIX path to its SHA-256, sorted', () => {
    const root = tree({ 'b.txt': 'hello', 'a/x.txt': 'hello' });
    expect([...hashTree(root)]).toEqual([
      ['a/x.txt', HELLO],
      ['b.txt', HELLO],
    ]);
  });

  it('records a symbolic link by its target, never following it', () => {
    const root = tree({ 'a.txt': 'hello' });
    symlinkSync('/somewhere/else', join(root, 'link'));
    expect(hashTree(root).get('link')).toBe('symlink:/somewhere/else');
  });

  it('records directories when asked, so an empty one that appears is seen', () => {
    const root = tree({ 'a/x.txt': 'hello' });
    mkdirSync(join(root, 'empty'));
    expect(hashTree(root, { withDirs: true }).get('empty/')).toBe('dir');
    expect(hashTree(root).has('empty/')).toBe(false);
  });

  it('is empty for a path that does not exist', () => {
    expect(hashTree('/no/such/folder/anywhere').size).toBe(0);
  });
});

describe('treeManifest', () => {
  it('combines several roots under their own prefixes, files and folders', () => {
    const root = tree({ 'course.json': 'hello', 'dist/index.html': 'hello' });
    expect([...treeManifest(root, ['course.json', 'dist', 'missing'])]).toEqual([
      ['course.json', HELLO],
      ['dist/', 'dir'],
      ['dist/index.html', HELLO],
    ]);
  });
});

describe('formatManifest and parseManifest', () => {
  it('round-trip in shasum format', () => {
    const manifest = new Map([
      ['a b.txt', HELLO],
      ['c.txt', HELLO],
    ]);
    const text = formatManifest(manifest);
    expect(text).toBe(`${HELLO}  a b.txt\n${HELLO}  c.txt\n`);
    expect(parseManifest(text)).toEqual(manifest);
  });

  it('refuses a malformed line', () => {
    expect(() => parseManifest('nonsense\n')).toThrow('Malformed manifest line 1: "nonsense"');
  });
});

describe('diffManifests', () => {
  it('lists missing, added and changed paths', () => {
    const before = new Map([
      ['a', '1'],
      ['b', '2'],
      ['c', '3'],
    ]);
    const after = new Map([
      ['b', '2'],
      ['c', '4'],
      ['d', '5'],
    ]);
    expect(diffManifests(before, after)).toEqual({
      missing: ['a'],
      added: ['d'],
      changed: ['c'],
      identical: false,
    });
    expect(diffManifests(before, new Map(before)).identical).toBe(true);
  });
});

describe('the success marker', () => {
  it('holds BUILD-OK, the run id and the dist manifest', () => {
    const variant = tree({});
    const manifest = new Map([['index.html', HELLO]]);
    writeMarker(variant, 'run-1-2', manifest);
    expect(readMarker(variant)).toEqual({ runId: 'run-1-2', manifest });
    expect(MARKER_FILE).toBe('BUILD-OK');
  });

  it('reads as absent when there is none, and refuses a corrupt one', () => {
    expect(readMarker(tree({}))).toBeNull();
    expect(() => readMarker(tree({ 'BUILD-OK': 'something else\n' }))).toThrow(
      'Not a BUILD-OK marker',
    );
  });
});

describe('distManifest (review finding 11)', () => {
  it('records folders too, so an empty folder in one build and not the other is a difference', () => {
    const dist = tree({ 'index.html': 'hello' });
    mkdirSync(join(dist, 'assets'));
    expect([...distManifest(dist)]).toEqual([
      ['assets/', 'dir'],
      ['index.html', HELLO],
    ]);
  });
});

describe('buildOutputProblems (review finding 6)', () => {
  it('passes a manifest with index.html', () => {
    expect(buildOutputProblems(new Map([['index.html', HELLO]]))).toEqual([]);
  });

  it('fails an empty manifest, and one without index.html', () => {
    expect(buildOutputProblems(new Map())).toEqual(['dist/ is empty or missing']);
    expect(buildOutputProblems(new Map([['assets/main.js', HELLO]]))).toEqual([
      'dist/ has no index.html',
    ]);
  });
});

describe('symbolic links in build output (Codex CP1 F6)', () => {
  it('fails a dist/ whose index.html is a link, inside or outside the stage', () => {
    const dist = tree({ 'real.html': 'hello' });
    symlinkSync(join(dist, 'real.html'), join(dist, 'index.html'));
    expect(buildOutputProblems(distManifest(dist))).toEqual([
      'dist/ holds a symbolic link: index.html',
      'dist/index.html is not a regular file',
    ]);
    const outside = tree({ 'course.json': '{}' });
    const dist2 = tree({});
    symlinkSync(join(outside, 'course.json'), join(dist2, 'index.html'));
    expect(buildOutputProblems(distManifest(dist2))).toContain(
      'dist/ holds a symbolic link: index.html',
    );
  });

  it('fails a nested asset link, a folder link and a broken link', () => {
    const dist = tree({ 'index.html': 'hello', 'assets/main.js': 'x' });
    symlinkSync(join(dist, 'assets/main.js'), join(dist, 'assets/copy.js'));
    symlinkSync(join(dist, 'assets'), join(dist, 'linked-assets'));
    symlinkSync(join(dist, 'nowhere'), join(dist, 'broken.svg'));
    expect(buildOutputProblems(distManifest(dist))).toEqual([
      'dist/ holds a symbolic link: assets/copy.js',
      'dist/ holds a symbolic link: broken.svg',
      'dist/ holds a symbolic link: linked-assets',
    ]);
  });

  it('fails an index.html that is a folder', () => {
    const dist = tree({ 'index.html/inner.txt': 'x' });
    expect(buildOutputProblems(distManifest(dist))).toEqual([
      'dist/index.html is not a regular file',
    ]);
  });

  it('refuses to serve once a linked index.html changes its target, link text unchanged', () => {
    const outside = tree({ 'page.html': 'before' });
    const variant = tree({ 'run-1/root/dist/.keep': '' });
    const dist = join(variant, 'run-1/root/dist');
    symlinkSync(join(outside, 'page.html'), join(dist, 'index.html'));
    writeMarker(variant, 'run-1', distManifest(dist));
    writeFileSync(join(outside, 'page.html'), 'after');
    expect(verifyServable(variant, 'run-1', dist)).toEqual([
      'BUILD-OK manifest is not a build: dist/ holds a symbolic link: index.html',
      'BUILD-OK manifest is not a build: dist/index.html is not a regular file',
    ]);
  });

  it('passes regular output, and still fails missing and empty output', () => {
    expect(buildOutputProblems(distManifest(tree({ 'index.html': 'x', 'a/b.js': 'y' })))).toEqual(
      [],
    );
    expect(buildOutputProblems(distManifest('/no/such/dist'))).toEqual([
      'dist/ is empty or missing',
    ]);
    expect(buildOutputProblems(distManifest(tree({})))).toEqual(['dist/ is empty or missing']);
  });
});

describe('withdrawMarker (Codex CP1 F3)', () => {
  it("removes this run's marker and reports nothing", () => {
    const variant = tree({});
    writeMarker(variant, 'run-1', new Map([['index.html', HELLO]]));
    expect(withdrawMarker(variant, 'run-1')).toBeNull();
    expect(readMarker(variant)).toBeNull();
  });

  it("never removes another run's marker, and is quiet when there is none", () => {
    const variant = tree({});
    writeMarker(variant, 'run-other', new Map([['index.html', HELLO]]));
    expect(withdrawMarker(variant, 'run-1')).toBeNull();
    expect(readMarker(variant)?.runId).toBe('run-other');
    expect(withdrawMarker(tree({}), 'run-1')).toBeNull();
  });
});

// The run's own check of its build (it was verifyServable before Codex CP1 corrective C3).
describe('verifyBuilt', () => {
  const setUp = () => {
    const variant = tree({ 'run-1/root/dist/index.html': 'hello' });
    const dist = join(variant, 'run-1/root/dist');
    writeMarker(variant, 'run-1', distManifest(dist));
    return { variant, dist };
  };

  it('refuses a marker whose manifest is no build: empty, or without index.html (review finding 6)', () => {
    const variant = tree({ 'run-1/root/dist/.keep': '' });
    writeMarker(variant, 'run-1', new Map());
    expect(verifyBuilt(variant, 'run-1', join(variant, 'run-1/root/dist-missing'))).toEqual([
      'BUILD-OK manifest is not a build: dist/ is empty or missing',
    ]);
  });

  it('sees a folder added to dist/ since the marker (review finding 11)', () => {
    const { variant, dist } = setUp();
    mkdirSync(join(dist, 'empty'));
    expect(verifyBuilt(variant, 'run-1', dist)).toEqual([
      'dist/ no longer matches its BUILD-OK manifest: added empty/',
    ]);
  });

  it('accepts a marker for this run whose manifest matches dist/', () => {
    const { variant, dist } = setUp();
    expect(verifyBuilt(variant, 'run-1', dist)).toEqual([]);
  });

  it("refuses a stage with no marker, another run's marker, or a changed dist/", () => {
    const { variant, dist } = setUp();
    expect(verifyBuilt(tree({}), 'run-1', dist)).toEqual([
      'no BUILD-OK marker: the build did not finish',
    ]);
    expect(verifyBuilt(variant, 'run-2', dist)).toEqual([
      'BUILD-OK marker is for run-1, not run-2',
    ]);
    writeFileSync(join(dist, 'index.html'), 'changed');
    writeFileSync(join(dist, 'new.js'), 'x');
    expect(verifyBuilt(variant, 'run-1', dist)).toEqual([
      'dist/ no longer matches its BUILD-OK manifest: changed index.html; added new.js',
    ]);
  });
});

describe('verifyServable: reuse needs a completed run (Codex CP1 corrective C3)', () => {
  const setUp = () => {
    const variant = tree({ 'run-1/root/dist/index.html': 'hello' });
    const dist = join(variant, 'run-1/root/dist');
    writeMarker(variant, 'run-1', distManifest(dist));
    // What a release that succeeded leaves: the run's own lock, moved here (D1).
    writeFileSync(
      join(variant, 'run-1', 'RELEASED'),
      JSON.stringify({ runId: 'run-1', token: 't1' }),
    );
    return { variant, dist };
  };

  it('refuses a completed run whose lock was not released into RELEASED (D1)', () => {
    const { variant, dist } = setUp();
    writeCompletion(variant, 'run-1', 't1');
    rmSync(join(variant, 'run-1', 'RELEASED'));
    expect(verifyServable(variant, 'run-1', dist)).toEqual([
      "no RELEASED: the run's lock was not released by the run",
    ]);
    writeFileSync(
      join(variant, 'run-1', 'RELEASED'),
      JSON.stringify({ runId: 'run-1', token: 't2' }),
    );
    expect(verifyServable(variant, 'run-1', dist)).toEqual([
      "RUN-COMPLETE is not this run's completion of this BUILD-OK",
    ]);
    writeFileSync(
      join(variant, 'run-1', 'RELEASED'),
      JSON.stringify({ runId: 'run-2', token: 't1' }),
    );
    expect(verifyServable(variant, 'run-1', dist)).toEqual(["RELEASED is not this run's lock"]);
  });

  it('refuses a verified build without RUN-COMPLETE', () => {
    const { variant, dist } = setUp();
    expect(verifyBuilt(variant, 'run-1', dist)).toEqual([]);
    expect(verifyServable(variant, 'run-1', dist)).toEqual([
      'no RUN-COMPLETE: the run did not complete',
    ]);
  });

  it('accepts a completed run with no lock, and refuses it while any lock exists', () => {
    const { variant, dist } = setUp();
    writeCompletion(variant, 'run-1', 't1');
    expect(verifyServable(variant, 'run-1', dist)).toEqual([]);
    writeFileSync(`${variant}.lock`, '{}');
    expect(verifyServable(variant, 'run-1', dist)).toEqual([
      `${variant}.lock exists: a run holds or held the variant`,
    ]);
  });

  it('refuses a completion recorded for another marker or another run', () => {
    const { variant, dist } = setUp();
    writeCompletion(variant, 'run-1', 't1');
    writeMarker(variant, 'run-1', distManifest(dist)); // same bytes: still this marker
    expect(verifyServable(variant, 'run-1', dist)).toEqual([]);
    writeFileSync(join(variant, 'RUN-COMPLETE'), 'RUN-COMPLETE\nrun run-1\nmarker 00\n');
    expect(verifyServable(variant, 'run-1', dist)).toEqual([
      "RUN-COMPLETE is not this run's completion of this BUILD-OK",
    ]);
    writeCompletion(variant, 'run-1', 't1');
    expect(withdrawCompletion(variant, 'run-2')).toBeNull();
    expect(verifyServable(variant, 'run-1', dist)).toEqual([]);
    expect(withdrawCompletion(variant, 'run-1')).toBeNull();
    expect(verifyServable(variant, 'run-1', dist)).toEqual([
      'no RUN-COMPLETE: the run did not complete',
    ]);
  });
});

describe('writeMarker never follows a link at a temporary name (review R9)', () => {
  it('leaves a file linked at the old predictable temporary name alone', () => {
    const variant = mkdtempSync(join(tmpdir(), 'marker-r9-'));
    const victimDir = mkdtempSync(join(tmpdir(), 'marker-victim-'));
    try {
      const victim = join(victimDir, 'precious.txt');
      writeFileSync(victim, 'precious');
      symlinkSync(victim, join(variant, `${MARKER_FILE}.${process.pid}.tmp`));
      writeMarker(variant, 'run-1', new Map([['index.html', 'sha256:abc']]));
      expect(readFileSync(victim, 'utf8')).toBe('precious');
      expect(readMarker(variant)?.runId).toBe('run-1');
    } finally {
      rmSync(variant, { recursive: true, force: true });
      rmSync(victimDir, { recursive: true, force: true });
    }
  });
});

describe('special files in build output (Codex CP1 corrective, F6 note)', () => {
  it('records a socket without reading it, and refuses it as build output', async () => {
    const dist = tree({ 'index.html': '<html>' });
    const socket = join(dist, 'socket');
    const server = createServer();
    await new Promise<void>((resolve) => server.listen(socket, resolve));
    try {
      const manifest = distManifest(dist);
      expect(manifest.get('socket')).toBe('special:socket');
      expect(buildOutputProblems(manifest)).toEqual([
        'dist/ holds something that is not a regular file or folder: socket',
      ]);
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  });
});

describe('verifyServable anchors on the canonical variant path (Codex CP1 corrective-4, finding 1)', () => {
  it('refuses a variant path reached through a link, before reading any record', () => {
    const variant = tree({ 'run-1/root/dist/index.html': 'hello' });
    const alias = join(tree({}), 'alias');
    symlinkSync(variant, alias);
    expect(verifyServable(alias, 'run-1', join(alias, 'run-1/root/dist'))[0]).toContain(
      "is not this run's own dist/ reached through no link",
    );
  });

  it('fails closed when dist/ cannot be resolved', () => {
    const variant = tree({});
    expect(verifyServable(variant, 'run-1', join(variant, 'run-1/root/dist'))[0]).toContain(
      'cannot be resolved',
    );
  });
});
