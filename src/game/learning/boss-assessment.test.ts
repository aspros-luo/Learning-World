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
    const incompletePool = assessmentExercises.filter((exercise) => exercise.objectiveId !== chapter1Objectives[0]);
    expect(resolveBossAssessmentPool(config, chapter1Objectives, courseExercises, incompletePool).usesDedicatedPool).toBe(false);
  });

  it("advances through the declared interleaved objective order for each difficulty", () => {
    const basic = { difficulty: "basic" as const, requiredPhase: "apply" as const, assessmentObjectiveOrder: interleavedOrder };
    const advanced = { difficulty: "advanced" as const, requiredPhase: "transfer" as const, assessmentObjectiveOrder: interleavedOrder };
    const firstBasic = getNextBossAssessmentExercise(basic, chapter1Objectives, [], courseExercises, assessmentExercises);
    const firstAdvanced = getNextBossAssessmentExercise(advanced, chapter1Objectives, [], courseExercises, assessmentExercises);
    expect(firstBasic?.id).toBe("ch1-boss-basic-ma5-u2-kp01");
    expect(firstAdvanced?.id).toBe("ch1-boss-advanced-ma5-u2-kp01");
    const next = getNextBossAssessmentExercise(basic, chapter1Objectives, ["ma5-u2-kp01"], courseExercises, assessmentExercises);
    expect(next?.objectiveId).toBe("zh5-u1-kp01");
  });

  it("uses the dedicated forest guardian pool for every Chapter 2 objective", () => {
    const order = ["zh5-u2-kp01", "ma5-u4-kp01", "en5-instruction-comprehension", "zh5-u2-kp02", "ma5-u4-kp02", "en5-sentence-building"];
    const config = { difficulty: "basic" as const, requiredPhase: "apply" as const, assessmentObjectiveOrder: order };
    const pool = resolveBossAssessmentPool(config, chapter2Objectives, courseExercises, assessmentExercises);
    expect(pool.usesDedicatedPool).toBe(true);
    const first = getNextBossAssessmentExercise(config, chapter2Objectives, [], courseExercises, assessmentExercises);
    expect(first?.id).toBe("ch2-boss-basic-zh5-u2-kp01");
    const next = getNextBossAssessmentExercise(config, chapter2Objectives, ["zh5-u2-kp01"], courseExercises, assessmentExercises);
    expect(next?.objectiveId).toBe("ma5-u4-kp01");
    const advanced = getNextBossAssessmentExercise({ ...config, difficulty: "advanced", requiredPhase: "transfer" }, chapter2Objectives, [], courseExercises, assessmentExercises);
    expect(advanced?.id).toBe("ch2-boss-advanced-zh5-u2-kp01");
    expect(advanced?.phase).toBe("transfer");
  });
});
