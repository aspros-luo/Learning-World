import { describe, expect, it } from "vitest";
import { initialCampaignProgress } from "../content/campaigns/runtime";
import { initialProgress } from "./quest";
import { getQuestWaypoint } from "./navigation";
import { NPCS, OBSERVATION_BOARD, SIGNAL_BEACON, SUPPLY_CRATES } from "./world";

describe("quest world navigation", () => {
  it("guides a new player to the chief and then to the librarian", () => {
    expect(getQuestWaypoint(initialProgress, initialCampaignProgress)).toMatchObject(NPCS.chief);
    expect(getQuestWaypoint({ ...initialProgress, stage: "accepted" }, initialCampaignProgress)).toMatchObject(NPCS.librarian);
  });

  it("guides the player across the bridge and to the lighthouse keeper", () => {
    const repaired = { ...initialProgress, stage: "solved" as const };
    expect(getQuestWaypoint(repaired, initialCampaignProgress)).toMatchObject({ x: expect.any(Number), z: 0, label: "走过小桥" });
    expect(getQuestWaypoint({ ...repaired, crossedBridge: true }, initialCampaignProgress)).toMatchObject(NPCS.keeper);
  });

  it("routes the first chapter through clue sites and their NPC handoffs", () => {
    const briefed = { ...initialProgress, stage: "solved" as const, crossedBridge: true, lighthouseBriefed: true };
    expect(getQuestWaypoint(briefed, initialCampaignProgress)).toMatchObject(OBSERVATION_BOARD);

    const observed = { ...initialCampaignProgress, collectedClueIds: ["village-observation"] };
    expect(getQuestWaypoint(briefed, observed)).toMatchObject(NPCS.librarian);

    const chineseDone = { ...observed, completedQuestIds: ["ch1-chinese-observation"] };
    expect(getQuestWaypoint(briefed, chineseDone)).toMatchObject(SUPPLY_CRATES);

    const supplied = { ...chineseDone, collectedClueIds: ["village-observation", "supply-manifest"] };
    expect(getQuestWaypoint(briefed, supplied)).toMatchObject(NPCS.chief);

    const mathDone = { ...supplied, completedQuestIds: ["ch1-chinese-observation", "ch1-math-number-tools"] };
    expect(getQuestWaypoint(briefed, mathDone)).toMatchObject(SIGNAL_BEACON);

    const signalReceived = { ...mathDone, collectedClueIds: [...supplied.collectedClueIds, "distant-message"] };
    expect(getQuestWaypoint(briefed, signalReceived)).toMatchObject(NPCS.keeper);

    const complete = { ...signalReceived, completedQuestIds: [...mathDone.completedQuestIds, "ch1-english-first-contact"] };
    expect(getQuestWaypoint(briefed, complete)).toBeNull();
  });


  it("hides the world waypoint while a learner is completing an active commission", () => {
    const active = { ...initialCampaignProgress, activeQuestId: "ch1-chinese-observation" };
    const briefed = { ...initialProgress, stage: "solved" as const, crossedBridge: true, lighthouseBriefed: true };
    expect(getQuestWaypoint(briefed, active)).toBeNull();
  });

  it("does not show a world waypoint while the original math modal is active", () => {
    expect(getQuestWaypoint({ ...initialProgress, stage: "clue" }, initialCampaignProgress)).toBeNull();
  });
});
