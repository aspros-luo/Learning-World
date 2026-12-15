import { getCampaignQuestsForChapter } from "../content/campaigns/runtime";
import type { Subject } from "../learning/types";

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
  assessmentChapterIds?: string[];
  requiredSubjects: Subject[];
  minimumUniqueObjectives: number;
  /** Chapter objective IDs are derived from the official campaign, not duplicated here. */
}

export interface BattleProgress {
  activeBossId: string | null;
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
  knowledgeShield: { title: "知识护盾", description: "抵消下一次答错造成的连击中断", cost: 30, damage: 0 },
  finalBurst: { title: "终结一击", description: "造成 48 点伤害", cost: 50, damage: 48 },
};

export const BOSS_CATALOG: BossDefinition[] = [
  {
    id: "ch1-bridge-guardian", chapterId: "ch1", title: "断桥守卫", subtitle: "第一次连击训练",
    tier: "chapter", requiredQuestIds: ["ch1-chinese-observation"], maxHealth: 60, rewardXp: 40, rewardCoins: 15,
    assessmentScope: "required-commissions", requiredSubjects: ["chinese"], minimumUniqueObjectives: 4,
  },
  {
    id: "ch2-thorn-guardian", chapterId: "ch2", title: "荆棘巡林者", subtitle: "森林探索中的首次遭遇",
    tier: "chapter", requiredQuestIds: ["ch2-chinese-reading"], maxHealth: 45, rewardXp: 35, rewardCoins: 12,
    assessmentScope: "required-commissions", requiredSubjects: ["chinese"], minimumUniqueObjectives: 3,
  },
  {
    id: "ch2-forest-warden", chapterId: "ch2", title: "迷雾树灵", subtitle: "知识森林章节训练",
    tier: "chapter", requiredQuestIds: ["ch2-chinese-reading", "ch2-math-patterns", "ch2-english-world"], maxHealth: 90, rewardXp: 60, rewardCoins: 20,
    requiredSubjects: ["chinese", "math", "english"], minimumUniqueObjectives: 6,
  },
  {
    id: "grade5-midterm-guardian", chapterId: "ch2", title: "时序监察者", subtitle: "五年级上半程综合试炼",
    tier: "midterm", requiredQuestIds: ["ch1-chinese-observation", "ch1-math-number-tools", "ch1-english-first-contact", "ch2-chinese-reading", "ch2-math-patterns", "ch2-english-world"], maxHealth: 160, rewardXp: 120, rewardCoins: 50,
    requiredSubjects: ["chinese", "math", "english"], minimumUniqueObjectives: 10,
    assessmentChapterIds: ["ch1", "ch2"],
  },
  {
    id: "ch3-city-colossus", chapterId: "ch3", title: "齿轮巨像", subtitle: "智慧之城章节训练",
    tier: "chapter", requiredQuestIds: ["ch3-chinese-expression", "ch3-math-modeling", "ch3-english-cooperation"], maxHealth: 110, rewardXp: 80, rewardCoins: 30,
    requiredSubjects: ["chinese", "math", "english"], minimumUniqueObjectives: 7,
  },
  {
    id: "ch4-echo-keeper", chapterId: "ch4", title: "回响守护者", subtitle: "诗与文明章节训练",
    tier: "chapter", requiredQuestIds: ["ch4-poetry-academy", "ch4-math-data", "ch4-english-culture"], maxHealth: 130, rewardXp: 100, rewardCoins: 40,
    requiredSubjects: ["chinese", "math", "english"], minimumUniqueObjectives: 8,
  },
  {
    id: "grade5-final-guardian", chapterId: "ch5", title: "星辰知识守护者", subtitle: "五年级全年综合终极试炼",
    tier: "final", requiredQuestIds: ["ch5-chinese-synthesis", "ch5-math-synthesis", "ch5-english-synthesis"], maxHealth: 220, rewardXp: 200, rewardCoins: 100,
    requiredSubjects: ["chinese", "math", "english"], minimumUniqueObjectives: 15,
    assessmentChapterIds: ["ch1", "ch2", "ch3", "ch4", "ch5"],
  },
];

export const initialBattleProgress: BattleProgress = {
  activeBossId: null,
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
  return BOSS_CATALOG.filter((boss) =>
    !progress.defeatedBossIds.includes(boss.id)
    && boss.requiredQuestIds.every((questId) => completedQuestIds.includes(questId)),
  );
}

export function getBossObjectiveIds(bossId: string | null | undefined): string[] {
  const boss = getBoss(bossId);
  if (!boss) return [];
  const chapters = boss.assessmentChapterIds ?? [boss.chapterId];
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
    shieldCharges: 0,
    completedObjectiveIds: [],
    coveredSubjects: [],
  };
}

/** A wrong answer pauses the combo but never drains health, energy, or earned rewards. */
export function recordIncorrectBattleAnswer(progress: BattleProgress): BattleProgress {
  if (!progress.activeBossId) return progress;
  if (progress.shieldCharges > 0) return { ...progress, shieldCharges: progress.shieldCharges - 1 };
  return { ...progress, combo: 0 };
}

/** Correct learning evidence becomes a visible hit; speed is deliberately not rewarded. */
export function recordCorrectBattleAnswer(
  progress: BattleProgress,
  objectiveId: string,
  subject: Subject,
): { progress: BattleProgress; feedback: BattleFeedback | null } {
  if (!progress.activeBossId || progress.bossHealth <= 0) return { progress, feedback: null };
  const boss = getBoss(progress.activeBossId);
  if (!boss) return { progress, feedback: null };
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
    combo,
    energy,
    completedObjectiveIds,
    coveredSubjects,
    totalCorrectHits: progress.totalCorrectHits + 1,
    earnedXp: progress.earnedXp + (defeated ? boss.rewardXp : 0),
    earnedCoins: progress.earnedCoins + (defeated ? boss.rewardCoins : 0),
    activeBossId: defeated ? null : progress.activeBossId,
    defeatedBossIds: defeated && !progress.defeatedBossIds.includes(boss.id)
      ? [...progress.defeatedBossIds, boss.id]
      : progress.defeatedBossIds,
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
  const activeBossId = progress.activeBossId;
  return {
    progress: {
      ...progress,
      energy: progress.energy - skill.cost,
      bossHealth,
      totalSkillsUsed: progress.totalSkillsUsed + 1,
      earnedXp: progress.earnedXp + (defeated ? boss.rewardXp : 0),
      earnedCoins: progress.earnedCoins + (defeated ? boss.rewardCoins : 0),
      activeBossId: defeated ? null : activeBossId,
      defeatedBossIds: defeated && !progress.defeatedBossIds.includes(activeBossId)
        ? [...progress.defeatedBossIds, activeBossId]
        : progress.defeatedBossIds,
    },
    damage: skill.damage,
    used: true,
  };
}
