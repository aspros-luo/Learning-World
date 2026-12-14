import { describe, expect, it } from "vitest";
import { FOREST_NPCS, FOREST_OBSTACLES, FOREST_SPAWN, INTERACT_RANGE, INTERACTABLES, NPCS, OBSERVATION_BOARD, OBSTACLES, SIGNAL_BEACON, SPAWN, SUPPLY_CRATES } from "./world";

describe("Morninglight Village interactables", () => {
  it("places the observation board within reach of the village spawn", () => {
    const distance = Math.hypot(OBSERVATION_BOARD.x - SPAWN.x, OBSERVATION_BOARD.z - SPAWN.z);
    expect(distance).toBeLessThan(INTERACT_RANGE);
    expect(INTERACTABLES["observation-board"]).toEqual(OBSERVATION_BOARD);
    expect(INTERACTABLES["supply-crates"]).toEqual(SUPPLY_CRATES);
    expect(INTERACTABLES["signal-beacon"]).toEqual(SIGNAL_BEACON);
  });

  it("keeps the observation board distinct from the village chief", () => {
    const distance = Math.hypot(OBSERVATION_BOARD.x - NPCS.chief.x, OBSERVATION_BOARD.z - NPCS.chief.z);
    expect(distance).toBeGreaterThan(INTERACT_RANGE);
  });

  it("places the later clues within the playable world and protects them from walking through", () => {
    expect(Math.abs(SUPPLY_CRATES.x)).toBeLessThan(30);
    expect(Math.abs(SIGNAL_BEACON.x)).toBeLessThan(30);
    expect(OBSTACLES).toContainEqual({ x: SUPPLY_CRATES.x, z: SUPPLY_CRATES.z, r: 0.7 });
    expect(OBSTACLES).toContainEqual({ x: SIGNAL_BEACON.x, z: SIGNAL_BEACON.z, r: 0.55 });
  });
  it("includes the observation board in world collision obstacles", () => {
    expect(OBSTACLES).toContainEqual({ x: OBSERVATION_BOARD.x, z: OBSERVATION_BOARD.z, r: 0.45 });
  });
});
describe("Knowledge Forest interactables", () => {
  it("keeps the forest spawn within interaction range of the first archivist route", () => {
    expect(Math.abs(FOREST_SPAWN.x)).toBeLessThan(30);
    expect(INTERACTABLES["forest-archivist"]).toEqual(FOREST_NPCS["forest-archivist"]);
    expect(INTERACTABLES["forest-naturalist"]).toEqual(FOREST_NPCS["forest-naturalist"]);
    expect(INTERACTABLES["forest-scout"]).toEqual(FOREST_NPCS["forest-scout"]);
  });

  it("protects forest guides from being walked through", () => {
    for (const npc of Object.values(FOREST_NPCS)) {
      expect(FOREST_OBSTACLES).toContainEqual({ x: npc.x, z: npc.z, r: 0.7 });
      expect(npc.x).toBeLessThan(4.6);
    }
  });
});
