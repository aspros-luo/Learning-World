import { describe, expect, it } from "vitest";
import campaign from "../content/campaigns/grade-5-main.json";
import bossPack from "./grade-5-boss.json";
import starterPack from "./grade-5-starter.json";
import curriculum from "../content/curriculum/grade-5.json";
import type { AssessmentDifficulty, Exercise, LearningPhase } from "./types";
import { BOSS_CATALOG, getBossObjectiveIds } from "../battle/system";
import { resolveBossAssessmentPool } from "./boss-assessment";
import { getMinimumResponseCharacters } from "./response-validation";
import { validateQuestionBank } from "./question-bank-validation";

const exercises = bossPack.exercises as Exercise[];
const chapter1 = campaign.chapters.find((item) => item.id === "ch1");
const objectives = [...new Set(chapter1?.quests.flatMap((quest) => quest.activityObjectiveIds ?? []) ?? [])];

describe("Boss prompt and response alignment", () => {
  it("does not ask learners to submit work that the answer control cannot capture", () => {
    for (const exercise of exercises) {
      expect(exercise.prompt, exercise.id).toBe(exercise.prompt.trim());
      expect(exercise.hint, exercise.id).toBeTruthy();
      expect(exercise.explanation, exercise.id).toBeTruthy();
      expect(exercise.prompt, exercise.id).not.toContain("。。");
      expect(exercise.prompt, exercise.id).not.toContain("？。");
      expect(exercise.prompt, exercise.id).not.toContain("！。");
      expect(exercise.prompt, exercise.id).not.toContain("，，");
      expect(exercise.prompt, exercise.id).not.toContain("请写出关键步骤，并用估算、代入或逆向检查验证结果");
      expect(exercise.prompt, exercise.id).not.toContain("请引用至少两处材料信息");
      if (exercise.answer.kind === "text" && !(exercise.answer.accepted?.length)) {
        expect(exercise.responseRubric, exercise.id).toBeDefined();
      }
    }
  });
});

describe("Math Boss answer and feedback alignment", () => {
  it("keeps every numeric Math answer visible in its explanation", () => {
    for (const exercise of [...starterPack.exercises, ...exercises].filter((item) => item.subject === "math" && item.answer.kind === "number")) {
      const explanation = exercise.explanation ?? "";
      const accepted = exercise.answer.kind === "number" ? exercise.answer.accepted : [];
      const explainedResults = [...explanation.matchAll(/=([0-9]+(?:\.[0-9]+)?)/g)].map((match) => Number(match[1]));
      const finalExplainedResult = explainedResults.at(-1);
      const mentionsAcceptedAnswer = accepted.some((value) => {
        if (typeof value === "number" && finalExplainedResult !== undefined && Math.abs(finalExplainedResult - value) < 0.000001) return true;
        const token = String(value);
        let position = explanation.indexOf(token);
        while (position >= 0) {
          const before = explanation[position - 1] ?? "";
          const after = explanation[position + token.length] ?? "";
          if (!/[0-9.]/.test(before) && !/[0-9.]/.test(after)) return true;
          position = explanation.indexOf(token, position + token.length);
        }
        return false;
      });
      expect(mentionsAcceptedAnswer, exercise.id).toBe(true);
    }
    for (const exercise of exercises) {
      if (exercise.answer.kind !== "choice") expect(exercise.choices, exercise.id).toBeUndefined();
    }
  });

  it("keeps trapezoid and composite-area calculations consistent with their story data", () => {
    const trapezoid = exercises.find((exercise) => exercise.id === "ch3-boss-basic-ma5-u6-kp03")!;
    expect(trapezoid.contextText).toContain("上底6米、下底9米、高4米");
    expect(trapezoid.answer).toMatchObject({ kind: "number", accepted: [30] });
    expect(trapezoid.explanation).toContain("(6+9)×4÷2=30");

    const composite = exercises.find((exercise) => exercise.id === "ch3-boss-basic-ma5-u6-kp04")!;
    expect(composite.contextText).toContain("9米×6米的长方形");
    expect(composite.contextText).toContain("底4米、高3米的三角形");
    expect(composite.answer).toMatchObject({ kind: "number", accepted: [60] });
    expect(composite.explanation).toContain("9×6+4×3÷2=54+6=60");
  });

  it("uses the stated fraction and complete calculation in the heritage transfer problem", () => {
    const exercise = exercises.find((item) => item.id === "ch4-boss-advanced-ma5-u8-kp01")!;
    expect(exercise.contextText).toContain("2/5");
    expect(exercise.answer).toMatchObject({ kind: "number", accepted: [48] });
    expect(exercise.explanation).toContain("120×2/5=48");
    expect(exercise.choices).toBeUndefined();
  });

  it("explains the composite flowerbed calculation and does not attach unused choices to a numeric answer", () => {
    const exercise = exercises.find((item) => item.id === "ch4-boss-basic-ma5-u8-kp02")!;
    expect(exercise.answer).toMatchObject({ kind: "number", accepted: [52] });
    expect(exercise.explanation).toContain("8×5+6×4÷2=40+12=52");
    expect(exercise.choices).toBeUndefined();
  });
});

describe("Chapter 1 Boss assessment content", () => {
  it("validates the complete packaged assessment bank before runtime", () => {
    expect(validateQuestionBank(exercises)).toEqual([]);
  });

  it("requires a real response and a complete task-specific reflection rubric for every Boss writing task", () => {
    const open = exercises.filter((exercise) => exercise.responseRubric);
    expect(open).toHaveLength(122);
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

  it("uses the same task-specific self-review criteria for second-semester Boss responses", () => {
    const objectiveIds = new Set(
      curriculum.subjects.find((subject) => subject.id === "chinese")!.units
        .filter((unit) => unit.volume === "second")
        .flatMap((unit) => unit.knowledgePoints.map((point) => point.id)),
    );
    const lessonRubrics = new Map<string, NonNullable<Exercise["responseRubric"]>>();
    for (const exercise of starterPack.exercises as Exercise[]) {
      if (objectiveIds.has(exercise.objectiveId) && exercise.responseRubric) {
        lessonRubrics.set(exercise.objectiveId, exercise.responseRubric);
      }
    }
    const responses = exercises.filter((exercise) =>
      objectiveIds.has(exercise.objectiveId)
      && exercise.answer.kind === "text"
      && !(exercise.answer.accepted?.length),
    );
    expect(responses.length).toBeGreaterThan(0);
    for (const exercise of responses) {
      const lessonRubric = lessonRubrics.get(exercise.objectiveId)!;
      expect(exercise.responseRubric?.criteria, exercise.id).toEqual(lessonRubric.criteria);
      expect(exercise.responseRubric?.exemplar, exercise.id).toBeTruthy();
      expect(exercise.responseRubric?.intro, exercise.id).toBeTruthy();
    }
  });

  it("keeps assessment-only variants separate from the regular learning handbook", () => {
    expect(exercises.filter((exercise) => exercise.id.startsWith("ch1-boss-"))).toHaveLength(48);
    expect(new Set(exercises.map((exercise) => exercise.id)).size).toBe(760);
    expect(exercises.every((exercise) => exercise.assessmentDifficulty === "basic" || exercise.assessmentDifficulty === "advanced")).toBe(true);
  });

  it("uses independent prompts and evidence contexts instead of copying regular exercises", () => {
    const normalizePrompt = (prompt: string) =>
      prompt.replace(/^(观察并理解|把方法用于新情境|独立迁移挑战|延迟复习：先回想方法，再完成)：/, "").trim();
    const starterPromptKeys = new Set(starterPack.exercises.map((exercise) =>
      `${exercise.objectiveId}|${normalizePrompt(exercise.prompt)}`,
    ));
    const starterContextKeys = new Set(starterPack.exercises.map((exercise) =>
      `${exercise.objectiveId}|${exercise.contextText}`,
    ));

    expect(exercises.filter((exercise) =>
      starterPromptKeys.has(`${exercise.objectiveId}|${normalizePrompt(exercise.prompt)}`),
    )).toEqual([]);
    expect(exercises.filter((exercise) =>
      starterContextKeys.has(`${exercise.objectiveId}|${exercise.contextText}`),
    )).toEqual([]);
  });

  it("gives paired basic and advanced assessments distinct prompts and evidence contexts", () => {
    const pairs = new Map<string, Exercise[]>();
    for (const exercise of exercises) {
      const key = `${exercise.id.replace(/-(basic|advanced)-/, "-variant-")}|${exercise.objectiveId}`;
      const group = pairs.get(key) ?? [];
      group.push(exercise);
      pairs.set(key, group);
    }
    const normalizePrompt = (prompt: string) =>
      prompt.replace(/^(守卫者要求你应用本章方法：|守卫者改变了条件，请独立迁移方法：|全年综合挑战：|终极迁移挑战：)/, "").trim();

    for (const group of pairs.values()) {
      const basic = group.find((exercise) => exercise.assessmentDifficulty === "basic");
      const advanced = group.find((exercise) => exercise.assessmentDifficulty === "advanced");
      if (!basic || !advanced) continue;
      expect(advanced.contextText, advanced.id).not.toBe(basic.contextText);
      expect(normalizePrompt(advanced.prompt), advanced.id).not.toBe(normalizePrompt(basic.prompt));
    }
  });

  it("provides two application variants and two independent-transfer variants for every Chapter 1 objective", () => {
    for (const objectiveId of objectives) {
      const variants = exercises.filter((exercise) => exercise.id.startsWith("ch1-boss-") && exercise.objectiveId === objectiveId);
      expect(variants).toHaveLength(4);
      expect(variants.map((exercise) => exercise.assessmentDifficulty).sort()).toEqual(["advanced", "advanced", "basic", "basic"] satisfies AssessmentDifficulty[]);
      expect(variants.find((exercise) => exercise.assessmentDifficulty === "basic")?.phase).toBe("apply" satisfies LearningPhase);
      expect(variants.find((exercise) => exercise.assessmentDifficulty === "advanced")?.phase).toBe("transfer" satisfies LearningPhase);
      expect(new Set(variants.map((exercise) => exercise.context)).size).toBe(4);
    }
  });

  it("uses fresh assessment contexts instead of replaying mainline questions", () => {
    const mainlineIds = new Set(starterPack.exercises.map((exercise) => exercise.id));
    for (const assessment of exercises) {
      expect(mainlineIds.has(assessment.id)).toBe(false);
      const mainlineContexts = starterPack.exercises
        .filter((exercise) => exercise.objectiveId === assessment.objectiveId)
        .map((exercise) => exercise.context);
      expect(mainlineContexts).not.toContain(assessment.context);
    }
  });

  it("covers Chinese, Math, and English in both Boss difficulties", () => {
    for (const difficulty of ["basic", "advanced"] as const) {
      const subjects = new Set(exercises.filter((exercise) => exercise.assessmentDifficulty === difficulty).map((exercise) => exercise.subject));
      expect(subjects).toEqual(new Set(["chinese", "math", "english"]));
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
});


const chapter2 = campaign.chapters.find((item) => item.id === "ch2");
const chapter2Objectives = [...new Set(chapter2?.quests.flatMap((quest) => quest.activityObjectiveIds ?? []) ?? [])];

describe("Chapter 2 Forest Guardian assessment content", () => {
  it("provides a dedicated basic and advanced assessment for every Chapter 2 objective", () => {
    expect(chapter2Objectives).toHaveLength(22);
    const chapter2Exercises = exercises.filter((exercise) => exercise.id.startsWith("ch2-boss-"));
    expect(chapter2Exercises).toHaveLength(88);
    for (const objectiveId of chapter2Objectives) {
      const variants = chapter2Exercises.filter((exercise) => exercise.objectiveId === objectiveId);
      expect(variants, objectiveId).toHaveLength(4);
      expect(variants.filter((exercise) => exercise.assessmentDifficulty === "basic"), objectiveId).toHaveLength(2);
      expect(variants.filter((exercise) => exercise.assessmentDifficulty === "advanced"), objectiveId).toHaveLength(2);
      expect(variants.find((exercise) => exercise.assessmentDifficulty === "basic")?.phase).toBe("apply");
      expect(variants.find((exercise) => exercise.assessmentDifficulty === "advanced")?.phase).toBe("transfer");
      for (const difficulty of ["basic", "advanced"] as const) {
        const family = variants.filter((exercise) => exercise.assessmentDifficulty === difficulty);
        expect(new Set(family.map((exercise) => exercise.context)).size, objectiveId).toBe(2);
        expect(new Set(family.map((exercise) => exercise.prompt)).size, objectiveId).toBe(2);
        expect(new Set(family.map((exercise) => exercise.templateId ?? exercise.id)).size, objectiveId).toBe(1);
      }
      for (const exercise of variants) {
        expect(exercise.context).toMatch(/^forest-warden-/);
        expect(exercise.contextText).toBeTruthy();
        expect(exercise.prompt).toBeTruthy();
        expect(exercise.hint).toBeTruthy();
        expect(exercise.explanation).toBeTruthy();
        expect(exercise.choices).toHaveLength(3);
      }
    }
  });

  it("uses fresh forest contexts rather than replaying course practice", () => {
    const chapter2Exercises = exercises.filter((exercise) => exercise.id.startsWith("ch2-boss-"));
    for (const assessment of chapter2Exercises) {
      const mainlineContexts = starterPack.exercises
        .filter((exercise) => exercise.objectiveId === assessment.objectiveId)
        .map((exercise) => exercise.context);
      expect(mainlineContexts).not.toContain(assessment.context);
    }
  });

  it("covers all three subjects in both forest guardian difficulties", () => {
    for (const difficulty of ["basic", "advanced"] as const) {
      const subjects = new Set(exercises.filter((exercise) => exercise.id.startsWith("ch2-boss-") && exercise.assessmentDifficulty === difficulty).map((exercise) => exercise.subject));
      expect(subjects).toEqual(new Set(["chinese", "math", "english"]));
    }
  });
});


const chapter3 = campaign.chapters.find((item) => item.id === "ch3");
const chapter3Objectives = [...new Set(chapter3?.quests.flatMap((quest) => quest.activityObjectiveIds ?? []) ?? [])];

describe("Chapter 3 City Colossus assessment content", () => {
  it("provides a dedicated basic and advanced assessment for all 14 city objectives", () => {
    expect(chapter3Objectives).toHaveLength(14);
    const chapter3Exercises = exercises.filter((exercise) => exercise.id.startsWith("ch3-boss-"));
    expect(chapter3Exercises).toHaveLength(56);
    for (const objectiveId of chapter3Objectives) {
      const variants = chapter3Exercises.filter((exercise) => exercise.objectiveId === objectiveId);
      expect(variants, objectiveId).toHaveLength(4);
      expect(variants.filter((exercise) => exercise.assessmentDifficulty === "basic"), objectiveId).toHaveLength(2);
      expect(variants.filter((exercise) => exercise.assessmentDifficulty === "advanced"), objectiveId).toHaveLength(2);
      expect(variants.find((exercise) => exercise.assessmentDifficulty === "basic")?.phase).toBe("apply");
      expect(variants.find((exercise) => exercise.assessmentDifficulty === "advanced")?.phase).toBe("transfer");
      for (const difficulty of ["basic", "advanced"] as const) {
        const family = variants.filter((exercise) => exercise.assessmentDifficulty === difficulty);
        expect(new Set(family.map((exercise) => exercise.context)), objectiveId).toHaveLength(2);
        expect(new Set(family.map((exercise) => exercise.prompt)), objectiveId).toHaveLength(2);
        expect(new Set(family.map((exercise) => exercise.templateId ?? exercise.id)), objectiveId).toHaveLength(1);
      }
      for (const exercise of variants) {
        expect(exercise.context).toMatch(/^city-colossus-/);
        expect(exercise.contextText).toBeTruthy();
        expect(exercise.prompt).toBeTruthy();
        expect(exercise.hint).toBeTruthy();
        expect(exercise.explanation).toBeTruthy();
        if (exercise.answer.kind === "choice") {
          expect(exercise.choices).toHaveLength(3);
          const ids = new Set((exercise.choices ?? []).map((choice) => choice.id));
          expect(exercise.answer.accepted.every((id) => ids.has(id))).toBe(true);
        } else {
          expect(exercise.answer.kind).toBe("number");
          expect(exercise.answer.accepted.length).toBeGreaterThan(0);
        }
      }
    }
  });

  it("uses fresh city assessment contexts instead of replaying handbook practice", () => {
    const cityExercises = exercises.filter((exercise) => exercise.id.startsWith("ch3-boss-"));
    for (const assessment of cityExercises) {
      const mainlineContexts = starterPack.exercises
        .filter((exercise) => exercise.objectiveId === assessment.objectiveId)
        .map((exercise) => exercise.context);
      expect(mainlineContexts).not.toContain(assessment.context);
    }
  });

  it("covers Chinese, Math, and English in both city colossus difficulties", () => {
    for (const difficulty of ["basic", "advanced"] as const) {
      const subjects = new Set(exercises
        .filter((exercise) => exercise.id.startsWith("ch3-boss-") && exercise.assessmentDifficulty === difficulty)
        .map((exercise) => exercise.subject));
      expect(subjects).toEqual(new Set(["chinese", "math", "english"]));
    }
  });
});


const chapter4 = campaign.chapters.find((item) => item.id === "ch4")!;
const chapter4Objectives = [...new Set(chapter4.quests.flatMap((quest) => quest.activityObjectiveIds ?? []))];

describe("Chapter 4 Echo Keeper assessment content", () => {
  it("provides a dedicated basic and advanced assessment for all 22 heritage objectives", () => {
    expect(chapter4Objectives).toHaveLength(22);
    const items = exercises.filter((exercise) => exercise.id.startsWith("ch4-boss-"));
    expect(items).toHaveLength(88);
    for (const objectiveId of chapter4Objectives) {
      const variants = items.filter((exercise) => exercise.objectiveId === objectiveId);
      expect(variants).toHaveLength(4);
      expect(variants.filter((exercise) => exercise.assessmentDifficulty === "basic")).toHaveLength(2);
      expect(variants.filter((exercise) => exercise.assessmentDifficulty === "advanced")).toHaveLength(2);
      expect(variants.map((exercise) => exercise.assessmentDifficulty).sort()).toEqual(["advanced", "advanced", "basic", "basic"]);
      expect(variants.find((exercise) => exercise.assessmentDifficulty === "basic")?.phase).toBe("apply");
      expect(variants.find((exercise) => exercise.assessmentDifficulty === "advanced")?.phase).toBe("transfer");
      for (const difficulty of ["basic", "advanced"] as const) {
        const family = variants.filter((exercise) => exercise.assessmentDifficulty === difficulty);
        expect(new Set(family.map((exercise) => exercise.context)).size).toBe(2);
        expect(new Set(family.map((exercise) => exercise.prompt)).size).toBe(2);
        expect(new Set(family.map((exercise) => exercise.templateId ?? exercise.id)).size).toBe(1);
      }
      expect(variants.every((exercise) => exercise.context.startsWith("echo-keeper-"))).toBe(true);
    }
  });

  it("balances correct answer positions across the alternate Chapter 4 choice questions", () => {
    const variants = exercises.filter((exercise) =>
      exercise.id.startsWith("ch4-boss-") && exercise.id.endsWith("-v2") && exercise.answer.kind === "choice",
    );
    const counts = ["a", "b", "c"].map((choiceId) =>
      variants.filter((exercise) => exercise.answer.kind === "choice" && exercise.answer.accepted.includes(choiceId)).length,
    );
    expect(Math.max(...counts) - Math.min(...counts)).toBeLessThanOrEqual(1);
  });

  it("keeps corrected heritage explanations aligned with their actual task evidence", () => {
    const expectedExplanationFragments: Record<string, string> = {
      "ch4-boss-basic-zh5-u4-kp01": "遗民对故国的牵挂",
      "ch4-boss-basic-zh5-u4-kp02": "繁华街市与远处烽烟并置",
      "ch4-boss-basic-zh5-u4-kp04": "家书中的牵挂、档案记录的历史",
      "ch4-boss-basic-zh5-u7-kp01": "石阶旁的一盏孤灯",
      "ch4-boss-basic-zh5-u7-kp03": "落叶随溪水移动",
      "ch4-boss-basic-zh5-u8-kp01": "心到",
      "ch4-boss-advanced-zh5-u8-kp01": "心到、眼到、口到",
      "ch4-boss-basic-ma5-u1-kp02": "左列3层、右列1层",
      "ch4-boss-basic-ma5-u8-kp01": "18/30表示选择步行上学的18名学生",
      "ch4-boss-basic-ma5-practice-kp02": "10+1=11棵树",
      "ch4-boss-advanced-ma5-practice-kp02": "15+1=16个端点位置",
      "ch4-boss-basic-en5-instruction-comprehension": "经过旧桥",
      "ch4-boss-advanced-en5-instruction-comprehension": "在喷泉处左转",
    };
    for (const [id, fragment] of Object.entries(expectedExplanationFragments)) {
      const exercise = exercises.find((item) => item.id === id);
      expect(exercise?.explanation, id).toContain(fragment);
    }
  });

  it("keeps English answer feedback consistent with the assessment's location prompt", () => {
    const exercise = exercises.find((item) => item.id === "ch4-boss-basic-en5-sentence-building")!;
    expect(exercise.contextText).toContain("stone bridge");
    expect(exercise.answer).toMatchObject({
      kind: "text",
      accepted: ["The caravan is beside the stone bridge.", "The caravan is by the stone bridge."],
    });
    expect(exercise.hint).toContain("beside");
    expect(exercise.explanation).toContain("beside the stone bridge");
    expect(exercise.hint).not.toContain("old tree");
    expect(exercise.explanation).not.toContain("old tree");
  });

  it("uses new heritage assessment contexts rather than replaying handbook contexts", () => {
    for (const assessment of exercises.filter((exercise) => exercise.id.startsWith("ch4-boss-"))) {
      const mainlineContexts = starterPack.exercises
        .filter((exercise) => exercise.objectiveId === assessment.objectiveId)
        .map((exercise) => exercise.context);
      expect(mainlineContexts).not.toContain(assessment.context);
      expect(assessment.context).toMatch(/^echo-keeper-(basic|advanced)-/);
    }
  });
});

const finalObjectiveIds = [...new Set(campaign.chapters.flatMap((chapter) =>
  chapter.quests.flatMap((quest) => quest.activityObjectiveIds ?? []),
))];

describe("Grade 5 final guardian assessment content", () => {
  it("provides a dedicated final assessment entry for all 150 yearly objectives", () => {
    expect(finalObjectiveIds).toHaveLength(150);
    const items = exercises.filter((exercise) => exercise.id.startsWith("grade5-final-boss-"));
    expect(items).toHaveLength(300);
    for (const objectiveId of finalObjectiveIds) {
      const variants = items.filter((exercise) => exercise.objectiveId === objectiveId);
      expect(variants).toHaveLength(2);
      expect(variants.map((exercise) => exercise.assessmentDifficulty).sort()).toEqual(["advanced", "basic"]);
      expect(variants.find((exercise) => exercise.assessmentDifficulty === "basic")?.phase).toBe("apply");
      expect(variants.find((exercise) => exercise.assessmentDifficulty === "advanced")?.phase).toBe("transfer");
      expect(new Set(variants.map((exercise) => exercise.context)).size).toBe(2);
      expect(variants.every((exercise) => /^year-guardian-(basic|advanced)-/.test(exercise.context))).toBe(true);
    }
  });

  it("resolves the full-year Boss to its dedicated pool instead of course practice", () => {
    for (const bossId of ["grade5-final-guardian", "grade5-final-guardian-advanced"]) {
      const boss = BOSS_CATALOG.find((item) => item.id === bossId)!;
      const objectiveIds = getBossObjectiveIds(bossId);
      expect(objectiveIds).toHaveLength(150);
      const pool = resolveBossAssessmentPool(boss, objectiveIds, starterPack.exercises as Exercise[], exercises);
      expect(pool.usesDedicatedPool).toBe(true);
      expect(pool.exercises.some((exercise) => exercise.id.startsWith("grade5-final-boss-"))).toBe(true);
      expect(pool.exercises.every((exercise) => !!exercise.assessmentPoolId)).toBe(true);
      for (const objectiveId of objectiveIds) {
        expect(pool.exercises.some((exercise) =>
          exercise.objectiveId === objectiveId
          && exercise.assessmentDifficulty === boss.difficulty
          && exercise.phase === boss.requiredPhase,
        )).toBe(true);
      }
    }
  });
});

describe("Second-semester chapter Boss assessments", () => {
  it("provides two authored variants per objective and difficulty for Chapters 6 and 7", () => {
    for (const chapterId of ["ch6", "ch7"]) {
      const chapterObjectives = [...new Set(campaign.chapters.find(chapter => chapter.id === chapterId)!.quests.flatMap(quest => quest.activityObjectiveIds ?? []))];
      const items = exercises.filter(exercise => exercise.id.startsWith(`${chapterId}-boss-`));
      const expectedPerObjective = chapterId === "ch6" || chapterId === "ch7" ? 4 : 2;
      expect(items).toHaveLength(chapterObjectives.length * expectedPerObjective);
      for (const objectiveId of chapterObjectives) {
        const variants = items.filter(exercise => exercise.objectiveId === objectiveId);
        expect(variants).toHaveLength(expectedPerObjective);
        for (const difficulty of ["basic", "advanced"] as const) {
          const family = variants.filter(exercise => exercise.assessmentDifficulty === difficulty);
          expect(family).toHaveLength(chapterId === "ch6" || chapterId === "ch7" ? 2 : 1);
          expect(new Set(family.map(exercise => exercise.context)).size).toBe(family.length);
          if (chapterId === "ch6" || chapterId === "ch7") {
            expect(new Set(family.map(exercise => exercise.prompt)).size).toBe(2);
            expect(new Set(family.map(exercise => exercise.templateId ?? exercise.id)).size).toBe(1);
          }
        }
        expect(variants.find(exercise => exercise.assessmentDifficulty === "basic")?.phase).toBe("apply");
        expect(variants.find(exercise => exercise.assessmentDifficulty === "advanced")?.phase).toBe("transfer");
      }
      for (const bossId of [chapterId === "ch6" ? "ch6-archive-sentinel" : "ch7-workshop-core",
        chapterId === "ch6" ? "ch6-archive-sentinel-advanced" : "ch7-workshop-core-advanced"]) {
        const boss = BOSS_CATALOG.find(item => item.id === bossId)!;
        const ids = getBossObjectiveIds(bossId);
        expect(ids).toHaveLength(chapterObjectives.length);
        const pool = resolveBossAssessmentPool(boss, ids, starterPack.exercises as Exercise[], exercises);
        expect(pool.usesDedicatedPool).toBe(true);
        expect(pool.exercises).toHaveLength(chapterObjectives.length * expectedPerObjective);
        const selected = pool.exercises.filter(exercise =>
          exercise.assessmentDifficulty === boss.difficulty && exercise.phase === boss.requiredPhase,
        );
        expect(selected).toHaveLength(chapterObjectives.length * 2);
        expect(new Set(selected.map(exercise => exercise.objectiveId))).toEqual(new Set(chapterObjectives));
      }
    }
  });
});

describe("Chapter 7 Workshop Core numeric feedback alignment", () => {
  it("keeps water-displacement units and the accepted volume consistent", () => {
    const exercise = exercises.find(item => item.id === "ch7-boss-basic-ma5-u11-kp07-v2")!;
    expect(exercise.answer).toMatchObject({ kind: "number", accepted: [75] });
    expect(exercise.explanation).toContain("320−245=75");
    expect(exercise.explanation).toContain("75立方厘米");
  });
});

describe("Chapter 6 Archive Sentinel answer alignment", () => {
  it("balances correct answer positions in the alternate Chapter 6 and 7 choice questions", () => {
    for (const chapterId of ["ch6", "ch7"]) {
      const variants = exercises.filter(exercise =>
        exercise.id.startsWith(`${chapterId}-boss-`) && exercise.id.endsWith("-v2") && exercise.answer.kind === "choice",
      );
      const counts = ["a", "b", "c"].map(choiceId =>
        variants.filter(exercise => exercise.answer.kind === "choice" && exercise.answer.accepted.includes(choiceId)).length,
      );
      expect(Math.max(...counts) - Math.min(...counts)).toBeLessThanOrEqual(1);
    }
  });

  it("keeps three-view reconstruction feedback aligned with the accepted model", () => {
    const exercise = exercises.find(item => item.id === "ch6-boss-advanced-ma5-u9-kp02")!;
    expect(exercise.answer).toMatchObject({ kind: "choice", accepted: ["b"] });
    expect(exercise.explanation).toContain("选项B");
    expect(exercise.explanation).toContain("三个视图都符合");
  });

  it("checks whether the stated integers actually satisfy both divisibility conditions", () => {
    const basic = exercises.find(item => item.id === "ch6-boss-basic-ma5-u10-kp02")!;
    expect(basic.answer).toMatchObject({ kind: "choice", accepted: ["a"] });
    expect(basic.choices?.find(choice => choice.id === "a")?.label).toContain("个位是5");
    expect(basic.explanation).toContain("不能同时被2和5整除");

    const advanced = exercises.find(item => item.id === "ch6-boss-advanced-ma5-u10-kp02")!;
    expect(advanced.answer).toMatchObject({ kind: "choice", accepted: ["a"] });
    expect(advanced.choices?.find(choice => choice.id === "a")?.label).toContain("个位是2");
    expect(advanced.explanation).toContain("不能同时被2和5整除");
  });
});

describe("Chapter 5 Signal Sentinel assessment content", () => {
  it("provides two authored contexts for every objective at both difficulties", () => {
    const ids = [...new Set(campaign.chapters.find(ch => ch.id === "ch5")!.quests.flatMap(q => q.activityObjectiveIds ?? []))];
    const items = exercises.filter(e => e.id.startsWith("ch5-boss-"));
    expect(ids).toHaveLength(7);
    expect(items).toHaveLength(ids.length * 4);
    for (const id of ids) {
      const variants = items.filter(e => e.objectiveId === id);
      expect(variants).toHaveLength(4);
      for (const difficulty of ["basic", "advanced"] as const) {
        const family = variants.filter(e => e.assessmentDifficulty === difficulty);
        expect(family).toHaveLength(2);
        expect(new Set(family.map(e => e.context)).size).toBe(2);
        expect(new Set(family.map(e => e.prompt)).size).toBe(2);
        expect(new Set(family.map(e => e.templateId ?? e.id)).size).toBe(1);
        expect(family.every(e => e.context.startsWith("signal-sentinel-"))).toBe(true);
      }
      expect(variants.find(e => e.assessmentDifficulty === "basic")?.phase).toBe("apply");
      expect(variants.find(e => e.assessmentDifficulty === "advanced")?.phase).toBe("transfer");
    }
  });

  it("balances correct answer positions across alternate Signal Sentinel questions", () => {
    const variants = exercises.filter(e => e.id.startsWith("ch5-boss-") && e.id.endsWith("-v2"));
    const counts = ["a", "b", "c"].map(id =>
      variants.filter(e => e.answer.kind === "choice" && e.answer.accepted.includes(id)).length,
    );
    expect(Math.max(...counts) - Math.min(...counts)).toBeLessThanOrEqual(1);
  });
});
