import { getCampaignQuestsForChapter, isChapterComplete, type CampaignProgress } from "../content/campaigns/runtime";
import type { Progress } from "./quest";
import { BRIDGE, CITY_BLUEPRINT_BOARD, CITY_NPCS, FOREST_NPCS, FOREST_PATTERN_STONE, NPCS, OBSERVATION_BOARD, SIGNAL_BEACON, SUPPLY_CRATES } from "./world";

export interface QuestWaypoint {
  x: number;
  z: number;
  label: string;
}

/** Resolves the next physical destination from story and per-learner campaign state. */
export function getQuestWaypoint(progress: Progress, campaign: CampaignProgress): QuestWaypoint | null {
  if (campaign.activeQuestId) return null;
  if (campaign.activeChapterId === "ch3") {
    if (isChapterComplete(campaign, "ch3")) return null;
    const nextQuest = getCampaignQuestsForChapter("ch3").find((quest) =>
      !campaign.completedQuestIds.includes(quest.id),
    );
    if (nextQuest?.id === "ch3-chinese-expression") return { ...CITY_NPCS["city-scribe"], label: "找城市记录官" };
    if (nextQuest?.id === "ch3-math-modeling" && !campaign.collectedClueIds.includes("city-blueprint-observation")) {
      return { ...CITY_BLUEPRINT_BOARD, label: "查看城市规划图" };
    }
    if (nextQuest?.id === "ch3-math-modeling") return { ...CITY_NPCS["city-engineer"], label: "找城市工程师" };
    if (nextQuest?.id === "ch3-english-cooperation") return { ...CITY_NPCS["city-ambassador"], label: "找国际交流使者" };
    return null;
  }
  if (campaign.activeChapterId === "ch2") {
    if (isChapterComplete(campaign, "ch2")) return null;
    const nextQuest = getCampaignQuestsForChapter("ch2").find((quest) =>
      !campaign.completedQuestIds.includes(quest.id),
    );
    if (nextQuest?.id === "ch2-chinese-reading") return { ...FOREST_NPCS["forest-archivist"], label: "找森林档案员" };
    if (nextQuest?.id === "ch2-math-patterns" && !campaign.collectedClueIds.includes("forest-pattern-observation")) {
      return { ...FOREST_PATTERN_STONE, label: "观察森林规律之石" };
    }
    if (nextQuest?.id === "ch2-math-patterns") return { ...FOREST_NPCS["forest-naturalist"], label: "找自然观察员" };
    if (nextQuest?.id === "ch2-english-world") return { ...FOREST_NPCS["forest-scout"], label: "找森林向导" };
    return null;
  }
  if (progress.stage === "none") return { ...NPCS.chief, label: "找村长" };
  if (progress.stage === "accepted") return { ...NPCS.librarian, label: "找图书管理员" };
  if (progress.stage === "clue") return null;

  if (!campaign.crossedBridge) return { x: BRIDGE.xMax + 0.9, z: 0, label: "走过小桥" };
  if (!campaign.lighthouseBriefed) return { ...NPCS.keeper, label: "找灯塔守望者" };

  const chineseDone = campaign.completedQuestIds.includes("ch1-chinese-observation");
  const mathDone = campaign.completedQuestIds.includes("ch1-math-number-tools");
  const englishDone = campaign.completedQuestIds.includes("ch1-english-first-contact");
  const clues = campaign.collectedClueIds;

  if (!chineseDone) {
    return clues.includes("village-observation")
      ? { ...NPCS.librarian, label: "找图书管理员" }
      : { ...OBSERVATION_BOARD, label: "收集观察线索" };
  }
  if (!mathDone) {
    return clues.includes("supply-manifest")
      ? { ...NPCS.chief, label: "找村长清点物资" }
      : { ...SUPPLY_CRATES, label: "寻找远征物资" };
  }
  if (!englishDone) {
    return clues.includes("distant-message")
      ? { ...NPCS.keeper, label: "返回灯塔" }
      : { ...SIGNAL_BEACON, label: "接收远方讯息" };
  }
  return { ...NPCS.keeper, label: "找灯塔守望者，开启知识森林远征" };
}
