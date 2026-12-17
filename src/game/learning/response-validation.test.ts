import { describe, expect, it } from "vitest";
import type { Exercise } from "./types";
import { getMinimumResponseCharacters, hasSubstantiveResponse } from "./response-validation";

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

  it("does not impose open-response rules on objective questions", () => {
    const objectiveExercise = exercise("understand");
    delete objectiveExercise.responseRubric;
    expect(hasSubstantiveResponse(objectiveExercise, "A")).toBe(true);
  });
});
