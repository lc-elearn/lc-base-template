import { execFileSync } from 'node:child_process';
import {
  existsSync,
  lstatSync,
  linkSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  REQUIRED_PACKAGES,
  checkDependencyLayout,
  cloneCommand,
  copyDependencies,
  dependencyEntries,
  findRepositoryAbove,
  findNode,
  removePartialTarget,
  resolveFromStage,
  type Exec,
  type ResolverInfo,
} from './profile-deps';
import { REQUIRED_PACKAGE_ENTRIES, requiredPackageFiles } from './profile-deps.fixture';

const made: string[] = [];
afterEach(() => {
  for (const dir of made.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function temp(prefix: string): string {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), prefix)));
  made.push(dir);
  return dir;
}

function write(root: string, files: Record<string, string>): void {
  for (const [path, body] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), body);
  }
}

/** A checkout with a small node_modules: the five required packages, a .bin link, caches. */
function fakeCheckout(): string {
  const root = temp('profile-deps-checkout-');
  const packages = requiredPackageFiles();
  write(root, {
    ...packages,
    'node_modules/vite/bin/vite.js': 'console.log(1)',
    'node_modules/@scope/pkg/package.json': '{"name":"@scope/pkg"}',
    'node_modules/.vite/deps/cache.json': '{}',
    'node_modules/.vite-temp/vite.config.mjs': 'x',
    'node_modules/.tmp/app.tsbuildinfo': 'x',
    'node_modules/.cache/x': 'x',
    'node_modules/.package-lock.json': '{}',
  });
  mkdirSync(join(root, 'node_modules/.bin'));
  symlinkSync('../vite/bin/vite.js', join(root, 'node_modules/.bin/vite'));
  return root;
}

/** A run folder with an empty stage root, as the stage tool makes it. */
function fakeRun(): { runDir: string; stageRoot: string } {
  const runDir = temp('profile-deps-run-');
  const stageRoot = join(runDir, 'root');
  mkdirSync(stageRoot);
  return { runDir, stageRoot };
}

describe('dependencyEntries', () => {
  it('is .bin and every entry not starting with a dot', () => {
    expect(
      dependencyEntries(['.bin', '.vite', '.vite-temp', '.tmp', '.cache', '@scope', 'vite']),
    ).toEqual(['.bin', '@scope', 'vite']);
  });
});

describe('cloneCommand', () => {
  it('is cp -Rc on macOS and cp -R --reflink=always on Linux, nothing elsewhere', () => {
    expect(cloneCommand('darwin')).toEqual(['cp', '-Rc']);
    expect(cloneCommand('linux')).toEqual(['cp', '-R', '--reflink=always']);
    expect(cloneCommand('win32')).toBeNull();
  });
});

describe('copyDependencies', () => {
  it('copies .bin and the packages, no cache or other dot entry, and passes every check', () => {
    const checkout = fakeCheckout();
    const { runDir, stageRoot } = fakeRun();
    const result = copyDependencies({
      from: join(checkout, 'node_modules'),
      to: join(stageRoot, 'node_modules'),
      runDir,
    });
    expect(['clone', 'clone-unverified', 'full-copy']).toContain(result.method);
    expect(existsSync(join(stageRoot, 'node_modules/@scope/pkg/package.json'))).toBe(true);
    expect(readdirSync(join(stageRoot, 'node_modules')).sort()).toEqual([
      '.bin',
      '@scope',
      '@tailwindcss',
      'react',
      'react-dom',
      'tailwindcss',
      'vite',
    ]);
    expect(
      checkDependencyLayout({ stageRoot, checkoutNodeModules: join(checkout, 'node_modules') }),
    ).toEqual([]);
  });

  it('makes an independent full copy when asked', () => {
    const checkout = fakeCheckout();
    const { runDir, stageRoot } = fakeRun();
    const result = copyDependencies({
      from: join(checkout, 'node_modules'),
      to: join(stageRoot, 'node_modules'),
      runDir,
      method: 'full-copy',
    });
    expect(result).toMatchObject({ method: 'full-copy', command: 'cp -R' });
    expect(existsSync(join(stageRoot, 'node_modules/vite/bin/vite.js'))).toBe(true);
  });

  it('removes a partial clone, then falls back to a full copy, never to links', () => {
    const checkout = fakeCheckout();
    const { runDir, stageRoot } = fakeRun();
    const to = join(stageRoot, 'node_modules');
    const calls: string[] = [];
    const exec: Exec = (command, args) => {
      calls.push([command, ...args.slice(0, 2)].join(' '));
      if (args.includes('-Rc') || args.includes('--reflink=always')) {
        writeFileSync(join(to, 'partial'), 'half a clone');
        return { status: 1, stderr: 'clonefile failed' };
      }
      return { status: 0, stderr: '' };
    };
    const result = copyDependencies({
      from: join(checkout, 'node_modules'),
      to,
      runDir,
      platform: 'darwin',
      exec,
    });
    expect(result).toMatchObject({ method: 'full-copy', cloneError: 'clonefile failed' });
    expect(calls).toEqual([
      'cp -Rc ' + join(checkout, 'node_modules/.bin'),
      'cp -R ' + join(checkout, 'node_modules/.bin'),
    ]);
    expect(existsSync(join(to, 'partial'))).toBe(false);
  });

  it('stops, naming the path, when the partial clone cannot be removed', () => {
    const checkout = fakeCheckout();
    const { runDir, stageRoot } = fakeRun();
    const to = join(stageRoot, 'node_modules');
    let fullCopies = 0;
    const exec: Exec = (_command, args) => {
      if (args.includes('-Rc')) return { status: 1, stderr: 'clonefile failed' };
      fullCopies += 1;
      return { status: 0, stderr: '' };
    };
    expect(() =>
      copyDependencies({
        from: join(checkout, 'node_modules'),
        to,
        runDir,
        platform: 'darwin',
        exec,
        remove: () => {
          throw new Error('EBUSY');
        },
      }),
    ).toThrow(`Could not remove the partial dependency clone ${to}: EBUSY`);
    expect(fullCopies).toBe(0);
  });

  it('fails, naming the error, when the full copy fails too', () => {
    const checkout = fakeCheckout();
    const { runDir, stageRoot } = fakeRun();
    const exec: Exec = () => ({ status: 1, stderr: 'No space left on device' });
    expect(() =>
      copyDependencies({
        from: join(checkout, 'node_modules'),
        to: join(stageRoot, 'node_modules'),
        runDir,
        platform: 'win32',
        exec,
      }),
    ).toThrow('Copying dependencies failed (cp -R): No space left on device');
  });
});

describe('copyDependencies: interruption and what a clone may claim (review findings 9, 10)', () => {
  it('never falls back to a full copy when the clone was killed by a signal', () => {
    const checkout = fakeCheckout();
    const { runDir, stageRoot } = fakeRun();
    let fullCopies = 0;
    const exec: Exec = (_command, args) => {
      if (args.includes('-Rc')) return { status: null, stderr: '', signal: 'SIGINT' };
      fullCopies += 1;
      return { status: 0, stderr: '' };
    };
    expect(() =>
      copyDependencies({
        from: join(checkout, 'node_modules'),
        to: join(stageRoot, 'node_modules'),
        runDir,
        platform: 'darwin',
        exec,
      }),
    ).toThrow('Copying dependencies was interrupted by SIGINT');
    expect(fullCopies).toBe(0);
  });

  it('never falls back to a full copy once the run is aborted', () => {
    const checkout = fakeCheckout();
    const { runDir, stageRoot } = fakeRun();
    const controller = new AbortController();
    let fullCopies = 0;
    const exec: Exec = (_command, args) => {
      if (args.includes('-Rc')) {
        controller.abort('SIGTERM');
        return { status: 1, stderr: 'clonefile failed' };
      }
      fullCopies += 1;
      return { status: 0, stderr: '' };
    };
    expect(() =>
      copyDependencies({
        from: join(checkout, 'node_modules'),
        to: join(stageRoot, 'node_modules'),
        runDir,
        platform: 'darwin',
        exec,
        signal: controller.signal,
      }),
    ).toThrow('Copying dependencies was stopped by SIGTERM');
    expect(fullCopies).toBe(0);
  });

  it('records a macOS clone as unverified (cp -c may copy instead), a Linux reflink as a clone', () => {
    const checkout = fakeCheckout();
    const ok: Exec = () => ({ status: 0, stderr: '' });
    const mac = fakeRun();
    const darwin = copyDependencies({
      from: join(checkout, 'node_modules'),
      to: join(mac.stageRoot, 'node_modules'),
      runDir: mac.runDir,
      platform: 'darwin',
      exec: ok,
    });
    expect(darwin).toMatchObject({ method: 'clone-unverified', command: 'cp -Rc' });
    expect(darwin.note).toContain('cp -c copies instead of cloning where it cannot clone');
    const linux = fakeRun();
    expect(
      copyDependencies({
        from: join(checkout, 'node_modules'),
        to: join(linux.stageRoot, 'node_modules'),
        runDir: linux.runDir,
        platform: 'linux',
        exec: ok,
      }),
    ).toMatchObject({ method: 'clone', command: 'cp -R --reflink=always' });
  });
});

describe('a partial clone holding a repository (Codex CP1 corrective-2 D4)', () => {
  /** A clone that fails after writing a package with `.git` made by `plant`. */
  function run(plant: (pkg: string) => void) {
    const checkout = fakeCheckout();
    const { runDir, stageRoot } = fakeRun();
    const to = join(stageRoot, 'node_modules');
    let fullCopies = 0;
    const exec: Exec = (_command, args) => {
      if (args.includes('-Rc')) {
        const pkg = join(to, 'pkg');
        mkdirSync(pkg, { recursive: true });
        plant(pkg);
        return { status: 1, stderr: 'clonefile failed' };
      }
      fullCopies += 1;
      return { status: 0, stderr: '' };
    };
    let error: unknown;
    try {
      copyDependencies({
        from: join(checkout, 'node_modules'),
        to,
        runDir,
        platform: 'darwin',
        exec,
      });
    } catch (caught) {
      error = caught;
    }
    return { to, error, fullCopies: () => fullCopies };
  }

  it.each([
    [
      'a folder',
      (pkg: string) => {
        mkdirSync(join(pkg, '.git'));
        writeFileSync(join(pkg, '.git', 'HEAD'), 'ref: refs/heads/main\n');
      },
    ],
    ['a file', (pkg: string) => writeFileSync(join(pkg, '.git'), 'gitdir: /elsewhere\n')],
    ['a link', (pkg: string) => symlinkSync(temp('profile-deps-d4-repo-'), join(pkg, '.git'))],
  ])('stops before the fallback, keeping the partial copy, when .git is %s', (_kind, plant) => {
    const { to, error, fullCopies } = run(plant);
    expect(
      existsSync(join(to, 'pkg', '.git')) || lstatSync(join(to, 'pkg', '.git')).isSymbolicLink(),
    ).toBe(true);
    expect(fullCopies()).toBe(0);
    expect(String(error)).toContain('repository');
  });

  it('control: a failed clone without one is removed and copied in full', () => {
    const { to, error, fullCopies } = run((pkg) => writeFileSync(join(pkg, 'index.js'), ''));
    expect(error).toBeUndefined();
    expect(fullCopies()).toBe(1);
    expect(existsSync(join(to, 'pkg'))).toBe(false);
  });
});

describe('removePartialTarget', () => {
  it('removes a folder inside the run, and does nothing when there is none', () => {
    const { runDir } = fakeRun();
    const target = join(runDir, 'root/node_modules');
    write(target, { 'a/b.txt': 'x' });
    removePartialTarget(target, runDir);
    expect(existsSync(target)).toBe(false);
    expect(() => removePartialTarget(target, runDir)).not.toThrow();
  });

  it('refuses a target whose real path is outside the run, and leaves it alone', () => {
    const { runDir } = fakeRun();
    const outside = temp('profile-deps-outside-');
    write(outside, { 'keep.txt': 'x' });
    symlinkSync(outside, join(runDir, 'root/node_modules'));
    expect(() => removePartialTarget(join(runDir, 'root/node_modules'), runDir)).toThrow(
      'is outside the run folder',
    );
    expect(existsSync(join(outside, 'keep.txt'))).toBe(true);
  });

  it('removes links inside the target without following them out', () => {
    const { runDir } = fakeRun();
    const outside = temp('profile-deps-outside-');
    write(outside, { 'keep.txt': 'x' });
    const target = join(runDir, 'root/node_modules');
    mkdirSync(target);
    symlinkSync(outside, join(target, 'escape'));
    removePartialTarget(target, runDir);
    expect(existsSync(target)).toBe(false);
    expect(existsSync(join(outside, 'keep.txt'))).toBe(true);
  });
});

describe('checkDependencyLayout', () => {
  const staged = () => {
    const checkout = fakeCheckout();
    const { runDir, stageRoot } = fakeRun();
    copyDependencies({
      from: join(checkout, 'node_modules'),
      to: join(stageRoot, 'node_modules'),
      runDir,
      method: 'full-copy',
    });
    return { checkout, stageRoot, checkoutNodeModules: join(checkout, 'node_modules') };
  };

  it('flags a link that resolves outside the stage, and a dangling one', () => {
    const { checkout, stageRoot, checkoutNodeModules } = staged();
    symlinkSync(join(checkout, 'node_modules/vite'), join(stageRoot, 'node_modules/.bin/out'));
    symlinkSync('../nowhere', join(stageRoot, 'node_modules/.bin/dangling'));
    const problems = checkDependencyLayout({ stageRoot, checkoutNodeModules });
    expect(problems).toContain(
      `link resolves outside the stage: node_modules/.bin/out -> ${join(checkout, 'node_modules/vite')}`,
    );
    expect(problems).toContain('link does not resolve: node_modules/.bin/dangling -> ../nowhere');
  });

  it("flags a file hard-linked to the checkout's node_modules", () => {
    const { checkout, stageRoot, checkoutNodeModules } = staged();
    linkSync(
      join(checkout, 'node_modules/vite/package.json'),
      join(stageRoot, 'node_modules/react/shared.json'),
    );
    expect(checkDependencyLayout({ stageRoot, checkoutNodeModules })).toEqual([
      'file shares its inode with the checkout: node_modules/react/shared.json = ' +
        join(checkout, 'node_modules/vite/package.json'),
    ]);
  });

  it("flags a file hard-linked to the checkout's course.json (Codex CP1 F8)", () => {
    const { checkout, stageRoot, checkoutNodeModules } = staged();
    write(checkout, { 'course.json': '{}' });
    linkSync(join(checkout, 'course.json'), join(stageRoot, 'node_modules/react/course.json'));
    expect(checkDependencyLayout({ stageRoot, checkoutNodeModules })).toEqual([
      'file is hard-linked outside the stage: node_modules/react/course.json (2 links, 1 inside the stage)',
    ]);
  });

  it('flags a file hard-linked to another checkout or to any outside folder (Codex CP1 F8)', () => {
    const { stageRoot, checkoutNodeModules } = staged();
    const elsewhere = temp('profile-deps-elsewhere-');
    write(elsewhere, { 'src/main.tsx': 'x', 'media/a.svg': '<svg/>' });
    linkSync(join(elsewhere, 'src/main.tsx'), join(stageRoot, 'node_modules/react/main.tsx'));
    linkSync(join(elsewhere, 'media/a.svg'), join(stageRoot, 'node_modules/vite/a.svg'));
    expect(checkDependencyLayout({ stageRoot, checkoutNodeModules })).toEqual([
      'file is hard-linked outside the stage: node_modules/react/main.tsx (2 links, 1 inside the stage)',
      'file is hard-linked outside the stage: node_modules/vite/a.svg (2 links, 1 inside the stage)',
    ]);
  });

  it('accepts hard links that stay inside the stage (Codex CP1 F8)', () => {
    const { stageRoot, checkoutNodeModules } = staged();
    write(stageRoot, { 'node_modules/react/one.js': 'x' });
    linkSync(
      join(stageRoot, 'node_modules/react/one.js'),
      join(stageRoot, 'node_modules/react/two.js'),
    );
    expect(checkDependencyLayout({ stageRoot, checkoutNodeModules })).toEqual([]);
  });

  it('accepts independent copies: every file its own inode (Codex CP1 F8, characterisation)', () => {
    const { stageRoot, checkoutNodeModules } = staged();
    expect(checkDependencyLayout({ stageRoot, checkoutNodeModules })).toEqual([]);
  });

  it('flags a required package that is missing or resolves outside the stage', () => {
    const { checkout, stageRoot, checkoutNodeModules } = staged();
    write(stageRoot, {});
    const reactDir = join(stageRoot, 'node_modules/react');
    removePartialTarget(reactDir, stageRoot);
    removePartialTarget(join(stageRoot, 'node_modules/tailwindcss'), stageRoot);
    symlinkSync(
      join(checkout, 'node_modules/tailwindcss'),
      join(stageRoot, 'node_modules/tailwindcss'),
    );
    const problems = checkDependencyLayout({ stageRoot, checkoutNodeModules });
    expect(problems).toContain(
      'package does not resolve from the stage: react (ERR_MODULE_NOT_FOUND)',
    );
    expect(problems).toContain(
      `package resolves outside the stage: tailwindcss -> ${join(checkout, 'node_modules/tailwindcss/dist/lib.mjs')}`,
    );
  });

  it('flags a dot entry other than .bin, which must start empty in the stage', () => {
    const { stageRoot, checkoutNodeModules } = staged();
    write(stageRoot, { 'node_modules/.vite/old.json': '{}' });
    expect(checkDependencyLayout({ stageRoot, checkoutNodeModules })).toEqual([
      'dot entry copied into the stage: node_modules/.vite',
    ]);
  });
});

describe('checkDependencyLayout: nested, scoped and absolute links (review finding 14)', () => {
  const staged = () => {
    const checkout = fakeCheckout();
    const { runDir, stageRoot } = fakeRun();
    copyDependencies({
      from: join(checkout, 'node_modules'),
      to: join(stageRoot, 'node_modules'),
      runDir,
      method: 'full-copy',
    });
    return { checkout, stageRoot, checkoutNodeModules: join(checkout, 'node_modules') };
  };

  it('flags a nested node_modules entry linked outside the stage', () => {
    const { checkout, stageRoot, checkoutNodeModules } = staged();
    mkdirSync(join(stageRoot, 'node_modules/vite/node_modules'));
    symlinkSync(
      join(checkout, 'node_modules/react'),
      join(stageRoot, 'node_modules/vite/node_modules/react'),
    );
    expect(checkDependencyLayout({ stageRoot, checkoutNodeModules })).toEqual([
      `link resolves outside the stage: node_modules/vite/node_modules/react -> ${join(checkout, 'node_modules/react')}`,
    ]);
  });

  it('flags a scoped package replaced by a link into the checkout', () => {
    const { checkout, stageRoot, checkoutNodeModules } = staged();
    rmSync(join(stageRoot, 'node_modules/@scope/pkg'), { recursive: true });
    symlinkSync(
      join(checkout, 'node_modules/@scope/pkg'),
      join(stageRoot, 'node_modules/@scope/pkg'),
    );
    expect(checkDependencyLayout({ stageRoot, checkoutNodeModules })).toEqual([
      `link resolves outside the stage: node_modules/@scope/pkg -> ${join(checkout, 'node_modules/@scope/pkg')}`,
    ]);
  });

  it('flags a required top-level package that is an absolute link into the checkout', () => {
    const { checkout, stageRoot, checkoutNodeModules } = staged();
    rmSync(join(stageRoot, 'node_modules/react'), { recursive: true });
    symlinkSync(join(checkout, 'node_modules/react'), join(stageRoot, 'node_modules/react'));
    expect(checkDependencyLayout({ stageRoot, checkoutNodeModules })).toEqual([
      `link resolves outside the stage: node_modules/react -> ${join(checkout, 'node_modules/react')}`,
      `package resolves outside the stage: react -> ${join(checkout, 'node_modules/react/index.js')}`,
    ]);
  });
});

describe('required packages resolve for real, inside the stage (Codex CP1 F4)', () => {
  const staged = () => {
    const checkout = fakeCheckout();
    const { runDir, stageRoot } = fakeRun();
    copyDependencies({
      from: join(checkout, 'node_modules'),
      to: join(stageRoot, 'node_modules'),
      runDir,
      method: 'full-copy',
    });
    return { checkout, runDir, stageRoot, checkoutNodeModules: join(checkout, 'node_modules') };
  };

  it('passes when each package resolves through Node to an entry inside the stage', () => {
    const { stageRoot, checkoutNodeModules } = staged();
    expect(checkDependencyLayout({ stageRoot, checkoutNodeModules })).toEqual([]);
  });

  it.each(Object.keys(REQUIRED_PACKAGE_ENTRIES))(
    'fails %s, alone, when it has metadata but no entry',
    (name) => {
      const { stageRoot, checkoutNodeModules } = staged();
      rmSync(join(stageRoot, 'node_modules', name, REQUIRED_PACKAGE_ENTRIES[name]));
      const problems = checkDependencyLayout({ stageRoot, checkoutNodeModules });
      expect(problems).toHaveLength(1);
      expect(problems[0]).toMatch(
        new RegExp(
          `^package (does not resolve from the stage|entry does not exist): ${name.replace('/', '\\/')}`,
        ),
      );
    },
  );

  it('fails an exported entry that is missing, which Node resolves without checking', () => {
    const { stageRoot, checkoutNodeModules } = staged();
    rmSync(join(stageRoot, 'node_modules/@tailwindcss/vite/dist/index.mjs'));
    expect(checkDependencyLayout({ stageRoot, checkoutNodeModules })).toEqual([
      `package entry does not exist: @tailwindcss/vite -> ${join(stageRoot, 'node_modules/@tailwindcss/vite/dist/index.mjs')}`,
    ]);
  });

  it("fails a package found only in an ancestor's node_modules", () => {
    const { runDir, stageRoot, checkoutNodeModules } = staged();
    rmSync(join(stageRoot, 'node_modules/react'), { recursive: true });
    write(runDir, {
      'node_modules/react/package.json': '{"name":"react","main":"index.js"}',
      'node_modules/react/index.js': '',
    });
    expect(checkDependencyLayout({ stageRoot, checkoutNodeModules })).toEqual([
      `package resolves outside the stage: react -> ${join(runDir, 'node_modules/react/index.js')}`,
    ]);
  });

  it('fails an entry file that is a link out of the stage', () => {
    const { checkout, stageRoot, checkoutNodeModules } = staged();
    rmSync(join(stageRoot, 'node_modules/react-dom/index.js'));
    symlinkSync(
      join(checkout, 'node_modules/react-dom/index.js'),
      join(stageRoot, 'node_modules/react-dom/index.js'),
    );
    expect(checkDependencyLayout({ stageRoot, checkoutNodeModules })).toEqual([
      `link resolves outside the stage: node_modules/react-dom/index.js -> ${join(checkout, 'node_modules/react-dom/index.js')}`,
      `package resolves outside the stage: react-dom -> ${join(checkout, 'node_modules/react-dom/index.js')}`,
    ]);
  });

  it("resolves the project's own installed dependencies inside it", () => {
    const project = join(import.meta.dirname, '..', '..');
    expect(
      resolveFromStage(project, REQUIRED_PACKAGES).map(({ name, file }) => [
        name,
        file !== undefined &&
          realpathSync(file).startsWith(realpathSync(join(project, 'node_modules'))),
      ]),
    ).toEqual(REQUIRED_PACKAGES.map((name) => [name, true]));
  });
});

describe('the resolver is Node itself (review R3)', () => {
  const staged = () => {
    const checkout = fakeCheckout();
    const { runDir, stageRoot } = fakeRun();
    copyDependencies({
      from: join(checkout, 'node_modules'),
      to: join(stageRoot, 'node_modules'),
      runDir,
      method: 'full-copy',
    });
    return { checkout, stageRoot, checkoutNodeModules: join(checkout, 'node_modules') };
  };
  /** A folder whose `node` is really Bun, as `bun run` can put first on PATH. */
  function bunShim(): string {
    const dir = temp('profile-deps-shim-');
    const bun = execFileSync('/bin/sh', ['-c', 'command -v bun'], { encoding: 'utf8' }).trim();
    symlinkSync(bun, join(dir, 'node'));
    return dir;
  }

  it('fails the layout when the `node` it finds is Bun', () => {
    const { checkout, stageRoot, checkoutNodeModules } = staged();
    const problems = checkDependencyLayout({
      stageRoot,
      checkoutNodeModules,
      checkoutRoot: checkout,
      pathValue: bunShim(),
    });
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatch(
      /^the package resolver is not Node: .*node reports Bun \d+\.\d+\.\d+$/,
    );
  });

  it('records the resolver: its real path and Node version, and no Bun', () => {
    const { checkout, stageRoot, checkoutNodeModules } = staged();
    let seen: ResolverInfo | undefined;
    expect(
      checkDependencyLayout({
        stageRoot,
        checkoutNodeModules,
        checkoutRoot: checkout,
        pathValue: process.env.PATH,
        onResolver: (info) => (seen = info),
      }),
    ).toEqual([]);
    expect(seen?.node).toMatch(/^\d+\.\d+\.\d+$/);
    expect(seen?.bun).toBeUndefined();
    expect(seen?.binary).toBe(realpathSync(seen!.binary));
  });

  it('finds node on a PATH without the checkout or any node_modules/.bin', () => {
    const checkout = temp('profile-deps-checkout-path-');
    const fake = join(checkout, 'node_modules/.bin');
    const tool = join(checkout, 'tools');
    const elsewhere = temp('profile-deps-elsewhere-bin-');
    for (const dir of [fake, tool]) {
      mkdirSync(dir, { recursive: true });
      writeFileSync(join(dir, 'node'), '#!/bin/sh\nexit 9\n', { mode: 0o755 });
    }
    writeFileSync(join(elsewhere, 'node'), '#!/bin/sh\nexit 0\n', { mode: 0o755 });
    expect(findNode([fake, tool, elsewhere].join(':'), checkout)).toBe(join(elsewhere, 'node'));
    expect(findNode([fake, tool].join(':'), checkout)).toBeNull();
  });
});

describe('findNode follows no link into the checkout or a package (Codex CP1 corrective C6)', () => {
  function setUp() {
    const checkout = temp('profile-deps-c6-checkout-');
    const inside = join(checkout, 'tools');
    mkdirSync(inside, { recursive: true });
    writeFileSync(join(inside, 'node'), '#!/bin/sh\nexit 9\n', { mode: 0o755 });
    const real = temp('profile-deps-c6-real-');
    writeFileSync(join(real, 'node'), '#!/bin/sh\nexit 0\n', { mode: 0o755 });
    return { checkout, inside, real };
  }

  it('skips a node in an outside folder that is a link to the checkout', () => {
    const { checkout, inside, real } = setUp();
    const aliasDir = join(temp('profile-deps-c6-alias-'), 'bin');
    symlinkSync(inside, aliasDir);
    expect(findNode([aliasDir, real].join(':'), checkout)).toBe(join(real, 'node'));
  });

  it('skips an outside node that is itself a link to an executable in the checkout', () => {
    const { checkout, inside, real } = setUp();
    const outside = temp('profile-deps-c6-outside-');
    symlinkSync(join(inside, 'node'), join(outside, 'node'));
    expect(findNode([outside, real].join(':'), checkout)).toBe(join(real, 'node'));
    expect(findNode(outside, checkout)).toBeNull();
  });

  it('returns a node linked to an outside binary under its own name, for shims that read argv0', () => {
    const { checkout } = setUp();
    const tool = temp('profile-deps-c6-tool-');
    writeFileSync(join(tool, 'volta-shim'), '#!/bin/sh\nexit 0\n', { mode: 0o755 });
    const bin = temp('profile-deps-c6-bin-');
    symlinkSync(join(tool, 'volta-shim'), join(bin, 'node'));
    expect(findNode(bin, checkout)).toBe(join(bin, 'node'));
  });

  it("skips an outside node that is a link into another project's packages", () => {
    const { checkout, real } = setUp();
    const project = temp('profile-deps-c6-project-');
    const shim = join(project, 'node_modules', 'bun', 'bin');
    mkdirSync(shim, { recursive: true });
    writeFileSync(join(shim, 'bun'), '#!/bin/sh\nexit 0\n', { mode: 0o755 });
    const outside = temp('profile-deps-c6-outside-');
    symlinkSync(join(shim, 'bun'), join(outside, 'node'));
    expect(findNode([outside, real].join(':'), checkout)).toBe(join(real, 'node'));
  });
});

describe('findRepositoryAbove', () => {
  it('finds a .git in the folder or any folder above it, else null', () => {
    const { runDir, stageRoot } = fakeRun();
    expect(findRepositoryAbove(stageRoot, runDir)).toBeNull();
    mkdirSync(join(runDir, '.git'));
    expect(findRepositoryAbove(stageRoot)).toBe(join(runDir, '.git'));
  });
});
