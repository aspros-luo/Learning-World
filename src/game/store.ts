import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  checkAnswer, completeChallenge, initialProgress,
  type AnswerResult, type DialogAction, type NpcId, type Progress,
} from "./sim/quest";
import { BRIDGE_FAR_BANK_X, CITY_SPAWN, FOREST_SPAWN, HERITAGE_SPAWN, TRIAL_SPAWN, SPAWN } from "./sim/world";
import { useProfiles } from "./learning/profiles";
import { isChapterComplete, isFirstChapterComplete, isQuestAvailable } from "./content/campaigns/runtime";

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
  finalTrialOpen: boolean;
  setLearningOpen: (open: boolean) => void;
  startFinalTrial: () => void;
  closeFinalTrial: () => void;
  completeFinalTrial: () => void;
  startCampaignQuest: (questId: string) => void;
  enterForestExpedition: () => void;
  enterCityExpedition: () => void;
  enterHeritageExpedition: () => void;
  enterFinalTrialExpedition: () => void;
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
      finalTrialOpen: false,
      setLearningOpen: (learningOpen) => set({ learningOpen }),
      setPoetAcademyOpen: (poetAcademyOpen) => set({ poetAcademyOpen }),
      startFinalTrial: () => {
        const state = useProfiles.getState();
        const profile = state.profiles.find((item) => item.id === state.activeProfileId);
        if (!profile || profile.campaignProgress.activeChapterId !== "ch5" || profile.campaignProgress.finalTrialCompleted
          || !isChapterComplete({ ...profile.campaignProgress, finalTrialCompleted: true }, "ch5")) return;
        set({ finalTrialOpen: true, dialog: null });
      },
      closeFinalTrial: () => set({ finalTrialOpen: false }),
      completeFinalTrial: () => {
        useProfiles.getState().completeFinalTrial();
        set({ finalTrialOpen: false });
      },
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
          nearby: null, dialog: null, finalTrialOpen: false,
          resetNonce: state.resetNonce + 1,
        }));
      },
      startCampaignQuest: (questId) => {
        const profileState = useProfiles.getState();
        const profile = profileState.profiles.find((item) => item.id === profileState.activeProfileId);
        if (!profile || profile.battleProgress.activeBossId || !isQuestAvailable(profile.campaignProgress, questId)) return;
        profileState.startCampaignQuest(questId);
        set({ learningOpen: true });
      },
      completeCampaignQuest: (questId) => {
        useProfiles.getState().completeCampaignQuest(questId);
      },
      collectCampaignClue: (clueId) => {
        const profileState = useProfiles.getState();
        const profile = profileState.profiles.find((item) => item.id === profileState.activeProfileId);
        if (!profile?.campaignProgress.crossedBridge || !profile.campaignProgress.lighthouseBriefed) return;
        profileState.collectCampaignClue(clueId);
      },
      resetNonce: 0,
      start: () => {
        const before = get();
        if (before.stage === "solved" && before.pos.x > BRIDGE_FAR_BANK_X) {
          useProfiles.getState().markCampaignBridgeCrossed();
        }
        const profileState = useProfiles.getState();
        const profile = profileState.profiles.find((item) => item.id === profileState.activeProfileId);
        const shouldBrief = before.stage === "solved"
          && before.pos.x > BRIDGE_FAR_BANK_X
          && !profile?.campaignProgress.lighthouseBriefed;
        set((s) => {
          const crossedBridge = s.crossedBridge || (s.stage === "solved" && s.pos.x > BRIDGE_FAR_BANK_X);
          return {
            started: true,
            ...(crossedBridge !== s.crossedBridge ? { crossedBridge } : {}),
            ...(shouldBrief && !s.dialog ? { dialog: { npc: "keeper" as const, line: 0 } } : {}),
          };
        });
      },
      setNearby: (nearby) => set({ nearby }),
      interact: () => {
        const s = get();
        if (!s.started || s.dialog || s.mathOpen || s.learningOpen || s.finalTrialOpen || s.paused || s.celebrate || s.help || !s.nearby) return;
        set({ dialog: { npc: s.nearby, line: 0 } });
      },
      nextLine: () => {
        const d = get().dialog;
        if (d) set({ dialog: { ...d, line: d.line + 1 } });
      },
      dialogAction: (a) => {
        const s = get();
        if (a === "enterForest") {
          s.enterForestExpedition();
          return;
        }
        if (a === "enterCity") {
          s.enterCityExpedition();
          return;
        }
        if (a === "enterHeritage") {
          s.enterHeritageExpedition();
          return;
        }
        if (a === "enterFinalTrial") {
          s.enterFinalTrialExpedition();
          return;
        }
        if (a === "startFinalTrial") {
          s.startFinalTrial();
          return;
        }
        const campaignQuestByAction = {
          startChineseQuest: "ch1-chinese-observation",
          startMathQuest: "ch1-math-number-tools",
          startEnglishQuest: "ch1-english-first-contact",
          startForestChineseQuest: "ch2-chinese-reading",
          startForestMathQuest: "ch2-math-patterns",
          startForestEnglishQuest: "ch2-english-world",
          startCityChineseQuest: "ch3-chinese-expression",
          startCityMathQuest: "ch3-math-modeling",
          startCityEnglishQuest: "ch3-english-cooperation",
          startHeritageChineseQuest: "ch4-poetry-academy",
          startHeritageMathQuest: "ch4-math-data",
          startHeritageEnglishQuest: "ch4-english-culture",
          startTrialChineseQuest: "ch5-chinese-synthesis",
          startTrialMathQuest: "ch5-math-synthesis",
          startTrialEnglishQuest: "ch5-english-synthesis",
        } as const;
        if (a in campaignQuestByAction) {
          const questId = campaignQuestByAction[a as keyof typeof campaignQuestByAction];
          s.startCampaignQuest(questId);
          set({ dialog: null });
          return;
        }
        if (a === "recordObservation" || a === "recordSupplies" || a === "recordSignal" || a === "recordForestPattern" || a === "recordCityBlueprint" || a === "recordHeritageInscription") {
          const clueByAction = {
            recordObservation: "village-observation",
            recordSupplies: "supply-manifest",
            recordSignal: "distant-message",
            recordForestPattern: "forest-pattern-observation",
            recordCityBlueprint: "city-blueprint-observation",
            recordHeritageInscription: "heritage-inscription-observation",
          } as const;
          s.collectCampaignClue(clueByAction[a]);
          set({ dialog: null });
        } else if (a === "accept" && s.stage === "none") set({ stage: "accepted", dialog: null });
        else if (a === "briefed" && s.stage === "solved") {
          const profileState = useProfiles.getState();
          const profile = profileState.profiles.find((item) => item.id === profileState.activeProfileId);
          if (profile?.campaignProgress.crossedBridge) {
            profileState.briefCampaign();
            set({ lighthouseBriefed: true, dialog: null });
          } else set({ dialog: null });
        } else if (a === "startMath") {
          set({ stage: s.stage === "accepted" ? "clue" : s.stage, dialog: null, mathOpen: true, feedback: null });
        } else set({ dialog: null });
      },
      submitAnswer: (raw) => {
        const s = get();
        if (s.stage !== "clue") return;
        const res = checkAnswer(raw, s.wrongAttempts);
        if (res.correct) {
          set({ ...completeChallenge(s), feedback: res, mathOpen: false, celebrate: true });
        } else {
          const counts = /^\d/.test(raw.trim());
          set({ feedback: res, wrongAttempts: counts ? s.wrongAttempts + 1 : s.wrongAttempts });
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
        else if (s.finalTrialOpen) set({ finalTrialOpen: false });
        else if (s.help) set({ help: false });
        else if (s.started) set({ paused: !s.paused });
      },
      setPaused: (paused) => set({ paused }),
      setHelp: (help) => set({ help }),
      closeCelebrate: () => set({ celebrate: false }),
      markCrossed: () => {
        if (get().stage !== "solved") return;
        useProfiles.getState().markCampaignBridgeCrossed();
        const profileState = useProfiles.getState();
        const profile = profileState.profiles.find((item) => item.id === profileState.activeProfileId);
        set((s) => ({
          crossedBridge: true,
          ...(!profile?.campaignProgress.lighthouseBriefed && s.stage === "solved" && !s.dialog
            ? { dialog: { npc: "keeper" as const, line: 0 } }
            : {}),
        }));
      },
      savePos: (x, z, rot) => set({ pos: { x, z, rot } }),
      resetSave: () => {
        useProfiles.getState().resetAllCampaignProgress();
        set((s) => ({ ...savedDefaults(), dialog: null, mathOpen: false, feedback: null, celebrate: false, paused: false, learningOpen: false, finalTrialOpen: false, resetNonce: s.resetNonce + 1 }));
      },
    }),
    {
      name: SAVE_KEY,
      version: 2,
      migrate: (persistedState, _version) => {
        const saved = (persistedState ?? {}) as Partial<Saved>;
        return {
          ...savedDefaults(),
          ...saved,
        };
      },
      partialize: (s): Saved => ({
        stage: s.stage, xp: s.xp, coins: s.coins, rewardClaimed: s.rewardClaimed,
        crossedBridge: s.crossedBridge, lighthouseBriefed: s.lighthouseBriefed, pos: s.pos, wrongAttempts: s.wrongAttempts,
      }),
    },
  ),
);