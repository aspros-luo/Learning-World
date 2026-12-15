// Pure world layout + collision: no React, no three.js.
export const BOUNDS = 30;
export const STREAM = { xMin: 4.6, xMax: 7.4 };
export const BRIDGE_FAR_BANK_X = STREAM.xMax + 1.2;
export const BRIDGE = { xMin: 3.6, xMax: 8.4, zMin: -1.25, zMax: 1.25 };
export const PLAYER_RADIUS = 0.45;
export const SPAWN = { x: -4, z: 7, rot: Math.PI };
export const INTERACT_RANGE = 2.8;

export interface Circle { x: number; z: number; r: number }
export interface House { x: number; z: number; rot: number; roof: string; wall: string; s: number; kind?: "library" | "chief" }
export interface Prop { x: number; z: number; s: number; v: number }

export const NPCS = {
  chief: { x: -1.5, z: 1.8, rot: -0.6 },
  librarian: { x: -9.6, z: -5.4, rot: 0.5 },
  keeper: { x: 16.2, z: -3, rot: -Math.PI / 2 },
} as const;

export const OBSERVATION_BOARD = { x: -3.6, z: 4.8, rot: 0 };
export const SUPPLY_CRATES = { x: -10, z: 4.5, rot: 0 };
export const SIGNAL_BEACON = { x: 23, z: -3, rot: 0 };
export const FOREST_SPAWN = { x: -18, z: 0, rot: Math.PI / 2 };
export const FOREST_PATTERN_STONE = { x: 5, z: -4, rot: 0 };
export const CITY_SPAWN = { x: -18, z: 0, rot: Math.PI / 2 };
export const CITY_NPCS = {
  "city-scribe": { x: -10, z: 0, rot: Math.PI / 2 },
  "city-engineer": { x: 2, z: -10, rot: 0 },
  "city-ambassador": { x: 12, z: 0, rot: -Math.PI / 2 },
} as const;
export const CITY_BLUEPRINT_BOARD = { x: -2, z: -4, rot: 0 };
export const HERITAGE_SPAWN = { x: -18, z: 0, rot: Math.PI / 2 };
export const HERITAGE_NPCS = {
  "heritage-poet": { x: -10, z: 0, rot: Math.PI / 2 },
  "heritage-surveyor": { x: 2, z: -10, rot: 0 },
  "heritage-guide": { x: 12, z: 0, rot: -Math.PI / 2 },
} as const;
export const HERITAGE_INSCRIPTION = { x: -2, z: -4, rot: 0 };
export const TRIAL_SPAWN = { x: -22, z: 0, rot: Math.PI / 2 };
export const TRIAL_NPCS = {
  "trial-archivist": { x: -12, z: 0, rot: Math.PI / 2 },
  "trial-engineer": { x: 0, z: -10, rot: 0 },
  "trial-envoy": { x: 11, z: 0, rot: -Math.PI / 2 },
  "star-guardian": { x: 20, z: -10, rot: -Math.PI / 2 },
} as const;
export const FOREST_NPCS = {
  "forest-archivist": { x: -10, z: 0, rot: Math.PI / 2 },
  "forest-naturalist": { x: -3, z: -7, rot: 0 },
  "forest-scout": { x: 1.5, z: 5, rot: -Math.PI / 2 },
} as const;
export const INTERACTABLES = {
  ...NPCS,
  "observation-board": OBSERVATION_BOARD,
  "supply-crates": SUPPLY_CRATES,
  "signal-beacon": SIGNAL_BEACON,
  ...FOREST_NPCS,
  "forest-pattern-stone": FOREST_PATTERN_STONE,
  ...CITY_NPCS,
  "city-blueprint-board": CITY_BLUEPRINT_BOARD,
  ...HERITAGE_NPCS,
  "heritage-inscription": HERITAGE_INSCRIPTION,
  ...TRIAL_NPCS,
} as const;

export const HOUSES: House[] = [
  { x: -12, z: -9, rot: 0.5, roof: "#4f7fd6", wall: "#f3e6cf", s: 1.35, kind: "library" },
  { x: -3, z: -6.5, rot: 0, roof: "#e0614a", wall: "#f7ecd8", s: 1.1, kind: "chief" },
  { x: -15, z: 3.5, rot: 1.4, roof: "#e8963c", wall: "#f2e2c6", s: 1 },
  { x: -8, z: 12, rot: 2.8, roof: "#8fb84e", wall: "#f5e9d3", s: 0.95 },
  { x: -18, z: -4, rot: 1.9, roof: "#c8628f", wall: "#f3e4cc", s: 0.9 },
];
export const WELL = { x: -6, z: 2.5 };
export const LANDMARK = { x: 19, z: -3 };

function rng(seed: number) {
  let a = seed;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function onPath(x: number, z: number, pad: number) {
  if (Math.abs(z) < 1.6 + pad && x > -18 && x < 26) return true;
  const paths = [
    { ax: -4, az: 0, bx: -3.6, bz: 4.8 },
    { ax: -4, az: 0, bx: -10, bz: 4.5 },
    { ax: 17, az: -2, bx: 23, bz: -3 },
  ];
  for (const path of paths) {
    const dx = path.bx - path.ax, dz = path.bz - path.az;
    const t = Math.max(0, Math.min(1, ((x - path.ax) * dx + (z - path.az) * dz) / (dx * dx + dz * dz)));
    if (Math.hypot(x - (path.ax + t * dx), z - (path.az + t * dz)) < 1.1 + pad) return true;
  }
  // plaza -> library diagonal
  const ax = -4, az = 0, bx = -10.5, bz = -7;
  const dx = bx - ax, dz = bz - az;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - (ax + t * dx), z - (az + t * dz)) < 1.3 + pad;
}

function keepClear(x: number, z: number, pad: number, placed: Prop[], gap: number) {
  if (onPath(x, z, pad)) return false;
  if (x > STREAM.xMin - 1.6 - pad && x < STREAM.xMax + 1.6 + pad) return false;
  for (const h of HOUSES) if (Math.hypot(x - h.x, z - h.z) < 4 * h.s + pad) return false;
  const spots = [NPCS.chief, NPCS.librarian, NPCS.keeper, OBSERVATION_BOARD, SUPPLY_CRATES, SIGNAL_BEACON, SPAWN, WELL];
  for (const s of spots) if (Math.hypot(x - s.x, z - s.z) < 3 + pad) return false;
  if (Math.hypot(x - LANDMARK.x, z - LANDMARK.z) < 5 + pad) return false;
  for (const p of placed) if (Math.hypot(x - p.x, z - p.z) < gap) return false;
  return true;
}

function scatter(seed: number, count: number, pad: number, gap: number, edgeBias: boolean): Prop[] {
  const r = rng(seed);
  const out: Prop[] = [];
  let tries = 0;
  while (out.length < count && tries < count * 60) {
    tries++;
    let x = (r() * 2 - 1) * (BOUNDS - 1);
    let z = (r() * 2 - 1) * (BOUNDS - 1);
    if (edgeBias && r() < 0.55) {
      // push toward the border to frame the village
      const k = 0.75 + r() * 0.25;
      if (r() < 0.5) x = Math.sign(x || 1) * (BOUNDS - 1) * k; else z = Math.sign(z || 1) * (BOUNDS - 1) * k;
    }
    if (!keepClear(x, z, pad, out, gap)) continue;
    out.push({ x, z, s: 0.75 + r() * 0.6, v: r() });
  }
  return out;
}

export const TREES = scatter(7, 64, 0.4, 2.4, true);
export const ROCKS = scatter(21, 18, 0.2, 2, false);
export const FLOWERS = scatter(99, 160, -0.6, 0.6, false);

export const FOREST_TREES = [
  [-23, -14, 1.4], [-18, -10, 1.1], [-13, -15, 1.3], [-7, -15, 1.2],
  [0, -16, 1.4], [-22, 1, 1.2], [-17, 8, 1.5], [-12, 14, 1.1],
  [-7, 12, 1.4], [-2, 14, 1.2], [2, -11, 1.1], [-22, 17, 1.3],
] as const;

export const FOREST_ROCKS = Array.from({ length: 9 }, (_, index) => ({
  x: -19 + index * 2.3,
  z: 4 + Math.sin(index * 2) * 1.5,
  r: 0.45 + (index % 3) * 0.12,
}));

export const FOREST_OBSTACLES: Circle[] = [
  ...Object.values(FOREST_NPCS).map((npc) => ({ x: npc.x, z: npc.z, r: 0.7 })),
  ...FOREST_TREES.map(([x, z, scale]) => ({ x, z, r: 0.72 * scale })),
  ...FOREST_ROCKS,
  { x: FOREST_PATTERN_STONE.x, z: FOREST_PATTERN_STONE.z, r: 1.8 },
];

export const HERITAGE_COLUMNS = [
  { x: -18, z: -9, r: 3, height: 4.5 },
  { x: -17, z: 10, r: 2.8, height: 3.8 },
  { x: -6, z: -15, r: 3, height: 5 },
  { x: 11, z: -14, r: 3.1, height: 4.2 },
  { x: 20, z: -8, r: 2.7, height: 3.7 },
  { x: 21, z: 11, r: 3, height: 4.6 },
] as const;

export const HERITAGE_STRUCTURES: Circle[] = [
  ...HERITAGE_COLUMNS.map(({ x, z, r }) => ({ x, z, r })),
  { x: 5, z: -15, r: 4 },
];

export const HERITAGE_OBSTACLES: Circle[] = [
  ...HERITAGE_STRUCTURES,
  ...Object.values(HERITAGE_NPCS).map((npc) => ({ x: npc.x, z: npc.z, r: 0.7 })),
  { x: HERITAGE_INSCRIPTION.x, z: HERITAGE_INSCRIPTION.z, r: 1.5 },
];

export const TRIAL_OBSTACLES: Circle[] = [
  ...Object.values(TRIAL_NPCS).map((npc) => ({ x: npc.x, z: npc.z, r: 0.7 })),
  { x: -5, z: 13, r: 2.1 },
  { x: 5, z: -17, r: 2.4 },
  { x: 17, z: 13, r: 2.8 },
  { x: -17, z: -18, r: 2.2 },
];

export const CITY_BUILDINGS = [
  { x: -18, z: -9, r: 3, width: 5, height: 4.4, color: "#e7d8bd", roof: "#547eb6" },
  { x: -17, z: 10, r: 2.8, width: 4.5, height: 3.8, color: "#e8d6b8", roof: "#c77b4c" },
  { x: -6, z: -15, r: 3, width: 5.2, height: 4.8, color: "#e6dfc9", roof: "#6a9b79" },
  { x: 11, z: -14, r: 3.1, width: 5.5, height: 5.2, color: "#e4d9c5", roof: "#8d76b4" },
  { x: 20, z: -8, r: 2.7, width: 4.6, height: 4.1, color: "#e8d6b8", roof: "#c77b4c" },
  { x: 21, z: 11, r: 3, width: 5.5, height: 5, color: "#e6dfc9", roof: "#547eb6" },
] as const;

export const CITY_OBSTACLES: Circle[] = [
  ...CITY_BUILDINGS.map(({ x, z, r }) => ({ x, z, r })),
  ...Object.values(CITY_NPCS).map((npc) => ({ x: npc.x, z: npc.z, r: 0.7 })),
  { x: CITY_BLUEPRINT_BOARD.x, z: CITY_BLUEPRINT_BOARD.z, r: 1.5 },
];

export const OBSTACLES: Circle[] = [
  ...HOUSES.map((h) => ({ x: h.x, z: h.z, r: 2.5 * h.s })),
  ...TREES.map((t) => ({ x: t.x, z: t.z, r: 0.55 * t.s })),
  ...ROCKS.map((t) => ({ x: t.x, z: t.z, r: 0.7 * t.s })),
  { x: NPCS.chief.x, z: NPCS.chief.z, r: 0.6 },
  { x: NPCS.librarian.x, z: NPCS.librarian.z, r: 0.6 },
  { x: NPCS.keeper.x, z: NPCS.keeper.z, r: 0.6 },
  { x: OBSERVATION_BOARD.x, z: OBSERVATION_BOARD.z, r: 0.45 },
  { x: SUPPLY_CRATES.x, z: SUPPLY_CRATES.z, r: 0.7 },
  { x: SIGNAL_BEACON.x, z: SIGNAL_BEACON.z, r: 0.55 },
  { x: WELL.x, z: WELL.z, r: 1.1 },
  { x: LANDMARK.x, z: LANDMARK.z, r: 2.2 },
];

function inWater(x: number, z: number, repaired: boolean) {
  const r = PLAYER_RADIUS;
  if (x + r <= STREAM.xMin || x - r >= STREAM.xMax) return false;
  if (repaired && z - r >= BRIDGE.zMin && z + r <= BRIDGE.zMax) return false;
  return true;
}

function blocked(x: number, z: number, repaired: boolean, obstacles: Circle[], waterEnabled: boolean) {
  if (Math.abs(x) > BOUNDS - PLAYER_RADIUS || Math.abs(z) > BOUNDS - PLAYER_RADIUS) return true;
  if (waterEnabled && inWater(x, z, repaired)) return true;
  for (const o of obstacles) if (Math.hypot(x - o.x, z - o.z) < o.r + PLAYER_RADIUS) return true;
  return false;
}

/** Moves from (px,pz) toward (nx,nz), sliding along whichever axis stays free. */
export function resolveMove(px: number, pz: number, nx: number, nz: number, repaired: boolean, obstacles: Circle[] = OBSTACLES, waterEnabled = true) {
  if (!blocked(nx, nz, repaired, obstacles, waterEnabled)) return { x: nx, z: nz };
  if (!blocked(nx, pz, repaired, obstacles, waterEnabled)) return { x: nx, z: pz };
  if (!blocked(px, nz, repaired, obstacles, waterEnabled)) return { x: px, z: nz };
  return { x: px, z: pz };
}