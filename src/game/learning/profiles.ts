import { create } from "zustand";
import { abandonBoss as abandonActiveBoss, getBoss, getBossObjectiveIds, initialBattleProgress, recordCorrectBattleAnswer as applyCorrectBattleAnswer, recordIncorrectBattleAnswer as applyIncorrectBattleAnswer, startBoss as beginBoss, useBattleSkill as applyBattleSkill, type BattleFeedback, type BattleProgress, type BattleSkillId } from "../battle/system";
import { persist } from "zustand/middleware";
import type { QuestStage } from "../sim/quest";
import { canAttemptExercise, createAttempt, emptyLearningRecord, recordAttempt } from "./engine";
import type { Exercise, LearningPhase, LearningRecord, Subject } from "./types";
import {
  activateChapter, getCampaignChapterIds, collectCampaignClue as addCampaignClue, completeFinalTrial as markFinalTrialComplete, completeQuest, getCampaignQuest, getCampaignQuestsForChapter,
  initialCampaignProgress, isChapterUnlocked, isQuestActivityComplete, isQuestAvailable,
  markCampaignBossDefeated, markCampaignBridgeCrossed as markBridgeCrossed, startQuest, type CampaignProgress,
} from "../content/campaigns/runtime";

export interface LearnerTutorialProgress {
  stage: QuestStage;
  crossedBridge: boolean;
  wrongAttempts: number;
}

export const initialLearnerTutorialProgress: LearnerTutorialProgress = {
  stage: "none",
  crossedBridge: false,
  wrongAttempts: 0,
};

export interface LearnerProfile {
  id: string;
  name: string;
  createdAt: number;
  record: LearningRecord;
  campaignProgress: CampaignProgress;
  battleProgress: BattleProgress;
  tutorialProgress?: LearnerTutorialProgress;
}

interface ProfileState {
  profiles: LearnerProfile[];
  activeProfileId: string;
  addProfile: (name: string) => void;
  activateCampaignChapter: (chapterId: string) => void;
  selectProfile: (id: string) => void;
  submit: (exercise: Exercise, answer: string, rubricComplete?: boolean) => boolean;
  startCampaignQuest: (questId: string) => void;
  completeCampaignQuest: (questId: string) => void;
  completeFinalTrial: () => void;
  collectCampaignClue: (clueId: string) => void;
  markCampaignBridgeCrossed: () => void;
  setTutorialProgress: (progress: LearnerTutorialProgress) => void;
  setTutorialStage: (stage: QuestStage) => void;
  setTutorialWrongAttempts: (wrongAttempts: number) => void;
  resetAllCampaignProgress: () => void;
  resetActiveProgress: () => void;
  startBoss: (bossId: string) => void;
  abandonBoss: () => void;
  recordCorrectBattleAnswer: (objectiveId: string, subject: Subject, phase?: LearningPhase) => BattleFeedback | null;
  recordIncorrectBattleAnswer: () => void;
  useBattleSkill: (skillId: BattleSkillId) => { damage: number; used: boolean };
}

const defaultProfile: LearnerProfile = {
  id: "learner-default",
  name: "小小探险家",
  createdAt: 0,
  record: emptyLearningRecord,
  campaignProgress: initialCampaignProgress,
  battleProgress: initialBattleProgress,
};

type PersistedProfiles = Pick<ProfileState, "profiles" | "activeProfileId">;

function normalizeTutorialProgress(value: unknown, crossedBridgeFallback = false): LearnerTutorialProgress {
  const saved = value && typeof value === "object" ? value as Partial<LearnerTutorialProgress> : {};
  const crossedBridge = typeof saved.crossedBridge === "boolean" ? saved.crossedBridge || crossedBridgeFallback : crossedBridgeFallback;
  const validStages: QuestStage[] = ["none", "accepted", "clue", "solved"];
  const stage = crossedBridge ? "solved" : validStages.includes(saved.stage as QuestStage) ? saved.stage! : "none";
  return {
    stage,
    crossedBridge,
    wrongAttempts: Number.isFinite(saved.wrongAttempts) ? Math.max(0, Math.floor(saved.wrongAttempts!)) : 0,
  };
}

function safeCounter(value: unknown, maximum = Number.MAX_SAFE_INTEGER): number {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.min(maximum, Math.max(0, Math.floor(value)))
    : 0;
}

/** Restores only encounters that still belong to the active chapter and a known, unfinished Boss. */
function normalizeBattleProgress(value: unknown, campaignProgress: CampaignProgress): BattleProgress {
  const saved = value && typeof value === "object" ? value as Partial<BattleProgress> : {};
  const defeatedBossIds = [...new Set((Array.isArray(saved.defeatedBossIds) ? saved.defeatedBossIds : [])
    .filter((id): id is string => typeof id === "string" && !!id.trim()))];
  const activeBoss = typeof saved.activeBossId === "string" ? getBoss(saved.activeBossId) : undefined;
  const rawHealth = saved.bossHealth;
  const bossAttemptCounts = Object.fromEntries(
    Object.entries(saved.bossAttemptCounts && typeof saved.bossAttemptCounts === "object" ? saved.bossAttemptCounts : {})
      .filter(([bossId, count]) => !!getBoss(bossId) && typeof count === "number" && Number.isFinite(count))
      .map(([bossId, count]) => [bossId, safeCounter(count)]),
  );
  const encounterIsRestorable = !!activeBoss
    && activeBoss.chapterId === campaignProgress.activeChapterId
    && !campaignProgress.activeQuestId
    && !campaignProgress.bossClearedChapterIds.includes(activeBoss.chapterId)
    && !defeatedBossIds.includes(activeBoss.id)
    && activeBoss.requiredQuestIds.every((questId) => campaignProgress.completedQuestIds.includes(questId))
    && typeof rawHealth === "number" && Number.isFinite(rawHealth) && rawHealth > 0;

  const base: BattleProgress = {
    ...initialBattleProgress,
    defeatedBossIds,
    totalCorrectHits: safeCounter(saved.totalCorrectHits),
    totalSkillsUsed: safeCounter(saved.totalSkillsUsed),
    bossAttemptCount: safeCounter(saved.bossAttemptCount),
    bossAttemptCounts,
    earnedXp: safeCounter(saved.earnedXp),
    earnedCoins: safeCounter(saved.earnedCoins),
  };
  if (!activeBoss || !encounterIsRestorable || typeof rawHealth !== "number") return base;

  const objectiveSubjects = new Map<string, Subject>();
  for (const chapterId of activeBoss.assessmentChapterIds ?? [activeBoss.chapterId]) {
    for (const quest of getCampaignQuestsForChapter(chapterId)) {
      for (const objectiveId of getQuestSourceObjectiveIds(quest)) objectiveSubjects.set(objectiveId, quest.subject);
    }
  }
  const allowedObjectives = new Set(getBossObjectiveIds(activeBoss.id));
  const completedObjectiveIds = [...new Set((Array.isArray(saved.completedObjectiveIds) ? saved.completedObjectiveIds : [])
    .filter((id): id is string => typeof id === "string" && allowedObjectives.has(id) && objectiveSubjects.has(id)))];
  bossAttemptCounts[activeBoss.id] = Math.max(1, bossAttemptCounts[activeBoss.id] ?? safeCounter(saved.bossAttemptCount));
  const coveredSubjects = [...new Set(completedObjectiveIds
    .map((id) => objectiveSubjects.get(id)!)
    .filter((subject) => activeBoss.requiredSubjects.includes(subject)))];

  return {
    ...base,
    activeBossId: activeBoss.id,
    bossHealth: Math.max(1, Math.min(activeBoss.maxHealth, Math.floor(rawHealth))),
    combo: safeCounter(saved.combo, 999),
    energy: safeCounter(saved.energy, 100),
    shieldCharges: safeCounter(saved.shieldCharges, 99),
    completedObjectiveIds,
    coveredSubjects,
  };
}

/** Returns the active learner's persisted village tutorial state, with a safe legacy fallback. */
export function getProfileWorldProgress(
  profile: Pick<LearnerProfile, "campaignProgress" | "tutorialProgress"> | undefined,
): LearnerTutorialProgress {
  return normalizeTutorialProgress(profile?.tutorialProgress, profile?.campaignProgress.crossedBridge ?? false);
}

/** Adds campaign progress to legacy learner profiles without touching learning evidence. */
export function migrateProfileState(persistedState: unknown): PersistedProfiles {
  const saved = (persistedState ?? {}) as Partial<PersistedProfiles>;
  const seenProfileIds = new Set<string>();
  const sourceProfiles = (Array.isArray(saved.profiles) ? saved.profiles : []).filter((profile): profile is LearnerProfile => {
    if (!profile || typeof profile !== "object"
      || typeof profile.id !== "string" || !profile.id.trim()
      || typeof profile.name !== "string") return false;
    if (seenProfileIds.has(profile.id)) return false;
    seenProfileIds.add(profile.id);
    return true;
  });
  const seenProfileNames = new Set<string>();
  const profiles = (sourceProfiles.length > 0 ? sourceProfiles : [{ ...defaultProfile }]).map((profile) => {
      const baseName = profile.name.trim() || defaultProfile.name;
      let uniqueName = baseName;
      let suffix = 2;
      while (seenProfileNames.has(uniqueName.toLocaleLowerCase())) {
        uniqueName = `${baseName} ${suffix++}`;
      }
      seenProfileNames.add(uniqueName.toLocaleLowerCase());
      const legacyProgress = profile.campaignProgress && typeof profile.campaignProgress === "object"
        ? profile.campaignProgress : initialCampaignProgress;
      const chapterOrder = getCampaignChapterIds();
      const collectedClueIds = Array.isArray(legacyProgress.collectedClueIds)
        ? legacyProgress.collectedClueIds.filter((id): id is string => typeof id === "string") : [];
      const completedQuestIds = Array.isArray(legacyProgress.completedQuestIds)
        ? legacyProgress.completedQuestIds.filter((id): id is string => typeof id === "string") : [];
      const savedActiveQuestId = typeof legacyProgress.activeQuestId === "string" ? legacyProgress.activeQuestId : null;
      const hasCampaignProgress = collectedClueIds.length > 0 || completedQuestIds.length > 0 || !!savedActiveQuestId;
      const savedBattleProgress = profile.battleProgress && typeof profile.battleProgress === "object"
        ? profile.battleProgress : initialBattleProgress;
      const requestedChapterId = legacyProgress.activeChapterId;
      const activeChapterId = typeof requestedChapterId === "string" && chapterOrder.includes(requestedChapterId)
        ? requestedChapterId : "ch1";
      const activeIndex = chapterOrder.indexOf(activeChapterId);
      const bossClearedChapterIds = new Set<string>(
        (Array.isArray(legacyProgress.bossClearedChapterIds) ? legacyProgress.bossClearedChapterIds : [])
          .filter((id): id is string => typeof id === "string" && chapterOrder.includes(id)),
      );
      // Preserve chapter handoffs already earned by legacy saves.
      for (const chapterId of chapterOrder.slice(0, activeIndex)) bossClearedChapterIds.add(chapterId);
      for (const bossId of (Array.isArray(savedBattleProgress.defeatedBossIds) ? savedBattleProgress.defeatedBossIds : [])) {
        const chapterId = getBoss(bossId)?.chapterId;
        if (chapterId) bossClearedChapterIds.add(chapterId);
      }
      if (legacyProgress.finalTrialCompleted === true) bossClearedChapterIds.add("ch5");
      const migratedCompletedQuestIds = [...completedQuestIds];
      // If an old save has already entered a later chapter, preserve that handoff
      // by marking all reworked quests in earlier chapters as completed.
      for (const completedChapterId of chapterOrder.slice(0, activeIndex)) {
        for (const quest of getCampaignQuestsForChapter(completedChapterId)) {
          if (!migratedCompletedQuestIds.includes(quest.id)) migratedCompletedQuestIds.push(quest.id);
        }
      }
      const campaignProgress = {
        ...initialCampaignProgress,
        ...legacyProgress,
        crossedBridge: typeof legacyProgress.crossedBridge === "boolean" ? legacyProgress.crossedBridge : hasCampaignProgress,
        lighthouseBriefed: typeof legacyProgress.lighthouseBriefed === "boolean" ? legacyProgress.lighthouseBriefed : hasCampaignProgress,
        completedQuestIds: migratedCompletedQuestIds,
        collectedClueIds,
        activeChapterId,
        activeQuestId: savedActiveQuestId,
        finalTrialCompleted: legacyProgress.finalTrialCompleted === true,
        bossClearedChapterIds: [...bossClearedChapterIds],
      };
      const safeCampaignProgress = isChapterUnlocked(campaignProgress, campaignProgress.activeChapterId)
        ? campaignProgress
        : { ...campaignProgress, activeChapterId: "ch1" };
      const activeQuestId = safeCampaignProgress.activeQuestId;
      const normalizedProgress = activeQuestId && !isQuestAvailable({ ...safeCampaignProgress, activeQuestId: null }, activeQuestId)
        ? { ...safeCampaignProgress, activeQuestId: null }
        : safeCampaignProgress;
      const battleProgress = normalizeBattleProgress(savedBattleProgress, normalizedProgress);
      const record = profile.record && typeof profile.record === "object" ? profile.record : emptyLearningRecord;
      const savedObjectives = record.objectives && typeof record.objectives === "object" && !Array.isArray(record.objectives)
        ? record.objectives : {};
      const normalizedRecord: LearningRecord = {
        ...emptyLearningRecord,
        ...record,
        attempts: Array.isArray(record.attempts) ? record.attempts : [],
        objectives: Object.fromEntries(Object.entries(savedObjectives)
          .filter(([, progress]) => !!progress && typeof progress === "object")
          .map(([objectiveId, progress]) => [objectiveId, {
            ...progress,
            verifiedPhases: Array.isArray(progress.verifiedPhases) ? progress.verifiedPhases : Array.isArray(progress.successfulPhases) ? progress.successfulPhases : [],
            selfAssessmentAttempts: safeCounter(progress.selfAssessmentAttempts),
          }])),
      };
      return {
        ...profile,
        name: uniqueName,
        createdAt: Number.isFinite(profile.createdAt) ? profile.createdAt : 0,
        record: normalizedRecord,
        campaignProgress: normalizedProgress,
        battleProgress,
        tutorialProgress: profile.tutorialProgress && typeof profile.tutorialProgress === "object"
          ? normalizeTutorialProgress(profile.tutorialProgress, campaignProgress.crossedBridge)
          : undefined,
      };
    });
  const requestedActiveProfileId = saved.activeProfileId;
  return {
    profiles,
    activeProfileId: typeof requestedActiveProfileId === "string"
      && profiles.some((profile) => profile.id === requestedActiveProfileId)
      ? requestedActiveProfileId
      : profiles[0]!.id,
  };
}

export const useProfiles = create<ProfileState>()(
  persist(
    (set, get) => ({
      profiles: [defaultProfile],
      activeProfileId: defaultProfile.id,
      addProfile: (raw) => {
        const name = raw.trim();
        if (!name || get().profiles.some((profile) => profile.name.toLocaleLowerCase() === name.toLocaleLowerCase())) return;
        const id = "learner-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7);
        set((state) => ({
          profiles: [...state.profiles, {
            id, name, createdAt: Date.now(), record: emptyLearningRecord,
            campaignProgress: initialCampaignProgress, battleProgress: initialBattleProgress, tutorialProgress: initialLearnerTutorialProgress,
          }],
          activeProfileId: id,
        }));
      },
      selectProfile: (id) => set((state) =>
        state.profiles.some((profile) => profile.id === id) ? { activeProfileId: id } : {},
      ),
      submit: (exercise, answer, rubricComplete) => {
        const state = get();
        const profile = state.profiles.find((item) => item.id === state.activeProfileId);
        if (!profile || !canAttemptExercise(exercise, profile.record)) return false;
        if (exercise.responseRubric && (answer.trim().length < exercise.responseRubric.minimumCharacters || !rubricComplete)) return false;
        const attempt = createAttempt(exercise, answer, Date.now(), exercise.responseRubric ? !!rubricComplete : undefined);
        set((current) => ({
          profiles: current.profiles.map((item) =>
            item.id === profile.id ? { ...item, record: recordAttempt(item.record, attempt) } : item,
          ),
        }));
        return attempt.correct;
      },
      activateCampaignChapter: (chapterId) => set((state) => ({
        profiles: state.profiles.map((profile) => profile.id === state.activeProfileId && !profile.battleProgress.activeBossId
          ? { ...profile, campaignProgress: activateChapter(profile.campaignProgress, chapterId) }
          : profile),
      })),
      startCampaignQuest: (questId) => set((state) => ({
        profiles: state.profiles.map((profile) => {
          if (profile.id !== state.activeProfileId || profile.battleProgress.activeBossId || !isQuestAvailable(profile.campaignProgress, questId)) return profile;
          const quest = getCampaignQuest(questId);
          if (!quest) return profile;
          const started = startQuest(profile.campaignProgress, questId);
          const campaignProgress = isQuestActivityComplete(quest, profile.record.objectives)
            ? completeQuest(started, questId)
            : started;
          return { ...profile, campaignProgress };
        }),
      })),
      completeCampaignQuest: (questId) => set((state) => {
        const quest = getCampaignQuest(questId);
        if (!quest) return state;
        return {
          profiles: state.profiles.map((profile) => {
            if (profile.id !== state.activeProfileId
              || !isQuestActivityComplete(quest, profile.record.objectives)) return profile;
            return { ...profile, campaignProgress: completeQuest(profile.campaignProgress, questId) };
          }),
        };
      }),
      completeFinalTrial: () => set((state) => ({
        profiles: state.profiles.map((profile) => profile.id === state.activeProfileId
          && profile.battleProgress.defeatedBossIds.some((bossId) => getBoss(bossId)?.tier === "final")
          ? { ...profile, campaignProgress: markFinalTrialComplete(profile.campaignProgress) }
          : profile),
      })),
      collectCampaignClue: (clueId) => set((state) => ({
        profiles: state.profiles.map((profile) => profile.id === state.activeProfileId
          ? { ...profile, campaignProgress: addCampaignClue(profile.campaignProgress, clueId) }
          : profile),
      })),
      markCampaignBridgeCrossed: () => set((state) => ({
        profiles: state.profiles.map((profile) => profile.id === state.activeProfileId
          ? {
            ...profile,
            campaignProgress: markBridgeCrossed(profile.campaignProgress),
            tutorialProgress: normalizeTutorialProgress({ ...getProfileWorldProgress(profile), stage: "solved", rewardClaimed: true, crossedBridge: true }, true),
          }
          : profile),
      })),
      setTutorialProgress: (tutorialProgress) => set((state) => ({
        profiles: state.profiles.map((profile) => {
          if (profile.id !== state.activeProfileId) return profile;
          const normalized = normalizeTutorialProgress(tutorialProgress, profile.campaignProgress.crossedBridge);
          return {
            ...profile,
            tutorialProgress: normalized,
            campaignProgress: normalized.crossedBridge ? markBridgeCrossed(profile.campaignProgress) : profile.campaignProgress,
          };
        }),
      })),
      setTutorialStage: (stage) => set((state) => ({
        profiles: state.profiles.map((profile) => profile.id === state.activeProfileId
          ? { ...profile, tutorialProgress: normalizeTutorialProgress({ ...getProfileWorldProgress(profile), stage }, profile.campaignProgress.crossedBridge) }
          : profile),
      })),
      setTutorialWrongAttempts: (wrongAttempts) => set((state) => ({
        profiles: state.profiles.map((profile) => profile.id === state.activeProfileId
          ? { ...profile, tutorialProgress: normalizeTutorialProgress({ ...getProfileWorldProgress(profile), wrongAttempts }, profile.campaignProgress.crossedBridge) }
          : profile),
      })),
      resetAllCampaignProgress: () => set((state) => ({
        profiles: state.profiles.map((profile) => ({
          ...profile,
          campaignProgress: initialCampaignProgress,
          battleProgress: initialBattleProgress,
          tutorialProgress: initialLearnerTutorialProgress,
        })),
      })),
      resetActiveProgress: () => set((state) => ({
        profiles: state.profiles.map((profile) => profile.id === state.activeProfileId
          ? { ...profile, record: emptyLearningRecord }
          : profile),
      })),
      startBoss: (bossId) => set((state) => ({
        profiles: state.profiles.map((profile) => {
          if (profile.id !== state.activeProfileId
            || profile.campaignProgress.activeQuestId
            || profile.campaignProgress.bossClearedChapterIds.includes(profile.campaignProgress.activeChapterId)
            || getBoss(bossId)?.chapterId !== profile.campaignProgress.activeChapterId) return profile;
          return {
            ...profile,
            battleProgress: beginBoss(profile.battleProgress, bossId, profile.campaignProgress.completedQuestIds),
          };
        }),
      })),
      abandonBoss: () => set((state) => ({
        profiles: state.profiles.map((profile) => profile.id === state.activeProfileId
          ? { ...profile, battleProgress: abandonActiveBoss(profile.battleProgress) }
          : profile),
      })),
      recordCorrectBattleAnswer: (objectiveId, subject, phase) => {
        let feedback: BattleFeedback | null = null;
        set((state) => ({
          profiles: state.profiles.map((profile) => {
            if (profile.id !== state.activeProfileId) return profile;
            const result = applyCorrectBattleAnswer(profile.battleProgress, objectiveId, subject, phase);
            feedback = result.feedback;
            const chapterId = result.feedback?.defeated ? getBoss(profile.battleProgress.activeBossId)?.chapterId : undefined;
            return { ...profile, battleProgress: result.progress, campaignProgress: chapterId ? markCampaignBossDefeated(profile.campaignProgress, chapterId) : profile.campaignProgress };
          }),
        }));
        return feedback;
      },
      recordIncorrectBattleAnswer: () => set((state) => ({
        profiles: state.profiles.map((profile) => profile.id === state.activeProfileId
          ? { ...profile, battleProgress: applyIncorrectBattleAnswer(profile.battleProgress) }
          : profile),
      })),
      useBattleSkill: (skillId) => {
        let result: { damage: number; used: boolean } = { damage: 0, used: false };
        set((state) => ({
          profiles: state.profiles.map((profile) => {
            if (profile.id !== state.activeProfileId) return profile;
            const applied = applyBattleSkill(profile.battleProgress, skillId);
            result = { damage: applied.damage, used: applied.used };
            const activeBossId = profile.battleProgress.activeBossId;
            const chapterId = activeBossId && applied.progress.defeatedBossIds.includes(activeBossId) && !profile.battleProgress.defeatedBossIds.includes(activeBossId)
              ? getBoss(activeBossId)?.chapterId : undefined;
            return { ...profile, battleProgress: applied.progress, campaignProgress: chapterId ? markCampaignBossDefeated(profile.campaignProgress, chapterId) : profile.campaignProgress };
          }),
        }));
        return result;
      },
    }),
    {
      name: "learning-world-profiles-v1",
      version: 8,
      migrate: (persistedState, _version) => migrateProfileState(persistedState),
      // Validate same-version saves too; migrations alone run only when the version changes.
      merge: (persistedState, currentState) => ({
        ...currentState,
        ...migrateProfileState(persistedState),
      }),
      partialize: (state) => ({
        profiles: state.profiles,
        activeProfileId: state.activeProfileId,
      }),
    },
  ),
);
