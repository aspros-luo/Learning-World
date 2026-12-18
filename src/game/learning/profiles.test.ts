import { afterEach, describe, expect, it } from "vitest";
import { createAttempt, emptyLearningRecord, recordAttempt } from "./engine";
import { getProfileWorldProgress, initialLearnerTutorialProgress, migrateProfileState, useProfiles } from "./profiles";
import { getCampaignQuestsForChapter, initialCampaignProgress, isFirstChapterComplete } from "../content/campaigns/runtime";
import { initialBattleProgress } from "../battle/system";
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
    expect(useProfiles.getState().submit(makeExercise("apply", true), "勇士救鸟。", true)).toBe(false);
    expect(useProfiles.getState().profiles[0]!.record.attempts).toHaveLength(before);

    const retelling = "勇士听见小鸟在树上呼救，便爬上树轻轻托住鸟巢，把它放回稳固的树枝上。小鸟安稳下来，勇士确认它安全后才离开。";
    expect(retelling.length).toBeGreaterThanOrEqual(30);
    expect(useProfiles.getState().submit(makeExercise("apply", true), retelling, true)).toBe(true);
    const progress = useProfiles.getState().profiles[0]!.record.objectives["ma5-u2-kp01"]!;
    expect(progress.selfAssessmentAttempts).toBe(1);
    expect(progress.successfulPhases).toContain("apply");
    expect(progress.verifiedPhases).not.toContain("apply");
    expect(progress.status).not.toBe("mastered");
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

    const makeExercise = (objectiveId: string, phase: "understand" | "apply", context: string) => ({
      id: `${phase}-${objectiveId}-${context}`, objectiveId, subject: "math" as const,
      phase, context, prompt: "计算并检查。",
      answer: { kind: "number" as const, accepted: [1] }, hint: "想一想。", explanation: "检查结果。",
    });
    expect(useProfiles.getState().submit(makeExercise("ma5-u2-kp01", "understand", "bridge"), "1")).toBe(true);
    useProfiles.getState().completeCampaignQuest("ch1-math-number-tools");
    expect(useProfiles.getState().profiles[0]?.campaignProgress.activeQuestId).toBe("ch1-math-number-tools");
    expect(useProfiles.getState().submit(makeExercise("ma5-u2-kp01", "apply", "market"), "1")).toBe(true);
    expect(useProfiles.getState().submit(makeExercise("ma5-u2-kp05", "understand", "workshop"), "1")).toBe(true);
    expect(useProfiles.getState().submit(makeExercise("ma5-u2-kp05", "apply", "fair"), "1")).toBe(true);
    useProfiles.getState().completeCampaignQuest("ch1-math-number-tools");
    expect(useProfiles.getState().profiles[0]?.campaignProgress.activeQuestId).toBeNull();
    expect(useProfiles.getState().profiles[0]?.campaignProgress.completedQuestIds).toContain("ch1-math-number-tools");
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

  it("auto-completes a transfer lesson when the learner already has the required evidence", () => {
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
    expect(campaign.activeQuestId).toBeNull();
    expect(campaign.completedQuestIds).toContain("ch1-english-caravan-reply");
  });

  it("records a Boss victory as the chapter completion milestone", () => {
    useProfiles.setState((state) => ({
      profiles: state.profiles.map((profile) => ({
        ...profile,
        campaignProgress: { ...profile.campaignProgress, crossedBridge: true, completedQuestIds: CH1_QUEST_IDS },
      })),
    }));
    useProfiles.getState().startBoss("ch1-bridge-guardian");
    expect(useProfiles.getState().profiles[0]?.battleProgress.activeBossId).toBe("ch1-bridge-guardian");
    for (const [id, subject] of [
      ["ma5-u2-kp01", "math"], ["ma5-u2-kp05", "math"], ["zh5-u1-kp01", "chinese"],
      ["zh5-u1-kp03", "chinese"], ["en5-vocabulary-in-context", "english"],
      ["en5-dialogue", "english"], ["zh5-u1-kp05", "chinese"], ["zh5-u1-kp02", "chinese"],
    ] as const) useProfiles.getState().recordCorrectBattleAnswer(id, subject, "apply");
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
    useProfiles.getState().startBoss("ch1-storm-guardian-advanced");
    useProfiles.getState().recordCorrectBattleAnswer("ma5-u2-kp01", "math", "transfer");
    expect(useProfiles.getState().profiles[0]?.battleProgress.activeBossId).toBe("ch1-storm-guardian-advanced");
    useProfiles.getState().abandonBoss();
    expect(useProfiles.getState().profiles[0]?.battleProgress.activeBossId).toBeNull();
    expect(useProfiles.getState().profiles[0]?.battleProgress.defeatedBossIds).toEqual([]);
    expect(useProfiles.getState().profiles[0]?.record).toEqual(recordBefore);
    useProfiles.getState().startBoss("ch1-bridge-guardian");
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

  it("recovers from malformed campaign save fields without throwing or inventing progress", () => {
    const migrated = migrateProfileState({
      profiles: [{
        ...baseProfile,
        campaignProgress: {
          ...initialCampaignProgress,
          activeChapterId: "missing-chapter",
          activeQuestId: 42,
          collectedClueIds: "not-an-array",
          completedQuestIds: "not-an-array",
          bossClearedChapterIds: 17,
          crossedBridge: "false",
          lighthouseBriefed: 1,
          finalTrialCompleted: "true",
        },
      }],
      activeProfileId: baseProfile.id,
    });
    expect(migrated.profiles[0]!.campaignProgress).toMatchObject({
      activeChapterId: "ch1",
      activeQuestId: null,
      collectedClueIds: [],
      completedQuestIds: [],
      bossClearedChapterIds: [],
      crossedBridge: false,
      lighthouseBriefed: false,
      finalTrialCompleted: false,
    });
  });

  it("clears a stale active Boss reference without losing cumulative rewards or attempt history", () => {
    const migrated = migrateProfileState({
      profiles: [{
        ...baseProfile,
        battleProgress: {
          ...initialBattleProgress,
          activeBossId: "removed-boss-from-an-older-release",
          bossHealth: 40,
          combo: 3,
          energy: 45,
          completedObjectiveIds: ["ma5-u2-kp01"],
          bossAttemptCount: 4,
          earnedXp: 180,
          earnedCoins: 75,
        },
      }],
      activeProfileId: baseProfile.id,
    });
    const battle = migrated.profiles[0]!.battleProgress;
    expect(battle).toMatchObject({
      activeBossId: null,
      bossHealth: 0,
      combo: 0,
      energy: 0,
      shieldCharges: 0,
      completedObjectiveIds: [],
      coveredSubjects: [],
      bossAttemptCount: 4,
      earnedXp: 180,
      earnedCoins: 75,
    });
  });

  it("rejects a restored Boss from another chapter and a Boss already marked defeated", () => {
    const makeState = (activeBossId: string, defeatedBossIds: string[], bossClearedChapterIds: string[] = []) => migrateProfileState({
      profiles: [{
        ...baseProfile,
        campaignProgress: { ...initialCampaignProgress, activeChapterId: "ch2", completedQuestIds: [...CH1_QUEST_IDS, ...getCampaignQuestsForChapter("ch2").map((quest) => quest.id)], bossClearedChapterIds },
        battleProgress: {
          ...initialBattleProgress,
          activeBossId,
          bossHealth: 60,
          defeatedBossIds,
          bossAttemptCount: 2,
        },
      }],
      activeProfileId: baseProfile.id,
    }).profiles[0]!.battleProgress;

    expect(makeState("ch1-bridge-guardian", []).activeBossId).toBeNull();
    expect(makeState("ch2-forest-warden", ["ch2-forest-warden"]).activeBossId).toBeNull();
    expect(makeState("ch2-forest-warden", [], ["ch2"]).activeBossId).toBeNull();
  });

  it("does not allow the final trial to be completed without a final Boss victory", () => {
    const completedQuestIds = ["ch1", "ch2", "ch3", "ch4", "ch5", "ch6", "ch7", "ch8"]
      .flatMap((chapterId) => getCampaignQuestsForChapter(chapterId).map((quest) => quest.id));
    useProfiles.setState((state) => ({
      profiles: state.profiles.map((profile) => ({
        ...profile,
        campaignProgress: {
          ...initialCampaignProgress,
          activeChapterId: "ch8",
          completedQuestIds,
          bossClearedChapterIds: ["ch1", "ch2", "ch3", "ch4", "ch5", "ch6", "ch7"],
        },
      })),
    }));
    useProfiles.getState().completeFinalTrial();
    expect(useProfiles.getState().profiles[0]!.campaignProgress.finalTrialCompleted).toBe(false);

    useProfiles.setState((state) => ({
      profiles: state.profiles.map((profile) => ({
        ...profile,
        battleProgress: { ...profile.battleProgress, defeatedBossIds: ["grade5-final-guardian"] },
      })),
    }));
    useProfiles.getState().completeFinalTrial();
    expect(useProfiles.getState().profiles[0]!.campaignProgress.finalTrialCompleted).toBe(true);
  });

  it("does not start a second difficulty after the chapter Boss has already been cleared", () => {
    useProfiles.setState((state) => ({
      profiles: state.profiles.map((profile) => ({
        ...profile,
        campaignProgress: {
          ...profile.campaignProgress,
          crossedBridge: true,
          completedQuestIds: CH1_QUEST_IDS,
          bossClearedChapterIds: ["ch1"],
        },
      })),
    }));
    useProfiles.getState().startBoss("ch1-storm-guardian-advanced");
    expect(useProfiles.getState().profiles[0]!.battleProgress.activeBossId).toBeNull();
  });

  it("clamps corrupt restored Boss values and rebuilds subject coverage from valid objectives", () => {
    const migrated = migrateProfileState({
      profiles: [{
        ...baseProfile,
        campaignProgress: { ...initialCampaignProgress, crossedBridge: true, completedQuestIds: CH1_QUEST_IDS },
        battleProgress: {
          ...initialBattleProgress,
          activeBossId: "ch1-bridge-guardian",
          bossHealth: 999,
          combo: -8,
          energy: 999,
          shieldCharges: -2,
          completedObjectiveIds: ["ma5-u2-kp01", "unknown-objective", "ma5-u2-kp01"],
          coveredSubjects: ["chinese", "math", "english"],
          bossAttemptCount: 2.9,
        },
      }],
      activeProfileId: baseProfile.id,
    });
    expect(migrated.profiles[0]!.battleProgress).toMatchObject({
      activeBossId: "ch1-bridge-guardian",
      bossHealth: 110,
      combo: 0,
      energy: 100,
      shieldCharges: 0,
      completedObjectiveIds: ["ma5-u2-kp01"],
      coveredSubjects: ["math"],
      bossAttemptCount: 2,
    });
  });

  it("restores an interrupted Boss encounter without resetting its attempt or battle progress", () => {
    useProfiles.setState((state) => ({
      profiles: state.profiles.map((profile) => ({
        ...profile,
        campaignProgress: { ...profile.campaignProgress, crossedBridge: true, completedQuestIds: CH1_QUEST_IDS },
      })),
    }));
    useProfiles.getState().startBoss("ch1-bridge-guardian");
    useProfiles.getState().recordCorrectBattleAnswer("ma5-u2-kp01", "math", "apply");
    const before = useProfiles.getState().profiles[0]!.battleProgress;
    expect(before.bossAttemptCount).toBe(1);
    expect(before.completedObjectiveIds).toContain("ma5-u2-kp01");

    const restored = migrateProfileState({
      profiles: useProfiles.getState().profiles,
      activeProfileId: useProfiles.getState().activeProfileId,
    });
    const after = restored.profiles[0]!.battleProgress;
    expect(after).toMatchObject({
      activeBossId: "ch1-bridge-guardian",
      bossHealth: before.bossHealth,
      combo: before.combo,
      energy: before.energy,
      completedObjectiveIds: before.completedObjectiveIds,
      coveredSubjects: before.coveredSubjects,
      bossAttemptCount: 1,
      bossAttemptCounts: { "ch1-bridge-guardian": 1 },
    });

    useProfiles.setState({ profiles: restored.profiles, activeProfileId: restored.activeProfileId });
    useProfiles.getState().abandonBoss();
    useProfiles.getState().startBoss("ch1-bridge-guardian");
    expect(useProfiles.getState().profiles[0]?.battleProgress.bossAttemptCount).toBe(2);
  });

  it("restores a valid full-year Boss encounter and derives coverage across all eight chapters", () => {
    const chapterIds = ["ch1", "ch2", "ch3", "ch4", "ch5", "ch6", "ch7", "ch8"];
    const completedQuestIds = chapterIds.flatMap((chapterId) =>
      getCampaignQuestsForChapter(chapterId).map((quest) => quest.id),
    );
    const migrated = migrateProfileState({
      profiles: [{
        ...baseProfile,
        campaignProgress: {
          ...initialCampaignProgress,
          activeChapterId: "ch8",
          completedQuestIds,
          bossClearedChapterIds: chapterIds.slice(0, -1),
        },
        battleProgress: {
          ...initialBattleProgress,
          activeBossId: "grade5-final-guardian-advanced",
          bossHealth: 280,
          bossAttemptCount: 8,
          bossAttemptCounts: { "grade5-final-guardian-advanced": 2 },
          completedObjectiveIds: ["ma5-u2-kp01", "zh5-u1-kp01", "en5-vocabulary-in-context"],
          coveredSubjects: ["math"],
        },
      }],
      activeProfileId: baseProfile.id,
    });
    expect(migrated.profiles[0]!.battleProgress).toMatchObject({
      activeBossId: "grade5-final-guardian-advanced",
      bossHealth: 280,
      completedObjectiveIds: ["ma5-u2-kp01", "zh5-u1-kp01", "en5-vocabulary-in-context"],
      coveredSubjects: ["math", "chinese", "english"],
      bossAttemptCounts: { "grade5-final-guardian-advanced": 2 },
    });
  });

  it("preserves the legacy global retry index for an interrupted Boss save", () => {
    const migrated = migrateProfileState({
      profiles: [{
        ...baseProfile,
        campaignProgress: { ...initialCampaignProgress, crossedBridge: true, completedQuestIds: CH1_QUEST_IDS },
        battleProgress: {
          ...initialBattleProgress,
          activeBossId: "ch1-bridge-guardian",
          bossHealth: 72,
          bossAttemptCount: 3,
          bossAttemptCounts: undefined,
          completedObjectiveIds: ["ma5-u2-kp01"],
        },
      }],
      activeProfileId: baseProfile.id,
    });
    expect(migrated.profiles[0]!.battleProgress.bossAttemptCounts?.["ch1-bridge-guardian"]).toBe(3);
  });

  it("keeps active Boss encounters independent while switching between learners", () => {
    useProfiles.setState((state) => ({
      profiles: state.profiles.map((profile) => ({
        ...profile,
        campaignProgress: { ...profile.campaignProgress, crossedBridge: true, completedQuestIds: CH1_QUEST_IDS },
      })),
    }));
    useProfiles.getState().startBoss("ch1-bridge-guardian");
    useProfiles.getState().recordCorrectBattleAnswer("ma5-u2-kp01", "math", "apply");
    const firstId = useProfiles.getState().activeProfileId;
    const firstBattle = useProfiles.getState().profiles.find((profile) => profile.id === firstId)!.battleProgress;

    useProfiles.getState().addProfile("第二位学习者");
    const secondId = useProfiles.getState().activeProfileId;
    useProfiles.setState((state) => ({
      profiles: state.profiles.map((profile) => profile.id === secondId
        ? { ...profile, campaignProgress: { ...profile.campaignProgress, crossedBridge: true, completedQuestIds: CH1_QUEST_IDS } }
        : profile),
    }));
    useProfiles.getState().startBoss("ch1-storm-guardian-advanced");
    useProfiles.getState().recordCorrectBattleAnswer("ma5-u2-kp01", "math", "transfer");
    const secondBattle = useProfiles.getState().profiles.find((profile) => profile.id === secondId)!.battleProgress;

    expect(firstBattle.activeBossId).toBe("ch1-bridge-guardian");
    expect(secondBattle.activeBossId).toBe("ch1-storm-guardian-advanced");
    expect(secondBattle.bossHealth).not.toBe(firstBattle.bossHealth);
    useProfiles.getState().selectProfile(firstId);
    expect(useProfiles.getState().profiles.find((profile) => profile.id === firstId)?.battleProgress).toEqual(firstBattle);
    useProfiles.getState().selectProfile(secondId);
    expect(useProfiles.getState().profiles.find((profile) => profile.id === secondId)?.battleProgress).toEqual(secondBattle);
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
