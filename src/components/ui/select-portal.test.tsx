// @vitest-environment happy-dom
/**
 * The open Select's list belongs inside the page's <main>. Base UI portals the popup to
 * <body> by default, outside every landmark, and axe's `region` rule flagged each open
 * list (validate run, 2026-12-10). Portalled into <main>, the list stays in the
 * landmark the select itself sits in.
 */
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, expect, test } from 'vitest';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './select';

let root: Root | undefined;
afterEach(() => {
  act(() => root?.unmount());
  root = undefined;
  document.body.innerHTML = '';
});

test('an open list is rendered inside <main>', async () => {
  const main = document.createElement('main');
  const container = document.createElement('div');
  main.append(container);
  document.body.append(main);
  root = createRoot(container);
  await act(async () => {
    root?.render(
      <Select defaultOpen defaultValue="a">
        <SelectTrigger aria-label="Choose">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="a">Alpha</SelectItem>
          <SelectItem value="b">Beta</SelectItem>
        </SelectContent>
      </Select>,
    );
  });

  const list = document.querySelector('[data-slot="select-content"]');
  expect(list).not.toBeNull();
  expect(main.contains(list)).toBe(true);
});
