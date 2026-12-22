/**
 * static-parts.ts — what a type shows before its engine loads and without JavaScript (E69). A
 * type with no entry shows ExerciseHost's bare message. In the main bundle and in the Bun
 * prerender: keep parts small, and never import an engine or its schema here.
 */
import type { ComponentType, ReactNode } from 'react';
import { AnnotatedReadingStatic } from './annotated-reading/AnnotatedReadingStatic';
import type { ExerciseType } from '@/config/exercise-types';

export interface StaticPartProps {
  config: unknown;
  /** The message or loading note to show where the interactive part will be. */
  children: ReactNode;
}

const STATIC_PARTS: Partial<Record<ExerciseType, ComponentType<StaticPartProps>>> = {
  'annotated-reading': AnnotatedReadingStatic,
};

export function getStaticPart(type: ExerciseType): ComponentType<StaticPartProps> | undefined {
  return STATIC_PARTS[type];
}
