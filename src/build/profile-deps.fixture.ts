/**
 * profile-deps.fixture.ts — the five packages a stage must resolve, as small but real
 * packages: each has an entry Node's resolver selects and that exists, in the shapes the
 * real ones use (Codex CP1, F4). `react` and `react-dom` select `main` (CommonJS); `vite`
 * and `@tailwindcss/vite` are ESM-only behind `exports`; `tailwindcss` has `exports`
 * with a `style` condition for CSS and an `import` one for code. Metadata alone would
 * not do: a package.json with no entry resolves to nothing.
 */
const PACKAGES: Record<string, Record<string, string>> = {
  vite: {
    'package.json':
      '{"name":"vite","type":"module","exports":{".":{"import":"./dist/node/index.js"}}}',
    'dist/node/index.js': 'export const vite = 1;\n',
  },
  react: {
    'package.json': '{"name":"react","main":"index.js"}',
    'index.js': 'module.exports = {};\n',
  },
  'react-dom': {
    'package.json': '{"name":"react-dom","main":"index.js"}',
    'index.js': 'module.exports = {};\n',
  },
  tailwindcss: {
    'package.json':
      '{"name":"tailwindcss","exports":{".":{"style":"./index.css","import":"./dist/lib.mjs"}}}',
    'index.css': '@layer base;\n',
    'dist/lib.mjs': 'export default {};\n',
  },
  '@tailwindcss/vite': {
    'package.json':
      '{"name":"@tailwindcss/vite","type":"module","exports":{".":{"import":"./dist/index.mjs"}}}',
    'dist/index.mjs': 'export default () => ({});\n',
  },
};

/** The entry file Node selects for each package, relative to the package folder. */
export const REQUIRED_PACKAGE_ENTRIES: Record<string, string> = {
  vite: 'dist/node/index.js',
  react: 'index.js',
  'react-dom': 'index.js',
  tailwindcss: 'dist/lib.mjs',
  '@tailwindcss/vite': 'dist/index.mjs',
};

/** The five packages as files under `node_modules/`, for a fixture's `write()`. */
export function requiredPackageFiles(): Record<string, string> {
  return Object.fromEntries(
    Object.entries(PACKAGES).flatMap(([name, files]) =>
      Object.entries(files).map(([file, body]) => [`node_modules/${name}/${file}`, body]),
    ),
  );
}
