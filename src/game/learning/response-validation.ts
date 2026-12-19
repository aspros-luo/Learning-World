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

export interface ResponseSelfReview {
  checkedCriterionIds: string[];
  evidenceByCriterion: Record<string, string>;
}

/**
 * A reflection checkbox is not enough: the learner must quote two distinct
 * snippets that actually occur in their answer. This remains structural
 * validation, not semantic grading.
 */
export function hasValidSelfReview(
  exercise: Exercise,
  answer: string,
  selfReview?: ResponseSelfReview,
): boolean {
  if (!exercise.responseRubric) return true;
  if (typeof answer !== "string" || !selfReview || typeof selfReview !== "object"
    || !Array.isArray(selfReview.checkedCriterionIds)) return false;
  const allowed = new Set(exercise.responseRubric.criteria.map((criterion) => criterion.id));
  const checked = [...new Set(selfReview.checkedCriterionIds.filter((id): id is string =>
    typeof id === "string" && allowed.has(id),
  ))];
  if (checked.length < 2) return false;
  const evidenceSource = selfReview.evidenceByCriterion && typeof selfReview.evidenceByCriterion === "object"
    ? selfReview.evidenceByCriterion
    : {};
  const evidence = checked
    .map((id) => {
      const rawQuote = evidenceSource[id];
      return typeof rawQuote === "string" ? rawQuote.trim() : "";
    })
    .filter((quote) => [...quote].length >= 4 && answer.includes(quote));
  return new Set(evidence).size >= 2;
}
