import { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { stageEnv } from './profile-env';

const options = {
  profile: 'ltr-es',
  tmpDir: '/stage/run-1/tmp',
  distDir: '/stage/run-1/root/dist',
  checkoutRoot: '/repo/course',
};

describe('stageEnv', () => {
  it('passes only the allow-list, and sets TMPDIR, DEBUG and LC_PROFILE itself', () => {
    const env = stageEnv(
      {
        PATH: '/usr/bin:/bin',
        HOME: '/Users/me',
        CI: 'true',
        LANG: 'en_GB.UTF-8',
        LC_ALL: 'en_GB.UTF-8',
        BASE_URL: '/course/',
        SERVE_PATH: '/any/folder/',
        E2E_PORT: '4180',
        E2E_DIST_DIR: '/x/dist',
        TMPDIR: '/var/folders/elsewhere/',
        NODE_OPTIONS: '--require /evil.js',
        VITE_SOMETHING: '1',
        npm_config_prefix: '/x',
        SECRET_TOKEN: 'no',
      },
      options,
    );
    expect(env).toEqual({
      PATH: '/usr/bin:/bin',
      HOME: '/Users/me',
      CI: 'true',
      LANG: 'en_GB.UTF-8',
      LC_ALL: 'en_GB.UTF-8',
      BASE_URL: '/course/',
      SERVE_PATH: '/any/folder/',
      E2E_PORT: '4180',
      E2E_DIST_DIR: '/stage/run-1/root/dist',
      TMPDIR: '/stage/run-1/tmp',
      DEBUG: '',
      LC_PROFILE: 'ltr-es',
    });
  });

  it('sets DEBUG to 1 from either flag and never passes SHOWCASE on', () => {
    expect(stageEnv({ SHOWCASE: '1' }, options)).toMatchObject({ DEBUG: '1' });
    expect(stageEnv({ SHOWCASE: '1' }, options)).not.toHaveProperty('SHOWCASE');
    expect(stageEnv({ DEBUG: 'true' }, options).DEBUG).toBe('1');
    expect(stageEnv({ DEBUG: '0' }, options).DEBUG).toBe('');
  });

  it("names the stage's profile in LC_PROFILE, whatever the parent had", () => {
    expect(stageEnv({ LC_PROFILE: 'rtl-ar' }, options).LC_PROFILE).toBe('ltr-es');
  });

  it('leaves out allow-listed names the parent does not set', () => {
    expect(Object.keys(stageEnv({}, options)).sort()).toEqual([
      'DEBUG',
      'E2E_DIST_DIR',
      'LC_PROFILE',
      'TMPDIR',
    ]);
  });

  it("points E2E_DIST_DIR at the stage's own dist/, never the parent's (review finding 8)", () => {
    expect(stageEnv({ E2E_DIST_DIR: '/repo/course/dist' }, options).E2E_DIST_DIR).toBe(
      '/stage/run-1/root/dist',
    );
  });

  it('drops PATH entries a package manager injected or that point into the checkout', () => {
    const env = stageEnv(
      {
        PATH: [
          '/repo/course/node_modules/.bin',
          '/repo/node_modules/.bin',
          '/Users/me/.bun/bin',
          '/repo/course/tools',
          '/usr/bin',
        ].join(':'),
      },
      options,
    );
    expect(env.PATH).toBe('/Users/me/.bun/bin:/usr/bin');
  });

  it('drops a PATH entry that is a link into the checkout (Codex CP1 corrective C6)', () => {
    const checkout = realpathSync(mkdtempSync(join(tmpdir(), 'profile-env-c6-checkout-')));
    const tools = join(checkout, 'tools');
    mkdirSync(tools);
    const alias = join(realpathSync(mkdtempSync(join(tmpdir(), 'profile-env-c6-'))), 'bin');
    symlinkSync(tools, alias);
    const env = stageEnv(
      { PATH: [alias, '/usr/bin'].join(':') },
      { ...options, checkoutRoot: checkout },
    );
    expect(env.PATH).toBe('/usr/bin');
    rmSync(dirname(alias), { recursive: true, force: true });
    rmSync(checkout, { recursive: true, force: true });
  });
});
