import { describe, expect, it } from "vitest";
import { getCampaignChapterIds } from "../content/campaigns/runtime";
import { CAMPAIGN_SPAWNS, CARAVAN_ARRIVAL, CITY_BLUEPRINT_BOARD, CITY_BUILDINGS, CITY_COLOSSUS_ARENA, CITY_NPCS, CITY_OBSTACLES, CITY_RELAY, CITY_SPAWN, HERITAGE_INSCRIPTION, HERITAGE_NPCS, HERITAGE_OBSTACLES, HERITAGE_SPAWN, HERITAGE_STRUCTURES, TRIAL_NPCS, TRIAL_OBSTACLES, TRIAL_SPAWN, FOREST_GUARDIAN, FOREST_NPCS, FOREST_OBSTACLES, FOREST_PATTERN_STONE, FOREST_ROCKS, FOREST_SPAWN, FOREST_TREES, INTERACT_RANGE, INTERACTABLES, MARKET_STALLS, NPCS, OBSTACLES, PLAYER_RADIUS, RECORDS_STATION, SPAWN, STORM_ALTAR, STORM_ALTAR_APPROACH, STORM_ALTAR_ROUTE, WORKSHOP, getVillageObstacles, resolveMove, SECOND_SEMESTER_NPCS, SECOND_SEMESTER_BOSS_ARENAS, SECOND_SEMESTER_SPAWNS, getSecondSemesterObstacles } from "./world";

describe("Campaign world locations", () => {
  it("defines exactly one valid spawn for every campaign chapter", () => {
    const chapterIds = getCampaignChapterIds();
    expect(Object.keys(CAMPAIGN_SPAWNS).sort()).toEqual([...chapterIds].sort());
    for (const chapterId of chapterIds) {
      const spawn = CAMPAIGN_SPAWNS[chapterId as keyof typeof CAMPAIGN_SPAWNS];
      expect(Number.isFinite(spawn.x), chapterId).toBe(true);
      expect(Number.isFinite(spawn.z), chapterId).toBe(true);
      expect(Number.isFinite(spawn.rot), chapterId).toBe(true);
    }
  });
});

describe("Morninglight Village interactables", () => {
  it("keeps only story NPCs as village interaction targets", () => {
    expect(INTERACTABLES.chief).toEqual(NPCS.chief);
    expect(INTERACTABLES.librarian).toEqual(NPCS.librarian);
    expect(INTERACTABLES.keeper).toEqual(NPCS.keeper);
    expect(INTERACTABLES).not.toHaveProperty("observation-board");
    expect(INTERACTABLES).not.toHaveProperty("supply-crates");
    expect(INTERACTABLES).not.toHaveProperty("signal-beacon");
  });

  it("removes invisible collision obstacles left by the retired clue stations", () => {
    expect(OBSTACLES.some((item) => item.x === -3.6 && item.z === 4.8)).toBe(false);
    expect(OBSTACLES.some((item) => item.x === -10 && item.z === 4.5)).toBe(false);
    expect(OBSTACLES.some((item) => item.x === 23 && item.z === -3)).toBe(false);
  });

  it("adds a physical obstacle only after the caravan has returned", () => {
    expect(getVillageObstacles(false)).toBe(OBSTACLES);
    expect(getVillageObstacles(true)).toContainEqual({ x: CARAVAN_ARRIVAL.x, z: CARAVAN_ARRIVAL.z, r: 1.3 });
    const beforeArrival = resolveMove(20, CARAVAN_ARRIVAL.z, 21.5, CARAVAN_ARRIVAL.z, true, getVillageObstacles(false), false);
    const afterArrival = resolveMove(20, CARAVAN_ARRIVAL.z, 21.5, CARAVAN_ARRIVAL.z, true, getVillageObstacles(true), false);
    expect(beforeArrival.x).toBeCloseTo(21.5);
    expect(afterArrival).toEqual({ x: 20, z: CARAVAN_ARRIVAL.z });
  });

  it("lets a player escape when a dynamic obstacle appears around their current position", () => {
    const insideCart = { x: CARAVAN_ARRIVAL.x, z: CARAVAN_ARRIVAL.z };
    const firstStep = resolveMove(
      insideCart.x, insideCart.z,
      insideCart.x + 0.25, insideCart.z,
      true, getVillageObstacles(true), false,
    );
    expect(firstStep.x).toBeGreaterThan(insideCart.x);
    expect(firstStep.z).toBe(insideCart.z);

    const secondStep = resolveMove(
      firstStep.x, firstStep.z,
      firstStep.x + 0.25, firstStep.z,
      true, getVillageObstacles(true), false,
    );
    expect(secondStep.x).toBeGreaterThan(firstStep.x);
  });

  it("reserves a collision-safe place for the chapter Boss", () => {
    expect(OBSTACLES).toContainEqual({ x: STORM_ALTAR.x, z: STORM_ALTAR.z, r: STORM_ALTAR.r });
    expect(Math.abs(STORM_ALTAR.x)).toBeLessThan(30);
    expect(Math.abs(STORM_ALTAR.z)).toBeLessThan(30);
    expect(Math.hypot(STORM_ALTAR_APPROACH.x - STORM_ALTAR.x, STORM_ALTAR_APPROACH.z - STORM_ALTAR.z))
      .toBeGreaterThan(STORM_ALTAR.r + PLAYER_RADIUS);
  });

  it("reserves collision-safe physical spaces for the workshop and village records station", () => {
    expect(OBSTACLES).toContainEqual({ x: WORKSHOP.x, z: WORKSHOP.z, r: WORKSHOP.r });
    expect(OBSTACLES).toContainEqual({ x: RECORDS_STATION.x, z: RECORDS_STATION.z, r: RECORDS_STATION.r });
    expect(Math.hypot(WORKSHOP.x - NPCS.carpenter.x, WORKSHOP.z - NPCS.carpenter.z)).toBeGreaterThan(2.8);
    expect(Math.hypot(RECORDS_STATION.x - NPCS.scribe.x, RECORDS_STATION.z - NPCS.scribe.z)).toBeGreaterThan(2.8);
  });

  it("reserves collision-safe space for the village market stalls", () => {
    for (const stall of MARKET_STALLS) {
      expect(OBSTACLES).toContainEqual({ x: stall.x, z: stall.z, r: stall.r });
      expect(Math.abs(stall.x)).toBeLessThan(30);
      expect(Math.abs(stall.z)).toBeLessThan(30);
    }
  });

  it("keeps the ordered village lesson route traversable after adding the market and Boss landmark", () => {
    const approach = (from: { x: number; z: number }, to: { x: number; z: number }, clearance: number) => {
      const length = Math.hypot(to.x - from.x, to.z - from.z);
      return { x: from.x + (to.x - from.x) / length * clearance, z: from.z + (to.z - from.z) / length * clearance };
    };
    const routes = [
      [NPCS.carpenter, NPCS.scribe],
      [NPCS.scribe, NPCS.keeper],
      [NPCS.keeper, NPCS.merchant],
    ] as const;
    for (const [start, end] of routes) {
      const from = approach(start, end, 1.3);
      const to = approach(end, start, 1.3);
      let position = { ...from };
      const distance = Math.hypot(to.x - from.x, to.z - from.z);
      const steps = Math.ceil(distance / 0.35);
      for (let step = 1; step <= steps; step++) {
        const ratio = step / steps;
        const target = { x: from.x + (to.x - from.x) * ratio, z: from.z + (to.z - from.z) * ratio };
        position = resolveMove(position.x, position.z, target.x, target.z, true, OBSTACLES, false);
        expect(position.x).toBeCloseTo(target.x);
        expect(position.z).toBeCloseTo(target.z);
      }
    }
  });

  it("keeps the market-to-Boss route clear around the station landmark", () => {
    const first = STORM_ALTAR_ROUTE[0]!;
    const second = STORM_ALTAR_ROUTE[1]!;
    const length = Math.hypot(second.x - first.x, second.z - first.z);
    let position = {
      x: first.x + (second.x - first.x) / length * 1.3,
      z: first.z + (second.z - first.z) / length * 1.3,
    };
    for (let segment = 1; segment < STORM_ALTAR_ROUTE.length; segment++) {
      const targetPoint = STORM_ALTAR_ROUTE[segment];
      if (!targetPoint) continue;
      const distance = Math.hypot(targetPoint.x - position.x, targetPoint.z - position.z);
      const steps = Math.ceil(distance / 0.35);
      const start = { ...position };
      for (let step = 1; step <= steps; step++) {
        const ratio = step / steps;
        const target = {
          x: start.x + (targetPoint.x - start.x) * ratio,
          z: start.z + (targetPoint.z - start.z) * ratio,
        };
        position = resolveMove(position.x, position.z, target.x, target.z, true, getVillageObstacles(true), false);
        expect(position.x).toBeCloseTo(target.x);
        expect(position.z).toBeCloseTo(target.z);
      }
    }
  });

  it("keeps the three story NPCs inside the playable village", () => {
    for (const npc of Object.values(NPCS)) {
      expect(Math.abs(npc.x)).toBeLessThan(30);
      expect(Math.abs(npc.z)).toBeLessThan(30);
      expect(OBSTACLES).toContainEqual({ x: npc.x, z: npc.z, r: 0.7 });
    }
  });
});
describe("Knowledge Forest interactables", () => {
  it("keeps the forest spawn within interaction range of the first archivist route", () => {
    expect(Math.abs(FOREST_SPAWN.x)).toBeLessThan(30);
    expect(INTERACTABLES["forest-archivist"]).toEqual(FOREST_NPCS["forest-archivist"]);
    expect(INTERACTABLES["forest-naturalist"]).toEqual(FOREST_NPCS["forest-naturalist"]);
    expect(INTERACTABLES["forest-scout"]).toEqual(FOREST_NPCS["forest-scout"]);
    expect(INTERACTABLES["forest-pattern-stone"]).toEqual(FOREST_PATTERN_STONE);
  });

  it("protects forest guides from being walked through", () => {
    for (const npc of Object.values(FOREST_NPCS)) {
      expect(FOREST_OBSTACLES).toContainEqual({ x: npc.x, z: npc.z, r: 0.7 });
      expect(npc.x).toBeLessThan(4.6);
    }
  });
  it("uses the same forest tree and rock layout for rendering and collision", () => {
    for (const [x, z, scale] of FOREST_TREES) {
      expect(FOREST_OBSTACLES).toContainEqual({ x, z, r: 0.72 * scale });
    }
    for (const rock of FOREST_ROCKS) expect(FOREST_OBSTACLES).toContainEqual(rock);
  });

  it("keeps the first forest route clear from the spawn to the archivist", () => {
    let position = { x: FOREST_SPAWN.x, z: FOREST_SPAWN.z };
    const archivistApproachX = FOREST_NPCS["forest-archivist"].x - 1.3;
    for (let x = FOREST_SPAWN.x + 0.5; x <= archivistApproachX; x += 0.5) {
      position = resolveMove(position.x, position.z, x, 0, true, FOREST_OBSTACLES, false);
      expect(position).toEqual({ x, z: 0 });
    }
    expect(Math.hypot(position.x - FOREST_NPCS["forest-archivist"].x, position.z)).toBeLessThan(INTERACT_RANGE);
  });

  it("keeps the later forest NPC routes traversable around the landmark", () => {
    const approach = (from: { x: number; z: number }, to: { x: number; z: number }, clearance: number) => {
      const length = Math.hypot(to.x - from.x, to.z - from.z);
      return {
        x: from.x + (to.x - from.x) / length * clearance,
        z: from.z + (to.z - from.z) / length * clearance,
      };
    };
    const routes = [
      [FOREST_NPCS["forest-archivist"], FOREST_NPCS["forest-naturalist"]],
      [FOREST_NPCS["forest-naturalist"], FOREST_NPCS["forest-scout"]],
    ] as const;
    for (const [start, end] of routes) {
      const from = approach(start, end, 1.3);
      const to = approach(end, start, 1.3);
      let position = { ...from };
      const distance = Math.hypot(to.x - from.x, to.z - from.z);
      const steps = Math.ceil(distance / 0.35);
      for (let step = 1; step <= steps; step++) {
        const ratio = step / steps;
        const target = {
          x: from.x + (to.x - from.x) * ratio,
          z: from.z + (to.z - from.z) * ratio,
        };
        position = resolveMove(position.x, position.z, target.x, target.z, true, FOREST_OBSTACLES, false);
        expect(position.x).toBeCloseTo(target.x);
        expect(position.z).toBeCloseTo(target.z);
      }
    }
  });

  it("keeps both approaches to the forest pattern stone reachable", () => {
    const approach = (from: { x: number; z: number }, to: { x: number; z: number }, distance: number) => {
      const length = Math.hypot(to.x - from.x, to.z - from.z);
      return {
        x: from.x + (to.x - from.x) / length * distance,
        z: from.z + (to.z - from.z) / length * distance,
      };
    };
    const routes = [
      [FOREST_NPCS["forest-archivist"], FOREST_PATTERN_STONE, 1.3, 2.4],
      [FOREST_PATTERN_STONE, FOREST_NPCS["forest-naturalist"], 2.4, 1.3],
    ] as const;
    for (const [start, end, startClearance, endClearance] of routes) {
      const from = approach(start, end, startClearance);
      const to = approach(end, start, endClearance);
      let position = { ...from };
      const distance = Math.hypot(to.x - from.x, to.z - from.z);
      const steps = Math.ceil(distance / 0.35);
      for (let step = 1; step <= steps; step++) {
        const ratio = step / steps;
        const target = { x: from.x + (to.x - from.x) * ratio, z: from.z + (to.z - from.z) * ratio };
        position = resolveMove(position.x, position.z, target.x, target.z, true, FOREST_OBSTACLES, false);
        expect(position.x).toBeCloseTo(target.x);
        expect(position.z).toBeCloseTo(target.z);
      }
    }
  });

  it("keeps the route from the activated beacon to the Forest Guardian traversable", () => {
    const approach = (from: { x: number; z: number }, to: { x: number; z: number }, clearance: number) => {
      const length = Math.hypot(to.x - from.x, to.z - from.z);
      return { x: from.x + (to.x - from.x) / length * clearance, z: from.z + (to.z - from.z) / length * clearance };
    };
    const from = approach(FOREST_PATTERN_STONE, FOREST_GUARDIAN, 2.4);
    const to = approach(FOREST_GUARDIAN, FOREST_PATTERN_STONE, 1.3);
    let position = { ...from };
    const distance = Math.hypot(to.x - from.x, to.z - from.z);
    const steps = Math.ceil(distance / 0.35);
    for (let step = 1; step <= steps; step++) {
      const ratio = step / steps;
      const target = { x: from.x + (to.x - from.x) * ratio, z: from.z + (to.z - from.z) * ratio };
      position = resolveMove(position.x, position.z, target.x, target.z, true, FOREST_OBSTACLES, false);
      expect(position.x).toBeCloseTo(target.x);
      expect(position.z).toBeCloseTo(target.z);
    }
  });

  it("protects the forest clue landmark from walking through it", () => {
    expect(FOREST_OBSTACLES).toContainEqual({ x: FOREST_PATTERN_STONE.x, z: FOREST_PATTERN_STONE.z, r: 1.8 });
    expect(Math.abs(FOREST_GUARDIAN.x)).toBeLessThan(30);
    expect(Math.abs(FOREST_GUARDIAN.z)).toBeLessThan(30);
  });
});

describe("Heritage Ruins interactables", () => {
  it("places the heritage spawn on a clear approach to the poet", () => {
    expect(INTERACTABLES["heritage-poet"]).toEqual(HERITAGE_NPCS["heritage-poet"]);
    expect(INTERACTABLES["heritage-surveyor"]).toEqual(HERITAGE_NPCS["heritage-surveyor"]);
    expect(INTERACTABLES["heritage-guide"]).toEqual(HERITAGE_NPCS["heritage-guide"]);
    expect(INTERACTABLES["heritage-inscription"]).toEqual(HERITAGE_INSCRIPTION);
    let position = { x: HERITAGE_SPAWN.x, z: HERITAGE_SPAWN.z };
    for (let x = HERITAGE_SPAWN.x + 0.5; x <= HERITAGE_NPCS["heritage-poet"].x - 1.3; x += 0.5) {
      position = resolveMove(position.x, position.z, x, 0, true, HERITAGE_OBSTACLES, false);
      expect(position).toEqual({ x, z: 0 });
    }
  });

  it("keeps the inscription, surveyor and guide route traversable", () => {
    const approach = (from: { x: number; z: number }, to: { x: number; z: number }, distance: number) => {
      const length = Math.hypot(to.x - from.x, to.z - from.z);
      return {
        x: from.x + (to.x - from.x) / length * distance,
        z: from.z + (to.z - from.z) / length * distance,
      };
    };
    const routes = [
      [HERITAGE_NPCS["heritage-poet"], HERITAGE_INSCRIPTION, 1.3, 2.1],
      [HERITAGE_INSCRIPTION, HERITAGE_NPCS["heritage-surveyor"], 2.1, 1.3],
      [HERITAGE_NPCS["heritage-surveyor"], HERITAGE_NPCS["heritage-guide"], 1.3, 1.3],
    ] as const;
    for (const [start, end, startClearance, endClearance] of routes) {
      const from = approach(start, end, startClearance);
      const to = approach(end, start, endClearance);
      let position = { ...from };
      const distance = Math.hypot(to.x - from.x, to.z - from.z);
      const steps = Math.ceil(distance / 0.35);
      for (let step = 1; step <= steps; step++) {
        const ratio = step / steps;
        const target = { x: from.x + (to.x - from.x) * ratio, z: from.z + (to.z - from.z) * ratio };
        position = resolveMove(position.x, position.z, target.x, target.z, true, HERITAGE_OBSTACLES, false);
        expect(position.x).toBeCloseTo(target.x);
        expect(position.z).toBeCloseTo(target.z);
      }
    }
  });

  it("protects the temple, inscription and heritage NPCs from walking through them", () => {
    for (const structure of HERITAGE_STRUCTURES) expect(HERITAGE_OBSTACLES).toContainEqual(structure);
    expect(HERITAGE_OBSTACLES).toContainEqual({ x: HERITAGE_INSCRIPTION.x, z: HERITAGE_INSCRIPTION.z, r: 1.5 });
    for (const npc of Object.values(HERITAGE_NPCS)) expect(HERITAGE_OBSTACLES).toContainEqual({ x: npc.x, z: npc.z, r: 0.7 });
  });
});

describe("Star Trial interactables", () => {
  it("places all four trial characters in the playable world and includes them in collision", () => {
    expect(Math.abs(TRIAL_SPAWN.x)).toBeLessThan(30);
    for (const [id, npc] of Object.entries(TRIAL_NPCS)) {
      expect(INTERACTABLES[id as keyof typeof INTERACTABLES]).toEqual(npc);
      expect(TRIAL_OBSTACLES).toContainEqual({ x: npc.x, z: npc.z, r: 0.7 });
    }
  });

  it("keeps the route between the three commissions and the guardian traversable", () => {
    const approach = (from: { x: number; z: number }, to: { x: number; z: number }, distance: number) => {
      const length = Math.hypot(to.x - from.x, to.z - from.z);
      return { x: from.x + (to.x - from.x) / length * distance, z: from.z + (to.z - from.z) / length * distance };
    };
    const routes = [
      [TRIAL_SPAWN, TRIAL_NPCS["trial-archivist"], 0, 1.3],
      [TRIAL_NPCS["trial-archivist"], TRIAL_NPCS["trial-engineer"], 1.3, 1.3],
      [TRIAL_NPCS["trial-engineer"], TRIAL_NPCS["trial-envoy"], 1.3, 1.3],
      [TRIAL_NPCS["trial-envoy"], TRIAL_NPCS["star-guardian"], 1.3, 1.3],
    ] as const;
    for (const [start, end, startClearance, endClearance] of routes) {
      const from = startClearance === 0 ? start : approach(start, end, startClearance);
      const to = approach(end, start, endClearance);
      let position = { x: from.x, z: from.z };
      const distance = Math.hypot(to.x - from.x, to.z - from.z);
      const steps = Math.ceil(distance / 0.35);
      for (let step = 1; step <= steps; step++) {
        const ratio = step / steps;
        const target = { x: from.x + (to.x - from.x) * ratio, z: from.z + (to.z - from.z) * ratio };
        position = resolveMove(position.x, position.z, target.x, target.z, true, TRIAL_OBSTACLES, false);
        expect(position.x).toBeCloseTo(target.x);
        expect(position.z).toBeCloseTo(target.z);
      }
    }
  });
});

describe("Wisdom City interactables", () => {
  it("places the city spawn on a clear route to the city scribe", () => {
    expect(Math.abs(CITY_SPAWN.x)).toBeLessThan(30);
    expect(INTERACTABLES["city-scribe"]).toEqual(CITY_NPCS["city-scribe"]);
    expect(INTERACTABLES["city-engineer"]).toEqual(CITY_NPCS["city-engineer"]);
    expect(INTERACTABLES["city-ambassador"]).toEqual(CITY_NPCS["city-ambassador"]);
    expect(INTERACTABLES["city-blueprint-board"]).toEqual(CITY_BLUEPRINT_BOARD);
    let position = { x: CITY_SPAWN.x, z: CITY_SPAWN.z };
    for (let x = CITY_SPAWN.x + 0.5; x <= CITY_NPCS["city-scribe"].x - 1.3; x += 0.5) {
      position = resolveMove(position.x, position.z, x, 0, true, CITY_OBSTACLES, false);
      expect(position).toEqual({ x, z: 0 });
    }
  });

  it("keeps the city route traversable between the blueprint, engineer and ambassador", () => {
    const approach = (from: { x: number; z: number }, to: { x: number; z: number }, distance: number) => {
      const length = Math.hypot(to.x - from.x, to.z - from.z);
      return {
        x: from.x + (to.x - from.x) / length * distance,
        z: from.z + (to.z - from.z) / length * distance,
      };
    };
    const routes = [
      [CITY_NPCS["city-scribe"], CITY_BLUEPRINT_BOARD, 1.3, 2.1],
      [CITY_BLUEPRINT_BOARD, CITY_NPCS["city-engineer"], 2.1, 1.3],
      [CITY_NPCS["city-engineer"], CITY_NPCS["city-ambassador"], 1.3, 1.3],
    ] as const;
    for (const [start, end, startClearance, endClearance] of routes) {
      const from = approach(start, end, startClearance);
      const to = approach(end, start, endClearance);
      let position = { ...from };
      const distance = Math.hypot(to.x - from.x, to.z - from.z);
      const steps = Math.ceil(distance / 0.35);
      for (let step = 1; step <= steps; step++) {
        const ratio = step / steps;
        const target = { x: from.x + (to.x - from.x) * ratio, z: from.z + (to.z - from.z) * ratio };
        position = resolveMove(position.x, position.z, target.x, target.z, true, CITY_OBSTACLES, false);
        expect(position.x).toBeCloseTo(target.x);
        expect(position.z).toBeCloseTo(target.z);
      }
    }
  });

  it("reserves a collision-safe city relay and keeps the final guide route traversable", () => {
    expect(CITY_OBSTACLES).toContainEqual({ x: CITY_RELAY.x, z: CITY_RELAY.z, r: CITY_RELAY.r });
    const start = CITY_NPCS["city-ambassador"];
    const distance = Math.hypot(CITY_RELAY.x - start.x, CITY_RELAY.z - start.z);
    const from = {
      x: start.x + (CITY_RELAY.x - start.x) / distance * 1.3,
      z: start.z + (CITY_RELAY.z - start.z) / distance * 1.3,
    };
    const to = {
      x: CITY_RELAY.x - (CITY_RELAY.x - start.x) / distance * (CITY_RELAY.r + PLAYER_RADIUS + 0.2),
      z: CITY_RELAY.z - (CITY_RELAY.z - start.z) / distance * (CITY_RELAY.r + PLAYER_RADIUS + 0.2),
    };
    let position = { ...from };
    const steps = Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / 0.3);
    for (let step = 1; step <= steps; step++) {
      const ratio = step / steps;
      const target = { x: from.x + (to.x - from.x) * ratio, z: from.z + (to.z - from.z) * ratio };
      position = resolveMove(position.x, position.z, target.x, target.z, true, CITY_OBSTACLES, false);
      expect(position.x).toBeCloseTo(target.x);
      expect(position.z).toBeCloseTo(target.z);
    }
  });

  it("reserves the Colossus arena and keeps the final approach walkable", () => {
    expect(CITY_OBSTACLES).toContainEqual({ x: CITY_COLOSSUS_ARENA.x, z: CITY_COLOSSUS_ARENA.z, r: CITY_COLOSSUS_ARENA.r });
    const start = CITY_NPCS["city-ambassador"];
    const distance = Math.hypot(CITY_COLOSSUS_ARENA.x - start.x, CITY_COLOSSUS_ARENA.z - start.z);
    const from = {
      x: start.x + (CITY_COLOSSUS_ARENA.x - start.x) / distance * 1.3,
      z: start.z + (CITY_COLOSSUS_ARENA.z - start.z) / distance * 1.3,
    };
    const to = {
      x: CITY_COLOSSUS_ARENA.x - (CITY_COLOSSUS_ARENA.x - start.x) / distance * (CITY_COLOSSUS_ARENA.r + PLAYER_RADIUS + 0.2),
      z: CITY_COLOSSUS_ARENA.z - (CITY_COLOSSUS_ARENA.z - start.z) / distance * (CITY_COLOSSUS_ARENA.r + PLAYER_RADIUS + 0.2),
    };
    let position = { ...from };
    const steps = Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / 0.3);
    for (let step = 1; step <= steps; step++) {
      const ratio = step / steps;
      const target = { x: from.x + (to.x - from.x) * ratio, z: from.z + (to.z - from.z) * ratio };
      position = resolveMove(position.x, position.z, target.x, target.z, true, CITY_OBSTACLES, false);
      expect(position.x).toBeCloseTo(target.x);
      expect(position.z).toBeCloseTo(target.z);
    }
  });

  it("protects buildings, the blueprint and city NPCs from walking through them", () => {
    for (const { x, z, r } of CITY_BUILDINGS) expect(CITY_OBSTACLES).toContainEqual({ x, z, r });
    expect(CITY_OBSTACLES).toContainEqual({ x: CITY_BLUEPRINT_BOARD.x, z: CITY_BLUEPRINT_BOARD.z, r: 1.5 });
    for (const npc of Object.values(CITY_NPCS)) {
      expect(CITY_OBSTACLES).toContainEqual({ x: npc.x, z: npc.z, r: 0.7 });
    }
  });
});

describe("second-semester world layouts", () => {
  it("keeps every second-semester commission and Boss arena reachable from the chapter spawn", () => {
    const step = 0.5;
    const directions = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;

    for (const chapterId of ["ch6", "ch7", "ch8"] as const) {
      const obstacles = getSecondSemesterObstacles(chapterId);
      const spawn = SECOND_SEMESTER_SPAWNS[chapterId];
      const start = { x: spawn.x, z: spawn.z };
      const key = (x: number, z: number) => `${Math.round(x / step)},${Math.round(z / step)}`;
      const queue: Array<{ x: number; z: number }> = [start];
      const visited = new Map<string, { x: number; z: number }>([[key(start.x, start.z), start]]);

      for (let index = 0; index < queue.length; index++) {
        const current = queue[index]!;
        for (const [dx, dz] of directions) {
          const target = { x: current.x + dx * step, z: current.z + dz * step };
          const moved = resolveMove(current.x, current.z, target.x, target.z, true, obstacles, false);
          if (Math.abs(moved.x - target.x) > 1e-6 || Math.abs(moved.z - target.z) > 1e-6) continue;
          const targetKey = key(target.x, target.z);
          if (visited.has(targetKey)) continue;
          visited.set(targetKey, target);
          queue.push(target);
        }
      }

      const nearestReachableDistance = (target: { x: number; z: number }) =>
        Math.min(...[...visited.values()].map((position) => Math.hypot(position.x - target.x, position.z - target.z)));

      for (const npc of Object.values(SECOND_SEMESTER_NPCS[chapterId])) {
        expect(nearestReachableDistance(npc), `${chapterId} NPC at ${npc.x},${npc.z}`).toBeLessThan(INTERACT_RANGE - 0.5);
      }

      const arena = SECOND_SEMESTER_BOSS_ARENAS[chapterId];
      expect(nearestReachableDistance(arena), `${chapterId} Boss arena`).toBeLessThanOrEqual(3.2);
      expect(visited.size).toBeGreaterThan(1000);
    }
  });

  it("keeps every chapter NPC and guardian inside the playable map with collision protection", () => {
    for (const chapterId of ["ch6", "ch7", "ch8"] as const) {
      const obstacles = getSecondSemesterObstacles(chapterId);
      for (const npc of Object.values(SECOND_SEMESTER_NPCS[chapterId])) {
        expect(Math.abs(npc.x)).toBeLessThan(30);
        expect(Math.abs(npc.z)).toBeLessThan(30);
        expect(obstacles).toContainEqual({ x: npc.x, z: npc.z, r: 0.72 });
      }
      const arena = SECOND_SEMESTER_BOSS_ARENAS[chapterId];
      expect(Math.abs(arena.x)).toBeLessThan(30);
      expect(Math.abs(arena.z)).toBeLessThan(30);
      expect(obstacles).toContainEqual({ x: arena.x, z: arena.z, r: arena.r });
    }
  });
});
