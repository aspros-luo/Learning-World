import { describe, expect, it } from "vitest";
import {
  completeQuest, getCampaignQuests, initialCampaignProgress, markCampaignBossDefeated, startQuest,
} from "../content/campaigns/runtime";
import { initialProgress } from "./quest";
import { getQuestWaypoint } from "./navigation";
import { FOREST_NPCS, NPCS, TRIAL_NPCS } from "./world";

describe("guided campaign navigation", () => {
  it("guides a new player through the bridge repair opening", () => {
    expect(getQuestWaypoint(initialProgress, initialCampaignProgress)).toMatchObject(NPCS.chief);
    expect(getQuestWaypoint({ ...initialProgress, stage: "accepted" }, initialCampaignProgress)).toMatchObject(NPCS.librarian);
    expect(getQuestWaypoint({ ...initialProgress, stage: "solved" }, initialCampaignProgress))
      .toMatchObject({ x: expect.any(Number), z: 0, label: "走过修好的小桥" });
  });

  it("routes the seven village lessons in one linear chain without clue-site detours", () => {
    const solved = { ...initialProgress, stage: "solved" as const };
    let campaign = { ...initialCampaignProgress, crossedBridge: true };
    const quests = getCampaignQuests();
    expect(getQuestWaypoint(solved, campaign)).toMatchObject({ ...NPCS.chief, label: "找村长：修桥验收：算清木料" });
    for (const quest of quests) {
      expect(getQuestWaypoint(solved, campaign)?.label).toContain(quest.title);
      campaign = startQuest(campaign, quest.id);
      expect(getQuestWaypoint(solved, campaign)).toBeNull();
      campaign = completeQuest(campaign, quest.id);
    }
    expect(getQuestWaypoint(solved, campaign)).toBeNull();
    expect(campaign.collectedClueIds).toEqual([]);
    expect(getQuestWaypoint(solved, markCampaignBossDefeated(campaign, "ch1"))).toMatchObject({
      ...NPCS.keeper, label: "找驿站联络员，开启知识森林远征",
    });
  });

  it("hides the waypoint while a learning lesson is active", () => {
    const active = startQuest({ ...initialCampaignProgress, crossedBridge: true }, "ch1-math-number-tools");
    expect(getQuestWaypoint({ ...initialProgress, stage: "solved" }, active)).toBeNull();
  });

  it("routes Chapter 2 through its first archivist without requiring a Chapter 1 lighthouse", () => {
    const ch2 = {
      ...initialCampaignProgress, activeChapterId: "ch2", completedChapterBossIds: ["ch1"],
      completedQuestIds: getCampaignQuests().map((quest) => quest.id),
    };
    expect(getQuestWaypoint({ ...initialProgress, stage: "solved" }, ch2))
      .toMatchObject({ ...FOREST_NPCS["forest-archivist"], label: "找森林档案员" });
  });

  it("does not hand off from Chapter 2 until its Boss is defeated", () => {
    const ch2 = {
      ...initialCampaignProgress, activeChapterId: "ch2", completedChapterBossIds: ["ch1"],
      completedQuestIds: [...getCampaignQuests().map((quest) => quest.id), "ch2-chinese-reading", "ch2-math-patterns", "ch2-english-world"],
    };
    const solved = { ...initialProgress, stage: "solved" as const };
    expect(getQuestWaypoint(solved, ch2)).toBeNull();
    expect(getQuestWaypoint(solved, markCampaignBossDefeated(ch2, "ch2"))).toMatchObject({
      label: "找森林向导，开启智慧之城远征",
    });
  });

  it("keeps the final guardian as the final chapter waypoint until its Boss is defeated", () => {
    const ch5 = {
      ...initialCampaignProgress, activeChapterId: "ch5",
      completedQuestIds: [
        ...getCampaignQuests().map((quest) => quest.id),
        "ch2-chinese-reading", "ch2-math-patterns", "ch2-english-world",
        "ch3-chinese-expression", "ch3-math-modeling", "ch3-english-cooperation",
        "ch4-poetry-academy", "ch4-math-data", "ch4-english-culture",
        "ch5-chinese-synthesis", "ch5-math-synthesis", "ch5-english-synthesis",
      ],
      completedChapterBossIds: ["ch1", "ch2", "ch3", "ch4"],
    };
    const solved = { ...initialProgress, stage: "solved" as const };
    expect(getQuestWaypoint(solved, ch5)).toMatchObject({ ...TRIAL_NPCS["star-guardian"], label: "接受星辰最终试炼" });
    expect(getQuestWaypoint(solved, markCampaignBossDefeated(ch5, "ch5"))).toBeNull();
  });
});
