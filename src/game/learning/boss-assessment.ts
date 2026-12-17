import type { AssessmentDifficulty, Exercise, LearningPhase } from "./types";
import { selectQuestionVariant, type QuestionBankHistory } from "./question-bank";

export interface BossAssessmentConfig {
  difficulty: AssessmentDifficulty;
  requiredPhase: LearningPhase;
  assessmentObjectiveOrder?: string[];
  assessmentPoolId?: string;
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
  const dedicatedCandidates = boss.assessmentPoolId
    ? assessmentExercises.filter((exercise) => exercise.id.startsWith(`${boss.assessmentPoolId}-`))
    : assessmentExercises;
  const hasCompleteDedicatedPool = objectiveIds.length > 0 && objectiveIds.every((objectiveId) =>
    dedicatedCandidates.some((exercise) =>
      exercise.objectiveId === objectiveId
      && exercise.assessmentDifficulty === boss.difficulty
      && exercise.phase === boss.requiredPhase,
    ),
  );
  if (!hasCompleteDedicatedPool) {
    return { exercises: courseExercises, usesDedicatedPool: false };
  }

  // Reuse only already-approved questions that match this Boss's exact phase and difficulty.
  // The full-year final may also draw from earlier chapter Boss packs for cross-year variation.
  const relatedAssessmentVariants = boss.chapterId === "ch8"
    ? assessmentExercises.filter((exercise) =>
      objectiveIds.includes(exercise.objectiveId)
      && exercise.assessmentDifficulty === boss.difficulty
      && exercise.phase === boss.requiredPhase
      && !dedicatedCandidates.some((candidate) => candidate.id === exercise.id))
    : [];

  const courseVariants = courseExercises
    .filter((exercise) => objectiveIds.includes(exercise.objectiveId) && exercise.phase === boss.requiredPhase)
    .map((exercise) => ({
      ...exercise,
      id: `course-variant-${boss.assessmentPoolId ?? "boss"}-${boss.difficulty}-${exercise.id}`,
      templateId: exercise.templateId ?? exercise.id,
      assessmentDifficulty: boss.difficulty,
    }));

  return {
    exercises: [...dedicatedCandidates, ...relatedAssessmentVariants, ...courseVariants],
    usesDedicatedPool: true,
  };
}

export function getNextBossAssessmentExercise(
  boss: BossAssessmentConfig,
  objectiveIds: string[],
  completedObjectiveIds: string[],
  courseExercises: Exercise[],
  assessmentExercises: Exercise[],
  history?: QuestionBankHistory,
  seed: string | number = 0,
): Exercise | undefined {
  const pool = resolveBossAssessmentPool(boss, objectiveIds, courseExercises, assessmentExercises);
  const orderedObjectiveIds = (boss.assessmentObjectiveOrder ?? objectiveIds)
    .filter((objectiveId) => objectiveIds.includes(objectiveId));
  const nextObjectiveId = orderedObjectiveIds.find((objectiveId) => !completedObjectiveIds.includes(objectiveId));
  if (!nextObjectiveId) return undefined;
  return selectQuestionVariant(pool.exercises, {
    objectiveId: nextObjectiveId,
    phase: boss.requiredPhase,
    difficulty: pool.usesDedicatedPool ? boss.difficulty : undefined,
    history,
    seed,
  });
}
