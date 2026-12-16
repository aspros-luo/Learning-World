import { describe, expect, it } from "vitest";
import {
  collectCampaignClue, completeQuest, getCampaignQuests, getCampaignQuestsForChapter, initialCampaignProgress, isCampaignClueAvailable, markCampaignBossDefeated, startQuest,
} from "../content/campaigns/runtime";
import { initialProgress } from "./quest";
import { getQuestWaypoint, isWithinChapterBossArenaReach, isWithinCityColossusReach } from "./navigation";
import { CITY_COLOSSUS_ARENA, CITY_NPCS, FOREST_GUARDIAN, FOREST_NPCS, HERITAGE_ECHO_ARENA, NPCS, STORM_ALTAR_APPROACH, TRIAL_NPCS } from "./world";

describe("guided campaign navigation", () => {
  it("guides a new player through the bridge repair opening", () => {
    expect(getQuestWaypoint(initialProgress, initialCampaignProgress)).toMatchObject(NPCS.chief);
    expect(getQuestWaypoint({ ...initialProgress, stage: "accepted" }, initialCampaignProgress)).toMatchObject(NPCS.librarian);
    expect(getQuestWaypoint({ ...initialProgress, stage: "solved" }, initialCampaignProgress))
      .toMatchObject({ x: expect.any(Number), z: 0, label: "走过修好的小桥" });
  });

  it("routes all ten village lessons in one linear chain without clue-site detours", () => {
    const solved = { ...initialProgress, stage: "solved" as const };
    let campaign = { ...initialCampaignProgress, crossedBridge: true };
    const quests = getCampaignQuests();
    expect(getQuestWaypoint(solved, campaign)).toMatchObject({ ...NPCS.carpenter, label: "找木匠：修桥验收：算清木料" });
    for (const quest of quests) {
      expect(getQuestWaypoint(solved, campaign)?.label).toContain(quest.title);
      campaign = startQuest(campaign, quest.id);
      expect(getQuestWaypoint(solved, campaign)).toBeNull();
      campaign = completeQuest(campaign, quest.id);
    }
    expect(getQuestWaypoint(solved, campaign)).toMatchObject({ x: STORM_ALTAR_APPROACH.x, z: STORM_ALTAR_APPROACH.z, label: "前往风暴核心，选择 Boss 难度" });
    expect(campaign.collectedClueIds).toEqual([]);
    expect(getQuestWaypoint(solved, markCampaignBossDefeated(campaign, "ch1"))).toBeNull();
  });

  it("guides the learner to the storm altar when all ten village lessons are complete", () => {
    const completed = {
      ...initialCampaignProgress,
      crossedBridge: true,
      completedQuestIds: getCampaignQuests().map((quest) => quest.id),
    };
    expect(getQuestWaypoint({ ...initialProgress, stage: "solved" }, completed))
      .toMatchObject({ x: STORM_ALTAR_APPROACH.x, z: STORM_ALTAR_APPROACH.z, label: "前往风暴核心，选择 Boss 难度" });
  });

  it("hides the waypoint while a learning lesson is active", () => {
    const active = startQuest({ ...initialCampaignProgress, crossedBridge: true }, "ch1-math-number-tools");
    expect(getQuestWaypoint({ ...initialProgress, stage: "solved" }, active)).toBeNull();
  });

  it("routes Chapter 2 through its first archivist without requiring a Chapter 1 lighthouse", () => {
    const ch2 = {
      ...initialCampaignProgress, activeChapterId: "ch2", bossClearedChapterIds: ["ch1"],
      completedQuestIds: getCampaignQuests().map((quest) => quest.id),
    };
    const firstForestQuest = getCampaignQuestsForChapter("ch2")[0]!;
    expect(getQuestWaypoint({ ...initialProgress, stage: "solved" }, ch2))
      .toMatchObject({ ...FOREST_NPCS["forest-archivist"], label: expect.stringContaining(firstForestQuest.title) });
  });

  it("keeps Chapter 2 at the final lesson until Boss victory, then clears navigation", () => {
    const ch2 = {
      ...initialCampaignProgress, activeChapterId: "ch2", bossClearedChapterIds: ["ch1"],
      completedQuestIds: [
        ...getCampaignQuests().map((quest) => quest.id),
        ...getCampaignQuestsForChapter("ch2").map((quest) => quest.id),
      ],
    };
    const solved = { ...initialProgress, stage: "solved" as const };
    expect(getQuestWaypoint(solved, ch2)).toMatchObject({
      ...FOREST_GUARDIAN, label: "前往森林守护者，选择基础或进阶挑战",
    });
    expect(getQuestWaypoint(solved, markCampaignBossDefeated(ch2, "ch2"))).toBeNull();
  });


  it("reveals the city blueprint as an optional clue after the first city lesson", () => {
    const previousQuests = ["ch1", "ch2"].flatMap(getCampaignQuestsForChapter);
    const cityQuests = getCampaignQuestsForChapter("ch3");
    let campaign = {
      ...initialCampaignProgress,
      activeChapterId: "ch3",
      bossClearedChapterIds: ["ch1", "ch2"],
      completedQuestIds: previousQuests.map((quest) => quest.id),
    };
    expect(getQuestWaypoint({ ...initialProgress, stage: "solved" }, campaign))
      .toMatchObject({ ...CITY_NPCS["city-scribe"], label: expect.stringContaining(cityQuests[0]!.title) });
    campaign = startQuest(campaign, cityQuests[0]!.id);
    campaign = completeQuest(campaign, cityQuests[0]!.id);
    expect(isCampaignClueAvailable(campaign, "city-blueprint-observation")).toBe(true);
    // The optional board must not interrupt the three-lesson visit to the same NPC.
    expect(getQuestWaypoint({ ...initialProgress, stage: "solved" }, campaign))
      .toMatchObject({ ...CITY_NPCS["city-scribe"], label: expect.stringContaining(cityQuests[1]!.title) });
    const collected = collectCampaignClue(campaign, "city-blueprint-observation");
    expect(collected.collectedClueIds).toContain("city-blueprint-observation");
    expect(isCampaignClueAvailable(collected, "city-blueprint-observation")).toBe(false);
    expect(getQuestWaypoint({ ...initialProgress, stage: "solved" }, collected))
      .toMatchObject({ ...CITY_NPCS["city-scribe"], label: expect.stringContaining(cityQuests[1]!.title) });
  });

  it("requires physical arrival at the City Colossus arena before starting the chapter challenge", () => {
    expect(isWithinCityColossusReach({ x: CITY_COLOSSUS_ARENA.x, z: CITY_COLOSSUS_ARENA.z })).toBe(true);
    expect(isWithinCityColossusReach({ x: CITY_COLOSSUS_ARENA.x - 2.2, z: CITY_COLOSSUS_ARENA.z })).toBe(true);
    expect(isWithinCityColossusReach({ x: CITY_NPCS["city-ambassador"].x, z: CITY_NPCS["city-ambassador"].z })).toBe(false);
    expect(isWithinCityColossusReach({ x: -18, z: 0 })).toBe(false);
  });

  it("guides the learner to the City Colossus only after all seven city commissions", () => {
    const previousQuests = ["ch1", "ch2"].flatMap(getCampaignQuestsForChapter);
    const cityQuests = getCampaignQuestsForChapter("ch3");
    const base = {
      ...initialCampaignProgress,
      activeChapterId: "ch3",
      bossClearedChapterIds: ["ch1", "ch2"],
      completedQuestIds: previousQuests.map((quest) => quest.id),
    };
    const beforeFinalLesson = {
      ...base,
      completedQuestIds: [...base.completedQuestIds, ...cityQuests.slice(0, -1).map((quest) => quest.id)],
    };
    expect(getQuestWaypoint({ ...initialProgress, stage: "solved" }, beforeFinalLesson))
      .toMatchObject({ ...CITY_NPCS["city-ambassador"], label: expect.stringContaining(cityQuests[cityQuests.length - 1]!.title) });
    const allLessonsComplete = {
      ...base,
      completedQuestIds: [...base.completedQuestIds, ...cityQuests.map((quest) => quest.id)],
    };
    expect(getQuestWaypoint({ ...initialProgress, stage: "solved" }, allLessonsComplete))
      .toMatchObject({ ...CITY_COLOSSUS_ARENA, label: "前往齿轮巨像，选择基础或进阶挑战" });
    expect(getQuestWaypoint({ ...initialProgress, stage: "solved" }, markCampaignBossDefeated(allLessonsComplete, "ch3"))).toBeNull();
  });

  it("keeps the final guardian as the final chapter waypoint until its Boss is defeated", () => {
    const ch5 = {
      ...initialCampaignProgress, activeChapterId: "ch5",
      completedQuestIds: ["ch1", "ch2", "ch3", "ch4", "ch5"].flatMap((chapterId) =>
        getCampaignQuestsForChapter(chapterId).map((quest) => quest.id),
      ),
      bossClearedChapterIds: ["ch1", "ch2", "ch3", "ch4"],
    };
    const solved = { ...initialProgress, stage: "solved" as const };
    expect(getQuestWaypoint(solved, ch5)).toMatchObject({ ...TRIAL_NPCS["star-guardian"], label: "前往星辰守护者，选择基础或进阶挑战" });
    expect(getQuestWaypoint(solved, markCampaignBossDefeated(ch5, "ch5"))).toBeNull();
  });
  
  it("routes completed Chapter 4 and Chapter 5 lessons to their physical Boss arenas", () => {
    const solved = { ...initialProgress, stage: "solved" as const };
    const ch4 = {
      ...initialCampaignProgress,
      activeChapterId: "ch4",
      completedQuestIds: getCampaignQuestsForChapter("ch4").map((quest) => quest.id),
    };
    const ch5 = {
      ...initialCampaignProgress,
      activeChapterId: "ch5",
      completedQuestIds: getCampaignQuestsForChapter("ch5").map((quest) => quest.id),
    };
    expect(getQuestWaypoint(solved, ch4)).toMatchObject({
      x: HERITAGE_ECHO_ARENA.x, z: HERITAGE_ECHO_ARENA.z,
      label: "前往回响守护者，选择基础或进阶挑战",
    });
    expect(getQuestWaypoint(solved, ch5)).toMatchObject({
      x: TRIAL_NPCS["star-guardian"].x, z: TRIAL_NPCS["star-guardian"].z,
      label: "前往星辰守护者，选择基础或进阶挑战",
    });
  });

  it("uses one chapter-aware arena reach rule for all five Boss encounters", () => {
    const arenas = [
      ["ch1", { x: 26, z: -8 }],
      ["ch2", FOREST_GUARDIAN],
      ["ch3", CITY_COLOSSUS_ARENA],
      ["ch4", HERITAGE_ECHO_ARENA],
      ["ch5", TRIAL_NPCS["star-guardian"]],
    ] as const;
    for (const [chapterId, arena] of arenas) {
      expect(isWithinChapterBossArenaReach(arena, chapterId)).toBe(true);
      expect(isWithinChapterBossArenaReach({ x: -18, z: 0 }, chapterId)).toBe(false);
    }
  });
});
