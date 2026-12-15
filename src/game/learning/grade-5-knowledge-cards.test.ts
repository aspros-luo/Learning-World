import { describe, expect, it } from "vitest";
import campaign from "../content/campaigns/grade-5-main.json";
import knowledgePack from "./grade-5-knowledge-cards.json";

describe("Chapter 1 handbook knowledge cards", () => {
  it("provides one reference card for every Chapter 1 objective", () => {
    const chapter = campaign.chapters.find((item) => item.id === "ch1");
    const objectiveIds = new Set(chapter?.quests.flatMap((quest) => quest.activityObjectiveIds ?? []));
    expect(knowledgePack.cards).toHaveLength(12);
    expect(new Set(knowledgePack.cards.map((card) => card.objectiveId))).toEqual(objectiveIds);
    expect(knowledgePack.cards.every((card) => card.title && card.summary && card.remember && card.example)).toBe(true);
  });

  it("keeps all three subjects represented", () => {
    expect(new Set(knowledgePack.cards.map((card) => card.subject))).toEqual(new Set(["chinese", "math", "english"]));
  });
});
