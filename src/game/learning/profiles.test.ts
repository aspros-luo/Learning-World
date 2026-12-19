import { afterEach, describe, expect, it } from "vitest";
import { createAttempt, emptyLearningRecord, recordAttempt } from "./engine";
import { getProfileWorldProgress, initialLearnerTutorialProgress, migrateProfileState, normalizeBattleProgress, useProfiles } from "./profiles";
import { getCampaignQuestsForChapter, getQuestObjectiveIds, initialCampaignProgress, isFirstChapterComplete } from "../content/campaigns/runtime";
import { getBoss, initialBattleProgress } from "../battle/system";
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

  it("recovers from a malformed chapter-clear ledger instead of crashing hydration", () => {
    const migrated = migrateProfileState({
      profiles: [{
        ...baseProfile,
        campaignProgress: {
          ...initialCampaignProgress,
          activeChapterId: "ch2",
          bossClearedChapterIds: { corrupted: true },
          completedQuestIds: ["ch1-math-number-tools", null, 12],
          collectedClueIds: ["clue-one", null],
        } as never,
      }],
      activeProfileId: baseProfile.id,
    });
    expect(migrated.profiles[0]?.campaignProgress.activeChapterId).toBe("ch1");
    expect(migrated.profiles[0]?.campaignProgress.bossClearedChapterIds).toEqual([]);
    expect(migrated.profiles[0]?.campaignProgress.completedQuestIds).toEqual(["ch1-math-number-tools"]);
    expect(migrated.profiles[0]?.campaignProgress.collectedClueIds).toEqual(["clue-one"]);
  });

  it("normalizes malformed learning records without discarding valid progress", () => {
    const migrated = migrateProfileState({
      profiles: [{
        ...baseProfile,
        record: {
          schemaVersion: 1,
          attempts: [
            { id: "valid", exerciseId: "ex-1", objectiveId: "objective-1", subject: "math", phase: "understand", correct: true, answer: "4", attemptedAt: 10, contextKey: "bridge" },
            { id: "broken", exerciseId: 4, objectiveId: "objective-1" },
          ],
          objectives: {
            "objective-1": {
              objectiveId: "objective-1", subject: "math", status: "learning", attempts: 1, correctAttempts: 1,
              successfulPhases: ["understand", "invalid"], distinctContexts: ["bridge", 42],
              intervalDays: 1, easeFactor: 2.5, dueAt: null, lastAttemptAt: 10, masteredAt: null,
            },
            "broken-objective": "not-an-object",
          },
        } as never,
      }],
      activeProfileId: baseProfile.id,
    });
    const record = migrated.profiles[0]!.record;
    expect(record.attempts).toHaveLength(1);
    expect(record.attempts[0]?.id).toBe("valid");
    expect(record.objectives["objective-1"]).toMatchObject({
      successfulPhases: ["understand"],
      verifiedPhases: ["understand"],
      distinctContexts: ["bridge"],
      selfAssessmentAttempts: 0,
    });
    expect(record.objectives["broken-objective"]).toBeUndefined();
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
    });

    const defeated = normalizeBattleProgress({
      activeBossId: "ch1-bridge-guardian",
      defeatedBossIds: ["ch1-bridge-guardian"],
    });
    expect(defeated.activeBossId).toBeNull();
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
    useProfiles.getState().startBoss("ch1-bridge-guardian");
    useProfiles.getState().recordCorrectBattleAnswer("ma5-u2-kp01", "math", "apply");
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

  it("keeps Boss assessment results out of ordinary learning and mastery records", () => {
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
    useProfiles.getState().startBoss("ch1-bridge-guardian");
    const exercise: Exercise = {
      id: "ch1-boss-basic-ma5-u2-kp01",
      objectiveId: "ma5-u2-kp01",
      subject: "math",
      phase: "apply",
      context: "boss-supply-audit",
      prompt: "救援队准备了多少份补给？",
      answer: { kind: "number", accepted: [12] },
      hint: "检查数量关系。",
      explanation: "根据题目中的数量关系计算。",
      assessmentDifficulty: "basic",
    };
    const before = useProfiles.getState().profiles[0]!.record;

    useProfiles.getState().abandonBoss();
    expect(useProfiles.getState().submitBossAssessment(exercise, "12")).toBe(false);
    useProfiles.getState().startBoss("ch1-bridge-guardian");
    expect(useProfiles.getState().submitBossAssessment(exercise, "12")).toBe(true);
    expect(useProfiles.getState().profiles[0]!.record).toEqual(before);
    expect(useProfiles.getState().profiles[0]!.battleProgress.completedObjectiveIds).toEqual([]);

    expect(useProfiles.getState().submitBossAssessment(exercise, "11")).toBe(false);
    expect(useProfiles.getState().profiles[0]!.record).toEqual(before);
    expect(useProfiles.getState().submitBossAssessment({ ...exercise, objectiveId: "en5-reading" }, "12")).toBe(false);
    expect(useProfiles.getState().submitBossAssessment({ ...exercise, phase: "transfer" }, "12")).toBe(false);
    expect(useProfiles.getState().submitBossAssessment({ ...exercise, assessmentDifficulty: "advanced" }, "12")).toBe(false);
    const ordinaryLessonExercise = { ...exercise };
    delete ordinaryLessonExercise.assessmentDifficulty;
    expect(useProfiles.getState().submitBossAssessment(ordinaryLessonExercise, "12")).toBe(false);

    const openResponse: Exercise = {
      id: "ch1-boss-basic-zh5-u1-kp01",
      objectiveId: "zh5-u1-kp01",
      subject: "chinese",
      phase: "apply",
      context: "boss-observation-report",
      prompt: "说明你如何根据观察记录判断现场情况。",
      responseRubric: {
        intro: "检查观点、具体依据和表达条理。",
        minimumCharacters: 40,
        criteria: [{ id: "evidence", label: "提供具体观察依据" }],
        exemplar: "先记录现场变化，再说明判断依据。",
      },
      answer: { kind: "text", accepted: [] },
      hint: "结合具体观察。",
      explanation: "开放表达由学习者对照标准自检。",
      assessmentDifficulty: "basic",
    };
    const response = "我认为应该先检查桥墩的裂缝位置，再记录水位变化。因为这些细节能帮助维修人员判断危险程度，并制定安全的维修顺序，也要把观察结果告诉维修人员。";
    expect(useProfiles.getState().submitBossAssessment(openResponse, response)).toBe(true);
    expect(useProfiles.getState().profiles[0]!.record).toEqual(before);
  });

  it("does not allow starting a Boss after its chapter has already been cleared", () => {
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
    expect(useProfiles.getState().profiles[0]?.battleProgress.activeBossId).toBeNull();
  });

  it("prevents campaign quest and chapter transitions while a Boss is active", () => {
    useProfiles.setState((state) => ({
      profiles: state.profiles.map((profile) => ({
        ...profile,
        campaignProgress: {
          ...profile.campaignProgress,
          activeChapterId: "ch2",
          crossedBridge: true,
          completedQuestIds: getCampaignQuestsForChapter("ch1").map((quest) => quest.id),
          bossClearedChapterIds: ["ch1"],
        },
        battleProgress: {
          ...initialBattleProgress,
          activeBossId: "ch2-forest-warden",
          bossHealth: getBoss("ch2-forest-warden")!.maxHealth,
        },
      })),
    }));
    useProfiles.getState().startCampaignQuest("ch2-archive-search");
    expect(useProfiles.getState().profiles[0]?.campaignProgress.activeQuestId).toBeNull();

    useProfiles.setState((state) => ({
      profiles: state.profiles.map((profile) => ({
        ...profile,
        campaignProgress: {
          ...profile.campaignProgress,
          activeChapterId: "ch1",
          completedQuestIds: CH1_QUEST_IDS,
          bossClearedChapterIds: ["ch1"],
        },
        battleProgress: {
          ...profile.battleProgress,
          activeBossId: "ch1-bridge-guardian",
          bossHealth: getBoss("ch1-bridge-guardian")!.maxHealth,
        },
      })),
    }));
    useProfiles.getState().activateCampaignChapter("ch2");
    expect(useProfiles.getState().profiles[0]?.campaignProgress.activeChapterId).toBe("ch1");
  });

  it("does not complete a campaign quest while a Boss encounter is active", () => {
    const quest = getCampaignQuestsForChapter("ch2").find((item) => item.id === "ch2-archive-search")!;
    const questEvidence = {
      [quest.id]: Object.fromEntries(getQuestObjectiveIds(quest).map((objectiveId) => [
        objectiveId,
        quest.requiredActivityPhases,
      ])),
    };
    useProfiles.setState((state) => ({
      profiles: state.profiles.map((profile) => ({
        ...profile,
        campaignProgress: {
          ...profile.campaignProgress,
          activeChapterId: "ch2",
          activeQuestId: quest.id,
          completedQuestIds: getCampaignQuestsForChapter("ch1").map((item) => item.id),
          bossClearedChapterIds: ["ch1"],
          questEvidence,
        },
        battleProgress: {
          ...initialBattleProgress,
          activeBossId: "ch2-forest-warden",
          bossHealth: getBoss("ch2-forest-warden")!.maxHealth,
        },
      })),
    }));
    useProfiles.getState().completeCampaignQuest(quest.id);
    const progress = useProfiles.getState().profiles[0]!.campaignProgress;
    expect(progress.activeQuestId).toBe(quest.id);
    expect(progress.completedQuestIds).not.toContain(quest.id);
  });

  it("requires a defeated final-tier Boss before completing the final trial", () => {
    const allQuestIds = ["ch1", "ch2", "ch3", "ch4", "ch5", "ch6", "ch7", "ch8"]
      .flatMap((chapterId) => getCampaignQuestsForChapter(chapterId).map((quest) => quest.id));
    useProfiles.setState((state) => ({
      profiles: state.profiles.map((profile) => ({
        ...profile,
        campaignProgress: {
          ...profile.campaignProgress,
          activeChapterId: "ch8",
          completedQuestIds: allQuestIds,
          bossClearedChapterIds: ["ch1", "ch2", "ch3", "ch4", "ch5", "ch6", "ch7"],
        },
      })),
    }));
    useProfiles.getState().completeFinalTrial();
    expect(useProfiles.getState().profiles[0]?.campaignProgress.finalTrialCompleted).toBe(false);

    useProfiles.setState((state) => ({
      profiles: state.profiles.map((profile) => ({
        ...profile,
        battleProgress: { ...profile.battleProgress, defeatedBossIds: ["grade5-final-guardian"] },
      })),
    }));
    useProfiles.getState().completeFinalTrial();
    expect(useProfiles.getState().profiles[0]?.campaignProgress.finalTrialCompleted).toBe(true);
  });


  it("normalizes per-Boss retry counters and seeds legacy active encounters safely", () => {
    const restored = normalizeBattleProgress({
      activeBossId: "ch1-bridge-guardian",
      bossHealth: 42,
      bossAttemptCount: 5,
      bossAttemptCounts: {
        "ch1-bridge-guardian": 2,
        "unknown-boss": 9,
        "ch2-forest-warden": -4,
      },
    });
    expect(restored.bossAttemptCount).toBe(5);
    expect(restored.bossAttemptCounts).toEqual({
      "ch1-bridge-guardian": 2,
      "ch2-forest-warden": 0,
    });

    const legacy = normalizeBattleProgress({
      activeBossId: "ch1-bridge-guardian",
      bossHealth: 42,
      defeatedBossIds: ["ch2-forest-warden"],
      claimedRewardBossIds: ["ch2-forest-warden", "unknown-boss"],
    });
    expect(legacy.bossAttemptCount).toBe(0);
    expect(legacy.bossAttemptCounts?.["ch1-bridge-guardian"]).toBe(1);
    expect(legacy.claimedRewardBossIds).toEqual(["ch2-forest-warden"]);

    const preLedgerSave = normalizeBattleProgress({
      defeatedBossIds: ["ch1-bridge-guardian"],
    });
    expect(preLedgerSave.claimedRewardBossIds).toEqual([]);
  });


  it("acknowledges a defeated Boss reward once for its learner", () => {
    useProfiles.setState((state) => ({
      profiles: state.profiles.map((profile) => ({
        ...profile,
        battleProgress: {
          ...profile.battleProgress,
          defeatedBossIds: ["ch1-bridge-guardian"],
          claimedRewardBossIds: [],
        },
      })),
    }));
    useProfiles.getState().acknowledgeBossReward(baseProfile.id, "ch1-bridge-guardian");
    useProfiles.getState().acknowledgeBossReward(baseProfile.id, "ch1-bridge-guardian");
    expect(useProfiles.getState().profiles[0]?.battleProgress.claimedRewardBossIds)
      .toEqual(["ch1-bridge-guardian"]);
    useProfiles.getState().acknowledgeBossReward(baseProfile.id, "ch2-forest-warden");
    expect(useProfiles.getState().profiles[0]?.battleProgress.claimedRewardBossIds)
      .toEqual(["ch1-bridge-guardian"]);
  });

  it("clears restored Boss encounters that conflict with the active campaign state", () => {
    const chapter1QuestIds = getCampaignQuestsForChapter("ch1").map((quest) => quest.id);
    const scenarios = [
      {
        activeChapterId: "ch2",
        activeQuestId: null,
        completedQuestIds: chapter1QuestIds,
        bossClearedChapterIds: ["ch1"],
        activeBossId: "ch1-bridge-guardian",
      },
      {
        activeChapterId: "ch2",
        activeQuestId: "ch2-archive-search",
        completedQuestIds: chapter1QuestIds,
        bossClearedChapterIds: ["ch1"],
        activeBossId: "ch2-forest-warden",
      },
      {
        activeChapterId: "ch1",
        activeQuestId: null,
        completedQuestIds: CH1_QUEST_IDS,
        bossClearedChapterIds: ["ch1"],
        activeBossId: "ch1-bridge-guardian",
      },
      {
        activeChapterId: "ch1",
        activeQuestId: null,
        completedQuestIds: CH1_QUEST_IDS.slice(0, -1),
        bossClearedChapterIds: [],
        activeBossId: "ch1-bridge-guardian",
      },
    ] as const;

    for (const scenario of scenarios) {
      const migrated = migrateProfileState({
        profiles: [{
          ...baseProfile,
          campaignProgress: {
            ...initialCampaignProgress,
            activeChapterId: scenario.activeChapterId,
            activeQuestId: scenario.activeQuestId,
            completedQuestIds: [...scenario.completedQuestIds],
            bossClearedChapterIds: [...scenario.bossClearedChapterIds],
          },
          battleProgress: {
            ...initialBattleProgress,
            activeBossId: scenario.activeBossId,
            bossHealth: 40,
          },
        }],
        activeProfileId: baseProfile.id,
      });
      expect(migrated.profiles[0]?.battleProgress.activeBossId).toBeNull();
    }

    const validEncounter = migrateProfileState({
      profiles: [{
        ...baseProfile,
        campaignProgress: {
          ...initialCampaignProgress,
          crossedBridge: true,
          completedQuestIds: CH1_QUEST_IDS,
        },
        battleProgress: {
          ...initialBattleProgress,
          activeBossId: "ch1-bridge-guardian",
          bossHealth: 40,
        },
      }],
      activeProfileId: baseProfile.id,
    });
    expect(validEncounter.profiles[0]?.battleProgress.activeBossId).toBe("ch1-bridge-guardian");
    expect(validEncounter.profiles[0]?.battleProgress.bossHealth).toBe(40);
  });

});
