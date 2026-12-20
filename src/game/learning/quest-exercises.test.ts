import { describe, expect, it } from "vitest";
import campaign from "../content/campaigns/grade-5-main.json";
import starterPack from "./grade-5-starter.json";
import { getExercisesForQuest } from "./engine";
import type { Exercise } from "./types";

const exercises = starterPack.exercises as unknown as Exercise[];

describe("quest-scoped mainline exercise selection", () => {
  it("keeps repeated objectives transfer-only and supplies a quest-specific transfer exercise", () => {
    const uses = new Map<string, Array<{ questId: string; phases: string[] }>>();
    for (const chapter of campaign.chapters) {
      for (const quest of chapter.quests) {
        for (const objectiveId of quest.activityObjectiveIds ?? []) {
          const objectiveUses = uses.get(objectiveId) ?? [];
          objectiveUses.push({
            questId: quest.id,
            phases: quest.requiredActivityPhases ?? [],
          });
          uses.set(objectiveId, objectiveUses);
        }
      }
    }

    const repeatedUses = [...uses.entries()].filter(([, objectiveUses]) => objectiveUses.length > 1);
    expect(repeatedUses.length).toBeGreaterThan(0);

    for (const [objectiveId, objectiveUses] of repeatedUses) {
      for (const laterUse of objectiveUses.slice(1)) {
        expect(laterUse.phases, `${laterUse.questId}:${objectiveId}`).toEqual(["transfer"]);
        const selected = getExercisesForQuest(
          exercises,
          laterUse.questId,
          objectiveId,
          "transfer",
        );
        expect(
          selected.some((exercise) => exercise.campaignQuestId === laterUse.questId),
          `${laterUse.questId}:${objectiveId} must have its own authored transfer exercise`,
        ).toBe(true);
        const sharedVariants = exercises.filter((exercise) =>
          exercise.campaignQuestId === undefined
          && exercise.objectiveId === objectiveId
          && exercise.phase === "transfer",
        );
        for (const exercise of selected.filter((item) => item.campaignQuestId === laterUse.questId)) {
          expect(sharedVariants.some((shared) =>
            shared.prompt === exercise.prompt || shared.contextText === exercise.contextText,
          ), `${laterUse.questId}:${objectiveId} must not reuse the first-teaching prompt or context`).toBe(false);
        }
      }
    }
  });

  it("falls back to the shared exercise for a first-teaching quest without a dedicated variant", () => {
    const selected = getExercisesForQuest(
      exercises,
      "ch1-math-number-tools",
      "ma5-u2-kp01",
      "understand",
    );
    expect(selected.length).toBeGreaterThan(0);
    expect(selected.every((exercise) => exercise.campaignQuestId === undefined)).toBe(true);
  });
});
