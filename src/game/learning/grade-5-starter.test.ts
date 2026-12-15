import { describe, expect, it } from "vitest";
import pack from "./grade-5-starter.json";
import type { Exercise, LearningPhase } from "./types";

const exercises = pack.exercises as Exercise[];
const requiredPhases: LearningPhase[] = ["understand", "apply", "transfer", "review"];

describe("Grade 5 starter-pack integrity", () => {
  it("covers 74 objectives with all four learning phases and distinct contexts", () => {
    const byObjective = new Map<string, Exercise[]>();
    for (const exercise of exercises) {
      const group = byObjective.get(exercise.objectiveId) ?? [];
      group.push(exercise);
      byObjective.set(exercise.objectiveId, group);
    }

    expect(exercises).toHaveLength(296);
    expect(byObjective.size).toBe(74);

    for (const [objectiveId, group] of byObjective) {
      expect(group, objectiveId).toHaveLength(4);
      expect(new Set(group.map((exercise) => exercise.phase)), objectiveId).toEqual(new Set(requiredPhases));
      expect(new Set(group.map((exercise) => exercise.context)).size, objectiveId).toBe(4);
    }
  });

  it("references existing choice IDs from every accepted choice answer", () => {
    for (const exercise of exercises) {
      if (exercise.answer.kind !== "choice") continue;
      const choiceIds = new Set((exercise.choices ?? []).map((choice) => choice.id));
      expect(choiceIds.size, exercise.id).toBe((exercise.choices ?? []).length);
      for (const acceptedId of exercise.answer.accepted) {
        expect(choiceIds.has(acceptedId), `${exercise.id} accepts missing choice ${acceptedId}`).toBe(true);
      }
    }
  });

  it("gives English learners task-specific hints instead of one generic hint", () => {
    const english = exercises.filter((exercise) => exercise.subject === "english");
    expect(english).toHaveLength(24);
    expect(english.every((exercise) => exercise.hint.trim().length > 0)).toBe(true);
    expect(english.some((exercise) =>
      exercise.hint === "先看懂情境，再找关键词和句子中的关系。"
    )).toBe(false);
  });
});
