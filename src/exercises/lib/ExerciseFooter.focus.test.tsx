// @vitest-environment happy-dom
/**
 * ExerciseFooter.focus.test.tsx — keyboard focus after a footer button goes away
 * (2026-12-23). Show answers and Reset remove themselves, and a completed Check disables
 * itself, so a keyboard user's focus dropped to <body>. The row takes it instead. A real
 * mouse click carries `detail: 1`; one made by the keyboard carries 0.
 */
import { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, expect, test, vi } from 'vitest';
import { ExerciseFooter } from './ExerciseFooter';

let root: Root | undefined;
afterEach(() => {
  act(() => root?.unmount());
  root = undefined;
  document.body.innerHTML = '';
  vi.restoreAllMocks();
});

/** An engine reduced to what the footer sees: wrong Check, reveal, reset. */
function Engine({ hasCheck = true, checkCompletes = false }) {
  const [state, setState] = useState({ canReveal: true, hasStarted: true, isComplete: false });
  return (
    <>
      <button type="button">Elsewhere</button>
      <ExerciseFooter
        onCheck={
          hasCheck ? () => setState((s) => ({ ...s, isComplete: checkCompletes })) : undefined
        }
        checkDisabled={!state.hasStarted || state.isComplete}
        onReset={() => setState({ canReveal: false, hasStarted: false, isComplete: false })}
        showReset={state.hasStarted}
        onShowAnswers={() => setState((s) => ({ ...s, canReveal: false }))}
        showAnswers={state.canReveal}
      />
    </>
  );
}

function render(engine = <Engine />) {
  const container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  act(() => root?.render(engine));
}

const button = (name: string) =>
  [...document.querySelectorAll('button')].find((b) => b.textContent === name);
const row = () => document.querySelector<HTMLElement>('[role="group"]');

function press(name: string, detail = 0) {
  const target = button(name);
  if (!target) throw new Error(`no ${name} button`);
  act(() => {
    target.focus();
    target.dispatchEvent(new MouseEvent('click', { bubbles: true, detail }));
  });
}

test('the row is a named group, and no tab stop until it is given focus', () => {
  render();
  expect(row()?.getAttribute('aria-label')).toBe('Exercise actions');
  expect(row()?.hasAttribute('tabindex')).toBe(false);
});

test.each(['Show answers', 'Reset'])('%s by keyboard leaves focus on the row', (name) => {
  render();
  const focus = vi.spyOn(HTMLElement.prototype, 'focus');
  press(name);
  expect(button(name)).toBeUndefined();
  expect(document.activeElement).toBe(row());
  expect(focus).toHaveBeenLastCalledWith({ preventScroll: true, focusVisible: true });
});

// Pressed while the page is still scrolling to the button: that scroll stops when the
// button goes, which left the focused row below the window (Chromium, line-match).
test('a row outside the window is scrolled to', () => {
  render();
  const focus = vi.spyOn(HTMLElement.prototype, 'focus');
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(0, window.innerHeight + 50, 100, 40),
  );
  press('Reset');
  expect(focus).toHaveBeenLastCalledWith({ preventScroll: false, focusVisible: true });
});

test('Reset in an engine with no Check leaves focus on the row, now empty', () => {
  render(<Engine hasCheck={false} />);
  press('Reset');
  expect(row()?.querySelector('button')).toBeNull();
  expect(document.activeElement).toBe(row());
});

test('a Check that disables itself hands focus to the row', () => {
  render(<Engine checkCompletes />);
  press('Check');
  expect(button('Check')?.disabled).toBe(true);
  expect(document.activeElement).toBe(row());
});

test('a Check that stays keeps its own focus', () => {
  render();
  press('Check');
  expect(document.activeElement).toBe(button('Check'));
});

test.each(['Show answers', 'Reset'])('%s by mouse does not focus the row', (name) => {
  render();
  press(name, 1);
  expect(button(name)).toBeUndefined();
  expect(document.activeElement).not.toBe(row());
  expect(row()?.hasAttribute('tabindex')).toBe(false);
});

test('the row stops being focusable once focus leaves it', () => {
  render();
  press('Show answers');
  act(() => button('Elsewhere')?.focus());
  expect(row()?.hasAttribute('tabindex')).toBe(false);
});

test('a press that changed nothing never takes focus later from where the learner is', () => {
  const footer = (showReset: boolean) => (
    <>
      <button type="button">Elsewhere</button>
      <ExerciseFooter
        onReset={() => undefined}
        showReset={showReset}
        onShowAnswers={() => undefined}
        showAnswers={false}
      />
    </>
  );
  render(footer(true));
  press('Reset');
  button('Elsewhere')?.focus();
  act(() => root?.render(footer(false)));
  expect(document.activeElement).toBe(button('Elsewhere'));
});
