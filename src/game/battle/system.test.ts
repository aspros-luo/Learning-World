import { describe, expect, it } from "vitest";
import {
  getAvailableBosses, getBossObjectiveIds, getBossPhase, initialBattleProgress, recordCorrectBattleAnswer,
  recordIncorrectBattleAnswer, startBoss, useBattleSkill,
} from "./system";

describe("battle progression", () => {
  it("introduces the first combat tutorial after the first chapter-one commission", () => {
    expect(getAvailableBosses(initialBattleProgress, [])).toEqual([]);
    expect(getAvailableBosses(initialBattleProgress, ["ch1-chinese-observation"]).map((boss) => boss.id))
      .toContain("ch1-bridge-guardian");
  });

  it("sprinkles a small forest encounter after the first forest commission", () => {
    const available = getAvailableBosses(initialBattleProgress, ["ch2-chinese-reading"]).map((boss) => boss.id);
    expect(available).toContain("ch2-thorn-guardian");
    expect(available).not.toContain("ch2-forest-warden");
  });

  it("does not allow a boss to start before its assessment prerequisites", () => {
    expect(startBoss(initialBattleProgress, "ch2-forest-warden", ["ch2-chinese-reading"])).toEqual(initialBattleProgress);
    const ready = startBoss(initialBattleProgress, "ch1-bridge-guardian", ["ch1-chinese-observation"]);
    expect(ready).toMatchObject({ activeBossId: "ch1-bridge-guardian", bossHealth: 60, combo: 0, energy: 0 });
  });

  it("turns correct answers into combo hits and energy without rewarding speed", () => {
    const started = startBoss(initialBattleProgress, "ch1-bridge-guardian", ["ch1-chinese-observation"]);
    const first = recordCorrectBattleAnswer(started, "zh5-u1-kp01", "chinese");
    const second = recordCorrectBattleAnswer(first.progress, "zh5-u1-kp02", "chinese");
    expect(first.feedback).toMatchObject({ damage: 8, combo: 1, energy: 15, bossHealth: 52 });
    expect(second.feedback).toMatchObject({ damage: 10, combo: 2, energy: 30, bossHealth: 42 });
  });

  it("moves the boss through readable battle phases as its health falls", () => {
    let progress = startBoss(initialBattleProgress, "ch1-bridge-guardian", ["ch1-chinese-observation"]);
    expect(getBossPhase(progress)?.id).toBe("opening");
    progress = recordCorrectBattleAnswer(progress, "zh5-u1-kp01", "chinese").progress;
    progress = recordCorrectBattleAnswer(progress, "zh5-u1-kp02", "chinese").progress;
    progress = recordCorrectBattleAnswer(progress, "zh5-u1-kp03", "chinese").progress;
    expect(getBossPhase(progress)?.id).toBe("guarded");
    progress = recordCorrectBattleAnswer(progress, "zh5-u1-kp04", "chinese").progress;
    expect(getBossPhase(progress)?.id).toBe("final");
  });

  it("lets learners recover from mistakes without losing health or energy", () => {
    const started = startBoss(initialBattleProgress, "ch1-bridge-guardian", ["ch1-chinese-observation"]);
    const hit = recordCorrectBattleAnswer(started, "zh5-u1-kp01", "chinese").progress;
    const wrong = recordIncorrectBattleAnswer(hit);
    expect(wrong).toMatchObject({ bossHealth: hit.bossHealth, energy: hit.energy, combo: 0 });
  });

  it("lets the knowledge shield protect one mistake without losing a combo", () => {
    let progress = startBoss(initialBattleProgress, "ch1-bridge-guardian", ["ch1-chinese-observation"]);
    progress = recordCorrectBattleAnswer(progress, "zh5-u1-kp01", "chinese").progress;
    progress = recordCorrectBattleAnswer(progress, "zh5-u1-kp02", "chinese").progress;
    const shield = useBattleSkill(progress, "knowledgeShield");
    expect(shield.used).toBe(true);
    expect(shield.progress).toMatchObject({ energy: 0, shieldCharges: 1, combo: 2 });
    const protectedMistake = recordIncorrectBattleAnswer(shield.progress);
    expect(protectedMistake).toMatchObject({ shieldCharges: 0, combo: 2 });
    expect(recordIncorrectBattleAnswer(protectedMistake).combo).toBe(0);
  });

  it("requires energy for skills and records a defeated boss exactly once", () => {
    const started = startBoss(initialBattleProgress, "ch1-bridge-guardian", ["ch1-chinese-observation"]);
    const unavailable = useBattleSkill(started, "finalBurst");
    expect(unavailable.used).toBe(false);
    let progress = started;
    for (let i = 0; i < 4; i++) progress = recordCorrectBattleAnswer(progress, `zh5-u1-kp0${i + 1}`, "chinese").progress;
    const skill = useBattleSkill(progress, "arcStrike");
    expect(skill.used).toBe(true);
    expect(skill.damage).toBe(24);
    expect(skill.progress.defeatedBossIds).toContain("ch1-bridge-guardian");
    expect(skill.progress.activeBossId).toBeNull();
    expect(skill.progress).toMatchObject({ earnedXp: 40, earnedCoins: 15 });
    expect(startBoss(skill.progress, "ch1-bridge-guardian", ["ch1-chinese-observation"])).toEqual(skill.progress);
  });

  it("does not award repeated hits for the same objective", () => {
    const started = startBoss(initialBattleProgress, "ch1-bridge-guardian", ["ch1-chinese-observation"]);
    const first = recordCorrectBattleAnswer(started, "zh5-u1-kp01", "chinese");
    const repeated = recordCorrectBattleAnswer(first.progress, "zh5-u1-kp01", "chinese");
    expect(repeated.feedback?.alreadyCounted).toBe(true);
    expect(repeated.feedback?.damage).toBe(0);
    expect(repeated.progress).toEqual(first.progress);
  });

  it("requires the minimum number of distinct objectives and every required subject before a midterm victory", () => {
    const completed = ["ch1-chinese-observation", "ch1-math-number-tools", "ch1-english-first-contact", "ch2-chinese-reading", "ch2-math-patterns", "ch2-english-world"];
    const started = startBoss(initialBattleProgress, "grade5-midterm-guardian", completed);
    const nearlyReady = {
      ...started,
      bossHealth: 1,
      energy: 100,
      completedObjectiveIds: Array.from({ length: 10 }, (_, index) => `midterm-objective-${index}`),
      coveredSubjects: ["chinese", "math"] as ("chinese" | "math")[],
    };
    const skill = useBattleSkill(nearlyReady, "finalBurst");
    expect(skill.used).toBe(true);
    expect(skill.progress.activeBossId).toBe("grade5-midterm-guardian");
    expect(skill.progress.bossHealth).toBe(1);

    const finalSubject = recordCorrectBattleAnswer(skill.progress, "midterm-english-objective", "english");
    expect(finalSubject.progress.activeBossId).toBeNull();
    expect(finalSubject.progress.defeatedBossIds).toContain("grade5-midterm-guardian");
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
