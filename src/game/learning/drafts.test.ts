import { afterEach, describe, expect, it } from "vitest";
import { getLearningDraftKey, normalizeLearningDrafts, useLearningDrafts } from "./drafts";

afterEach(() => {
  useLearningDrafts.persist.clearStorage();
  useLearningDrafts.setState({ drafts: {} });
});

describe("learning drafts", () => {
  it("drops malformed draft records while preserving valid interrupted work", () => {
    expect(normalizeLearningDrafts({
      "learner-a::exercise-1": { answer: "未提交的回答", rubricChecks: ["a", "a"], rubricEvidence: { a: "回答原文" }, updatedAt: 10 },
      "learner-a::legacy": { answer: "旧版本草稿", rubricChecks: ["b"], updatedAt: 9 },
      "learner-a::exercise-2": { answer: 12, rubricChecks: [], updatedAt: 11 },
      "broken": null,
    })).toEqual({
      "learner-a::exercise-1": { answer: "未提交的回答", rubricChecks: ["a"], rubricEvidence: { a: "回答原文" }, updatedAt: 10 },
      "learner-a::legacy": { answer: "旧版本草稿", rubricChecks: ["b"], rubricEvidence: {}, updatedAt: 9 },
    });
  });

  it("isolates the same exercise between learners", () => {
    const first = { answer: "第一位学习者的草稿", rubricChecks: ["a"], updatedAt: 1 };
    const second = { answer: "第二位学习者的草稿", rubricChecks: ["b"], updatedAt: 2 };
    useLearningDrafts.getState().saveDraft("learner-a", "exercise-1", first);
    useLearningDrafts.getState().saveDraft("learner-b", "exercise-1", second);

    const drafts = useLearningDrafts.getState().drafts;
    expect(drafts[getLearningDraftKey("learner-a", "exercise-1")]).toEqual(first);
    expect(drafts[getLearningDraftKey("learner-b", "exercise-1")]).toEqual(second);
  });

  it("clears only the submitted learner's exercise draft", () => {
    useLearningDrafts.getState().saveDraft("learner-a", "exercise-1", {
      answer: "草稿 A", rubricChecks: [], updatedAt: 1,
    });
    useLearningDrafts.getState().saveDraft("learner-b", "exercise-1", {
      answer: "草稿 B", rubricChecks: [], updatedAt: 2,
    });
    useLearningDrafts.getState().clearDraft("learner-a", "exercise-1");

    expect(useLearningDrafts.getState().drafts[getLearningDraftKey("learner-a", "exercise-1")]).toBeUndefined();
    expect(useLearningDrafts.getState().drafts[getLearningDraftKey("learner-b", "exercise-1")]?.answer).toBe("草稿 B");
  });
});
