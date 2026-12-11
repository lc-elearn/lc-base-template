/**
 * title-audit.test.ts — the audit of plain-string titles (RTL spec §8.2): exactly the
 * twelve TitleSchema fields, by schema position, each with the language it is read as.
 */
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { auditTitles, formatAudit } from './title-audit';

function tree(files: Record<string, unknown>): string {
  const root = mkdtempSync(join(tmpdir(), 'title-audit-'));
  for (const [path, json] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), JSON.stringify(json));
  }
  return root;
}

const LO = 'lo-config/lo-01-a';

describe('auditTitles', () => {
  const root = tree({
    'course.json': {
      courseTitle: 'Course',
      languageCode: 'es',
      landingCopy: { heading: 'Hola', subheading: 'Start' },
    },
    [`${LO}/lo.json`]: {
      title: 'Uno',
      description: 'About',
      sections: [
        {
          id: 's',
          label: 'Sección',
          navLabel: 'Sec',
          blocks: ['01-intro'],
          exercises: ['01-select', { id: 'set', title: 'Set', tabs: [] }],
        },
        { id: 't', label: [{ text: 'Dos', lang: 'es' }] },
      ],
    },
    [`${LO}/blocks/01-intro/block.json`]: {
      title: 'Intro',
      content: { label: 'Tabs decoy', tabs: [{ label: 'Tab decoy', title: 'Decoy' }] },
    },
    [`${LO}/exercises/01-select/exercise.json`]: {
      title: 'Pick',
      items: [{ title: 'Item decoy', label: 'Label decoy' }],
    },
    [`${LO}/modals/m/modal.json`]: { title: 'Modal', lang: 'es', body: 'x' },
    [`${LO}/modals/n/modal.json`]: { title: 'Plain modal', body: 'x' },
    [`${LO}/hovers/h/hover.json`]: { title: 'Hover', body: 'x' },
    [`${LO}/hovers/k/hover.json`]: { title: 'Término', lang: 'es', body: 'x' },
  });

  const en = { readAs: 'en', rule: 'default' } as const;
  const popup = { readAs: 'es', rule: 'popup' } as const;
  const inherited = { readAs: null, rule: 'inherited' } as const;

  it('lists the twelve title fields, by position, each with the language it is read as', () => {
    expect(auditTitles(root)).toEqual([
      { file: 'course.json', field: 'courseTitle', text: 'Course', ...en },
      { file: 'course.json', field: 'landingCopy.heading', text: 'Hola', ...en },
      { file: 'course.json', field: 'landingCopy.subheading', text: 'Start', ...en },
      { file: `${LO}/blocks/01-intro/block.json`, field: 'title', text: 'Intro', ...en },
      { file: `${LO}/exercises/01-select/exercise.json`, field: 'title', text: 'Pick', ...en },
      { file: `${LO}/hovers/h/hover.json`, field: 'title', text: 'Hover', ...inherited },
      { file: `${LO}/hovers/k/hover.json`, field: 'title', text: 'Término', ...popup },
      { file: `${LO}/lo.json`, field: 'description', text: 'About', ...en },
      { file: `${LO}/lo.json`, field: 'sections.0.exercises.1.title', text: 'Set', ...en },
      { file: `${LO}/lo.json`, field: 'sections.0.label', text: 'Sección', ...en },
      { file: `${LO}/lo.json`, field: 'sections.0.navLabel', text: 'Sec', ...en },
      { file: `${LO}/lo.json`, field: 'title', text: 'Uno', ...en },
      { file: `${LO}/modals/m/modal.json`, field: 'title', text: 'Modal', ...popup },
      { file: `${LO}/modals/n/modal.json`, field: 'title', text: 'Plain modal', ...en },
    ]);
  });

  it('formats a review list that separates popup titles from English ones', () => {
    const text = formatAudit(auditTitles(root));
    expect(text).toContain('course.json  landingCopy.heading  "Hola"  read as en');
    expect(text).toContain(
      `${LO}/modals/m/modal.json  title  "Modal"  read as es (its popup's lang)`,
    );
    expect(text).toContain(
      "14 plain-string titles: 11 read as English, 2 as their popup's language, 1 inherited",
    );
    expect(text).toContain('Tag a title only where the language it is read as is wrong');
  });

  // Codex review of packet 2: a hover card renders inline, inside whatever language span
  // holds its term, so a card with no `lang` of its own is read in its usage's language,
  // which can differ between usages. The audit cannot know it and must not say English.
  // A modal is different: it opens in a portal, outside every span, so it stays English.
  it('reports a hover title without its own lang as inherited, never as English', () => {
    const text = formatAudit(auditTitles(root));
    expect(text).toContain(
      `${LO}/hovers/h/hover.json  title  "Hover"  inherited from each place the term is used: review those usages`,
    );
    expect(text).not.toContain(`${LO}/hovers/h/hover.json  title  "Hover"  read as en`);
    expect(text).toContain(`${LO}/modals/n/modal.json  title  "Plain modal"  read as en`);
  });

  it('says findings never fail it, while unreadable files still do', () => {
    expect(formatAudit(auditTitles(root))).toContain('Listing a title is not a failure');
    const broken = tree({ 'course.json': {} });
    writeFileSync(join(broken, 'course.json'), '{ not json');
    expect(() => auditTitles(broken)).toThrow(/course\.json/);
  });

  // Being read as the popup's language makes a title right only if its text is in that
  // language, which the audit cannot know; so the summary never calls one "already right".
  it('never calls a popup title right just because it is read as the popup language', () => {
    const text = formatAudit(auditTitles(root));
    expect(text).not.toMatch(/already right/i);
    expect(text).toContain(
      "A popup title read as its popup's language is right only if its text is in that language",
    );
  });
});
