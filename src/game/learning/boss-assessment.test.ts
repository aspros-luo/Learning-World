import { describe, expect, it } from "vitest";
import campaign from "../content/campaigns/grade-5-main.json";
import bossPack from "./grade-5-boss.json";
import starterPack from "./grade-5-starter.json";
import { getNextBossAssessmentExercise, resolveBossAssessmentPool } from "./boss-assessment";
import { BOSS_CATALOG } from "../battle/system";
import type { Exercise } from "./types";

const chapter1 = campaign.chapters.find((chapter) => chapter.id === "ch1")!;
const chapter2 = campaign.chapters.find((chapter) => chapter.id === "ch2")!;
const chapter3 = campaign.chapters.find((chapter) => chapter.id === "ch3")!;
const chapter4 = campaign.chapters.find((chapter) => chapter.id === "ch4")!;
const chapter1Objectives = [...new Set(chapter1.quests.flatMap((quest) => quest.activityObjectiveIds ?? []))];
const chapter2Objectives = [...new Set(chapter2.quests.flatMap((quest) => quest.activityObjectiveIds ?? []))];
const chapter3Objectives = [...new Set(chapter3.quests.flatMap((quest) => quest.activityObjectiveIds ?? []))];
const chapter4Objectives = [...new Set(chapter4.quests.flatMap((quest) => quest.activityObjectiveIds ?? []))];
const courseExercises = starterPack.exercises as unknown as Exercise[];
const assessmentExercises = bossPack.exercises as unknown as Exercise[];
const interleavedOrder = ["ma5-u2-kp01", "zh5-u1-kp01", "en5-vocabulary-in-context"];

describe("Boss assessment selection", () => {
  it("fails closed instead of replaying ordinary lesson questions when a Boss pool is incomplete", () => {
    const config = { difficulty: "basic" as const, requiredPhase: "apply" as const, assessmentPoolId: "ch1-boss" };
    const complete = resolveBossAssessmentPool(config, chapter1Objectives, courseExercises, assessmentExercises);
    expect(complete.usesDedicatedPool).toBe(true);
    expect(complete.missingObjectiveIds).toEqual([]);
    expect(complete.exercises.length).toBeGreaterThan(0);

    const incompletePool = assessmentExercises.filter((exercise) => exercise.objectiveId !== chapter1Objectives[0]);
    const incomplete = resolveBossAssessmentPool(config, chapter1Objectives, courseExercises, incompletePool);
    expect(incomplete.usesDedicatedPool).toBe(true);
    expect(incomplete.exercises).toEqual([]);
    expect(incomplete.missingObjectiveIds).toContain(chapter1Objectives[0]);
    expect(getNextBossAssessmentExercise(config, chapter1Objectives, [], courseExercises, incompletePool)).toBeUndefined();
  });

  it("rotates among independently authored variants for the same objective", () => {
    const config = { difficulty: "basic" as const, requiredPhase: "apply" as const, assessmentPoolId: "ch1-boss", assessmentObjectiveOrder: interleavedOrder };
    const original = assessmentExercises.find((exercise) => exercise.id === "ch1-boss-basic-ma5-u2-kp01")!;
    const alternate = { ...original, id: "ch1-boss-basic-ma5-u2-kp01-variant-2", context: "storm-rescue-basic-supply-alt", contextText: "另一支救援队需要准备不同的物资。", prompt: "另一支救援队需要多少份补给？" };
    const pool = [...assessmentExercises, alternate];
    const first = getNextBossAssessmentExercise(config, chapter1Objectives, [], courseExercises, pool, 0);
    const second = getNextBossAssessmentExercise(config, chapter1Objectives, [], courseExercises, pool, 1);
    expect(first?.id).toBe(original.id);
    expect(second?.id).toBe(alternate.id);
  });

  it("rotates the real Chapter 1 pool across retries without changing the objective sequence", () => {
    const config = { difficulty: "basic" as const, requiredPhase: "apply" as const, assessmentPoolId: "ch1-boss", assessmentObjectiveOrder: interleavedOrder };
    const firstAttempt = getNextBossAssessmentExercise(config, chapter1Objectives, [], courseExercises, assessmentExercises, 0);
    const secondAttempt = getNextBossAssessmentExercise(config, chapter1Objectives, [], courseExercises, assessmentExercises, 1);
    expect(firstAttempt?.objectiveId).toBe("ma5-u2-kp01");
    expect(secondAttempt?.objectiveId).toBe("ma5-u2-kp01");
    expect(firstAttempt?.id).not.toBe(secondAttempt?.id);
    expect(secondAttempt?.id).toContain("variant-2");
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


  it("rotates city assessment variants on a later Boss attempt", () => {
    const order = ["zh5-u5-kp01"];
    const config = { difficulty: "basic" as const, requiredPhase: "apply" as const, assessmentPoolId: "ch3-boss", assessmentObjectiveOrder: order };
    const first = getNextBossAssessmentExercise(config, chapter3Objectives, [], courseExercises, assessmentExercises, 0);
    const retry = getNextBossAssessmentExercise(config, chapter3Objectives, [], courseExercises, assessmentExercises, 1);
    expect(first?.id).toBe("ch3-boss-basic-zh5-u5-kp01");
    expect(retry?.id).toBe("ch3-boss-basic-zh5-u5-kp01-variant-2");
  });

  it("uses the dedicated city colossus pool and interleaves all three subjects", () => {
    const order = ["zh5-u5-kp01", "ma5-u6-kp01", "en5-reading", "zh5-u5-kp02", "ma5-u6-kp02", "zh5-u6-kp01", "ma5-u6-kp03", "zh5-u5-kp03", "zh5-u6-kp02", "ma5-u6-kp04", "zh5-u5-kp04", "zh5-u6-kp03", "ma5-u6-kp05", "zh5-u6-kp04"];
    const config = { difficulty: "basic" as const, requiredPhase: "apply" as const, assessmentObjectiveOrder: order };
    const pool = resolveBossAssessmentPool(config, chapter3Objectives, courseExercises, assessmentExercises);
    expect(chapter3Objectives).toHaveLength(14);
    expect(pool.usesDedicatedPool).toBe(true);
    expect(pool.exercises.filter((exercise) => exercise.id.startsWith("ch3-boss-basic-"))).toHaveLength(28);
    const first = getNextBossAssessmentExercise(config, chapter3Objectives, [], courseExercises, assessmentExercises);
    expect(first?.id).toBe("ch3-boss-basic-zh5-u5-kp01");
    const second = getNextBossAssessmentExercise(config, chapter3Objectives, ["zh5-u5-kp01"], courseExercises, assessmentExercises);
    expect(second?.id).toBe("ch3-boss-basic-ma5-u6-kp01");
    const advanced = getNextBossAssessmentExercise({ ...config, difficulty: "advanced", requiredPhase: "transfer" }, chapter3Objectives, [], courseExercises, assessmentExercises);
    expect(advanced?.id).toBe("ch3-boss-advanced-zh5-u5-kp01");
    expect(advanced?.phase).toBe("transfer");
  });

  it("rotates archive and workshop assessment variants on retries", () => {
    for (const chapterId of ["ch6", "ch7"]) {
      const boss = BOSS_CATALOG.find((item) => item.chapterId === chapterId && item.difficulty === "basic")!;
      const objectiveIds = [...new Set(campaign.chapters.find((item) => item.id === chapterId)!.quests.flatMap((quest) => quest.activityObjectiveIds ?? []))];
      const first = getNextBossAssessmentExercise(boss, objectiveIds, [], courseExercises, assessmentExercises, 0);
      const retry = getNextBossAssessmentExercise(boss, objectiveIds, [], courseExercises, assessmentExercises, 1);
      expect(first?.id).toContain("-basic-");
      expect(retry?.id).toBe(first?.id + "-variant-2");
    }
  });

  it("rotates signal sentinel assessment variants on a retry", () => {
    const boss = BOSS_CATALOG.find((item) => item.chapterId === "ch5" && item.difficulty === "basic")!;
    const objectiveIds = [...new Set(campaign.chapters.find((item) => item.id === "ch5")!.quests.flatMap((quest) => quest.activityObjectiveIds ?? []))];
    const first = getNextBossAssessmentExercise(boss, objectiveIds, [], courseExercises, assessmentExercises, 0);
    const retry = getNextBossAssessmentExercise(boss, objectiveIds, [], courseExercises, assessmentExercises, 1);
    expect(first?.id).toBe("ch5-boss-basic-zh5-u8-kp04");
    expect(retry?.id).toBe("ch5-boss-basic-zh5-u8-kp04-variant-2");
  });

  it("rotates heritage assessment variants after a failed chapter attempt", () => {
    const boss = BOSS_CATALOG.find((item) => item.chapterId === "ch4" && item.difficulty === "basic")!;
    const first = getNextBossAssessmentExercise(boss, chapter4Objectives, [], courseExercises, assessmentExercises, 0);
    const retry = getNextBossAssessmentExercise(boss, chapter4Objectives, [], courseExercises, assessmentExercises, 1);
    expect(first?.id).toBe("ch4-boss-basic-zh5-u4-kp01");
    expect(retry?.id).toBe("ch4-boss-basic-zh5-u4-kp01-variant-2");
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

describe("Second-semester Boss assessment selection", () => {
  it("selects complete dedicated pools for Chapters 5–7 and the full-year final", () => {
    for (const chapterId of ["ch5", "ch6", "ch7"]) {
      const chapter = campaign.chapters.find(item => item.id === chapterId)!;
      const ids = [...new Set(chapter.quests.flatMap(quest => quest.activityObjectiveIds ?? []))];
      const boss = BOSS_CATALOG.find(item => item.chapterId === chapterId && item.difficulty === "basic" && item.tier === "chapter")!;
      const pool = resolveBossAssessmentPool(boss, ids, courseExercises, assessmentExercises);
      expect(pool.usesDedicatedPool).toBe(true);
      expect(pool.exercises.filter(e => e.assessmentDifficulty === "basic" && e.phase === "apply")).toHaveLength(ids.length * (chapterId === "ch5" || chapterId === "ch6" || chapterId === "ch7" ? 2 : 1));
    }
    const finalBoss = BOSS_CATALOG.find(item => item.id === "grade5-final-guardian")!;
    expect(finalBoss.chapterId).toBe("ch8");
    expect(finalBoss.requiredQuestIds.length).toBe(campaign.chapters.reduce((n,ch)=>n+ch.quests.length,0));
  });
  it("rotates the full-year final Boss across two same-difficulty variants", () => {
    const boss = BOSS_CATALOG.find((item) => item.id === "grade5-final-guardian")!;
    const objectiveIds = getBossObjectiveIds(boss.id);
    const first = getNextBossAssessmentExercise(boss, objectiveIds, [], courseExercises, assessmentExercises, 0);
    const retry = getNextBossAssessmentExercise(boss, objectiveIds, [], courseExercises, assessmentExercises, 1);
    expect(objectiveIds).toHaveLength(150);
    expect(first?.objectiveId).toBe(retry?.objectiveId);
    expect(first?.assessmentDifficulty).toBe("basic");
    expect(retry?.assessmentDifficulty).toBe("basic");
    expect(first?.id).not.toBe(retry?.id);
    expect(retry?.id).toContain("-variant-2");

    const advancedBoss = BOSS_CATALOG.find((item) => item.id === "grade5-final-guardian-advanced")!;
    const advancedFirst = getNextBossAssessmentExercise(advancedBoss, objectiveIds, [], courseExercises, assessmentExercises, 0);
    const advancedRetry = getNextBossAssessmentExercise(advancedBoss, objectiveIds, [], courseExercises, assessmentExercises, 1);
    expect(advancedFirst?.objectiveId).toBe(advancedRetry?.objectiveId);
    expect(advancedFirst?.assessmentDifficulty).toBe("advanced");
    expect(advancedRetry?.assessmentDifficulty).toBe("advanced");
    expect(advancedFirst?.id).not.toBe(advancedRetry?.id);
    expect(advancedRetry?.id).toContain("-variant-2");
  });

});
