import { create } from "zustand";
import { abandonBoss as abandonActiveBoss, getBoss, getBossObjectiveIds, initialBattleProgress, recordCorrectBattleAnswer as applyCorrectBattleAnswer, recordIncorrectBattleAnswer as applyIncorrectBattleAnswer, startBoss as beginBoss, useBattleSkill as applyBattleSkill, type BattleFeedback, type BattleProgress, type BattleSkillId } from "../battle/system";
import { persist } from "zustand/middleware";
import type { QuestStage } from "../sim/quest";
import { canAttemptExercise, createAttempt, emptyLearningRecord, recordAttempt } from "./engine";
import type { Exercise, LearningAttempt, LearningPhase, LearningRecord, ObjectiveProgress, Subject } from "./types";
import { hasSubstantiveResponse } from "./response-validation";
import {
  activateChapter, getCampaignChapterIds, collectCampaignClue as addCampaignClue, completeFinalTrial as markFinalTrialComplete, completeQuest, getCampaignQuest, getCampaignQuestsForChapter,
  initialCampaignProgress, isChapterUnlocked, isQuestActivityComplete, isQuestAvailable,
  markCampaignBossDefeated, markCampaignBridgeCrossed as markBridgeCrossed, normalizeQuestEvidence, recordQuestActivity, startQuest, type CampaignProgress,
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
  submit: (exercise: Exercise, answer: string, questId?: string, selfReview?: ResponseSelfReview) => boolean;
  submitBossAssessment: (exercise: Exercise, answer: string, selfReview?: ResponseSelfReview) => boolean;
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
  acknowledgeBossReward: (profileId: string, bossId: string) => void;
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

/** Returns the active learner's persisted village tutorial state, with a safe legacy fallback. */
export function getProfileWorldProgress(
  profile: Pick<LearnerProfile, "campaignProgress" | "tutorialProgress"> | undefined,
): LearnerTutorialProgress {
  return normalizeTutorialProgress(profile?.tutorialProgress, profile?.campaignProgress.crossedBridge ?? false);
}

/** Restores a safe, resumable Boss state from partially corrupted local storage. */
export function normalizeBattleProgress(value: unknown): BattleProgress {
  const saved = value && typeof value === "object" ? value as Partial<BattleProgress> : {};
  const defeatedBossIds = [...new Set((Array.isArray(saved.defeatedBossIds) ? saved.defeatedBossIds : [])
    .filter((id): id is string => typeof id === "string" && !!getBoss(id)))];
  const claimedRewardBossIds = [...new Set((Array.isArray(saved.claimedRewardBossIds) ? saved.claimedRewardBossIds : [])
    .filter((id): id is string => typeof id === "string" && defeatedBossIds.includes(id)))];
  const requestedBoss = typeof saved.activeBossId === "string" ? getBoss(saved.activeBossId) : undefined;
  const activeBoss = requestedBoss && !defeatedBossIds.includes(requestedBoss.id) ? requestedBoss : undefined;
  const finiteInt = (input: unknown, fallback: number, max = Number.MAX_SAFE_INTEGER) =>
    Number.isFinite(input) ? Math.min(max, Math.max(0, Math.floor(input as number))) : fallback;
  const bossAttemptCount = finiteInt(saved.bossAttemptCount, 0);
  const bossAttemptCounts = Object.fromEntries(
    Object.entries(saved.bossAttemptCounts && typeof saved.bossAttemptCounts === "object" ? saved.bossAttemptCounts : {})
      .filter(([bossId, count]) => !!getBoss(bossId) && Number.isFinite(count))
      .map(([bossId, count]) => [bossId, finiteInt(count, 0)] as const),
  );
  // Legacy saves have no per-Boss counter; preserve a stable first variant for an active encounter.
  if (activeBoss && !bossAttemptCounts[activeBoss.id]) bossAttemptCounts[activeBoss.id] = 1;
  const objectiveScope = activeBoss ? new Set(getBossObjectiveIds(activeBoss.id)) : null;
  const completedObjectiveIds = [...new Set((Array.isArray(saved.completedObjectiveIds) ? saved.completedObjectiveIds : [])
    .filter((id): id is string => typeof id === "string" && id.trim().length > 0
      && (!objectiveScope || objectiveScope.has(id))))];
  const validSubjects: Subject[] = ["chinese", "math", "english"];
  const coveredSubjects = [...new Set((Array.isArray(saved.coveredSubjects) ? saved.coveredSubjects : [])
    .filter((subject): subject is Subject => validSubjects.includes(subject as Subject)
      && (!activeBoss || activeBoss.requiredSubjects.includes(subject as Subject))))];
  return {
    activeBossId: activeBoss?.id ?? null,
    bossHealth: activeBoss
      ? Math.max(1, Math.min(activeBoss.maxHealth, finiteInt(saved.bossHealth, activeBoss.maxHealth)))
      : initialBattleProgress.bossHealth,
    combo: finiteInt(saved.combo, 0),
    energy: finiteInt(saved.energy, 0, 100),
    shieldCharges: finiteInt(saved.shieldCharges, 0, 3),
    defeatedBossIds,
    claimedRewardBossIds,
    completedObjectiveIds,
    coveredSubjects,
    totalCorrectHits: finiteInt(saved.totalCorrectHits, 0),
    totalSkillsUsed: finiteInt(saved.totalSkillsUsed, 0),
    bossAttemptCount,
    bossAttemptCounts,
    earnedXp: finiteInt(saved.earnedXp, 0),
    earnedCoins: finiteInt(saved.earnedCoins, 0),
  };
}

const validSubjects: Subject[] = ["chinese", "math", "english"];
const validPhases: LearningPhase[] = ["understand", "apply", "transfer", "review"];
const validMasteryStatuses: ObjectiveProgress["status"][] = ["new", "learning", "review", "mastered"];

function normalizeLearningRecord(value: unknown): LearningRecord {
  if (!value || typeof value !== "object" || Array.isArray(value)) return emptyLearningRecord;
  const raw = value as Partial<LearningRecord>;
  const attempts = Array.isArray(raw.attempts)
    ? raw.attempts.filter((attempt): attempt is LearningAttempt => {
      if (!attempt || typeof attempt !== "object") return false;
      const item = attempt as Partial<LearningAttempt>;
      return typeof item.id === "string"
        && typeof item.exerciseId === "string"
        && typeof item.objectiveId === "string"
        && validSubjects.includes(item.subject as Subject)
        && validPhases.includes(item.phase as LearningPhase)
        && typeof item.correct === "boolean"
        && typeof item.answer === "string"
        && Number.isFinite(item.attemptedAt)
        && typeof item.contextKey === "string"
        && (item.assessmentMode === undefined || item.assessmentMode === "objective" || item.assessmentMode === "self-review");
    })
    : [];
  const rawObjectives = raw.objectives && typeof raw.objectives === "object" && !Array.isArray(raw.objectives)
    ? raw.objectives as Record<string, unknown>
    : {};
  const objectives = Object.fromEntries(Object.entries(rawObjectives).flatMap(([objectiveId, value]) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) return [];
    const saved = value as Partial<ObjectiveProgress>;
    const attemptSubject = attempts.find((attempt) => attempt.objectiveId === objectiveId)?.subject;
    const subject = validSubjects.includes(saved.subject as Subject) ? saved.subject as Subject : attemptSubject;
    if (!subject) return [];
    const successfulPhases = Array.isArray(saved.successfulPhases)
      ? [...new Set(saved.successfulPhases.filter((phase): phase is LearningPhase => validPhases.includes(phase as LearningPhase)))]
      : [];
    const verifiedPhases = Array.isArray(saved.verifiedPhases)
      ? [...new Set(saved.verifiedPhases.filter((phase): phase is LearningPhase => validPhases.includes(phase as LearningPhase)))]
      : successfulPhases;
    const distinctContexts = Array.isArray(saved.distinctContexts)
      ? [...new Set(saved.distinctContexts.filter((context): context is string => typeof context === "string"))]
      : [];
    const attemptsCount = Number.isFinite(saved.attempts) ? Math.max(0, Math.floor(saved.attempts!)) : 0;
    const correctAttempts = Number.isFinite(saved.correctAttempts)
      ? Math.min(attemptsCount, Math.max(0, Math.floor(saved.correctAttempts!)))
      : 0;
    const finiteNullable = (candidate: unknown): number | null =>
      candidate === null ? null : Number.isFinite(candidate) ? candidate as number : null;
    return [[objectiveId, {
      objectiveId,
      subject,
      status: validMasteryStatuses.includes(saved.status as ObjectiveProgress["status"]) ? saved.status! : "new",
      attempts: attemptsCount,
      correctAttempts,
      successfulPhases,
      distinctContexts,
      verifiedPhases,
      selfAssessmentAttempts: Number.isFinite(saved.selfAssessmentAttempts) ? Math.max(0, Math.floor(saved.selfAssessmentAttempts!)) : 0,
      intervalDays: Number.isFinite(saved.intervalDays) ? Math.max(0, saved.intervalDays!) : 0,
      easeFactor: Number.isFinite(saved.easeFactor) && saved.easeFactor! > 0 ? saved.easeFactor! : 2.5,
      dueAt: finiteNullable(saved.dueAt),
      lastAttemptAt: finiteNullable(saved.lastAttemptAt),
      masteredAt: finiteNullable(saved.masteredAt),
    } satisfies ObjectiveProgress] as const];
  }));
  return { schemaVersion: 1, attempts, objectives };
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
      const collectedClueIds = Array.isArray(legacyProgress.collectedClueIds)
        ? [...new Set(legacyProgress.collectedClueIds.filter((id): id is string => typeof id === "string"))]
        : [];
      const completedQuestIds = Array.isArray(legacyProgress.completedQuestIds)
        ? [...new Set(legacyProgress.completedQuestIds.filter((id): id is string => typeof id === "string"))]
        : [];
      const activeQuestId = typeof legacyProgress.activeQuestId === "string" ? legacyProgress.activeQuestId : null;
      const hasCampaignProgress = collectedClueIds.length > 0 || completedQuestIds.length > 0 || !!activeQuestId;
      const battleProgress = normalizeBattleProgress(profile.battleProgress);
      const chapterOrder = getCampaignChapterIds();
      const activeChapterId = typeof legacyProgress.activeChapterId === "string" ? legacyProgress.activeChapterId : "ch1";
      const activeIndex = Math.max(0, chapterOrder.indexOf(activeChapterId));
      const savedClearedChapterIds = Array.isArray(legacyProgress.bossClearedChapterIds)
        ? legacyProgress.bossClearedChapterIds.filter((id): id is string => typeof id === "string" && chapterOrder.includes(id))
        : [];
      const bossClearedChapterIds = new Set<string>(savedClearedChapterIds);
      // Preserve chapter handoffs already earned by legacy saves.
      for (const chapterId of chapterOrder.slice(0, activeIndex)) bossClearedChapterIds.add(chapterId);
      for (const bossId of battleProgress.defeatedBossIds) {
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
        finalTrialCompleted: typeof legacyProgress.finalTrialCompleted === "boolean" ? legacyProgress.finalTrialCompleted : false,
        activeQuestId,
        bossClearedChapterIds: [...bossClearedChapterIds],
        questEvidence: normalizeQuestEvidence(legacyProgress.questEvidence),
      };
      const safeCampaignProgress = isChapterUnlocked(campaignProgress, campaignProgress.activeChapterId)
        ? campaignProgress
        : { ...campaignProgress, activeChapterId: "ch1" };
      const activeQuestId = safeCampaignProgress.activeQuestId;
      const normalizedProgress = activeQuestId && !isQuestAvailable({ ...safeCampaignProgress, activeQuestId: null }, activeQuestId)
        ? { ...safeCampaignProgress, activeQuestId: null }
        : safeCampaignProgress;
      const activeQuest = getCampaignQuest(normalizedProgress.activeQuestId);
      const recoveredCampaignProgress = activeQuest
        && isQuestActivityComplete(activeQuest, normalizedProgress.questEvidence)
        ? completeQuest(normalizedProgress, activeQuest.id)
        : normalizedProgress;
      const activeBoss = getBoss(battleProgress.activeBossId);
      const battleConflictsWithCampaign = !!activeBoss && (
        activeBoss.chapterId !== recoveredCampaignProgress.activeChapterId
        || !!recoveredCampaignProgress.activeQuestId
        || !activeBoss.requiredQuestIds.every((questId) => recoveredCampaignProgress.completedQuestIds.includes(questId))
        || recoveredCampaignProgress.bossClearedChapterIds.includes(activeBoss.chapterId)
      );
      const recoveredBattleProgress = battleConflictsWithCampaign
        ? abandonActiveBoss(battleProgress)
        : battleProgress;
      const normalizedRecord = normalizeLearningRecord(profile.record);
      const { tutorialProgress: savedTutorialProgress, ...profileWithoutTutorialProgress } = profile;
      const tutorialProgress = savedTutorialProgress && typeof savedTutorialProgress === "object"
        ? normalizeTutorialProgress(savedTutorialProgress, campaignProgress.crossedBridge)
        : undefined;
      return {
        ...profileWithoutTutorialProgress,
        name: uniqueName,
        createdAt: Number.isFinite(profile.createdAt) ? profile.createdAt : 0,
        record: normalizedRecord,
        campaignProgress: recoveredCampaignProgress,
        battleProgress: recoveredBattleProgress,
        ...(tutorialProgress ? { tutorialProgress } : {}),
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
      submit: (exercise, answer, questId, selfReview) => {
        const state = get();
        const profile = state.profiles.find((item) => item.id === state.activeProfileId);
        if (!profile || !canAttemptExercise(exercise, profile.record)) return false;
        if (exercise.responseRubric && (!hasSubstantiveResponse(exercise, answer) || !hasValidSelfReview(exercise, answer, selfReview))) return false;
        if (questId && profile.campaignProgress.activeQuestId !== questId) return false;
        const attempt = createAttempt(exercise, answer, Date.now(), exercise.responseRubric ? true : undefined);
        set((current) => ({
          profiles: current.profiles.map((item) => {
            if (item.id !== profile.id) return item;
            const record = recordAttempt(item.record, attempt);
            const campaignProgress = questId && attempt.correct
              ? recordQuestActivity(item.campaignProgress, questId, exercise.objectiveId, exercise.phase)
              : item.campaignProgress;
            return { ...item, record, campaignProgress };
          }),
        }));
        return attempt.correct;
      },
      /**
       * Boss assessments are summative evidence for the encounter only.
       * They must not mutate ordinary learning phases, mastery, or review schedules.
       */
      submitBossAssessment: (exercise, answer, selfReview) => {
        const profile = get().profiles.find((item) => item.id === get().activeProfileId);
        const boss = getBoss(profile?.battleProgress.activeBossId);
        if (!profile || !boss || !answer.trim()) return false;
        if (exercise.phase !== boss.requiredPhase || !boss.requiredSubjects.includes(exercise.subject)) return false;
        const objectiveIds = getBossObjectiveIds(boss.id);
        if (!objectiveIds.includes(exercise.objectiveId)) return false;
        const objectiveOwner = (boss.assessmentChapterIds ?? [boss.chapterId])
          .flatMap(getCampaignQuestsForChapter)
          .find((quest) =>
            (quest.sourceKnowledgePointIds ?? []).includes(exercise.objectiveId)
            || (quest.sourceLanguageObjectiveIds ?? []).includes(exercise.objectiveId),
          );
        if (!objectiveOwner || objectiveOwner.subject !== exercise.subject) return false;
        if (exercise.assessmentDifficulty !== boss.difficulty) return false;
        if (boss.assessmentPoolId && !exercise.id.startsWith(`${boss.assessmentPoolId}-`)) return false;
        if (exercise.responseRubric && (!hasSubstantiveResponse(exercise, answer) || !hasValidSelfReview(exercise, answer, selfReview))) return false;
        return createAttempt(exercise, answer, Date.now(), exercise.responseRubric ? true : undefined).correct;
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
          return { ...profile, campaignProgress: started };
        }),
      })),
      completeCampaignQuest: (questId) => set((state) => {
        const quest = getCampaignQuest(questId);
        if (!quest) return state;
        return {
          profiles: state.profiles.map((profile) => {
            if (profile.id !== state.activeProfileId
              || profile.battleProgress.activeBossId
              || profile.campaignProgress.activeQuestId !== questId
              || !isQuestActivityComplete(quest, profile.campaignProgress.questEvidence)) return profile;
            return { ...profile, campaignProgress: completeQuest(profile.campaignProgress, questId) };
          }),
        };
      }),
      completeFinalTrial: () => set((state) => ({
        profiles: state.profiles.map((profile) => profile.id === state.activeProfileId
          && !profile.battleProgress.activeBossId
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
        profiles: state.profiles.map((profile) => profile.id === state.activeProfileId
          ? profile.campaignProgress.activeQuestId
            || profile.campaignProgress.bossClearedChapterIds.includes(profile.campaignProgress.activeChapterId)
            || profile.battleProgress.activeBossId
            || getBoss(bossId)?.chapterId !== profile.campaignProgress.activeChapterId
            ? profile
            : { ...profile, battleProgress: beginBoss(profile.battleProgress, bossId, profile.campaignProgress.completedQuestIds) }
          : profile),
      })),
      abandonBoss: () => set((state) => ({
        profiles: state.profiles.map((profile) => profile.id === state.activeProfileId
          ? { ...profile, battleProgress: abandonActiveBoss(profile.battleProgress) }
          : profile),
      })),
      acknowledgeBossReward: (profileId, bossId) => set((state) => ({
        profiles: state.profiles.map((profile) => {
          if (profile.id !== profileId
            || !profile.battleProgress.defeatedBossIds.includes(bossId)
            || profile.battleProgress.claimedRewardBossIds.includes(bossId)) return profile;
          return {
            ...profile,
            battleProgress: {
              ...profile.battleProgress,
              claimedRewardBossIds: [...profile.battleProgress.claimedRewardBossIds, bossId],
            },
          };
        }),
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
      version: 9,
      migrate: (persistedState, _version) => migrateProfileState(persistedState),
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
