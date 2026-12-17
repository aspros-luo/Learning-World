import type { Exercise, LearningPhase, Subject } from "./types";

export interface QuestionBankHistory {
  recentExerciseIds?: string[];
  recentTemplateIds?: string[];
}

export interface QuestionSelectionOptions {
  objectiveId: string;
  subject?: Subject;
  phase?: LearningPhase;
  difficulty?: "basic" | "advanced";
  seed?: string | number;
  history?: QuestionBankHistory;
  excludeExerciseIds?: string[];
}

export function getQuestionTemplateId(exercise: Exercise): string {
  return exercise.templateId?.trim() || exercise.id;
}

function hash(value: string): number {
  let result = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    result ^= value.charCodeAt(index);
    result = Math.imul(result, 16777619);
  }
  return result >>> 0;
}

export function rankQuestionVariants<T extends Exercise>(questions: T[], seed: string | number = 0): T[] {
  return [...questions].sort((left, right) => {
    const leftRank = hash(`${seed}:${left.id}`);
    const rightRank = hash(`${seed}:${right.id}`);
    return leftRank - rightRank || left.id.localeCompare(right.id);
  });
}

/** Selects only authored offline content; recency is relaxed only when no alternative exists. */
export function selectQuestionVariant<T extends Exercise>(
  bank: T[],
  options: QuestionSelectionOptions,
): T | undefined {
  const candidates = bank.filter((question) =>
    question.objectiveId === options.objectiveId
    && (!options.subject || question.subject === options.subject)
    && (!options.phase || question.phase === options.phase)
    && (!options.difficulty || question.assessmentDifficulty === options.difficulty)
    && !options.excludeExerciseIds?.includes(question.id),
  );
  if (candidates.length === 0) return undefined;

  const recentIds = new Set(options.history?.recentExerciseIds ?? []);
  const recentTemplates = new Set(options.history?.recentTemplateIds ?? []);
  const unseen = candidates.filter((question) =>
    !recentIds.has(question.id) && !recentTemplates.has(getQuestionTemplateId(question)),
  );
  const eligible = unseen.length > 0 ? unseen : candidates.filter((question) => !recentIds.has(question.id));
  return rankQuestionVariants(eligible.length > 0 ? eligible : candidates, options.seed)[0];
}

export function createQuestionBankHistory(
  attempts: Array<{ exerciseId: string; templateId?: string }>,
  limit = 20,
): QuestionBankHistory {
  const recentTemplates = limit <= 0 ? [] : attempts.slice(-Math.floor(limit)).reverse();
  return {
    // Never repeat an exact question while an unseen alternative exists, even across chapters.
    recentExerciseIds: [...new Set(attempts.map((attempt) => attempt.exerciseId))],
    // Template-family recency is bounded so related variants can re-enter the pool later.
    recentTemplateIds: [...new Set(recentTemplates.flatMap((attempt) => attempt.templateId ? [attempt.templateId] : []))],
  };
}


export interface QuestionBankIssue {
  code: "duplicate-id" | "empty-required-field" | "invalid-choice-answer" | "inconsistent-template-family";
  exerciseId: string;
  message: string;
}

/** Build-time validation for packaged question content; never mutates the bank. */
export function validateQuestionBank(bank: Exercise[]): QuestionBankIssue[] {
  const issues: QuestionBankIssue[] = [];
  const ids = new Set<string>();
  const families = new Map<string, Exercise[]>();

  for (const exercise of bank) {
    if (ids.has(exercise.id)) {
      issues.push({ code: "duplicate-id", exerciseId: exercise.id, message: "Question IDs must be unique." });
    }
    ids.add(exercise.id);

    if (!exercise.objectiveId.trim() || !exercise.context.trim() || !exercise.prompt.trim()
      || !exercise.hint.trim() || !exercise.explanation.trim()) {
      issues.push({
        code: "empty-required-field",
        exerciseId: exercise.id,
        message: "Objective, context, prompt, hint and explanation are required.",
      });
    }

    if (exercise.answer.kind === "choice") {
      const choiceIds = new Set((exercise.choices ?? []).map((choice) => choice.id));
      if (choiceIds.size !== (exercise.choices ?? []).length
        || exercise.answer.accepted.length === 0
        || exercise.answer.accepted.some((answer) => !choiceIds.has(answer))) {
        issues.push({
          code: "invalid-choice-answer",
          exerciseId: exercise.id,
          message: "Every accepted choice must reference a unique visible choice.",
        });
      }
    }

    const familyId = exercise.templateId?.trim();
    if (familyId) {
      const family = families.get(familyId) ?? [];
      family.push(exercise);
      families.set(familyId, family);
    }
  }

  for (const [templateId, family] of families) {
    const first = family[0];
    if (family.some((exercise) =>
      exercise.objectiveId !== first.objectiveId
      || exercise.subject !== first.subject
      || exercise.phase !== first.phase
      || exercise.assessmentDifficulty !== first.assessmentDifficulty,
    )) {
      issues.push({
        code: "inconsistent-template-family",
        exerciseId: first.id,
        message: `Template family "${templateId}" mixes different objectives, subjects, phases or assessment difficulties.`,
      });
    }
  }

  return issues;
}
