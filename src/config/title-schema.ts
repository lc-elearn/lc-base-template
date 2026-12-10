/**
 * title-schema.ts — the one type every title field takes (RTL spec §4.3, D10).
 *
 * A plain string means English. (One legacy exception, kept for compatibility: a
 * plain-string modal or hover-card title keeps its popup's `lang`, rendered as before by
 * ModalProvider and HoverTerm. A segment without `lang` is English everywhere.) Ordered
 * segments mark language where it changes: `[{ "text": "Introduction " }, { "text":
 * "مقدمة", "lang": "ar" }]`. Direction is never written: it comes from `lang` through the
 * generated language map, so a `lang` the map lacks fails the load.
 *
 * Relative imports only: course.config.ts reaches this, and the Bun prerender loads that.
 */
import { z } from 'zod';
import { langInfo } from '../lib/lang-dir';

export const SegmentSchema = z.strictObject({
  text: z.string().min(1),
  lang: z
    .string()
    .min(1)
    .optional()
    .superRefine((tag, context) => {
      if (tag === undefined) return;
      try {
        langInfo(tag);
      } catch (error) {
        context.addIssue({ code: 'custom', message: (error as Error).message });
      }
    }),
});

export const TitleSchema = z.union([z.string().min(1), z.array(SegmentSchema).min(1)]);

export type Segment = z.infer<typeof SegmentSchema>;
export type Title = z.infer<typeof TitleSchema>;
