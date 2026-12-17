import type { Exercise } from "./types";

export interface QuestionBankIssue {
  code:
    | "duplicate-id"
    | "empty-required-field"
    | "invalid-choice-answer"
    | "invalid-choice-content"
    | "invalid-numeric-answer"
    | "invalid-text-answer"
    | "invalid-response-rubric"
    | "inconsistent-template-family";
  exerciseId: string;
  message: string;
}

/** Build-time validation for packaged question content; never mutates the bank. */
export function validateQuestionBank(bank: Exercise[]): QuestionBankIssue[] {
  const issues: QuestionBankIssue[] = [];
  const ids = new Set<string>();
  const families = new Map<string, Exercise[]>();

  const addIssue = (exercise: Exercise, code: QuestionBankIssue["code"], message: string) => {
    issues.push({ code, exerciseId: exercise.id, message });
  };

  for (const exercise of bank) {
    if (ids.has(exercise.id)) {
      addIssue(exercise, "duplicate-id", "Question IDs must be unique.");
    }
    ids.add(exercise.id);

    if (!exercise.id.trim() || !exercise.objectiveId.trim() || !exercise.context.trim()
      || !exercise.prompt.trim() || !exercise.hint.trim() || !exercise.explanation.trim()
      || (exercise.templateId !== undefined && !exercise.templateId.trim())) {
      addIssue(exercise, "empty-required-field", "Question identity, objective, context, prompt, hint, explanation and optional template ID must be non-empty.");
    }

    if (exercise.answer.kind === "choice") {
      const choices = exercise.choices ?? [];
      const choiceIds = new Set(choices.map((choice) => choice.id));
      if (choices.length < 2
        || choiceIds.size !== choices.length
        || choices.some((choice) => !choice.id.trim() || !choice.label.trim())) {
        addIssue(exercise, "invalid-choice-content", "Choice questions need at least two visible choices with unique non-empty IDs and labels.");
      }
      if (exercise.answer.accepted.length === 0
        || exercise.answer.accepted.some((answer) => !choiceIds.has(answer))) {
        addIssue(exercise, "invalid-choice-answer", "Every accepted choice must reference a visible choice.");
      }
      if (exercise.choices === undefined) {
        // Keep the missing-choice condition explicit even when the accepted answer is also invalid.
        addIssue(exercise, "invalid-choice-content", "Choice questions must define visible choices.");
      }
    } else if (exercise.answer.kind === "number") {
      if (exercise.answer.accepted.length === 0
        || exercise.answer.accepted.some((answer) => !Number.isFinite(answer))
        || (exercise.answer.tolerance !== undefined
          && (!Number.isFinite(exercise.answer.tolerance) || exercise.answer.tolerance < 0))) {
        addIssue(exercise, "invalid-numeric-answer", "Numeric answers need finite accepted values and a finite, non-negative optional tolerance.");
      }
    } else if (exercise.answer.kind === "text") {
      if (exercise.answer.accepted.some((answer) => !answer.trim())
        || (exercise.answer.accepted.length === 0 && !exercise.responseRubric)) {
        addIssue(exercise, "invalid-text-answer", "Text answers need non-empty accepted values or an explicit response rubric.");
      }
    }

    if (exercise.responseRubric) {
      const rubric = exercise.responseRubric;
      const criteriaIds = new Set(rubric.criteria.map((criterion) => criterion.id));
      if (exercise.answer.kind !== "text"
        || !rubric.intro.trim()
        || !rubric.exemplar.trim()
        || !Number.isInteger(rubric.minimumCharacters)
        || rubric.minimumCharacters < 1
        || rubric.criteria.length === 0
        || criteriaIds.size !== rubric.criteria.length
        || rubric.criteria.some((criterion) => !criterion.id.trim() || !criterion.label.trim())) {
        addIssue(exercise, "invalid-response-rubric", "Response rubrics need a text answer, clear instructions and exemplar, a positive character minimum, and uniquely identified non-empty criteria.");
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
