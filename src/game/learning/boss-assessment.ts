import type { AssessmentDifficulty, Exercise, LearningPhase } from "./types";

export interface BossAssessmentConfig {
  difficulty: AssessmentDifficulty;
  requiredPhase: LearningPhase;
  assessmentObjectiveOrder?: string[];
  assessmentPoolId?: string;
}

export interface BossAssessmentPool {
  exercises: Exercise[];
  usesDedicatedPool: boolean;
  missingObjectiveIds: string[];
}

/**
 * Boss assessments must never silently fall back to ordinary practice.
 * A missing dedicated assessment is a content-integrity failure, not a reason
 * to replay a lesson question. Returning an empty pool makes that failure
 * visible to validation and prevents repeated teaching prompts in battle.
 */
export function resolveBossAssessmentPool(
  boss: BossAssessmentConfig,
  objectiveIds: string[],
  _courseExercises: Exercise[],
  assessmentExercises: Exercise[],
): BossAssessmentPool {
  const dedicatedCandidates = boss.assessmentPoolId
    ? assessmentExercises.filter((exercise) => exercise.id.startsWith(`${boss.assessmentPoolId}-`))
    : assessmentExercises;
  const missingObjectiveIds = objectiveIds.filter((objectiveId) =>
    !dedicatedCandidates.some((exercise) =>
      exercise.objectiveId === objectiveId
      && exercise.assessmentDifficulty === boss.difficulty
      && exercise.phase === boss.requiredPhase,
    ),
  );
  const complete = objectiveIds.length > 0 && missingObjectiveIds.length === 0;
  return {
    exercises: complete ? dedicatedCandidates : [],
    usesDedicatedPool: true,
    missingObjectiveIds,
  };
}

/**
 * Select the next unassessed objective in the authored cross-subject sequence.
 * When multiple authored variants exist for one objective, use the stable
 * variantIndex to rotate among them without introducing runtime network/AI
 * dependencies or changing the question halfway through a render.
 */
export function getNextBossAssessmentExercise(
  boss: BossAssessmentConfig,
  objectiveIds: string[],
  completedObjectiveIds: string[],
  courseExercises: Exercise[],
  assessmentExercises: Exercise[],
  variantIndex = 0,
): Exercise | undefined {
  const pool = resolveBossAssessmentPool(boss, objectiveIds, courseExercises, assessmentExercises);
  if (pool.missingObjectiveIds.length > 0) return undefined;
  const orderedObjectiveIds = (boss.assessmentObjectiveOrder ?? objectiveIds)
    .filter((objectiveId) => objectiveIds.includes(objectiveId));
  const nextObjectiveId = orderedObjectiveIds.find((objectiveId) => !completedObjectiveIds.includes(objectiveId));
  if (!nextObjectiveId) return undefined;
  const variants = pool.exercises
    .filter((exercise) =>
      exercise.objectiveId === nextObjectiveId
      && exercise.assessmentDifficulty === boss.difficulty
      && exercise.phase === boss.requiredPhase,
    )
    .sort((left, right) => left.id.localeCompare(right.id));
  if (variants.length === 0) return undefined;
  const normalizedIndex = ((Math.floor(variantIndex) % variants.length) + variants.length) % variants.length;
  return variants[normalizedIndex];
}
