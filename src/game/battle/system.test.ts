import { describe, expect, it } from "vitest";
import {
  getAvailableBosses, getBossObjectiveIds, initialBattleProgress, recordCorrectBattleAnswer,
  recordIncorrectBattleAnswer, startBoss, useBattleSkill,
} from "./system";

describe("battle progression", () => {
  it("introduces the first combat tutorial after the first chapter-one commission", () => {
    expect(getAvailableBosses(initialBattleProgress, [])).toEqual([]);
    expect(getAvailableBosses(initialBattleProgress, ["ch1-chinese-observation"]).map((boss) => boss.id))
      .toContain("ch1-bridge-guardian");
  });

  it("does not allow a boss to start before its assessment prerequisites", () => {
    expect(startBoss(initialBattleProgress, "ch2-forest-warden", ["ch2-chinese-reading"])).toEqual(initialBattleProgress);
    const ready = startBoss(initialBattleProgress, "ch1-bridge-guardian", ["ch1-chinese-observation"]);
    expect(ready).toMatchObject({ activeBossId: "ch1-bridge-guardian", bossHealth: 60, combo: 0, energy: 0 });
  });

  it("turns correct answers into combo hits and energy without rewarding speed", () => {
    const started = startBoss(initialBattleProgress, "ch1-bridge-guardian", ["ch1-chinese-observation"]);
    const first = recordCorrectBattleAnswer(started);
    const second = recordCorrectBattleAnswer(first.progress);
    expect(first.feedback).toMatchObject({ damage: 8, combo: 1, energy: 15, bossHealth: 52 });
    expect(second.feedback).toMatchObject({ damage: 10, combo: 2, energy: 30, bossHealth: 42 });
  });

  it("lets learners recover from mistakes without losing health or energy", () => {
    const started = startBoss(initialBattleProgress, "ch1-bridge-guardian", ["ch1-chinese-observation"]);
    const hit = recordCorrectBattleAnswer(started).progress;
    const wrong = recordIncorrectBattleAnswer(hit);
    expect(wrong).toMatchObject({ bossHealth: hit.bossHealth, energy: hit.energy, combo: 0 });
  });

  it("requires energy for skills and records a defeated boss exactly once", () => {
    const started = startBoss(initialBattleProgress, "ch1-bridge-guardian", ["ch1-chinese-observation"]);
    const unavailable = useBattleSkill(started, "finalBurst");
    expect(unavailable.used).toBe(false);
    let progress = started;
    for (let i = 0; i < 4; i++) progress = recordCorrectBattleAnswer(progress).progress;
    const skill = useBattleSkill(progress, "arcStrike");
    expect(skill.used).toBe(true);
    expect(skill.damage).toBe(24);
    expect(skill.progress.defeatedBossIds).toContain("ch1-bridge-guardian");
    expect(skill.progress.activeBossId).toBeNull();
    expect(skill.progress).toMatchObject({ earnedXp: 40, earnedCoins: 15 });
    expect(startBoss(skill.progress, "ch1-bridge-guardian", ["ch1-chinese-observation"])).toEqual(skill.progress);
  });

  it("provides distinct assessment scope for chapter, midterm, and final bosses", () => {
    expect(getBossObjectiveIds("ch1-bridge-guardian")).toHaveLength(5);
    expect(getBossObjectiveIds("grade5-midterm-guardian")).toEqual(expect.arrayContaining(getBossObjectiveIds("ch1-bridge-guardian")));
    expect(getBossObjectiveIds("grade5-final-guardian")).toHaveLength(74);
    expect(getBossObjectiveIds("grade5-final-guardian").length).toBeGreaterThan(getBossObjectiveIds("grade5-midterm-guardian").length);
  });

  it("unlocks the midterm boss only after the first two chapters' commissions", () => {
    const completed = ["ch1-chinese-observation", "ch1-math-number-tools", "ch1-english-first-contact", "ch2-chinese-reading", "ch2-math-patterns", "ch2-english-world"];
    expect(getAvailableBosses(initialBattleProgress, completed).map((boss) => boss.id)).toContain("grade5-midterm-guardian");
  });
});
