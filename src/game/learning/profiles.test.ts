import { afterEach, describe, expect, it } from "vitest";
import { emptyLearningRecord } from "./engine";
import { migrateProfileState, useProfiles } from "./profiles";
import { initialCampaignProgress } from "../content/campaigns/runtime";

const baseProfile = {
  id: "learner-default",
  name: "小小探险家",
  createdAt: 0,
  record: emptyLearningRecord,
  campaignProgress: initialCampaignProgress,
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

  it("resets only the active learner campaign progress, not learning evidence", () => {
    useProfiles.getState().markCampaignBridgeCrossed();
    useProfiles.getState().briefCampaign();
    useProfiles.getState().collectCampaignClue("village-observation");
    useProfiles.getState().startCampaignQuest("ch1-chinese-observation");
    useProfiles.getState().completeCampaignQuest("ch1-chinese-observation");
    useProfiles.getState().collectCampaignClue("supply-manifest");
    useProfiles.getState().startCampaignQuest("ch1-math-number-tools");
    useProfiles.getState().completeCampaignQuest("ch1-math-number-tools");
    useProfiles.setState((state) => ({
      profiles: state.profiles.map((profile) => profile.id === state.activeProfileId
        ? { ...profile, record: { ...profile.record, attempts: [{
            id: "kept", exerciseId: "e", objectiveId: "o", subject: "math" as const,
            phase: "understand" as const, correct: true, answer: "1", attemptedAt: 1, contextKey: "test",
          }] } }
        : profile),
    }));
    useProfiles.getState().resetCampaignProgress();
    const profile = useProfiles.getState().profiles.find((p) => p.id === baseProfile.id);
    expect(profile?.campaignProgress).toEqual(initialCampaignProgress);
    expect(profile?.record.attempts[0]?.id).toBe("kept");
  });
});