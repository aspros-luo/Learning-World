import { describe, expect, it } from "vitest";
import type { Exercise } from "./types";
import { getMinimumResponseCharacters, hasSubstantiveResponse, hasValidSelfReview } from "./response-validation";

const exercise = (phase: Exercise["phase"]): Exercise => ({
  id: "open-response",
  objectiveId: "zh5-u1-kp01",
  subject: "chinese",
  phase,
  context: "classroom",
  prompt: "写一段表达",
  responseRubric: {
    intro: "检查表达",
    minimumCharacters: 25,
    criteria: [{ id: "evidence", label: "提供具体依据" }],
    exemplar: "参考表达",
  },
  answer: { kind: "text", accepted: [] },
  hint: "",
  explanation: "",
});

describe("open response validation", () => {
  it("raises the configured minimum to a phase-appropriate floor", () => {
    expect(getMinimumResponseCharacters(exercise("understand"))).toBe(45);
    expect(getMinimumResponseCharacters(exercise("apply"))).toBe(60);
    expect(getMinimumResponseCharacters(exercise("transfer"))).toBe(80);
    expect(getMinimumResponseCharacters(exercise("review"))).toBe(60);
  });

  it("does not accept a checklist with only repeated-character padding", () => {
    expect(hasSubstantiveResponse(exercise("understand"), "啊".repeat(60))).toBe(false);
  });

  it("accepts a sufficiently developed response without claiming semantic correctness", () => {
    const answer = "我认为应该先检查桥墩的裂缝位置，再记录水位变化。因为这些细节能帮助维修人员判断危险程度，并制定安全的维修顺序。";
    expect(hasSubstantiveResponse(exercise("understand"), answer)).toBe(true);
  });

  it("requires two distinct quotes from the learner's own response for rubric self-review", () => {
    const task: Exercise = {
      id: "writing", objectiveId: "zh-writing", subject: "chinese", phase: "apply",
      context: "report", prompt: "写一段报告。", answer: { kind: "text", accepted: [] },
      hint: "写清事实。", explanation: "事实要具体。",
      responseRubric: {
        intro: "对照标准自查。",
        minimumCharacters: 20,
        criteria: [{ id: "evidence", label: "使用具体事实" }, { id: "order", label: "表达顺序清楚" }, { id: "reason", label: "说明原因" }],
        exemplar: "示例表达。",
      },
    };
    const answer = "仓库西墙有水痕，东侧屋檐持续滴水。我建议先修屋顶，再检查墙面。";
    expect(hasValidSelfReview(task, answer, {
      checkedCriterionIds: ["evidence", "order"],
      evidenceByCriterion: { evidence: "西墙有水痕", order: "先修屋顶" },
    })).toBe(true);
    expect(hasValidSelfReview(task, answer, {
      checkedCriterionIds: ["evidence", "order"],
      evidenceByCriterion: { evidence: "西墙有水痕", order: "这句话没有写过" },
    })).toBe(false);
    expect(hasValidSelfReview(task, answer, {
      checkedCriterionIds: ["evidence"],
      evidenceByCriterion: { evidence: "西墙有水痕" },
    })).toBe(false);
    expect(hasValidSelfReview(task, answer, {
      checkedCriterionIds: ["evidence", "order"],
      evidenceByCriterion: { evidence: "西墙有水痕", order: "西墙有水痕" },
    })).toBe(false);
  });

  it("does not impose open-response rules on objective questions", () => {
    const objectiveExercise = exercise("understand");
    delete objectiveExercise.responseRubric;
    expect(hasSubstantiveResponse(objectiveExercise, "A")).toBe(true);
  });
});
