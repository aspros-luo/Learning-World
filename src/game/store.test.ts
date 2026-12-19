import { afterEach, describe, expect, it } from "vitest";
import { migrateGameSave, useGame } from "./store";
import { BRIDGE_FAR_BANK_X, CITY_COLOSSUS_ARENA, FOREST_SPAWN, HERITAGE_ECHO_ARENA, SPAWN, TRIAL_NPCS, SECOND_SEMESTER_SPAWNS, SECOND_SEMESTER_BOSS_ARENAS } from "./sim/world";
import { getProfileWorldProgress, initialLearnerTutorialProgress, useProfiles } from "./learning/profiles";
import { getCampaignQuestsForChapter, initialCampaignProgress, isFirstChapterComplete } from "./content/campaigns/runtime";
import { initialBattleProgress } from "./battle/system";
import { emptyLearningRecord } from "./learning/engine";

const CH1_QUEST_IDS = ["ch1-math-number-tools", "ch1-chinese-observation", "ch1-village-charter", "ch1-festival-story", "ch1-chinese-reconstruction-report", "ch1-english-first-contact", "ch1-english-caravan-reply", "ch1-market-reconstruction", "ch1-festival-plan", "ch1-math-festival-audit"];

afterEach(() => {
  useGame.persist.clearStorage();
  useProfiles.persist.clearStorage();
  useProfiles.setState({
    profiles: [{ id: "learner-default", name: "小小探险家", createdAt: 0, record: emptyLearningRecord, campaignProgress: initialCampaignProgress, battleProgress: initialBattleProgress }],
    activeProfileId: "learner-default",
  });
  useGame.setState({
    stage: "none", xp: 0, coins: 0, rewardClaimed: false, wrongAttempts: 0, crossedBridge: false, claimedBossRewardKeys: [], started: false, dialog: null,
    learningOpen: false, poetAcademyOpen: false, mathOpen: false,
    paused: false, help: false, celebrate: false, pos: { x: SPAWN.x, z: SPAWN.z, rot: SPAWN.rot },
  });
});

describe("village campaign flow", () => {
  it("migrates the old device save into the active learner's bridge tutorial state", () => {
    const migrated = migrateGameSave({
      stage: "solved",
      xp: 20,
      coins: 10,
      rewardClaimed: true,
      crossedBridge: true,
      wrongAttempts: 2,
    }, 2);

    expect(migrated).toMatchObject({ stage: "solved", xp: 20, coins: 10, rewardClaimed: true, crossedBridge: true });
    expect(useProfiles.getState().profiles[0]?.campaignProgress.crossedBridge).toBe(true);
    expect(useProfiles.getState().profiles[0]?.tutorialProgress)
      .toMatchObject({ stage: "solved", crossedBridge: true, wrongAttempts: 2 });
  });

  it("recovers malformed world save fields to safe values", () => {
    const migrated = migrateGameSave({
      stage: "corrupted",
      xp: -8,
      coins: Number.POSITIVE_INFINITY,
      rewardClaimed: "yes",
      crossedBridge: false,
      wrongAttempts: -2,
      pos: { x: Number.NaN, z: 9999, rot: Number.POSITIVE_INFINITY },
    }, 3);
    expect(migrated.stage).toBe("none");
    expect(migrated.xp).toBe(0);
    expect(migrated.coins).toBe(0);
    expect(migrated.rewardClaimed).toBe(false);
    expect(migrated.wrongAttempts).toBe(0);
    expect(migrated.pos).toEqual({ x: SPAWN.x, z: SPAWN.z, rot: SPAWN.rot });
  });

  it("normalizes persisted Boss reward claim keys", () => {
    const migrated = migrateGameSave({
      xp: 10,
      coins: 5,
      claimedBossRewardKeys: [
        "learner-one:ch1-bridge-guardian",
        "learner-one:ch1-bridge-guardian",
        "invalid-key",
        12,
      ],
    }, 4);
    expect(migrated.claimedBossRewardKeys).toEqual(["learner-one:ch1-bridge-guardian"]);
  });

  it("credits shared device currency once per learner and Boss", () => {
    useGame.getState().claimBossReward("learner-one", "ch1-bridge-guardian", 80, 35);
    expect(useGame.getState()).toMatchObject({
      xp: 80,
      coins: 35,
      claimedBossRewardKeys: ["learner-one:ch1-bridge-guardian"],
    });

    useGame.getState().claimBossReward("learner-one", "ch1-bridge-guardian", 80, 35);
    expect(useGame.getState()).toMatchObject({ xp: 80, coins: 35 });

    useGame.getState().claimBossReward("learner-two", "ch1-bridge-guardian", 80, 35);
    expect(useGame.getState()).toMatchObject({ xp: 160, coins: 70 });
  });

  it("does not overwrite a learner's newer tutorial state during legacy migration", () => {
    useProfiles.getState().setTutorialStage("clue");
    migrateGameSave({ stage: "solved", crossedBridge: true, wrongAttempts: 1 }, 2);
    expect(getProfileWorldProgress(useProfiles.getState().profiles[0])).toMatchObject({
      stage: "clue", crossedBridge: false, wrongAttempts: 0,
    });
  });

  it("isolates the repaired bridge stage while keeping rewards shared by the device", () => {
    useProfiles.getState().setTutorialStage("clue");
    useGame.setState({ stage: "clue" });
    useGame.getState().submitAnswer("4");

    const firstProfile = useProfiles.getState().profiles[0]!;
    expect(firstProfile.tutorialProgress).toMatchObject({
      stage: "solved", crossedBridge: false, wrongAttempts: 0,
    });
    expect(useGame.getState()).toMatchObject({ xp: 20, coins: 10, rewardClaimed: true });

    useProfiles.getState().addProfile("第二位学习者");
    const secondId = useProfiles.getState().activeProfileId;
    const secondProfile = useProfiles.getState().profiles.find((profile) => profile.id === secondId);
    expect(getProfileWorldProgress(secondProfile)).toEqual(initialLearnerTutorialProgress);
    expect(useGame.getState()).toMatchObject({ xp: 20, coins: 10, rewardClaimed: true });

    useProfiles.getState().setTutorialStage("clue");
    useGame.setState({ stage: "clue" });
    useGame.getState().submitAnswer("4");
    expect(getProfileWorldProgress(useProfiles.getState().profiles.find((profile) => profile.id === secondId)))
      .toMatchObject({ stage: "solved", crossedBridge: false });
    expect(useGame.getState()).toMatchObject({ xp: 20, coins: 10, rewardClaimed: true });
  });

  it("recovers a bridge crossing from a saved position without opening a lighthouse dialog", () => {
    useGame.setState({ stage: "solved", crossedBridge: false, pos: { x: BRIDGE_FAR_BANK_X + 0.5, z: 0, rot: 0 } });
    useGame.getState().start();
    expect(useGame.getState().started).toBe(true);
    expect(useGame.getState().crossedBridge).toBe(true);
    expect(useProfiles.getState().profiles[0]?.campaignProgress.crossedBridge).toBe(true);
    expect(useGame.getState().dialog).toBeNull();
  });

  it("does not infer a bridge crossing while the saved player remains in the village", () => {
    useGame.setState({ stage: "solved", pos: { x: 0, z: 0, rot: 0 } });
    useGame.getState().start();
    expect(useGame.getState().crossedBridge).toBe(false);
    expect(useGame.getState().dialog).toBeNull();
  });

  it("starts only the next village lesson and opens the shared learning studio", () => {
    useProfiles.getState().markCampaignBridgeCrossed();
    useGame.getState().startCampaignQuest("ch1-chinese-observation");
    expect(useGame.getState().learningOpen).toBe(false);
    useGame.getState().startCampaignQuest("ch1-math-number-tools");
    expect(useGame.getState().learningOpen).toBe(true);
    expect(useProfiles.getState().profiles[0]?.campaignProgress.activeQuestId).toBe("ch1-math-number-tools");
  });

  it("does not allow a commission to start during a Boss encounter", () => {
    useProfiles.setState((state) => ({
      profiles: state.profiles.map((profile) => ({
        ...profile,
        campaignProgress: { ...profile.campaignProgress, crossedBridge: true, completedQuestIds: CH1_QUEST_IDS },
        battleProgress: { ...profile.battleProgress, activeBossId: "ch1-bridge-guardian", bossHealth: 90 },
      })),
    }));
    useGame.getState().startCampaignQuest("ch1-math-number-tools");
    expect(useGame.getState().learningOpen).toBe(false);
    expect(useProfiles.getState().profiles[0]?.campaignProgress.activeQuestId).toBeNull();
  });

  it("advances to the next chapter only after all lessons and a Boss victory", () => {
    useProfiles.setState((state) => ({
      profiles: state.profiles.map((profile) => ({
        ...profile,
        campaignProgress: { ...profile.campaignProgress, crossedBridge: true, completedQuestIds: CH1_QUEST_IDS },
      })),
    }));
    useGame.getState().advanceToNextChapter();
    expect(useProfiles.getState().profiles[0]?.campaignProgress.activeChapterId).toBe("ch1");
    useProfiles.setState((state) => ({
      profiles: state.profiles.map((profile) => ({
        ...profile, campaignProgress: { ...profile.campaignProgress, bossClearedChapterIds: ["ch1"] },
      })),
    }));
    useGame.getState().advanceToNextChapter();
    expect(useProfiles.getState().profiles[0]?.campaignProgress.activeChapterId).toBe("ch2");
    expect(useGame.getState().pos).toMatchObject({ x: FOREST_SPAWN.x, z: FOREST_SPAWN.z });
  });

  it("starts the City Colossus only after the player reaches its arena", () => {
    const previousQuestIds = ["ch1", "ch2"].flatMap((chapterId) =>
      getCampaignQuestsForChapter(chapterId).map((quest) => quest.id),
    );
    const cityQuestIds = getCampaignQuestsForChapter("ch3").map((quest) => quest.id);
    useProfiles.setState((state) => ({
      profiles: state.profiles.map((profile) => ({
        ...profile,
        campaignProgress: {
          ...profile.campaignProgress,
          activeChapterId: "ch3",
          completedQuestIds: [...previousQuestIds, ...cityQuestIds],
          bossClearedChapterIds: ["ch1", "ch2"],
        },
      })),
    }));
    useGame.setState({ pos: { x: -18, z: 0, rot: 0 }, learningOpen: false });
    useGame.getState().startCampaignBoss("ch3-city-colossus");
    expect(useProfiles.getState().profiles[0]?.battleProgress.activeBossId).toBeNull();
    expect(useGame.getState().learningOpen).toBe(false);

    useGame.setState({ pos: { x: CITY_COLOSSUS_ARENA.x - 2.2, z: CITY_COLOSSUS_ARENA.z, rot: 0 } });
    useGame.getState().startCampaignBoss("ch3-city-colossus");
    expect(useProfiles.getState().profiles[0]?.battleProgress.activeBossId).toBe("ch3-city-colossus");
    expect(useGame.getState().learningOpen).toBe(true);
  });

  it("blocks alternate Boss starts after the current chapter is already cleared", () => {
    const previousQuestIds = ["ch1", "ch2"].flatMap((chapterId) =>
      getCampaignQuestsForChapter(chapterId).map((quest) => quest.id),
    );
    const cityQuestIds = getCampaignQuestsForChapter("ch3").map((quest) => quest.id);
    useProfiles.setState((state) => ({
      profiles: state.profiles.map((profile) => ({
        ...profile,
        campaignProgress: {
          ...profile.campaignProgress,
          activeChapterId: "ch3",
          completedQuestIds: [...previousQuestIds, ...cityQuestIds],
          bossClearedChapterIds: ["ch1", "ch2", "ch3"],
        },
        battleProgress: { ...profile.battleProgress, defeatedBossIds: ["ch3-city-colossus"] },
      })),
    }));
    useGame.setState({ pos: { x: CITY_COLOSSUS_ARENA.x, z: CITY_COLOSSUS_ARENA.z, rot: 0 }, learningOpen: false });
    useGame.getState().startCampaignBoss("ch3-city-colossus-advanced");
    expect(useProfiles.getState().profiles[0]?.battleProgress.activeBossId).toBeNull();
    expect(useGame.getState().learningOpen).toBe(false);
  });

  it("collects later chapter clues without a lighthouse briefing prerequisite", () => {
    useProfiles.setState((state) => ({
      profiles: state.profiles.map((profile) => ({
        ...profile,
        campaignProgress: {
          ...profile.campaignProgress, activeChapterId: "ch2", bossClearedChapterIds: ["ch1"],
          completedQuestIds: [...CH1_QUEST_IDS, "ch2-archive-search"],
        },
      })),
    }));
    useGame.getState().collectCampaignClue("forest-pattern-observation");
    expect(useProfiles.getState().profiles[0]?.campaignProgress.collectedClueIds).toContain("forest-pattern-observation");
  });

  it("prevents Escape and programmatic pause from freezing an active Boss", () => {
    useProfiles.setState((state) => ({
      profiles: state.profiles.map((profile) => ({
        ...profile,
        battleProgress: { ...profile.battleProgress, activeBossId: "ch1-bridge-guardian", bossHealth: 90 },
      })),
    }));
    useGame.setState({ started: true, learningOpen: true, paused: false });
    useGame.getState().closeTop();
    expect(useGame.getState().learningOpen).toBe(false);
    expect(useGame.getState().paused).toBe(false);

    useGame.getState().setPaused(true);
    expect(useGame.getState().paused).toBe(false);
    useGame.getState().closeTop();
    expect(useGame.getState().paused).toBe(false);
  });

  it("closes the learning studio before toggling pause", () => {
    useGame.setState({ learningOpen: true });
    useGame.getState().closeTop();
    expect(useGame.getState().learningOpen).toBe(false);
    expect(useGame.getState().paused).toBe(false);
  });

  it("marks the chapter complete only when a chapter Boss is defeated", () => {
    useProfiles.setState((state) => ({
      profiles: state.profiles.map((profile) => ({
        ...profile, campaignProgress: { ...profile.campaignProgress, crossedBridge: true, completedQuestIds: CH1_QUEST_IDS },
      })),
    }));
    expect(isFirstChapterComplete(useProfiles.getState().profiles[0]!.campaignProgress)).toBe(false);
    useProfiles.setState((state) => ({
      profiles: state.profiles.map((profile) => ({
        ...profile, campaignProgress: { ...profile.campaignProgress, bossClearedChapterIds: ["ch1"] },
      })),
    }));
    expect(isFirstChapterComplete(useProfiles.getState().profiles[0]!.campaignProgress)).toBe(true);
  });
  
  it("requires arrival at the Heritage and Relay Trial arenas before starting their Bosses", () => {
    const ch4QuestIds = getCampaignQuestsForChapter("ch4").map((quest) => quest.id);
    useProfiles.setState((state) => ({
      profiles: state.profiles.map((profile) => ({
        ...profile,
        campaignProgress: { ...profile.campaignProgress, activeChapterId: "ch4", completedQuestIds: ch4QuestIds },
      })),
    }));
    useGame.setState({ pos: { x: -18, z: 0, rot: 0 }, learningOpen: false });
    useGame.getState().startCampaignBoss("ch4-echo-keeper");
    expect(useProfiles.getState().profiles[0]?.battleProgress.activeBossId).toBeNull();
    expect(useGame.getState().learningOpen).toBe(false);
    useGame.setState({ pos: { x: HERITAGE_ECHO_ARENA.x - 2.2, z: HERITAGE_ECHO_ARENA.z, rot: 0 } });
    useGame.getState().startCampaignBoss("ch4-echo-keeper");
    expect(useProfiles.getState().profiles[0]?.battleProgress.activeBossId).toBe("ch4-echo-keeper");
    expect(useGame.getState().learningOpen).toBe(true);

    useProfiles.getState().abandonBoss();
    const ch5QuestIds = getCampaignQuestsForChapter("ch5").map((quest) => quest.id);
    useProfiles.setState((state) => ({
      profiles: state.profiles.map((profile) => ({
        ...profile,
        campaignProgress: { ...profile.campaignProgress, activeChapterId: "ch5", completedQuestIds: ch5QuestIds },
      })),
    }));
    useGame.setState({ pos: { x: -18, z: 0, rot: 0 }, learningOpen: false });
    useGame.getState().startCampaignBoss("ch5-signal-sentinel");
    expect(useProfiles.getState().profiles[0]?.battleProgress.activeBossId).toBeNull();
    expect(useGame.getState().learningOpen).toBe(false);
    useGame.setState({ pos: { x: TRIAL_NPCS["star-guardian"].x - 2.2, z: TRIAL_NPCS["star-guardian"].z, rot: 0 } });
    useGame.getState().startCampaignBoss("ch5-signal-sentinel");
    expect(useProfiles.getState().profiles[0]?.battleProgress.activeBossId).toBe("ch5-signal-sentinel");
    expect(useGame.getState().learningOpen).toBe(true);
  });
});

describe("second-semester chapter transitions", () => {
  it("moves from the midyear trial into the archive valley and then the workshop", () => {
    const prior = ["ch1", "ch2", "ch3", "ch4"];
    const completedBeforeCh6 = [...prior, "ch5"].flatMap(id => getCampaignQuestsForChapter(id).map(q => q.id));
    useProfiles.setState(state => ({
      profiles: state.profiles.map(profile => ({
        ...profile,
        campaignProgress: { ...profile.campaignProgress, activeChapterId: "ch5", completedQuestIds: completedBeforeCh6, bossClearedChapterIds: prior },
      })),
    }));
    useGame.getState().advanceToNextChapter();
    expect(useProfiles.getState().profiles[0]?.campaignProgress.activeChapterId).toBe("ch5");
    useProfiles.setState(state => ({
      profiles: state.profiles.map(profile => ({
        ...profile,
        campaignProgress: { ...profile.campaignProgress, bossClearedChapterIds: [...prior, "ch5"] },
      })),
    }));
    useGame.getState().advanceToNextChapter();
    expect(useProfiles.getState().profiles[0]?.campaignProgress.activeChapterId).toBe("ch6");
    expect(useGame.getState().pos).toMatchObject({ x: SECOND_SEMESTER_SPAWNS.ch6.x, z: SECOND_SEMESTER_SPAWNS.ch6.z });

    const ch6Ids = getCampaignQuestsForChapter("ch6").map(q => q.id);
    useProfiles.setState(state => ({
      profiles: state.profiles.map(profile => ({
        ...profile,
        campaignProgress: { ...profile.campaignProgress, completedQuestIds: [...profile.campaignProgress.completedQuestIds, ...ch6Ids], bossClearedChapterIds: [...prior, "ch5", "ch6"] },
      })),
    }));
    useGame.getState().advanceToNextChapter();
    expect(useProfiles.getState().profiles[0]?.campaignProgress.activeChapterId).toBe("ch7");
    expect(useGame.getState().pos).toMatchObject({ x: SECOND_SEMESTER_SPAWNS.ch7.x, z: SECOND_SEMESTER_SPAWNS.ch7.z });
  });
});

describe("full-year final guardian", () => {
  it("stays locked until every chapter commission is complete and appears in the chapter eight arena", () => {
    useProfiles.getState().abandonBoss();
    const chapterIds = ["ch1", "ch2", "ch3", "ch4", "ch5", "ch6", "ch7", "ch8"];
    const allQuestIds = chapterIds.flatMap(id => getCampaignQuestsForChapter(id).map(q => q.id));
    const arena = SECOND_SEMESTER_BOSS_ARENAS.ch8;
    useProfiles.setState(state => ({
      profiles: state.profiles.map(profile => ({
        ...profile,
        campaignProgress: {
          ...profile.campaignProgress,
          activeChapterId: "ch8",
          completedQuestIds: allQuestIds.slice(0, -1),
          bossClearedChapterIds: chapterIds.slice(0, -1),
        },
      })),
    }));
    useGame.setState({ pos: { x: arena.x - 2.2, z: arena.z, rot: 0 }, learningOpen: false });
    useGame.getState().startCampaignBoss("grade5-final-guardian");
    expect(useProfiles.getState().profiles[0]?.battleProgress.activeBossId).toBeNull();

    useProfiles.setState(state => ({
      profiles: state.profiles.map(profile => ({
        ...profile,
        campaignProgress: { ...profile.campaignProgress, completedQuestIds: allQuestIds },
      })),
    }));
    useGame.getState().startCampaignBoss("grade5-final-guardian");
    expect(useProfiles.getState().profiles[0]?.battleProgress.activeBossId).toBe("grade5-final-guardian");
    expect(useGame.getState().learningOpen).toBe(true);
  });
  it("advances from Chapter 7 into the final Chapter 8 world after the workshop Boss is cleared", () => {
    const previousChapterIds = ["ch1", "ch2", "ch3", "ch4", "ch5", "ch6"];
    const completedQuestIds = [...previousChapterIds, "ch7"].flatMap((chapterId) =>
      getCampaignQuestsForChapter(chapterId).map((quest) => quest.id),
    );
    useProfiles.setState((state) => ({
      profiles: state.profiles.map((profile) => ({
        ...profile,
        campaignProgress: {
          ...profile.campaignProgress,
          activeChapterId: "ch7",
          completedQuestIds,
          bossClearedChapterIds: [...previousChapterIds, "ch7"],
        },
      })),
    }));

    useGame.getState().advanceToNextChapter();

    expect(useProfiles.getState().profiles[0]?.campaignProgress.activeChapterId).toBe("ch8");
    expect(useGame.getState().pos).toMatchObject({
      x: SECOND_SEMESTER_SPAWNS.ch8.x,
      z: SECOND_SEMESTER_SPAWNS.ch8.z,
    });
  });
});
