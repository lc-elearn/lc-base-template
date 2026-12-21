/**
 * text-fields.test.ts — the text-field map is complete and matches the way rules are
 * written (RTL PR 3, plan revision 4, "Keeping the map complete", checks 2 and 3).
 */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { EXERCISE_CONFIG_SCHEMAS } from '@/exercises/exercise-schemas';
import { BLOCK_RENDERERS } from '@/lo/blocks/block-renderers';
import { SHOWCASE_FIXTURES } from '@/showcase/fixtures';
import { BLOCK_FIXTURES } from '@/ui-showcase/block-fixtures';
import {
  BLOCK_FIELDS,
  EXERCISE_FIELDS,
  FILE_FIELDS,
  fileKindOf,
  patternOf,
  renderCoverageGaps,
  ruleFor,
  rulesFor,
  textFieldInventory,
} from './text-fields';
import { walkFile } from './text-walk';

const REPO_ROOT = path.resolve(import.meta.dirname, '../..');
const EXAMPLE_BLOCKS = path.join(REPO_ROOT, 'lo-config/lo-00-example/blocks');

describe('check 2 — every type has rules, and no rule names a missing type', () => {
  it('covers every engine in EXERCISE_CONFIG_SCHEMAS', () => {
    expect(Object.keys(EXERCISE_FIELDS).sort()).toEqual(
      Object.keys(EXERCISE_CONFIG_SCHEMAS).sort(),
    );
  });

  it('covers every block in BLOCK_RENDERERS', () => {
    expect(Object.keys(BLOCK_FIELDS).sort()).toEqual(Object.keys(BLOCK_RENDERERS).sort());
  });

  it('gives every rule a source a reviewer can follow', () => {
    const all = [...Object.values(EXERCISE_FIELDS), ...Object.values(BLOCK_FIELDS)].flat();
    expect(all.filter((entry) => entry.source.trim() === '')).toEqual([]);
  });
});

describe('check 3 — every fixture classifies', () => {
  it.each(SHOWCASE_FIXTURES.map((fixture) => [fixture.id, fixture] as const))(
    'showcase fixture %s',
    (_id, fixture) => {
      const result = walkFile(`lo-config/lo-x/exercises/${fixture.id}/exercise.json`, {
        type: fixture.type,
        ...(fixture.config as object),
      });
      expect(result.leaves.filter((leaf) => leaf.rule === undefined).map((l) => l.pattern)).toEqual(
        [],
      );
      expect(result.invalid).toEqual([]);
    },
  );

  it.each(BLOCK_FIXTURES.map((fixture) => [fixture.id, fixture] as const))(
    'block fixture %s',
    (_id, fixture) => {
      const result = walkFile(`lo-config/lo-x/blocks/${fixture.id}/block.json`, fixture.config);
      expect(result.leaves.filter((leaf) => leaf.rule === undefined).map((l) => l.pattern)).toEqual(
        [],
      );
      expect(result.invalid).toEqual([]);
    },
  );

  // E68 P3: captions are classified, so a block that carries one does not fail guard i.
  it('classifies a text block caption and an intro image caption', () => {
    const where = 'lo-config/lo-x/blocks/01-x/block.json';
    for (const type of ['prose', 'grammar', 'intro']) {
      const result = walkFile(where, {
        type,
        title: 'T',
        content: { text: ['A.'], caption: 'Credit <em>x</em>' },
      });
      expect(result.leaves.filter((leaf) => leaf.rule === undefined).map((l) => l.pattern)).toEqual(
        [],
      );
      expect(ruleFor(rulesFor('block', type) ?? [], 'content.caption')).toMatchObject({
        language: 'english',
        format: 'inline',
      });
    }
    const intro = walkFile(where, {
      type: 'intro',
      title: 'T',
      content: { text: ['A.'], image: { src: 'a.svg', alt: 'x', caption: 'Un <em>duo</em>' } },
    });
    expect(intro.leaves.filter((leaf) => leaf.rule === undefined).map((l) => l.pattern)).toEqual(
      [],
    );
    expect(ruleFor(rulesFor('block', 'intro') ?? [], 'content.image.caption')).toMatchObject({
      language: 'english',
      format: 'inline',
    });
  });

  // Blocks have no showcase fixtures of their own beyond BLOCK_FIXTURES, so the example
  // lesson carries the rest: between them, every block type is classified against content.
  it('meets every block type in the example lesson or a block fixture', () => {
    const inExample = readdirSync(EXAMPLE_BLOCKS).map(
      (folder) =>
        (
          JSON.parse(readFileSync(path.join(EXAMPLE_BLOCKS, folder, 'block.json'), 'utf-8')) as {
            type: string;
          }
        ).type,
    );
    const met = new Set([...inExample, ...BLOCK_FIXTURES.map((fixture) => fixture.config.type)]);
    expect(Object.keys(BLOCK_RENDERERS).filter((type) => !met.has(type))).toEqual([]);
  });
});

describe('patterns and rules', () => {
  it('drops array indices from a JSON path', () => {
    expect(patternOf(['content', 'cards', 3, 'target'])).toBe('content.cards[].target');
    expect(patternOf(['content', 'text', 0])).toBe('content.text[]');
  });

  it('knows the six file kinds guard i classifies, and nothing else', () => {
    expect(fileKindOf('course.json')).toBe('course');
    expect(fileKindOf('lo-config/lo-01-a/lo.json')).toBe('lo');
    expect(fileKindOf('lo-config/lo-01-a/blocks/00-intro/block.json')).toBe('block');
    expect(fileKindOf('lo-config/lo-01-a/exercises/01-x/exercise.json')).toBe('exercise');
    expect(fileKindOf('lo-config/lo-01-a/modals/m/modal.json')).toBe('modal');
    expect(fileKindOf('lo-config/lo-01-a/hovers/h/hover.json')).toBe('hover');
    expect(fileKindOf('lo-config/lo-01-a/notes.json')).toBeUndefined();
  });

  it('matches a title rule to its segments: text is the title, lang is not text', () => {
    const rules = rulesFor('lo', undefined) ?? [];
    expect(ruleFor(rules, 'title[].text')?.language).toBe('title');
    expect(ruleFor(rules, 'title[].lang')?.language).toBe('none');
    expect(ruleFor(rules, 'sections[].label[].text')?.language).toBe('title');
  });

  it('matches * to one key and no deeper', () => {
    const rules = rulesFor('exercise', 'flashcards') ?? [];
    expect(ruleFor(rules, 'labels.check')?.language).toBe('english');
    expect(ruleFor(rules, 'labels.check.deeper')).toBeUndefined();
  });

  it('lets a type’s own rule win over the envelope’s', () => {
    expect(ruleFor(rulesFor('exercise', 'drag-fill-gaps') ?? [], 'labels.blank')?.language).toBe(
      'course',
    );
    expect(ruleFor(rulesFor('exercise', 'select') ?? [], 'labels.blank')?.language).toBe('english');
  });

  it('has no rules for a block or engine type that does not exist', () => {
    expect(rulesFor('block', 'no-such-block')).toBeUndefined();
    expect(rulesFor('exercise', 'no-such-engine')).toBeUndefined();
  });

  it('reads grammar text as course language and prose as English', () => {
    const grammar = rulesFor('block', 'grammar') ?? [];
    const prose = rulesFor('block', 'prose') ?? [];
    expect(ruleFor(grammar, 'content.text[]')).toMatchObject({
      language: 'course',
      format: 'entries',
    });
    expect(ruleFor(prose, 'content.text[]')).toMatchObject({
      language: 'english',
      format: 'entries',
    });
  });
});

describe('the render-agreement inventory, derived from the map alone (Codex review of Checkpoint 3)', () => {
  const inventory = textFieldInventory();

  it('holds every text rule of every engine, block, the envelope and each file, and no `none` rule', () => {
    const textRules = (rules: readonly { language: string }[]) =>
      rules.filter((entry) => entry.language !== 'none').length;
    const expected =
      2 * textRules(rulesFor('exercise', 'select')?.slice(EXERCISE_FIELDS.select.length) ?? []) +
      Object.values(EXERCISE_FIELDS).reduce((sum, rules) => sum + textRules(rules), 0) +
      Object.values(BLOCK_FIELDS).reduce((sum, rules) => sum + textRules(rules), 0) +
      Object.values(FILE_FIELDS).reduce((sum, rules) => sum + textRules(rules), 0);
    expect(inventory.size).toBe(expected);
    expect([...inventory.values()].filter((entry) => entry.language === 'none')).toEqual([]);
  });

  it('keys fields by kind, type and path, with the envelope under `*`', () => {
    expect(inventory.get('exercise:flashcards:content.cards[].target')?.language).toBe('course');
    expect(inventory.get('block:vocabulary:content.items[].term')?.language).toBe('course');
    expect(inventory.get('exercise:*:title')?.language).toBe('title');
    expect(inventory.get('block:*:title')?.language).toBe('title');
    expect(inventory.get('exercise:*:labels.*')?.language).toBe('english');
    expect(inventory.get('exercise:drag-fill-gaps:labels.blank')?.language).toBe('course');
    expect(inventory.get('lo.json:sections[].exercises[].tabs[].media.image.alt')?.language).toBe(
      'english',
    );
    expect(inventory.get('modal.json:content[]')?.language).toBe('popup');
    expect(inventory.get('course.json:courseTitle')?.language).toBe('title');
    expect(inventory.has('course.json:languageCode')).toBe(false);
  });

  it('fails a newly classified field that no probe renders and no unverified entry explains', () => {
    const covered = [...inventory.keys()];
    expect(renderCoverageGaps(inventory.keys(), covered, [])).toEqual({ missing: [], unknown: [] });
    const withNewField = [...inventory.keys(), 'exercise:select:content.newField'];
    expect(renderCoverageGaps(withNewField, covered, [])).toEqual({
      missing: ['exercise:select:content.newField'],
      unknown: [],
    });
  });

  it('fails a probe or an unverified entry for a field the map does not classify', () => {
    expect(
      renderCoverageGaps(inventory.keys(), [...inventory.keys(), 'exercise:x:y'], ['z:w']),
    ).toEqual({ missing: [], unknown: ['exercise:x:y', 'z:w'] });
  });
});
