import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  realpathSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { assertRemovable, ensureNamespace, namespaceProblems } from './profile-namespace';

const made: string[] = [];
afterEach(() => {
  for (const dir of made.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function temp(prefix: string): string {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), prefix)));
  made.push(dir);
  return dir;
}

const ID = 'a1b2c3d4e5f6';

describe('ensureNamespace', () => {
  it('creates the base and the namespace for this user only (mode 0700)', () => {
    const root = temp('ns-');
    const checkout = temp('ns-checkout-');
    const base = join(root, 'stages');
    const namespace = ensureNamespace(base, ID, checkout);
    expect(namespace).toBe(join(base, ID));
    expect(statSync(base).mode & 0o777).toBe(0o700);
    expect(statSync(namespace).mode & 0o777).toBe(0o700);
  });

  it('refuses a namespace someone planted as a symbolic link, and writes nothing through it', () => {
    const base = temp('ns-');
    const checkout = temp('ns-checkout-');
    mkdirSync(join(checkout, 'src'));
    symlinkSync(join(checkout, 'src'), join(base, ID));
    expect(() => ensureNamespace(base, ID, checkout)).toThrow(
      `${join(base, ID)} is a symbolic link`,
    );
    expect(readdirSync(join(checkout, 'src'))).toEqual([]);
  });
});

describe('namespaceProblems (review finding 5: every check can fail)', () => {
  it('passes a real folder of the right name, owned by this user, outside the checkout', () => {
    const base = temp('ns-');
    mkdirSync(join(base, ID));
    expect(namespaceProblems(join(base, ID), temp('ns-checkout-'))).toEqual([]);
  });

  it('fails a name that is not a checkout id', () => {
    const base = temp('ns-');
    mkdirSync(join(base, 'not-a-checkout'));
    expect(namespaceProblems(join(base, 'not-a-checkout'), temp('ns-checkout-'))).toEqual([
      'namespace name "not-a-checkout" is not 12 hexadecimal characters',
    ]);
  });

  it('fails a missing folder, a file, and a symbolic link', () => {
    const base = temp('ns-');
    const checkout = temp('ns-checkout-');
    expect(namespaceProblems(join(base, ID), checkout)).toEqual([
      `${join(base, ID)} does not exist`,
    ]);
    writeFileSync(join(base, ID), 'x');
    expect(namespaceProblems(join(base, ID), checkout)).toEqual([
      `${join(base, ID)} is not a folder`,
    ]);
    rmSync(join(base, ID));
    symlinkSync(temp('ns-elsewhere-'), join(base, ID));
    expect(namespaceProblems(join(base, ID), checkout)).toContain(
      `${join(base, ID)} is a symbolic link`,
    );
  });

  it('fails a folder reached through a symbolic link above it', () => {
    const real = temp('ns-real-');
    const linkParent = temp('ns-link-');
    symlinkSync(real, join(linkParent, 'base'));
    mkdirSync(join(real, ID));
    const namespace = join(linkParent, 'base', ID);
    expect(namespaceProblems(namespace, temp('ns-checkout-'))).toEqual([
      `${namespace} resolves to ${join(real, ID)}, not itself`,
    ]);
  });

  it('fails a folder owned by another user', () => {
    const base = temp('ns-');
    mkdirSync(join(base, ID));
    const owner = statSync(join(base, ID)).uid;
    expect(namespaceProblems(join(base, ID), temp('ns-checkout-'), { uid: owner + 1 })).toEqual([
      `${join(base, ID)} is owned by uid ${owner}, not ${owner + 1}`,
    ]);
  });

  it('fails a namespace inside the checkout, and a checkout inside the namespace', () => {
    const checkout = temp('ns-checkout-');
    mkdirSync(join(checkout, ID));
    expect(namespaceProblems(join(checkout, ID), checkout)).toEqual([
      `${join(checkout, ID)} and the checkout ${checkout} must not contain each other`,
    ]);
    const base = temp('ns-');
    mkdirSync(join(base, ID, 'repo'), { recursive: true });
    expect(namespaceProblems(join(base, ID), join(base, ID, 'repo'))).toEqual([
      `${join(base, ID)} and the checkout ${join(base, ID, 'repo')} must not contain each other`,
    ]);
  });
});

describe('assertRemovable', () => {
  it('accepts a real folder strictly inside the namespace', () => {
    const namespace = join(temp('ns-'), ID);
    mkdirSync(join(namespace, 'variant'), { recursive: true });
    expect(() => assertRemovable(join(namespace, 'variant'), namespace)).not.toThrow();
  });

  it('refuses the namespace itself, a path outside it, and a symbolic link', () => {
    const namespace = join(temp('ns-'), ID);
    mkdirSync(namespace);
    const outside = temp('ns-outside-');
    symlinkSync(outside, join(namespace, 'variant'));
    expect(() => assertRemovable(namespace, namespace)).toThrow('is not inside');
    expect(() => assertRemovable(join(namespace, '..', 'x'), namespace)).toThrow('is not inside');
    expect(() => assertRemovable(join(namespace, 'variant'), namespace)).toThrow(
      'is a symbolic link',
    );
    expect(existsSync(outside)).toBe(true);
  });
});
