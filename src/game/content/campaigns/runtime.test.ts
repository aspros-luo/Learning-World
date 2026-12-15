import { describe, expect, it } from "vitest";
import {
  activateChapter, briefCampaign, collectCampaignClue, completeQuest, getCampaignChapterTitle, getCampaignClue, getCampaignClues, getCampaignQuests, getCampaignQuestsForChapter, getQuestObjectiveIds, initialCampaignProgress, isChapterComplete, isChapterUnlocked, markCampaignBridgeCrossed,
  isCampaignClueAvailable, isFirstChapterComplete, isQuestActivityComplete, isQuestAvailable, startQuest, completeFinalTrial,
} from "./runtime";
import type { Exercise, ObjectiveProgress } from "../../learning/types";
import starterPack from "../../learning/grade-5-starter.json";
import curriculum from "../curriculum/grade-5.json";
import campaignData from "./grade-5-main.json";

const starterExercises = starterPack.exercises as unknown as Exercise[];

const ready = (objectiveId: string): ObjectiveProgress => ({
  objectiveId, subject: "math", status: "learning", attempts: 1, correctAttempts: 1,
  successfulPhases: ["understand"], distinctContexts: ["first"], intervalDays: 1,
  easeFactor: 2.5, dueAt: Date.now() + 86400000, lastAttemptAt: Date.now(), masteredAt: null,
});

const readyProgress = { ...initialCampaignProgress, crossedBridge: true, lighthouseBriefed: true };

describe("campaign runtime", () => {
  it("loads the first chapter's subject quests from campaign content", () => {
    expect(getCampaignQuests().map((quest) => quest.id)).toEqual([
      "ch1-chinese-observation", "ch1-math-number-tools", "ch1-english-first-contact",
    ]);
  });

  it("maps every first-chapter activity objective to at least one starter exercise", () => {
    const exerciseObjectives = new Set(starterExercises.map((exercise) => exercise.objectiveId));
    for (const quest of getCampaignQuests()) {
      for (const objectiveId of getQuestObjectiveIds(quest)) expect(exerciseObjectives.has(objectiveId)).toBe(true);
    }
  });

  it("keeps starter exercise identifiers and choice answers internally valid", () => {
    const exerciseIds = starterExercises.map((exercise) => exercise.id);
    expect(new Set(exerciseIds).size).toBe(exerciseIds.length);
    for (const exercise of starterExercises) {
      if (exercise.answer.kind !== "choice") continue;
      expect(exercise.choices?.length).toBeGreaterThan(1);
      expect(exercise.answer.accepted.length).toBeGreaterThan(0);
      for (const answerId of exercise.answer.accepted) {
        expect(exercise.choices?.some((choice) => choice.id === answerId)).toBe(true);
      }
    }
  });

  it("maps every chapter-two source objective to four contextual learning phases", () => {
    const chapterQuests = campaignData.chapters.find((chapter) => chapter.id === "ch2")?.quests.filter((quest) => quest.subject !== "integrated") ?? [];
    expect(chapterQuests.map((quest) => quest.id)).toEqual([
      "ch2-chinese-reading", "ch2-math-patterns", "ch2-english-world",
    ]);
    const curriculumObjectiveIds = new Set(curriculum.subjects.flatMap((subject) => [
      ...subject.units.flatMap((unit) => unit.knowledgePoints.map((point) => point.id)),
      ...(subject.languageObjectives ?? []).map((objective) => objective.id),
    ]));
    for (const quest of chapterQuests) {
      expect(quest.contentStatus).toBe("draft");
      const sourceObjectiveIds = [...(quest.sourceKnowledgePointIds ?? []), ...(quest.sourceLanguageObjectiveIds ?? [])];
      const activityObjectiveIds = quest.activityObjectiveIds ?? [];
      expect(sourceObjectiveIds.length).toBeGreaterThan(0);
      expect(activityObjectiveIds.length).toBeGreaterThan(0);
      expect(activityObjectiveIds.every((id) => sourceObjectiveIds.includes(id))).toBe(true);
      for (const objectiveId of sourceObjectiveIds) {
        expect(curriculumObjectiveIds.has(objectiveId)).toBe(true);
        const exercises = starterExercises.filter((exercise) => exercise.objectiveId === objectiveId);
        expect(exercises.every((exercise) => exercise.subject === quest.subject)).toBe(true);
        expect(new Set(exercises.map((exercise) => exercise.phase))).toEqual(
          new Set(["understand", "apply", "transfer", "review"]),
        );
        expect(new Set(exercises.map((exercise) => exercise.context)).size).toBe(4);
      }
    }
  });

  it("requires understanding evidence for every forest quest objective before story completion", () => {
    for (const quest of getCampaignQuestsForChapter("ch2")) {
      const objectiveIds = getQuestObjectiveIds(quest);
      const evidence = Object.fromEntries(objectiveIds.map((id) => [id, ready(id)]));
      expect(isQuestActivityComplete(quest, evidence)).toBe(true);
      const missingOne = { ...evidence };
      delete missingOne[objectiveIds[0]!];
      expect(isQuestActivityComplete(quest, missingOne)).toBe(false);
    }
  });

  it("does not require every curriculum source point to finish a chapter-two story commission", () => {
    const mathQuest = getCampaignQuestsForChapter("ch2").find((quest) => quest.id === "ch2-math-patterns")!;
    expect(mathQuest.sourceKnowledgePointIds).toHaveLength(11);
    expect(getQuestObjectiveIds(mathQuest)).toEqual(["ma5-u5-kp01"]);
    expect(isQuestActivityComplete(mathQuest, { "ma5-u5-kp01": ready("ma5-u5-kp01") })).toBe(true);
  });

  it("balances correct answer positions across all three subjects", () => {
    for (const subject of ["chinese", "math", "english"] as const) {
      const positions = starterExercises
        .filter((exercise) => exercise.subject === subject && exercise.choices)
        .map((exercise) => {
          const accepted = exercise.answer.kind === "choice" ? exercise.answer.accepted : [];
          return exercise.choices!.findIndex((choice) => accepted.includes(choice.id));
        });
      expect(new Set(positions)).toEqual(new Set([0, 1, 2]));
    }
  });

  it("requires each learner to cross the bridge and accept the briefing before clue collection", () => {
    const crossed = markCampaignBridgeCrossed(initialCampaignProgress);
    expect(crossed.crossedBridge).toBe(true);
    expect(crossed.lighthouseBriefed).toBe(false);
    expect(isCampaignClueAvailable(crossed, "village-observation")).toBe(false);
    expect(briefCampaign(initialCampaignProgress)).toBe(initialCampaignProgress);
    const briefed = briefCampaign(crossed);
    expect(briefed.crossedBridge).toBe(true);
    expect(briefed.lighthouseBriefed).toBe(true);
    expect(isCampaignClueAvailable(briefed, "village-observation")).toBe(true);
    expect(isCampaignClueAvailable(initialCampaignProgress, "village-observation")).toBe(false);
  });

  it("unlocks chapter-two spatial clues only after their prior commission", () => {
    const forest = {
      ...readyProgress,
      activeChapterId: "ch2",
      completedQuestIds: ["ch1-chinese-observation", "ch1-math-number-tools", "ch1-english-first-contact", "ch2-chinese-reading"],
    };
    expect(isCampaignClueAvailable(forest, "forest-pattern-observation")).toBe(true);
    const recorded = collectCampaignClue(forest, "forest-pattern-observation");
    expect(recorded.collectedClueIds).toContain("forest-pattern-observation");
    expect(isQuestAvailable(recorded, "ch2-math-patterns")).toBe(true);
    expect(isCampaignClueAvailable(recorded, "forest-pattern-observation")).toBe(false);
    expect(isCampaignClueAvailable({ ...forest, activeChapterId: "ch1" }, "forest-pattern-observation")).toBe(false);
  });

  it("loads clue prerequisites from campaign content", () => {
    expect(getCampaignClues().map((clue) => clue.id)).toEqual(["village-observation", "supply-manifest", "distant-message", "forest-pattern-observation"]);
    expect(getCampaignClue("supply-manifest")?.requiredCompletedQuestIds).toEqual(["ch1-chinese-observation"]);
    expect(isCampaignClueAvailable(initialCampaignProgress, "village-observation")).toBe(false);
    expect(isCampaignClueAvailable(readyProgress, "village-observation")).toBe(true);
    expect(isCampaignClueAvailable(initialCampaignProgress, "supply-manifest")).toBe(false);
    expect(isCampaignClueAvailable(initialCampaignProgress, "unknown-clue")).toBe(false);
  });
  it("does not request a clue whose dependent commission is already complete", () => {
    const completed = { ...readyProgress, completedQuestIds: ["ch1-chinese-observation"] };
    expect(isCampaignClueAvailable(completed, "village-observation")).toBe(false);
    expect(collectCampaignClue(completed, "village-observation")).toBe(completed);
  });
  it("keeps campaign clue and quest references internally consistent", () => {
    for (const quest of getCampaignQuests()) {
      for (const clueId of quest.requiredClueIds ?? []) expect(getCampaignClue(clueId)).toBeDefined();
    }
    for (const clue of getCampaignClues()) {
      const chapterId = clue.chapterId ?? "ch1";
      for (const questId of clue.requiredCompletedQuestIds) {
        expect(getCampaignQuestsForChapter(chapterId).some((quest) => quest.id === questId)).toBe(true);
      }
    }
  });
  it("records an exploration clue once and keeps the operation idempotent", () => {
    const first = collectCampaignClue(readyProgress, "village-observation");
    const second = collectCampaignClue(first, "village-observation");
    expect(first.collectedClueIds).toEqual(["village-observation"]);
    expect(second).toBe(first);
  });
  it("unlocks commissions in story order and prevents skipping prerequisites", () => {
    const [chinese, math, english] = getCampaignQuests();
    expect(isQuestAvailable(initialCampaignProgress, chinese!.id)).toBe(false);
    const observed = collectCampaignClue(readyProgress, "village-observation");
    expect(isQuestAvailable(observed, chinese!.id)).toBe(true);
    expect(isQuestAvailable(initialCampaignProgress, math!.id)).toBe(false);
    let progress = startQuest(observed, chinese!.id);
    progress = completeQuest(progress, chinese!.id);
    expect(isQuestAvailable(progress, math!.id)).toBe(false);
    progress = collectCampaignClue(progress, "supply-manifest");
    expect(isQuestAvailable(progress, math!.id)).toBe(true);
    expect(isQuestAvailable(progress, english!.id)).toBe(false);
    progress = startQuest(progress, math!.id);
    progress = completeQuest(progress, math!.id);
    expect(isQuestAvailable(progress, english!.id)).toBe(false);
    progress = collectCampaignClue(progress, "distant-message");
    expect(isQuestAvailable(progress, english!.id)).toBe(true);
  });

  it("preserves collected exploration clues when completing a quest", () => {
    const observed = collectCampaignClue(readyProgress, "village-observation");
    const started = startQuest(observed, "ch1-chinese-observation");
    const completed = completeQuest(started, "ch1-chinese-observation");
    expect(completed.activeQuestId).toBeNull();
    expect(completed.completedQuestIds).toContain("ch1-chinese-observation");
    expect(completed.collectedClueIds).toEqual(["village-observation"]);
    expect(isCampaignClueAvailable(completed, "supply-manifest")).toBe(true);
  });

  it("starts only an available quest and does not restart completed quests", () => {
    const observed = collectCampaignClue(readyProgress, "village-observation");
    const first = startQuest(observed, "ch1-chinese-observation");
    expect(first.activeQuestId).toBe("ch1-chinese-observation");
    const completed = completeQuest(first, "ch1-chinese-observation");
    const supplied = collectCampaignClue(completed, "supply-manifest");
    const started = startQuest(supplied, "ch1-math-number-tools");
    expect(started.activeQuestId).toBe("ch1-math-number-tools");
    const mathCompleted = completeQuest(started, "ch1-math-number-tools");
    expect(startQuest(mathCompleted, "ch1-math-number-tools")).toBe(mathCompleted);
  });

  it("requires an understand activity for every objective, not mastery", () => {
    const english = getCampaignQuests().find((quest) => quest.id === "ch1-english-first-contact")!;
    const ids = getQuestObjectiveIds(english);
    expect(ids).toHaveLength(2);
    expect(isQuestActivityComplete(english, { [ids[0]!]: ready(ids[0]!) })).toBe(false);
    expect(isQuestActivityComplete(english, {
      [ids[0]!]: ready(ids[0]!), [ids[1]!]: ready(ids[1]!),
    })).toBe(true);
  });

  it("unlocks chapter two only after every chapter-one commission and preserves chapter selection", () => {
    expect(isChapterUnlocked(initialCampaignProgress, "ch2")).toBe(false);
    const completed = {
      ...readyProgress,
      completedQuestIds: ["ch1-chinese-observation", "ch1-math-number-tools", "ch1-english-first-contact"],
    };
    expect(isChapterComplete(completed, "ch1")).toBe(true);
    expect(isChapterUnlocked(completed, "ch2")).toBe(true);
    const activated = activateChapter(completed, "ch2");
    expect(activated.activeChapterId).toBe("ch2");
    expect(getCampaignChapterTitle("ch2")).toContain("知识森林");
    expect(getCampaignQuestsForChapter("ch2").map((quest) => quest.id)).toEqual([
      "ch2-chinese-reading", "ch2-math-patterns", "ch2-english-world",
    ]);
    expect(isQuestAvailable(activated, "ch2-chinese-reading")).toBe(true);
    expect(isQuestAvailable(activated, "ch2-math-patterns")).toBe(false);
    expect(activateChapter(initialCampaignProgress, "ch2")).toBe(initialCampaignProgress);
  });

  it("unlocks forest commissions in order and keeps them isolated from village clue requirements", () => {
    const activated = activateChapter({
      ...readyProgress,
      completedQuestIds: ["ch1-chinese-observation", "ch1-math-number-tools", "ch1-english-first-contact"],
    }, "ch2");
    let progress = startQuest(activated, "ch2-chinese-reading");
    progress = completeQuest(progress, "ch2-chinese-reading");
    expect(isQuestAvailable(progress, "ch2-math-patterns")).toBe(false);
    progress = collectCampaignClue(progress, "forest-pattern-observation");
    expect(isQuestAvailable(progress, "ch2-math-patterns")).toBe(true);
    progress = startQuest(progress, "ch2-math-patterns");
    progress = completeQuest(progress, "ch2-math-patterns");
    expect(isQuestAvailable(progress, "ch2-english-world")).toBe(true);
    progress = startQuest(progress, "ch2-english-world");
    progress = completeQuest(progress, "ch2-english-world");
    expect(isChapterComplete(progress, "ch2")).toBe(true);
  });

  it("completes the first chapter only after every subject quest is completed", () => {
    let progress = collectCampaignClue(readyProgress, "village-observation");
    for (const [index, quest] of getCampaignQuests().entries()) {
      if (index === 1) progress = collectCampaignClue(progress, "supply-manifest");
      if (index === 2) progress = collectCampaignClue(progress, "distant-message");
      progress = startQuest(progress, quest.id);
      progress = completeQuest(progress, quest.id);
    }
    expect(isFirstChapterComplete(progress)).toBe(true);
  });
  it("unlocks the city chapter only after the forest and routes its blueprint clue before math", () => {
    const forestComplete = {
      ...readyProgress,
      activeChapterId: "ch2",
      completedQuestIds: [
        "ch1-chinese-observation", "ch1-math-number-tools", "ch1-english-first-contact",
        "ch2-chinese-reading", "ch2-math-patterns", "ch2-english-world",
      ],
    };
    expect(isChapterUnlocked(forestComplete, "ch3")).toBe(true);
    const city = activateChapter(forestComplete, "ch3");
    expect(city.activeChapterId).toBe("ch3");
    expect(isQuestAvailable(city, "ch3-chinese-expression")).toBe(true);
    let progress = startQuest(city, "ch3-chinese-expression");
    progress = completeQuest(progress, "ch3-chinese-expression");
    expect(isCampaignClueAvailable(progress, "city-blueprint-observation")).toBe(true);
    expect(isQuestAvailable(progress, "ch3-math-modeling")).toBe(false);
    progress = collectCampaignClue(progress, "city-blueprint-observation");
    expect(isQuestAvailable(progress, "ch3-math-modeling")).toBe(true);
    progress = startQuest(progress, "ch3-math-modeling");
    progress = completeQuest(progress, "ch3-math-modeling");
    expect(isQuestAvailable(progress, "ch3-english-cooperation")).toBe(true);
    progress = startQuest(progress, "ch3-english-cooperation");
    progress = completeQuest(progress, "ch3-english-cooperation");
    expect(isChapterComplete(progress, "ch3")).toBe(true);
    expect(isChapterUnlocked(progress, "ch4")).toBe(true);
  });

  it("provides four distinct learning phases for every chapter-three source objective", () => {
    const cityQuests = getCampaignQuestsForChapter("ch3");
    const exerciseIds = new Set(starterExercises.map((exercise) => exercise.objectiveId));
    const sourceObjectiveIds = cityQuests.flatMap((quest) => [
      ...(quest.sourceKnowledgePointIds ?? []),
      ...(quest.sourceLanguageObjectiveIds ?? []),
    ]);
    const activityObjectiveIds = cityQuests.flatMap((quest) => getQuestObjectiveIds(quest));
    expect(new Set(sourceObjectiveIds).size).toBe(15);
    expect(activityObjectiveIds.every((id) => sourceObjectiveIds.includes(id))).toBe(true);
    for (const objectiveId of sourceObjectiveIds) {
        const exercises = starterExercises.filter((exercise) => exercise.objectiveId === objectiveId);
        expect(exerciseIds.has(objectiveId), objectiveId).toBe(true);
        expect(exercises.map((exercise) => exercise.phase).sort()).toEqual(["apply", "review", "transfer", "understand"]);
        expect(new Set(exercises.map((exercise) => exercise.context)).size).toBe(4);
      }
    }
    expect(activityObjectiveIds).toHaveLength(5);
  });

  it("unlocks the heritage chapter after the city and gates math behind the inscription", () => {
    const cityComplete = {
      ...readyProgress,
      activeChapterId: "ch3",
      completedQuestIds: [
        "ch1-chinese-observation", "ch1-math-number-tools", "ch1-english-first-contact",
        "ch2-chinese-reading", "ch2-math-patterns", "ch2-english-world",
        "ch3-chinese-expression", "ch3-math-modeling", "ch3-english-cooperation",
      ],
    };
    expect(isChapterUnlocked(cityComplete, "ch4")).toBe(true);
    const heritage = activateChapter(cityComplete, "ch4");
    expect(isQuestAvailable(heritage, "ch4-poetry-academy")).toBe(true);
    let progress = startQuest(heritage, "ch4-poetry-academy");
    progress = completeQuest(progress, "ch4-poetry-academy");
    expect(isCampaignClueAvailable(progress, "heritage-inscription-observation")).toBe(true);
    expect(isQuestAvailable(progress, "ch4-math-data")).toBe(false);
    progress = collectCampaignClue(progress, "heritage-inscription-observation");
    expect(isQuestAvailable(progress, "ch4-math-data")).toBe(true);
    progress = startQuest(progress, "ch4-math-data");
    progress = completeQuest(progress, "ch4-math-data");
    expect(isQuestAvailable(progress, "ch4-english-culture")).toBe(true);
    progress = startQuest(progress, "ch4-english-culture");
    progress = completeQuest(progress, "ch4-english-culture");
    expect(isChapterComplete(progress, "ch4")).toBe(true);
    expect(isChapterUnlocked(progress, "ch5")).toBe(true);
  });

  it("requires the three final commissions and the integrated trial before chapter five completes", () => {
    const progress = {
      ...readyProgress,
      activeChapterId: "ch5",
      completedQuestIds: [
        "ch1-chinese-observation", "ch1-math-number-tools", "ch1-english-first-contact",
        "ch2-chinese-reading", "ch2-math-patterns", "ch2-english-world",
        "ch3-chinese-expression", "ch3-math-modeling", "ch3-english-cooperation",
        "ch4-poetry-academy", "ch4-math-data", "ch4-english-culture",
        "ch5-chinese-synthesis", "ch5-math-synthesis", "ch5-english-synthesis",
      ],
    };
    expect(isChapterUnlocked(progress, "ch5")).toBe(true);
    expect(isChapterComplete(progress, "ch5")).toBe(false);
    expect(completeFinalTrial({ ...progress, completedQuestIds: progress.completedQuestIds.filter((id) => id !== "ch5-math-synthesis") }))
      .toEqual({ ...progress, completedQuestIds: progress.completedQuestIds.filter((id) => id !== "ch5-math-synthesis") });
    const completed = completeFinalTrial(progress);
    expect(completed.finalTrialCompleted).toBe(true);
    expect(isChapterComplete(completed, "ch5")).toBe(true);
    expect(completeFinalTrial(completed)).toBe(completed);
  });

  it("maps every final-trial activity objective to four-phase starter exercises", () => {
    const quests = getCampaignQuestsForChapter("ch5");
    const exerciseObjectives = new Set(starterExercises.map((exercise) => exercise.objectiveId));
    const activityIds = quests.flatMap((quest) => getQuestObjectiveIds(quest));
    expect(activityIds).toHaveLength(6);
    for (const objectiveId of activityIds) {
      const exercises = starterExercises.filter((exercise) => exercise.objectiveId === objectiveId);
      expect(exerciseObjectives.has(objectiveId), objectiveId).toBe(true);
      expect(exercises.map((exercise) => exercise.phase).sort()).toEqual(["apply", "review", "transfer", "understand"]);
    }
  });

  it("provides four distinct phases for every chapter-four source objective", () => {
    const quests = getCampaignQuestsForChapter("ch4");
    const sourceIds = quests.flatMap((quest) => [
      ...(quest.sourceKnowledgePointIds ?? []),
      ...(quest.sourceLanguageObjectiveIds ?? []),
    ]);
    const activityIds = quests.flatMap((quest) => getQuestObjectiveIds(quest));
    expect(new Set(sourceIds).size).toBe(22);
    expect(activityIds).toHaveLength(6);
    expect(activityIds.every((id) => sourceIds.includes(id))).toBe(true);
    for (const objectiveId of sourceIds) {
      const exercises = starterExercises.filter((exercise) => exercise.objectiveId === objectiveId);
      expect(exercises.map((exercise) => exercise.phase).sort()).toEqual(["apply", "review", "transfer", "understand"]);
      expect(new Set(exercises.map((exercise) => exercise.context)).size).toBe(4);
    }
  });

  it("keeps the final chapter incomplete until the integrated trial is passed", () => {
    const allCommissions = {
      ...readyProgress,
      activeChapterId: "ch5",
      completedQuestIds: [
        "ch1-chinese-observation", "ch1-math-number-tools", "ch1-english-first-contact",
        "ch2-chinese-reading", "ch2-math-patterns", "ch2-english-world",
        "ch3-chinese-expression", "ch3-math-modeling", "ch3-english-cooperation",
        "ch4-poetry-academy", "ch4-math-data", "ch4-english-culture",
        "ch5-chinese-synthesis", "ch5-math-synthesis", "ch5-english-synthesis",
      ],
    };
    expect(isChapterComplete(allCommissions, "ch5")).toBe(false);
    expect(completeFinalTrial({ ...allCommissions, completedQuestIds: allCommissions.completedQuestIds.slice(0, -1) }))
      .toEqual({ ...allCommissions, completedQuestIds: allCommissions.completedQuestIds.slice(0, -1) });
    const completed = completeFinalTrial(allCommissions);
    expect(completed.finalTrialCompleted).toBe(true);
    expect(completed.completedQuestIds).toContain("ch5-final-mastery");
    expect(isChapterComplete(completed, "ch5")).toBe(true);
    expect(completeFinalTrial(completed)).toEqual(completed);
  });

  it("provides four learning phases for every final chapter source objective", () => {
    const quests = getCampaignQuestsForChapter("ch5");
    const sourceIds = quests.flatMap((quest) => [
      ...(quest.sourceKnowledgePointIds ?? []),
      ...(quest.sourceLanguageObjectiveIds ?? []),
    ]);
    const activityIds = quests.flatMap((quest) => getQuestObjectiveIds(quest));
    expect(new Set(sourceIds).size).toBe(71);
    expect(activityIds).toEqual(["zh5-u1-kp02", "ma5-u3-kp01", "en5-expression"]);
    expect(activityIds.every((id) => sourceIds.includes(id))).toBe(true);
    for (const objectiveId of sourceIds) {
      const exercises = starterExercises.filter((exercise) => exercise.objectiveId === objectiveId);
      expect(exercises.map((exercise) => exercise.phase).sort()).toEqual(["apply", "review", "transfer", "understand"]);
      expect(new Set(exercises.map((exercise) => exercise.context)).size).toBe(4);
    }
  });

  it("covers all five campaign chapters with four exercises in four distinct contexts per source objective", () => {
    const chapters = ["ch1", "ch2", "ch3", "ch4", "ch5"];
    const sourceIds = chapters.flatMap((chapterId) =>
      getCampaignQuestsForChapter(chapterId).flatMap((quest) => [
        ...(quest.sourceKnowledgePointIds ?? []),
        ...(quest.sourceLanguageObjectiveIds ?? []),
      ]),
    );
    expect(new Set(sourceIds).size).toBe(74);
    expect(starterExercises).toHaveLength(296);
    for (const objectiveId of new Set(sourceIds)) {
      const exercises = starterExercises.filter((exercise) => exercise.objectiveId === objectiveId);
      expect(exercises.map((exercise) => exercise.phase).sort()).toEqual(["apply", "review", "transfer", "understand"]);
      expect(new Set(exercises.map((exercise) => exercise.context)).size).toBe(4);
    }
  });

});
