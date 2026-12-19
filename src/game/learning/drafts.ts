import { create } from "zustand";
import { persist } from "zustand/middleware";

export interface LearningDraft {
  answer: string;
  rubricChecks: string[];
  rubricEvidence: Record<string, string>;
  updatedAt: number;
}

interface LearningDraftState {
  drafts: Record<string, LearningDraft>;
  saveDraft: (learnerId: string, exerciseId: string, draft: LearningDraft) => void;
  clearDraft: (learnerId: string, exerciseId: string) => void;
}

export function normalizeLearningDrafts(value: unknown): Record<string, LearningDraft> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return Object.fromEntries(Object.entries(value).flatMap(([key, raw]) => {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return [];
    const draft = raw as Partial<LearningDraft>;
    if (typeof draft.answer !== "string" || !Array.isArray(draft.rubricChecks)
      || !draft.rubricChecks.every((item) => typeof item === "string")) return [];
    return [[key, {
      answer: draft.answer,
      rubricChecks: [...new Set(draft.rubricChecks)],
      rubricEvidence: draft.rubricEvidence && typeof draft.rubricEvidence === "object" && !Array.isArray(draft.rubricEvidence)
        ? Object.fromEntries(Object.entries(draft.rubricEvidence).filter((entry): entry is [string, string] => typeof entry[1] === "string"))
        : {},
      updatedAt: Number.isFinite(draft.updatedAt) ? draft.updatedAt! : 0,
    }]];
  }));
}

export function getLearningDraftKey(learnerId: string, exerciseId: string): string {
  return `${learnerId}::${exerciseId}`;
}

export const useLearningDrafts = create<LearningDraftState>()(
  persist(
    (set) => ({
      drafts: {},
      saveDraft: (learnerId, exerciseId, draft) => set((state) => ({
        drafts: { ...state.drafts, [getLearningDraftKey(learnerId, exerciseId)]: draft },
      })),
      clearDraft: (learnerId, exerciseId) => set((state) => {
        const drafts = { ...state.drafts };
        delete drafts[getLearningDraftKey(learnerId, exerciseId)];
        return { drafts };
      }),
    }),
    {
      name: "learning-world-drafts-v1",
      version: 1,
      migrate: (persistedState) => {
        const saved = persistedState as Partial<LearningDraftState> | undefined;
        return { drafts: normalizeLearningDrafts(saved?.drafts) };
      },
      merge: (persistedState, currentState) => {
        const saved = persistedState as Partial<LearningDraftState> | undefined;
        return { ...currentState, drafts: normalizeLearningDrafts(saved?.drafts) };
      },
      partialize: (state) => ({ drafts: state.drafts }),
    },
  ),
);
