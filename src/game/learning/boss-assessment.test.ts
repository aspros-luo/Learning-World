import { describe, expect, it } from "vitest";
import campaign from "../content/campaigns/grade-5-main.json";
import bossPack from "./grade-5-boss.json";
import starterPack from "./grade-5-starter.json";
import { getBossObjectiveOrder, getNextBossAssessmentExercise, resolveBossAssessmentPool } from "./boss-assessment";
import { BOSS_CATALOG } from "../battle/system";
import type { Exercise } from "./types";

const chapter1 = campaign.chapters.find((chapter) => chapter.id === "ch1")!;
const chapter2 = campaign.chapters.find((chapter) => chapter.id === "ch2")!;
const chapter3 = campaign.chapters.find((chapter) => chapter.id === "ch3")!;
const chapter1Objectives = [...new Set(chapter1.quests.flatMap((quest) => quest.activityObjectiveIds ?? []))];
const chapter2Objectives = [...new Set(chapter2.quests.flatMap((quest) => quest.activityObjectiveIds ?? []))];
const chapter3Objectives = [...new Set(chapter3.quests.flatMap((quest) => quest.activityObjectiveIds ?? []))];
const courseExercises = starterPack.exercises as unknown as Exercise[];
const assessmentExercises = bossPack.exercises as unknown as Exercise[];
const interleavedOrder = ["ma5-u2-kp01", "zh5-u1-kp01", "en5-vocabulary-in-context"];

describe("Boss assessment selection", () => {
  it("uses the dedicated pool only when it covers the entire chapter scope", () => {
    const config = { chapterId: "ch1", difficulty: "basic" as const, requiredPhase: "apply" as const };
    const completePool = resolveBossAssessmentPool(config, chapter1Objectives, courseExercises, assessmentExercises);
    expect(completePool.usesDedicatedPool).toBe(true);
    expect(completePool.exercises.length).toBeGreaterThan(chapter1Objectives.length);
    const incompletePool = assessmentExercises.filter((exercise) => exercise.objectiveId !== chapter1Objectives[0]);
    expect(resolveBossAssessmentPool(config, chapter1Objectives, courseExercises, incompletePool).usesDedicatedPool).toBe(false);
  });

  it("advances through the declared interleaved objective order for each difficulty", () => {
    const basic = { chapterId: "ch1", difficulty: "basic" as const, requiredPhase: "apply" as const, assessmentObjectiveOrder: interleavedOrder, requiredSubjects: ["math", "chinese", "english"] as const };
    const advanced = { chapterId: "ch1", difficulty: "advanced" as const, requiredPhase: "transfer" as const, assessmentObjectiveOrder: interleavedOrder, requiredSubjects: ["math", "chinese", "english"] as const };
    const firstBasic = getNextBossAssessmentExercise(basic, chapter1Objectives, [], courseExercises, assessmentExercises);
    const firstAdvanced = getNextBossAssessmentExercise(advanced, chapter1Objectives, [], courseExercises, assessmentExercises);
    expect(firstBasic).toMatchObject({ objectiveId: "ma5-u2-kp01", phase: "apply", assessmentDifficulty: "basic" });
    expect(firstAdvanced).toMatchObject({ objectiveId: "ma5-u2-kp01", phase: "transfer", assessmentDifficulty: "advanced" });
    const next = getNextBossAssessmentExercise(basic, chapter1Objectives, ["ma5-u2-kp01"], courseExercises, assessmentExercises);
    expect(next?.objectiveId).toBe("zh5-u1-kp01");
  });


  it("chooses an alternate Chapter 1 variant after a previously seen attempt", () => {
    const config = { chapterId: "ch1", difficulty: "basic" as const, requiredPhase: "apply" as const, assessmentObjectiveOrder: interleavedOrder, requiredSubjects: ["math", "chinese", "english"] as const };
    const first = getNextBossAssessmentExercise(config, chapter1Objectives, [], courseExercises, assessmentExercises, undefined, "retry-seed")!;
    const second = getNextBossAssessmentExercise(
      config,
      chapter1Objectives,
      [],
      courseExercises,
      assessmentExercises,
      { recentExerciseIds: [first.id], recentTemplateIds: [first.templateId ?? first.id] },
      "retry-seed",
    );
    expect(second?.objectiveId).toBe(first.objectiveId);
    expect(second?.id).not.toBe(first.id);
  });

  it("uses the dedicated city colossus pool and interleaves all three subjects", () => {
    const order = ["zh5-u5-kp01", "ma5-u6-kp01", "en5-reading", "zh5-u5-kp02", "ma5-u6-kp02", "zh5-u6-kp01", "ma5-u6-kp03", "zh5-u5-kp03", "zh5-u6-kp02", "ma5-u6-kp04", "zh5-u5-kp04", "zh5-u6-kp03", "ma5-u6-kp05", "zh5-u6-kp04"];
    const config = { chapterId: "ch3", difficulty: "basic" as const, requiredPhase: "apply" as const, assessmentObjectiveOrder: order, requiredSubjects: ["chinese", "math", "english"] as const };
    const pool = resolveBossAssessmentPool(config, chapter3Objectives, courseExercises, assessmentExercises);
    expect(chapter3Objectives).toHaveLength(14);
    expect(pool.usesDedicatedPool).toBe(true);
    expect(pool.exercises.filter((exercise) => exercise.id.startsWith("ch3-boss-basic-"))).toHaveLength(28);
    const objectiveOrder = getBossObjectiveOrder(config, chapter3Objectives, pool.exercises, "city-run-1");
    const firstThreeSubjects = objectiveOrder.slice(0, 3).map((id) => pool.exercises.find((exercise) => exercise.objectiveId === id)?.subject);
    expect(new Set(firstThreeSubjects)).toEqual(new Set(["chinese", "math", "english"]));
    const otherRunOrder = getBossObjectiveOrder(config, chapter3Objectives, pool.exercises, "city-run-2");
    expect(otherRunOrder).not.toEqual(objectiveOrder);
    const first = getNextBossAssessmentExercise(config, chapter3Objectives, [], courseExercises, assessmentExercises, undefined, "city-run-1");
    expect(first?.objectiveId).toBe(objectiveOrder[0]);
    const second = getNextBossAssessmentExercise(config, chapter3Objectives, [objectiveOrder[0]!], courseExercises, assessmentExercises, undefined, "city-run-1");
    expect(second?.objectiveId).toBe(objectiveOrder[1]);
    const advancedConfig = { ...config, difficulty: "advanced" as const, requiredPhase: "transfer" as const };
    const advancedPool = resolveBossAssessmentPool(advancedConfig, chapter3Objectives, courseExercises, assessmentExercises);
    const advancedOrder = getBossObjectiveOrder(advancedConfig, chapter3Objectives, advancedPool.exercises, "city-run-1");
    const advanced = getNextBossAssessmentExercise(advancedConfig, chapter3Objectives, [], courseExercises, assessmentExercises, undefined, "city-run-1");
    expect(advanced?.objectiveId).toBe(advancedOrder[0]);
    expect(advanced).toMatchObject({ phase: "transfer", assessmentDifficulty: "advanced" });
  });

  it("requires basic Boss variants to apply taught knowledge in familiar practical contexts", () => {
    const applicationObjectives: [string, string][] = [
      ["ch6-boss", "ma5-u10-kp01"], ["ch6-boss", "ma5-u10-kp03"],
      ["ch6-boss", "ma5-u10-kp04"], ["ch6-boss", "ma5-u10-kp05"],
      ["ch7-boss", "ma5-u11-kp01"], ["ch7-boss", "ma5-u11-kp05"],
      ["ch7-boss", "ma5-u12-kp03"],
      ["grade5-final-boss", "ma5-u10-kp01"], ["grade5-final-boss", "ma5-u10-kp03"],
      ["grade5-final-boss", "ma5-u10-kp04"], ["grade5-final-boss", "ma5-u10-kp05"],
      ["grade5-final-boss", "ma5-u11-kp01"], ["grade5-final-boss", "ma5-u11-kp05"],
      ["grade5-final-boss", "ma5-u12-kp03"],
    ];
    for (const [poolId, objectiveId] of applicationObjectives) {
      const variants = assessmentExercises.filter((item) =>
        item.assessmentPoolId === poolId && item.objectiveId === objectiveId
        && item.assessmentDifficulty === "basic" && item.phase === "apply",
      );
      expect(variants.length, poolId + "/" + objectiveId).toBeGreaterThan(0);
      for (const exercise of variants) {
        expect(exercise.applicationEvidence?.length).toBeGreaterThan(20);
        expect(exercise.contextText?.length).toBeGreaterThan(35);
        expect(exercise.hint.length).toBeGreaterThan(0);
        expect(exercise.explanation.length).toBeGreaterThan(0);
      }
    }
    expect(applicationObjectives).toHaveLength(14);
  });

  it("requires explicit transfer evidence and contextual tasks for all 36 flagged advanced objectives", () => {
    const flaggedObjectives: [string, string][] = [
      ["ch6-boss", "ma5-u10-kp01"], ["ch6-boss", "ma5-u10-kp02"],
      ["ch6-boss", "ma5-u10-kp03"], ["ch6-boss", "ma5-u10-kp04"],
      ["ch7-boss", "ma5-u11-kp02"], ["ch7-boss", "ma5-u11-kp03"],
      ["ch7-boss", "ma5-u11-kp04"], ["ch7-boss", "ma5-u11-kp05"],
      ["ch7-boss", "ma5-u11-kp07"], ["ch7-boss", "ma5-u11-kp08"],
      ["ch7-boss", "ma5-u12-kp01"], ["ch7-boss", "ma5-u12-kp02"],
      ["ch7-boss", "ma5-u12-kp03"], ["ch7-boss", "ma5-u12-kp04"],
      ["ch7-boss", "ma5-u12-kp05"], ["ch7-boss", "ma5-u12-kp06"],
      ...[
        "ma5-u10-kp01", "ma5-u10-kp02", "ma5-u10-kp03", "ma5-u10-kp04",
        "ma5-u11-kp02", "ma5-u11-kp03", "ma5-u11-kp04", "ma5-u11-kp05",
        "ma5-u11-kp07", "ma5-u11-kp08", "ma5-u12-kp01", "ma5-u12-kp02",
        "ma5-u12-kp03", "ma5-u12-kp04", "ma5-u12-kp05", "ma5-u12-kp06",
        "ma5-u14-kp04", "ma5-u14-kp05", "ma5-u15-kp01", "ma5-u16-kp03",
      ].map((objectiveId): [string, string] => ["grade5-final-boss", objectiveId]),
    ];
    const normalizePrompt = (value: string) => value.toLowerCase()
      .replace(/守卫者要求你应用本章方法：|守卫者改变了条件，请独立迁移方法：|终极迁移挑战：|全年综合挑战：|新情境：|独立迁移挑战：/g, "")
      .replace(/\d+(?:\.\d+)?/g, "#")
      .replace(/[，。！？：；、,.!?;:（）()【】\s]/g, "");
    for (const [poolId, objectiveId] of flaggedObjectives) {
      const advancedVariants = assessmentExercises.filter((item) =>
        item.assessmentPoolId === poolId && item.objectiveId === objectiveId
        && item.assessmentDifficulty === "advanced" && item.phase === "transfer",
      );
      expect(advancedVariants.length, poolId + "/" + objectiveId).toBeGreaterThan(0);
      const basicVariants = assessmentExercises.filter((item) =>
        item.assessmentPoolId === poolId && item.objectiveId === objectiveId
        && item.assessmentDifficulty === "basic" && item.phase === "apply",
      );
      for (const exercise of advancedVariants) {
        expect(exercise.transferEvidence?.length).toBeGreaterThan(20);
        expect(exercise.contextText?.length).toBeGreaterThan(45);
        expect(exercise.prompt).not.toMatch(/守卫者改变了条件|终极迁移挑战：/);
        for (const basic of basicVariants) {
          expect(normalizePrompt(exercise.prompt)).not.toBe(normalizePrompt(basic.prompt));
        }
        const answer = exercise.answer;
        expect(answer.kind).toBe("choice");
        if (answer.kind !== "choice") continue;
        expect(exercise.choices?.length).toBeGreaterThanOrEqual(3);
        expect(exercise.choices?.some((choice) => answer.accepted.includes(choice.id))).toBe(true);
      }
    }
    expect(flaggedObjectives).toHaveLength(36);
  });
  it("uses contextual strategy-selection tasks for advanced Chapter 7 transfer objectives", () => {
    for (const objectiveId of ["ma5-u12-kp07", "ma5-u12-kp08", "ma5-u12-kp09"]) {
      const advancedVariants = assessmentExercises.filter((exercise) =>
        exercise.assessmentPoolId === "ch7-boss"
        && exercise.objectiveId === objectiveId
        && exercise.assessmentDifficulty === "advanced"
        && exercise.phase === "transfer",
      );
      expect(advancedVariants.length).toBeGreaterThanOrEqual(2);
      for (const exercise of advancedVariants) {
        expect(exercise.contextText?.length).toBeGreaterThan(40);
        expect(exercise.choices).toHaveLength(3);
        expect(exercise.answer.kind).toBe("choice");
        expect(exercise.prompt).not.toContain("改变了条件，请独立迁移方法");
      }
    }
    const finalVariants = assessmentExercises.filter((exercise) =>
      exercise.assessmentPoolId === "grade5-final-boss"
      && ["ma5-u12-kp07", "ma5-u12-kp08", "ma5-u12-kp09"].includes(exercise.objectiveId)
      && exercise.assessmentDifficulty === "advanced"
      && exercise.phase === "transfer",
    );
    expect(finalVariants).toHaveLength(3);
    expect(finalVariants.every((exercise) => exercise.choices?.length === 3)).toBe(true);
  });

  it("uses the dedicated forest guardian pool for every Chapter 2 objective", () => {
    const order = ["zh5-u2-kp01", "ma5-u4-kp01", "en5-instruction-comprehension", "zh5-u2-kp02", "ma5-u4-kp02", "en5-sentence-building"];
    const config = { chapterId: "ch2", difficulty: "basic" as const, requiredPhase: "apply" as const, assessmentObjectiveOrder: order, requiredSubjects: ["chinese", "math", "english"] as const };
    const pool = resolveBossAssessmentPool(config, chapter2Objectives, courseExercises, assessmentExercises);
    expect(pool.usesDedicatedPool).toBe(true);
    const objectiveOrder = getBossObjectiveOrder(config, chapter2Objectives, pool.exercises, "forest-run-1");
    const first = getNextBossAssessmentExercise(config, chapter2Objectives, [], courseExercises, assessmentExercises, undefined, "forest-run-1");
    expect(first?.objectiveId).toBe(objectiveOrder[0]);
    const next = getNextBossAssessmentExercise(config, chapter2Objectives, [objectiveOrder[0]!], courseExercises, assessmentExercises, undefined, "forest-run-1");
    expect(next?.objectiveId).toBe(objectiveOrder[1]);
    const advancedConfig = { ...config, difficulty: "advanced" as const, requiredPhase: "transfer" as const };
    const advancedPool = resolveBossAssessmentPool(advancedConfig, chapter2Objectives, courseExercises, assessmentExercises);
    const advancedOrder = getBossObjectiveOrder(advancedConfig, chapter2Objectives, advancedPool.exercises, "forest-run-1");
    const advanced = getNextBossAssessmentExercise(advancedConfig, chapter2Objectives, [], courseExercises, assessmentExercises, undefined, "forest-run-1");
    expect(advanced?.objectiveId).toBe(advancedOrder[0]);
    expect(advanced).toMatchObject({ phase: "transfer", assessmentDifficulty: "advanced" });
  });
});

describe("Second-semester Boss assessment selection", () => {
  it("randomizes the full-year objective subset per learner and run while covering every required subject", () => {
    const ids = [...new Set(campaign.chapters.flatMap((chapter) => chapter.quests.flatMap((quest) => quest.activityObjectiveIds ?? [])))];
    const boss = BOSS_CATALOG.find((item) => item.id === "grade5-final-guardian")!;
    const pool = resolveBossAssessmentPool(boss, ids, courseExercises, assessmentExercises);
    const firstRun = getBossObjectiveOrder(boss, ids, pool.exercises, "learner-a-run-1");
    const secondRun = getBossObjectiveOrder(boss, ids, pool.exercises, "learner-a-run-2");
    expect(firstRun).not.toEqual(secondRun);
    const firstRunSubjects = new Set(firstRun.slice(0, boss.minimumUniqueObjectives).map((objectiveId) =>
      pool.exercises.find((exercise) => exercise.objectiveId === objectiveId)?.subject,
    ));
    expect(boss.requiredSubjects.every((subject) => firstRunSubjects.has(subject))).toBe(true);
  });

  it("gives the full-year final multiple offline variants for every objective and difficulty", () => {
    const ids = [...new Set(campaign.chapters.flatMap((chapter) => chapter.quests.flatMap((quest) => quest.activityObjectiveIds ?? [])))];
    expect(ids).toHaveLength(150);
    const basic = BOSS_CATALOG.find((item) => item.id === "grade5-final-guardian")!;
    const advanced = BOSS_CATALOG.find((item) => item.id === "grade5-final-guardian-advanced")!;
    const basicPool = resolveBossAssessmentPool(basic, ids, courseExercises, assessmentExercises);
    const advancedPool = resolveBossAssessmentPool(advanced, ids, courseExercises, assessmentExercises);
    expect(basicPool.usesDedicatedPool).toBe(true);
    expect(advancedPool.usesDedicatedPool).toBe(true);
    const finalBasicDedicated = assessmentExercises.filter((exercise) => exercise.assessmentPoolId === basic.assessmentPoolId && exercise.assessmentDifficulty === "basic" && ids.includes(exercise.objectiveId));
    const finalAdvancedDedicated = assessmentExercises.filter((exercise) => exercise.assessmentPoolId === advanced.assessmentPoolId && exercise.assessmentDifficulty === "advanced" && ids.includes(exercise.objectiveId));
    expect(basicPool.exercises.length).toBeGreaterThan(finalBasicDedicated.length);
    expect(advancedPool.exercises.length).toBeGreaterThan(finalAdvancedDedicated.length);
    for (const objectiveId of ids) {
      expect(basicPool.exercises.some((exercise) => exercise.objectiveId === objectiveId && exercise.assessmentDifficulty === "basic")).toBe(true);
      expect(advancedPool.exercises.some((exercise) => exercise.objectiveId === objectiveId && exercise.assessmentDifficulty === "advanced")).toBe(true);
    }
    expect(basicPool.exercises.filter((exercise) => exercise.objectiveId === "ma5-u2-kp01" && exercise.assessmentDifficulty === "basic").length).toBeGreaterThan(1);
    expect(advancedPool.exercises.filter((exercise) => exercise.objectiveId === "ma5-u2-kp01" && exercise.assessmentDifficulty === "advanced").length).toBeGreaterThan(1);
  });

  it("selects complete dedicated pools for Chapters 5–7 and the full-year final", () => {
    for (const chapterId of ["ch5", "ch6", "ch7"]) {
      const chapter = campaign.chapters.find(item => item.id === chapterId)!;
      const ids = [...new Set(chapter.quests.flatMap(quest => quest.activityObjectiveIds ?? []))];
      const boss = BOSS_CATALOG.find(item => item.chapterId === chapterId && item.difficulty === "basic" && item.tier === "chapter")!;
      const pool = resolveBossAssessmentPool(boss, ids, courseExercises, assessmentExercises);
      expect(pool.usesDedicatedPool).toBe(true);
      const basicCandidates = pool.exercises.filter(e => e.assessmentDifficulty === "basic" && e.phase === "apply");
      expect(basicCandidates.length).toBeGreaterThanOrEqual(ids.length);
      for (const objectiveId of ids) expect(basicCandidates.some((exercise) => exercise.objectiveId === objectiveId)).toBe(true);
    }
    const finalBoss = BOSS_CATALOG.find(item => item.id === "grade5-final-guardian")!;
    expect(finalBoss.chapterId).toBe("ch8");
    expect(finalBoss.requiredQuestIds.length).toBe(campaign.chapters.reduce((n,ch)=>n+ch.quests.length,0));
  });
});
