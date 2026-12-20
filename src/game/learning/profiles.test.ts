import { afterEach, describe, expect, it } from "vitest";
import { createAttempt, emptyLearningRecord, recordAttempt } from "./engine";
import { getProfileWorldProgress, initialLearnerTutorialProgress, migrateProfileState, normalizeBattleProgress, useProfiles } from "./profiles";
import { getCampaignChapterIds, getCampaignQuestsForChapter, getQuestObjectiveIds, initialCampaignProgress, isFirstChapterComplete } from "../content/campaigns/runtime";
import { BOSS_CATALOG, getBoss, initialBattleProgress } from "../battle/system";
import type { Exercise } from "./types";

const CH1_QUEST_IDS = ["ch1-math-number-tools", "ch1-chinese-observation", "ch1-village-charter", "ch1-festival-story", "ch1-chinese-reconstruction-report", "ch1-english-first-contact", "ch1-english-caravan-reply", "ch1-market-reconstruction", "ch1-festival-plan", "ch1-math-festival-audit"];
const baseProfile = {
  id: "learner-default", name: "小小探险家", createdAt: 0,
  record: emptyLearningRecord, campaignProgress: initialCampaignProgress, battleProgress: initialBattleProgress,
};

afterEach(() => {
  useProfiles.persist.clearStorage();
  useProfiles.setState({ profiles: [{ ...baseProfile }], activeProfileId: baseProfile.id });
});

describe("learner profile progress", () => {
  it("migrates legacy profiles without losing learning records", () => {
    const legacyRecord = {
      ...emptyLearningRecord,
      attempts: [{
        id: "attempt-1", exerciseId: "exercise-1", objectiveId: "objective-1",
        subject: "math" as const, phase: "understand" as const, correct: true,
        answer: "4", attemptedAt: 1, contextKey: "bridge",
      }],
    };
    const migrated = migrateProfileState({
      profiles: [{ ...baseProfile, record: legacyRecord, campaignProgress: undefined }],
      activeProfileId: baseProfile.id,
    });
    expect(migrated.profiles[0]?.campaignProgress).toEqual(initialCampaignProgress);
    expect(migrated.profiles[0]?.record).toEqual(legacyRecord);
  });

  it("restores a default learner when persisted profiles are empty or unusable", () => {
    const empty = migrateProfileState({ profiles: [], activeProfileId: "missing" });
    expect(empty.profiles).toHaveLength(1);
    expect(empty.activeProfileId).toBe(empty.profiles[0]?.id);
    expect(empty.profiles[0]?.campaignProgress).toEqual(initialCampaignProgress);

    const invalid = migrateProfileState({
      profiles: [{ id: "", name: "无效档案" } as never],
      activeProfileId: "missing",
    });
    expect(invalid.profiles).toHaveLength(1);
    expect(invalid.activeProfileId).toBe(invalid.profiles[0]?.id);
  });

  it("normalizes malformed persisted tutorial progress before restoring a learner", () => {
    const migrated = migrateProfileState({
      profiles: [{
        ...baseProfile,
        tutorialProgress: {
          stage: "broken",
          crossedBridge: true,
          wrongAttempts: -2,
        },
      }],
      activeProfileId: baseProfile.id,
    });
    expect(migrated.profiles[0]?.tutorialProgress).toMatchObject({
      stage: "solved", crossedBridge: true, wrongAttempts: 0,
    });
  });

  it("migrates the legacy global encounter count into the active Boss retry counter", () => {
    const restored = normalizeBattleProgress({
      activeBossId: "ch1-bridge-guardian",
      battleRunCount: 4,
      bossHealth: 55,
    });
    expect(restored.battleRunCount).toBe(4);
    expect(restored.bossAttemptCounts).toEqual({ "ch1-bridge-guardian": 4 });
  });

  it("restores a partial Boss encounter and clamps malformed battle fields", () => {
    const restored = normalizeBattleProgress({
      activeBossId: "ch1-bridge-guardian",
      bossHealth: 42,
      combo: -3,
      energy: 140,
      shieldCharges: 99,
      defeatedBossIds: ["unknown-boss"],
      completedObjectiveIds: ["ma5-u2-kp01", "grade5-final-objective", 12],
      coveredSubjects: ["math", "invalid"],
      totalCorrectHits: -1,
    });
    expect(restored).toMatchObject({
      activeBossId: "ch1-bridge-guardian",
      bossHealth: 42,
      combo: 0,
      energy: 100,
      shieldCharges: 3,
      defeatedBossIds: [],
      completedObjectiveIds: ["ma5-u2-kp01"],
      coveredSubjects: ["math"],
      totalCorrectHits: 0,
      playerHealth: 100,
      lastBossId: null,
      lastOutcome: null,
      battleQuestionId: null,
      battleQuestionDeadlineAt: null,
    });

    const defeated = normalizeBattleProgress({
      activeBossId: "ch1-bridge-guardian",
      defeatedBossIds: ["ch1-bridge-guardian"],
    });
    expect(defeated.activeBossId).toBeNull();
    const knockedOut = normalizeBattleProgress({
      activeBossId: "ch1-bridge-guardian",
      playerHealth: 0,
    });
    expect(knockedOut).toMatchObject({
      activeBossId: null, lastBossId: "ch1-bridge-guardian", lastOutcome: "defeat", playerHealth: 0,
    });
  });

  it("clears a restored Boss encounter that conflicts with the learner's active chapter", () => {
    const restored = migrateProfileState({
      profiles: [{
        ...baseProfile,
        campaignProgress: {
          ...initialCampaignProgress,
          activeChapterId: "ch2",
          completedQuestIds: getCampaignQuestsForChapter("ch1").map((quest) => quest.id),
          bossClearedChapterIds: ["ch1"],
        },
        battleProgress: {
          ...initialBattleProgress,
          activeBossId: "ch1-bridge-guardian",
          bossHealth: 40,
        },
      }],
      activeProfileId: baseProfile.id,
    });
    expect(restored.profiles[0]?.battleProgress.activeBossId).toBeNull();
    expect(restored.profiles[0]?.battleProgress.lastOutcome).toBe("retreat");
  });

  it("routes delayed battle commands to the learner who owns the encounter after switching profiles", () => {
    useProfiles.setState({
      profiles: [{
        ...baseProfile,
        campaignProgress: { ...initialCampaignProgress, completedQuestIds: CH1_QUEST_IDS },
      }],
      activeProfileId: baseProfile.id,
    });
    const ownerId = baseProfile.id;
    useProfiles.getState().addProfile("第二位学习者");
    const secondId = useProfiles.getState().activeProfileId;
    expect(secondId).not.toBe(ownerId);
    const secondBefore = useProfiles.getState().profiles.find((item) => item.id === secondId)!.battleProgress;
    useProfiles.getState().startBoss("ch1-bridge-guardian", ownerId);
    expect(useProfiles.getState().profiles.find((item) => item.id === ownerId)?.battleProgress.activeBossId).toBe("ch1-bridge-guardian");
    expect(useProfiles.getState().profiles.find((item) => item.id === secondId)?.battleProgress).toEqual(secondBefore);

    const answer = useProfiles.getState().recordCorrectBattleAnswer("ma5-u2-kp01", "math", ownerId, "apply");
    expect(answer?.objectiveCount).toBe(1);
    useProfiles.getState().setBattleQuestionTimer("owned-question", 123456, ownerId);
    useProfiles.setState((state) => ({
      profiles: state.profiles.map((item) => item.id === ownerId
        ? { ...item, battleProgress: { ...item.battleProgress, energy: 30 } }
        : item),
    }));
    const skill = useProfiles.getState().useBattleSkill("knowledgeShield", ownerId);
    expect(skill.used).toBe(true);
    const owner = useProfiles.getState().profiles.find((item) => item.id === ownerId)!;
    const second = useProfiles.getState().profiles.find((item) => item.id === secondId)!;
    expect(owner.battleProgress).toMatchObject({
      activeBossId: "ch1-bridge-guardian",
      battleQuestionId: "owned-question",
      battleQuestionDeadlineAt: 123456,
      shieldCharges: 1,
    });
    expect(second.battleProgress).toEqual(secondBefore);
  });

  it("restores independent interrupted Boss encounters for multiple learners after reload", () => {
    const learnerOneBattle = normalizeBattleProgress({
      activeBossId: "ch1-bridge-guardian", bossHealth: 54,
      battleQuestionId: "question-one", battleQuestionDeadlineAt: 111111,
    });
    const learnerTwoBattle = normalizeBattleProgress({
      activeBossId: "ch2-forest-warden", bossHealth: 72,
      battleQuestionId: "question-two", battleQuestionDeadlineAt: 222222,
    });
    const chapterOneQuestIds = getCampaignQuestsForChapter("ch1").map((quest) => quest.id);
    const chapterTwoQuestIds = getCampaignQuestsForChapter("ch2").map((quest) => quest.id);
    const learnerOneCampaign = {
      ...initialCampaignProgress,
      completedQuestIds: chapterOneQuestIds,
    };
    const learnerTwoCampaign = {
      ...initialCampaignProgress,
      activeChapterId: "ch2",
      completedQuestIds: [...chapterOneQuestIds, ...chapterTwoQuestIds],
    };
    const restored = migrateProfileState({
      profiles: [
        { ...baseProfile, id: "learner-one", campaignProgress: learnerOneCampaign, battleProgress: learnerOneBattle },
        { ...baseProfile, id: "learner-two", name: "第二位学习者", campaignProgress: learnerTwoCampaign, battleProgress: learnerTwoBattle },
      ],
      activeProfileId: "learner-two",
    });
    expect(restored.activeProfileId).toBe("learner-two");
    expect(restored.profiles.find((item) => item.id === "learner-one")?.battleProgress).toMatchObject({
      activeBossId: "ch1-bridge-guardian", bossHealth: 54,
      battleQuestionId: "question-one", battleQuestionDeadlineAt: 111111,
    });
    expect(restored.profiles.find((item) => item.id === "learner-two")?.battleProgress).toMatchObject({
      activeBossId: "ch2-forest-warden", bossHealth: 72,
      battleQuestionId: "question-two", battleQuestionDeadlineAt: 222222,
    });
  });

  it("persists the active Boss question deadline in the learner profile", () => {
    useProfiles.setState({ profiles: [{ ...baseProfile, campaignProgress: { ...initialCampaignProgress, completedQuestIds: CH1_QUEST_IDS } }], activeProfileId: baseProfile.id });
    useProfiles.getState().startBoss("ch1-bridge-guardian", baseProfile.id);
    const deadline = Date.now() + 12_000;
    useProfiles.getState().setBattleQuestionTimer("question-1", deadline, baseProfile.id);
    expect(useProfiles.getState().profiles[0]?.battleProgress).toMatchObject({
      activeBossId: "ch1-bridge-guardian",
      battleQuestionId: "question-1",
      battleQuestionDeadlineAt: deadline,
    });
    const restored = normalizeBattleProgress(useProfiles.getState().profiles[0]?.battleProgress);
    expect(restored.battleQuestionDeadlineAt).toBe(deadline);
  });

  it("falls back to an existing learner when the saved active profile ID is stale", () => {
    const migrated = migrateProfileState({
      profiles: [{ ...baseProfile, id: "learner-one" }],
      activeProfileId: "learner-that-no-longer-exists",
    });
    expect(migrated.activeProfileId).toBe("learner-one");
  });

  it("drops duplicate learner IDs rather than making profile selection ambiguous", () => {
    const migrated = migrateProfileState({
      profiles: [
        { ...baseProfile, id: "learner-one" },
        { ...baseProfile, id: "learner-one", name: "重复档案" },
      ],
      activeProfileId: "learner-one",
    });
    expect(migrated.profiles).toHaveLength(1);
    expect(migrated.profiles[0]?.name).toBe(baseProfile.name);
  });

  it("creates and activates a separate learner without changing the previous learner", () => {
    const original = useProfiles.getState().profiles[0]!;
    useProfiles.getState().addProfile("  第二位学习者  ");
    const state = useProfiles.getState();
    expect(state.profiles).toHaveLength(2);
    expect(state.profiles[0]).toEqual(original);
    expect(state.profiles[1]?.name).toBe("第二位学习者");
    expect(state.activeProfileId).toBe(state.profiles[1]?.id);
  });

  it("does not mark the final trial complete without defeating a final Boss", () => {
    useProfiles.getState().completeFinalTrial();
    expect(useProfiles.getState().profiles[0]?.campaignProgress.finalTrialCompleted).toBe(false);

    const finalChapterId = getCampaignChapterIds().at(-1)!;
    const finalBoss = BOSS_CATALOG.find((boss) => boss.tier === "final" && boss.chapterId === finalChapterId);
    expect(finalBoss).toBeDefined();
    const allQuestIds = getCampaignChapterIds().flatMap((chapterId) =>
      getCampaignQuestsForChapter(chapterId).map((quest) => quest.id),
    );
    useProfiles.setState((state) => ({
      profiles: state.profiles.map((profile) => profile.id === state.activeProfileId
        ? {
          ...profile,
          campaignProgress: { ...initialCampaignProgress, activeChapterId: finalChapterId, completedQuestIds: allQuestIds },
          battleProgress: { ...profile.battleProgress, defeatedBossIds: [finalBoss!.id] },
        }
        : profile),
    }));
    useProfiles.getState().completeFinalTrial();
    expect(useProfiles.getState().profiles[0]?.campaignProgress.finalTrialCompleted).toBe(true);
  });

  it("does not create empty or duplicate learner names", () => {
    useProfiles.getState().addProfile("   ");
    useProfiles.getState().addProfile("小小探险家");
    expect(useProfiles.getState().profiles).toHaveLength(1);
    expect(useProfiles.getState().activeProfileId).toBe(baseProfile.id);
  });

  it("disambiguates duplicate learner names during migration without dropping progress", () => {
    const migrated = migrateProfileState({
      profiles: [
        { ...baseProfile, id: "learner-one", name: "小小探险家" },
        { ...baseProfile, id: "learner-two", name: "小小探险家", campaignProgress: {
          ...initialCampaignProgress,
          activeChapterId: "ch2",
        } },
      ],
      activeProfileId: "learner-two",
    });
    expect(migrated.profiles.map((profile) => profile.name)).toEqual(["小小探险家", "小小探险家 2"]);
    expect(migrated.profiles[1]?.campaignProgress.activeChapterId).toBe("ch2");
    expect(migrated.activeProfileId).toBe("learner-two");
  });

  it("preserves an existing save in the expanded sixth chapter during migration", () => {
    const migrated = migrateProfileState({
      profiles: [{
        ...baseProfile,
        campaignProgress: {
          ...initialCampaignProgress,
          activeChapterId: "ch6",
          completedQuestIds: getCampaignQuestsForChapter("ch1").map((quest) => quest.id),
          bossClearedChapterIds: ["ch1", "ch2", "ch3", "ch4", "ch5"],
          finalTrialCompleted: true,
        },
      }],
      activeProfileId: baseProfile.id,
    });
    expect(migrated.profiles[0]?.campaignProgress.activeChapterId).toBe("ch6");
    expect(migrated.profiles[0]?.campaignProgress.completedQuestIds).toContain("ch5-expedition-report");
  });

  it("backfills verified learning phases for legacy progress without weakening old mastery evidence", () => {
    const legacyProgress = {
      objectiveId: "objective-1", subject: "math" as const, status: "learning" as const,
      attempts: 2, correctAttempts: 2, successfulPhases: ["understand", "apply"] as const,
      distinctContexts: ["bridge", "market"], intervalDays: 1, easeFactor: 2.5,
      dueAt: 1000, lastAttemptAt: 500, masteredAt: null,
    };
    const migrated = migrateProfileState({
      profiles: [{ ...baseProfile, record: { ...emptyLearningRecord, objectives: { "objective-1": legacyProgress } } }],
      activeProfileId: baseProfile.id,
    });
    expect(migrated.profiles[0]?.record.objectives["objective-1"]?.verifiedPhases).toEqual(["understand", "apply"]);
    expect(migrated.profiles[0]?.record.objectives["objective-1"]?.selfAssessmentAttempts).toBe(0);
  });

  it("does not accept a short self-reviewed story response even when every rubric box is checked", () => {
    const makeExercise = (phase: "understand" | "apply", rubric = false): Exercise => ({
      id: `writing-${phase}`, objectiveId: "ma5-u2-kp01", subject: "math" as const, phase,
      context: `writing-${phase}`, prompt: "写下你的故事。",
      answer: rubric ? { kind: "text" as const, accepted: [] } : { kind: "number" as const, accepted: [1] },
      ...(rubric ? { responseRubric: { intro: "自检", minimumCharacters: 30,
        criteria: [{ id: "order", label: "顺序清楚" }], exemplar: "示例" } } : {}),
      hint: "想一想。", explanation: "解释。",
    });
    expect(useProfiles.getState().submit(makeExercise("understand"), "1")).toBe(true);
    const before = useProfiles.getState().profiles[0]!.record.attempts.length;
    expect(useProfiles.getState().submit(makeExercise("apply", true), "勇士救鸟。")).toBe(false);
    expect(useProfiles.getState().submit(makeExercise("apply", true), "啊".repeat(80))).toBe(false);
    expect(useProfiles.getState().profiles[0]!.record.attempts).toHaveLength(before);

    const retelling = "勇士听见小鸟在树上呼救，便爬上树轻轻托住鸟巢，把它放回稳固的树枝上。他先观察树枝是否牢固，再慢慢把鸟巢放好。小鸟安稳下来，勇士确认它安全后才离开。这样既帮助了小鸟，也避免再次伤害它。";
    expect(retelling.length).toBeGreaterThanOrEqual(60);
    expect(useProfiles.getState().submit(makeExercise("apply", true), retelling)).toBe(true);
    const progress = useProfiles.getState().profiles[0]!.record.objectives["ma5-u2-kp01"]!;
    expect(progress.selfAssessmentAttempts).toBe(1);
    expect(progress.successfulPhases).toContain("apply");
    expect(progress.verifiedPhases).not.toContain("apply");
    expect(progress.status).not.toBe("mastered");
  });

  it("records a timed-out response as an incorrect attempt without granting mastery", () => {
    const exercise: Exercise = {
      id: "timeout-question", objectiveId: "ma5-u2-kp01", subject: "math", phase: "apply",
      context: "timeout-test", prompt: "Answer before time runs out.",
      answer: { kind: "number", accepted: [42] }, hint: "Think.", explanation: "42.",
    };
    expect(useProfiles.getState().submit(exercise, "", undefined, true)).toBe(false);
    const attempts = useProfiles.getState().profiles[0]!.record.attempts;
    expect(attempts).toHaveLength(1);
    expect(attempts[0]).toMatchObject({ exerciseId: "timeout-question", answer: "", correct: false });
    expect(useProfiles.getState().profiles[0]!.record.objectives["ma5-u2-kp01"]?.successfulPhases).toEqual([]);
  });

  it("does not skip the first mainline lesson after crossing the bridge", () => {
    useProfiles.getState().markCampaignBridgeCrossed();
    useProfiles.getState().startCampaignQuest("ch1-chinese-observation");
    expect(useProfiles.getState().profiles[0]?.campaignProgress.activeQuestId).toBeNull();
    useProfiles.getState().startCampaignQuest("ch1-math-number-tools");
    expect(useProfiles.getState().profiles[0]?.campaignProgress.activeQuestId).toBe("ch1-math-number-tools");
  });

  it("requires evidence for every activity objective before completing a commission", () => {
    useProfiles.getState().markCampaignBridgeCrossed();
    useProfiles.getState().startCampaignQuest("ch1-math-number-tools");
    useProfiles.getState().completeCampaignQuest("ch1-math-number-tools");
    expect(useProfiles.getState().profiles[0]?.campaignProgress.activeQuestId).toBe("ch1-math-number-tools");

    const makeExercise = (objectiveId: string, phase: "understand" | "apply" | "transfer", context: string) => ({
      id: `${phase}-${objectiveId}-${context}`, objectiveId, subject: "math" as const,
      phase, context, prompt: "计算并检查。",
      answer: { kind: "number" as const, accepted: [1] }, hint: "想一想。", explanation: "检查结果。",
    });
    expect(useProfiles.getState().submit(makeExercise("ma5-u2-kp01", "understand", "bridge"), "1", "ch1-math-number-tools")).toBe(true);
    useProfiles.getState().completeCampaignQuest("ch1-math-number-tools");
    expect(useProfiles.getState().profiles[0]?.campaignProgress.activeQuestId).toBe("ch1-math-number-tools");
    expect(useProfiles.getState().submit(makeExercise("ma5-u2-kp01", "apply", "market"), "1", "ch1-math-number-tools")).toBe(true);
    expect(useProfiles.getState().submit(makeExercise("ma5-u2-kp05", "understand", "workshop"), "1", "ch1-math-number-tools")).toBe(true);
    expect(useProfiles.getState().submit(makeExercise("ma5-u2-kp05", "apply", "fair"), "1", "ch1-math-number-tools")).toBe(true);
    expect(useProfiles.getState().submit(makeExercise("ma5-u2-kp01", "transfer", "rescue"), "1", "ch1-math-number-tools")).toBe(true);
    expect(useProfiles.getState().submit(makeExercise("ma5-u2-kp05", "transfer", "festival"), "1", "ch1-math-number-tools")).toBe(true);
    useProfiles.getState().completeCampaignQuest("ch1-math-number-tools");
    expect(useProfiles.getState().profiles[0]?.campaignProgress.activeQuestId).toBeNull();
    expect(useProfiles.getState().profiles[0]?.campaignProgress.completedQuestIds).toContain("ch1-math-number-tools");
  });

  it("restores an interrupted commission without borrowing prior global phase results", () => {
    const questId = "ch1-math-number-tools";
    const objectiveId = "ma5-u2-kp01";
    const migrated = migrateProfileState({
      profiles: [{
        ...baseProfile,
        campaignProgress: {
          ...initialCampaignProgress,
          crossedBridge: true,
          activeQuestId: questId,
          questEvidence: { [questId]: { [objectiveId]: ["understand"] } },
        },
      }],
      activeProfileId: baseProfile.id,
    });
    const restored = migrated.profiles[0]!;
    expect(restored.campaignProgress.activeQuestId).toBe(questId);
    expect(restored.campaignProgress.questEvidence[questId]?.[objectiveId]).toEqual(["understand"]);
    expect(restored.campaignProgress.completedQuestIds).not.toContain(questId);
  });

  it("finishes a quest during recovery when its final evidence was saved before a crash", () => {
    const quest = getCampaignQuestsForChapter("ch1").find((item) => item.id === "ch1-math-number-tools")!;
    const questEvidence = {
      [quest.id]: Object.fromEntries(getQuestObjectiveIds(quest).map((id) => [id, quest.requiredActivityPhases])),
    };
    const migrated = migrateProfileState({
      profiles: [{
        ...baseProfile,
        campaignProgress: {
          ...initialCampaignProgress,
          crossedBridge: true,
          activeQuestId: quest.id,
          questEvidence,
        },
      }],
      activeProfileId: baseProfile.id,
    });
    const progress = migrated.profiles[0]!.campaignProgress;
    expect(progress.activeQuestId).toBeNull();
    expect(progress.completedQuestIds).toContain(quest.id);
  });

  it("preserves completed old chapters when migrating a legacy save", () => {
    const migrated = migrateProfileState({
      profiles: [{
        ...baseProfile,
        campaignProgress: {
          ...initialCampaignProgress, activeChapterId: "ch2",
          completedQuestIds: ["ch1-chinese-observation", "ch1-math-number-tools", "ch1-english-first-contact"],
        },
      }],
      activeProfileId: baseProfile.id,
    });
    expect(migrated.profiles[0]?.campaignProgress.activeChapterId).toBe("ch2");
    expect(migrated.profiles[0]?.campaignProgress.bossClearedChapterIds).toContain("ch1");
    expect(migrated.profiles[0]?.campaignProgress.completedQuestIds).toEqual(expect.arrayContaining(CH1_QUEST_IDS));
  });

  it("preserves partial Chapter 3 progress and learning evidence when restoring a legacy save", () => {
    const previousQuestIds = ["ch1", "ch2"].flatMap((chapterId) =>
      getCampaignQuestsForChapter(chapterId).map((quest) => quest.id),
    );
    const migrated = migrateProfileState({
      profiles: [{
        ...baseProfile,
        campaignProgress: {
          ...initialCampaignProgress,
          activeChapterId: "ch3",
          completedQuestIds: ["ch3-exhibit-features", "ch3-accurate-explanations"],
        },
        battleProgress: {
          ...initialBattleProgress,
          completedObjectiveIds: ["zh5-u5-kp01"],
          totalCorrectHits: 3,
        },
      }],
      activeProfileId: baseProfile.id,
    });
    const restored = migrated.profiles[0]!;
    expect(restored.campaignProgress.activeChapterId).toBe("ch3");
    expect(restored.campaignProgress.completedQuestIds).toEqual(expect.arrayContaining([
      ...previousQuestIds, "ch3-exhibit-features", "ch3-accurate-explanations",
    ]));
    expect(restored.campaignProgress.bossClearedChapterIds).toEqual(expect.arrayContaining(["ch1", "ch2"]));
    expect(restored.campaignProgress.bossClearedChapterIds).not.toContain("ch3");
    expect(restored.battleProgress.completedObjectiveIds).toEqual(["zh5-u5-kp01"]);
    expect(restored.battleProgress.totalCorrectHits).toBe(3);
  });

  it("does not reuse old objective mastery as evidence for a new story quest", () => {
    let record = emptyLearningRecord;
    let attemptedAt = 1;
    for (const objectiveId of ["en5-vocabulary-in-context", "en5-dialogue"]) {
      for (const phase of ["understand", "apply", "transfer"] as const) {
        const exercise = {
          id: `prior-${objectiveId}-${phase}`, objectiveId, subject: "english" as const, phase,
          context: `prior-${objectiveId}-${phase}`, prompt: "Choose the correct answer.",
          answer: { kind: "number" as const, accepted: [1] }, hint: "Think again.", explanation: "Correct.",
        };
        record = recordAttempt(record, createAttempt(exercise, "1", attemptedAt++));
      }
    }
    useProfiles.setState((state) => ({
      profiles: state.profiles.map((profile) => ({
        ...profile, record,
        campaignProgress: {
          ...profile.campaignProgress, crossedBridge: true,
          completedQuestIds: ["ch1-math-number-tools", "ch1-chinese-observation", "ch1-english-first-contact", "ch1-village-charter"],
        },
      })),
    }));
    useProfiles.getState().startCampaignQuest("ch1-english-caravan-reply");
    const campaign = useProfiles.getState().profiles[0]!.campaignProgress;
    expect(campaign.activeQuestId).toBe("ch1-english-caravan-reply");
    expect(campaign.completedQuestIds).not.toContain("ch1-english-caravan-reply");
  });

  it("records a Boss victory as the chapter completion milestone", () => {
    useProfiles.setState((state) => ({
      profiles: state.profiles.map((profile) => ({
        ...profile,
        campaignProgress: { ...profile.campaignProgress, crossedBridge: true, completedQuestIds: CH1_QUEST_IDS },
      })),
    }));
    useProfiles.getState().startBoss("ch1-bridge-guardian", baseProfile.id);
    expect(useProfiles.getState().profiles[0]?.battleProgress.activeBossId).toBe("ch1-bridge-guardian");
    for (const [id, subject] of [
      ["ma5-u2-kp01", "math"], ["ma5-u2-kp05", "math"], ["zh5-u1-kp01", "chinese"],
      ["zh5-u1-kp03", "chinese"], ["en5-vocabulary-in-context", "english"],
      ["en5-dialogue", "english"], ["zh5-u1-kp05", "chinese"], ["zh5-u1-kp02", "chinese"],
    ] as const) useProfiles.getState().recordCorrectBattleAnswer(id, subject, baseProfile.id, "apply");
    expect(useProfiles.getState().profiles[0]?.campaignProgress.bossClearedChapterIds).toContain("ch1");
    expect(isFirstChapterComplete(useProfiles.getState().profiles[0]!.campaignProgress)).toBe(true);
  });

  it("can abandon an advanced Boss and choose the basic version without losing learning evidence", () => {
    useProfiles.setState((state) => ({
      profiles: state.profiles.map((profile) => ({
        ...profile,
        campaignProgress: { ...profile.campaignProgress, crossedBridge: true, completedQuestIds: CH1_QUEST_IDS },
      })),
    }));
    const recordBefore = useProfiles.getState().profiles[0]!.record;
    useProfiles.getState().startBoss("ch1-storm-guardian-advanced", baseProfile.id);
    useProfiles.getState().recordCorrectBattleAnswer("ma5-u2-kp01", "math", baseProfile.id, "transfer");
    expect(useProfiles.getState().profiles[0]?.battleProgress.activeBossId).toBe("ch1-storm-guardian-advanced");
    useProfiles.getState().abandonBoss(baseProfile.id);
    expect(useProfiles.getState().profiles[0]?.battleProgress.activeBossId).toBeNull();
    expect(useProfiles.getState().profiles[0]?.battleProgress.defeatedBossIds).toEqual([]);
    expect(useProfiles.getState().profiles[0]?.record).toEqual(recordBefore);
    useProfiles.getState().startBoss("ch1-bridge-guardian", baseProfile.id);
    expect(useProfiles.getState().profiles[0]?.battleProgress.activeBossId).toBe("ch1-bridge-guardian");
  });

  it("isolates campaign and battle progress between learners", () => {
    useProfiles.getState().addProfile("第二位学习者");
    const secondId = useProfiles.getState().activeProfileId;
    useProfiles.getState().markCampaignBridgeCrossed();
    useProfiles.getState().startCampaignQuest("ch1-math-number-tools");
    useProfiles.getState().selectProfile(baseProfile.id);
    expect(useProfiles.getState().profiles.find((profile) => profile.id === baseProfile.id)?.campaignProgress)
      .toEqual(initialCampaignProgress);
    useProfiles.getState().selectProfile(secondId);
    expect(useProfiles.getState().profiles.find((profile) => profile.id === secondId)?.campaignProgress.activeQuestId)
      .toBe("ch1-math-number-tools");
  });

  it("keeps an interrupted Boss encounter isolated and resumable per learner", () => {
    useProfiles.setState((state) => ({
      profiles: state.profiles.map((profile) => ({
        ...profile,
        campaignProgress: {
          ...profile.campaignProgress,
          crossedBridge: true,
          completedQuestIds: CH1_QUEST_IDS,
        },
      })),
    }));
    useProfiles.getState().startBoss("ch1-bridge-guardian", baseProfile.id);
    useProfiles.getState().recordCorrectBattleAnswer("ma5-u2-kp01", "math", baseProfile.id, "apply");
    const firstProgress = useProfiles.getState().profiles[0]!.battleProgress;
    expect(firstProgress.activeBossId).toBe("ch1-bridge-guardian");
    expect(firstProgress.completedObjectiveIds).toContain("ma5-u2-kp01");

    useProfiles.getState().addProfile("第二位学习者");
    const secondId = useProfiles.getState().activeProfileId;
    expect(useProfiles.getState().profiles.find((profile) => profile.id === secondId)?.battleProgress.activeBossId).toBeNull();

    useProfiles.getState().selectProfile(baseProfile.id);
    const restored = useProfiles.getState().profiles.find((profile) => profile.id === baseProfile.id)?.battleProgress;
    expect(restored?.activeBossId).toBe("ch1-bridge-guardian");
    expect(restored?.completedObjectiveIds).toContain("ma5-u2-kp01");
    expect(restored?.bossHealth).toBeLessThan(getBoss("ch1-bridge-guardian")!.maxHealth);
  });

  it("rebuilds a safe tutorial state for legacy learners without a tutorial record", () => {
    expect(getProfileWorldProgress(undefined)).toEqual(initialLearnerTutorialProgress);
    expect(getProfileWorldProgress({
      campaignProgress: { ...initialCampaignProgress, crossedBridge: true },
    })).toMatchObject({
      stage: "solved", crossedBridge: true, wrongAttempts: 0,
    });
  });

  it("restores a legacy bridge crossing into both tutorial and campaign progress", () => {
    useProfiles.getState().setTutorialProgress({
      ...initialLearnerTutorialProgress,
      stage: "solved",
      crossedBridge: true,
    });
    const profile = useProfiles.getState().profiles[0]!;
    expect(profile.campaignProgress.crossedBridge).toBe(true);
    expect(getProfileWorldProgress(profile)).toMatchObject({ stage: "solved", crossedBridge: true });
  });

  it("isolates unfinished bridge stages and mistakes between learners", () => {
    const firstId = useProfiles.getState().activeProfileId;
    useProfiles.getState().setTutorialStage("clue");
    useProfiles.getState().setTutorialWrongAttempts(2);
    useProfiles.getState().setTutorialStage("solved");
    const completed = getProfileWorldProgress(useProfiles.getState().profiles[0]);
    expect(completed).toMatchObject({ stage: "solved", crossedBridge: false, wrongAttempts: 2 });

    useProfiles.getState().addProfile("第二位学习者");
    const secondId = useProfiles.getState().activeProfileId;
    expect(getProfileWorldProgress(useProfiles.getState().profiles.find((profile) => profile.id === secondId)))
      .toEqual(initialLearnerTutorialProgress);

    useProfiles.getState().selectProfile(firstId);
    expect(getProfileWorldProgress(useProfiles.getState().profiles.find((profile) => profile.id === firstId)))
      .toEqual(completed);
    useProfiles.getState().markCampaignBridgeCrossed();
    expect(useProfiles.getState().profiles.find((profile) => profile.id === firstId)?.campaignProgress.crossedBridge).toBe(true);
    expect(getProfileWorldProgress(useProfiles.getState().profiles.find((profile) => profile.id === firstId)).crossedBridge).toBe(true);
    useProfiles.getState().selectProfile(secondId);
    expect(getProfileWorldProgress(useProfiles.getState().profiles.find((profile) => profile.id === secondId)))
      .toEqual(initialLearnerTutorialProgress);
  });

  it("keeps the delayed-review schedule unchanged", () => {
    const now = Date.now();
    const makeExercise = (phase: "understand" | "apply" | "transfer" | "review", context: string) => ({
      id: `review-${phase}`, objectiveId: "review-objective", subject: "math" as const, phase, context,
      prompt: "1 + 1 = ?", answer: { kind: "number" as const, accepted: [2] }, hint: "再算一遍。", explanation: "答案是2。",
    });
    let record = emptyLearningRecord;
    record = recordAttempt(record, createAttempt(makeExercise("understand", "a"), "2", now));
    record = recordAttempt(record, createAttempt(makeExercise("apply", "b"), "2", now + 1));
    record = recordAttempt(record, createAttempt(makeExercise("transfer", "c"), "2", now + 2));
    useProfiles.setState({ profiles: [{ ...baseProfile, record }], activeProfileId: baseProfile.id });
    expect(useProfiles.getState().submit(makeExercise("review", "d"), "2")).toBe(false);
    expect(useProfiles.getState().profiles[0]?.record.attempts).toHaveLength(3);
  });
});
