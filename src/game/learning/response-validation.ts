import type { Exercise, LearningPhase } from "./types";

const MINIMUM_CHARACTERS_BY_PHASE: Record<LearningPhase, number> = {
  understand: 45,
  apply: 60,
  transfer: 80,
  review: 60,
};

/**
 * A rubric checklist is a reflection aid, not evidence that a learner produced
 * a meaningful response. Keep a phase-specific floor and reject obvious
 * repeated-character padding; do not pretend this is semantic grading.
 */
export function getMinimumResponseCharacters(exercise: Exercise): number {
  if (!exercise.responseRubric) return 0;
  return Math.max(
    exercise.responseRubric.minimumCharacters,
    MINIMUM_CHARACTERS_BY_PHASE[exercise.phase],
  );
}

export function hasSubstantiveResponse(exercise: Exercise, answer: string): boolean {
  if (!exercise.responseRubric) return true;
  const value = answer.trim();
  if (value.length < getMinimumResponseCharacters(exercise)) return false;

  const meaningful = [...value].filter((character) => /[\p{L}\p{N}]/u.test(character));
  if (meaningful.length < 12) return false;

  const uniqueCharacters = new Set(meaningful);
  if (uniqueCharacters.size < 8) return false;

  const longestRun = /(.)\1{5,}/u.test(value);
  return !longestRun;
}
