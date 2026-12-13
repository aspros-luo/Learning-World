import { describe, expect, it } from "vitest";
import { INTERACT_RANGE, INTERACTABLES, NPCS, OBSERVATION_BOARD, OBSTACLES, SPAWN } from "./world";

describe("Morninglight Village interactables", () => {
  it("places the observation board within reach of the village spawn", () => {
    const distance = Math.hypot(OBSERVATION_BOARD.x - SPAWN.x, OBSERVATION_BOARD.z - SPAWN.z);
    expect(distance).toBeLessThan(INTERACT_RANGE);
    expect(INTERACTABLES["observation-board"]).toEqual(OBSERVATION_BOARD);
  });

  it("keeps the observation board distinct from the village chief", () => {
    const distance = Math.hypot(OBSERVATION_BOARD.x - NPCS.chief.x, OBSERVATION_BOARD.z - NPCS.chief.z);
    expect(distance).toBeGreaterThan(INTERACT_RANGE);
  });

  it("includes the observation board in world collision obstacles", () => {
    expect(OBSTACLES).toContainEqual({ x: OBSERVATION_BOARD.x, z: OBSERVATION_BOARD.z, r: 0.45 });
  });
});