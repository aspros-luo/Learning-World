import { describe, expect, it } from "vitest";
import { completeQuest, initialCampaignProgress, startQuest } from "../content/campaigns/runtime";
import { initialProgress } from "./quest";
import { getQuestWaypoint } from "./navigation";
import { CITY_BLUEPRINT_BOARD, CITY_NPCS, HERITAGE_INSCRIPTION, HERITAGE_NPCS, TRIAL_NPCS, FOREST_NPCS, NPCS, OBSERVATION_BOARD, SIGNAL_BEACON, SUPPLY_CRATES } from "./world";

describe("quest world navigation", () => {
  it("guides a new player to the chief and then to the librarian", () => {
    expect(getQuestWaypoint(initialProgress, initialCampaignProgress)).toMatchObject(NPCS.chief);
    expect(getQuestWaypoint({ ...initialProgress, stage: "accepted" }, initialCampaignProgress)).toMatchObject(NPCS.librarian);
  });

  it("guides the player across the bridge and to the lighthouse keeper", () => {
    const repaired = { ...initialProgress, stage: "solved" as const };
    expect(getQuestWaypoint(repaired, initialCampaignProgress)).toMatchObject({ x: expect.any(Number), z: 0, label: "走过小桥" });
    const crossed = { ...initialCampaignProgress, crossedBridge: true };
    expect(getQuestWaypoint(repaired, crossed)).toMatchObject(NPCS.keeper);
  });

  it("routes the first chapter through clue sites and their NPC handoffs", () => {
    const briefed = { ...initialProgress, stage: "solved" as const };
    const campaignBriefed = { ...initialCampaignProgress, crossedBridge: true, lighthouseBriefed: true };
    expect(getQuestWaypoint(briefed, campaignBriefed)).toMatchObject(OBSERVATION_BOARD);

    const observed = { ...campaignBriefed, collectedClueIds: ["village-observation"] };
    expect(getQuestWaypoint(briefed, { ...campaignBriefed, ...observed })).toMatchObject(NPCS.librarian);

    const chineseDone = { ...observed, completedQuestIds: ["ch1-chinese-observation"] };
    expect(getQuestWaypoint(briefed, { ...campaignBriefed, ...chineseDone })).toMatchObject(SUPPLY_CRATES);

    const supplied = { ...chineseDone, collectedClueIds: ["village-observation", "supply-manifest"] };
    expect(getQuestWaypoint(briefed, { ...campaignBriefed, ...supplied })).toMatchObject(NPCS.chief);

    const mathDone = { ...supplied, completedQuestIds: ["ch1-chinese-observation", "ch1-math-number-tools"] };
    expect(getQuestWaypoint(briefed, { ...campaignBriefed, ...mathDone })).toMatchObject(SIGNAL_BEACON);

    const signalReceived = { ...mathDone, collectedClueIds: [...supplied.collectedClueIds, "distant-message"] };
    expect(getQuestWaypoint(briefed, { ...campaignBriefed, ...signalReceived })).toMatchObject(NPCS.keeper);

    const complete = { ...signalReceived, completedQuestIds: [...mathDone.completedQuestIds, "ch1-english-first-contact"] };
    expect(getQuestWaypoint(briefed, { ...campaignBriefed, ...complete })).toMatchObject({ ...NPCS.keeper, label: "找灯塔守望者，开启知识森林远征" });
  });


  it("reveals the next world destination immediately after a learning commission is completed", () => {
    const ready = {
      ...initialCampaignProgress,
      crossedBridge: true,
      lighthouseBriefed: true,
      collectedClueIds: ["village-observation"],
    };
    const active = startQuest(ready, "ch1-chinese-observation");
    expect(getQuestWaypoint({ ...initialProgress, stage: "solved" }, active)).toBeNull();

    const completed = completeQuest(active, "ch1-chinese-observation");
    expect(completed.activeQuestId).toBeNull();
    expect(completed.completedQuestIds).toContain("ch1-chinese-observation");
    expect(getQuestWaypoint({ ...initialProgress, stage: "solved" }, completed)).toMatchObject({
      ...SUPPLY_CRATES,
      label: "寻找远征物资",
    });
  });

  it("hides the world waypoint while a learner is completing an active commission", () => {
    const active = { ...initialCampaignProgress, crossedBridge: true, lighthouseBriefed: true, activeQuestId: "ch1-chinese-observation" };
    const briefed = { ...initialProgress, stage: "solved" as const };
    expect(getQuestWaypoint(briefed, active)).toBeNull();
  });

  it("routes chapter two commissions through the three forest guides in order", () => {
    const ch2 = {
      ...initialCampaignProgress,
      activeChapterId: "ch2",
      completedQuestIds: ["ch1-chinese-observation", "ch1-math-number-tools", "ch1-english-first-contact"],
    };
    const solved = { ...initialProgress, stage: "solved" as const };
    expect(getQuestWaypoint(solved, ch2)).toMatchObject({ ...FOREST_NPCS["forest-archivist"], label: "找森林档案员" });
    const chineseDone = { ...ch2, completedQuestIds: [...ch2.completedQuestIds, "ch2-chinese-reading"] };
    expect(getQuestWaypoint(solved, chineseDone)).toMatchObject({ x: 5, z: -4, label: "观察森林规律之石" });
    const clueRecorded = { ...chineseDone, collectedClueIds: ["forest-pattern-observation"] };
    expect(getQuestWaypoint(solved, clueRecorded)).toMatchObject({ ...FOREST_NPCS["forest-naturalist"], label: "找自然观察员" });
    const mathDone = { ...clueRecorded, completedQuestIds: [...clueRecorded.completedQuestIds, "ch2-math-patterns"] };
    expect(getQuestWaypoint(solved, mathDone)).toMatchObject({ ...FOREST_NPCS["forest-scout"], label: "找森林向导" });
    const complete = { ...mathDone, completedQuestIds: [...mathDone.completedQuestIds, "ch2-english-world"] };
    expect(getQuestWaypoint(solved, complete)).toMatchObject({ label: "找森林向导，开启智慧之城远征" });
  });

  it("routes chapter three through the city story, blueprint clue, engineer and ambassador", () => {
    const ch3 = {
      ...initialCampaignProgress,
      activeChapterId: "ch3",
      crossedBridge: true,
      lighthouseBriefed: true,
      completedQuestIds: [
        "ch1-chinese-observation", "ch1-math-number-tools", "ch1-english-first-contact",
        "ch2-chinese-reading", "ch2-math-patterns", "ch2-english-world",
      ],
    };
    const solved = { ...initialProgress, stage: "solved" as const };
    expect(getQuestWaypoint(solved, ch3)).toMatchObject({ ...CITY_NPCS["city-scribe"], label: "找城市记录官" });
    const chineseDone = { ...ch3, completedQuestIds: [...ch3.completedQuestIds, "ch3-chinese-expression"] };
    expect(getQuestWaypoint(solved, chineseDone)).toMatchObject({ ...CITY_BLUEPRINT_BOARD, label: "查看城市规划图" });
    const clueRecorded = { ...chineseDone, collectedClueIds: ["city-blueprint-observation"] };
    expect(getQuestWaypoint(solved, clueRecorded)).toMatchObject({ ...CITY_NPCS["city-engineer"], label: "找城市工程师" });
    const mathDone = { ...clueRecorded, completedQuestIds: [...clueRecorded.completedQuestIds, "ch3-math-modeling"] };
    expect(getQuestWaypoint(solved, mathDone)).toMatchObject({ ...CITY_NPCS["city-ambassador"], label: "找国际交流使者" });
    const complete = { ...mathDone, completedQuestIds: [...mathDone.completedQuestIds, "ch3-english-cooperation"] };
    expect(getQuestWaypoint(solved, complete)).toMatchObject({ label: "找国际交流使者，开启诗与文明远征" });
  });

  it("routes chapter four through the poem, inscription, surveyor and heritage guide", () => {
    const chapterFour = {
      ...initialCampaignProgress,
      activeChapterId: "ch4",
      crossedBridge: true,
      lighthouseBriefed: true,
      completedQuestIds: [
        "ch1-chinese-observation", "ch1-math-number-tools", "ch1-english-first-contact",
        "ch2-chinese-reading", "ch2-math-patterns", "ch2-english-world",
        "ch3-chinese-expression", "ch3-math-modeling", "ch3-english-cooperation",
      ],
    };
    const solved = { ...initialProgress, stage: "solved" as const };
    expect(getQuestWaypoint(solved, chapterFour)).toMatchObject({ ...HERITAGE_NPCS["heritage-poet"], label: "找诗文讲习师" });
    const chineseDone = { ...chapterFour, completedQuestIds: [...chapterFour.completedQuestIds, "ch4-poetry-academy"] };
    expect(getQuestWaypoint(solved, chineseDone)).toMatchObject({ ...HERITAGE_INSCRIPTION, label: "阅读文明遗迹碑文" });
    const clueRecorded = { ...chineseDone, collectedClueIds: ["heritage-inscription-observation"] };
    expect(getQuestWaypoint(solved, clueRecorded)).toMatchObject({ ...HERITAGE_NPCS["heritage-surveyor"], label: "找遗迹测绘员" });
    const mathDone = { ...clueRecorded, completedQuestIds: [...clueRecorded.completedQuestIds, "ch4-math-data"] };
    expect(getQuestWaypoint(solved, mathDone)).toMatchObject({ ...HERITAGE_NPCS["heritage-guide"], label: "找文明遗迹向导" });
    const complete = { ...mathDone, completedQuestIds: [...mathDone.completedQuestIds, "ch4-english-culture"] };
    expect(getQuestWaypoint(solved, complete)).toMatchObject({ label: "找文明遗迹向导，开启星辰最终试炼" });
  });

  it("routes the final chapter through all three commissions and the star guardian", () => {
    const ch5 = {
      ...initialCampaignProgress,
      activeChapterId: "ch5",
      completedQuestIds: [
        "ch1-chinese-observation", "ch1-math-number-tools", "ch1-english-first-contact",
        "ch2-chinese-reading", "ch2-math-patterns", "ch2-english-world",
        "ch3-chinese-expression", "ch3-math-modeling", "ch3-english-cooperation",
        "ch4-poetry-academy", "ch4-math-data", "ch4-english-culture",
      ],
    };
    const solved = { ...initialProgress, stage: "solved" as const };
    expect(getQuestWaypoint(solved, ch5)).toMatchObject({ ...TRIAL_NPCS["trial-archivist"], label: "找星辰档案员" });
    const chineseDone = { ...ch5, completedQuestIds: [...ch5.completedQuestIds, "ch5-chinese-synthesis"] };
    expect(getQuestWaypoint(solved, chineseDone)).toMatchObject(TRIAL_NPCS["trial-engineer"]);
    const mathDone = { ...chineseDone, completedQuestIds: [...chineseDone.completedQuestIds, "ch5-math-synthesis"] };
    expect(getQuestWaypoint(solved, mathDone)).toMatchObject(TRIAL_NPCS["trial-envoy"]);
    const englishDone = { ...mathDone, completedQuestIds: [...mathDone.completedQuestIds, "ch5-english-synthesis"] };
    expect(getQuestWaypoint(solved, englishDone)).toMatchObject({ ...TRIAL_NPCS["star-guardian"], label: "接受星辰最终试炼" });
    expect(getQuestWaypoint(solved, { ...englishDone, finalTrialCompleted: true })).toBeNull();
  });

  it("keeps the next-chapter handoff waypoint visible after each chapter is complete", () => {
    const ch1And2 = [
      "ch1-chinese-observation", "ch1-math-number-tools", "ch1-english-first-contact",
      "ch2-chinese-reading", "ch2-math-patterns", "ch2-english-world",
    ];
    const ch2Complete = { ...initialCampaignProgress, activeChapterId: "ch2", crossedBridge: true, lighthouseBriefed: true, completedQuestIds: ch1And2 };
    expect(getQuestWaypoint(initialProgress, ch2Complete)).toMatchObject({ label: "找森林向导，开启智慧之城远征" });

    const ch3Complete = {
      ...ch2Complete,
      activeChapterId: "ch3",
      completedQuestIds: [...ch1And2, "ch3-chinese-expression", "ch3-math-modeling", "ch3-english-cooperation"],
    };
    expect(getQuestWaypoint(initialProgress, ch3Complete)).toMatchObject({ label: "找国际交流使者，开启诗与文明远征" });

    const ch4Complete = {
      ...ch3Complete,
      activeChapterId: "ch4",
      completedQuestIds: [...ch3Complete.completedQuestIds, "ch4-poetry-academy", "ch4-math-data", "ch4-english-culture"],
    };
    expect(getQuestWaypoint(initialProgress, ch4Complete)).toMatchObject({ label: "找文明遗迹向导，开启星辰最终试炼" });
  });

  it("does not show a world waypoint while the original math modal is active", () => {
    expect(getQuestWaypoint({ ...initialProgress, stage: "clue" }, initialCampaignProgress)).toBeNull();
  });
});
