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
 * Boss encounters are summative assessments, not another lesson-practice screen.
 * If any objective lacks a dedicated item, fail closed instead of replaying course exercises.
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
