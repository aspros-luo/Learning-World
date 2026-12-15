import { getCampaignQuestsForChapter } from "../content/campaigns/runtime";

export type BossTier = "chapter" | "midterm" | "final";

export interface BossDefinition {
  id: string;
  chapterId: string;
  title: string;
  subtitle: string;
  tier: BossTier;
  /** Main-line commissions that must be completed before this assessment appears. */
  requiredQuestIds: string[];
  maxHealth: number;
  rewardXp: number;
  rewardCoins: number;
  assessmentScope?: "required-commissions" | "whole-chapter";
  /** Chapter objective IDs are derived from the official campaign, not duplicated here. */
}

export interface BattleProgress {
  activeBossId: string | null;
  bossHealth: number;
  combo: number;
  energy: number;
  defeatedBossIds: string[];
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
}

export type BattleSkillId = "arcStrike" | "knowledgeShield" | "finalBurst";

export const BATTLE_SKILLS: Record<BattleSkillId, { title: string; cost: number; damage: number }> = {
  arcStrike: { title: "闪电连击", cost: 20, damage: 24 },
  knowledgeShield: { title: "护盾反击", cost: 30, damage: 12 },
  finalBurst: { title: "终结一击", cost: 50, damage: 48 },
};

export const BOSS_CATALOG: BossDefinition[] = [
  {
    id: "ch1-bridge-guardian", chapterId: "ch1", title: "断桥守卫", subtitle: "第一次连击训练",
    tier: "chapter", requiredQuestIds: ["ch1-chinese-observation"], maxHealth: 60, rewardXp: 40, rewardCoins: 15,
    assessmentScope: "required-commissions",
  },
  {
    id: "ch2-forest-warden", chapterId: "ch2", title: "迷雾树灵", subtitle: "知识森林章节训练",
    tier: "chapter", requiredQuestIds: ["ch2-chinese-reading", "ch2-math-patterns", "ch2-english-world"], maxHealth: 90, rewardXp: 60, rewardCoins: 20,
  },
  {
    id: "grade5-midterm-guardian", chapterId: "ch2", title: "时序监察者", subtitle: "五年级上半程综合试炼",
    tier: "midterm", requiredQuestIds: ["ch1-chinese-observation", "ch1-math-number-tools", "ch1-english-first-contact", "ch2-chinese-reading", "ch2-math-patterns", "ch2-english-world"], maxHealth: 160, rewardXp: 120, rewardCoins: 50,
  },
  {
    id: "ch3-city-colossus", chapterId: "ch3", title: "齿轮巨像", subtitle: "智慧之城章节训练",
    tier: "chapter", requiredQuestIds: ["ch3-chinese-expression", "ch3-math-modeling", "ch3-english-cooperation"], maxHealth: 110, rewardXp: 80, rewardCoins: 30,
  },
  {
    id: "ch4-echo-keeper", chapterId: "ch4", title: "回响守护者", subtitle: "诗与文明章节训练",
    tier: "chapter", requiredQuestIds: ["ch4-poetry-academy", "ch4-math-data", "ch4-english-culture"], maxHealth: 130, rewardXp: 100, rewardCoins: 40,
  },
  {
    id: "grade5-final-guardian", chapterId: "ch5", title: "星辰知识守护者", subtitle: "五年级全年综合终极试炼",
    tier: "final", requiredQuestIds: ["ch5-chinese-synthesis", "ch5-math-synthesis", "ch5-english-synthesis"], maxHealth: 220, rewardXp: 200, rewardCoins: 100,
  },
];

export const initialBattleProgress: BattleProgress = {
  activeBossId: null,
  bossHealth: 0,
  combo: 0,
  energy: 0,
  defeatedBossIds: [],
  totalCorrectHits: 0,
  totalSkillsUsed: 0,
  earnedXp: 0,
  earnedCoins: 0,
};

export function getBoss(id: string | null | undefined): BossDefinition | undefined {
  return BOSS_CATALOG.find((boss) => boss.id === id);
}

export function getAvailableBosses(progress: Pick<BattleProgress, "defeatedBossIds">, completedQuestIds: string[]): BossDefinition[] {
  return BOSS_CATALOG.filter((boss) =>
    !progress.defeatedBossIds.includes(boss.id)
    && boss.requiredQuestIds.every((questId) => completedQuestIds.includes(questId)),
  );
}

export function getBossObjectiveIds(bossId: string | null | undefined): string[] {
  const boss = getBoss(bossId);
  if (!boss) return [];
  const chapters = boss.tier === "midterm" ? ["ch1", "ch2"]
    : boss.tier === "final" ? ["ch1", "ch2", "ch3", "ch4", "ch5"]
      : [boss.chapterId];
  // Assessments use mapped curriculum source objectives, not the smaller representative subset used to gate story progression.
  const chapterQuests = chapters.flatMap(getCampaignQuestsForChapter);
  const scopedQuests = boss.assessmentScope === "required-commissions"
    ? chapterQuests.filter((quest) => boss.requiredQuestIds.includes(quest.id))
    : chapterQuests;
  return [...new Set(scopedQuests.flatMap((quest) => [
    ...(quest.sourceKnowledgePointIds ?? []),
    ...(quest.sourceLanguageObjectiveIds ?? []),
  ]))];
}

export function startBoss(progress: BattleProgress, bossId: string, completedQuestIds: string[]): BattleProgress {
  const boss = getBoss(bossId);
  if (!boss || progress.activeBossId || progress.defeatedBossIds.includes(bossId)
    || !boss.requiredQuestIds.every((questId) => completedQuestIds.includes(questId))) return progress;
  return {
    ...progress,
    activeBossId: boss.id,
    bossHealth: boss.maxHealth,
    combo: 0,
    energy: 0,
  };
}

/** A wrong answer pauses the combo but never drains health, energy, or earned rewards. */
export function recordIncorrectBattleAnswer(progress: BattleProgress): BattleProgress {
  if (!progress.activeBossId) return progress;
  return { ...progress, combo: 0 };
}

/** Correct learning evidence becomes a visible hit; speed is deliberately not rewarded. */
export function recordCorrectBattleAnswer(progress: BattleProgress): { progress: BattleProgress; feedback: BattleFeedback | null } {
  if (!progress.activeBossId || progress.bossHealth <= 0) return { progress, feedback: null };
  const combo = progress.combo + 1;
  const damage = 8 + Math.min(combo - 1, 5) * 2;
  const bossHealth = Math.max(0, progress.bossHealth - damage);
  const energy = Math.min(100, progress.energy + 15);
  const defeated = bossHealth === 0;
  const next: BattleProgress = {
    ...progress,
    bossHealth,
    combo,
    energy,
    totalCorrectHits: progress.totalCorrectHits + 1,
    earnedXp: progress.earnedXp + (defeated ? (getBoss(progress.activeBossId)?.rewardXp ?? 0) : 0),
    earnedCoins: progress.earnedCoins + (defeated ? (getBoss(progress.activeBossId)?.rewardCoins ?? 0) : 0),
    activeBossId: defeated ? null : progress.activeBossId,
    defeatedBossIds: defeated && !progress.defeatedBossIds.includes(progress.activeBossId)
      ? [...progress.defeatedBossIds, progress.activeBossId]
      : progress.defeatedBossIds,
  };
  return { progress: next, feedback: { damage, combo, energy, bossHealth, defeated } };
}

export function useBattleSkill(progress: BattleProgress, skillId: BattleSkillId): { progress: BattleProgress; damage: number; used: boolean } {
  const skill = BATTLE_SKILLS[skillId];
  if (!progress.activeBossId || progress.energy < skill.cost) return { progress, damage: 0, used: false };
  const bossHealth = Math.max(0, progress.bossHealth - skill.damage);
  const defeated = bossHealth === 0;
  const activeBossId = progress.activeBossId;
  return {
    progress: {
      ...progress,
      energy: progress.energy - skill.cost,
      bossHealth,
      totalSkillsUsed: progress.totalSkillsUsed + 1,
      earnedXp: progress.earnedXp + (defeated ? (getBoss(activeBossId)?.rewardXp ?? 0) : 0),
      earnedCoins: progress.earnedCoins + (defeated ? (getBoss(activeBossId)?.rewardCoins ?? 0) : 0),
      activeBossId: defeated ? null : activeBossId,
      defeatedBossIds: defeated && !progress.defeatedBossIds.includes(activeBossId)
        ? [...progress.defeatedBossIds, activeBossId]
        : progress.defeatedBossIds,
    },
    damage: skill.damage,
    used: true,
  };
}
