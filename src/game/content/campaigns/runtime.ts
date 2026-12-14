import campaignData from "./grade-5-main.json";
import type { ObjectiveProgress } from "../../learning/types";

export interface CampaignQuestDefinition {
  id: string;
  subject: "chinese" | "math" | "english" | "integrated";
  title: string;
  learningGoals: string[];
  contentStatus: "verified" | "draft" | "pending";
  sourceUnitIds?: string[];
  sourceKnowledgePointIds?: string[];
  sourceLanguageObjectiveIds?: string[];
  activityObjectiveIds?: string[];
  requiredClueIds?: string[];
  masteryGate?: boolean;
}

export interface CampaignClueDefinition {
  id: string;
  title: string;
  requiredCompletedQuestIds: string[];
}

interface CampaignDefinition {
  chapters: Array<{ id: string; title: string; quests: CampaignQuestDefinition[] }>;
  explorationClues: CampaignClueDefinition[];
}

export interface CampaignProgress {
  crossedBridge: boolean;
  lighthouseBriefed: boolean;
  activeQuestId: string | null;
  completedQuestIds: string[];
  collectedClueIds: string[];
}

export const initialCampaignProgress: CampaignProgress = {
  crossedBridge: false,
  lighthouseBriefed: false,
  activeQuestId: null,
  completedQuestIds: [],
  collectedClueIds: [],
};

export function markCampaignBridgeCrossed(progress: CampaignProgress): CampaignProgress {
  return progress.crossedBridge ? progress : { ...progress, crossedBridge: true };
}

export function briefCampaign(progress: CampaignProgress): CampaignProgress {
  if (!progress.crossedBridge || progress.lighthouseBriefed) return progress;
  return { ...progress, lighthouseBriefed: true };
}

const campaign = campaignData as CampaignDefinition;
export const firstChapter = campaign.chapters[0];

export function getCampaignQuests(): CampaignQuestDefinition[] {
  return (firstChapter?.quests ?? []).filter((quest) => quest.subject !== "integrated");
}

/** Returns subject quests for a specific chapter without changing the active first-chapter flow. */
export function getCampaignChapterQuests(chapterId: string): CampaignQuestDefinition[] {
  const chapter = campaign.chapters.find((item) => item.id === chapterId);
  return (chapter?.quests ?? []).filter((quest) => quest.subject !== "integrated");
}

export function getCampaignQuest(id: string | null | undefined): CampaignQuestDefinition | undefined {
  if (!id) return undefined;
  return getCampaignQuests().find((quest) => quest.id === id);
}

export function getQuestObjectiveIds(quest: CampaignQuestDefinition): string[] {
  return quest.activityObjectiveIds ?? [...(quest.sourceKnowledgePointIds ?? []), ...(quest.sourceLanguageObjectiveIds ?? [])];
}

export function getCampaignClues(): CampaignClueDefinition[] {
  return campaign.explorationClues ?? [];
}

export function getCampaignClue(id: string): CampaignClueDefinition | undefined {
  return getCampaignClues().find((clue) => clue.id === id);
}

export function isCampaignClueAvailable(progress: CampaignProgress, clueId: string): boolean {
  const clue = getCampaignClue(clueId);
  if (!progress.crossedBridge || !progress.lighthouseBriefed) return false;
  if (!clue || progress.collectedClueIds.includes(clueId)) return false;
  const satisfiedByCompletedQuest = getCampaignQuests().some((quest) =>
    quest.requiredClueIds?.includes(clueId) && progress.completedQuestIds.includes(quest.id),
  );
  return !satisfiedByCompletedQuest
    && clue.requiredCompletedQuestIds.every((questId) => progress.completedQuestIds.includes(questId));
}

/** Completing a story activity is deliberately separate from proving long-term mastery. */
export function isQuestActivityComplete(
  quest: CampaignQuestDefinition,
  objectives: Record<string, ObjectiveProgress>,
): boolean {
  const objectiveIds = getQuestObjectiveIds(quest);
  return objectiveIds.length > 0 && objectiveIds.every((id) =>
    objectives[id]?.successfulPhases.includes("understand"),
  );
}

export function collectCampaignClue(progress: CampaignProgress, clueId: string): CampaignProgress {
  if (!isCampaignClueAvailable(progress, clueId)) return progress;
  return { ...progress, collectedClueIds: [...progress.collectedClueIds, clueId] };
}

export function isQuestAvailable(progress: CampaignProgress, questId: string): boolean {
  const quests = getCampaignQuests();
  const index = quests.findIndex((quest) => quest.id === questId);
  if (!progress.crossedBridge || !progress.lighthouseBriefed) return false;
  if (index < 0 || progress.completedQuestIds.includes(questId)) return false;
  if (progress.activeQuestId && progress.activeQuestId !== questId) return false;
  const requiredClues = quests[index]?.requiredClueIds ?? [];
  if (!requiredClues.every((clueId) => progress.collectedClueIds.includes(clueId))) return false;
  return quests.slice(0, index).every((quest) => progress.completedQuestIds.includes(quest.id));
}

export function startQuest(progress: CampaignProgress, questId: string): CampaignProgress {
  const quest = getCampaignQuest(questId);
  if (!quest || !isQuestAvailable(progress, questId)) return progress;
  return { ...progress, activeQuestId: questId };
}

export function completeQuest(progress: CampaignProgress, questId: string): CampaignProgress {
  if (!getCampaignQuest(questId) || progress.activeQuestId !== questId || progress.completedQuestIds.includes(questId)) return progress;
  return {
    ...progress,
    activeQuestId: null,
    completedQuestIds: [...progress.completedQuestIds, questId],
  };
}

export function isFirstChapterComplete(progress: CampaignProgress): boolean {
  const quests = getCampaignQuests();
  return quests.length > 0 && quests.every((quest) => progress.completedQuestIds.includes(quest.id));
}
