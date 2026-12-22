/**
 * annotated-reading-schema.ts — the `content` of an `annotated-reading` exercise (spec §3, §4).
 * Every object is strict, so a misspelt `hint` fails the build instead of vanishing. Rich
 * text comes out parsed. The parser throws, and an error thrown inside a Zod transform would
 * lose the file's name, so each one becomes an issue at its own field.
 *
 * What a link points AT is checked by the loader (annotated-reading-links.ts), which knows the
 * lesson's popups and hover cards.
 */
import { z } from 'zod';
import { ExerciseConfigSchema } from '@/config/lo-schema';
import { instructionsField } from '@/exercises/lib/instructions';
import {
  countStarred,
  optionProblems,
  RadioQuizQuestionSchema,
} from '@/exercises/radio-quiz/radio-quiz-schema';
import { langInfo } from '@/lib/lang-dir';
import { parseRichText } from '@/lo/rich-text/parse-rich-text';
import { collectAudioPaths } from '@/lo/rich-text/rich-text-nodes';
import { readText } from './annotated-text';
import { matchSnippet } from './hint-ranges';

/** Run `read`, turning what it throws into an issue at this field. */
function orIssue<T>(read: () => T, ctx: z.RefinementCtx): T {
  try {
    return read();
  } catch (error) {
    ctx.addIssue({ code: 'custom', message: (error as Error).message });
    return z.NEVER;
  }
}

const inlineText = z
  .string()
  .min(1)
  .transform((html, ctx) =>
    orIssue(() => {
      const nodes = parseRichText(html);
      if (collectAudioPaths(nodes).length > 0) {
        throw new Error('annotated-reading text cannot hold audio');
      }
      return nodes;
    }, ctx),
  );

const { prompt, options, explanation } = RadioQuizQuestionSchema.shape;

/** `radio-quiz`'s question without the `audio` it never plays, plus a hint. */
const QuestionSchema = z
  .strictObject({ prompt, options, explanation, hint: z.array(inlineText).min(1).optional() })
  .refine((question) => countStarred(question.options) === 1, {
    message: 'Each question must mark exactly one option correct with a leading "*".',
    path: ['options'],
  });

const langCode = z
  .string()
  .min(1)
  .superRefine((tag, ctx) => {
    orIssue(() => langInfo(tag), ctx);
  });

export const AnnotatedReadingContentSchema = z
  .strictObject({
    ...instructionsField,
    text: z.array(inlineText).min(1),
    source: inlineText.optional(),
    questionsLang: langCode.optional(),
    questions: z.array(QuestionSchema).min(1),
    translation: z.strictObject({ modal: z.string().min(1) }).optional(),
  })
  .superRefine((content, ctx) => {
    content.questions.forEach((question, index) => {
      for (const message of optionProblems(question.options, index)) {
        ctx.addIssue({ code: 'custom', message, path: ['questions', index, 'options'] });
      }
      (question.hint ?? []).forEach((snippet, at) => {
        const match = matchSnippet(content.text, snippet);
        if (match.kind === 'match') return;
        const quote = `question ${index + 1}: the hint “${readText(snippet).replaceAll('\n', ' / ')}”`;
        ctx.addIssue({
          code: 'custom',
          path: ['questions', index, 'hint', at],
          message:
            match.kind === 'none'
              ? `${quote} is not in any one entry of the text — copy it exactly, without note numbers`
              : `${quote} is in the text ${match.count} times — quote more of the line`,
        });
      });
    });
  });
export type AnnotatedReadingContent = z.infer<typeof AnnotatedReadingContentSchema>;

export const AnnotatedReadingExerciseConfigSchema = ExerciseConfigSchema.extend({
  type: z.literal('annotated-reading'),
  content: AnnotatedReadingContentSchema,
});
export type AnnotatedReadingExerciseConfig = z.infer<typeof AnnotatedReadingExerciseConfigSchema>;
