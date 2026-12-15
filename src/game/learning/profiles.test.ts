import { afterEach, describe, expect, it } from "vitest";
import { createAttempt, emptyLearningRecord, recordAttempt } from "./engine";
import { migrateProfileState, useProfiles } from "./profiles";
import { initialCampaignProgress } from "../content/campaigns/runtime";
import { initialBattleProgress } from "../battle/system";

const baseProfile = {
  id: "learner-default",
  name: "小小探险家",
  createdAt: 0,
  record: emptyLearningRecord,
  campaignProgress: initialCampaignProgress,
  battleProgress: initialBattleProgress,
};

afterEach(() => {
  useProfiles.persist.clearStorage();
  useProfiles.setState({ profiles: [{ ...baseProfile }], activeProfileId: baseProfile.id });
});

describe("learner profile campaign progress", () => {
  it("migrates legacy profiles while preserving their learning record", () => {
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
    expect(migrated.activeProfileId).toBe(baseProfile.id);
    const v2 = migrateProfileState({
      profiles: [{ ...baseProfile, campaignProgress: { activeQuestId: "ch1-math-number-tools", completedQuestIds: ["ch1-chinese-observation"] } }],
      activeProfileId: baseProfile.id,
    });
    expect(v2.profiles[0]?.campaignProgress.collectedClueIds).toEqual([]);
    expect(v2.profiles[0]?.campaignProgress.crossedBridge).toBe(true);
    expect(v2.profiles[0]?.campaignProgress.lighthouseBriefed).toBe(true);
    expect(v2.profiles[0]?.campaignProgress.completedQuestIds).toEqual(["ch1-chinese-observation"]);
    expect(v2.profiles[0]?.campaignProgress.activeQuestId).toBeNull();
    expect(v2.profiles[0]?.campaignProgress.activeChapterId).toBe("ch1");
  });

  it("migrates old learner profiles with an empty battle record", () => {
    const migrated = migrateProfileState({
      profiles: [{ ...baseProfile, battleProgress: undefined }],
      activeProfileId: baseProfile.id,
    });
    expect(migrated.profiles[0]?.battleProgress).toEqual(initialBattleProgress);
  });

  it("fills new battle coverage fields when migrating an earlier battle save", () => {
    const migrated = migrateProfileState({
      profiles: [{
        ...baseProfile,
        battleProgress: {
          activeBossId: "ch1-bridge-guardian",
          bossHealth: 24,
          combo: 2,
          energy: 30,
          defeatedBossIds: [],
          totalCorrectHits: 2,
          totalSkillsUsed: 0,
          earnedXp: 0,
          earnedCoins: 0,
        },
      }],
      activeProfileId: baseProfile.id,
    });
    expect(migrated.profiles[0]?.battleProgress.completedObjectiveIds).toEqual([]);
    expect(migrated.profiles[0]?.battleProgress.coveredSubjects).toEqual([]);
    expect(migrated.profiles[0]?.battleProgress.shieldCharges).toBe(0);
    expect(migrated.profiles[0]?.battleProgress.activeBossId).toBe("ch1-bridge-guardian");
  });

  it("records a correct distinct objective as a learner-specific battle hit", () => {
    useProfiles.setState((state) => ({
      profiles: state.profiles.map((profile) => profile.id === state.activeProfileId
        ? { ...profile, campaignProgress: { ...profile.campaignProgress, completedQuestIds: ["ch1-chinese-observation"] } }
        : profile),
    }));
    useProfiles.getState().startBoss("ch1-bridge-guardian");
    const feedback = useProfiles.getState().recordCorrectBattleAnswer("zh5-u1-kp01", "chinese");
    const progress = useProfiles.getState().profiles[0]?.battleProgress;
    expect(feedback).toMatchObject({ damage: 8, combo: 1, energy: 15, objectiveCount: 1 });
    expect(progress).toMatchObject({
      activeBossId: "ch1-bridge-guardian",
      completedObjectiveIds: ["zh5-u1-kp01"],
      coveredSubjects: ["chinese"],
    });
  });

  it("keeps battle progress isolated between learners", () => {
    useProfiles.getState().addProfile("第二位学习者");
    const secondId = useProfiles.getState().activeProfileId;
    useProfiles.setState((state) => ({
      profiles: state.profiles.map((profile) => profile.id === secondId
        ? { ...profile, campaignProgress: { ...profile.campaignProgress, completedQuestIds: ["ch1-chinese-observation"] } }
        : profile),
    }));
    useProfiles.getState().startBoss("ch1-bridge-guardian");
    expect(useProfiles.getState().profiles.find((profile) => profile.id === secondId)?.battleProgress.activeBossId)
      .toBe("ch1-bridge-guardian");
    expect(useProfiles.getState().profiles.find((profile) => profile.id === baseProfile.id)?.battleProgress)
      .toEqual(initialBattleProgress);
  });

  it("falls back to chapter one when a saved chapter has not been unlocked", () => {
    const migrated = migrateProfileState({
      profiles: [{
        ...baseProfile,
        campaignProgress: { ...initialCampaignProgress, activeChapterId: "ch2" },
      }],
      activeProfileId: baseProfile.id,
    });
    expect(migrated.profiles[0]?.campaignProgress.activeChapterId).toBe("ch1");
  });

  it("rejects an exercise whose learning phase has not been unlocked", () => {
    const applyExercise = {
      id: "apply-before-understand",
      objectiveId: "objective-locked",
      subject: "math" as const,
      phase: "apply" as const,
      context: "market",
      prompt: "2 + 2 = ?",
      answer: { kind: "number" as const, accepted: [4] },
      hint: "想一想。",
      explanation: "答案是4。",
    };
    expect(useProfiles.getState().submit(applyExercise, "4")).toBe(false);
    expect(useProfiles.getState().profiles[0]?.record.attempts).toHaveLength(0);
  });

  it("rejects a delayed-review submission before its scheduled due date", () => {
    const now = Date.now();
    const makeExercise = (phase: "understand" | "apply" | "transfer" | "review", context: string) => ({
      id: `review-gate-${phase}`,
      objectiveId: "review-gate-objective",
      subject: "math" as const,
      phase,
      context,
      prompt: "1 + 1 = ?",
      answer: { kind: "number" as const, accepted: [2] },
      hint: "再算一遍。",
      explanation: "答案是2。",
    });
    let record = emptyLearningRecord;
    record = recordAttempt(record, createAttempt(makeExercise("understand", "a"), "2", now));
    record = recordAttempt(record, createAttempt(makeExercise("apply", "b"), "2", now + 1));
    record = recordAttempt(record, createAttempt(makeExercise("transfer", "c"), "2", now + 2));
    useProfiles.setState({
      profiles: [{ ...baseProfile, record }],
      activeProfileId: baseProfile.id,
    });

    expect(useProfiles.getState().submit(makeExercise("review", "d"), "2")).toBe(false);
    expect(useProfiles.getState().profiles[0]?.record.attempts).toHaveLength(3);
  });

  it("isolates campaign progress when switching learners", () => {
    useProfiles.getState().addProfile("第二位学习者");
    const secondId = useProfiles.getState().activeProfileId;
    useProfiles.getState().markCampaignBridgeCrossed();
    useProfiles.getState().briefCampaign();
    useProfiles.getState().collectCampaignClue("village-observation");
    useProfiles.getState().startCampaignQuest("ch1-chinese-observation");
    useProfiles.getState().selectProfile(baseProfile.id);
    expect(useProfiles.getState().profiles.find((p) => p.id === baseProfile.id)?.campaignProgress).toEqual(initialCampaignProgress);
    useProfiles.getState().selectProfile(secondId);
    expect(useProfiles.getState().profiles.find((p) => p.id === secondId)?.campaignProgress.activeQuestId).toBe("ch1-chinese-observation");
  });

  it("keeps active campaign chapter isolated between learners", () => {
    const firstCompleted = {
      ...initialCampaignProgress,
      crossedBridge: true,
      lighthouseBriefed: true,
      completedQuestIds: ["ch1-chinese-observation", "ch1-math-number-tools", "ch1-english-first-contact"],
    };
    useProfiles.setState({
      profiles: [{ ...baseProfile, campaignProgress: firstCompleted }],
      activeProfileId: baseProfile.id,
    });
    useProfiles.getState().activateCampaignChapter("ch2");
    expect(useProfiles.getState().profiles[0]?.campaignProgress.activeChapterId).toBe("ch2");
    useProfiles.getState().addProfile("森林新学员");
    const secondId = useProfiles.getState().activeProfileId;
    expect(useProfiles.getState().profiles.find((profile) => profile.id === secondId)?.campaignProgress.activeChapterId).toBe("ch1");
    useProfiles.getState().selectProfile(baseProfile.id);
    expect(useProfiles.getState().profiles.find((profile) => profile.id === baseProfile.id)?.campaignProgress.activeChapterId).toBe("ch2");
  });

  it("keeps bridge and briefing milestones isolated between learners", () => {
    useProfiles.getState().addProfile("第二位学习者");
    const secondId = useProfiles.getState().activeProfileId;
    useProfiles.getState().markCampaignBridgeCrossed();
    useProfiles.getState().briefCampaign();
    useProfiles.getState().selectProfile(baseProfile.id);
    expect(useProfiles.getState().profiles.find((profile) => profile.id === baseProfile.id)?.campaignProgress)
      .toEqual(initialCampaignProgress);
    useProfiles.getState().selectProfile(secondId);
    expect(useProfiles.getState().profiles.find((profile) => profile.id === secondId)?.campaignProgress)
      .toMatchObject({ crossedBridge: true, lighthouseBriefed: true });
  });

  it("does not complete a campaign quest before its declared learning activity is evidenced", () => {
    useProfiles.getState().markCampaignBridgeCrossed();
    useProfiles.getState().briefCampaign();
    useProfiles.getState().collectCampaignClue("village-observation");
    useProfiles.getState().startCampaignQuest("ch1-chinese-observation");

    useProfiles.getState().completeCampaignQuest("ch1-chinese-observation");
    expect(useProfiles.getState().profiles[0]?.campaignProgress.activeQuestId).toBe("ch1-chinese-observation");
    expect(useProfiles.getState().profiles[0]?.campaignProgress.completedQuestIds).toEqual([]);

    const exercise = {
      id: "chinese-observation-understand",
      objectiveId: "zh5-u1-kp01",
      subject: "chinese" as const,
      phase: "understand" as const,
      context: "village-observation",
      prompt: "观察后记录一个发现。",
      answer: { kind: "number" as const, accepted: [1] },
      hint: "想一想你看到了什么。",
      explanation: "这是一次有效的理解活动证据。",
    };
    expect(useProfiles.getState().submit(exercise, "1")).toBe(true);
    useProfiles.getState().completeCampaignQuest("ch1-chinese-observation");
    expect(useProfiles.getState().profiles[0]?.campaignProgress.activeQuestId).toBeNull();
    expect(useProfiles.getState().profiles[0]?.campaignProgress.completedQuestIds).toContain("ch1-chinese-observation");
  });

  it("resets every learner campaign with the shared world while preserving learning evidence", () => {
    useProfiles.getState().markCampaignBridgeCrossed();
    useProfiles.getState().briefCampaign();
    useProfiles.getState().collectCampaignClue("village-observation");
    useProfiles.getState().startCampaignQuest("ch1-chinese-observation");
    useProfiles.setState((state) => ({
      profiles: state.profiles.map((profile) => profile.id === state.activeProfileId
        ? { ...profile, record: { ...profile.record, attempts: [{
            id: "kept", exerciseId: "e", objectiveId: "o", subject: "math" as const,
            phase: "understand" as const, correct: true, answer: "1", attemptedAt: 1, contextKey: "test",
          }] } }
        : profile),
    }));

    useProfiles.getState().addProfile("第二位学习者");
    const secondId = useProfiles.getState().activeProfileId;
    useProfiles.getState().markCampaignBridgeCrossed();
    useProfiles.getState().briefCampaign();
    useProfiles.getState().collectCampaignClue("village-observation");

    useProfiles.getState().resetAllCampaignProgress();

    for (const profile of useProfiles.getState().profiles) {
      expect(profile.campaignProgress).toEqual(initialCampaignProgress);
    }
    const first = useProfiles.getState().profiles.find((profile) => profile.id === baseProfile.id);
    const second = useProfiles.getState().profiles.find((profile) => profile.id === secondId);
    expect(first?.record.attempts[0]?.id).toBe("kept");
    expect(second?.record).toEqual(emptyLearningRecord);
  });
});