import type { WorldStationId } from "../../sim/quest";
import { WORLD_STATIONS } from "../../sim/world";

export type WorldActivityMode = "sequence" | "budget";

export interface WorldActivityCard {
  id: string;
  label: string;
  cost?: number;
}

export interface WorldActivityDefinition {
  questId: string;
  stationId: WorldStationId;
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

export const WORLD_STATION_LABELS: Record<WorldStationId, string> = {
  "bridge-workbench": "修桥工坊",
  "records-station": "档案台",
  "caravan-post": "商队信箱",
  "market-stall": "集市摊位",
  "festival-board": "庆典公告板",
};

export const WORLD_ACTIVITY_CONTENT_BY_QUEST: Record<string, WorldActivityDefinition> = {
  "ch1-math-number-tools": {
    questId: "ch1-math-number-tools", stationId: "bridge-workbench",
    title: "修桥工坊 · 木料装配", stationName: "修桥工坊",
    instructions: "真正动手前，先把施工步骤排好：先测量，再切割，最后铺设桥面。",
    mode: "sequence",
    cards: [{ id: "measure", label: "测量桥面长度" }, { id: "cut", label: "按尺寸切割木板" }, { id: "lay", label: "铺设桥面木板" }],
    solution: ["measure", "cut", "lay"],
    successText: "木料准备完成！现在进入修桥验收学习任务。",
  },
  "ch1-chinese-observation": {
    questId: "ch1-chinese-observation", stationId: "records-station",
    title: "村庄档案台 · 整理观察", stationName: "档案台",
    instructions: "把一条可靠的观察记录整理完整：先交代地点，再描述现象，最后补上证据。",
    mode: "sequence",
    cards: [{ id: "place", label: "地点：桥头" }, { id: "phenomenon", label: "现象：桥面木板松动" }, { id: "evidence", label: "证据：检查发现三块木板断裂" }],
    solution: ["place", "phenomenon", "evidence"],
    successText: "观察记录已整理好！接下来学习如何表达和论证。",
  },
  "ch1-english-first-contact": {
    questId: "ch1-english-first-contact", stationId: "caravan-post",
    title: "商队信箱 · 拼出求援短讯", stationName: "商队信箱",
    instructions: "商队留下了一条英文短讯。按正确语序拼出这句话：We need help at the bridge.",
    mode: "sequence",
    cards: [{ id: "we", label: "We" }, { id: "need", label: "need" }, { id: "help", label: "help" }, { id: "at", label: "at" }, { id: "the", label: "the" }, { id: "bridge", label: "bridge." }],
    solution: ["we", "need", "help", "at", "the", "bridge"],
    successText: "短讯成功解读！现在继续学习如何阅读英文信息。",
  },
  "ch1-village-charter": {
    questId: "ch1-village-charter", stationId: "records-station",
    title: "村庄档案台 · 制定互助公约", stationName: "档案台",
    instructions: "村民要一起重建家园。把公约制定过程排好：先找出共同问题，再商量规则，最后明确每个人的责任。",
    mode: "sequence",
    cards: [{ id: "problem", label: "整理大家遇到的共同问题" }, { id: "rules", label: "商量并写下互助规则" }, { id: "responsibility", label: "明确分工与执行责任" }],
    solution: ["problem", "rules", "responsibility"],
    successText: "互助公约框架完成！现在学习如何清楚表达规则和理由。",
  },
  "ch1-english-caravan-reply": {
    questId: "ch1-english-caravan-reply", stationId: "caravan-post",
    title: "商队信箱 · 组装补给回信", stationName: "商队信箱",
    instructions: "选择正确语序，拼出回信：Thank you. We will send supplies tomorrow.",
    mode: "sequence",
    cards: [{ id: "thank", label: "Thank you." }, { id: "we", label: "We will" }, { id: "send", label: "send supplies" }, { id: "tomorrow", label: "tomorrow." }],
    solution: ["thank", "we", "send", "tomorrow"],
    successText: "补给回信已组装！接下来完成正式的英文阅读与回应任务。",
  },
  "ch1-market-reconstruction": {
    questId: "ch1-market-reconstruction", stationId: "market-stall",
    title: "集市摊位 · 修桥采购清单", stationName: "集市摊位",
    instructions: "修桥预算最多15枚银币。请选择必需物资：木板8、绳索3、钉子2。灯笼和彩旗是庆典装饰，不属于修桥采购。",
    mode: "budget",
    cards: [{ id: "planks", label: "木板", cost: 8 }, { id: "rope", label: "绳索", cost: 3 }, { id: "nails", label: "钉子", cost: 2 }, { id: "lanterns", label: "灯笼", cost: 5 }, { id: "flags", label: "彩旗", cost: 4 }],
    budget: 15, requiredCardIds: ["planks", "rope", "nails"],
    successText: "修桥采购清单核对完成！现在进入正式的预算与数量学习任务。",
  },
  "ch1-festival-story": {
    questId: "ch1-festival-story", stationId: "festival-board",
    title: "庆典公告板 · 整理故事线", stationName: "庆典公告板",
    instructions: "把庆典故事整理成清楚的起因、经过和结果，让公告读起来有头有尾。",
    mode: "sequence",
    cards: [{ id: "beginning", label: "起因：暴雨冲坏了村里的桥" }, { id: "middle", label: "经过：村民分工合作修复桥梁" }, { id: "ending", label: "结果：商队平安归来，大家举办庆典" }],
    solution: ["beginning", "middle", "ending"],
    successText: "故事线整理完成！现在把它写成一份有温度的公告。",
  },
  "ch1-festival-plan": {
    questId: "ch1-festival-plan", stationId: "festival-board",
    title: "庆典公告板 · 布置现场", stationName: "庆典公告板",
    instructions: "为了让庆典安全又整齐，先测量场地，再安排桌椅位置，最后布置装饰。",
    mode: "sequence",
    cards: [{ id: "measure", label: "测量广场可用空间" }, { id: "furniture", label: "规划桌椅摆放位置" }, { id: "decorate", label: "布置灯笼和彩旗" }],
    solution: ["measure", "furniture", "decorate"],
    successText: "庆典现场布局完成！接下来计算桌椅和装饰的数量。",
  },
  "ch1-chinese-reconstruction-report": {
    questId: "ch1-chinese-reconstruction-report", stationId: "records-station",
    title: "村庄档案台 · 整理重建报告", stationName: "档案台",
    instructions: "报告要让读者相信。把材料组织成：先陈述事实，再提供证据，最后得出结论。",
    mode: "sequence",
    cards: [{ id: "facts", label: "事实：桥梁已经修复并重新开放" }, { id: "evidence", label: "证据：检查记录与村民反馈" }, { id: "conclusion", label: "结论：分工合作让重建顺利完成" }],
    solution: ["facts", "evidence", "conclusion"],
    successText: "报告证据链已整理！现在完成正式的重建报告写作。",
  },
  "ch1-math-festival-audit": {
    questId: "ch1-math-festival-audit", stationId: "market-stall",
    title: "集市摊位 · 庆典物资复核", stationName: "集市摊位",
    instructions: "庆典物资预算14枚银币。请选择本次清单需要的桌椅和灯笼：桌子5、椅子4、灯笼3。烟花6和彩旗2不在本次清单内。",
    mode: "budget",
    cards: [{ id: "tables", label: "桌子", cost: 5 }, { id: "chairs", label: "椅子", cost: 4 }, { id: "lanterns", label: "灯笼", cost: 3 }, { id: "fireworks", label: "烟花", cost: 6 }, { id: "flags", label: "彩旗", cost: 2 }],
    budget: 14, requiredCardIds: ["tables", "chairs", "lanterns"],
    successText: "庆典物资复核完成！现在进入最终数量与预算验收。",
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

function hashSeed(value: string): number {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function getWorldActivityCardOrder(activity: WorldActivityDefinition): WorldActivityCard[] {
  const cards = [...activity.cards];
  let seed = hashSeed(activity.questId);
  for (let index = cards.length - 1; index > 0; index -= 1) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const swapIndex = seed % (index + 1);
    [cards[index], cards[swapIndex]] = [cards[swapIndex]!, cards[index]!];
  }
  if (activity.solution && cards.map((card) => card.id).join("|") === activity.solution.join("|")) cards.reverse();
  return cards;
}

export function getWorldActivityTotalCost(activity: WorldActivityDefinition, selectedIds: readonly string[]): number {
  return selectedIds.reduce((sum, id) => sum + (activity.cards.find((card) => card.id === id)?.cost ?? 0), 0);
}

export function isWorldActivityComplete(activity: WorldActivityDefinition, selectedIds: readonly string[]): boolean {
  if (activity.mode === "sequence") {
    const solution = activity.solution ?? [];
    return solution.length > 0
      && selectedIds.length === solution.length
      && solution.every((id, index) => selectedIds[index] === id);
  }
  const required = activity.requiredCardIds ?? [];
  return required.length > 0
    && selectedIds.length === required.length
    && required.every((id) => selectedIds.includes(id))
    && getWorldActivityTotalCost(activity, selectedIds) <= (activity.budget ?? 0);
}
