import type { AssessmentDifficulty, Exercise, LearningPhase } from "./types";

export interface BossAssessmentConfig {
  difficulty: AssessmentDifficulty;
  requiredPhase: LearningPhase;
  assessmentObjectiveOrder?: string[];
}

export interface BossAssessmentPool {
  exercises: Exercise[];
  usesDedicatedPool: boolean;
}

/**
 * Prefer assessment-only variants when the entire Boss scope is covered.
 * Until a chapter has a complete dedicated pool, use its phase-specific course exercises.
 */
export function resolveBossAssessmentPool(
  boss: BossAssessmentConfig,
  objectiveIds: string[],
  courseExercises: Exercise[],
  assessmentExercises: Exercise[],
): BossAssessmentPool {
  const hasCompleteDedicatedPool = objectiveIds.length > 0 && objectiveIds.every((objectiveId) =>
    assessmentExercises.some((exercise) =>
      exercise.objectiveId === objectiveId
      && exercise.assessmentDifficulty === boss.difficulty
      && exercise.phase === boss.requiredPhase,
    ),
  );
  return {
    exercises: hasCompleteDedicatedPool ? assessmentExercises : courseExercises,
    usesDedicatedPool: hasCompleteDedicatedPool,
  };
}

export function getNextBossAssessmentExercise(
  boss: BossAssessmentConfig,
  objectiveIds: string[],
  completedObjectiveIds: string[],
  courseExercises: Exercise[],
  assessmentExercises: Exercise[],
): Exercise | undefined {
  const pool = resolveBossAssessmentPool(boss, objectiveIds, courseExercises, assessmentExercises);
  const orderedObjectiveIds = (boss.assessmentObjectiveOrder ?? objectiveIds)
    .filter((objectiveId) => objectiveIds.includes(objectiveId));
  const nextObjectiveId = orderedObjectiveIds.find((objectiveId) => !completedObjectiveIds.includes(objectiveId));
  if (!nextObjectiveId) return undefined;
  return pool.exercises.find((exercise) =>
    exercise.objectiveId === nextObjectiveId
    && (!pool.usesDedicatedPool || exercise.assessmentDifficulty === boss.difficulty)
    && exercise.phase === boss.requiredPhase,
  );
}
