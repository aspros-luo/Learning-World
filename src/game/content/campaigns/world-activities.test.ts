import { describe, expect, it } from "vitest";
import { getCampaignQuestsForChapter } from "./runtime";
import {
  getWorldActivityForQuest,
  isWorldActivityAvailable,
  WORLD_ACTIVITY_CONTENT_BY_QUEST,
  WORLD_ACTIVITY_QUESTS,
  WORLD_ACTIVITY_STATIONS,
  getWorldActivityCardOrder,
  getWorldActivityTotalCost,
  isWorldActivityComplete,
} from "./world-activities";
import { INTERACTABLES } from "../../sim/world";

describe("chapter one world activities", () => {
  it("routes every chapter one mainline quest to exactly one physical station", () => {
    const quests = getCampaignQuestsForChapter("ch1");
    expect(quests).toHaveLength(10);
    for (const quest of quests) {
      const matches = Object.entries(WORLD_ACTIVITY_QUESTS).filter(([, questIds]) => questIds.includes(quest.id));
      expect(matches, quest.id).toHaveLength(1);
      const stationId = getWorldActivityForQuest(quest.id);
      expect(stationId, quest.id).toBeTruthy();
      expect(WORLD_ACTIVITY_QUESTS[stationId!]).toContain(quest.id);
      expect(WORLD_ACTIVITY_CONTENT_BY_QUEST[quest.id]?.stationId).toBe(stationId);
    }
  });

  it("uses the same world coordinates for navigation and player proximity", () => {
    for (const stationId of Object.keys(WORLD_ACTIVITY_STATIONS) as Array<keyof typeof WORLD_ACTIVITY_STATIONS>) {
      expect(INTERACTABLES[stationId].x).toBe(WORLD_ACTIVITY_STATIONS[stationId].x);
      expect(INTERACTABLES[stationId].z).toBe(WORLD_ACTIVITY_STATIONS[stationId].z);
    }
  });

  it("authors unique activity content for every quest and validates each interaction", () => {
    const activities = Object.values(WORLD_ACTIVITY_CONTENT_BY_QUEST);
    expect(activities).toHaveLength(10);
    expect(new Set(activities.map((activity) => activity.title)).size).toBe(10);
    for (const [questId, activity] of Object.entries(WORLD_ACTIVITY_CONTENT_BY_QUEST)) {
      expect(activity.questId).toBe(questId);
      expect(WORLD_ACTIVITY_QUESTS[activity.stationId]).toContain(questId);
      const cardIds = activity.cards.map((card) => card.id);
      expect(new Set(cardIds).size).toBe(cardIds.length);
      if (activity.mode === "sequence") {
        expect(activity.solution).toHaveLength(activity.cards.length);
        expect(activity.solution?.every((id) => cardIds.includes(id))).toBe(true);
        expect(getWorldActivityCardOrder(activity).map((card) => card.id)).not.toEqual(activity.solution);
      } else {
        expect(activity.requiredCardIds?.every((id) => cardIds.includes(id))).toBe(true);
        const requiredTotal = activity.cards
          .filter((card) => activity.requiredCardIds?.includes(card.id))
          .reduce((sum, card) => sum + (card.cost ?? 0), 0);
        expect(requiredTotal).toBeLessThanOrEqual(activity.budget ?? 0);
      }
    }
  });

  it("checks sequence and budget interactions without granting mastery evidence", () => {
    const sequence = WORLD_ACTIVITY_CONTENT_BY_QUEST["ch1-english-first-contact"]!;
    expect(isWorldActivityComplete(sequence, sequence.solution!)).toBe(true);
    expect(isWorldActivityComplete(sequence, sequence.solution!.slice(0, -1))).toBe(false);
    expect(isWorldActivityComplete(sequence, [...sequence.solution!].reverse())).toBe(false);

    const budget = WORLD_ACTIVITY_CONTENT_BY_QUEST["ch1-market-reconstruction"]!;
    const required = budget.requiredCardIds!;
    expect(getWorldActivityTotalCost(budget, required)).toBe(13);
    expect(isWorldActivityComplete(budget, required)).toBe(true);
    expect(isWorldActivityComplete(budget, [...required, "lanterns"])).toBe(false);
  });

  it("does not expose a station for a different quest or an ordinary NPC", () => {
    expect(isWorldActivityAvailable("bridge-workbench", "ch1-math-number-tools")).toBe(true);
    expect(isWorldActivityAvailable("bridge-workbench", "ch1-chinese-observation")).toBe(false);
    expect(isWorldActivityAvailable("bridge-workbench", "carpenter" as never)).toBe(false);
  });
});
