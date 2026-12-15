import { isChapterComplete, isFirstChapterComplete, type CampaignProgress } from "../content/campaigns/runtime";

// Pure quest rules: no React, no three.js.
export type QuestStage = "none" | "accepted" | "clue" | "solved";
export type CharacterId = "chief" | "librarian" | "keeper";
export type ForestNpcId = "forest-archivist" | "forest-naturalist" | "forest-scout";
export type CityNpcId = "city-scribe" | "city-engineer" | "city-ambassador";
export type HeritageNpcId = "heritage-poet" | "heritage-surveyor" | "heritage-guide";
export type TrialNpcId = "trial-archivist" | "trial-engineer" | "trial-envoy" | "star-guardian";
export type NpcId = CharacterId | ForestNpcId | CityNpcId | HeritageNpcId | TrialNpcId | "observation-board" | "supply-crates" | "signal-beacon" | "forest-pattern-stone" | "city-blueprint-board" | "heritage-inscription";
export type DialogAction =
  | "accept" | "later" | "startMath" | "briefed"
  | "startChineseQuest" | "startMathQuest" | "startEnglishQuest"
  | "recordObservation" | "recordSupplies" | "recordSignal"
  | "startForestChineseQuest" | "startForestMathQuest" | "startForestEnglishQuest" | "recordForestPattern" | "startCityChineseQuest" | "startCityMathQuest" | "startCityEnglishQuest" | "recordCityBlueprint" | "startHeritageChineseQuest" | "startHeritageMathQuest" | "startHeritageEnglishQuest" | "recordHeritageInscription" | "startTrialChineseQuest" | "startTrialMathQuest" | "startTrialEnglishQuest" | "startFinalTrial" | "enterForest" | "enterCity" | "enterHeritage" | "enterFinalTrial" | "close";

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
  const briefed = campaignProgress?.lighthouseBriefed ?? lighthouseBriefed;
  const progress = briefed ? campaignProgress : undefined;
  const completed = (id: string) => !!progress?.completedQuestIds.includes(id);
  const chineseDone = completed("ch1-chinese-observation");
  const mathDone = completed("ch1-math-number-tools");
  const englishDone = completed("ch1-english-first-contact");
  const observationRecorded = !!progress?.collectedClueIds.includes("village-observation");
  const suppliesRecorded = !!progress?.collectedClueIds.includes("supply-manifest");
  const signalRecorded = !!progress?.collectedClueIds.includes("distant-message");

  if (progress && npc === "trial-archivist") {
    const done = completed("ch5-chinese-synthesis");
    return done
      ? { name: "星辰档案员", lines: ["全年阅读与表达档案已经整理完成。你学会了从材料中寻找证据，也能把信息组织成清楚的表达。"], choices: [{ label: "前往资源调度台", action: "close" }] }
      : { name: "星辰档案员", lines: ["欢迎来到星辰试炼场。这里收集了你一路上的观察、阅读和表达记录。最终挑战不会只问你记住了什么，而是要你在新的情境里找到证据、作出判断。", "先完成智慧档案终章，整理一份有依据的调查报告吧。"], choices: [{ label: "领取语文综合委托", action: "startTrialChineseQuest" }] };
  }
  if (progress && npc === "trial-engineer") {
    const done = completed("ch5-math-synthesis");
    return done
      ? { name: "资源调度工程师", lines: ["资源方案已经复核完成。你能够把实际问题转化成数量关系，计算后再检查结果是否合理。"], choices: [{ label: "前往交流平台", action: "close" }] }
      : { name: "资源调度工程师", lines: ["大陆各地送来了资源需求。你需要综合数量、图形和运算信息，制定一份可执行的调度方案。", "请完成资源总调度委托。"], choices: [{ label: "领取数学综合委托", action: "startTrialMathQuest" }] };
  }
  if (progress && npc === "trial-envoy") {
    const done = completed("ch5-english-synthesis");
    return done
      ? { name: "远征交流使者", lines: ["成果发布材料准备好了。你能读懂任务说明、组织句子，并向伙伴清楚介绍解决方案。"], choices: [{ label: "前往星辰守护者处", action: "close" }] }
      : { name: "远征交流使者", lines: ["The explorers are waiting for your report. 请读懂任务要求，组织关键信息，再用简单清楚的英语介绍远征成果。"], choices: [{ label: "领取英语综合委托", action: "startTrialEnglishQuest" }] };
  }
  if (progress && npc === "star-guardian") {
    return progress.finalTrialCompleted
      ? { name: "星辰守护者", lines: ["知识之光重新点亮了！你完成了语文调查、数学调度和英语交流，也在全新的情境中综合运用所学。", "五年级远征到这里告一段落。真正的学习仍会继续：回到学习手册，按计划完成延迟复习，让今天的能力留得更久。"], choices: [{ label: "完成五年级远征", action: "close" }] }
      : { name: "星辰守护者", lines: ["三项远征委托已经完成。最后一道星辰试炼会把阅读判断、数学建模和英语理解放进同一个新情境。", "这是一项剧情综合应用挑战，不会直接替代学习手册里的四阶段练习与掌握度确认。准备好了吗？"], choices: [{ label: "开始最终试炼", action: "startFinalTrial" }] };
  }
  if (progress && npc === "heritage-inscription") {
    const recorded = !!progress.collectedClueIds.includes("heritage-inscription-observation");
    return recorded
      ? { name: "文明遗迹碑文", lines: ["碑文线索已经记录。遗迹测绘员可以用这些方向信息复原古代建筑的布局。"], choices: [{ label: "去找遗迹测绘员", action: "close" }] }
      : { name: "文明遗迹碑文", lines: ["石碑上刻着关于殿门、回廊和石柱的方位提示。你发现，古人把空间关系藏在文字和图案里，先找参照物，再判断方向，才能读懂遗迹布局。", "记录碑文线索，交给遗迹测绘员吧！"], choices: [{ label: "记录碑文线索", action: "recordHeritageInscription" }] };
  }
  if (progress && npc === "heritage-poet") {
    const done = completed("ch4-poetry-academy");
    return done
      ? { name: "诗文讲习师", lines: ["诗词讲习已经完成。你能借助注释理解诗意，也能从关键词想象画面、体会诗人的情感。"], choices: [{ label: "继续探索遗迹", action: "close" }] }
      : { name: "诗文讲习师", lines: ["欢迎来到诗与文明的遗迹！这里保存着古人的诗句、志向和四时景物。走进诗人大讲堂，先读懂关键词，再把诗句中的画面和情感说出来。", "请完成两份诗文学习记录，帮助我整理遗迹诗册。"], choices: [{ label: "领取诗文讲习委托", action: "startHeritageChineseQuest" }] };
  }
  if (progress && npc === "heritage-surveyor") {
    const done = completed("ch4-math-data");
    return done
      ? { name: "遗迹测绘员", lines: ["遗迹测绘图已经复原。你能从不同方向观察组合体，也能用密铺与间隔模型解释设计规律。"], choices: [{ label: "继续探索遗迹", action: "close" }] }
      : { name: "遗迹测绘员", lines: ["这些石柱和地砖组成了复杂的遗迹结构。我们要从不同方向观察建筑，再找出地砖如何无缝铺满地面。", "请根据碑文线索，帮我完成遗迹测绘委托。"], choices: [{ label: "领取遗迹测绘委托", action: "startHeritageMathQuest" }] };
  }
  if (progress && npc === "heritage-guide" && isChapterComplete(progress, "ch4")) {
    return { name: "文明遗迹向导", lines: ["太好了！你完成了诗文讲习、遗迹测绘和文化导览。诗句、图形和语言都能帮助我们理解不同的文明。", "最终试炼之门已经开启，去迎接五年级的综合挑战吧！"], choices: [{ label: "前往最终试炼", action: "enterFinalTrial" }] };
  }
  if (progress && npc === "heritage-guide") {
    const done = completed("ch4-english-culture");
    return done
      ? { name: "文明遗迹向导", lines: ["文化导览已经完成。你读懂了简短介绍，也能从上下文推断关键词的意思。"], choices: [{ label: "完成遗迹远征", action: "close" }] }
      : { name: "文明遗迹向导", lines: ["Hello, explorer! 访客想了解遗迹中的诗句、建筑和四季景色。请读懂导览卡，并根据上下文理解关键词，帮助大家完成参观。"], choices: [{ label: "领取文化导览委托", action: "startHeritageEnglishQuest" }] };
  }
  if (progress && npc === "city-blueprint-board") {
    const recorded = !!progress.collectedClueIds.includes("city-blueprint-observation");
    return recorded
      ? { name: "城市规划图", lines: ["规划图已经记录完成。工程师正在等你一起计算公共广场的铺地面积。"], choices: [{ label: "去找城市工程师", action: "close" }] }
      : { name: "城市规划图", lines: ["规划图上标出了公共广场、花坛和服务站。你发现，介绍一张规划图时，先说明它要解决什么问题，再挑选关键尺寸和特征，别人才能看懂。", "记录这条规划线索，交给城市工程师吧！"], choices: [{ label: "记录规划线索", action: "recordCityBlueprint" }] };
  }
  if (progress && npc === "city-scribe") {
    const done = completed("ch3-chinese-expression");
    return done
      ? { name: "城市记录官", lines: ["城市展览说明和居民来信都整理好了。你能抓住说明对象的特点，也能从具体场景和细节中理解情感。"], choices: [{ label: "继续探索城市", action: "close" }] }
      : { name: "城市记录官", lines: ["欢迎来到智慧之城！城市展览馆要更新说明牌：读者需要知道展品是什么、有什么关键特征，以及这些信息从哪里来。", "另外，居民来信里藏着不同的情感。请先完成两份学习记录，再来帮我整理展览。"], choices: [{ label: "领取城市故事委托", action: "startCityChineseQuest" }] };
  }
  if (progress && npc === "city-engineer") {
    const done = completed("ch3-math-modeling");
    return done
      ? { name: "城市工程师", lines: ["公共广场的铺地方案已经算清楚了。你能把图形拆分、选择合适的面积方法，并说明计算依据。"], choices: [{ label: "继续探索城市", action: "close" }] }
      : { name: "城市工程师", lines: ["我们要为公共广场铺设地砖。规划图里有平行四边形、三角形和组合区域。先把图形转化成容易计算的形状，再决定需要多少材料。", "请帮我完成广场测绘委托。"], choices: [{ label: "领取城市测绘委托", action: "startCityMathQuest" }] };
  }
  if (progress && npc === "city-ambassador" && isChapterComplete(progress, "ch3")) {
    return { name: "国际交流使者", lines: ["太好了！你完成了城市故事、广场测绘和国际交流三项委托。你不仅解决了问题，也学会了把信息清楚地传递给别人。", "诗与文明的遗迹已经开放，下一段旅程将带你走进古诗、建筑与文化。"], choices: [{ label: "出发前往诗与文明！", action: "enterHeritage" }] };
  }
  if (progress && npc === "city-ambassador") {
    const done = completed("ch3-english-cooperation");
    return done
      ? { name: "国际交流使者", lines: ["交流记录已经完成。你读懂了来访团队的简短说明，也能在对话中询问信息、回应需求。"], choices: [{ label: "完成城市远征", action: "close" }] }
      : { name: "国际交流使者", lines: ["Hello! 一支国际访问团队来到智慧之城。他们需要看懂城市导览卡，也要和居民确认路线、设施与时间。", "请完成导览阅读和情境对话，帮助大家顺利参观。"], choices: [{ label: "领取国际交流委托", action: "startCityEnglishQuest" }] };
  }
  if (progress && npc === "forest-pattern-stone") {
    const recorded = !!progress.collectedClueIds.includes("forest-pattern-observation");
    return recorded
      ? { name: "森林规律之石", lines: ["你已经记录了石碑上的观察结果。自然观察员正在等待这条线索，准备一起分析数量规律。"], choices: [{ label: "去找自然观察员", action: "close" }] }
      : { name: "森林规律之石", lines: ["石碑上刻着一组不断变化的图形。你发现：想找出规律，不能只看某一个图形，还要比较相邻图形的变化。", "把这条观察线索记录下来，再交给自然观察员吧！"], choices: [{ label: "记录规律线索", action: "recordForestPattern" }] };
  }
  if (progress && npc === "forest-archivist") {
    const done = completed("ch2-chinese-reading");
    return done
      ? { name: "森林档案员", lines: ["阅读档案已经整理完成。你学会了带着问题寻找信息，再把重要内容联系起来。"], choices: [{ label: "继续探索森林", action: "close" }] }
      : { name: "森林档案员", lines: ["欢迎来到知识森林！这片森林保存着许多自然档案。不要急着从头读到尾，先想清楚要寻找什么，再用目录和关键词定位资料。", "我把一份森林观察档案交给你，请在学习手册中完成理解任务。"], choices: [{ label: "领取阅读委托", action: "startForestChineseQuest" }] };
  }
  if (progress && npc === "forest-naturalist") {
    const done = completed("ch2-math-patterns");
    return done
      ? { name: "自然观察员", lines: ["你已经用字母表示了重复数量关系。森林里的规律，往往藏在重复和变化之中。"], choices: [{ label: "继续探索森林", action: "close" }] }
      : { name: "自然观察员", lines: ["每盏林间灯需要相同数量的晶石，每个种子箱也装着相同数量的种子。数量还不知道时，可以用字母表示，再用乘法表达总量。", "来帮我整理森林补给记录吧！"], choices: [{ label: "领取规律观测委托", action: "startForestMathQuest" }] };
  }
  if (progress && isChapterComplete(progress, "ch2") && npc === "forest-scout") {
    return { name: "森林向导", lines: ["知识森林的三项委托全部完成！你已经学会带着目的阅读、用字母表示数量关系，并读懂和表达简单指令。真正的掌握仍需要在之后的复习中继续验证。", "智慧之城的道路已经开放。下一段远征需要你协助居民规划城市、测量广场，并与远方访客交流！"], choices: [{ label: "出发前往智慧之城！", action: "enterCity" }] };
  }
  if (progress && npc === "forest-scout") {
    const done = completed("ch2-english-world");
    return done
      ? { name: "森林向导", lines: ["很好！你已经能读懂简单指令，也能用英语组织清楚的句子。森林路线现在安全了。"], choices: [{ label: "完成本次森林远征", action: "close" }] }
      : { name: "森林向导", lines: ["Hello, explorer! 我需要你读懂路标和任务说明，还要用简单句子告诉队友下一步怎么走。", "完成访客记录后，我们就能一起确认森林深处的路线。"], choices: [{ label: "领取访客记录委托", action: "startForestEnglishQuest" }] };
  }

  if (npc === "supply-crates") {
    return suppliesRecorded
      ? { name: "远征物资箱", lines: ["物资清单已经记录好了。把清单交给村长，核对数量并完成物资清点委托吧！"], choices: [{ label: "去找村长", action: "close" }] }
      : {
          name: "远征物资箱",
          lines: ["木箱里装着木板、绳索和工具。箱盖上夹着一张物资清单，记下它，才能帮村长准确准备远征物资。"],
          choices: [{ label: "记录物资清单", action: "recordSupplies" }],
        };
  }
  if (npc === "signal-beacon") {
    return signalRecorded
      ? { name: "灯塔信号台", lines: ["远方伙伴的讯息已经接收。回到灯塔守望者身边，完成联络委托吧！"], choices: [{ label: "回到守望者身边", action: "close" }] }
      : {
          name: "灯塔信号台",
          lines: ["水晶里传来断断续续的声音：“Hello... Can you hear me?” 这是一条来自远方伙伴的讯息。记录讯息后，回去和守望者一起回复吧！"],
          choices: [{ label: "记录远方讯息", action: "recordSignal" }],
        };
  }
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
      choices: [{ label: "出发前往知识森林！", action: "enterForest" }],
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
    return suppliesRecorded
      ? {
          name: "村长",
          lines: ["太好了，物资清单找到了！现在请帮我核对数量关系，算清楚远征需要准备多少材料。"],
          choices: [{ label: "领取物资清点委托", action: "startMathQuest" }],
        }
      : {
          name: "村长",
          lines: ["下一段旅程需要准备物资。请先去村庄西侧的物资箱，找到并记录里面的清单，再回来帮我核对数量。"],
          choices: [{ label: "去找物资箱", action: "close" }],
        };
  }
  if (progress && npc === "keeper" && chineseDone && mathDone && !englishDone) {
    return signalRecorded
      ? {
          name: "灯塔守望者",
          lines: ["你接收到了远方伙伴的讯息！让我们用英语读懂问候，再向新伙伴介绍自己。"],
          choices: [{ label: "领取伙伴联络委托", action: "startEnglishQuest" }],
        }
      : {
          name: "灯塔守望者",
          lines: ["灯塔的水晶似乎收到了远方讯号。请走到灯塔旁的信号台，听听那边传来了什么，再回来告诉我。"],
          choices: [{ label: "去查看信号台", action: "close" }],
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
      lines: [mathDone ? signalRecorded ? "远方讯息已经接收！回到灯塔守望者身边，准备回复伙伴吧。" : "物资已经清点完毕！去灯塔旁的信号台看看，远方似乎传来了消息。" : suppliesRecorded ? "物资清单已经记录好了，去找村长清点远征物资吧。" : "观察笔记已经归档啦！去村庄西侧的物资箱寻找远征清单。"],
      choices: [{ label: mathDone ? "去查看信号台" : "去找下一条线索", action: "close" }],
    };
  }
  if (progress && npc === "chief" && mathDone) {
    return {
      name: "村长",
      lines: [signalRecorded ? "远方讯息已经接收！回到灯塔守望者身边，完成联络委托吧。" : "物资清单已经核对完毕！去灯塔旁的信号台，接收远方伙伴的讯息吧。"],
      choices: [{ label: "出发去灯塔", action: "close" }],
    };
  }
  if (progress && npc === "keeper" && chineseDone && !mathDone) {
    return {
      name: "灯塔守望者",
      lines: [suppliesRecorded ? "物资清单已经找到了。村长正在广场等你，去帮他核对数量吧！" : "下一段旅程需要准备物资。先去村庄西侧的物资箱，找到并记录清单。"],
      choices: [{ label: suppliesRecorded ? "去找村长" : "去找物资箱", action: "close" }],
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

/** Opens the lighthouse handoff as soon as the repaired bridge is crossed. */
export function shouldAutoOpenLighthouseBriefing(p: Progress): boolean {
  return p.stage === "solved" && p.crossedBridge && !p.lighthouseBriefed;
}

export function objectiveText(p: Progress): string {
  if (p.stage === "none") return "和村长聊聊（广场上戴黄帽子的爷爷）";
  if (p.stage === "accepted") return "去图书馆找图书管理员（蓝色屋顶）";
  if (p.stage === "clue") return "解开木板数学题";
  if (!p.crossedBridge) return "走过修好的小桥，去看看知识灯塔";
  return p.lighthouseBriefed ? "打开学习手册，选择一项学习委托，开始三科探索" : "与灯塔守望者交谈，了解接下来的远征";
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
    { label: "与灯塔守望者交谈，开启远征", done: p.lighthouseBriefed },
  ];
}