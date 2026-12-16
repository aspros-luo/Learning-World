import { describe, expect, it } from "vitest";
import campaign from "../content/campaigns/grade-5-main.json";
import knowledgePack from "./grade-5-knowledge-cards.json";
import starterPack from "./grade-5-starter.json";

describe("Grade 5 handbook knowledge cards", () => {
  it("provides one reference card for every mainline objective across all eight chapters", () => {
    const objectiveIds = new Set(campaign.chapters.flatMap((chapter) =>
      chapter.quests.flatMap((quest) => quest.activityObjectiveIds ?? []),
    ));
    expect(objectiveIds.size).toBe(150);
    expect(knowledgePack.cards).toHaveLength(objectiveIds.size);
    expect(new Set(knowledgePack.cards.map((card) => card.objectiveId))).toEqual(objectiveIds);
    expect(new Set(knowledgePack.cards.map((card) => card.objectiveId)).size).toBe(knowledgePack.cards.length);
    expect(knowledgePack.cards.every((card) => card.title && card.summary && card.remember && card.example)).toBe(true);
  });

  it("keeps each card aligned with its source exercise subject", () => {
    const subjectByObjective = new Map(starterPack.exercises.map((exercise) => [exercise.objectiveId, exercise.subject]));
    for (const card of knowledgePack.cards) {
      expect(card.subject, card.objectiveId).toBe(subjectByObjective.get(card.objectiveId));
    }
  });

  it("keeps all three subjects represented", () => {
    expect(new Set(knowledgePack.cards.map((card) => card.subject))).toEqual(new Set(["chinese", "math", "english"]));
  });
});

describe("second-semester handbook content quality", () => {
  it("includes specific Chinese evidence and writing guidance rather than generic placeholders", () => {
    const chinese = knowledgePack.cards.filter(card => card.subject === "chinese" && card.objectiveId.startsWith("zh5-u9"));
    expect(chinese.length).toBeGreaterThan(0);
    expect(chinese.every(card => card.example.includes("材料：") && card.remember.length > 20)).toBe(true);
  });

  it("includes worked examples for second-semester Math cards", () => {
    const math = knowledgePack.cards.filter(card => card.subject === "math" && /^ma5-u(9|1[0-6])-/.test(card.objectiveId));
    expect(math).toHaveLength(42);
    expect(math.every(card => card.example.includes("例题：") && card.example.includes("答案："))).toBe(true);
  });
});
