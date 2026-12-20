import { describe, expect, it } from "vitest";
import { getCampaignQuestsForChapter } from "../content/campaigns/runtime";
import {
  BOSS_CATALOG, abandonBoss, getAvailableBosses, getBoss, getBossCounterDamage, getBossObjectiveIds, getBossPhase, getBossQuestionTimeLimit, initialBattleProgress, recordCorrectBattleAnswer,
  recordIncorrectBattleAnswer, startBoss, useBattleSkill,
} from "./system";

const CH1_QUESTS = [
  "ch1-math-number-tools", "ch1-chinese-observation", "ch1-english-first-contact", "ch1-village-charter",
  "ch1-english-caravan-reply", "ch1-market-reconstruction", "ch1-festival-story", "ch1-festival-plan",
  "ch1-chinese-reconstruction-report", "ch1-math-festival-audit",
];

describe("chapter Boss assessment", () => {
  it("presents each chapter Boss as one character with basic and advanced forms", () => {
    for (const chapterId of ["ch1", "ch2", "ch3", "ch4", "ch5", "ch6", "ch7"]) {
      const tier = "chapter";
      const pair = BOSS_CATALOG.filter((boss) => boss.chapterId === chapterId && boss.tier === tier);
      const basic = pair.find((boss) => boss.difficulty === "basic");
      const advanced = pair.find((boss) => boss.difficulty === "advanced");
      expect(basic, chapterId).toBeDefined();
      expect(advanced, chapterId).toBeDefined();
      expect(advanced!.title.startsWith(`${basic!.title}·`), chapterId).toBe(true);
    }
  });

  it("does not expose a Chapter 1 Boss until every mainline lesson is complete", () => {
    expect(getAvailableBosses(initialBattleProgress, CH1_QUESTS.slice(0, -1))).toEqual([]);
    expect(getAvailableBosses(initialBattleProgress, CH1_QUESTS).map((boss) => boss.id))
      .toEqual(["ch1-bridge-guardian", "ch1-storm-guardian-advanced"]);
  });

  it("increments the encounter seed only when a new Boss battle actually starts", () => {
    const first = startBoss(initialBattleProgress, "ch1-bridge-guardian", CH1_QUESTS);
    expect(first.battleRunCount).toBe(1);
    expect(startBoss(first, "ch1-bridge-guardian", CH1_QUESTS).battleRunCount).toBe(1);

    const retreated = abandonBoss(first);
    const second = startBoss(retreated, "ch1-bridge-guardian", CH1_QUESTS);
    expect(second.battleRunCount).toBe(2);
    expect(second.battleRunCount).toBeGreaterThan(first.battleRunCount);
  });

  it("keeps retry variant counters isolated between different Bosses", () => {
    const firstBoss = startBoss(initialBattleProgress, "ch1-bridge-guardian", CH1_QUESTS);
    const afterFirstRetreat = abandonBoss(firstBoss);
    const ch2Quests = getCampaignQuestsForChapter("ch2").map((quest) => quest.id);
    const secondBoss = startBoss(afterFirstRetreat, "ch2-forest-warden", ch2Quests);
    expect(secondBoss.battleRunCount).toBe(2);
    expect(secondBoss.bossAttemptCounts).toEqual({
      "ch1-bridge-guardian": 1,
      "ch2-forest-warden": 1,
    });
    const afterSecondRetreat = abandonBoss(secondBoss);
    const retriedFirstBoss = startBoss(afterSecondRetreat, "ch1-bridge-guardian", CH1_QUESTS);
    expect(retriedFirstBoss.bossAttemptCounts?.["ch1-bridge-guardian"]).toBe(2);
    expect(retriedFirstBoss.bossAttemptCounts?.["ch2-forest-warden"]).toBe(1);
  });

  it("hides both difficulties once either Boss in a chapter has been defeated", () => {
    const cleared = {
      ...initialBattleProgress,
      defeatedBossIds: ["ch1-bridge-guardian"],
    };
    expect(getAvailableBosses(cleared, CH1_QUESTS)).toEqual([]);
  });

  it("does not allow the alternate difficulty after a chapter Boss has been defeated", () => {
    const cleared = {
      ...initialBattleProgress,
      defeatedBossIds: ["ch1-bridge-guardian"],
    };
    expect(startBoss(cleared, "ch1-storm-guardian-advanced", CH1_QUESTS)).toEqual(cleared);
  });

  it("offers freely selectable basic and advanced difficulties", () => {
    expect(startBoss(initialBattleProgress, "ch1-bridge-guardian", CH1_QUESTS))
      .toMatchObject({ activeBossId: "ch1-bridge-guardian", bossHealth: 110 });
    expect(startBoss(initialBattleProgress, "ch1-storm-guardian-advanced", CH1_QUESTS))
      .toMatchObject({ activeBossId: "ch1-storm-guardian-advanced", bossHealth: 180 });
    expect(startBoss(initialBattleProgress, "ch1-bridge-guardian", CH1_QUESTS.slice(0, -1))).toEqual(initialBattleProgress);
  });

  it("unlocks the City Colossus only after all seven city commissions", () => {
    const cityQuestIds = getCampaignQuestsForChapter("ch3").map((quest) => quest.id);
    expect(cityQuestIds).toHaveLength(7);
    expect(getAvailableBosses(initialBattleProgress, cityQuestIds.slice(0, -1))).toEqual([]);
    expect(startBoss(initialBattleProgress, "ch3-city-colossus", cityQuestIds.slice(0, -1))).toEqual(initialBattleProgress);
    expect(getAvailableBosses(initialBattleProgress, cityQuestIds).map((boss) => boss.id))
      .toEqual(["ch3-city-colossus", "ch3-city-colossus-advanced"]);
    expect(startBoss(initialBattleProgress, "ch3-city-colossus", cityQuestIds))
      .toMatchObject({ activeBossId: "ch3-city-colossus" });
  });

  it("allows leaving an advanced Boss without recording a win or losing learning progress", () => {
    let progress = startBoss(initialBattleProgress, "ch1-storm-guardian-advanced", CH1_QUESTS);
    progress = recordCorrectBattleAnswer(progress, "ma5-u2-kp01", "math", "transfer").progress;
    const abandoned = abandonBoss(progress);
    expect(abandoned).toMatchObject({ activeBossId: null, lastBossId: "ch1-storm-guardian-advanced", lastOutcome: "retreat", bossHealth: 0, completedObjectiveIds: [], coveredSubjects: [] });
    expect(abandoned.defeatedBossIds).toEqual([]);
    expect(abandoned.totalCorrectHits).toBe(progress.totalCorrectHits);
  });

  it("accepts only transfer-phase answers during an advanced Boss", () => {
    const started = startBoss(initialBattleProgress, "ch1-storm-guardian-advanced", CH1_QUESTS);
    const apply = recordCorrectBattleAnswer(started, "ma5-u2-kp01", "math", "apply");
    expect(apply.feedback).toBeNull();
    expect(apply.progress.completedObjectiveIds).toEqual([]);
    const transfer = recordCorrectBattleAnswer(started, "ma5-u2-kp01", "math", "transfer");
    expect(transfer.feedback?.objectiveCount).toBe(1);
    expect(transfer.progress.completedObjectiveIds).toEqual(["ma5-u2-kp01"]);
  });

  it("rejects Boss hits outside the assessment scope or with a mismatched subject", () => {
    const started = startBoss(initialBattleProgress, "ch1-storm-guardian-advanced", CH1_QUESTS);
    const foreignObjective = recordCorrectBattleAnswer(started, "en5-reading", "english", "transfer");
    expect(foreignObjective.feedback).toBeNull();
    expect(foreignObjective.progress.completedObjectiveIds).toEqual([]);

    const wrongSubject = recordCorrectBattleAnswer(started, "ma5-u2-kp01", "chinese", "transfer");
    expect(wrongSubject.feedback).toBeNull();
    expect(wrongSubject.progress.completedObjectiveIds).toEqual([]);

    const valid = recordCorrectBattleAnswer(started, "ma5-u2-kp01", "math", "transfer");
    expect(valid.feedback?.objectiveCount).toBe(1);
    expect(valid.progress.completedObjectiveIds).toEqual(["ma5-u2-kp01"]);
  });

  it("requires equal objective coverage for both Chapter 1 difficulties", () => {
    expect(getBoss("ch1-storm-guardian-advanced")?.minimumUniqueObjectives).toBe(8);
    expect(getBoss("ch1-bridge-guardian")?.minimumUniqueObjectives).toBe(8);
    expect(getBoss("ch1-storm-guardian-advanced")?.requiredPhase).toBe("transfer");
    expect(getBoss("ch1-bridge-guardian")?.requiredPhase).toBe("apply");
    expect(getBoss("ch1-bridge-guardian")?.scenarioDescription).toContain("语文、英语和数学");
    expect(getBoss("ch1-bridge-guardian")?.scenarioTitle).toBe(getBoss("ch1-storm-guardian-advanced")?.scenarioTitle);
  });

  it("assigns application to every basic Boss and transfer to every advanced Boss", () => {
    expect(BOSS_CATALOG.every((boss) =>
      boss.requiredPhase === (boss.difficulty === "basic" ? "apply" : "transfer"),
    )).toBe(true);
  });

  it("interleaves the three subjects so the basic Boss samples all of them early", () => {
    const basicOrder = getBoss("ch1-bridge-guardian")?.assessmentObjectiveOrder ?? [];
    const advancedOrder = getBoss("ch1-storm-guardian-advanced")?.assessmentObjectiveOrder ?? [];
    expect(basicOrder).toHaveLength(12);
    expect(advancedOrder).toEqual(basicOrder);
    const firstEight = basicOrder.slice(0, 8);
    expect(firstEight.filter((id) => id.startsWith("ma5-"))).toHaveLength(3);
    expect(firstEight.filter((id) => id.startsWith("zh5-"))).toHaveLength(3);
    expect(firstEight.filter((id) => id.startsWith("en5-"))).toHaveLength(2);
    expect(new Set(basicOrder)).toEqual(new Set(getBossObjectiveIds("ch1-bridge-guardian")));
  });

  it("uses all twelve selected objectives for the Chapter 1 assessment", () => {
    expect(getBossObjectiveIds("ch1-bridge-guardian")).toHaveLength(12);
    expect(getBossObjectiveIds("ch1-storm-guardian-advanced")).toEqual(getBossObjectiveIds("ch1-bridge-guardian"));
  });

  it("turns correct answers into combo hits and energy without rewarding speed", () => {
    const started = startBoss(initialBattleProgress, "ch1-bridge-guardian", CH1_QUESTS);
    const first = recordCorrectBattleAnswer(started, "ma5-u2-kp01", "math", "apply");
    const second = recordCorrectBattleAnswer(first.progress, "ma5-u2-kp05", "math", "apply");
    expect(first.feedback).toMatchObject({ damage: 8, combo: 1, energy: 15, bossHealth: 102 });
    expect(second.feedback).toMatchObject({ damage: 10, combo: 2, energy: 30, bossHealth: 92 });
  });

  it("moves the Boss through readable phases as health falls", () => {
    let progress = startBoss(initialBattleProgress, "ch1-bridge-guardian", CH1_QUESTS);
    expect(getBossPhase(progress)?.id).toBe("opening");
    for (const [id, subject] of [
      ["ma5-u2-kp01", "math"], ["ma5-u2-kp05", "math"], ["zh5-u1-kp01", "chinese"], ["zh5-u1-kp03", "chinese"],
    ] as const) progress = recordCorrectBattleAnswer(progress, id, subject, "apply").progress;
    expect(getBossPhase(progress)?.id).toBe("guarded");
  });

  it("requires distinct objectives and all three subjects to defeat the basic Boss", () => {
    let progress = startBoss(initialBattleProgress, "ch1-bridge-guardian", CH1_QUESTS);
    let feedback = null;
    for (const [id, subject] of [
      ["ma5-u2-kp01", "math"], ["ma5-u2-kp05", "math"], ["zh5-u1-kp01", "chinese"],
      ["zh5-u1-kp03", "chinese"], ["en5-vocabulary-in-context", "english"],
      ["en5-dialogue", "english"], ["zh5-u1-kp05", "chinese"], ["zh5-u1-kp02", "chinese"],
    ] as const) {
      const result = recordCorrectBattleAnswer(progress, id, subject, "apply");
      progress = result.progress;
      feedback = result.feedback;
    }
    expect(feedback?.defeated).toBe(true);
    expect(progress.activeBossId).toBeNull();
    expect(progress.defeatedBossIds).toContain("ch1-bridge-guardian");
  });

  it("makes wrong answers trigger a difficulty-scaled Boss counterattack", () => {
    const started = startBoss(initialBattleProgress, "ch1-bridge-guardian", CH1_QUESTS);
    const hit = recordCorrectBattleAnswer(started, "ma5-u2-kp01", "math", "apply").progress;
    const attacked = recordIncorrectBattleAnswer(hit);
    expect(getBossCounterDamage("ch1-bridge-guardian")).toBe(10);
    expect(getBossCounterDamage("ch1-storm-guardian-advanced")).toBe(15);
    expect(getBossCounterDamage("grade5-final-guardian")).toBe(12);
    expect(getBossCounterDamage("grade5-final-guardian-advanced")).toBe(18);
    expect(attacked).toMatchObject({
      playerHealth: 90, bossHealth: hit.bossHealth, energy: hit.energy, combo: 0,
      activeBossId: "ch1-bridge-guardian",
    });
  });

  it("ends the battle when player health reaches zero without recording a Boss victory", () => {
    let progress = startBoss(initialBattleProgress, "ch1-bridge-guardian", CH1_QUESTS);
    for (let hit = 0; hit < 10; hit += 1) progress = recordIncorrectBattleAnswer(progress);
    expect(progress).toMatchObject({
      activeBossId: null, lastBossId: "ch1-bridge-guardian", lastOutcome: "defeat", playerHealth: 0,
    });
    expect(progress.defeatedBossIds).not.toContain("ch1-bridge-guardian");
    expect(startBoss(progress, "ch1-bridge-guardian", CH1_QUESTS).activeBossId).toBe("ch1-bridge-guardian");
  });

  it("settles answer-based and skill-based victories with the same one-time rewards", () => {
    const started = startBoss(initialBattleProgress, "ch1-bridge-guardian", CH1_QUESTS);
    const sharedEvidence = {
      ...started,
      completedObjectiveIds: ["ma5-u2-kp01", "ma5-u2-kp05", "zh5-u1-kp01", "zh5-u1-kp03", "en5-vocabulary-in-context", "en5-dialogue", "zh5-u1-kp05"],
      coveredSubjects: ["math", "chinese", "english"] as ("math" | "chinese" | "english")[],
      combo: 0,
      energy: 50,
    };
    const answerVictory = recordCorrectBattleAnswer({ ...sharedEvidence, bossHealth: 8 }, "zh5-u1-kp02", "chinese", "apply").progress;
    const skillEvidence = {
      ...sharedEvidence,
      completedObjectiveIds: [...sharedEvidence.completedObjectiveIds, "zh5-u1-kp02"],
    };
    const skillVictory = useBattleSkill({ ...skillEvidence, bossHealth: 48 }, "finalBurst").progress;
    for (const result of [answerVictory, skillVictory]) {
      expect(result).toMatchObject({
        activeBossId: null,
        lastBossId: "ch1-bridge-guardian",
        lastOutcome: "victory",
        earnedXp: 80,
        earnedCoins: 35,
      });
      expect(result.defeatedBossIds).toContain("ch1-bridge-guardian");
    }
    const duplicate = useBattleSkill(answerVictory, "finalBurst");
    expect(duplicate.used).toBe(false);
    expect(duplicate.progress.earnedXp).toBe(80);
    expect(duplicate.progress.earnedCoins).toBe(35);

    const staleEncounterReplay = recordCorrectBattleAnswer({
      ...answerVictory,
      activeBossId: "ch1-bridge-guardian",
      bossHealth: 8,
    }, "zh5-u1-kp04", "chinese", "apply").progress;
    expect(staleEncounterReplay).toMatchObject({
      activeBossId: null,
      earnedXp: 80,
      earnedCoins: 35,
      defeatedBossIds: ["ch1-bridge-guardian"],
    });
  });

  it("keeps equal answer time limits across basic and advanced battles", () => {
    expect(getBossQuestionTimeLimit("basic", "choice")).toBe(20);
    expect(getBossQuestionTimeLimit("basic", "number")).toBe(30);
    expect(getBossQuestionTimeLimit("basic", "text")).toBe(90);
    expect(getBossQuestionTimeLimit("advanced", "choice")).toBe(20);
    expect(getBossQuestionTimeLimit("advanced", "number")).toBe(30);
    expect(getBossQuestionTimeLimit("advanced", "text")).toBe(90);
  });

  it("lets the knowledge shield protect one mistake without losing a combo", () => {
    let progress = startBoss(initialBattleProgress, "ch1-bridge-guardian", CH1_QUESTS);
    progress = recordCorrectBattleAnswer(progress, "ma5-u2-kp01", "math", "apply").progress;
    progress = recordCorrectBattleAnswer(progress, "ma5-u2-kp05", "math", "apply").progress;
    const shield = useBattleSkill(progress, "knowledgeShield");
    expect(shield.used).toBe(true);
    expect(shield.progress).toMatchObject({ energy: 0, shieldCharges: 1, combo: 2 });
    const protectedHit = recordIncorrectBattleAnswer({ ...shield.progress, battleQuestionId: "timed-question", battleQuestionDeadlineAt: 12345 });
    expect(protectedHit).toMatchObject({ shieldCharges: 0, combo: 2, playerHealth: 100, battleQuestionId: null, battleQuestionDeadlineAt: null });
  });

  it("provides exactly one freely selectable basic and advanced Boss for every chapter", () => {
    for (const chapterId of ["ch1", "ch2", "ch3", "ch4", "ch5", "ch6", "ch7"]) {
      const quests = getCampaignQuestsForChapter(chapterId).map((quest) => quest.id).sort();
      const bosses = BOSS_CATALOG.filter((boss) => boss.chapterId === chapterId && boss.tier === "chapter");
      expect(bosses.map((boss) => boss.difficulty).sort()).toEqual(["advanced", "basic"]);
      for (const boss of bosses) expect([...boss.requiredQuestIds].sort()).toEqual(quests);
    }
    const finalQuests = ["ch1", "ch2", "ch3", "ch4", "ch5", "ch6", "ch7", "ch8"].flatMap(id => getCampaignQuestsForChapter(id).map(quest => quest.id)).sort();
    const finalBosses = BOSS_CATALOG.filter((boss) => boss.chapterId === "ch8" && boss.tier === "final");
    expect(finalBosses.map((boss) => boss.difficulty).sort()).toEqual(["advanced", "basic"]);
    for (const boss of finalBosses) {
      expect([...boss.requiredQuestIds].sort()).toEqual(finalQuests);
      expect([...(boss.assessmentChapterIds ?? [])].sort()).toEqual(["ch1", "ch2", "ch3", "ch4", "ch5", "ch6", "ch7", "ch8"]);
      expect(boss.requiredSubjects).toEqual(["chinese", "math", "english"]);
      expect(boss.assessmentPoolId).toBe("grade5-final-boss");
    }
    expect(finalBosses.find((boss) => boss.difficulty === "basic")?.minimumUniqueObjectives).toBe(75);
    expect(finalBosses.find((boss) => boss.difficulty === "advanced")?.minimumUniqueObjectives).toBe(75);
    const oneQuestMissing = finalQuests.slice(1);
    const availableWithoutOneFinalQuest = getAvailableBosses(initialBattleProgress, oneQuestMissing);
    expect(availableWithoutOneFinalQuest.some((boss) => boss.tier === "final")).toBe(false);
    expect(startBoss(initialBattleProgress, "grade5-final-guardian-advanced", oneQuestMissing)).toEqual(initialBattleProgress);
  });

  it("assigns application to every basic Boss and independent transfer to every advanced Boss", () => {
    for (const boss of BOSS_CATALOG) {
      expect(boss.requiredPhase).toBe(boss.difficulty === "advanced" ? "transfer" : "apply");
    }
  });

  it("keeps assessment breadth equal across difficulty so the distinction is cognitive demand", () => {
    for (const basic of BOSS_CATALOG.filter((boss) => boss.difficulty === "basic")) {
      const advanced = BOSS_CATALOG.find((boss) => boss.chapterId === basic.chapterId && boss.tier === basic.tier && boss.difficulty === "advanced");
      if (advanced) expect(advanced.minimumUniqueObjectives).toBe(basic.minimumUniqueObjectives);
    }
  });

  it("keeps later chapter and full-year Boss scopes distinct", () => {
    const ch2QuestIds = getCampaignQuestsForChapter("ch2").map((quest) => quest.id);
    expect(getAvailableBosses(initialBattleProgress, ch2QuestIds.slice(0, -1))).toEqual([]);
    expect(getAvailableBosses(initialBattleProgress, ch2QuestIds)
      .map((boss) => boss.id)).toEqual(["ch2-forest-warden", "ch2-forest-warden-advanced"]);
    expect(startBoss(initialBattleProgress, "ch2-forest-warden", ch2QuestIds.slice(0, -1)))
      .toEqual(initialBattleProgress);
    expect(startBoss(initialBattleProgress, "ch2-forest-warden", ch2QuestIds))
      .toMatchObject({ activeBossId: "ch2-forest-warden" });
    expect(getBossObjectiveIds("ch5-signal-sentinel")).toHaveLength(7);
    expect(getBossObjectiveIds("ch6-archive-sentinel")).toHaveLength(17);
    expect(getBossObjectiveIds("ch7-workshop-core")).toHaveLength(21);
    expect(getBossObjectiveIds("grade5-final-guardian")).toHaveLength(150);
    expect(getBossObjectiveIds("grade5-final-guardian-advanced")).toHaveLength(150);
  });
});
