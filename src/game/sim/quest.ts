import { isFirstChapterComplete, type CampaignProgress } from "../content/campaigns/runtime";

// Pure quest rules: no React, no three.js.
export type QuestStage = "none" | "accepted" | "clue" | "solved";
export type CharacterId = "chief" | "librarian" | "keeper";
export type NpcId = CharacterId | "observation-board";
export type DialogAction =
  | "accept" | "later" | "startMath" | "briefed"
  | "startChineseQuest" | "startMathQuest" | "startEnglishQuest" | "recordObservation" | "close";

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

export function getDialog(npc: NpcId, stage: QuestStage, campaignProgress?: CampaignProgress, lighthouseBriefed = false): DialogScript {
  const progress = lighthouseBriefed ? campaignProgress : undefined;
  const completed = (id: string) => !!progress?.completedQuestIds.includes(id);
  const chineseDone = completed("ch1-chinese-observation");
  const mathDone = completed("ch1-math-number-tools");
  const englishDone = completed("ch1-english-first-contact");
  const observationRecorded = !!progress?.collectedClueIds.includes("village-observation");

  if (npc === "observation-board") {
    return observationRecorded
      ? {
          name: "村庄观察记录牌",
          lines: ["你已经记录了村庄的第一条观察线索！图书管理员可以用这份线索带你整理观察者的笔记。"],
          choices: [{ label: "去找图书管理员", action: "close" }],
        }
      : {
          name: "村庄观察记录牌",
          lines: [
            "木牌上画着三幅小图：蓝色屋顶、河边的花朵，还有远处的知识灯塔。",
            "仔细观察这些图案，你发现它们分别代表村庄的建筑、自然和重要地点。",
            "把这条发现记录进远征日志吧！",
          ],
          choices: [{ label: "记录观察线索", action: "recordObservation" }],
        };
  }
  if (progress && isFirstChapterComplete(progress) && npc === "keeper") {
    return {
      name: "灯塔守望者",
      lines: [
        "晨光村的三项学习委托都完成了！你帮助村民重新点亮了知识灯塔。",
        "你已经学会观察、计算和与伙伴交流，但真正的掌握还需要在不同时间、不同情境中继续练习。",
        "远处的知识森林已经显现出道路。下一次远征，我们将在那里寻找新的线索！",
      ],
      choices: [{ label: "期待下一次远征！", action: "close" }],
    };
  }
  if (progress && npc === "librarian" && !chineseDone) {
    return observationRecorded
      ? {
          name: "图书管理员",
          lines: [
            "你已经找到了村庄的第一条观察线索！观察不是匆匆看一眼，而是发现细节、比较信息，再把发现说清楚。",
            "我整理了一本《晨光村观察笔记》，让我们把这份线索变成一段清楚、有顺序的记录。",
          ],
          choices: [{ label: "领取观察委托", action: "startChineseQuest" }],
        }
      : {
          name: "图书管理员",
          lines: ["先去村庄广场边的观察记录牌看看吧。收集第一条线索后，再回来领取观察者的笔记。"],
          choices: [{ label: "我去找观察记录牌", action: "close" }],
        };
  }
  if (progress && npc === "chief" && chineseDone && !mathDone) {
    return {
      name: "村长",
      lines: [
        "你的观察笔记写得真不错！现在我们要为下一段旅程准备物资。",
        "仓库里有一份物资清单。请帮我读懂数量关系，算清楚需要准备多少材料。",
      ],
      choices: [{ label: "领取物资清点委托", action: "startMathQuest" }],
    };
  }
  if (progress && npc === "keeper" && chineseDone && mathDone && !englishDone) {
    return {
      name: "灯塔守望者",
      lines: [
        "观察记录和物资清单都准备好了！灯塔收到了一位远方伙伴的讯息。",
        "我们需要用英语读懂问候，并向新伙伴介绍自己。沟通成功后，远征队就能正式出发。",
      ],
      choices: [{ label: "领取伙伴联络委托", action: "startEnglishQuest" }],
    };
  }
  if (progress && npc === "keeper" && !chineseDone) {
    return {
      name: "灯塔守望者",
      lines: [!observationRecorded
        ? "远征的第一步是学会观察。先去村庄广场边的观察记录牌，找到并记录第一条线索。"
        : progress.activeQuestId
          ? "观察者的笔记已经交给你了。先完成当前委托，记录下你的发现吧！"
          : "你已经找到第一条线索了。去图书馆找管理员，把发现整理成观察笔记吧！"],
      choices: [{ label: !observationRecorded ? "去找观察记录牌" : progress.activeQuestId ? "我会继续完成委托" : "我去找图书管理员", action: "close" }],
    };
  }
  if (progress && npc === "chief" && !chineseDone) {
    return {
      name: "村长",
      lines: [observationRecorded ? "先去图书馆把观察线索整理成笔记吧。完成后我们再一起清点远征物资！" : "先去村庄广场边的观察记录牌收集线索，再去图书馆领取观察者的笔记。"],
      choices: [{ label: "知道了", action: "close" }],
    };
  }
  if (progress && npc === "librarian" && chineseDone) {
    return {
      name: "图书管理员",
      lines: [mathDone ? "观察笔记和物资清单都已经归档啦！去知识灯塔找守望者，看看远方传来了什么消息。" : "观察笔记已经归档啦！接下来去找村长清点远征物资。"],
      choices: [{ label: "去找村长", action: "close" }],
    };
  }
  if (progress && npc === "chief" && mathDone) {
    return {
      name: "村长",
      lines: ["物资清单已经核对完毕！去知识灯塔找守望者，接收远方伙伴的讯息吧。"],
      choices: [{ label: "出发去灯塔", action: "close" }],
    };
  }
  if (progress && npc === "keeper" && chineseDone && !mathDone) {
    return {
      name: "灯塔守望者",
      lines: ["下一步要准备远征物资。村长正在广场等你，去帮他核对清单吧！"],
      choices: [{ label: "去找村长", action: "close" }],
    };
  }
  if (npc === "keeper") {
    return {
      name: "灯塔守望者",
      lines: [
        "欢迎来到知识灯塔！我一直在等一位勇敢的旅行者。",
        "修桥让晨光村重新连通了，但这片大陆的知识之光正在变弱。",
        "接下来的旅程不会只靠解谜前进。你需要观察、阅读、计算，也要学会和伙伴交流。",
        "远征的第一条线索就在村庄广场边的观察记录牌上。回到村庄，找到它并记录你的发现吧！",
      ],
      choices: [{ label: "我准备好了！", action: "briefed" }],
    };
  }
  if (npc === "chief") {
    const name = "村长";
    if (stage === "none")
      return {
        name,
        lines: [
          "你好呀，小旅行者！欢迎来到奇幻知识大陆的晨光村。",
          "昨晚的暴风雨把村子东边的小桥冲坏了，大家都过不了河。",
          "你愿意帮我「修复村庄小桥」吗？",
        ],
        choices: [
          { label: "我来帮忙！", action: "accept" },
          { label: "再想想", action: "later" },
        ],
      };
    if (stage === "accepted")
      return {
        name,
        lines: ["图书管理员知道修桥需要多少材料。", "她就在村子西北边、蓝色屋顶的图书馆门口，快去找她吧！"],
        choices: [{ label: "好的！", action: "close" }],
      };
    if (stage === "clue")
      return {
        name,
        lines: ["算出需要几捆木板了吗？慢慢来，我相信你！"],
        choices: [
          { label: "去做题", action: "startMath" },
          { label: "等一下", action: "close" },
        ],
      };
    return {
      name,
      lines: ["太棒了！小桥修好啦，全村都要谢谢你！", "快走过小桥，去河对岸看看知识灯塔吧！"],
      choices: [{ label: "出发！", action: "close" }],
    };
  }
  const name = "图书管理员";
  if (stage === "none")
    return {
      name,
      lines: ["欢迎来到图书馆！这里有好多有趣的书。", "对了，村长好像有事找你，他就在村子广场上。"],
      choices: [{ label: "知道啦", action: "close" }],
    };
  if (stage === "accepted")
    return {
      name,
      lines: [
        "你是来帮忙修桥的吧？我在《村庄建造手册》里找到了线索：",
        `「${MATH_QUESTION}」`,
        "读题时找一找：一共要多少块？每捆有多少块？来算一算吧！",
      ],
      choices: [{ label: "开始挑战", action: "startMath" }],
    };
  if (stage === "clue")
    return {
      name,
      lines: [`再读一遍题目：「${MATH_QUESTION}」`, "准备好再试一次了吗？"],
      choices: [
        { label: "开始挑战", action: "startMath" },
        { label: "等一下", action: "close" },
      ],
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
  if (!p.crossedBridge) return "走过修好的小桥，去看看知识灯塔";
  return p.lighthouseBriefed ? "打开学习手册，选择一项学习委托，开始三科探索" : "与知识灯塔的守望者交谈，了解接下来的远征";
}

export function checklist(p: Progress): { label: string; done: boolean }[] {
  const order: QuestStage[] = ["none", "accepted", "clue", "solved"];
  const i = order.indexOf(p.stage);
  return [
    { label: "接受任务「修复村庄小桥」", done: i >= 1 },
    { label: "从图书管理员那里获得线索", done: i >= 2 },
    { label: "解开数学题", done: i >= 3 },
    { label: "修好小桥", done: i >= 3 },
    { label: "走过小桥", done: p.crossedBridge },
    ...(p.crossedBridge ? [{ label: "与灯塔守望者交谈，开启远征", done: p.lighthouseBriefed }] : []),
  ];
}