import { describe, expect, it } from "vitest";
import { getCampaignQuestsForChapter } from "../content/campaigns/runtime";
import {
  BOSS_CATALOG, abandonBoss, getAvailableBosses, getBoss, getBossObjectiveIds, getBossPhase, initialBattleProgress, recordCorrectBattleAnswer,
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

  it("offers freely selectable basic and advanced difficulties", () => {
    expect(startBoss(initialBattleProgress, "ch1-bridge-guardian", CH1_QUESTS))
      .toMatchObject({ activeBossId: "ch1-bridge-guardian", bossHealth: 110 });
    expect(startBoss(initialBattleProgress, "ch1-storm-guardian-advanced", CH1_QUESTS))
      .toMatchObject({ activeBossId: "ch1-storm-guardian-advanced", bossHealth: 180 });
    expect(startBoss(initialBattleProgress, "ch1-bridge-guardian", CH1_QUESTS.slice(0, -1))).toEqual(initialBattleProgress);
  });

  it("does not expose or start the alternate difficulty after a chapter Boss is defeated", () => {
    const clearedProgress = {
      ...initialBattleProgress,
      defeatedBossIds: ["ch1-bridge-guardian"],
    };
    expect(getAvailableBosses(clearedProgress, CH1_QUESTS)).toEqual([]);
    expect(startBoss(clearedProgress, "ch1-storm-guardian-advanced", CH1_QUESTS)).toBe(clearedProgress);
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
    expect(abandoned).toMatchObject({ activeBossId: null, bossHealth: 0, completedObjectiveIds: [], coveredSubjects: [] });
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

  it("makes the advanced Boss require all twelve Chapter 1 objectives", () => {
    expect(getBoss("ch1-storm-guardian-advanced")?.minimumUniqueObjectives).toBe(12);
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
    expect(progress.earnedXp).toBe(getBoss("ch1-bridge-guardian")!.rewardXp);
    expect(progress.earnedCoins).toBe(getBoss("ch1-bridge-guardian")!.rewardCoins);
    expect(progress.claimedRewardBossIds).toEqual([]);
  });

  it("lets learners recover from mistakes without losing health or energy", () => {
    const started = startBoss(initialBattleProgress, "ch1-bridge-guardian", CH1_QUESTS);
    const hit = recordCorrectBattleAnswer(started, "ma5-u2-kp01", "math", "apply").progress;
    expect(recordIncorrectBattleAnswer(hit)).toMatchObject({ bossHealth: hit.bossHealth, energy: hit.energy, combo: 0 });
  });

  it("lets the knowledge shield protect one mistake without losing a combo", () => {
    let progress = startBoss(initialBattleProgress, "ch1-bridge-guardian", CH1_QUESTS);
    progress = recordCorrectBattleAnswer(progress, "ma5-u2-kp01", "math", "apply").progress;
    progress = recordCorrectBattleAnswer(progress, "ma5-u2-kp05", "math", "apply").progress;
    const shield = useBattleSkill(progress, "knowledgeShield");
    expect(shield.used).toBe(true);
    expect(shield.progress).toMatchObject({ energy: 0, shieldCharges: 1, combo: 2 });
    expect(recordIncorrectBattleAnswer(shield.progress)).toMatchObject({ shieldCharges: 0, combo: 2 });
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
    expect(finalBosses.find((boss) => boss.difficulty === "advanced")?.minimumUniqueObjectives).toBe(120);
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

  it("rotates retry counts per Boss instead of sharing one chapter-wide counter", () => {
    const first = startBoss(initialBattleProgress, "ch1-bridge-guardian", CH1_QUESTS);
    expect(first.bossAttemptCount).toBe(1);
    expect(first.bossAttemptCounts?.["ch1-bridge-guardian"]).toBe(1);

    const second = startBoss(abandonBoss(first), "ch1-bridge-guardian", CH1_QUESTS);
    expect(second.bossAttemptCount).toBe(2);
    expect(second.bossAttemptCounts?.["ch1-bridge-guardian"]).toBe(2);

    const chapter2Quests = getCampaignQuestsForChapter("ch2").map((quest) => quest.id);
    const third = startBoss(abandonBoss(second), "ch2-forest-warden", chapter2Quests);
    expect(third.bossAttemptCount).toBe(3);
    expect(third.bossAttemptCounts).toMatchObject({
      "ch1-bridge-guardian": 2,
      "ch2-forest-warden": 1,
    });
  });

});
