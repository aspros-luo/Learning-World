import { getCampaignQuestsForChapter, getQuestSourceObjectiveIds } from "../content/campaigns/runtime";
import type { AssessmentDifficulty, LearningPhase, Subject } from "../learning/types";

export type BossTier = "chapter" | "final";
export type BossDifficulty = "basic" | "advanced";

export interface BossDefinition {
  id: string;
  chapterId: string;
  title: string;
  subtitle: string;
  scenarioTitle?: string;
  scenarioDescription?: string;
  /** Interleaves the three subjects in one coherent mission. */
  assessmentObjectiveOrder?: string[];
  /** Exact assessment-only question family for this challenge. */
  assessmentPoolId?: string;
  tier: BossTier;
  difficulty: BossDifficulty;
  /** Basic uses application; advanced requires independent transfer. */
  requiredPhase: LearningPhase;
  /** Main-line commissions that must be completed before this assessment appears. */
  requiredQuestIds: string[];
  maxHealth: number;
  rewardXp: number;
  rewardCoins: number;
  assessmentChapterIds?: string[];
  requiredSubjects: Subject[];
  minimumUniqueObjectives: number;
  /** Chapter objective IDs are derived from the official campaign, not duplicated here. */
}

export type BattleOutcome = "victory" | "defeat" | "retreat";
export const PLAYER_MAX_HEALTH = 100;

export interface BattleProgress {
  activeBossId: string | null;
  /** Monotonic encounter number used to vary authored question selection between retries. */
  battleRunCount: number;
  /** Per-Boss retry counts keep variant rotation isolated across encounters. */
  bossAttemptCounts?: Record<string, number>;
  lastBossId: string | null;
  lastOutcome: BattleOutcome | null;
  playerHealth: number;
  battleQuestionId: string | null;
  battleQuestionDeadlineAt: number | null;
  bossHealth: number;
  combo: number;
  energy: number;
  shieldCharges: number;
  defeatedBossIds: string[];
  completedObjectiveIds: string[];
  coveredSubjects: Subject[];
  totalCorrectHits: number;
  totalSkillsUsed: number;
  earnedXp: number;
  earnedCoins: number;
}

export interface BattleFeedback {
  damage: number;
  combo: number;
  energy: number;
  bossHealth: number;
  defeated: boolean;
  objectiveCount: number;
  coveredSubjects: Subject[];
  alreadyCounted: boolean;
}

export type BattleSkillId = "arcStrike" | "knowledgeShield" | "finalBurst";

export const BATTLE_SKILLS: Record<BattleSkillId, { title: string; description: string; cost: number; damage: number }> = {
  arcStrike: { title: "闪电连击", description: "造成 24 点伤害", cost: 20, damage: 24 },
  knowledgeShield: { title: "知识护盾", description: "抵消下一次答错或超时触发的 Boss 反击", cost: 30, damage: 0 },
  finalBurst: { title: "终结一击", description: "造成 48 点伤害", cost: 50, damage: 48 },
};

export const BOSS_CATALOG: BossDefinition[] = [
  {
    id: "ch1-bridge-guardian", chapterId: "ch1", title: "暴雨守卫", subtitle: "晨光村综合课堂 · 基础挑战",
    assessmentPoolId: "ch1-boss",
    tier: "chapter", difficulty: "basic", requiredPhase: "apply", scenarioTitle: "风暴救援行动", scenarioDescription: "暴雨守卫守住了旧桥下刚显现的第一枚信号铭片，也封住了通往山谷的出口。救援行动需要你交替完成三类任务：记录并判断现场信息，读懂商队的英文求援讯息，核算木料与补给并选择简便算法。每一步都与同一场救援有关，语文、英语和数学缺一不可。击败守卫后，村长才能安全取回铭片。", assessmentObjectiveOrder: ["ma5-u2-kp01", "zh5-u1-kp01", "en5-vocabulary-in-context", "ma5-u2-kp05", "zh5-u1-kp03", "en5-dialogue", "ma5-u2-kp02", "zh5-u1-kp05", "ma5-u2-kp03", "zh5-u1-kp02", "ma5-u2-kp04", "zh5-u1-kp04"],
    requiredQuestIds: ["ch1-math-number-tools", "ch1-chinese-observation", "ch1-english-first-contact", "ch1-village-charter", "ch1-english-caravan-reply", "ch1-market-reconstruction", "ch1-festival-story", "ch1-festival-plan", "ch1-chinese-reconstruction-report", "ch1-math-festival-audit"],
    maxHealth: 110, rewardXp: 80, rewardCoins: 35, requiredSubjects: ["chinese", "math", "english"], minimumUniqueObjectives: 8,
  },
  {
    id: "ch1-storm-guardian-advanced", chapterId: "ch1", title: "暴雨守卫·风暴形态", subtitle: "晨光村综合课堂 · 进阶挑战（12项独立迁移）",
    assessmentPoolId: "ch1-boss",
    tier: "chapter", difficulty: "advanced", scenarioTitle: "风暴救援行动", scenarioDescription: "暴雨守卫守住了旧桥下刚显现的第一枚信号铭片，也封住了通往山谷的出口。救援行动需要你交替完成三类任务：记录并判断现场信息，读懂商队的英文求援讯息，核算木料与补给并选择简便算法。每一步都与同一场救援有关，语文、英语和数学缺一不可。击败守卫后，村长才能安全取回铭片。",
    assessmentObjectiveOrder: ["ma5-u2-kp01", "zh5-u1-kp01", "en5-vocabulary-in-context", "ma5-u2-kp05", "zh5-u1-kp03", "en5-dialogue", "ma5-u2-kp02", "zh5-u1-kp05", "ma5-u2-kp03", "zh5-u1-kp02", "ma5-u2-kp04", "zh5-u1-kp04"],
    requiredQuestIds: ["ch1-math-number-tools", "ch1-chinese-observation", "ch1-english-first-contact", "ch1-village-charter", "ch1-english-caravan-reply", "ch1-market-reconstruction", "ch1-festival-story", "ch1-festival-plan", "ch1-chinese-reconstruction-report", "ch1-math-festival-audit"],
    maxHealth: 180, rewardXp: 160, rewardCoins: 75, requiredSubjects: ["chinese", "math", "english"], minimumUniqueObjectives: 8, requiredPhase: "transfer"
  },
  {
    id: "ch2-forest-warden", chapterId: "ch2", title: "迷雾树灵", subtitle: "知识森林章节课堂 · 基础挑战",
    assessmentPoolId: "ch2-boss",
    tier: "chapter", difficulty: "basic", requiredPhase: "apply",
    scenarioTitle: "迷雾信标守护战",
    scenarioDescription: "迷雾树灵守住了森林信标。你需要先从档案中找出商队线索，再解读树阵的对称、平移与旋转，计算信号补给，并用试验数据判断安全规则。最后读懂救援队的英文指令，让三地伙伴重新会合。挑战会交替调用语文、数学和英语知识，每道题都来自新的森林情境。",
    assessmentObjectiveOrder: ["zh5-u2-kp01", "ma5-u4-kp01", "en5-instruction-comprehension", "zh5-u2-kp02", "ma5-u4-kp02", "en5-sentence-building", "zh5-u2-kp03", "ma5-u4-kp03", "zh5-u2-kp04", "ma5-u4-kp04", "zh5-u2-kp05", "ma5-u5-kp01", "zh5-u3-kp01", "ma5-u5-kp02", "zh5-u3-kp02", "ma5-u5-kp03", "zh5-u3-kp03", "ma5-u7-kp01", "zh5-u3-kp04", "ma5-u7-kp02", "ma5-u7-kp03", "ma5-u7-kp04"],
    requiredQuestIds: ["ch2-archive-search", "ch2-trail-investigation", "ch2-folk-story", "ch2-story-memory", "ch2-forest-symmetry", "ch2-signal-pattern-design", "ch2-seed-supply-model", "ch2-chance-trial", "ch2-english-visitor-message"],
    maxHealth: 115, rewardXp: 90, rewardCoins: 35, requiredSubjects: ["chinese", "math", "english"], minimumUniqueObjectives: 11,
  },
  {
    id: "ch2-forest-warden-advanced", chapterId: "ch2", title: "迷雾树灵·远古形态", subtitle: "知识森林章节课堂 · 进阶挑战",
    assessmentPoolId: "ch2-boss",
    tier: "chapter", difficulty: "advanced",
    scenarioTitle: "迷雾信标守护战 · 远古试炼",
    scenarioDescription: "远古形态不会重复基础挑战的原题。你需要在新的档案、石阵和救援情境中独立迁移已学知识，解释人物选择、推演图形运动和数量关系，比较随机事件，并准确理解英文路线指令。",
    assessmentObjectiveOrder: ["zh5-u2-kp01", "ma5-u4-kp01", "en5-instruction-comprehension", "zh5-u2-kp02", "ma5-u4-kp02", "en5-sentence-building", "zh5-u2-kp03", "ma5-u4-kp03", "zh5-u2-kp04", "ma5-u4-kp04", "zh5-u2-kp05", "ma5-u5-kp01", "zh5-u3-kp01", "ma5-u5-kp02", "zh5-u3-kp02", "ma5-u5-kp03", "zh5-u3-kp03", "ma5-u7-kp01", "zh5-u3-kp04", "ma5-u7-kp02", "ma5-u7-kp03", "ma5-u7-kp04"],
    requiredQuestIds: ["ch2-archive-search", "ch2-trail-investigation", "ch2-folk-story", "ch2-story-memory", "ch2-forest-symmetry", "ch2-signal-pattern-design", "ch2-seed-supply-model", "ch2-chance-trial", "ch2-english-visitor-message"],
    maxHealth: 170, rewardXp: 155, rewardCoins: 65, requiredSubjects: ["chinese", "math", "english"], minimumUniqueObjectives: 11, requiredPhase: "transfer"
  },
  {
    id: "ch3-city-colossus", chapterId: "ch3", title: "齿轮巨像", subtitle: "智慧之城章节课堂 · 基础挑战",
    assessmentPoolId: "ch3-boss",
    tier: "chapter", difficulty: "basic", requiredPhase: "apply",
    scenarioTitle: "城市中继站修复战",
    scenarioDescription: "齿轮巨像控制了中继站核心。你需要交替完成展品说明辨析、公共空间面积测绘、亲情文本比较和英语导览，逐步解除核心锁定。每次正确回答都会削弱装置，同时要覆盖语文、数学和英语三科。",
    assessmentObjectiveOrder: ["zh5-u5-kp01", "ma5-u6-kp01", "en5-reading", "zh5-u5-kp02", "ma5-u6-kp02", "zh5-u6-kp01", "ma5-u6-kp03", "zh5-u5-kp03", "zh5-u6-kp02", "ma5-u6-kp04", "zh5-u5-kp04", "zh5-u6-kp03", "ma5-u6-kp05", "zh5-u6-kp04"], requiredQuestIds: ["ch3-exhibit-features", "ch3-square-survey", "ch3-city-guide", "ch3-accurate-explanations", "ch3-public-plaza-map", "ch3-family-letters", "ch3-community-forum"],
    maxHealth: 125, rewardXp: 95, rewardCoins: 36, requiredSubjects: ["chinese", "math", "english"], minimumUniqueObjectives: 7,
  },
  {
    id: "ch3-city-colossus-advanced", chapterId: "ch3", title: "齿轮巨像·核心形态", subtitle: "智慧之城章节课堂 · 进阶挑战",
    assessmentPoolId: "ch3-boss",
    tier: "chapter", difficulty: "advanced",
    scenarioTitle: "中继站核心校准 · 独立迁移",
    scenarioDescription: "核心形态不会重复基础挑战的题面。你将在全新的城市设施、家庭沟通和访问计划中独立选择说明方法、推导面积、比较情感表达并读取英文信息。",
    assessmentObjectiveOrder: ["zh5-u5-kp01", "ma5-u6-kp01", "en5-reading", "zh5-u5-kp02", "ma5-u6-kp02", "zh5-u6-kp01", "ma5-u6-kp03", "zh5-u5-kp03", "zh5-u6-kp02", "ma5-u6-kp04", "zh5-u5-kp04", "zh5-u6-kp03", "ma5-u6-kp05", "zh5-u6-kp04"], requiredQuestIds: ["ch3-exhibit-features", "ch3-square-survey", "ch3-city-guide", "ch3-accurate-explanations", "ch3-public-plaza-map", "ch3-family-letters", "ch3-community-forum"],
    maxHealth: 180, rewardXp: 160, rewardCoins: 70, requiredSubjects: ["chinese", "math", "english"], minimumUniqueObjectives: 7, requiredPhase: "transfer"
  },
  {
    id: "ch4-echo-keeper", chapterId: "ch4", title: "回响守护者", subtitle: "诗与文明章节课堂 · 基础挑战",
    assessmentPoolId: "ch4-boss",
    scenarioTitle: "观测台记忆校验",
    scenarioDescription: "守护者用诗碑、历史档案、四时星图和建筑视图制造新的校验记录。你需要在语文、数学与英语任务间切换，用证据、空间推理和清晰指令恢复观测台。",
    tier: "chapter", difficulty: "basic", requiredPhase: "apply", requiredQuestIds: ["ch4-poem-archive", "ch4-ruins-view", "ch4-history-record", "ch4-visitor-guide", "ch4-future-vision", "ch4-seasonal-landscape", "ch4-knowledge-network", "ch4-dynamic-landscape", "ch4-tiling-garden", "ch4-reading-habits", "ch4-book-recommendation"],
    maxHealth: 150, rewardXp: 115, rewardCoins: 45, requiredSubjects: ["chinese", "math", "english"], minimumUniqueObjectives: 11,
  },
  {
    id: "ch4-echo-keeper-advanced", chapterId: "ch4", title: "回响守护者·共鸣形态", subtitle: "诗与文明章节课堂 · 进阶挑战",
    assessmentPoolId: "ch4-boss",
    scenarioTitle: "文明记忆独立迁移",
    scenarioDescription: "共鸣形态会给出不同于主线的新资料。你需要独立判断诗文证据、还原建筑结构、解释数学策略，并帮助访客理解遗迹指令。",
    tier: "chapter", difficulty: "advanced", requiredQuestIds: ["ch4-poem-archive", "ch4-ruins-view", "ch4-history-record", "ch4-visitor-guide", "ch4-future-vision", "ch4-seasonal-landscape", "ch4-knowledge-network", "ch4-dynamic-landscape", "ch4-tiling-garden", "ch4-reading-habits", "ch4-book-recommendation"],
    maxHealth: 210, rewardXp: 180, rewardCoins: 80, requiredSubjects: ["chinese", "math", "english"], minimumUniqueObjectives: 11, requiredPhase: "transfer"
  },
  {
    "id": "ch5-signal-sentinel",
    "chapterId": "ch5",
    "title": "中继站守卫",
    "subtitle": "信号试炼 · 基础挑战",
    "assessmentPoolId": "ch5-boss",
    "tier": "chapter",
    "difficulty": "basic",
    "requiredPhase": "apply",
    "scenarioTitle": "中继站校准",
    "scenarioDescription": "中继站守卫要求你使用小数除法、规律发现和资料表达完成一组新的校准任务。",
    "assessmentObjectiveOrder": [
      "zh5-u8-kp04",
      "ma5-u3-kp01",
      "ma5-u3-kp02",
      "ma5-u3-kp03",
      "ma5-u3-kp04",
      "ma5-u3-kp05",
      "en5-expression"
    ],
    "requiredQuestIds": [
      "ch5-expedition-report",
      "ch5-decimal-division",
      "ch5-quotient-patterns",
      "ch5-calculator-discovery",
      "ch5-expedition-presentation"
    ],
    "maxHealth": 145,
    "rewardXp": 110,
    "rewardCoins": 45,
    "requiredSubjects": [
      "chinese",
      "math",
      "english"
    ],
    "minimumUniqueObjectives": 5,
    "assessmentChapterIds": [
      "ch5"
    ]
  },
  {
    "id": "ch5-signal-sentinel-advanced",
    "chapterId": "ch5",
    "title": "中继站守卫·核心形态",
    "subtitle": "信号试炼 · 独立迁移",
    "assessmentPoolId": "ch5-boss",
    "tier": "chapter",
    "difficulty": "advanced",
    "requiredPhase": "transfer",
    "scenarioTitle": "中继站独立校准",
    "scenarioDescription": "核心形态改变了数据和材料，你必须独立迁移方法，解释规律并核验结果。",
    "assessmentObjectiveOrder": [
      "zh5-u8-kp04",
      "ma5-u3-kp01",
      "ma5-u3-kp02",
      "ma5-u3-kp03",
      "ma5-u3-kp04",
      "ma5-u3-kp05",
      "en5-expression"
    ],
    "requiredQuestIds": [
      "ch5-expedition-report",
      "ch5-decimal-division",
      "ch5-quotient-patterns",
      "ch5-calculator-discovery",
      "ch5-expedition-presentation"
    ],
    "maxHealth": 205,
    "rewardXp": 170,
    "rewardCoins": 75,
    "requiredSubjects": [
      "chinese",
      "math",
      "english"
    ],
    "minimumUniqueObjectives": 5,
    "assessmentChapterIds": [
      "ch5"
    ]
  },
  {
    "id": "ch6-archive-sentinel",
    "chapterId": "ch6",
    "title": "档案守门人",
    "subtitle": "记忆之门：童年与古典故事 · 基础挑战",
    "assessmentPoolId": "ch6-boss",
    "tier": "chapter",
    "difficulty": "basic",
    "requiredPhase": "apply",
    "scenarioTitle": "失落档案馆最终校验",
    "scenarioDescription": "你需要把童年记忆、古典故事、立体视图和数字规律放进一场新的档案修复任务。请依据文本证据与数学模型作出判断，不能依靠背诵主线题目。",
    "assessmentObjectiveOrder": [
      "zh5-u9-kp01",
      "zh5-u9-kp02",
      "zh5-u9-kp03",
      "zh5-u9-kp04",
      "zh5-u10-kp01",
      "zh5-u10-kp02",
      "zh5-u10-kp03",
      "zh5-u10-kp04",
      "zh5-u10-kp05",
      "ma5-u9-kp01",
      "ma5-u9-kp02",
      "ma5-u9-kp03",
      "ma5-u10-kp01",
      "ma5-u10-kp02",
      "ma5-u10-kp03",
      "ma5-u10-kp04",
      "ma5-u10-kp05"
    ],
    "requiredQuestIds": [
      "ch6-childhood-memories",
      "ch6-classic-archive",
      "ch6-stone-observatory",
      "ch6-number-gate"
    ],
    "maxHealth": 155,
    "rewardXp": 120,
    "rewardCoins": 50,
    "requiredSubjects": [
      "chinese",
      "math"
    ],
    "minimumUniqueObjectives": 12,
    "assessmentChapterIds": [
      "ch6"
    ]
  },
  {
    "id": "ch6-archive-sentinel-advanced",
    "chapterId": "ch6",
    "title": "档案守门人·记忆试炼",
    "subtitle": "记忆之门：童年与古典故事 · 独立迁移挑战",
    "assessmentPoolId": "ch6-boss",
    "tier": "chapter",
    "difficulty": "advanced",
    "requiredPhase": "transfer",
    "scenarioTitle": "失落档案馆最终校验",
    "scenarioDescription": "你需要把童年记忆、古典故事、立体视图和数字规律放进一场新的档案修复任务。请依据文本证据与数学模型作出判断，不能依靠背诵主线题目。",
    "assessmentObjectiveOrder": [
      "zh5-u9-kp01",
      "zh5-u9-kp02",
      "zh5-u9-kp03",
      "zh5-u9-kp04",
      "zh5-u10-kp01",
      "zh5-u10-kp02",
      "zh5-u10-kp03",
      "zh5-u10-kp04",
      "zh5-u10-kp05",
      "ma5-u9-kp01",
      "ma5-u9-kp02",
      "ma5-u9-kp03",
      "ma5-u10-kp01",
      "ma5-u10-kp02",
      "ma5-u10-kp03",
      "ma5-u10-kp04",
      "ma5-u10-kp05"
    ],
    "requiredQuestIds": [
      "ch6-childhood-memories",
      "ch6-classic-archive",
      "ch6-stone-observatory",
      "ch6-number-gate"
    ],
    "maxHealth": 220,
    "rewardXp": 240,
    "rewardCoins": 85,
    "requiredSubjects": [
      "chinese",
      "math"
    ],
    "minimumUniqueObjectives": 12,
    "assessmentChapterIds": [
      "ch6"
    ]
  },
  {
    "id": "ch7-workshop-core",
    "chapterId": "ch7",
    "title": "工坊核心",
    "subtitle": "文字与立体：汉字王国的地下工坊 · 基础挑战",
    "assessmentPoolId": "ch7-boss",
    "tier": "chapter",
    "difficulty": "basic",
    "requiredPhase": "apply",
    "scenarioTitle": "地下工坊系统重启",
    "scenarioDescription": "你需要解释汉字研究的资料依据，并用立体测量和分数模型重新校准储水、仓储与资源分配。每道题都使用不同数据与材料。",
    "assessmentObjectiveOrder": [
      "zh5-u11-kp01",
      "zh5-u11-kp02",
      "zh5-u11-kp03",
      "zh5-u11-kp04",
      "ma5-u11-kp01",
      "ma5-u11-kp02",
      "ma5-u11-kp03",
      "ma5-u11-kp04",
      "ma5-u11-kp05",
      "ma5-u11-kp06",
      "ma5-u11-kp07",
      "ma5-u11-kp08",
      "ma5-u12-kp01",
      "ma5-u12-kp02",
      "ma5-u12-kp03",
      "ma5-u12-kp04",
      "ma5-u12-kp05",
      "ma5-u12-kp06",
      "ma5-u12-kp07",
      "ma5-u12-kp08",
      "ma5-u12-kp09"
    ],
    "requiredQuestIds": [
      "ch7-character-laboratory",
      "ch7-volume-workshop",
      "ch7-fraction-ledger"
    ],
    "maxHealth": 155,
    "rewardXp": 145,
    "rewardCoins": 60,
    "requiredSubjects": [
      "chinese",
      "math"
    ],
    "minimumUniqueObjectives": 15,
    "assessmentChapterIds": [
      "ch7"
    ]
  },
  {
    "id": "ch7-workshop-core-advanced",
    "chapterId": "ch7",
    "title": "工坊核心·精密试炼",
    "subtitle": "文字与立体：汉字王国的地下工坊 · 独立迁移挑战",
    "assessmentPoolId": "ch7-boss",
    "tier": "chapter",
    "difficulty": "advanced",
    "requiredPhase": "transfer",
    "scenarioTitle": "地下工坊系统重启",
    "scenarioDescription": "你需要解释汉字研究的资料依据，并用立体测量和分数模型重新校准储水、仓储与资源分配。每道题都使用不同数据与材料。",
    "assessmentObjectiveOrder": [
      "zh5-u11-kp01",
      "zh5-u11-kp02",
      "zh5-u11-kp03",
      "zh5-u11-kp04",
      "ma5-u11-kp01",
      "ma5-u11-kp02",
      "ma5-u11-kp03",
      "ma5-u11-kp04",
      "ma5-u11-kp05",
      "ma5-u11-kp06",
      "ma5-u11-kp07",
      "ma5-u11-kp08",
      "ma5-u12-kp01",
      "ma5-u12-kp02",
      "ma5-u12-kp03",
      "ma5-u12-kp04",
      "ma5-u12-kp05",
      "ma5-u12-kp06",
      "ma5-u12-kp07",
      "ma5-u12-kp08",
      "ma5-u12-kp09"
    ],
    "requiredQuestIds": [
      "ch7-character-laboratory",
      "ch7-volume-workshop",
      "ch7-fraction-ledger"
    ],
    "maxHealth": 220,
    "rewardXp": 290,
    "rewardCoins": 95,
    "requiredSubjects": [
      "chinese",
      "math"
    ],
    "minimumUniqueObjectives": 15,
    "assessmentChapterIds": [
      "ch7"
    ]
  },
  {
    id: "grade5-final-guardian", chapterId: "ch8", title: "星辰知识守护者", subtitle: "五年级全年综合课堂 · 基础挑战",
    assessmentPoolId: "grade5-final-boss",
    scenarioTitle: "五年级星辰网络启动",
    scenarioDescription: "四枚铭片已经汇合。守护者逐一校验全年150个课程目标中的情境应用能力，题目覆盖语文、数学和英语；每个知识目标只计入一次，必须完成足够的不同目标并覆盖三科才能启动网络。",
    tier: "final", difficulty: "basic", requiredPhase: "apply", requiredQuestIds: ["ch1-math-number-tools","ch1-chinese-observation","ch1-english-first-contact","ch1-village-charter","ch1-english-caravan-reply","ch1-market-reconstruction","ch1-festival-story","ch1-festival-plan","ch1-chinese-reconstruction-report","ch1-math-festival-audit","ch2-archive-search","ch2-trail-investigation","ch2-folk-story","ch2-story-memory","ch2-forest-symmetry","ch2-signal-pattern-design","ch2-seed-supply-model","ch2-chance-trial","ch2-english-visitor-message","ch3-exhibit-features","ch3-accurate-explanations","ch3-family-letters","ch3-square-survey","ch3-public-plaza-map","ch3-community-forum","ch3-city-guide","ch4-poem-archive","ch4-history-record","ch4-future-vision","ch4-seasonal-landscape","ch4-dynamic-landscape","ch4-reading-habits","ch4-book-recommendation","ch4-ruins-view","ch4-knowledge-network","ch4-tiling-garden","ch4-visitor-guide","ch5-expedition-report","ch5-decimal-division","ch5-quotient-patterns","ch5-calculator-discovery","ch5-expedition-presentation","ch6-childhood-memories","ch6-classic-archive","ch6-stone-observatory","ch6-number-gate","ch7-character-laboratory","ch7-volume-workshop","ch7-fraction-ledger","ch8-frontier-letters","ch8-portrait-gallery","ch8-strategy-crossing","ch8-heritage-expedition","ch8-language-theatre","ch8-rotation-engine","ch8-fraction-energy","ch8-signal-statistics","ch8-faulty-crystal"],
    maxHealth: 260, rewardXp: 250, rewardCoins: 120, requiredSubjects: ["chinese", "math", "english"], minimumUniqueObjectives: 75,
    assessmentChapterIds: ["ch1", "ch2", "ch3", "ch4", "ch5", "ch6", "ch7", "ch8"],
  },
  {
    id: "grade5-final-guardian-advanced", chapterId: "ch8", title: "星辰知识守护者·终极形态", subtitle: "五年级全年综合课堂 · 进阶挑战",
    assessmentPoolId: "grade5-final-boss",
    scenarioTitle: "星辰网络独立迁移校验",
    scenarioDescription: "终极形态将全年知识放进陌生情境，要求独立迁移而非重复背题。你需要覆盖足够多的不同知识目标，并综合运用语文、数学和英语完成最后校准。",
    tier: "final", difficulty: "advanced", requiredQuestIds: ["ch1-math-number-tools","ch1-chinese-observation","ch1-english-first-contact","ch1-village-charter","ch1-english-caravan-reply","ch1-market-reconstruction","ch1-festival-story","ch1-festival-plan","ch1-chinese-reconstruction-report","ch1-math-festival-audit","ch2-archive-search","ch2-trail-investigation","ch2-folk-story","ch2-story-memory","ch2-forest-symmetry","ch2-signal-pattern-design","ch2-seed-supply-model","ch2-chance-trial","ch2-english-visitor-message","ch3-exhibit-features","ch3-accurate-explanations","ch3-family-letters","ch3-square-survey","ch3-public-plaza-map","ch3-community-forum","ch3-city-guide","ch4-poem-archive","ch4-history-record","ch4-future-vision","ch4-seasonal-landscape","ch4-dynamic-landscape","ch4-reading-habits","ch4-book-recommendation","ch4-ruins-view","ch4-knowledge-network","ch4-tiling-garden","ch4-visitor-guide","ch5-expedition-report","ch5-decimal-division","ch5-quotient-patterns","ch5-calculator-discovery","ch5-expedition-presentation","ch6-childhood-memories","ch6-classic-archive","ch6-stone-observatory","ch6-number-gate","ch7-character-laboratory","ch7-volume-workshop","ch7-fraction-ledger","ch8-frontier-letters","ch8-portrait-gallery","ch8-strategy-crossing","ch8-heritage-expedition","ch8-language-theatre","ch8-rotation-engine","ch8-fraction-energy","ch8-signal-statistics","ch8-faulty-crystal"],
    maxHealth: 360, rewardXp: 400, rewardCoins: 220, requiredSubjects: ["chinese", "math", "english"], minimumUniqueObjectives: 75,
    requiredPhase: "transfer",
    assessmentChapterIds: ["ch1", "ch2", "ch3", "ch4", "ch5", "ch6", "ch7", "ch8"],
  },
];

export const initialBattleProgress: BattleProgress = {
  activeBossId: null,
  battleRunCount: 0,
  bossAttemptCounts: {},
  lastBossId: null,
  lastOutcome: null,
  playerHealth: PLAYER_MAX_HEALTH,
  battleQuestionId: null,
  battleQuestionDeadlineAt: null,
  bossHealth: 0,
  combo: 0,
  energy: 0,
  shieldCharges: 0,
  defeatedBossIds: [],
  completedObjectiveIds: [],
  coveredSubjects: [],
  totalCorrectHits: 0,
  totalSkillsUsed: 0,
  earnedXp: 0,
  earnedCoins: 0,
};

export interface BossPhase {
  id: "opening" | "guarded" | "final";
  title: string;
  description: string;
}

export function getBossPhase(progress: BattleProgress): BossPhase | null {
  const boss = getBoss(progress.activeBossId);
  if (!boss) return null;
  const ratio = progress.bossHealth / boss.maxHealth;
  if (ratio > 0.66) return { id: "opening", title: "试探阶段", description: "观察挑战规则，建立第一轮连击。" };
  if (ratio > 0.33) return { id: "guarded", title: "防御阶段", description: "防御阶段：不能重复刷题，需要用新的知识目标继续推进。" };
  return { id: "final", title: "决胜阶段", description: "完成学科覆盖与知识目标要求，寻找最后的突破机会。" };
}

export function getBoss(id: string | null | undefined): BossDefinition | undefined {
  return BOSS_CATALOG.find((boss) => boss.id === id);
}

export function getAvailableBosses(progress: Pick<BattleProgress, "defeatedBossIds">, completedQuestIds: string[]): BossDefinition[] {
  const clearedChapters = new Set(progress.defeatedBossIds.flatMap((bossId) => {
    const chapterId = getBoss(bossId)?.chapterId;
    return chapterId ? [chapterId] : [];
  }));
  return BOSS_CATALOG.filter((boss) =>
    !clearedChapters.has(boss.chapterId)
    && !progress.defeatedBossIds.includes(boss.id)
    && boss.requiredQuestIds.every((questId) => completedQuestIds.includes(questId)),
  );
}

export function getBossObjectiveIds(bossId: string | null | undefined): string[] {
  const boss = getBoss(bossId);
  if (!boss) return [];
  const chapters = boss.assessmentChapterIds ?? [boss.chapterId];
  // Assessments use mapped curriculum source objectives, not the smaller representative subset used to gate story progression.
  const chapterQuests = chapters.flatMap(getCampaignQuestsForChapter);
  return [...new Set(chapterQuests.flatMap(getQuestSourceObjectiveIds))];
}

export function startBoss(progress: BattleProgress, bossId: string, completedQuestIds: string[]): BattleProgress {
  const boss = getBoss(bossId);
  const chapterAlreadyCleared = !!boss
    && progress.defeatedBossIds.some((defeatedId) => getBoss(defeatedId)?.chapterId === boss.chapterId);
  if (!boss || progress.activeBossId || chapterAlreadyCleared
    || !boss.requiredQuestIds.every((questId) => completedQuestIds.includes(questId))) return progress;
  const previousAttempts = progress.bossAttemptCounts?.[bossId] ?? 0;
  const nextAttempts = (Number.isFinite(previousAttempts) ? Math.max(0, Math.floor(previousAttempts)) : 0) + 1;
  return {
    ...progress,
    activeBossId: boss.id,
    battleRunCount: progress.battleRunCount + 1,
    bossAttemptCounts: { ...(progress.bossAttemptCounts ?? {}), [bossId]: nextAttempts },
    lastBossId: null,
    lastOutcome: null,
    playerHealth: PLAYER_MAX_HEALTH,
    battleQuestionId: null,
    battleQuestionDeadlineAt: null,
    bossHealth: boss.maxHealth,
    combo: 0,
    energy: 0,
    shieldCharges: 0,
    completedObjectiveIds: [],
    coveredSubjects: [],
  };
}

/** Leaves the current difficulty without marking a win; learning evidence and rewards remain intact. */
export function abandonBoss(progress: BattleProgress): BattleProgress {
  if (!progress.activeBossId) return progress;
  return {
    ...progress,
    activeBossId: null,
    lastBossId: progress.activeBossId,
    lastOutcome: "retreat",
    battleQuestionId: null,
    battleQuestionDeadlineAt: null,
    bossHealth: 0,
    combo: 0,
    energy: 0,
    shieldCharges: 0,
    completedObjectiveIds: [],
    coveredSubjects: [],
  };
}

export function getBossCounterDamage(bossId: string | null | undefined): number {
  const boss = getBoss(bossId);
  if (!boss) return 0;
  if (boss.tier === "final") return boss.difficulty === "advanced" ? 18 : 12;
  return boss.difficulty === "advanced" ? 15 : 10;
}

export function getBossQuestionTimeLimit(
  difficulty: AssessmentDifficulty,
  answerKind: "choice" | "number" | "text",
): number {
  // Keep time pressure identical so the advanced tier measures transfer, not speed.
  void difficulty;
  return answerKind === "text" ? 90 : answerKind === "number" ? 30 : 20;
}

/** Wrong answers and timeouts trigger a Boss counterattack; a knowledge shield absorbs one hit. */
export function recordIncorrectBattleAnswer(progress: BattleProgress, damage = getBossCounterDamage(progress.activeBossId)): BattleProgress {
  if (!progress.activeBossId) return progress;
  if (progress.shieldCharges > 0) return { ...progress, shieldCharges: progress.shieldCharges - 1, battleQuestionId: null, battleQuestionDeadlineAt: null };
  const playerHealth = Math.max(0, progress.playerHealth - Math.max(0, damage));
  const defeated = playerHealth === 0;
  return {
    ...progress,
    playerHealth,
    battleQuestionId: null,
    battleQuestionDeadlineAt: null,
    combo: 0,
    activeBossId: defeated ? null : progress.activeBossId,
    lastBossId: defeated ? progress.activeBossId : progress.lastBossId,
    lastOutcome: defeated ? "defeat" : progress.lastOutcome,
  };
}

/** Correct learning evidence becomes a visible hit; speed is deliberately not rewarded. */
/** Applies the one authoritative victory settlement for every way a Boss can be defeated. */
function settleBossVictory(progress: BattleProgress, boss: BossDefinition, defeated: boolean): Partial<BattleProgress> {
  if (!defeated) return {};
  const alreadySettled = progress.defeatedBossIds.includes(boss.id);
  return {
    earnedXp: alreadySettled ? progress.earnedXp : progress.earnedXp + boss.rewardXp,
    earnedCoins: alreadySettled ? progress.earnedCoins : progress.earnedCoins + boss.rewardCoins,
    activeBossId: null,
    lastBossId: boss.id,
    lastOutcome: "victory",
    defeatedBossIds: progress.defeatedBossIds.includes(boss.id)
      ? progress.defeatedBossIds
      : [...progress.defeatedBossIds, boss.id],
  };
}

export function recordCorrectBattleAnswer(
  progress: BattleProgress,
  objectiveId: string,
  subject: Subject,
  phase?: LearningPhase,
): { progress: BattleProgress; feedback: BattleFeedback | null } {
  if (!progress.activeBossId || progress.bossHealth <= 0) return { progress, feedback: null };
  const boss = getBoss(progress.activeBossId);
  if (!boss || (boss.requiredPhase && phase !== boss.requiredPhase)) return { progress, feedback: null };
  const assessmentChapters = boss.assessmentChapterIds ?? [boss.chapterId];
  const objectiveOwner = assessmentChapters
    .flatMap(getCampaignQuestsForChapter)
    .find((quest) => getQuestSourceObjectiveIds(quest).includes(objectiveId));
  if (!objectiveOwner || objectiveOwner.subject !== subject) return { progress, feedback: null };
  if (progress.completedObjectiveIds.includes(objectiveId)) {
    return {
      progress,
      feedback: {
        damage: 0, combo: progress.combo, energy: progress.energy, bossHealth: progress.bossHealth,
        defeated: false, objectiveCount: progress.completedObjectiveIds.length,
        coveredSubjects: progress.coveredSubjects, alreadyCounted: true,
      },
    };
  }

  const combo = progress.combo + 1;
  const damage = 8 + Math.min(combo - 1, 5) * 2;
  const completedObjectiveIds = [...progress.completedObjectiveIds, objectiveId];
  const coveredSubjects = boss.requiredSubjects.includes(subject) && !progress.coveredSubjects.includes(subject)
    ? [...progress.coveredSubjects, subject]
    : progress.coveredSubjects;
  const hasRequiredCoverage = completedObjectiveIds.length >= boss.minimumUniqueObjectives
    && boss.requiredSubjects.every((required) => coveredSubjects.includes(required));
  const rawHealth = Math.max(0, progress.bossHealth - damage);
  const defeated = rawHealth === 0 && hasRequiredCoverage;
  const bossHealth = rawHealth === 0 && !hasRequiredCoverage ? 1 : rawHealth;
  const energy = Math.min(100, progress.energy + 15);
  const next: BattleProgress = {
    ...progress,
    bossHealth,
    battleQuestionId: null,
    battleQuestionDeadlineAt: null,
    combo,
    energy,
    completedObjectiveIds,
    coveredSubjects,
    totalCorrectHits: progress.totalCorrectHits + 1,
    ...settleBossVictory(progress, boss, defeated),
  };
  return {
    progress: next,
    feedback: { damage, combo, energy, bossHealth, defeated, objectiveCount: completedObjectiveIds.length, coveredSubjects, alreadyCounted: false },
  };
}

export function useBattleSkill(progress: BattleProgress, skillId: BattleSkillId): { progress: BattleProgress; damage: number; used: boolean } {
  const skill = BATTLE_SKILLS[skillId];
  if (!progress.activeBossId || progress.energy < skill.cost) return { progress, damage: 0, used: false };
  if (skillId === "knowledgeShield") {
    return {
      progress: {
        ...progress,
        energy: progress.energy - skill.cost,
        shieldCharges: progress.shieldCharges + 1,
        totalSkillsUsed: progress.totalSkillsUsed + 1,
      },
      damage: 0,
      used: true,
    };
  }
  const boss = getBoss(progress.activeBossId);
  if (!boss) return { progress, damage: 0, used: false };
  const rawHealth = Math.max(0, progress.bossHealth - skill.damage);
  const hasRequiredCoverage = progress.completedObjectiveIds.length >= boss.minimumUniqueObjectives
    && boss.requiredSubjects.every((required) => progress.coveredSubjects.includes(required));
  const defeated = rawHealth === 0 && hasRequiredCoverage;
  const bossHealth = rawHealth === 0 && !hasRequiredCoverage ? 1 : rawHealth;
  return {
    progress: {
      ...progress,
      energy: progress.energy - skill.cost,
      bossHealth,
      battleQuestionId: defeated ? null : progress.battleQuestionId,
      battleQuestionDeadlineAt: defeated ? null : progress.battleQuestionDeadlineAt,
      totalSkillsUsed: progress.totalSkillsUsed + 1,
      ...settleBossVictory(progress, boss, defeated),
    },
    damage: skill.damage,
    used: true,
  };
}
