import { getNextCampaignQuest, isChapterComplete, type CampaignProgress } from "../content/campaigns/runtime";

// Pure quest rules: no React, no three.js.
export type QuestStage = "none" | "accepted" | "clue" | "solved";
export type CharacterId = "chief" | "librarian" | "keeper" | "carpenter" | "scribe" | "merchant";
export type ForestNpcId = "forest-archivist" | "forest-naturalist" | "forest-scout";
export type CityNpcId = "city-scribe" | "city-engineer" | "city-ambassador";
export type HeritageNpcId = "heritage-poet" | "heritage-surveyor" | "heritage-guide";
export type TrialNpcId = "trial-archivist" | "trial-engineer" | "trial-envoy" | "star-guardian";
export type NpcId = CharacterId | ForestNpcId | CityNpcId | HeritageNpcId | TrialNpcId | "forest-pattern-stone" | "city-blueprint-board" | "heritage-inscription";
export type DialogAction =
  | "accept" | "later" | "startMath" | "startChapterQuest"
  | "recordForestPattern" | "recordCityBlueprint" | "recordHeritageInscription"
  | "enterForest" | "enterCity" | "enterHeritage" | "enterFinalTrial" | "close";

export const CORRECT_ANSWER = 4;
export const REWARD_XP = 20;
export const REWARD_COINS = 10;
export const QUEST_NAME = "修复村庄小桥";
export const MATH_QUESTION = "修桥需要 24 块木板。每捆有 6 块，需要几捆？";

export interface Progress {
  stage: QuestStage;
  xp: number;
  coins: number;
  rewardClaimed: boolean;
  crossedBridge: boolean;
  /** @deprecated Legacy save field; retained only for old save compatibility. */
  lighthouseBriefed: boolean;
}

export const initialProgress: Progress = {
  stage: "none",
  xp: 0,
  coins: 0,
  rewardClaimed: false,
  crossedBridge: false,
  lighthouseBriefed: false,
};

export interface AnswerResult {
  correct: boolean;
  message: string;
}

const HINTS = [
  "差一点点！没关系，再想想。小提示：可以用除法，24 ÷ 6 = ?",
  "继续加油！试着数一数：一捆 6 块，6、12、18、24……一共数了几次？",
  "你已经很接近啦！想一想：6 × ? = 24",
];

/** attempt = number of wrong tries before this one. */
export function checkAnswer(raw: string, attempt: number): AnswerResult {
  const text = raw.trim();
  if (!/^\d+(\.\d+)?$/.test(text)) {
    return { correct: false, message: "请输入一个数字哦～比如 1、2、3" };
  }
  if (Number(text) === CORRECT_ANSWER) {
    return { correct: true, message: "答对啦！24 ÷ 6 = 4，需要 4 捆木板！" };
  }
  const hint = HINTS[Math.min(attempt, HINTS.length - 1)] ?? HINTS[0] ?? "";
  return { correct: false, message: hint };
}

/** Marks the challenge solved and grants the reward exactly once. */
export function completeChallenge(p: Progress): Progress {
  if (p.rewardClaimed) return { ...p, stage: "solved" };
  return {
    ...p,
    stage: "solved",
    xp: p.xp + REWARD_XP,
    coins: p.coins + REWARD_COINS,
    rewardClaimed: true,
  };
}

export interface DialogScript {
  name: string;
  lines: string[];
  choices: { label: string; action: DialogAction }[];
}

export function getDialog(npc: NpcId, stage: QuestStage, campaignProgress?: CampaignProgress): DialogScript {
  const progress = campaignProgress;
  const chapterNpcNames: Record<string, string> = {
    "forest-archivist": "森林档案员", "forest-naturalist": "自然观察员", "forest-scout": "森林向导",
    "city-scribe": "城市记录官", "city-engineer": "城市工程师", "city-ambassador": "国际交流使者",
    "heritage-poet": "诗文讲习师", "heritage-surveyor": "遗迹测绘员", "heritage-guide": "文明遗迹向导",
    "trial-archivist": "星辰档案员", "trial-engineer": "资源调度工程师", "trial-envoy": "远征交流使者",
  };
  const chapterNpcIds: Record<string, string[]> = {
    ch2: ["forest-archivist", "forest-naturalist", "forest-scout"],
    ch3: ["city-scribe", "city-engineer", "city-ambassador"],
    ch4: ["heritage-poet", "heritage-surveyor", "heritage-guide"],
    ch5: ["trial-archivist", "trial-engineer", "trial-envoy"],
  };
  const chapterHandoffs: Record<string, { npcId: string; name: string; lines: string[]; action: DialogAction }> = {
    ch2: { npcId: "forest-scout", name: "森林向导", lines: ["森林信标已经修复，失联商队也安全离开了。", "城市中继站收到了森林信号，下一段线索指向智慧之城。"], action: "enterCity" },
    ch3: { npcId: "city-ambassador", name: "国际交流使者", lines: ["城市中继站重新连接，居民也找回了协作的办法。", "遗迹坐标已经解码，下一站是诗与文明的古老遗迹。"], action: "enterHeritage" },
    ch4: { npcId: "heritage-guide", name: "文明遗迹向导", lines: ["古代观测台已经恢复，星辰网络的起源终于清楚了。", "最后的坐标指向星辰试炼场，全年远征即将迎来最后一节课。"], action: "enterFinalTrial" },
  };

  if (progress && chapterNpcIds[progress.activeChapterId]?.includes(npc)) {
    const chapterId = progress.activeChapterId;
    const handoff = chapterHandoffs[chapterId];
    if (isChapterComplete(progress, chapterId) && handoff?.npcId === npc) {
      return { name: handoff.name, lines: handoff.lines, choices: [{ label: "前往下一章", action: handoff.action }] };
    }
    const nextQuest = getNextCampaignQuest(progress);
    if (progress.activeQuestId) {
      return {
        name: chapterNpcNames[npc] ?? "任务伙伴",
        lines: ["先完成手上的课程吧！学习手册会记录你的学习进度，完成后我们再继续远征。"],
        choices: [{ label: "我会继续完成", action: "close" }],
      };
    }
    if (!nextQuest) {
      return {
        name: chapterNpcNames[npc] ?? "任务伙伴",
        lines: ["本章所有主线课程都完成了！现在是最后一节课，请打开章节挑战，自由选择基础或进阶 Boss。"],
        choices: [{ label: "打开 Boss 挑战", action: "close" }],
      };
    }
    const targetNpc = nextQuest.npcId;
    if (npc !== targetNpc) {
      return {
        name: chapterNpcNames[npc] ?? "任务伙伴",
        lines: [`当前主线是“${nextQuest.title}”。跟随黄色指引去找${targetNpc ? chapterNpcNames[targetNpc] ?? "任务伙伴" : "下一位伙伴"}吧！`],
        choices: [{ label: "知道了", action: "close" }],
      };
    }
    return {
      name: chapterNpcNames[npc] ?? "任务伙伴",
      lines: [...(nextQuest.dialogue?.intro ?? [nextQuest.storyBeat ?? nextQuest.title]), nextQuest.dialogue?.prompt ?? "一起完成这项委托吧！"],
      choices: [{ label: "开始这节课", action: "startChapterQuest" }],
    };
  }

  if (progress && npc === "star-guardian") {
    if (isChapterComplete(progress, "ch5")) return {
      name: "星辰守护者",
      lines: ["你击败了星辰知识守护者！五年级远征到这里告一段落。真正的学习仍会继续：回到学习手册，按计划完成延迟复习，让今天的能力留得更久。"],
      choices: [{ label: "完成五年级远征", action: "close" }],
    };
    const nextQuest = getNextCampaignQuest(progress, "ch5");
    return nextQuest
      ? { name: "星辰守护者", lines: [`远征档案还差最后几项。先完成“${nextQuest.title}”，再来迎接最后一节课。`], choices: [{ label: "继续完成主线", action: "close" }] }
      : { name: "星辰守护者", lines: ["全年主线课程已经完成。最后一节课就是综合 Boss：你可以自由选择基础或进阶版本，击败其中一个就能完成五年级远征。"], choices: [{ label: "打开 Boss 挑战", action: "close" }] };
  }

  if (progress && npc === "forest-pattern-stone") {
    const recorded = progress.collectedClueIds.includes("forest-pattern-observation");
    return recorded
      ? { name: "森林规律之石", lines: ["这条观察已经记在冒险日志里。它是可选探索内容，不影响主线课程。"], choices: [{ label: "继续探索", action: "close" }] }
      : { name: "森林规律之石", lines: ["石碑上刻着一组不断变化的图形。仔细比较相邻图形，你会发现其中隐藏着数量规律。", "可以把这条观察记录为冒险笔记；它是可选探索内容，不影响主线进度。"], choices: [{ label: "记录观察笔记", action: "recordForestPattern" }] };
  }
  if (progress && npc === "city-blueprint-board") {
    const recorded = progress.collectedClueIds.includes("city-blueprint-observation");
    return recorded
      ? { name: "城市规划图", lines: ["这条规划观察已经记在冒险日志里。它是可选探索内容，不影响主线课程。"], choices: [{ label: "继续探索", action: "close" }] }
      : { name: "城市规划图", lines: ["规划图上标出了公共广场、花坛和服务站。观察尺寸和区域之间的关系，可以帮助你读懂城市布局。", "可以把这条观察记录为冒险笔记；它是可选探索内容，不影响主线进度。"], choices: [{ label: "记录观察笔记", action: "recordCityBlueprint" }] };
  }
  if (progress && npc === "heritage-inscription") {
    const recorded = progress.collectedClueIds.includes("heritage-inscription-observation");
    return recorded
      ? { name: "文明遗迹碑文", lines: ["这条碑文观察已经记在冒险日志里。它是可选探索内容，不影响主线课程。"], choices: [{ label: "继续探索", action: "close" }] }
      : { name: "文明遗迹碑文", lines: ["石碑上刻着关于殿门、回廊和石柱的方位提示。先找参照物，再判断方向，就能读懂遗迹布局。", "可以把这条观察记录为冒险笔记；它是可选探索内容，不影响主线进度。"], choices: [{ label: "记录观察笔记", action: "recordHeritageInscription" }] };
  }

  if (progress && progress.activeChapterId === "ch1" && stage === "solved" && progress.crossedBridge
    && (npc === "chief" || npc === "librarian" || npc === "keeper" || npc === "carpenter" || npc === "scribe" || npc === "merchant")) {
    if (isChapterComplete(progress, "ch1") && npc === "keeper") {
      return {
        name: "驿站联络员",
        lines: [
          "晨光村终于恢复了往日的热闹！你帮助大家修好了桥梁、重开集市，也找回了失联商队。",
          "庆典已经准备好了。山谷里的异常信号仍然没有答案，知识森林也许藏着新的线索。",
        ],
        choices: [{ label: "出发前往知识森林！", action: "enterForest" }],
      };
    }
    const nextQuest = getNextCampaignQuest(progress, "ch1");
    if (!nextQuest) {
      return {
        name: "村长",
        lines: ["所有主线课程都完成了！现在是晨光村的最后一节课。你可以自由选择基础或进阶 Boss，击败其中一个就能开启下一章。"],
        choices: [{ label: "我准备好挑战了", action: "close" }],
      };
    }
    const names: Record<string, string> = {
      chief: "村长", librarian: "图书管理员", keeper: "驿站联络员",
      carpenter: "木匠", scribe: "村庄记录员", merchant: "集市商贩",
    };
    const targetNpc = nextQuest.npcId ?? "chief";
    if (progress.activeQuestId) {
      return {
        name: names[targetNpc] ?? "任务伙伴",
        lines: ["先完成手上的委托吧！学习手册会记录你的进度，完成后我们再继续村庄重建。"],
        choices: [{ label: "我会继续完成", action: "close" }],
      };
    }
    if (npc !== targetNpc) {
      return {
        name: names[npc] ?? "村民",
        lines: [`当前最重要的是“${nextQuest.title}”。跟随黄色指引去找${names[targetNpc] ?? "任务伙伴"}吧！`],
        choices: [{ label: "知道了", action: "close" }],
      };
    }
    return {
      name: names[targetNpc] ?? "任务伙伴",
      lines: [...(nextQuest.dialogue?.intro ?? [nextQuest.storyBeat ?? nextQuest.title]), nextQuest.dialogue?.prompt ?? "一起完成这项委托吧！"],
      choices: [{ label: "开始这节课", action: "startChapterQuest" }],
    };
  }

  if (progress && npc === "keeper") {
    return {
      name: "驿站联络员",
      lines: [
        "这里是晨光村的驿站信号塔。暴雨让通信中断了，等小桥恢复通行后，我们就能重新联系远方的伙伴。",
        "山谷里似乎发生了什么事，我会继续留意新的消息。",
      ],
      choices: [{ label: "我知道了", action: "close" }],
    };
  }
  if (npc === "chief") {
    const name = "村长";
    if (stage === "none") return {
      name,
      lines: ["你好呀，小旅行者！欢迎来到奇幻知识大陆的晨光村。", "昨晚的暴风雨把村子东边的小桥冲坏了，大家都过不了河。", "你愿意帮我「修复村庄小桥」吗？"],
      choices: [{ label: "我来帮忙！", action: "accept" }, { label: "再想想", action: "later" }],
    };
    if (stage === "accepted") return {
      name,
      lines: ["图书管理员知道修桥需要多少材料。", "她就在村子西北边、蓝色屋顶的图书馆门口，快去找她吧！"],
      choices: [{ label: "好的！", action: "close" }],
    };
    if (stage === "clue") return {
      name,
      lines: ["算出需要几捆木板了吗？慢慢来，我相信你！"],
      choices: [{ label: "去做题", action: "startMath" }, { label: "等一下", action: "close" }],
    };
    return {
      name,
      lines: ["太棒了！小桥修好啦，全村都要谢谢你！", "快走过小桥，去村口驿站看看通信是否恢复了！"],
      choices: [{ label: "出发！", action: "close" }],
    };
  }

  const name = "图书管理员";
  if (stage === "none") return {
    name,
    lines: ["欢迎来到图书馆！这里有好多有趣的书。", "对了，村长好像有事找你，他就在村子广场上。"],
    choices: [{ label: "知道啦", action: "close" }],
  };
  if (stage === "accepted") return {
    name,
    lines: [
      "你是来帮忙修桥的吧？我在《村庄建造手册》里找到了线索：",
      `「${MATH_QUESTION}」`,
      "读题时找一找：一共要多少块？每捆有多少块？来算一算吧！",
    ],
    choices: [{ label: "开始挑战", action: "startMath" }],
  };
  if (stage === "clue") return {
    name,
    lines: [`再读一遍题目：「${MATH_QUESTION}」`, "准备好再试一次了吗？"],
    choices: [{ label: "开始挑战", action: "startMath" }, { label: "等一下", action: "close" }],
  };
  return {
    name,
    lines: ["你真是个爱动脑筋的孩子！欢迎常来图书馆看书。"],
    choices: [{ label: "谢谢！", action: "close" }],
  };
}

export function objectiveText(p: Progress): string {
  if (p.stage === "none") return "和村长聊聊（广场上戴黄帽子的爷爷）";
  if (p.stage === "accepted") return "去图书馆找图书管理员（蓝色屋顶）";
  if (p.stage === "clue") return "解开木板数学题";
  if (!p.crossedBridge) return "走过修好的小桥，继续帮助晨光村";
  return "跟随黄色指引，完成下一项村庄委托";
}

export function checklist(p: Progress): { label: string; done: boolean }[] {
  const order: QuestStage[] = ["none", "accepted", "clue", "solved"];
  const i = order.indexOf(p.stage);
  return [
    { label: "接受任务「修复村庄小桥」", done: i >= 1 },
    { label: "从图书管理员那里获得线索", done: i >= 2 },
    { label: "解开数学题", done: i >= 3 },
    { label: "修好小桥", done: i >= 3 },
    { label: "走过修好的小桥", done: p.crossedBridge },
  ];
}