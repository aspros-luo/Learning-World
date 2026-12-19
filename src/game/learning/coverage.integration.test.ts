import { describe, expect, it } from "vitest";
import campaign from "../content/campaigns/grade-5-main.json";
import curriculum from "../content/curriculum/grade-5.json";
import starterPack from "./grade-5-starter.json";
import knowledgePack from "./grade-5-knowledge-cards.json";
import bossPack from "./grade-5-boss.json";
import { BOSS_CATALOG, getBossObjectiveIds } from "../battle/system";
import { resolveBossAssessmentPool } from "./boss-assessment";
import type { Exercise } from "./types";

const exercises = starterPack.exercises as unknown as Exercise[];
const assessments = bossPack.exercises as unknown as Exercise[];
const chapter2 = campaign.chapters.find((chapter) => chapter.id === "ch2")!;
const chapter3 = campaign.chapters.find((chapter) => chapter.id === "ch3")!;
const chapter2ObjectiveIds = [...new Set(chapter2.quests.flatMap((quest) => quest.activityObjectiveIds ?? []))];
const chapter3ObjectiveIds = [...new Set(chapter3.quests.flatMap((quest) => quest.activityObjectiveIds ?? []))];

function expectTwoRetryVariants(items: Exercise[], objectiveIds: string[]) {
  expect(items).toHaveLength(objectiveIds.length * 2);
  for (const objectiveId of objectiveIds) {
    const variants = items.filter((exercise) => exercise.objectiveId === objectiveId);
    expect(variants).toHaveLength(2);
    expect(new Set(variants.map((exercise) => exercise.context)).size).toBe(2);
    expect(new Set(variants.map((exercise) => exercise.contextText)).size).toBe(2);
    expect(new Set(variants.map((exercise) => exercise.prompt)).size).toBe(2);
  }
}

describe("Grade 5 curriculum integration", () => {
  it("reuses previously taught objectives only as transfer challenges", () => {
    const seen = new Set<string>();
    for (const chapter of campaign.chapters) {
      for (const quest of chapter.quests) {
        const objectiveIds = quest.activityObjectiveIds ?? [];
        const repeatedObjectives = objectiveIds.filter((id) => seen.has(id));
        const firstTeachingObjectives = objectiveIds.filter((id) => !seen.has(id));
        if (repeatedObjectives.length > 0) {
          expect(firstTeachingObjectives, quest.id).toHaveLength(0);
          expect(quest.requiredActivityPhases, quest.id).toEqual(["transfer"]);
          for (const objectiveId of repeatedObjectives) {
            const variant = exercises.find((exercise) =>
              exercise.campaignQuestId === quest.id && exercise.objectiveId === objectiveId && exercise.phase === "transfer",
            );
            const original = exercises.find((exercise) =>
              !exercise.campaignQuestId && exercise.objectiveId === objectiveId && exercise.phase === "transfer",
            );
            expect(variant, `${quest.id}:${objectiveId}`).toBeDefined();
            expect(variant?.context, `${quest.id}:${objectiveId}`).not.toBe(original?.context);
            expect(variant?.contextText, `${quest.id}:${objectiveId}`).not.toBe(original?.contextText);
            expect(variant?.prompt, `${quest.id}:${objectiveId}`).not.toBe(original?.prompt);
          }
        } else {
          expect(quest.requiredActivityPhases, quest.id).toEqual(["understand", "apply", "transfer"]);
        }
        for (const id of objectiveIds) seen.add(id);
      }
    }
  });

  it("keeps all 150 curriculum objectives connected to campaign, exercises and handbook cards", () => {
    const curriculumIds = curriculum.subjects.flatMap((subject) => [
      ...subject.units.flatMap((unit) => unit.knowledgePoints.map((point) => point.id)),
      ...(subject.languageObjectives ?? []).map((objective) => objective.id),
    ]);
    const campaignIds = [...new Set(campaign.chapters.flatMap((chapter) =>
      chapter.quests.flatMap((quest) => quest.activityObjectiveIds ?? []),
    ))];
    expect(curriculumIds).toHaveLength(150);
    expect(new Set(curriculumIds).size).toBe(150);
    expect(campaignIds).toHaveLength(150);
    expect(new Set(campaignIds)).toEqual(new Set(curriculumIds));
    for (const quest of campaign.chapters.flatMap((chapter) => chapter.quests)) {
      const sourceIds = [
        ...(quest.sourceKnowledgePointIds ?? []),
        ...(quest.sourceLanguageObjectiveIds ?? []),
      ];
      expect(new Set(quest.activityObjectiveIds ?? sourceIds), quest.id).toEqual(new Set(sourceIds));
    }
    expect(new Set(knowledgePack.cards.map((card) => card.objectiveId))).toEqual(new Set(curriculumIds));
    expect(new Set(exercises.map((exercise) => exercise.objectiveId))).toEqual(new Set(curriculumIds));
  });

  it("provides four distinct learning phases and contexts for every mapped objective", () => {
    const phases = ["understand", "apply", "transfer", "review"];
    const objectiveIds = new Set(exercises.map((exercise) => exercise.objectiveId));
    for (const objectiveId of objectiveIds) {
      const items = exercises.filter((exercise) => exercise.objectiveId === objectiveId);
      expect(items.map((exercise) => exercise.phase).sort(), objectiveId).toEqual([...phases].sort());
      expect(new Set(items.map((exercise) => exercise.context)).size, objectiveId).toBe(4);
    }
  });

  it("hands off the four signal fragments in chapter order", () => {
    const chapter1 = campaign.chapters.find((chapter) => chapter.id === "ch1")!;
    const chapter3 = campaign.chapters.find((chapter) => chapter.id === "ch3")!;
    const chapter4 = campaign.chapters.find((chapter) => chapter.id === "ch4")!;
    const chapter5 = campaign.chapters.find((chapter) => chapter.id === "ch5")!;
    expect(chapter1.quests[chapter1.quests.length - 1]?.dialogue.completed).toContain("第一枚信号铭片");
    expect(chapter1.storyGoal).toContain("第一枚信号铭片");
    expect(chapter2.quests[chapter2.quests.length - 1]?.dialogue.completed).toContain("第二枚信号铭片");
    expect(chapter2.storyGoal).toContain("第二枚信号铭片");
    expect(chapter3.storyGoal).toContain("第二枚信号铭片");
    expect(chapter3.quests[chapter3.quests.length - 1]?.dialogue.completed).toContain("第三枚信号铭片");
    expect(chapter4.storyGoal).toContain("第四枚信号铭片");
    expect(chapter5.storyGoal).toContain("前四枚信号铭片");
  });

  it("teaches city-guide reading through connected schedules, notices and route messages", () => {
    const guideExercises = exercises.filter((exercise) => exercise.objectiveId === "en5-reading");
    expect(guideExercises.map((exercise) => exercise.phase).sort()).toEqual(["apply", "review", "transfer", "understand"]);
    expect(new Set(guideExercises.map((exercise) => exercise.context)).size).toBe(4);
    expect(guideExercises.every((exercise) => /(City|Science|Gate|fountain)/i.test(exercise.contextText ?? ""))).toBe(true);
    expect(guideExercises.some((exercise) => exercise.contextText?.includes("opens at"))).toBe(true);
    expect(guideExercises.some((exercise) => exercise.contextText?.includes("closed"))).toBe(true);
    expect(guideExercises.some((exercise) => exercise.contextText?.includes("First"))).toBe(true);
    const englishAssessments = assessments.filter((exercise) => exercise.id.startsWith("ch3-boss-") && exercise.objectiveId === "en5-reading");
    expect(englishAssessments).toHaveLength(4);
    for (const difficulty of ["basic", "advanced"]) {
      const variants = englishAssessments.filter((exercise) => exercise.assessmentDifficulty === difficulty);
      expect(variants).toHaveLength(2);
      expect(new Set(variants.map((exercise) => exercise.context)).size).toBe(2);
    }
    expect(new Set(englishAssessments.map((exercise) => exercise.context)).size).toBe(4);
    expect(englishAssessments.every((exercise) => exercise.contextText?.includes("Meet") || exercise.contextText?.includes("meet"))).toBe(true);
  });

  it("keeps the City Colossus dedicated assessments tied to all Chapter 3 objectives", () => {
    expect(chapter3.quests).toHaveLength(7);
    expect(chapter3ObjectiveIds).toHaveLength(14);
    const forumQuest = chapter3.quests.find((quest) => quest.id === "ch3-community-forum")!;
    expect(forumQuest.storyBeat).toContain("亲子阅读角");
    expect(forumQuest.dialogue?.prompt).toContain("家庭沟通");
    for (const bossId of ["ch3-city-colossus", "ch3-city-colossus-advanced"]) {
      const boss = BOSS_CATALOG.find((item) => item.id === bossId)!;
      const objectiveIds = getBossObjectiveIds(bossId);
      expect(new Set(objectiveIds)).toEqual(new Set(chapter3ObjectiveIds));
      expect(boss.assessmentObjectiveOrder).toHaveLength(14);
      expect(new Set(boss.assessmentObjectiveOrder ?? [])).toEqual(new Set(chapter3ObjectiveIds));
      const pool = resolveBossAssessmentPool(boss, objectiveIds, assessments);
      expect(pool.exercises.every((exercise) => exercise.id.startsWith("ch3-boss-"))).toBe(true);
      const selected = pool.exercises.filter((exercise) => exercise.assessmentDifficulty === boss.difficulty && exercise.phase === boss.requiredPhase);
      expectTwoRetryVariants(selected, chapter3ObjectiveIds);
      expect(new Set(selected.map((exercise) => exercise.objectiveId))).toEqual(new Set(chapter3ObjectiveIds));
    }
  });

  it("keeps the Forest Guardian's two difficulties tied to the complete Chapter 2 scope", () => {
    expect(chapter2.quests).toHaveLength(9);
    expect(chapter2ObjectiveIds).toHaveLength(22);
    for (const bossId of ["ch2-forest-warden", "ch2-forest-warden-advanced"]) {
      const boss = BOSS_CATALOG.find((item) => item.id === bossId)!;
      const objectiveIds = getBossObjectiveIds(bossId);
      expect(new Set(objectiveIds)).toEqual(new Set(chapter2ObjectiveIds));
      expect(boss.assessmentObjectiveOrder).toHaveLength(22);
      expect(new Set(boss.assessmentObjectiveOrder ?? [])).toEqual(new Set(chapter2ObjectiveIds));
      const pool = resolveBossAssessmentPool(boss, objectiveIds, assessments);
      expect(pool.exercises.every((exercise) => exercise.id.startsWith("ch2-boss-"))).toBe(true);
      const selected = pool.exercises.filter((exercise) => exercise.assessmentDifficulty === boss.difficulty && exercise.phase === boss.requiredPhase);
      expectTwoRetryVariants(selected, chapter2ObjectiveIds);
      for (const exercise of selected) {
        const choiceIds = new Set((exercise.choices ?? []).map((choice) => choice.id));
        expect(exercise.answer.kind).toBe("choice");
        if (exercise.answer.kind === "choice") {
          expect(exercise.answer.accepted.every((accepted) => choiceIds.has(accepted))).toBe(true);
        }
      }
    }
  });
});


describe("Heritage and final Boss assessment integration", () => {
  it("uses a complete dedicated pool for every Chapter 4 objective in both difficulties", () => {
    const chapter4 = campaign.chapters.find((chapter) => chapter.id === "ch4")!;
    const objectiveIds = [...new Set(chapter4.quests.flatMap((quest) => quest.activityObjectiveIds ?? []))];
    expect(objectiveIds).toHaveLength(22);
    for (const bossId of ["ch4-echo-keeper", "ch4-echo-keeper-advanced"]) {
      const boss = BOSS_CATALOG.find((item) => item.id === bossId)!;
      const pool = resolveBossAssessmentPool(boss, getBossObjectiveIds(bossId), assessments);
      expect(pool.exercises.every((exercise) => exercise.id.startsWith("ch4-boss-"))).toBe(true);
      const selected = pool.exercises.filter((exercise) => exercise.assessmentDifficulty === boss.difficulty && exercise.phase === boss.requiredPhase);
      expectTwoRetryVariants(selected, objectiveIds);
    }
  });

  it("uses a dedicated assessment pool for the full 150-objective final challenge", () => {
    for (const bossId of ["grade5-final-guardian", "grade5-final-guardian-advanced"]) {
      const boss = BOSS_CATALOG.find((item) => item.id === bossId)!;
      const objectiveIds = getBossObjectiveIds(bossId);
      expect(objectiveIds).toHaveLength(150);
      const pool = resolveBossAssessmentPool(boss, objectiveIds, assessments);
      expect(pool.exercises).toHaveLength(600);
      expect(pool.exercises.every((exercise) => exercise.id.startsWith("grade5-final-boss-"))).toBe(true);
      expect(new Set(pool.exercises.map((exercise) => exercise.objectiveId))).toEqual(new Set(objectiveIds));
      const selected = pool.exercises.filter((exercise) => exercise.assessmentDifficulty === boss.difficulty && exercise.phase === boss.requiredPhase);
      expectTwoRetryVariants(selected, objectiveIds);
    }
  });
});
