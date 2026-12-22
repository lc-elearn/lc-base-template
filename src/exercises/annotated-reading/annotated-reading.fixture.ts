/**
 * annotated-reading.fixture.ts — two showcase cards (E69): everything the type can do, and the
 * least it needs. The poem is Bécquer's Rima LIII (1871), out of copyright; the translation
 * was written for the template. The popups it points at are here too, since the showcase has no
 * lesson to declare them (ShowcasePopups.tsx).
 */
import type { z } from 'zod';
import type { HoverContent } from '@/lo/rich-text/hover/hover-context';
import type { ModalContent } from '@/lo/rich-text/modal/modal-context';
import { parseRichText } from '@/lo/rich-text/parse-rich-text';
import { parseRichTextEntry } from '@/lo/rich-text/parse-rich-text-entry';
import type { ShowcaseFixture } from '@/showcase/fixture-types';
import type { AnnotatedReadingExerciseConfigSchema } from './annotated-reading-schema';

type AnnotatedReadingConfigInput = z.input<typeof AnnotatedReadingExerciseConfigSchema>;

const note = (number: number) =>
  `<a class="modal-link" href="#content" data-modal-target="rima-note-${number}">[${number}]</a>`;
const word = (id: string, label: string) =>
  `<span class="hover-term" data-hover-target="${id}">${label}</span>`;

const full: AnnotatedReadingConfigInput = {
  type: 'annotated-reading',
  content: {
    text: [
      `Volverán las oscuras ${word('golondrina', 'golondrinas')}<br>en tu balcón sus nidos a colgar,${note(1)}<br>y, otra vez, con el ala a sus cristales<br>jugando llamarán.`,
      'Pero aquellas que el vuelo refrenaban<br>tu hermosura y mi dicha a contemplar,<br>aquellas que aprendieron nuestros nombres…<br>esas… ¡no volverán!',
      `Volverán las tupidas ${word('madreselva', 'madreselvas')}<br>de tu jardín las ${word('tapia', 'tapias')} a escalar,<br>y otra vez a la tarde, aún más hermosas,<br>sus flores se abrirán;`,
      `Pero aquellas, cuajadas de ${word('rocio', 'rocío')}${note(2)},<br>cuyas gotas mirábamos temblar<br>y caer, como lágrimas del día…<br>esas… ¡no volverán!`,
    ],
    source: 'Gustavo Adolfo Bécquer, <em>Rimas</em>, 1871 (from Rima LIII); spelling modernised.',
    questions: [
      {
        prompt: '¿Qué harán las golondrinas en el balcón?',
        options: ['*Colgar sus nidos', 'Cantar al alba', 'Beber agua'],
        explanation: 'They will hang their nests there again.',
        hint: ['Volverán las oscuras golondrinas<br>en tu balcón sus nidos a colgar,'],
      },
      {
        prompt: '¿Qué dos cosas vuelven cada año?',
        options: [
          '*Las golondrinas y las madreselvas',
          'Los nombres y las lágrimas',
          'La dicha y la hermosura',
        ],
        hint: ['Volverán las oscuras golondrinas', 'Volverán las tupidas madreselvas'],
      },
      {
        prompt: '¿Qué golondrinas no volverán?',
        options: [
          '*Las que aprendieron los nombres de los amantes',
          'Las que anidan en el jardín',
          'Las que llegan de noche',
        ],
        hint: ['aquellas que aprendieron nuestros nombres…'],
      },
      {
        prompt: '¿Qué escalan las madreselvas?',
        options: ['*Las tapias del jardín', 'Los cristales', 'El balcón'],
      },
      {
        prompt: '¿Con qué se comparan las gotas de rocío?',
        options: ['*Con lágrimas', 'Con cristales', 'Con estrellas'],
        hint: ['cuyas gotas mirábamos temblar<br>y caer, como lágrimas del día…'],
      },
      {
        prompt: '¿Cuál es el tono del poema?',
        options: ['*Melancólico', 'Cómico', 'Festivo'],
        explanation: 'What was shared will not come back, though nature does.',
      },
    ],
    translation: { modal: 'rima-translation' },
  },
  options: { shuffle: true },
};

const minimal: AnnotatedReadingConfigInput = {
  type: 'annotated-reading',
  content: {
    text: ['¿Qué es poesía? dices mientras clavas<br>en mi pupila tu pupila azul;'],
    questionsLang: 'en',
    questions: [
      { prompt: 'What colour are the eyes?', options: ['*Blue', 'Green', 'Brown'] },
      { prompt: 'What is being asked about?', options: ['*Poetry', 'Love', 'The sea'] },
    ],
  },
};

export const annotatedReadingFixtures: ShowcaseFixture[] = [
  {
    id: 'annotated-reading',
    title: 'annotated-reading — a poem with notes, glossary, translation and hints',
    type: 'annotated-reading',
    config: full,
  },
  {
    id: 'annotated-reading-minimal',
    title: 'annotated-reading — text and questions only',
    type: 'annotated-reading',
    config: minimal,
  },
];

const modal = (id: string, title: string, content: readonly string[]): ModalContent => ({
  id,
  title,
  lang: 'en',
  content: content.map((entry) => parseRichTextEntry(entry)),
});
const hover = (id: string, title: string, line: string): HoverContent => ({
  id,
  title: [{ text: title, lang: 'es' }],
  lang: 'en',
  content: [parseRichText(line)],
});

export const annotatedReadingModals: Readonly<Record<string, ModalContent>> = {
  'rima-note-1': modal('rima-note-1', 'Note 1', ['Swallows return to the same nest each spring.']),
  'rima-note-2': modal('rima-note-2', 'Note 2', ['<em>Cuajadas de</em>: covered all over with.']),
  'rima-translation': modal('rima-translation', 'The dark swallows will return', [
    'The dark swallows will return<br>to hang their nests upon your balcony,<br>and once again, in play, their wings<br>will tap against its panes.',
    'But those that slowed their flight<br>to gaze upon your beauty and my joy,<br>those that learned our names…<br>those… will not return!',
    'The thick honeysuckle will return<br>to climb your garden walls,<br>and once again at evening, lovelier still,<br>its flowers will open.',
    'But those, all hung with dew,<br>whose drops we watched as they trembled<br>and fell like tears of the day…<br>those… will not return!',
    'Translation written for this template.',
  ]),
};

export const annotatedReadingHovers: Readonly<Record<string, HoverContent>> = {
  golondrina: hover('golondrina', 'la golondrina', 'swallow (the bird)'),
  madreselva: hover('madreselva', 'la madreselva', 'honeysuckle'),
  tapia: hover('tapia', 'la tapia', 'garden wall'),
  rocio: hover('rocio', 'el rocío', 'dew'),
};
