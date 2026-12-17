import type { Exercise } from "./types";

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
