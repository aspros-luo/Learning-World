import type {
  AnswerSpec,
  Exercise,
  LearningAttempt,
  LearningPhase,
  LearningRecord,
  ObjectiveProgress,
  Subject,
} from "./types";
import { hasSubstantiveResponse, hasValidSelfReview, type ResponseSelfReview } from "./response-validation";

export const emptyLearningRecord: LearningRecord = {
  schemaVersion: 1,
  attempts: [],
  objectives: {},
};

export function evaluateAnswer(spec: AnswerSpec, raw: string): boolean {
  const value = raw.trim();

  if (spec.kind === "number") {
    if (!value || !Number.isFinite(Number(value))) return false;
    return spec.accepted.some((number) =>
      Math.abs(Number(value) - number) <= (spec.tolerance ?? 0),
    );
  }

  if (spec.kind === "choice") {
    return spec.accepted.includes(value);
  }

  const normalize = (text: string) =>
    spec.caseSensitive ? text.trim() : text.trim().toLocaleLowerCase();

  return spec.accepted.some((accepted) => normalize(accepted) === normalize(value));
}

export function createAttempt(
  exercise: Exercise,
  raw: string,
  at = Date.now(),
  selfReview?: ResponseSelfReview,
): LearningAttempt {
  const isSelfReview = !!exercise.responseRubric;
  const correct = isSelfReview
    ? hasSubstantiveResponse(exercise, raw) && hasValidSelfReview(exercise, raw, selfReview)
    : evaluateAnswer(exercise.answer, raw);
  return {
    id: `${exercise.id}:${at}:${Math.random().toString(36).slice(2, 8)}`,
    exerciseId: exercise.id,
    objectiveId: exercise.objectiveId,
    subject: exercise.subject,
    phase: exercise.phase,
    correct,
    answer: raw,
    attemptedAt: at,
    contextKey: exercise.context,
    assessmentMode: isSelfReview ? "self-review" : "objective",
  };
}

function emptyObjective(objectiveId: string, subject: Subject): ObjectiveProgress {
  return {
    objectiveId,
    subject,
    status: "new",
    attempts: 0,
    correctAttempts: 0,
    successfulPhases: [],
    distinctContexts: [],
    verifiedPhases: [],
    selfAssessmentAttempts: 0,
    intervalDays: 0,
    easeFactor: 2.5,
    dueAt: null,
    lastAttemptAt: null,
    masteredAt: null,
  };
}

export function recordAttempt(record: LearningRecord, attempt: LearningAttempt): LearningRecord {
  const previous = record.objectives[attempt.objectiveId]
    ?? emptyObjective(attempt.objectiveId, attempt.subject);
  const attempts = previous.attempts + 1;
  const isSelfReview = attempt.assessmentMode === "self-review";
  const correctAttempts = previous.correctAttempts + (attempt.correct && !isSelfReview ? 1 : 0);
  const selfAssessmentAttempts = (previous.selfAssessmentAttempts ?? 0) + (isSelfReview ? 1 : 0);
  const verifiedPhases = attempt.correct && !isSelfReview && !previous.verifiedPhases?.includes(attempt.phase)
    ? [...(previous.verifiedPhases ?? []), attempt.phase]
    : previous.verifiedPhases ?? [];
  const isReview = attempt.phase === "review";
  const failedReview = isReview && !attempt.correct;
  const successfulPhases = attempt.correct && !previous.successfulPhases.includes(attempt.phase)
    ? [...previous.successfulPhases, attempt.phase]
    : failedReview
      ? previous.successfulPhases.filter((phase) => phase !== "review")
      : previous.successfulPhases;
  const distinctContexts = attempt.correct && !isSelfReview && !previous.distinctContexts.includes(attempt.contextKey)
    ? [...previous.distinctContexts, attempt.contextKey]
    : previous.distinctContexts;

  const requiredPhases: LearningPhase[] = ["understand", "apply", "transfer", "review"];
  const phaseCoverage = requiredPhases.every((phase) => successfulPhases.includes(phase));
  const verifiedPhaseCoverage = requiredPhases.every((phase) => verifiedPhases.includes(phase));
  const candidateMastery = attempt.correct && !isSelfReview && phaseCoverage && verifiedPhaseCoverage && distinctContexts.length >= 4;
  const day = 86_400_000;

  // Ordinary practice builds evidence; only a successful delayed review grows the interval.
  const intervalDays = isReview
    ? failedReview
      ? 1
      : Math.max(1, previous.intervalDays === 0 ? 3 : Math.round(previous.intervalDays * (previous.easeFactor + 0.1)))
    : Math.max(1, previous.intervalDays);
  const easeFactor = isReview
    ? failedReview
      ? Math.max(1.3, previous.easeFactor - 0.2)
      : Math.max(1.3, previous.easeFactor + 0.1)
    : previous.easeFactor;

  const revokeMastery = failedReview && previous.status === "mastered";
  const status = candidateMastery
    ? "mastered"
    : revokeMastery
      ? "learning"
      : previous.status === "mastered"
        ? "mastered"
        : attempt.correct
          ? "review"
          : "learning";
  const masteredAt = revokeMastery
    ? null
    : candidateMastery && previous.status !== "mastered"
      ? attempt.attemptedAt
      : previous.masteredAt;

  // First review is scheduled after transfer. Later review attempts alone move that schedule.
  const dueAt = isReview
    ? attempt.attemptedAt + intervalDays * day
    : attempt.phase === "transfer" && attempt.correct && previous.dueAt === null
      ? attempt.attemptedAt + intervalDays * day
      : previous.dueAt;

  const progress: ObjectiveProgress = {
    ...previous,
    status,
    attempts,
    correctAttempts,
    successfulPhases,
    distinctContexts,
    verifiedPhases,
    selfAssessmentAttempts,
    intervalDays,
    easeFactor,
    dueAt,
    lastAttemptAt: attempt.attemptedAt,
    masteredAt,
  };

  return {
    schemaVersion: 1,
    attempts: [...record.attempts, attempt],
    objectives: {
      ...record.objectives,
      [attempt.objectiveId]: progress,
    },
  };
}

export function isReviewDue(progress: ObjectiveProgress, now = Date.now()): boolean {
  return progress.dueAt !== null && progress.dueAt <= now;
}

const PHASE_PREREQUISITES: Record<LearningPhase, LearningPhase[]> = {
  understand: [],
  apply: ["understand"],
  transfer: ["understand", "apply"],
  review: ["understand", "apply", "transfer"],
};

export function getExercisesForQuest(
  exercises: Exercise[],
  questId: string,
  objectiveId: string,
  phase: LearningPhase,
): Exercise[] {
  const matching = exercises.filter((exercise) =>
    exercise.objectiveId === objectiveId && exercise.phase === phase,
  );
  const questSpecific = matching.filter((exercise) => exercise.campaignQuestId === questId);
  return questSpecific.length > 0
    ? questSpecific
    : matching.filter((exercise) => exercise.campaignQuestId === undefined);
}

/** A learner can revisit completed phases, but cannot skip the learning sequence. */
export function canAttemptExercise(
  exercise: Exercise,
  record: LearningRecord,
  now = Date.now(),
): boolean {
  if (exercise.phase === "understand") return true;

  const progress = record.objectives[exercise.objectiveId];
  if (!progress) return false;

  const prerequisitesMet = PHASE_PREREQUISITES[exercise.phase]
    .every((phase) => progress.successfulPhases.includes(phase));
  if (!prerequisitesMet) return false;

  return exercise.phase !== "review" || isReviewDue(progress, now);
}

export function nextExercise(
  exercises: Exercise[],
  record: LearningRecord,
  subject?: Subject,
): Exercise | undefined {
  const candidates = exercises.filter((exercise) => !exercise.campaignQuestId && (!subject || exercise.subject === subject));

  const unfinishedPhase = candidates.find((exercise) => {
    if (exercise.phase === "review") return false;
    const progress = record.objectives[exercise.objectiveId];
    return !progress?.successfulPhases.includes(exercise.phase)
      && canAttemptExercise(exercise, record);
  });
  if (unfinishedPhase) return unfinishedPhase;

  return candidates.find((exercise) =>
    exercise.phase === "review" && canAttemptExercise(exercise, record),
  );
}
