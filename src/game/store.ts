import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  checkAnswer, completeChallenge, initialProgress,
  type AnswerResult, type DialogAction, type NpcId, type Progress,
} from "./sim/quest";
import { BRIDGE_FAR_BANK_X, CAMPAIGN_SPAWNS, SPAWN } from "./sim/world";
import { getProfileWorldProgress, initialLearnerTutorialProgress, useProfiles } from "./learning/profiles";
import { getNextCampaignChapterId, getNextCampaignQuest, isChapterComplete, isQuestAvailable } from "./content/campaigns/runtime";
import { isWithinChapterBossArenaReach } from "./sim/navigation";

export const SAVE_KEY = "learning-world-save-v1";

interface Saved extends Progress {
  pos: { x: number; z: number; rot: number };
  wrongAttempts: number;
  claimedBossRewardKeys: string[];
}

interface GameState extends Saved {
  started: boolean;
  dialog: { npc: NpcId; line: number } | null;
  mathOpen: boolean;
  feedback: AnswerResult | null;
  celebrate: boolean;
  paused: boolean;
  help: boolean;
  nearby: NpcId | null;
  learningOpen: boolean;
  poetAcademyOpen: boolean;
  setPoetAcademyOpen: (open: boolean) => void;
  setLearningOpen: (open: boolean) => void;
  startCampaignQuest: (questId: string) => void;
  startCampaignBoss: (bossId: string) => void;
  enterChapterExpedition: (chapterId: string) => void;
  advanceToNextChapter: () => void;
  completeCampaignQuest: (questId: string) => void;
  claimBossReward: (profileId: string, bossId: string, rewardXp: number, rewardCoins: number) => void;
  collectCampaignClue: (clueId: string) => void;
  resetNonce: number;
  start: () => void;
  setNearby: (n: NpcId | null) => void;
  interact: () => void;
  nextLine: () => void;
  dialogAction: (a: DialogAction) => void;
  submitAnswer: (raw: string) => void;
  closeMath: () => void;
  closeTop: () => void;
  setPaused: (p: boolean) => void;
  setHelp: (h: boolean) => void;
  closeCelebrate: () => void;
  markCrossed: () => void;
  savePos: (x: number, z: number, rot: number) => void;
  resetSave: () => void;
}

const savedDefaults = (): Saved => ({
  ...initialProgress,
  pos: { x: SPAWN.x, z: SPAWN.z, rot: SPAWN.rot },
  wrongAttempts: 0,
  claimedBossRewardKeys: [],
});

export function migrateGameSave(persistedState: unknown, version: number): Saved {
  const saved = (persistedState ?? {}) as Partial<Saved>;
  const profileState = useProfiles.getState();
  const activeProfile = profileState.profiles.find((profile) => profile.id === profileState.activeProfileId);
  const hasLegacyTutorialState = !!persistedState && typeof persistedState === "object"
    && ["stage", "xp", "coins", "rewardClaimed", "crossedBridge", "wrongAttempts"]
      .some((key) => key in (persistedState as Record<string, unknown>));
  if (version < 3 && hasLegacyTutorialState && activeProfile && !activeProfile.tutorialProgress) {
    const fallback = getProfileWorldProgress(activeProfile);
    profileState.setTutorialProgress({
      ...initialLearnerTutorialProgress,
      stage: activeProfile.campaignProgress.crossedBridge ? "solved" : saved.stage ?? fallback.stage,
      crossedBridge: !!saved.crossedBridge || activeProfile.campaignProgress.crossedBridge,
      wrongAttempts: saved.wrongAttempts ?? fallback.wrongAttempts,
    });
  }
  const defaults = savedDefaults();
  const validStages = ["none", "accepted", "clue", "solved"] as const;
  const rawPosition = saved.pos && typeof saved.pos === "object" ? saved.pos : defaults.pos;
  const finiteCoordinate = (value: unknown, fallback: number) =>
    Number.isFinite(value) && Math.abs(value as number) <= 100 ? value as number : fallback;
  const finiteCounter = (value: unknown, fallback: number, max = 1_000_000) =>
    Number.isFinite(value) ? Math.max(0, Math.min(max, Math.floor(value as number))) : fallback;
  return {
    ...defaults,
    stage: validStages.includes(saved.stage as typeof validStages[number]) ? saved.stage! : defaults.stage,
    xp: finiteCounter(saved.xp, defaults.xp),
    coins: finiteCounter(saved.coins, defaults.coins),
    rewardClaimed: typeof saved.rewardClaimed === "boolean" ? saved.rewardClaimed : defaults.rewardClaimed,
    crossedBridge: typeof saved.crossedBridge === "boolean" ? saved.crossedBridge : defaults.crossedBridge,
    wrongAttempts: finiteCounter(saved.wrongAttempts, defaults.wrongAttempts, 10_000),
    claimedBossRewardKeys: [...new Set((Array.isArray(saved.claimedBossRewardKeys) ? saved.claimedBossRewardKeys : [])
      .filter((key): key is string => typeof key === "string" && key.includes(":")))],
    pos: {
      x: finiteCoordinate(rawPosition.x, defaults.pos.x),
      z: finiteCoordinate(rawPosition.z, defaults.pos.z),
      rot: Number.isFinite(rawPosition.rot) ? (rawPosition.rot as number) % (Math.PI * 2) : defaults.pos.rot,
    },
  };
}

export const useGame = create<GameState>()(
  persist(
    (set, get) => ({
      ...savedDefaults(),
      started: false,
      dialog: null,
      mathOpen: false,
      feedback: null,
      celebrate: false,
      paused: false,
      help: false,
      nearby: null,
      learningOpen: false,
  poetAcademyOpen: false,
      setLearningOpen: (learningOpen) => set({ learningOpen }),
      setPoetAcademyOpen: (poetAcademyOpen) => set({ poetAcademyOpen }),
      enterChapterExpedition: (chapterId) => {
        const spawn = CAMPAIGN_SPAWNS[chapterId as keyof typeof CAMPAIGN_SPAWNS];
        if (!spawn) return;
        const profileState = useProfiles.getState();
        const profile = profileState.profiles.find((item) => item.id === profileState.activeProfileId);
        const currentChapterId = profile?.campaignProgress.activeChapterId;
        if (!profile || profile.campaignProgress.activeQuestId
          || getNextCampaignChapterId(currentChapterId ?? "") !== chapterId
          || !isChapterComplete(profile.campaignProgress, currentChapterId ?? "")) return;
        profileState.activateCampaignChapter(chapterId);
        const updated = useProfiles.getState().profiles.find((item) => item.id === profileState.activeProfileId);
        if (updated?.campaignProgress.activeChapterId !== chapterId) return;
        set((state) => ({
          pos: { x: spawn.x, z: spawn.z, rot: spawn.rot },
          nearby: null,
          dialog: null,
          resetNonce: state.resetNonce + 1,
        }));
      },
      advanceToNextChapter: () => {
        const profileState = useProfiles.getState();
        const profile = profileState.profiles.find((item) => item.id === profileState.activeProfileId);
        if (!profile) return;
        const nextChapterId = getNextCampaignChapterId(profile.campaignProgress.activeChapterId);
        if (nextChapterId) get().enterChapterExpedition(nextChapterId);
      },
      startCampaignBoss: (bossId) => {
        const profileState = useProfiles.getState();
        const profile = profileState.profiles.find((item) => item.id === profileState.activeProfileId);
        if (!profile || profile.campaignProgress.activeQuestId || isChapterComplete(profile.campaignProgress, profile.campaignProgress.activeChapterId)) return;
        if (!isWithinChapterBossArenaReach(get().pos, profile.campaignProgress.activeChapterId)) return;
        profileState.startBoss(bossId);
        const updated = useProfiles.getState().profiles.find((item) => item.id === profileState.activeProfileId);
        if (updated?.battleProgress.activeBossId === bossId) set({ learningOpen: true });
      },
      startCampaignQuest: (questId) => {
        const profileState = useProfiles.getState();
        const profile = profileState.profiles.find((item) => item.id === profileState.activeProfileId);
        if (!profile || profile.battleProgress.activeBossId || !isQuestAvailable(profile.campaignProgress, questId)) return;
        profileState.startCampaignQuest(questId);
        const updated = useProfiles.getState().profiles.find((item) => item.id === profileState.activeProfileId);
        set({ learningOpen: updated?.campaignProgress.activeQuestId === questId });
      },
      completeCampaignQuest: (questId) => {
        useProfiles.getState().completeCampaignQuest(questId);
      },
      claimBossReward: (profileId, bossId, rewardXp, rewardCoins) => {
        if (!profileId.trim() || !bossId.trim()) return;
        const rewardKey = `${profileId}:${bossId}`;
        set((state) => {
          if (state.claimedBossRewardKeys.includes(rewardKey)) return {};
          const safeXp = Number.isFinite(rewardXp) ? Math.max(0, Math.floor(rewardXp)) : 0;
          const safeCoins = Number.isFinite(rewardCoins) ? Math.max(0, Math.floor(rewardCoins)) : 0;
          return {
            xp: state.xp + safeXp,
            coins: state.coins + safeCoins,
            claimedBossRewardKeys: [...state.claimedBossRewardKeys, rewardKey],
          };
        });
      },
      collectCampaignClue: (clueId) => {
        const profileState = useProfiles.getState();
        const profile = profileState.profiles.find((item) => item.id === profileState.activeProfileId);
        if (!profile) return;
        profileState.collectCampaignClue(clueId);
      },
      resetNonce: 0,
      start: () => {
        const before = get();
        if (before.stage === "solved" && before.pos.x > BRIDGE_FAR_BANK_X) {
          useProfiles.getState().markCampaignBridgeCrossed();
        }
        set((s) => {
          const crossedBridge = s.crossedBridge || (s.stage === "solved" && s.pos.x > BRIDGE_FAR_BANK_X);
          return { started: true, ...(crossedBridge !== s.crossedBridge ? { crossedBridge } : {}) };
        });
      },
      setNearby: (nearby) => set({ nearby }),
      interact: () => {
        const s = get();
        if (!s.started || s.dialog || s.mathOpen || s.learningOpen || s.paused || s.celebrate || s.help || !s.nearby) return;
        set({ dialog: { npc: s.nearby, line: 0 } });
      },
      nextLine: () => {
        const d = get().dialog;
        if (d) set({ dialog: { ...d, line: d.line + 1 } });
      },
      dialogAction: (a) => {
        const s = get();
        if (a === "startChapterQuest") {
          const profileState = useProfiles.getState();
          const profile = profileState.profiles.find((item) => item.id === profileState.activeProfileId);
          const nextQuest = profile ? getNextCampaignQuest(profile.campaignProgress) : undefined;
          if (nextQuest) s.startCampaignQuest(nextQuest.id);
          set({ dialog: null });
          return;
        }
        if (a === "recordForestPattern" || a === "recordCityBlueprint" || a === "recordHeritageInscription") {
          const clueByAction = {
            recordForestPattern: "forest-pattern-observation",
            recordCityBlueprint: "city-blueprint-observation",
            recordHeritageInscription: "heritage-inscription-observation",
          } as const;
          s.collectCampaignClue(clueByAction[a]);
          set({ dialog: null });
        } else if (a === "accept" && s.stage === "none") {
          useProfiles.getState().setTutorialStage("accepted");
          set({ stage: "accepted", dialog: null });
        } else if (a === "startMath") {
          const stage = s.stage === "accepted" ? "clue" : s.stage;
          useProfiles.getState().setTutorialStage(stage);
          set({ stage, dialog: null, mathOpen: true, feedback: null });
        } else set({ dialog: null });
      },
      submitAnswer: (raw) => {
        const s = get();
        if (s.stage !== "clue") return;
        const res = checkAnswer(raw, s.wrongAttempts);
        if (res.correct) {
          useProfiles.getState().setTutorialStage("solved");
          set({ ...completeChallenge(s), feedback: res, mathOpen: false, celebrate: true });
        } else {
          const counts = /^\d/.test(raw.trim());
          const wrongAttempts = counts ? s.wrongAttempts + 1 : s.wrongAttempts;
          useProfiles.getState().setTutorialWrongAttempts(wrongAttempts);
          set({ feedback: res, wrongAttempts });
        }
      },
      closeMath: () => set({ mathOpen: false, feedback: null }),
      closeTop: () => {
        const s = get();
        if (s.celebrate) set({ celebrate: false });
        else if (s.mathOpen) set({ mathOpen: false, feedback: null });
        else if (s.learningOpen) set({ learningOpen: false });
        else if (s.poetAcademyOpen) set({ poetAcademyOpen: false });
        else if (s.dialog) set({ dialog: null });
        else if (s.help) set({ help: false });
        else if (s.started) {
          const profileState = useProfiles.getState();
          const activeBossId = profileState.profiles
            .find((profile) => profile.id === profileState.activeProfileId)?.battleProgress.activeBossId;
          if (activeBossId) {
            if (s.paused) set({ paused: false });
            return;
          }
          set({ paused: !s.paused });
        }
      },
      setPaused: (paused) => {
        const profileState = useProfiles.getState();
        const activeBossId = profileState.profiles
          .find((profile) => profile.id === profileState.activeProfileId)?.battleProgress.activeBossId;
        if (paused && activeBossId) return;
        set({ paused });
      },
      setHelp: (help) => set({ help }),
      closeCelebrate: () => set({ celebrate: false }),
      markCrossed: () => {
        if (get().stage !== "solved") return;
        useProfiles.getState().markCampaignBridgeCrossed();
        set({ crossedBridge: true });
      },
      savePos: (x, z, rot) => set({ pos: { x, z, rot } }),
      resetSave: () => {
        useProfiles.getState().resetAllCampaignProgress();
        set((s) => ({ ...savedDefaults(), dialog: null, mathOpen: false, feedback: null, celebrate: false, paused: false, learningOpen: false, resetNonce: s.resetNonce + 1 }));
      },
    }),
    {
      name: SAVE_KEY,
      version: 5,
      migrate: migrateGameSave,
      merge: (persistedState, currentState) => ({
        ...currentState,
        ...migrateGameSave(persistedState, 5),
      }),
      partialize: (s): Saved => ({
        stage: s.stage, xp: s.xp, coins: s.coins, rewardClaimed: s.rewardClaimed,
        crossedBridge: s.crossedBridge, pos: s.pos, wrongAttempts: s.wrongAttempts,
        claimedBossRewardKeys: s.claimedBossRewardKeys,
      }),
    },
  ),
);