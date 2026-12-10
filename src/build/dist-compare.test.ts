import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { compareDist, isRegression, unhashAssets } from './dist-compare';

function dist(files: Record<string, string | Buffer>): string {
  const root = mkdtempSync(join(tmpdir(), 'dist-compare-'));
  for (const [path, body] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), body);
  }
  return root;
}

const page = (js: string, css: string) =>
  `<html><head><script type="module" src="./assets/${js}"></script><link rel="stylesheet" href="./assets/${css}"></head><body><h1 lang="es">Hola</h1></body></html>`;

describe('unhashAssets', () => {
  it('drops the 8-character hash Vite adds to asset names, hyphens in it included', () => {
    expect(unhashAssets('./assets/main-B57rKLJH.js')).toBe('./assets/main.js');
    expect(unhashAssets('assets/WordOrderExercise-DW-eQuUF.js')).toBe(
      'assets/WordOrderExercise.js',
    );
    expect(unhashAssets('url(/c/assets/open-sans-latin-wght-normal-CWNzRldh.woff2)')).toBe(
      'url(/c/assets/open-sans-latin-wght-normal.woff2)',
    );
  });
  it('leaves names that are not hashed assets alone', () => {
    expect(unhashAssets('lo-00-example.html images/lo-placeholder.svg')).toBe(
      'lo-00-example.html images/lo-placeholder.svg',
    );
  });
});

describe('compareDist', () => {
  const before = dist({
    'index.html': page('main-AAAAAAAA.js', 'main-CCCCCCCC.css'),
    'assets/main-AAAAAAAA.js': 'console.log(1)',
    'assets/main-CCCCCCCC.css': 'h1{color:red}',
    'favicon.png': Buffer.from([1, 2, 3]),
  });

  it('sees no regression when only the hashes and the script content changed', () => {
    const after = dist({
      'index.html': page('main-BBBBBBBB.js', 'main-CCCCCCCC.css'),
      'assets/main-BBBBBBBB.js': 'console.log(2)',
      'assets/main-CCCCCCCC.css': 'h1{color:red}',
      'favicon.png': Buffer.from([1, 2, 3]),
    });
    const c = compareDist(before, after);
    expect(c).toEqual({
      missing: [],
      added: [],
      changed: [],
      changedScripts: ['assets/main.js'],
      ambiguous: [],
    });
    expect(isRegression(c)).toBe(false);
  });

  it('reports changed HTML and CSS', () => {
    const after = dist({
      'index.html': page('main-AAAAAAAA.js', 'main-CCCCCCCC.css').replace('<h1', '<h1 dir="rtl"'),
      'assets/main-AAAAAAAA.js': 'console.log(1)',
      'assets/main-DDDDDDDD.css': 'h1{color:blue}',
      'favicon.png': Buffer.from([1, 2, 3]),
    });
    const c = compareDist(before, after);
    expect(c.changed).toEqual(['assets/main.css', 'index.html']);
    expect(isRegression(c)).toBe(true);
  });

  it('reports a binary file that changed, and files missing or added', () => {
    const after = dist({
      'index.html': page('main-AAAAAAAA.js', 'main-CCCCCCCC.css'),
      'assets/main-AAAAAAAA.js': 'console.log(1)',
      'favicon.png': Buffer.from([1, 2, 4]),
      'robots.txt': 'User-agent: *',
    });
    const c = compareDist(before, after);
    expect(c).toEqual({
      missing: ['assets/main.css'],
      added: ['robots.txt'],
      // index.html too: the stylesheet it names is gone, so its reference changed.
      changed: ['favicon.png', 'index.html'],
      changedScripts: [],
      ambiguous: [],
    });
    expect(isRegression(c)).toBe(true);
  });

  it('compares two assets that share a name as a set, not by hash order', () => {
    const a = dist({ 'assets/x-AAAAAAAA.css': 'a{}', 'assets/x-BBBBBBBB.css': 'b{}' });
    const b = dist({ 'assets/x-ZZZZZZZZ.css': 'a{}', 'assets/x-YYYYYYYY.css': 'b{}' });
    expect(isRegression(compareDist(a, b))).toBe(false);
    const c = dist({ 'assets/x-ZZZZZZZZ.css': 'a{}', 'assets/x-YYYYYYYY.css': 'c{}' });
    expect(compareDist(a, c).changed).toEqual(['assets/x.css']);
  });

  it('sees a page switch to another stylesheet even when both builds hold both', () => {
    // Codex's counterexample (PR 204 review): same files, the page's reference moved.
    const red = 'h1{color:red}';
    const blue = 'h1{color:blue}';
    const a = dist({
      'index.html': page('main-AAAAAAAA.js', 'x-RRRRRRRR.css'),
      'assets/main-AAAAAAAA.js': 'console.log(1)',
      'assets/x-RRRRRRRR.css': red,
      'assets/x-BBBBBBBB.css': blue,
    });
    const b = dist({
      'index.html': page('main-AAAAAAAA.js', 'x-BBBBBBBB.css'),
      'assets/main-AAAAAAAA.js': 'console.log(1)',
      'assets/x-RRRRRRRR.css': red,
      'assets/x-BBBBBBBB.css': blue,
    });
    const c = compareDist(a, b);
    expect(c.changed).toContain('index.html');
    expect(isRegression(c)).toBe(true);
  });

  it('follows a reference to the content it names, through a stylesheet to its font', () => {
    const css = (font: string) => `@font-face{src:url(/c/assets/font-${font}.woff2)}`;
    const a = dist({
      'index.html': page('main-AAAAAAAA.js', 'main-CCCCCCCC.css'),
      'assets/main-AAAAAAAA.js': 'console.log(1)',
      'assets/main-CCCCCCCC.css': css('FFFFFFFF'),
      'assets/font-FFFFFFFF.woff2': Buffer.from([1]),
    });
    const b = dist({
      'index.html': page('main-AAAAAAAA.js', 'main-DDDDDDDD.css'),
      'assets/main-AAAAAAAA.js': 'console.log(1)',
      'assets/main-DDDDDDDD.css': css('GGGGGGGG'),
      'assets/font-GGGGGGGG.woff2': Buffer.from([2]),
    });
    const c = compareDist(a, b);
    expect(c.changed).toEqual(['assets/font.woff2', 'assets/main.css', 'index.html']);
  });

  it('fails explicitly when two scripts lose their hashes to the same name', () => {
    // A script's content is expected to change, so a reference to one cannot be tied to
    // its content: with two of one name, which one a page loads would be lost.
    const a = dist({ 'assets/chunk-AAAAAAAA.js': '1', 'assets/chunk-BBBBBBBB.js': '2' });
    const b = dist({ 'assets/chunk-AAAAAAAA.js': '1', 'assets/chunk-BBBBBBBB.js': '2' });
    const c = compareDist(a, b);
    expect(c.ambiguous).toEqual(['assets/chunk.js']);
    expect(isRegression(c)).toBe(true);
  });
});
