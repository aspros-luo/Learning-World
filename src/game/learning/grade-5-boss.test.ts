import { describe, expect, it } from "vitest";
import campaign from "../content/campaigns/grade-5-main.json";
import bossPack from "./grade-5-boss.json";
import starterPack from "./grade-5-starter.json";
import type { AssessmentDifficulty, Exercise, LearningPhase } from "./types";

const exercises = bossPack.exercises as Exercise[];
const chapter1 = campaign.chapters.find((item) => item.id === "ch1");
const objectives = [...new Set(chapter1?.quests.flatMap((quest) => quest.activityObjectiveIds ?? []) ?? [])];

describe("Chapter 1 Boss assessment content", () => {
  it("keeps assessment-only variants separate from the regular learning handbook", () => {
    expect(exercises.filter((exercise) => exercise.id.startsWith("ch1-boss-"))).toHaveLength(24);
    expect(new Set(exercises.map((exercise) => exercise.id)).size).toBe(68);
    expect(exercises.every((exercise) => exercise.assessmentDifficulty === "basic" || exercise.assessmentDifficulty === "advanced")).toBe(true);
  });

  it("provides one application variant and one independent-transfer variant for every Chapter 1 objective", () => {
    for (const objectiveId of objectives) {
      const variants = exercises.filter((exercise) => exercise.objectiveId === objectiveId);
      expect(variants).toHaveLength(2);
      expect(variants.map((exercise) => exercise.assessmentDifficulty).sort()).toEqual(["advanced", "basic"] satisfies AssessmentDifficulty[]);
      expect(variants.find((exercise) => exercise.assessmentDifficulty === "basic")?.phase).toBe("apply" satisfies LearningPhase);
      expect(variants.find((exercise) => exercise.assessmentDifficulty === "advanced")?.phase).toBe("transfer" satisfies LearningPhase);
      expect(new Set(variants.map((exercise) => exercise.context)).size).toBe(2);
    }
  });

  it("uses fresh assessment contexts instead of replaying mainline questions", () => {
    const mainlineIds = new Set(starterPack.exercises.map((exercise) => exercise.id));
    for (const assessment of exercises) {
      expect(mainlineIds.has(assessment.id)).toBe(false);
      const mainlineContexts = starterPack.exercises
        .filter((exercise) => exercise.objectiveId === assessment.objectiveId)
        .map((exercise) => exercise.context);
      expect(mainlineContexts).not.toContain(assessment.context);
    }
  });

  it("covers Chinese, Math, and English in both Boss difficulties", () => {
    for (const difficulty of ["basic", "advanced"] as const) {
      const subjects = new Set(exercises.filter((exercise) => exercise.assessmentDifficulty === difficulty).map((exercise) => exercise.subject));
      expect(subjects).toEqual(new Set(["chinese", "math", "english"]));
    }
  });
});


const chapter2 = campaign.chapters.find((item) => item.id === "ch2");
const chapter2Objectives = [...new Set(chapter2?.quests.flatMap((quest) => quest.activityObjectiveIds ?? []) ?? [])];

describe("Chapter 2 Forest Guardian assessment content", () => {
  it("provides a dedicated basic and advanced assessment for every Chapter 2 objective", () => {
    expect(chapter2Objectives).toHaveLength(22);
    const chapter2Exercises = exercises.filter((exercise) => exercise.id.startsWith("ch2-boss-"));
    expect(chapter2Exercises).toHaveLength(44);
    for (const objectiveId of chapter2Objectives) {
      const variants = chapter2Exercises.filter((exercise) => exercise.objectiveId === objectiveId);
      expect(variants, objectiveId).toHaveLength(2);
      expect(variants.map((exercise) => exercise.assessmentDifficulty).sort()).toEqual(["advanced", "basic"]);
      expect(variants.find((exercise) => exercise.assessmentDifficulty === "basic")?.phase).toBe("apply");
      expect(variants.find((exercise) => exercise.assessmentDifficulty === "advanced")?.phase).toBe("transfer");
      expect(new Set(variants.map((exercise) => exercise.context)).size).toBe(2);
      for (const exercise of variants) {
        expect(exercise.context).toMatch(/^forest-warden-/);
        expect(exercise.contextText).toBeTruthy();
        expect(exercise.prompt).toBeTruthy();
        expect(exercise.hint).toBeTruthy();
        expect(exercise.explanation).toBeTruthy();
        expect(exercise.choices).toHaveLength(3);
      }
    }
  });

  it("uses fresh forest contexts rather than replaying course practice", () => {
    const chapter2Exercises = exercises.filter((exercise) => exercise.id.startsWith("ch2-boss-"));
    for (const assessment of chapter2Exercises) {
      const mainlineContexts = starterPack.exercises
        .filter((exercise) => exercise.objectiveId === assessment.objectiveId)
        .map((exercise) => exercise.context);
      expect(mainlineContexts).not.toContain(assessment.context);
    }
  });

  it("covers all three subjects in both forest guardian difficulties", () => {
    for (const difficulty of ["basic", "advanced"] as const) {
      const subjects = new Set(exercises.filter((exercise) => exercise.id.startsWith("ch2-boss-") && exercise.assessmentDifficulty === difficulty).map((exercise) => exercise.subject));
      expect(subjects).toEqual(new Set(["chinese", "math", "english"]));
    }
  });
});
