import { getNextCampaignQuest, isChapterComplete, type CampaignProgress } from "../content/campaigns/runtime";
import type { Progress } from "./quest";
import { getWorldActivityForQuest, WORLD_ACTIVITY_DEFINITIONS, WORLD_ACTIVITY_STATIONS } from "../content/campaigns/world-activities";
import {
  BRIDGE, CITY_BLUEPRINT_BOARD, CITY_COLOSSUS_ARENA, CITY_NPCS, FOREST_NPCS, FOREST_PATTERN_STONE,
  FOREST_GUARDIAN, HERITAGE_ECHO_ARENA, HERITAGE_INSCRIPTION, HERITAGE_NPCS, NPCS, STORM_ALTAR, STORM_ALTAR_APPROACH, TRIAL_NPCS, SECOND_SEMESTER_NPCS, SECOND_SEMESTER_BOSS_ARENAS,
} from "./world";

export interface QuestWaypoint {
  x: number;
  z: number;
  label: string;
}

const CAMPAIGN_NPCS = {
  ...NPCS, ...FOREST_NPCS, ...CITY_NPCS, ...HERITAGE_NPCS, ...TRIAL_NPCS,
};

const NPC_LABELS: Record<string, string> = {
  chief: "村长", librarian: "图书管理员", keeper: "驿站联络员",
  carpenter: "木匠", scribe: "村庄记录员", merchant: "集市商贩",
  "forest-archivist": "森林档案员", "forest-naturalist": "自然观察员", "forest-scout": "森林向导",
  "city-scribe": "城市记录官", "city-engineer": "城市工程师", "city-ambassador": "国际交流使者",
  "heritage-poet": "诗文讲习师", "heritage-surveyor": "遗迹测绘员", "heritage-guide": "文明遗迹向导",
  "trial-archivist": "星辰档案员", "trial-engineer": "资源调度工程师",
  "trial-envoy": "远征交流使者", "star-guardian": "星辰守护者",
};

const CLUE_WAYPOINTS: Record<string, QuestWaypoint> = {
  "forest-pattern-observation": { ...FOREST_PATTERN_STONE, label: "观察森林规律之石" },
  "city-blueprint-observation": { ...CITY_BLUEPRINT_BOARD, label: "查看城市规划图" },
  "heritage-inscription-observation": { ...HERITAGE_INSCRIPTION, label: "阅读遗迹碑文" },
};

/** One data-driven waypoint: opening steps, next lesson, optional clue, or chapter handoff. */
export function getQuestWaypoint(progress: Progress, campaign: CampaignProgress): QuestWaypoint | null {
  if (campaign.activeQuestId) {
    if (campaign.activeChapterId === "ch1") {
      const stationId = getWorldActivityForQuest(campaign.activeQuestId);
      if (stationId) {
        const station = WORLD_ACTIVITY_STATIONS[stationId];
        return { x: station.x, z: station.z, label: `前往${WORLD_ACTIVITY_DEFINITIONS[stationId].stationName}，完成现场互动` };
      }
    }
    return null;
  }

  if (campaign.activeChapterId === "ch1") {
    if (progress.stage === "none") return { ...NPCS.chief, label: "找村长，了解暴雨后的麻烦" };
    if (progress.stage === "accepted") return { ...NPCS.librarian, label: "找图书管理员，查看修桥线索" };
    if (progress.stage === "clue") return null;
    if (!campaign.crossedBridge) return { x: BRIDGE.xMax + 0.9, z: 0, label: "走过修好的小桥" };
  }

  // Boss victory is the chapter handoff. The completion UI advances directly,
  // so the child never has to return across the map to a previously visited NPC.
  if (isChapterComplete(campaign, campaign.activeChapterId)) return null;

  const nextQuest = getNextCampaignQuest(campaign);
  if (!nextQuest) {
    if (campaign.activeChapterId === "ch1") {
      return { x: STORM_ALTAR_APPROACH.x, z: STORM_ALTAR_APPROACH.z, label: "前往风暴核心，选择 Boss 难度" };
    }
    if (campaign.activeChapterId === "ch2") return { ...FOREST_GUARDIAN, label: "前往森林守护者，选择基础或进阶挑战" };
    if (campaign.activeChapterId === "ch3") return { ...CITY_COLOSSUS_ARENA, label: "前往齿轮巨像，选择基础或进阶挑战" };
    if (campaign.activeChapterId === "ch4") return { ...HERITAGE_ECHO_ARENA, label: "前往回响守护者，选择基础或进阶挑战" };
    if (campaign.activeChapterId === "ch5") return { ...TRIAL_NPCS["star-guardian"], label: "前往中继站守卫，选择基础或进阶挑战" };
    const secondArena = SECOND_SEMESTER_BOSS_ARENAS[campaign.activeChapterId as keyof typeof SECOND_SEMESTER_BOSS_ARENAS];
    if (secondArena) return { ...secondArena, label: "前往本章守护者，选择基础或进阶挑战" };
    return null;
  }

  const missingClue = nextQuest.requiredClueIds?.find((clueId) => !campaign.collectedClueIds.includes(clueId));
  if (missingClue && CLUE_WAYPOINTS[missingClue]) return CLUE_WAYPOINTS[missingClue];

  const npcId = nextQuest.npcId;
  if (!npcId) return null;
  const chapterNpc = SECOND_SEMESTER_NPCS[campaign.activeChapterId as keyof typeof SECOND_SEMESTER_NPCS];
  const chapterPosition = chapterNpc ? (chapterNpc as Record<string, { x: number; z: number; rot: number }>)[npcId] : undefined;
  const position = chapterPosition ?? CAMPAIGN_NPCS[npcId];
  if (!position) return null;
  return { ...position, label: `找${NPC_LABELS[npcId] ?? "任务伙伴"}：${nextQuest.title}` };
}


/** The City Colossus can only be challenged after the player reaches its arena. */
const BOSS_ARENAS = {
  ch1: STORM_ALTAR,
  ch2: FOREST_GUARDIAN,
  ch3: CITY_COLOSSUS_ARENA,
  ch4: HERITAGE_ECHO_ARENA,
  ch5: TRIAL_NPCS["star-guardian"],
  ...SECOND_SEMESTER_BOSS_ARENAS,
} as const;

/** Every chapter Boss is a world encounter, not a remote action from the HUD. */
export function isWithinChapterBossArenaReach(
  position: { x: number; z: number },
  chapterId: string,
  radius = 3.2,
): boolean {
  const arena = BOSS_ARENAS[chapterId as keyof typeof BOSS_ARENAS];
  return !!arena && Math.hypot(position.x - arena.x, position.z - arena.z) <= radius;
}

/** Backward-compatible city-specific helper used by existing tests and callers. */
export function isWithinCityColossusReach(position: { x: number; z: number }, radius = 3.2): boolean {
  return isWithinChapterBossArenaReach(position, "ch3", radius);
}
