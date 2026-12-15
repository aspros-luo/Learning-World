import { describe, expect, it } from "vitest";
import campaign from "../content/campaigns/grade-5-main.json";
import bossPack from "./grade-5-boss.json";
import starterPack from "./grade-5-starter.json";
import { getNextBossAssessmentExercise, resolveBossAssessmentPool } from "./boss-assessment";
import type { Exercise } from "./types";

const chapter1 = campaign.chapters.find((chapter) => chapter.id === "ch1")!;
const chapter2 = campaign.chapters.find((chapter) => chapter.id === "ch2")!;
const chapter1Objectives = [...new Set(chapter1.quests.flatMap((quest) => quest.activityObjectiveIds ?? []))];
const chapter2Objectives = [...new Set(chapter2.quests.flatMap((quest) => quest.activityObjectiveIds ?? []))];
const courseExercises = starterPack.exercises as unknown as Exercise[];
const assessmentExercises = bossPack.exercises as unknown as Exercise[];
const interleavedOrder = ["ma5-u2-kp01", "zh5-u1-kp01", "en5-vocabulary-in-context"];

describe("Boss assessment selection", () => {
  it("uses the dedicated pool only when it covers the entire chapter scope", () => {
    const config = { difficulty: "basic" as const, requiredPhase: "apply" as const };
    expect(resolveBossAssessmentPool(config, chapter1Objectives, courseExercises, assessmentExercises).usesDedicatedPool).toBe(true);
    const incompletePool = assessmentExercises.filter((exercise: any) => exercise.objectiveId !== chapter1Objectives[0]);
    expect(resolveBossAssessmentPool(config, chapter1Objectives, courseExercises as any, incompletePool).usesDedicatedPool).toBe(false);
  });

  it("advances through the declared interleaved objective order for each difficulty", () => {
    const basic = { difficulty: "basic" as const, requiredPhase: "apply" as const, assessmentObjectiveOrder: interleavedOrder };
    const advanced = { difficulty: "advanced" as const, requiredPhase: "transfer" as const, assessmentObjectiveOrder: interleavedOrder };
    const firstBasic = getNextBossAssessmentExercise(basic, chapter1Objectives, [], courseExercises as any, assessmentExercises as any);
    const firstAdvanced = getNextBossAssessmentExercise(advanced, chapter1Objectives, [], courseExercises as any, assessmentExercises as any);
    expect(firstBasic?.id).toBe("ch1-boss-basic-ma5-u2-kp01");
    expect(firstAdvanced?.id).toBe("ch1-boss-advanced-ma5-u2-kp01");
    const next = getNextBossAssessmentExercise(basic, chapter1Objectives, ["ma5-u2-kp01"], courseExercises as any, assessmentExercises as any);
    expect(next?.objectiveId).toBe("zh5-u1-kp01");
  });

  it("falls back to phase-specific course exercises for chapters without a complete dedicated pool", () => {
    const config = { difficulty: "basic" as const, requiredPhase: "apply" as const };
    const pool = resolveBossAssessmentPool(config, chapter2Objectives, courseExercises as any, assessmentExercises as any);
    expect(pool.usesDedicatedPool).toBe(false);
    const next = getNextBossAssessmentExercise(config, chapter2Objectives, [], courseExercises as any, assessmentExercises as any);
    expect(next?.objectiveId).toBe(chapter2Objectives[0]);
    expect(next?.phase).toBe("apply");
  });
});
