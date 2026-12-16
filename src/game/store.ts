import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  checkAnswer, initialProgress,
  type AnswerResult, type DialogAction, type NpcId, type Progress,
} from "./sim/quest";
import { BRIDGE_FAR_BANK_X, CITY_SPAWN, FOREST_SPAWN, HERITAGE_SPAWN, TRIAL_SPAWN, SPAWN, SECOND_SEMESTER_SPAWNS } from "./sim/world";
import { getProfileWorldProgress, initialLearnerTutorialProgress, useProfiles } from "./learning/profiles";
import { getNextCampaignChapterId, getNextCampaignQuest, isChapterComplete, isFirstChapterComplete, isQuestAvailable } from "./content/campaigns/runtime";
import { isWithinChapterBossArenaReach } from "./sim/navigation";

export const SAVE_KEY = "learning-world-save-v1";

interface Saved extends Progress {
  pos: { x: number; z: number; rot: number };
  wrongAttempts: number;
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
  enterForestExpedition: () => void;
  enterCityExpedition: () => void;
  enterHeritageExpedition: () => void;
  enterFinalTrialExpedition: () => void;
  enterSecondSemesterExpedition: (chapterId: string) => void;
  advanceToNextChapter: () => void;
  completeCampaignQuest: (questId: string) => void;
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
});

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
      enterForestExpedition: () => {
        const profileState = useProfiles.getState();
        const profile = profileState.profiles.find((item) => item.id === profileState.activeProfileId);
        if (!profile || profile.campaignProgress.activeQuestId || !isFirstChapterComplete(profile.campaignProgress)) return;
        profileState.activateCampaignChapter("ch2");
        const updated = useProfiles.getState().profiles.find((item) => item.id === profileState.activeProfileId);
        if (updated?.campaignProgress.activeChapterId !== "ch2") return;
        set((state) => ({
          pos: { x: FOREST_SPAWN.x, z: FOREST_SPAWN.z, rot: FOREST_SPAWN.rot },
          nearby: null,
          dialog: null,
          resetNonce: state.resetNonce + 1,
        }));
      },
      enterCityExpedition: () => {
        const profileState = useProfiles.getState();
        const profile = profileState.profiles.find((item) => item.id === profileState.activeProfileId);
        if (!profile || profile.campaignProgress.activeQuestId || !isChapterComplete(profile.campaignProgress, "ch2")) return;
        profileState.activateCampaignChapter("ch3");
        const updated = useProfiles.getState().profiles.find((item) => item.id === profileState.activeProfileId);
        if (updated?.campaignProgress.activeChapterId !== "ch3") return;
        set((state) => ({
          pos: { x: CITY_SPAWN.x, z: CITY_SPAWN.z, rot: CITY_SPAWN.rot },
          nearby: null,
          dialog: null,
          resetNonce: state.resetNonce + 1,
        }));
      },
      enterHeritageExpedition: () => {
        const profileState = useProfiles.getState();
        const profile = profileState.profiles.find((item) => item.id === profileState.activeProfileId);
        if (!profile || profile.campaignProgress.activeQuestId || !isChapterComplete(profile.campaignProgress, "ch3")) return;
        profileState.activateCampaignChapter("ch4");
        const updated = useProfiles.getState().profiles.find((item) => item.id === profileState.activeProfileId);
        if (updated?.campaignProgress.activeChapterId !== "ch4") return;
        set((state) => ({
          pos: { x: HERITAGE_SPAWN.x, z: HERITAGE_SPAWN.z, rot: HERITAGE_SPAWN.rot },
          nearby: null,
          dialog: null,
          resetNonce: state.resetNonce + 1,
        }));
      },
      enterFinalTrialExpedition: () => {
        const profileState = useProfiles.getState();
        const profile = profileState.profiles.find((item) => item.id === profileState.activeProfileId);
        if (!profile || profile.campaignProgress.activeQuestId || !isChapterComplete(profile.campaignProgress, "ch4")) return;
        profileState.activateCampaignChapter("ch5");
        const updated = useProfiles.getState().profiles.find((item) => item.id === profileState.activeProfileId);
        if (updated?.campaignProgress.activeChapterId !== "ch5") return;
        set((state) => ({
          pos: { x: TRIAL_SPAWN.x, z: TRIAL_SPAWN.z, rot: TRIAL_SPAWN.rot },
          nearby: null, dialog: null,
          resetNonce: state.resetNonce + 1,
        }));
      },
      enterSecondSemesterExpedition: (chapterId) => {
        const spawn = SECOND_SEMESTER_SPAWNS[chapterId as keyof typeof SECOND_SEMESTER_SPAWNS];
        if (!spawn) return;
        const profileState = useProfiles.getState();
        const profile = profileState.profiles.find((item) => item.id === profileState.activeProfileId);
        const currentChapterId = profile?.campaignProgress.activeChapterId;
        if (!profile || profile.campaignProgress.activeQuestId || getNextCampaignChapterId(currentChapterId ?? "") !== chapterId || !isChapterComplete(profile.campaignProgress, currentChapterId ?? "")) return;
        profileState.activateCampaignChapter(chapterId);
        const updated = useProfiles.getState().profiles.find((item) => item.id === profileState.activeProfileId);
        if (updated?.campaignProgress.activeChapterId !== chapterId) return;
        set((state) => ({ pos: { x: spawn.x, z: spawn.z, rot: spawn.rot }, nearby: null, dialog: null, resetNonce: state.resetNonce + 1 }));
      },
      advanceToNextChapter: () => {
        const profileState = useProfiles.getState();
        const profile = profileState.profiles.find((item) => item.id === profileState.activeProfileId);
        if (!profile || profile.campaignProgress.activeQuestId
          || !isChapterComplete(profile.campaignProgress, profile.campaignProgress.activeChapterId)) return;
        const nextChapterId = getNextCampaignChapterId(profile.campaignProgress.activeChapterId);
        if (nextChapterId === "ch2") get().enterForestExpedition();
        else if (nextChapterId === "ch3") get().enterCityExpedition();
        else if (nextChapterId === "ch4") get().enterHeritageExpedition();
        else if (nextChapterId === "ch5") get().enterFinalTrialExpedition();
        else if (nextChapterId && nextChapterId in SECOND_SEMESTER_SPAWNS) get().enterSecondSemesterExpedition(nextChapterId);
      },
      startCampaignBoss: (bossId) => {
        const profileState = useProfiles.getState();
        const profile = profileState.profiles.find((item) => item.id === profileState.activeProfileId);
        if (!profile || profile.campaignProgress.activeQuestId) return;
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
          const tutorialProgress = useProfiles.getState().completeTutorialChallenge();
          set({ ...tutorialProgress, feedback: res, mathOpen: false, celebrate: true });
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
        else if (s.started) set({ paused: !s.paused });
      },
      setPaused: (paused) => set({ paused }),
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
      version: 3,
      migrate: (persistedState, version) => {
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
            xp: saved.xp ?? fallback.xp,
            coins: saved.coins ?? fallback.coins,
            rewardClaimed: !!saved.rewardClaimed || activeProfile.campaignProgress.crossedBridge,
            crossedBridge: !!saved.crossedBridge || activeProfile.campaignProgress.crossedBridge,
            wrongAttempts: saved.wrongAttempts ?? fallback.wrongAttempts,
          });
        }
        return {
          ...savedDefaults(),
          ...saved,
        };
      },
      partialize: (s): Saved => ({
        stage: s.stage, xp: s.xp, coins: s.coins, rewardClaimed: s.rewardClaimed,
        crossedBridge: s.crossedBridge, pos: s.pos, wrongAttempts: s.wrongAttempts,
      }),
    },
  ),
);