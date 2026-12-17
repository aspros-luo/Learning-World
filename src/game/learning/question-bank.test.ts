import { describe, expect, it } from "vitest";
import {
  createQuestionBankHistory,
  getQuestionTemplateId,
  rankQuestionVariants,
  selectQuestionVariant,
} from "./question-bank";
import { validateQuestionBank } from "./question-bank-validation";
import type { Exercise } from "./types";

const question = (id: string, templateId?: string, difficulty: "basic" | "advanced" = "basic"): Exercise => ({
  id, ...(templateId ? { templateId } : {}), objectiveId: "objective-1", subject: "math",
  phase: "apply", assessmentDifficulty: difficulty, context: `context-${id}`,
  prompt: `Question ${id}`, answer: { kind: "number", accepted: [1] },
  hint: "Think.", explanation: "Because.",
});

describe("offline question bank selection", () => {
  const bank = [
    question("variant-a", "family-a"),
    question("variant-b", "family-b"),
    question("variant-c", "family-c"),
    question("advanced-a", "advanced-family", "advanced"),
  ];

  it("selects only questions matching objective, phase and difficulty", () => {
    expect(selectQuestionVariant(bank, {
      objectiveId: "objective-1", phase: "apply", difficulty: "basic", seed: 1,
    })?.assessmentDifficulty).toBe("basic");
    expect(selectQuestionVariant(bank, { objectiveId: "missing", phase: "apply", seed: 1 })).toBeUndefined();
  });

  it("avoids recently seen question IDs and template families when alternatives exist", () => {
    const selected = selectQuestionVariant(bank, {
      objectiveId: "objective-1", phase: "apply", difficulty: "basic", seed: 1,
      history: { recentExerciseIds: ["variant-a"], recentTemplateIds: ["family-b"] },
    });
    expect(selected?.id).toBe("variant-c");
  });

  it("moves to a different authored variant after an incorrect attempt in the same template family", () => {
    const familyVariants = [question("family-v1", "same-family"), question("family-v2", "same-family")];
    const selected = selectQuestionVariant(familyVariants, {
      objectiveId: "objective-1", phase: "apply", difficulty: "basic", seed: "retry",
      history: { recentExerciseIds: ["family-v1"], recentTemplateIds: ["same-family"] },
    });
    expect(selected?.id).toBe("family-v2");
  });

  it("does not relax objective constraints when every variant is recent", () => {
    const selected = selectQuestionVariant(bank, {
      objectiveId: "objective-1", phase: "apply", difficulty: "basic", seed: 1,
      history: { recentExerciseIds: ["variant-a", "variant-b", "variant-c"] },
    });
    expect(["variant-a", "variant-b", "variant-c"]).toContain(selected?.id);
    expect(selected?.id).not.toBe("advanced-a");
  });

  it("keeps selection reproducible for the same seed and varies ordering across seeds", () => {
    expect(rankQuestionVariants(bank, "battle-42").map(item => item.id))
      .toEqual(rankQuestionVariants(bank, "battle-42").map(item => item.id));
    const distinctOrders = new Set(Array.from({ length: 12 }, (_, index) =>
      rankQuestionVariants(bank, `battle-${index}`).map(item => item.id).join("|"),
    ));
    expect(distinctOrders.size).toBeGreaterThan(1);
  });

  it("keeps lifetime exact-question exposure while bounding template recency", () => {
    const attempts = Array.from({ length: 25 }, (_, index) => ({
      exerciseId: `question-${index}`,
      templateId: `family-${index}`,
    }));
    const history = createQuestionBankHistory(attempts, 20);
    expect(history.recentExerciseIds).toHaveLength(25);
    expect(history.recentExerciseIds).toContain("question-0");
    expect(history.recentTemplateIds).toHaveLength(20);
    expect(history.recentTemplateIds?.[0]).toBe("family-24");
    expect(history.recentTemplateIds).not.toContain("family-0");
  });

  it("validates content integrity and template-family boundaries before packaging", () => {
    const valid = [question("family-a-1", "family-a"), question("family-a-2", "family-a")];
    expect(validateQuestionBank(valid)).toEqual([]);
    const issues = validateQuestionBank([
      question("same-id"),
      question("same-id"),
      question("matching-family", "family-a"),
      { ...question("wrong-family", "family-a"), objectiveId: "objective-2" },
      {
        ...question("bad-choice"),
        choices: [{ id: "a", label: "A" }],
        answer: { kind: "choice", accepted: ["missing"] },
      },
    ]);
    expect(issues.map(issue => issue.code).sort()).toEqual([
      "duplicate-id", "inconsistent-template-family", "invalid-choice-answer", "invalid-choice-content",
    ].sort());
  });

  it("rejects malformed numeric, text and self-review answer contracts", () => {
    const issues = validateQuestionBank([
      {
        ...question("bad-number"),
        answer: { kind: "number", accepted: [Number.NaN], tolerance: -1 },
      },
      {
        ...question("bad-text"),
        answer: { kind: "text", accepted: [] },
      },
      {
        ...question("bad-rubric"),
        answer: { kind: "text", accepted: [] },
        responseRubric: {
          intro: "",
          minimumCharacters: 0,
          criteria: [{ id: "same", label: "检查内容" }, { id: "same", label: "" }],
          exemplar: "",
        },
      },
    ]);
    expect(issues.map(issue => issue.code).sort()).toEqual([
      "invalid-numeric-answer",
      "invalid-response-rubric",
      "invalid-text-answer",
    ].sort());
  });

  it("tracks related variants as one family and stores recent attempts newest-first", () => {
    expect(getQuestionTemplateId(question("variant-a", "family-a"))).toBe("family-a");
    expect(getQuestionTemplateId(question("legacy-question"))).toBe("legacy-question");
    expect(createQuestionBankHistory([
      { exerciseId: "old" }, { exerciseId: "new", templateId: "family-new" },
    ], 2)).toEqual({
      recentExerciseIds: ["new", "old"], recentTemplateIds: ["family-new"],
    });
    expect(createQuestionBankHistory([{ exerciseId: "ignored", templateId: "family-ignored" }], 0)).toEqual({
      recentExerciseIds: ["ignored"], recentTemplateIds: [],
    });
  });
});
