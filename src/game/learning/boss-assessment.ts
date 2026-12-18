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
