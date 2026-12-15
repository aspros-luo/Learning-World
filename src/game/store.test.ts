import { afterEach, describe, expect, it } from "vitest";
import { useGame } from "./store";
import { BRIDGE_FAR_BANK_X, CITY_SPAWN, FOREST_SPAWN, HERITAGE_SPAWN, TRIAL_SPAWN, SPAWN } from "./sim/world";
import { useProfiles } from "./learning/profiles";
import { initialCampaignProgress } from "./content/campaigns/runtime";

afterEach(() => {
  useGame.persist.clearStorage();
  useProfiles.persist.clearStorage();
  useProfiles.setState({ profiles: [{ id: "learner-default", name: "小小探险家", createdAt: 0, record: { schemaVersion: 1, attempts: [], objectives: {} }, campaignProgress: initialCampaignProgress }], activeProfileId: "learner-default" });
  useGame.setState({
    stage: "none",
    crossedBridge: false,
    lighthouseBriefed: false,
    started: false,
    dialog: null,
    learningOpen: false,
    poetAcademyOpen: false,
    finalTrialOpen: false,
    mathOpen: false,
    paused: false,
    help: false,
    celebrate: false,
    pos: { x: SPAWN.x, z: SPAWN.z, rot: SPAWN.rot },
  });
});

describe("bridge-to-lighthouse runtime handoff", () => {
  it("recovers the briefing when a saved position is across the bridge", () => {
    useGame.setState({
      stage: "solved",
      crossedBridge: false,
      lighthouseBriefed: false,
      pos: { x: BRIDGE_FAR_BANK_X + 0.5, z: 0, rot: 0 },
    });

    useGame.getState().start();

    expect(useGame.getState().started).toBe(true);
    expect(useGame.getState().crossedBridge).toBe(true);
    expect(useProfiles.getState().profiles[0]?.campaignProgress.crossedBridge).toBe(true);
    expect(useGame.getState().dialog).toEqual({ npc: "keeper", line: 0 });
  });

  it("does not infer a crossing while the saved player is still in the village", () => {
    useGame.setState({
      stage: "solved",
      crossedBridge: false,
      lighthouseBriefed: false,
      pos: { x: 0, z: 0, rot: 0 },
    });

    useGame.getState().start();

    expect(useGame.getState().crossedBridge).toBe(false);
    expect(useGame.getState().dialog).toBeNull();
  });

  it("does not replace an already-open conversation during recovery", () => {
    useGame.setState({
      stage: "solved",
      crossedBridge: false,
      lighthouseBriefed: false,
      pos: { x: BRIDGE_FAR_BANK_X + 0.5, z: 0, rot: 0 },
      dialog: { npc: "chief", line: 0 },
    });

    useGame.getState().start();

    expect(useGame.getState().crossedBridge).toBe(true);
    expect(useGame.getState().dialog).toEqual({ npc: "chief", line: 0 });
    expect(useProfiles.getState().profiles[0]?.campaignProgress.lighthouseBriefed).toBe(false);

    useGame.setState({ dialog: null });
    useGame.getState().markCrossed();
    expect(useGame.getState().dialog).toEqual({ npc: "keeper", line: 0 });
  });

  it("gives each learner their own lighthouse briefing even when the shared world is already across the bridge", () => {
    useProfiles.getState().addProfile("第二位学习者");
    const secondId = useProfiles.getState().activeProfileId;
    useGame.setState({
      stage: "solved",
      crossedBridge: true,
      lighthouseBriefed: true,
      pos: { x: BRIDGE_FAR_BANK_X + 0.5, z: 0, rot: 0 },
    });

    useGame.getState().start();
    expect(useGame.getState().dialog).toEqual({ npc: "keeper", line: 0 });
    useGame.getState().dialogAction("briefed");

    const second = useProfiles.getState().profiles.find((profile) => profile.id === secondId);
    const first = useProfiles.getState().profiles.find((profile) => profile.id === "learner-default");
    expect(second?.campaignProgress).toMatchObject({ crossedBridge: true, lighthouseBriefed: true });
    expect(first?.campaignProgress).toEqual(initialCampaignProgress);
  });

  it("does not open the learning studio for an unavailable commission", () => {
    useGame.getState().startCampaignQuest("ch1-chinese-observation");
    expect(useGame.getState().learningOpen).toBe(false);
    expect(useProfiles.getState().profiles[0]?.campaignProgress.activeQuestId).toBeNull();
  });

  it("enters the forest only after the learner has completed all village commissions", () => {
    useProfiles.setState((state) => ({
      profiles: state.profiles.map((profile) => ({
        ...profile,
        campaignProgress: {
          ...profile.campaignProgress,
          crossedBridge: true,
          lighthouseBriefed: true,
          completedQuestIds: ["ch1-chinese-observation", "ch1-math-number-tools", "ch1-english-first-contact"],
        },
      })),
    }));
    const beforeResetNonce = useGame.getState().resetNonce;
    useGame.getState().enterForestExpedition();
    expect(useProfiles.getState().profiles[0]?.campaignProgress.activeChapterId).toBe("ch2");
    expect(useGame.getState().pos).toEqual({ x: FOREST_SPAWN.x, z: FOREST_SPAWN.z, rot: FOREST_SPAWN.rot });
    expect(useGame.getState().resetNonce).toBe(beforeResetNonce + 1);
  });

  it("records the forest pattern clue through the campaign interaction action", () => {
    useProfiles.setState((state) => ({
      profiles: state.profiles.map((profile) => ({
        ...profile,
        campaignProgress: {
          ...profile.campaignProgress,
          crossedBridge: true,
          lighthouseBriefed: true,
          activeChapterId: "ch2",
          completedQuestIds: ["ch1-chinese-observation", "ch1-math-number-tools", "ch1-english-first-contact", "ch2-chinese-reading"],
        },
      })),
    }));
    useGame.getState().dialogAction("recordForestPattern");
    expect(useProfiles.getState().profiles[0]?.campaignProgress.collectedClueIds).toContain("forest-pattern-observation");
  });

  it("starts the forest archivist commission through the shared learning studio", () => {
    useProfiles.setState((state) => ({
      profiles: state.profiles.map((profile) => ({
        ...profile,
        campaignProgress: {
          ...profile.campaignProgress,
          crossedBridge: true,
          lighthouseBriefed: true,
          activeChapterId: "ch2",
          completedQuestIds: ["ch1-chinese-observation", "ch1-math-number-tools", "ch1-english-first-contact"],
        },
      })),
    }));
    useGame.getState().dialogAction("startForestChineseQuest");
    expect(useProfiles.getState().profiles[0]?.campaignProgress.activeQuestId).toBe("ch2-chinese-reading");
    expect(useGame.getState()).toMatchObject({ learningOpen: true, dialog: null });
  });

  it("keeps the learning session active until the learner closes the studio", () => {
    useGame.getState().setLearningOpen(true);
    expect(useGame.getState().learningOpen).toBe(true);
    useGame.getState().setLearningOpen(false);
    expect(useGame.getState().learningOpen).toBe(false);
  });

  it("closes the learning studio before toggling the pause menu", () => {
    useGame.getState().setLearningOpen(true);
    useGame.getState().closeTop();
    expect(useGame.getState().learningOpen).toBe(false);
    expect(useGame.getState().paused).toBe(false);
  });

  it("does not enter the forest when the first chapter is incomplete", () => {
    useGame.getState().enterForestExpedition();
    expect(useProfiles.getState().profiles[0]?.campaignProgress.activeChapterId).toBe("ch1");
    expect(useGame.getState().pos).toEqual({ x: SPAWN.x, z: SPAWN.z, rot: SPAWN.rot });
  });

  it("enters wisdom city only after all forest commissions are complete", () => {
    const forestComplete = {
      ...initialCampaignProgress,
      crossedBridge: true,
      lighthouseBriefed: true,
      activeChapterId: "ch2",
      completedQuestIds: [
        "ch1-chinese-observation", "ch1-math-number-tools", "ch1-english-first-contact",
        "ch2-chinese-reading", "ch2-math-patterns", "ch2-english-world",
      ],
    };
    useProfiles.setState((state) => ({
      profiles: state.profiles.map((profile) => ({ ...profile, campaignProgress: forestComplete })),
    }));
    const nonce = useGame.getState().resetNonce;
    useGame.setState({ dialog: { npc: "forest-scout", line: 0 } });
    useGame.getState().dialogAction("enterCity");
    expect(useProfiles.getState().profiles[0]?.campaignProgress.activeChapterId).toBe("ch3");
    expect(useGame.getState().pos).toEqual({ x: CITY_SPAWN.x, z: CITY_SPAWN.z, rot: CITY_SPAWN.rot });
    expect(useGame.getState().resetNonce).toBe(nonce + 1);
  });

  it("enters the heritage chapter from the completed city dialogue", () => {
    const cityComplete = {
      ...initialCampaignProgress,
      crossedBridge: true,
      lighthouseBriefed: true,
      activeChapterId: "ch3",
      completedQuestIds: [
        "ch1-chinese-observation", "ch1-math-number-tools", "ch1-english-first-contact",
        "ch2-chinese-reading", "ch2-math-patterns", "ch2-english-world",
        "ch3-chinese-expression", "ch3-math-modeling", "ch3-english-cooperation",
      ],
    };
    useProfiles.setState((state) => ({
      profiles: state.profiles.map((profile) => ({ ...profile, campaignProgress: cityComplete })),
    }));
    const nonce = useGame.getState().resetNonce;
    useGame.setState({ dialog: { npc: "city-ambassador", line: 0 } });
    useGame.getState().dialogAction("enterHeritage");
    expect(useProfiles.getState().profiles[0]?.campaignProgress.activeChapterId).toBe("ch4");
    expect(useGame.getState().pos).toEqual({ x: HERITAGE_SPAWN.x, z: HERITAGE_SPAWN.z, rot: HERITAGE_SPAWN.rot });
    expect(useGame.getState().resetNonce).toBe(nonce + 1);
  });

  it("records the heritage inscription clue through its guarded dialogue action", () => {
    const heritageProgress = {
      ...initialCampaignProgress,
      crossedBridge: true,
      lighthouseBriefed: true,
      activeChapterId: "ch4",
      completedQuestIds: [
        "ch1-chinese-observation", "ch1-math-number-tools", "ch1-english-first-contact",
        "ch2-chinese-reading", "ch2-math-patterns", "ch2-english-world",
        "ch3-chinese-expression", "ch3-math-modeling", "ch3-english-cooperation",
        "ch4-poetry-academy",
      ],
    };
    useProfiles.setState((state) => ({
      profiles: state.profiles.map((profile) => ({ ...profile, campaignProgress: heritageProgress })),
    }));
    useGame.setState({ dialog: { npc: "heritage-inscription", line: 0 } });
    useGame.getState().dialogAction("recordHeritageInscription");
    expect(useProfiles.getState().profiles[0]?.campaignProgress.collectedClueIds).toContain("heritage-inscription-observation");
    expect(useGame.getState().dialog).toBeNull();
  });

  it("records the city blueprint clue through its guarded dialogue action", () => {
    const cityProgress = {
      ...initialCampaignProgress,
      crossedBridge: true,
      lighthouseBriefed: true,
      activeChapterId: "ch3",
      completedQuestIds: [
        "ch1-chinese-observation", "ch1-math-number-tools", "ch1-english-first-contact",
        "ch2-chinese-reading", "ch2-math-patterns", "ch2-english-world",
        "ch3-chinese-expression",
      ],
    };
    useProfiles.setState((state) => ({
      profiles: state.profiles.map((profile) => ({ ...profile, campaignProgress: cityProgress })),
    }));
    useGame.setState({ dialog: { npc: "city-blueprint-board", line: 0 } });
    useGame.getState().dialogAction("recordCityBlueprint");
    expect(useProfiles.getState().profiles[0]?.campaignProgress.collectedClueIds).toContain("city-blueprint-observation");
    expect(useGame.getState().dialog).toBeNull();
  });

  it("opens and completes the integrated final trial only after all three subject commissions", () => {
    const twoCommissions = {
      ...initialCampaignProgress,
      activeChapterId: "ch5",
      completedQuestIds: [
        "ch1-chinese-observation", "ch1-math-number-tools", "ch1-english-first-contact",
        "ch2-chinese-reading", "ch2-math-patterns", "ch2-english-world",
        "ch3-chinese-expression", "ch3-math-modeling", "ch3-english-cooperation",
        "ch4-poetry-academy", "ch4-math-data", "ch4-english-culture",
        "ch5-chinese-synthesis", "ch5-math-synthesis",
      ],
    };
    useProfiles.setState((state) => ({
      profiles: state.profiles.map((profile) => ({ ...profile, campaignProgress: twoCommissions })),
    }));
    useGame.getState().startFinalTrial();
    expect(useGame.getState().finalTrialOpen).toBe(false);

    const allCommissions = {
      ...twoCommissions,
      completedQuestIds: [...twoCommissions.completedQuestIds, "ch5-english-synthesis"],
    };
    useProfiles.setState((state) => ({
      profiles: state.profiles.map((profile) => ({ ...profile, campaignProgress: allCommissions })),
    }));
    useGame.getState().startFinalTrial();
    expect(useGame.getState().finalTrialOpen).toBe(true);
    useGame.getState().completeFinalTrial();
    expect(useGame.getState().finalTrialOpen).toBe(false);
    expect(useProfiles.getState().profiles[0]?.campaignProgress.finalTrialCompleted).toBe(true);
    expect(useProfiles.getState().profiles[0]?.campaignProgress.completedQuestIds).toContain("ch5-final-mastery");
  });

  it("does not record a bridge crossing before the bridge is repaired", () => {
    useGame.setState({ stage: "accepted" });
    useGame.getState().markCrossed();
    expect(useProfiles.getState().profiles[0]?.campaignProgress.crossedBridge).toBe(false);
    expect(useGame.getState().dialog).toBeNull();
  });

  it("resets the shared world and every learner campaign but preserves learning records", () => {
    useProfiles.getState().markCampaignBridgeCrossed();
    useProfiles.getState().briefCampaign();
    useProfiles.getState().addProfile("第二位学习者");
    const secondId = useProfiles.getState().activeProfileId;
    useProfiles.getState().markCampaignBridgeCrossed();
    useProfiles.getState().briefCampaign();

    useProfiles.setState((state) => ({
      profiles: state.profiles.map((profile) => ({
        ...profile,
        record: {
          ...profile.record,
          attempts: [{
            id: `preserved-${profile.id}`, exerciseId: "exercise", objectiveId: "objective",
            subject: "math" as const, phase: "understand" as const, correct: true,
            answer: "1", attemptedAt: 1, contextKey: "test",
          }],
        },
      })),
    }));
    useGame.setState({ stage: "solved", xp: 80, coins: 30, pos: { x: 20, z: 0, rot: 0 } });
    useGame.getState().resetSave();

    expect(useGame.getState()).toMatchObject({ stage: "none", xp: 0, coins: 0 });
    for (const profile of useProfiles.getState().profiles) {
      expect(profile.campaignProgress).toEqual(initialCampaignProgress);
      expect(profile.record.attempts[0]?.id).toBe(`preserved-${profile.id}`);
    }
    expect(useProfiles.getState().activeProfileId).toBe(secondId);
  });

  it("enters the final trial only after the heritage chapter is complete", () => {
    const completed = {
      ...initialCampaignProgress,
      activeChapterId: "ch4",
      crossedBridge: true,
      lighthouseBriefed: true,
      completedQuestIds: [
        "ch1-chinese-observation", "ch1-math-number-tools", "ch1-english-first-contact",
        "ch2-chinese-reading", "ch2-math-patterns", "ch2-english-world",
        "ch3-chinese-expression", "ch3-math-modeling", "ch3-english-cooperation",
        "ch4-poetry-academy", "ch4-math-data", "ch4-english-culture",
      ],
    };
    useProfiles.setState((state) => ({
      profiles: state.profiles.map((profile) => ({ ...profile, campaignProgress: completed })),
    }));
    const nonce = useGame.getState().resetNonce;
    useGame.getState().dialogAction("enterFinalTrial");
    expect(useProfiles.getState().profiles[0]?.campaignProgress.activeChapterId).toBe("ch5");
    expect(useGame.getState().pos).toEqual({ x: TRIAL_SPAWN.x, z: TRIAL_SPAWN.z, rot: TRIAL_SPAWN.rot });
    expect(useGame.getState().resetNonce).toBe(nonce + 1);
  });

  it("opens and completes the final challenge only after all three final commissions", () => {
    const incomplete = { ...initialCampaignProgress, activeChapterId: "ch5" };
    useProfiles.setState((state) => ({
      profiles: state.profiles.map((profile) => ({ ...profile, campaignProgress: incomplete })),
    }));
    useGame.getState().startFinalTrial();
    expect(useGame.getState().finalTrialOpen).toBe(false);

    const complete = {
      ...incomplete,
      completedQuestIds: ["ch5-chinese-synthesis", "ch5-math-synthesis", "ch5-english-synthesis"],
    };
    useProfiles.setState((state) => ({
      profiles: state.profiles.map((profile) => ({ ...profile, campaignProgress: complete })),
    }));
    useGame.getState().startFinalTrial();
    expect(useGame.getState().finalTrialOpen).toBe(true);
    useGame.getState().completeFinalTrial();
    expect(useGame.getState().finalTrialOpen).toBe(false);
    expect(useProfiles.getState().profiles[0]?.campaignProgress.finalTrialCompleted).toBe(true);
  });

  it("opens the keeper briefing on the live bridge-crossing event", () => {
    useGame.setState({
      stage: "solved",
      crossedBridge: false,
      lighthouseBriefed: false,
    });

    useGame.getState().markCrossed();

    expect(useGame.getState().crossedBridge).toBe(true);
    expect(useGame.getState().dialog).toEqual({ npc: "keeper", line: 0 });
  });
});
