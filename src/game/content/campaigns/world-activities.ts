import type { WorldStationId } from "../sim/quest";
import { WORLD_STATIONS } from "../sim/world";

export type WorldActivityMode = "sequence" | "budget";

export interface WorldActivityCard {
  id: string;
  label: string;
  cost?: number;
}

export interface WorldActivityDefinition {
  id: WorldStationId;
  title: string;
  stationName: string;
  instructions: string;
  mode: WorldActivityMode;
  cards: WorldActivityCard[];
  solution?: string[];
  budget?: number;
  requiredCardIds?: string[];
  successText: string;
}

export const WORLD_ACTIVITY_QUESTS: Record<WorldStationId, string[]> = {
  "bridge-workbench": ["ch1-math-number-tools"],
  "records-station": ["ch1-chinese-observation", "ch1-village-charter", "ch1-chinese-reconstruction-report"],
  "caravan-post": ["ch1-english-first-contact", "ch1-english-caravan-reply"],
  "market-stall": ["ch1-market-reconstruction", "ch1-math-festival-audit"],
  "festival-board": ["ch1-festival-story", "ch1-festival-plan"],
};

export const WORLD_ACTIVITY_STATIONS = WORLD_STATIONS;

export const WORLD_ACTIVITY_DEFINITIONS: Record<WorldStationId, WorldActivityDefinition> = {
  "bridge-workbench": {
    id: "bridge-workbench",
    title: "修桥工坊 · 木料装配",
    stationName: "修桥工坊",
    instructions: "真正动手前，先把施工步骤排好：先测量，再切割，最后铺设桥面。",
    mode: "sequence",
    cards: [
      { id: "measure", label: "测量桥面长度" },
      { id: "cut", label: "按尺寸切割木板" },
      { id: "lay", label: "铺设桥面木板" },
    ],
    solution: ["measure", "cut", "lay"],
    successText: "木料准备完成！现在进入修桥验收学习任务。",
  },
  "records-station": {
    id: "records-station",
    title: "村庄档案台 · 整理观察",
    stationName: "档案台",
    instructions: "把一条可靠的观察记录整理完整：先交代地点，再描述现象，最后补上证据。",
    mode: "sequence",
    cards: [
      { id: "place", label: "地点：桥头" },
      { id: "phenomenon", label: "现象：桥面木板松动" },
      { id: "evidence", label: "证据：检查发现三块木板断裂" },
    ],
    solution: ["place", "phenomenon", "evidence"],
    successText: "观察记录已整理好！接下来学习如何表达和论证。",
  },
  "caravan-post": {
    id: "caravan-post",
    title: "商队信箱 · 拼出求援短讯",
    stationName: "商队信箱",
    instructions: "商队留下了一条英文短讯。按正确语序拼出这句话：We need help at the bridge.",
    mode: "sequence",
    cards: [
      { id: "we", label: "We" },
      { id: "need", label: "need" },
      { id: "help", label: "help" },
      { id: "at", label: "at" },
      { id: "the", label: "the" },
      { id: "bridge", label: "bridge." },
    ],
    solution: ["we", "need", "help", "at", "the", "bridge"],
    successText: "短讯成功解读！现在继续学习如何阅读和回应英文信息。",
  },
  "market-stall": {
    id: "market-stall",
    title: "集市摊位 · 采购清单",
    stationName: "集市摊位",
    instructions: "修桥预算最多15枚银币。请选择必需物资：木板8、绳索3、钉子2。灯笼和彩旗是庆典装饰，不属于修桥采购。",
    mode: "budget",
    cards: [
      { id: "planks", label: "木板", cost: 8 },
      { id: "rope", label: "绳索", cost: 3 },
      { id: "nails", label: "钉子", cost: 2 },
      { id: "lanterns", label: "灯笼", cost: 5 },
      { id: "flags", label: "彩旗", cost: 4 },
    ],
    budget: 15,
    requiredCardIds: ["planks", "rope", "nails"],
    successText: "采购清单核对完成！现在进入预算与数量的正式学习任务。",
  },
  "festival-board": {
    id: "festival-board",
    title: "庆典公告板 · 排版公告",
    stationName: "庆典公告板",
    instructions: "把公告内容排成清楚、方便阅读的顺序：先标题，再写时间地点，最后发出邀请。",
    mode: "sequence",
    cards: [
      { id: "title", label: "标题：暴雨后重建庆典" },
      { id: "details", label: "时间与地点：周六上午，村庄广场" },
      { id: "invitation", label: "邀请语：欢迎大家一起参加" },
    ],
    solution: ["title", "details", "invitation"],
    successText: "庆典公告排版完成！接下来完善公告内容和活动计划。",
  },
};

export function getWorldActivityForQuest(questId: string | null | undefined): WorldStationId | null {
  if (!questId) return null;
  return (Object.keys(WORLD_ACTIVITY_QUESTS) as WorldStationId[])
    .find((stationId) => WORLD_ACTIVITY_QUESTS[stationId].includes(questId)) ?? null;
}

export function isWorldActivityAvailable(stationId: WorldStationId, questId: string | null | undefined): boolean {
  return !!questId && !!WORLD_ACTIVITY_QUESTS[stationId]?.includes(questId);
}
