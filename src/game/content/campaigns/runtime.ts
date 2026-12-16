import campaignData from "./grade-5-main.json";

export interface CampaignQuestDefinition {
  id: string;
  subject: "chinese" | "math" | "english";
  title: string;
  learningGoals: string[];
  contentStatus: "verified" | "draft" | "pending";
  sourceUnitIds?: string[];
  sourceKnowledgePointIds?: string[];
  sourceLanguageObjectiveIds?: string[];
  activityObjectiveIds?: string[];
  requiredActivityPhases: Array<"understand" | "apply" | "transfer" | "review">;
  requiredClueIds?: string[];
  masteryGate?: boolean;
  npcId?: "chief" | "librarian" | "keeper" | "carpenter" | "scribe" | "merchant" | "forest-archivist" | "forest-naturalist" | "forest-scout" | "city-scribe" | "city-engineer" | "city-ambassador" | "heritage-poet" | "heritage-surveyor" | "heritage-guide" | "trial-archivist" | "trial-engineer" | "trial-envoy" | "star-guardian";
  storyBeat?: string;
  dialogue?: { intro: string[]; prompt: string; completed: string };
}

export interface CampaignClueDefinition {
  id: string;
  title: string;
  chapterId?: string;
  requiredCompletedQuestIds: string[];
}

interface CampaignDefinition {
  chapters: Array<{ id: string; title: string; quests: CampaignQuestDefinition[] }>;
  explorationClues: CampaignClueDefinition[];
}

export interface CampaignProgress {
  crossedBridge: boolean;
  /** @deprecated Legacy save field; the knowledge lighthouse flow was removed. */
  lighthouseBriefed: boolean;
  activeQuestId: string | null;
  completedQuestIds: string[];
  collectedClueIds: string[];
  activeChapterId: string;
  finalTrialCompleted: boolean;
  bossClearedChapterIds: string[];
  /** Activity phases completed inside each concrete quest; never inferred from global mastery. */
  questEvidence: Record<string, Record<string, Array<"understand" | "apply" | "transfer" | "review">>>;
}

export const initialCampaignProgress: CampaignProgress = {
  crossedBridge: false,
  lighthouseBriefed: false,
  activeQuestId: null,
  completedQuestIds: [],
  collectedClueIds: [],
  activeChapterId: "ch1",
  finalTrialCompleted: false,
  bossClearedChapterIds: [],
  questEvidence: {},
};

export function markCampaignBridgeCrossed(progress: CampaignProgress): CampaignProgress {
  return progress.crossedBridge ? progress : { ...progress, crossedBridge: true };
}

const campaign = campaignData as CampaignDefinition;
export const firstChapter = campaign.chapters[0];

export function getCampaignQuestsForChapter(chapterId: string): CampaignQuestDefinition[] {
  const chapter = campaign.chapters.find((item) => item.id === chapterId);
  return chapter?.quests ?? [];
}

export function getCampaignChapterIds(): string[] {
  return campaign.chapters.map((chapter) => chapter.id);
}

/** Returns every mainline quest across all chapters. */
export function getAllCampaignQuests(): CampaignQuestDefinition[] {
  return campaign.chapters.flatMap((chapter) => chapter.quests);
}

/**
 * @deprecated This legacy helper returns only Chapter 1. Use getCampaignQuestsForChapter
 * for a specific chapter or getAllCampaignQuests for year-wide operations.
 */
export function getCampaignQuests(): CampaignQuestDefinition[] {
  return getCampaignQuestsForChapter("ch1");
}

export function getCampaignChapterTitle(chapterId: string): string {
  return campaign.chapters.find((chapter) => chapter.id === chapterId)?.title ?? "未知区域";
}

export function getNextCampaignChapterId(chapterId: string): string | undefined {
  const index = campaign.chapters.findIndex((chapter) => chapter.id === chapterId);
  return index >= 0 ? campaign.chapters[index + 1]?.id : undefined;
}

export function getNextCampaignQuest(progress: CampaignProgress, chapterId = progress.activeChapterId): CampaignQuestDefinition | undefined {
  return getCampaignQuestsForChapter(chapterId).find((quest) => !progress.completedQuestIds.includes(quest.id));
}

export function isChapterComplete(progress: CampaignProgress, chapterId: string): boolean {
  const quests = getCampaignQuestsForChapter(chapterId);
  const questsComplete = quests.length > 0 && quests.every((quest) => progress.completedQuestIds.includes(quest.id));
  const bossDefeated = progress.bossClearedChapterIds?.includes(chapterId) ?? false;
  return questsComplete && (bossDefeated || (chapterId === "ch5" && progress.finalTrialCompleted));
}

export function markCampaignBossDefeated(progress: CampaignProgress, chapterId: string): CampaignProgress {
  const quests = getCampaignQuestsForChapter(chapterId);
  const questsComplete = quests.length > 0 && quests.every((quest) => progress.completedQuestIds.includes(quest.id));
  if (progress.activeChapterId !== chapterId || !questsComplete || progress.bossClearedChapterIds.includes(chapterId)) return progress;
  if (chapterId === getCampaignChapterIds().at(-1)) return completeFinalTrial(progress);
  return { ...progress, bossClearedChapterIds: [...progress.bossClearedChapterIds, chapterId] };
}

export function completeFinalTrial(progress: CampaignProgress): CampaignProgress {
  const finalChapterId = getCampaignChapterIds().at(-1) ?? "ch5";
  const finalQuests = getCampaignQuestsForChapter(finalChapterId);
  const allFinalQuestsComplete = finalQuests.length > 0
    && finalQuests.every((quest) => progress.completedQuestIds.includes(quest.id));
  const allCampaignQuests = getAllCampaignQuests();
  const allCampaignQuestsComplete = allCampaignQuests.length > 0
    && allCampaignQuests.every((quest) => progress.completedQuestIds.includes(quest.id));
  if (progress.activeChapterId !== finalChapterId || !allFinalQuestsComplete || !allCampaignQuestsComplete || progress.bossClearedChapterIds.includes(finalChapterId)) return progress;
  const completedQuestIds = progress.completedQuestIds.includes(`${finalChapterId}-final-mastery`)
    ? progress.completedQuestIds
    : [...progress.completedQuestIds, `${finalChapterId}-final-mastery`];
  return { ...progress, finalTrialCompleted: true, completedQuestIds, bossClearedChapterIds: progress.bossClearedChapterIds.includes(finalChapterId) ? progress.bossClearedChapterIds : [...progress.bossClearedChapterIds, finalChapterId] };
}

export function isChapterUnlocked(progress: CampaignProgress, chapterId: string): boolean {
  const index = campaign.chapters.findIndex((chapter) => chapter.id === chapterId);
  if (index < 0) return false;
  if (index === 0) return true;
  const previous = campaign.chapters[index - 1];
  return !!previous && isChapterComplete(progress, previous.id);
}

export function activateChapter(progress: CampaignProgress, chapterId: string): CampaignProgress {
  if (!isChapterUnlocked(progress, chapterId) || progress.activeQuestId) return progress;
  return progress.activeChapterId === chapterId ? progress : { ...progress, activeChapterId: chapterId };
}

export function getCampaignQuest(id: string | null | undefined): CampaignQuestDefinition | undefined {
  if (!id) return undefined;
  return campaign.chapters.flatMap((chapter) => chapter.quests).find((quest) => quest.id === id);
}

export function getQuestSourceObjectiveIds(quest: CampaignQuestDefinition): string[] {
  return [...(quest.sourceKnowledgePointIds ?? []), ...(quest.sourceLanguageObjectiveIds ?? [])];
}

export function getQuestObjectiveIds(quest: CampaignQuestDefinition): string[] {
  return quest.activityObjectiveIds ?? getQuestSourceObjectiveIds(quest);
}

export function normalizeQuestEvidence(value: unknown): CampaignProgress["questEvidence"] {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const normalized: CampaignProgress["questEvidence"] = {};
  for (const [questId, rawObjectives] of Object.entries(value)) {
    const quest = getCampaignQuest(questId);
    if (!quest || !rawObjectives || typeof rawObjectives !== "object" || Array.isArray(rawObjectives)) continue;
    const objectiveEvidence: CampaignProgress["questEvidence"][string] = {};
    for (const [objectiveId, rawPhases] of Object.entries(rawObjectives)) {
      if (!getQuestObjectiveIds(quest).includes(objectiveId) || !Array.isArray(rawPhases)) continue;
      const rawPhaseSet = new Set(rawPhases.filter((phase): phase is "understand" | "apply" | "transfer" | "review" =>
        typeof phase === "string"
        && ["understand", "apply", "transfer", "review"].includes(phase)
        && quest.requiredActivityPhases.includes(phase as "understand" | "apply" | "transfer" | "review"),
      ));
      const phases: Array<"understand" | "apply" | "transfer" | "review"> = [];
      for (const phase of quest.requiredActivityPhases) {
        if (!rawPhaseSet.has(phase)) break;
        phases.push(phase);
      }
      if (phases.length > 0) objectiveEvidence[objectiveId] = phases;
    }
    if (Object.keys(objectiveEvidence).length > 0) normalized[questId] = objectiveEvidence;
  }
  return normalized;
}

export function getCampaignClues(): CampaignClueDefinition[] {
  return campaign.explorationClues ?? [];
}

export function getCampaignClue(id: string): CampaignClueDefinition | undefined {
  return getCampaignClues().find((clue) => clue.id === id);
}

export function isCampaignClueAvailable(progress: CampaignProgress, clueId: string): boolean {
  const clue = getCampaignClue(clueId);
  if (!clue || progress.collectedClueIds.includes(clueId)) return false;
  const chapterId = clue.chapterId ?? "ch1";
  if (progress.activeChapterId !== chapterId) return false;
  if (chapterId === "ch1" && !progress.crossedBridge) return false;
  const satisfiedByCompletedQuest = getCampaignQuestsForChapter(chapterId).some((quest) =>
    quest.requiredClueIds?.includes(clueId) && progress.completedQuestIds.includes(quest.id),
  );
  return !satisfiedByCompletedQuest
    && clue.requiredCompletedQuestIds.every((questId) => progress.completedQuestIds.includes(questId));
}

/** Completing a story activity is deliberately separate from proving long-term mastery. */
export function recordQuestActivity(
  progress: CampaignProgress,
  questId: string,
  objectiveId: string,
  phase: "understand" | "apply" | "transfer" | "review",
): CampaignProgress {
  const quest = getCampaignQuest(questId);
  if (!quest || !getQuestObjectiveIds(quest).includes(objectiveId) || !quest.requiredActivityPhases.includes(phase)) return progress;
  const current = progress.questEvidence?.[questId]?.[objectiveId] ?? [];
  if (current.includes(phase)) return progress;
  const phaseIndex = quest.requiredActivityPhases.indexOf(phase);
  const requiredEarlierPhases = quest.requiredActivityPhases.slice(0, phaseIndex);
  if (!requiredEarlierPhases.every((requiredPhase) => current.includes(requiredPhase))) return progress;
  return {
    ...progress,
    questEvidence: {
      ...(progress.questEvidence ?? {}),
      [questId]: {
        ...(progress.questEvidence?.[questId] ?? {}),
        [objectiveId]: [...current, phase],
      },
    },
  };
}

/** A quest requires evidence produced during that quest, not a previous global objective result. */
export function isQuestActivityComplete(
  quest: CampaignQuestDefinition,
  questEvidence: CampaignProgress["questEvidence"],
): boolean {
  const objectiveIds = getQuestObjectiveIds(quest);
  const requiredPhases = quest.requiredActivityPhases;
  return objectiveIds.length > 0 && objectiveIds.every((id) =>
    requiredPhases.every((phase) => questEvidence[quest.id]?.[id]?.includes(phase)),
  );
}

export function collectCampaignClue(progress: CampaignProgress, clueId: string): CampaignProgress {
  if (!isCampaignClueAvailable(progress, clueId)) return progress;
  return { ...progress, collectedClueIds: [...progress.collectedClueIds, clueId] };
}

export function isQuestAvailable(progress: CampaignProgress, questId: string): boolean {
  const quests = getCampaignQuestsForChapter(progress.activeChapterId);
  const index = quests.findIndex((quest) => quest.id === questId);
  if (index < 0 || progress.completedQuestIds.includes(questId)) return false;
  if (!isChapterUnlocked(progress, progress.activeChapterId)) return false;
  if (progress.activeChapterId === "ch1" && !progress.crossedBridge) return false;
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
  return isChapterComplete(progress, "ch1");
}
