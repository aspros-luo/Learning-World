import type { AssessmentDifficulty, Exercise, LearningPhase, Subject } from "./types";
import { selectQuestionVariant, type QuestionBankHistory } from "./question-bank";

export interface BossAssessmentConfig {
  chapterId?: string;
  difficulty: AssessmentDifficulty;
  requiredPhase: LearningPhase;
  assessmentObjectiveOrder?: string[];
  assessmentPoolId?: string;
  requiredSubjects?: readonly Subject[];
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
  const poolId = boss.assessmentPoolId ?? (boss.chapterId ? `${boss.chapterId}-boss` : undefined);
  const dedicatedCandidates = poolId
    ? assessmentExercises.filter((exercise) =>
      exercise.assessmentPoolId === poolId
      || (!exercise.assessmentPoolId && exercise.id.startsWith(`${poolId}-`)),
    )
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



  return {
    exercises: [...dedicatedCandidates, ...relatedAssessmentVariants],
    usesDedicatedPool: true,
  };
}

function stableObjectiveRank(seed: string | number, objectiveId: string): number {
  const value = `${seed}:${objectiveId}`;
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function getBossObjectiveOrder(
  boss: BossAssessmentConfig,
  objectiveIds: string[],
  pool: Exercise[],
  seed: string | number = 0,
): string[] {
  const sourceOrder = (boss.assessmentObjectiveOrder ?? objectiveIds)
    .filter((objectiveId) => objectiveIds.includes(objectiveId));
  const hasDifficultyTaggedPool = pool.some((exercise) => exercise.phase === boss.requiredPhase && exercise.assessmentDifficulty === boss.difficulty);
  const subjectByObjective = new Map<string, Subject>();
  for (const exercise of pool) {
    if (sourceOrder.includes(exercise.objectiveId)
      && exercise.phase === boss.requiredPhase
      && (!hasDifficultyTaggedPool || exercise.assessmentDifficulty === boss.difficulty)
      && !subjectByObjective.has(exercise.objectiveId)) {
      subjectByObjective.set(exercise.objectiveId, exercise.subject);
    }
  }

  const requiredSubjects = boss.requiredSubjects ?? [];
  if (requiredSubjects.length === 0) {
    return [...sourceOrder].sort((a, b) => stableObjectiveRank(seed, a) - stableObjectiveRank(seed, b));
  }

  const groups = requiredSubjects.map((subject) =>
    sourceOrder
      .filter((objectiveId) => subjectByObjective.get(objectiveId) === subject)
      .sort((a, b) => stableObjectiveRank(seed, a) - stableObjectiveRank(seed, b)),
  );
  const assigned = new Set(groups.flat());
  const remaining = sourceOrder
    .filter((objectiveId) => !assigned.has(objectiveId))
    .sort((a, b) => stableObjectiveRank(seed, a) - stableObjectiveRank(seed, b));
  const ordered: string[] = [];
  const maxGroupLength = Math.max(0, ...groups.map((group) => group.length));
  for (let index = 0; index < maxGroupLength; index += 1) {
    for (const group of groups) if (group[index]) ordered.push(group[index]!);
  }
  return [...ordered, ...remaining];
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
  const orderedObjectiveIds = getBossObjectiveOrder(boss, objectiveIds, pool.exercises, seed);
  const nextObjectiveId = orderedObjectiveIds.find((objectiveId) => !completedObjectiveIds.includes(objectiveId));
  if (!nextObjectiveId) return undefined;
  return selectQuestionVariant(pool.exercises, {
    objectiveId: nextObjectiveId,
    phase: boss.requiredPhase,
    ...(pool.usesDedicatedPool ? { difficulty: boss.difficulty } : {}),
    ...(history ? { history } : {}),
    seed,
  });
}
