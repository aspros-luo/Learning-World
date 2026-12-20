import { describe, expect, it } from "vitest";
import pack from "./grade-5-starter.json";
import curriculum from "../content/curriculum/grade-5.json";
import campaign from "../content/campaigns/grade-5-main.json";
import type { Exercise, LearningPhase } from "./types";
import { getMinimumResponseCharacters } from "./response-validation";
import { validateQuestionBank } from "./question-bank-validation";

const allExercises = pack.exercises as Exercise[];
// The original 621-item curriculum baseline is tested independently from quest-scoped transfer additions.
const exercises = allExercises.filter((exercise) => exercise.campaignQuestId === undefined);
const requiredPhases: LearningPhase[] = ["understand", "apply", "transfer", "review"];

describe("Grade 5 starter-pack integrity", () => {
  it("validates all packaged exercises and preserves alternative variants for reused objectives", () => {
    expect(validateQuestionBank(allExercises)).toEqual([]);
    const reused: Array<{ objectiveId: string; phase: LearningPhase }> = [
      ...[
        "ma5-u2-kp01", "ma5-u2-kp05", "zh5-u1-kp01", "zh5-u1-kp03",
        "en5-vocabulary-in-context", "en5-dialogue", "zh5-u1-kp05",
        "ma5-u2-kp02", "ma5-u2-kp03", "zh5-u1-kp02", "zh5-u1-kp04", "ma5-u2-kp04",
      ].map(objectiveId => ({ objectiveId, phase: "transfer" as const })),
      ...["en5-instruction-comprehension", "en5-sentence-building", "zh5-u8-kp04"]
        .flatMap(objectiveId => (["understand", "apply", "transfer"] as const)
          .map(phase => ({ objectiveId, phase }))),
    ];
    for (const { objectiveId, phase } of reused) {
      const variants = exercises.filter(item => item.objectiveId === objectiveId && item.phase === phase);
      expect(variants, `${objectiveId}:${phase}`).toHaveLength(2);
      expect(variants.every(item => !!item.templateId), `${objectiveId}:${phase}`).toBe(true);
      expect(new Set(variants.map(item => item.context)).size).toBe(2);
      expect(new Set(variants.map(item => item.prompt)).size).toBe(2);
    }
  });

  it("covers all 150 objectives with all four learning phases and meaningful context variation", () => {
    const delayedRecallObjectives = new Set(
      curriculum.subjects.find((subject) => subject.id === "chinese")!.units
        .filter((unit) => unit.volume === "second")
        .flatMap((unit) => unit.knowledgePoints.map((point) => point.id)),
    );
    const byObjective = new Map<string, Exercise[]>();
    for (const exercise of exercises) {
      const group = byObjective.get(exercise.objectiveId) ?? [];
      group.push(exercise);
      byObjective.set(exercise.objectiveId, group);
    }

    expect(exercises).toHaveLength(621);
    expect(byObjective.size).toBe(150);

    for (const [objectiveId, group] of byObjective) {
      expect(group, objectiveId).toHaveLength(4 + group.filter((exercise) => exercise.id.includes('-quest2')).length);
      expect(new Set(group.map((exercise) => exercise.phase)), objectiveId).toEqual(new Set(requiredPhases));
      expect(new Set(group.map((exercise) => exercise.context)).size, objectiveId).toBe(group.length);
      expect(new Set(group.map((exercise) => exercise.contextText)).size, objectiveId)
        .toBe(group.length - (delayedRecallObjectives.has(objectiveId) ? 1 : 0));
    }
  });

  it("keeps learner-facing prompts free of duplicated punctuation", () => {
    for (const exercise of exercises) {
      expect(exercise.prompt, exercise.id).toBe(exercise.prompt.trim());
      expect(exercise.hint, exercise.id).toBeTruthy();
      expect(exercise.explanation, exercise.id).toBeTruthy();
      expect(exercise.prompt, exercise.id).not.toContain("。。");
      expect(exercise.prompt, exercise.id).not.toContain("，，");
      expect(exercise.prompt, exercise.id).not.toContain("？。");
      expect(exercise.prompt, exercise.id).not.toContain("！。");
      expect(exercise.prompt, exercise.id).not.toContain("，，");
    }
  });

  it("uses distinct question wording across phases for each objective", () => {
    const byObjective = new Map<string, Exercise[]>();
    for (const exercise of exercises) {
      const group = byObjective.get(exercise.objectiveId) ?? [];
      group.push(exercise);
      byObjective.set(exercise.objectiveId, group);
    }
    for (const [objectiveId, group] of byObjective) {
      expect(new Set(group.map((exercise) => exercise.prompt.trim().toLowerCase())).size, objectiveId).toBe(group.length);
    }
  });

  it("requires a real response and a complete task-specific reflection rubric for every open task", () => {
    const open = exercises.filter((exercise) => exercise.responseRubric);
    expect(open).toHaveLength(149);
    for (const exercise of open) {
      const rubric = exercise.responseRubric!;
      expect(exercise.answer.kind, exercise.id).toBe("text");
      expect(rubric.intro, exercise.id).toBeTruthy();
      expect(rubric.exemplar, exercise.id).toBeTruthy();
      expect(rubric.criteria, exercise.id).toHaveLength(4);
      expect(new Set(rubric.criteria.map((item) => item.id)).size, exercise.id).toBe(4);
      expect(rubric.criteria.every((item) => item.label.trim().length >= 8), exercise.id).toBe(true);
      expect(getMinimumResponseCharacters(exercise), exercise.id).toBeGreaterThanOrEqual(45);
    }
  });

  it("uses open production tasks for first-semester Chinese writing and communication objectives", () => {
    const productionObjectives = [
      "zh5-u1-kp04", "zh5-u1-kp05", "zh5-u2-kp05", "zh5-u4-kp04", "zh5-u4-kp05",
      "zh5-u5-kp04", "zh5-u6-kp04", "zh5-u7-kp04", "zh5-u8-kp03", "zh5-u8-kp04",
    ];
    for (const objectiveId of productionObjectives) {
      const exercise = exercises.find((item) => item.objectiveId === objectiveId && item.phase === "apply")!;
      expect(exercise.answer.kind, objectiveId).toBe("text");
      expect(exercise.responseRubric?.criteria.length, objectiveId).toBe(4);
      expect(exercise.responseRubric?.minimumCharacters, objectiveId).toBeGreaterThanOrEqual(30);
    }
  });

  it("uses a self-check rubric for the forest story retelling instead of exact-string matching", () => {
    const retelling = exercises.find((exercise) => exercise.id === "zh5-u3-kp02-apply")!;
    const summary = exercises.find((exercise) => exercise.id === "zh5-u3-kp04-apply")!;
    expect(retelling.answer.kind).toBe("text");
    expect(retelling.answer.kind === "text" ? retelling.answer.accepted : []).toEqual([]);
    expect(retelling.responseRubric?.criteria).toHaveLength(4);
    expect(retelling.responseRubric?.minimumCharacters).toBe(30);
    expect(new Set(retelling.responseRubric?.criteria.map((item) => item.id)).size).toBe(4);
    expect(retelling.responseRubric?.exemplar).toContain("勇士");
    expect(retelling.choices).toBeUndefined();
    expect(summary.answer.kind).toBe("text");
    expect(summary.responseRubric?.criteria).toHaveLength(4);
    expect(summary.responseRubric?.minimumCharacters).toBe(40);
    expect(summary.contextText).toContain("小松鼠");
    expect(summary.choices).toBeUndefined();
  });

  it("keeps numeric answer keys finite and non-empty", () => {
    for (const exercise of exercises) {
      if (exercise.answer.kind !== "number") continue;
      expect(exercise.answer.accepted.length, exercise.id).toBeGreaterThan(0);
      for (const value of exercise.answer.accepted) {
        expect(Number.isFinite(value), exercise.id).toBe(true);
      }
    }
  });

  it("matches all exercises to the curriculum and to mainline teaching activities", () => {
    const curriculumSubjects = new Map<string, string>();
    for (const subject of curriculum.subjects) {
      for (const unit of subject.units) {
        for (const point of unit.knowledgePoints) curriculumSubjects.set(point.id, subject.id);
      }
      for (const objective of subject.languageObjectives ?? []) curriculumSubjects.set(objective.id, subject.id);
    }
    const mainlineObjectives = new Set(
      campaign.chapters.flatMap((chapter) =>
        chapter.quests.flatMap((quest) => quest.activityObjectiveIds ?? [])
      )
    );
    const exerciseObjectives = new Set(exercises.map((exercise) => exercise.objectiveId));
    expect(curriculumSubjects.size).toBe(150);
    expect([...exerciseObjectives].sort()).toEqual([...curriculumSubjects.keys()].sort());
    for (const exercise of exercises) {
      expect(curriculumSubjects.get(exercise.objectiveId), exercise.id).toBe(exercise.subject);
      expect(mainlineObjectives.has(exercise.objectiveId), exercise.objectiveId).toBe(true);
    }
  });

  it("references existing choice IDs from every accepted choice answer", () => {
    for (const exercise of exercises) {
      if (exercise.answer.kind !== "choice") continue;
      const choiceIds = new Set((exercise.choices ?? []).map((choice) => choice.id));
      expect(choiceIds.size, exercise.id).toBe((exercise.choices ?? []).length);
      for (const acceptedId of exercise.answer.accepted) {
        expect(choiceIds.has(acceptedId), `${exercise.id} accepts missing choice ${acceptedId}`).toBe(true);
      }
    }
  });

  it("balances the visible correct-option position within each subject and phase", () => {
    const groups = new Map<string, number[]>();
    for (const exercise of exercises) {
      if (exercise.answer.kind !== "choice") continue;
      const choices = exercise.choices ?? [];
      expect(choices, exercise.id).toHaveLength(3);
      expect(choices.map((choice) => choice.id), exercise.id).toEqual(["a", "b", "c"]);
      expect(new Set(choices.map((choice) => choice.id)).size, exercise.id).toBe(3);
      expect(new Set(choices.map((choice) => choice.label)).size, exercise.id).toBe(3);
      const key = `${exercise.subject}:${exercise.phase}`;
      const counts = groups.get(key) ?? [0, 0, 0];
      const position = choices.findIndex((choice) => exercise.answer.kind === "choice" && exercise.answer.accepted.includes(choice.id));
      expect(position, exercise.id).toBeGreaterThanOrEqual(0);
      counts[position] = (counts[position] ?? 0) + 1;
      groups.set(key, counts);
    }
    for (const [key, counts] of groups) {
      expect(Math.max(...counts) - Math.min(...counts), key).toBeLessThanOrEqual(1);
    }
  });

  it("gives English learners task-specific hints instead of one generic hint", () => {
    const english = exercises.filter((exercise) => exercise.subject === "english");
    expect(english).toHaveLength(32);
    expect(english.every((exercise) => exercise.hint.trim().length > 0)).toBe(true);
    expect(english.some((exercise) =>
      exercise.hint === "先看懂情境，再找关键词和句子中的关系。"
    )).toBe(false);
  });
});

describe("quest-scoped English direction answers", () => {
  it("accepts the helpful market directions reply rather than the unrelated age statement", () => {
    const exercise = allExercises.find((item) => item.id === "ch1-english-caravan-reply-en5-dialogue-transfer");
    expect(exercise?.answer).toEqual({ kind: "choice", accepted: ["b"] });
    expect(exercise?.choices?.find((choice) => choice.id === "b")?.label)
      .toBe("Yes. Go straight and turn left at the fountain.");
  });
});

describe("second-semester lesson quality", () => {
  const lowerUnits = curriculum.subjects.flatMap(subject => subject.units.filter(unit => unit.volume === "second").map(unit => ({ subject: subject.id, unit })));
  it("provides original source material and open evidence rubrics for every second-semester Chinese objective", () => {
    const ids = lowerUnits.filter(item => item.subject === "chinese").flatMap(item => item.unit.knowledgePoints.map(point => point.id));
    expect(ids).toHaveLength(34);
    for (const objectiveId of ids) {
      const items = exercises.filter(exercise => exercise.objectiveId === objectiveId);
      expect(items).toHaveLength(4);
      expect(items.every(exercise => typeof exercise.contextText === "string" && exercise.contextText.includes("【") && exercise.contextText.length > 35)).toBe(true);
      expect(items.every(exercise => exercise.answer.kind === "text" && exercise.responseRubric?.criteria.some(item => item.id === "evidence"))).toBe(true);
      expect(new Set(items.filter(exercise => exercise.phase !== "review").map(exercise => exercise.contextText)).size, objectiveId).toBe(3);
      const review = items.find(exercise => exercise.phase === "review")!;
      expect(review.prompt).toContain("不看前面的范例");
      expect(review.prompt).toContain("举一个新例子");
      expect(items.every(exercise => exercise.contextText !== undefined && !exercise.contextText.includes("提供了一份新的学习材料"))).toBe(true);
    }
  });

  it("keeps rotation explanations aligned with each point's actual movement", () => {
    const explanation = (objectiveId: string, phase: LearningPhase) =>
      exercises.find((exercise) => exercise.objectiveId === objectiveId && exercise.phase === phase)!.explanation;
    expect(explanation("ma5-u13-kp02", "understand")).toContain("右1、下2");
    expect(explanation("ma5-u13-kp02", "apply")).toContain("右2、上3");
    expect(explanation("ma5-u13-kp02", "transfer")).toContain("右4、上1");
    expect(explanation("ma5-u13-kp02", "review")).toContain("右2、上3");
  });

  it("explains each comparison and trend using the exact data shown to the learner", () => {
    const explanation = (objectiveId: string, phase: LearningPhase) =>
      exercises.find((exercise) => exercise.objectiveId === objectiveId && exercise.phase === phase)!.explanation;
    expect(explanation("ma5-u15-kp03", "understand")).toContain("9-3=6");
    expect(explanation("ma5-u15-kp03", "apply")).toContain("8-2=6");
    expect(explanation("ma5-u15-kp03", "transfer")).toContain("13-7=6");
    expect(explanation("ma5-u15-kp03", "review")).toContain("28-20=8");
    expect(explanation("ma5-u15-kp04", "understand")).toContain("增加3、2、1");
    expect(explanation("ma5-u15-kp04", "apply")).toContain("先下降");
    expect(explanation("ma5-u15-kp04", "transfer")).toContain("没有增长");
    expect(explanation("ma5-u15-kp04", "review")).toContain("整体持续下降");
  });

  it("uses the lighter group when the known defective item is lighter", () => {
    for (const phase of ["apply", "review"] as const) {
      const item = exercises.find((exercise) => exercise.objectiveId === "ma5-u16-kp02" && exercise.phase === phase)!;
      expect(item.explanation).toContain("较轻的一组");
      expect(item.explanation).not.toContain("较重组");
    }
  });

  it("keeps explicit numeric explanation results aligned with accepted answers", () => {
    for (const exercise of exercises.filter((item) => item.subject === "math" && item.answer.kind === "number")) {
      const results = [...exercise.explanation.matchAll(/=\s*(-?\d+(?:\.\d+)?)/g)];
      if (results.length === 0) continue;
      const explainedResult = Number(results[results.length - 1]![1]);
      expect(exercise.answer.accepted, exercise.id).toContain(explainedResult);
    }
  });

  it("uses task-specific self-review criteria for different Chinese response tasks", () => {
    const rubric = (objectiveId: string) => exercises.find((exercise) => exercise.objectiveId === objectiveId)!.responseRubric!;
    expect(rubric("zh5-u9-kp03").criteria.map((item) => item.label).join(" ")).toContain("成长事件");
    expect(rubric("zh5-u9-kp03").criteria.map((item) => item.label).join(" ")).not.toContain("引用材料");
    expect(rubric("zh5-u9-kp04").criteria.map((item) => item.label).join(" ")).toContain("追问");
    expect(rubric("zh5-u11-kp03").criteria.map((item) => item.label).join(" ")).toContain("核对作者");
    expect(rubric("zh5-u16-kp05").criteria.map((item) => item.label).join(" ")).toContain("听众");
    expect(rubric("zh5-u16-kp05").exemplar).toContain("听众需要知道什么");
  });

  it("uses concrete numerical data or spatial models for every second-semester Math objective", () => {
    const ids = lowerUnits.filter(item => item.subject === "math").flatMap(item => item.unit.knowledgePoints.map(point => point.id));
    expect(ids).toHaveLength(42);
    for (const objectiveId of ids) {
      const items = exercises.filter(exercise => exercise.objectiveId === objectiveId);
      expect(items).toHaveLength(4);
      expect(items.every(exercise => typeof exercise.contextText === "string" && exercise.contextText.includes("【") && exercise.prompt.length > 20)).toBe(true);
      expect(items.every(exercise => exercise.answer.kind === "number" || (exercise.answer.kind === "choice" && exercise.choices?.length === 3))).toBe(true);
      expect(new Set(items.map(exercise => exercise.contextText)).size, objectiveId).toBe(4);
      expect(new Set(items.map(exercise => exercise.prompt.replace(/^(观察并理解|把方法用于新情境|独立迁移挑战|延迟复习：先回想方法，再完成)：/, ""))).size, objectiveId).toBe(4);
      expect(items.every(exercise => !exercise.prompt.includes("选择解决策略"))).toBe(true);
    }
  });
});
