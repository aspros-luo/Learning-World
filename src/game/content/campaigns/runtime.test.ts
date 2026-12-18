import { describe, expect, it } from "vitest";
import {
  activateChapter, completeFinalTrial, completeQuest, getAllCampaignQuests, getCampaignChapterIds, getCampaignQuests, getCampaignQuestsForChapter,
  getNextCampaignChapterId, getNextCampaignQuest, getQuestObjectiveIds, initialCampaignProgress, isChapterComplete,
  isChapterUnlocked, isQuestActivityComplete, isQuestAvailable, markCampaignBossDefeated, recordQuestActivity,
  markCampaignBridgeCrossed, normalizeQuestEvidence, startQuest,
} from "./runtime";
import type { Exercise, LearningPhase, ObjectiveProgress } from "../../learning/types";
import type { CampaignProgress } from "./runtime";
import starterPack from "../../learning/grade-5-starter.json";
import curriculum from "../curriculum/grade-5.json";
import campaignData from "./grade-5-main.json";

const exercises = starterPack.exercises as unknown as Exercise[];
const ready = (objectiveId: string): ObjectiveProgress => ({
  objectiveId, subject: "math", status: "learning", attempts: 1, correctAttempts: 1,
  successfulPhases: ["understand", "apply"], distinctContexts: ["first"], intervalDays: 1,
  easeFactor: 2.5, dueAt: Date.now() + 86400000, lastAttemptAt: Date.now(), masteredAt: null,
});

describe("campaign runtime", () => {
  it("records the bridge crossing once without relying on the retired lighthouse flag", () => {
    const crossed = markCampaignBridgeCrossed(initialCampaignProgress);
    expect(crossed.crossedBridge).toBe(true);
    expect(markCampaignBridgeCrossed(crossed)).toBe(crossed);
    expect(crossed.lighthouseBriefed).toBe(false);
  });

  it("derives chapter progression from campaign order", () => {
    expect(getCampaignChapterIds()).toEqual(["ch1", "ch2", "ch3", "ch4", "ch5", "ch6", "ch7", "ch8"]);
    expect(getCampaignChapterIds().slice(0, -1).map(getNextCampaignChapterId)).toEqual(["ch2", "ch3", "ch4", "ch5", "ch6", "ch7", "ch8"]);
    expect(getNextCampaignChapterId("ch8")).toBeUndefined();
    expect(getNextCampaignChapterId("unknown")).toBeUndefined();
  });

  it("exposes an explicit year-wide quest collection without changing the legacy Chapter 1 helper", () => {
    expect(getCampaignQuestsForChapter("ch1")).toHaveLength(10);
    expect(getCampaignQuests()).toHaveLength(10);
    expect(getAllCampaignQuests()).toHaveLength(58);
    expect(new Set(getAllCampaignQuests().map((quest) => quest.id)).size).toBe(58);
  });

  it("defines one linear Chapter 1 story that teaches all three subjects without repeated NPC visits", () => {
    expect(getCampaignQuestsForChapter("ch1").map((quest) => quest.id)).toEqual([
      "ch1-math-number-tools", "ch1-chinese-observation", "ch1-english-first-contact", "ch1-village-charter",
      "ch1-english-caravan-reply", "ch1-market-reconstruction", "ch1-festival-story", "ch1-festival-plan",
      "ch1-chinese-reconstruction-report", "ch1-math-festival-audit",
    ]);
    expect(getCampaignQuestsForChapter("ch1").map((quest) => quest.subject)).toEqual([
      "math", "chinese", "english", "chinese", "english", "math", "chinese", "math", "chinese", "math",
    ]);
  });

  it("anchors Chapter 1 first-teaching and transfer exercises in the village recovery story", () => {
    const objectiveIds = new Set(getCampaignQuestsForChapter("ch1").flatMap(getQuestObjectiveIds));
    expect(objectiveIds.size).toBe(12);
    for (const objectiveId of objectiveIds) {
      const storyExercises = exercises.filter((exercise) =>
        exercise.objectiveId === objectiveId && exercise.phase !== "review",
      );
      expect(storyExercises.length, objectiveId).toBeGreaterThanOrEqual(3);
      expect(new Set(storyExercises.map((exercise) => exercise.phase))).toEqual(new Set(["understand", "apply", "transfer"]));
      expect(new Set(storyExercises.map((exercise) => exercise.context)).size).toBe(storyExercises.length);
      for (const exercise of storyExercises) {
        expect(exercise.context, exercise.id).toMatch(/^ch1-/);
        expect(exercise.contextText, exercise.id).toBeTruthy();
        expect(exercise.prompt, exercise.id).toBeTruthy();
        expect(exercise.explanation, exercise.id).toBeTruthy();
      }
    }
  });

  it("groups each chapter's lessons by location so the mainline never sends the player back to a previous NPC", () => {
    for (const chapter of campaignData.chapters) {
      const visited = new Set<string>();
      let currentNpc: string | undefined;
      for (const quest of chapter.quests) {
        expect(quest.npcId, quest.id).toBeTruthy();
        const npcId = quest.npcId!;
        if (npcId !== currentNpc) {
          expect(visited.has(npcId), `${chapter.id} returns to ${npcId} after leaving that location`).toBe(false);
          visited.add(npcId);
          currentNpc = npcId;
        }
      }
    }
  });

  it("teaches all twelve selected Chapter 1 objectives in mainline activities", () => {
    const activityIds = getCampaignQuestsForChapter("ch1").flatMap(getQuestObjectiveIds);
    expect(getCampaignQuestsForChapter("ch1")).toHaveLength(10);
    expect(getCampaignQuestsForChapter("ch1").filter((quest) => quest.requiredActivityPhases.length === 1 && quest.requiredActivityPhases[0] === "transfer")).toHaveLength(3);
    expect(new Set(activityIds).size).toBe(12);
    const available = new Set(exercises.map((exercise) => exercise.objectiveId));
    for (const id of activityIds) expect(available.has(id), id).toBe(true);
  });

  it("declares explicit completion phases for every mainline lesson", () => {
    for (const chapter of campaignData.chapters) {
      for (const quest of chapter.quests) {
        expect(quest.requiredActivityPhases.length, quest.id).toBeGreaterThan(0);
        if (quest.requiredActivityPhases.length === 1) {
          expect(quest.requiredActivityPhases, quest.id).toEqual(["transfer"]);
        } else {
          expect(quest.requiredActivityPhases, quest.id).toEqual(["understand", "apply", "transfer"]);
        }
      }
    }
  });

  it("uses transfer-only mainline lessons to apply previously taught knowledge in new story situations", () => {
    const transferQuests = getCampaignQuestsForChapter("ch1").filter((quest) => quest.requiredActivityPhases?.length === 1 && quest.requiredActivityPhases[0] === "transfer");
    expect(transferQuests.map((quest) => quest.id)).toEqual([
      "ch1-english-caravan-reply", "ch1-chinese-reconstruction-report", "ch1-math-festival-audit",
    ]);
    const orderedQuests = getCampaignQuestsForChapter("ch1");
    for (const quest of transferQuests) {
      const questIndex = orderedQuests.findIndex((item) => item.id === quest.id);
      const previouslyTaught = new Set(orderedQuests.slice(0, questIndex).flatMap(getQuestObjectiveIds));
      expect(quest.activityObjectiveIds?.length).toBeGreaterThan(0);
      expect(quest.activityObjectiveIds?.every((id) => previouslyTaught.has(id))).toBe(true);
    }
  });

  it("provides four learning phases and four contexts for every Chapter 1 objective", () => {
    for (const quest of getCampaignQuestsForChapter("ch1")) {
      const sourceIds = [...(quest.sourceKnowledgePointIds ?? []), ...(quest.sourceLanguageObjectiveIds ?? [])];
      expect(quest.activityObjectiveIds?.every((id) => sourceIds.includes(id))).toBe(true);
      for (const objectiveId of sourceIds) {
        const items = exercises.filter((exercise) => exercise.objectiveId === objectiveId);
        expect(new Set(items.map((exercise) => exercise.phase))).toEqual(new Set(["apply", "review", "transfer", "understand"]));
        expect(new Set(items.map((exercise) => exercise.context)).size).toBe(items.length);
      }
    }
  });

  it("covers all 22 Chapter 2 objectives with four distinct learning phases and forest-specific English tasks", () => {
    const quests = getCampaignQuestsForChapter("ch2");
    const objectiveIds = [...new Set(quests.flatMap(getQuestObjectiveIds))];
    expect(quests).toHaveLength(9);
    expect(objectiveIds).toHaveLength(22);
    for (const quest of quests) {
      const sourceIds = [...(quest.sourceKnowledgePointIds ?? []), ...(quest.sourceLanguageObjectiveIds ?? [])];
      expect(quest.activityObjectiveIds?.every((id) => sourceIds.includes(id))).toBe(true);
      for (const objectiveId of quest.activityObjectiveIds ?? []) {
        const items = exercises.filter((exercise) => exercise.objectiveId === objectiveId);
        expect(new Set(items.map((exercise) => exercise.phase)), objectiveId).toEqual(new Set(["apply", "review", "transfer", "understand"]));
        expect(new Set(items.map((exercise) => exercise.context)).size, objectiveId).toBe(items.length);
      }
    }
    const sentenceExercise = exercises.find((exercise) => exercise.id === "en5-sentence-building-apply");
    expect(sentenceExercise).toBeDefined();
    expect(sentenceExercise!.context).toBe("ch2-forest-position-sentence-apply");
    expect(sentenceExercise!.answer.kind).toBe("text");
    expect(sentenceExercise!.choices).toBeUndefined();
    const acceptedSentences = sentenceExercise!.answer.kind === "text" ? sentenceExercise!.answer.accepted : [];
    expect(acceptedSentences).toContain("The caravan is near the old tree.");
  });

  it("keeps Chapter 2 commissions linear and lets self-reviewed writing complete its story activity without claiming mastery", () => {
    const quests = getCampaignQuestsForChapter("ch2");
    const previousChapter = getCampaignQuestsForChapter("ch1");
    let progress = {
      ...initialCampaignProgress,
      activeChapterId: "ch2",
      completedQuestIds: previousChapter.map((quest) => quest.id),
      bossClearedChapterIds: ["ch1"],
    };
    for (const [index, quest] of quests.entries()) {
      expect(isQuestAvailable(progress, quest.id)).toBe(true);
      expect(quests.slice(index + 1).some((later) => isQuestAvailable(progress, later.id))).toBe(false);
      progress = startQuest(progress, quest.id);
      expect(progress.activeQuestId).toBe(quest.id);
      progress = completeQuest(progress, quest.id);
      expect(progress.completedQuestIds).toContain(quest.id);
      expect(progress.activeQuestId).toBeNull();
    }
    expect(getNextCampaignQuest(progress, "ch2")).toBeUndefined();
    expect(isChapterComplete(progress, "ch2")).toBe(false);

    const retelling = quests.find((quest) => quest.id === "ch2-folk-story")!;
    const retellingProgress: Record<string, ObjectiveProgress> = Object.fromEntries(getQuestObjectiveIds(retelling).map((objectiveId) => [
      objectiveId,
      { ...ready(objectiveId), subject: "chinese" as const, successfulPhases: ["understand", "apply", "transfer"],
        verifiedPhases: ["understand"], selfAssessmentAttempts: 1 } as ObjectiveProgress,
    ]));
    expect(isQuestActivityComplete(retelling, { [retelling.id]: Object.fromEntries(getQuestObjectiveIds(retelling).map((id) => [id, ["understand", "apply", "transfer"] as LearningPhase[]])) })).toBe(true);
    expect(retellingProgress["zh5-u3-kp02"]?.verifiedPhases).toEqual(["understand"]);
  });

  it("requires the declared transfer phase for a transfer lesson", () => {
    const quest = getCampaignQuestsForChapter("ch1").find((item) => item.id === "ch1-english-caravan-reply")!;
    const evidence = (phases: LearningPhase[]) => ({
      [quest.id]: Object.fromEntries(getQuestObjectiveIds(quest).map((id) => [id, phases])),
    });
    expect(isQuestActivityComplete(quest, evidence(["understand", "apply"]))).toBe(false);
    expect(isQuestActivityComplete(quest, evidence(["transfer"]))).toBe(true);
  });

  it("unlocks the village story in order after the bridge is crossed without clue detours", () => {
    expect(isQuestAvailable(initialCampaignProgress, "ch1-math-number-tools")).toBe(false);
    let progress = markCampaignBridgeCrossed(initialCampaignProgress);
    const quests = getCampaignQuestsForChapter("ch1");
    for (const [index, quest] of quests.entries()) {
      expect(isQuestAvailable(progress, quest.id)).toBe(true);
      expect(quests.filter((item) => item.id !== quest.id && !progress.completedQuestIds.includes(item.id))
        .some((item) => isQuestAvailable(progress, item.id))).toBe(false);
      progress = startQuest(progress, quest.id);
      expect(progress.activeQuestId).toBe(quest.id);
      progress = completeQuest(progress, quest.id);
      expect(progress.completedQuestIds).toContain(quest.id);
      if (index < quests.length - 1) expect(isQuestAvailable(progress, quests[index + 1]!.id)).toBe(true);
    }
    expect(progress.activeQuestId).toBeNull();
    expect(progress.collectedClueIds).toEqual([]);
  });

  it("requires activity evidence from the current quest even when global objective phases are already complete", () => {
    const quest = getCampaignQuestsForChapter("ch1").find((item) => item.id === "ch1-math-number-tools")!;
    const objectives = Object.fromEntries(getQuestObjectiveIds(quest).map((id) => [id, ready(id)]));
    expect(isQuestActivityComplete(quest, {})).toBe(false);

    let progress: CampaignProgress = { ...initialCampaignProgress, activeQuestId: quest.id };
    const firstObjectiveId = getQuestObjectiveIds(quest)[0]!;
    expect(recordQuestActivity(progress, quest.id, firstObjectiveId, "transfer")).toBe(progress);
    for (const objectiveId of getQuestObjectiveIds(quest)) {
      progress = recordQuestActivity(progress, quest.id, objectiveId, "understand");
      const beforeApply = progress;
      expect(recordQuestActivity(progress, quest.id, objectiveId, "transfer")).toBe(beforeApply);
      progress = recordQuestActivity(progress, quest.id, objectiveId, "apply");
      progress = recordQuestActivity(progress, quest.id, objectiveId, "transfer");
    }
    expect(isQuestActivityComplete(quest, progress.questEvidence)).toBe(true);
    expect(recordQuestActivity(progress, quest.id, "unrelated-objective", "apply")).toBe(progress);
  });

  it("drops malformed and out-of-scope quest evidence during save recovery", () => {
    const normalized = normalizeQuestEvidence({
      "ch1-math-number-tools": {
        "ma5-u2-kp01": ["understand", "transfer", "not-a-phase"],
        "not-an-objective": ["understand"],
      },
      "unknown-quest": { "ma5-u2-kp01": ["understand"] },
      "ch1-english-caravan-reply": "broken",
    });
    expect(normalized["ch1-math-number-tools"]?.["ma5-u2-kp01"]).toEqual(["understand"]);
    expect(normalized["ch1-math-number-tools"]?.["not-an-objective"]).toBeUndefined();
    expect(normalized["unknown-quest"]).toBeUndefined();
    expect(normalized["ch1-english-caravan-reply"]).toBeUndefined();
  });

  it("requires every declared lesson phase for every activity objective, not long-term mastery", () => {
    const quest = getCampaignQuestsForChapter("ch1").find((item) => item.id === "ch1-math-number-tools")!;
    const ids = getQuestObjectiveIds(quest);
    const evidence = (phases: LearningPhase[]) => ({
      [quest.id]: Object.fromEntries(ids.map((id) => [id, phases])),
    });
    expect(isQuestActivityComplete(quest, evidence(["understand"]))).toBe(false);
    expect(isQuestActivityComplete(quest, evidence(["apply"]))).toBe(false);
    expect(isQuestActivityComplete(quest, evidence(["understand", "apply", "transfer"]))).toBe(true);
  });

  it("requires first teaching, application, and transfer evidence for all 150 mainline objectives", () => {
    const quests = getAllCampaignQuests();
    const objectiveIds = new Set(quests.flatMap(getQuestObjectiveIds));
    expect(objectiveIds.size).toBe(150);
    for (const objectiveId of objectiveIds) {
      const required = new Set(quests
        .filter((quest) => getQuestObjectiveIds(quest).includes(objectiveId))
        .flatMap((quest) => quest.requiredActivityPhases));
      expect(required.has("understand"), objectiveId).toBe(true);
      expect(required.has("apply"), objectiveId).toBe(true);
      expect(required.has("transfer"), objectiveId).toBe(true);
      expect(exercises.some((exercise) => exercise.objectiveId === objectiveId && exercise.phase === "understand"), objectiveId).toBe(true);
      expect(exercises.some((exercise) => exercise.objectiveId === objectiveId && exercise.phase === "apply"), objectiveId).toBe(true);
      expect(exercises.some((exercise) => exercise.objectiveId === objectiveId && exercise.phase === "transfer"), objectiveId).toBe(true);
    }
  });

  it("requires all mainline tasks and a defeated chapter Boss before unlocking the next chapter", () => {
    const completed = {
      ...markCampaignBridgeCrossed(initialCampaignProgress),
      completedQuestIds: getCampaignChapterIds().flatMap(getCampaignQuestsForChapter).map((quest) => quest.id),
    };
    expect(isChapterComplete(completed, "ch1")).toBe(false);
    expect(isChapterUnlocked(completed, "ch2")).toBe(false);
    const lastChapterOneQuestId = getCampaignQuestsForChapter("ch1").at(-1)!.id;
    const incompleteChapterOne = completed.completedQuestIds.filter((id) => id !== lastChapterOneQuestId);
    const tooEarly = markCampaignBossDefeated({ ...completed, completedQuestIds: incompleteChapterOne }, "ch1");
    expect(tooEarly.bossClearedChapterIds).toEqual([]);
    const defeated = markCampaignBossDefeated(completed, "ch1");
    expect(isChapterComplete(defeated, "ch1")).toBe(true);
    expect(isChapterUnlocked(defeated, "ch2")).toBe(true);
    expect(markCampaignBossDefeated(defeated, "ch1")).toBe(defeated);
    expect(activateChapter(defeated, "ch2").activeChapterId).toBe("ch2");
  });

  it("completes the full eight-chapter handoff only after each quest's own activity evidence", () => {
    let progress = { ...initialCampaignProgress, crossedBridge: true };
    const chapterIds = getCampaignChapterIds();
    for (const [chapterIndex, chapterId] of chapterIds.entries()) {
      if (progress.activeChapterId !== chapterId) progress = activateChapter(progress, chapterId);
      for (const quest of getCampaignQuestsForChapter(chapterId)) {
        expect(isQuestAvailable(progress, quest.id)).toBe(true);
        progress = startQuest(progress, quest.id);
        for (const objectiveId of getQuestObjectiveIds(quest)) {
          for (const phase of quest.requiredActivityPhases) {
            progress = recordQuestActivity(progress, quest.id, objectiveId, phase);
          }
        }
        expect(isQuestActivityComplete(quest, progress.questEvidence)).toBe(true);
        progress = completeQuest(progress, quest.id);
        expect(progress.completedQuestIds).toContain(quest.id);
      }
      progress = markCampaignBossDefeated(progress, chapterId);
      expect(isChapterComplete(progress, chapterId)).toBe(true);
      if (chapterIndex < chapterIds.length - 1) {
        expect(isChapterUnlocked(progress, chapterIds[chapterIndex + 1]!)).toBe(true);
      }
    }
    expect(progress.finalTrialCompleted).toBe(true);
    expect(progress.completedQuestIds).toHaveLength(59);
  });

  it("routes every chapter through its ordered lessons without optional clue gates", () => {
    const previousChapterIds: string[] = [];
    const clearedChapters: string[] = [];
    for (const chapterId of ["ch1", "ch2", "ch3", "ch4", "ch5", "ch6", "ch7", "ch8"]) {
      const quests = getCampaignQuestsForChapter(chapterId);
      expect(quests.length).toBeGreaterThan(0);
      expect(quests.every((quest) => (quest.requiredClueIds ?? []).length === 0)).toBe(true);
      const progress = {
        ...initialCampaignProgress,
        activeChapterId: chapterId,
        crossedBridge: true,
        completedQuestIds: [...previousChapterIds],
        bossClearedChapterIds: [...clearedChapters],
      };
      expect(getNextCampaignQuest(progress)?.id).toBe(quests[0]?.id);
      expect(isQuestAvailable(progress, quests[0]!.id)).toBe(true);
      previousChapterIds.push(...quests.map((quest) => quest.id));
      clearedChapters.push(chapterId);
    }
  });

  it("requires the chapter Boss for Chapters 2–4 as well", () => {
    for (const chapterId of ["ch2", "ch3", "ch4", "ch5", "ch6", "ch7"]) {
      const quests = getCampaignQuestsForChapter(chapterId);
      const progress = { ...initialCampaignProgress, activeChapterId: chapterId, completedQuestIds: quests.map((quest) => quest.id) };
      expect(isChapterComplete(progress, chapterId)).toBe(false);
      expect(isChapterComplete(markCampaignBossDefeated(progress, chapterId), chapterId)).toBe(true);
    }
  });

  it("marks the final trial complete only after the final chapter Boss is defeated", () => {
    const finalChapterId = getCampaignChapterIds().at(-1)!;
    const progress = { ...initialCampaignProgress, activeChapterId: finalChapterId, completedQuestIds: getCampaignChapterIds().flatMap(getCampaignQuestsForChapter).map((quest) => quest.id) };
    const defeated = markCampaignBossDefeated(progress, finalChapterId);
    expect(defeated.finalTrialCompleted).toBe(true);
    expect(defeated.bossClearedChapterIds).toContain(finalChapterId);
    expect(defeated.completedQuestIds).toContain(`${finalChapterId}-final-mastery`);
    expect(isChapterComplete(defeated, finalChapterId)).toBe(true);
  });

  it("preserves legacy fifth-chapter final-trial saves while moving the new final trial to Chapter 8", () => {
    const chapter5QuestIds = getCampaignQuestsForChapter("ch5").map((quest) => quest.id);
    const legacyChapter5Progress = {
      ...initialCampaignProgress,
      activeChapterId: "ch5",
      completedQuestIds: [
        ...getCampaignQuestsForChapter("ch1").map((quest) => quest.id),
        ...chapter5QuestIds,
      ],
    };
    expect(isChapterComplete({ ...legacyChapter5Progress, finalTrialCompleted: true }, "ch5")).toBe(true);

    const allQuestIds = getAllCampaignQuests().map((quest) => quest.id);
    expect(allQuestIds).toHaveLength(58);
    const progress = { ...initialCampaignProgress, activeChapterId: "ch8", completedQuestIds: allQuestIds };
    expect(isChapterComplete(progress, "ch8")).toBe(false);
    expect(isChapterComplete(completeFinalTrial(progress), "ch8")).toBe(true);

    const incompleteYear = {
      ...progress,
      completedQuestIds: progress.completedQuestIds.filter((id) => id !== getCampaignQuestsForChapter("ch6")[0]?.id),
    };
    expect(completeFinalTrial(incompleteYear).finalTrialCompleted).toBe(false);

    const legacyFlagProgress = { ...progress, finalTrialCompleted: true, bossClearedChapterIds: ["ch5"] };
    const completedFromLegacy = completeFinalTrial(legacyFlagProgress);
    expect(completedFromLegacy.bossClearedChapterIds).toContain("ch5");
    expect(completedFromLegacy.bossClearedChapterIds).toContain("ch8");
    expect(isChapterComplete(completedFromLegacy, "ch8")).toBe(true);
  });

  it("retains four-phase content coverage across all eight chapters", () => {
    const curriculumIds = new Set(curriculum.subjects.flatMap((subject) => [
      ...subject.units.flatMap((unit) => unit.knowledgePoints.map((point) => point.id)),
      ...(subject.languageObjectives ?? []).map((objective) => objective.id),
    ]));
    const sourceIds = new Set(campaignData.chapters.flatMap((chapter) => chapter.quests.flatMap((quest) => [...(quest.sourceKnowledgePointIds ?? []), ...(quest.sourceLanguageObjectiveIds ?? [])])));
    expect(sourceIds.size).toBe(150);
    const activityIds = new Set(campaignData.chapters.flatMap((chapter) => chapter.quests.flatMap((quest) => quest.activityObjectiveIds ?? [])));
    expect(activityIds.size).toBe(150);
    for (const id of sourceIds) expect(activityIds.has(id), `mainline teaching missing: ${id}`).toBe(true);
    for (const id of sourceIds) {
      expect(curriculumIds.has(id), id).toBe(true);
      const items = exercises.filter((exercise) => exercise.objectiveId === id);
      expect(new Set(items.map((exercise) => exercise.phase))).toEqual(new Set(["apply", "review", "transfer", "understand"]));
      expect(new Set(items.map((exercise) => exercise.context)).size).toBe(items.length);
    }
  });
});

describe("second-semester campaign structure", () => {
  it("keeps the 16 second-semester commissions in a linear three-chapter journey", () => {
    const expected = {
      ch6: ["ch6-childhood-memories", "ch6-classic-archive", "ch6-stone-observatory", "ch6-number-gate"],
      ch7: ["ch7-character-laboratory", "ch7-volume-workshop", "ch7-fraction-ledger"],
      ch8: ["ch8-frontier-letters", "ch8-portrait-gallery", "ch8-strategy-crossing", "ch8-heritage-expedition", "ch8-language-theatre", "ch8-rotation-engine", "ch8-fraction-energy", "ch8-signal-statistics", "ch8-faulty-crystal"],
    };
    for (const [chapterId, questIds] of Object.entries(expected)) {
      const quests = getCampaignQuestsForChapter(chapterId);
      expect(quests.map((quest) => quest.id)).toEqual(questIds);
      expect(quests.every((quest) => quest.masteryGate)).toBe(true);
      expect(quests.every((quest) => quest.requiredActivityPhases.join(",") === "understand,apply,transfer")).toBe(true);
      for (const quest of quests) {
        expect(quest.learningGoals.length, quest.id).toBeGreaterThan(0);
        expect(quest.storyBeat, quest.id).toBeTruthy();
        expect(quest.dialogue?.prompt, quest.id).toBeTruthy();
        expect(quest.sourceUnitIds?.length, quest.id).toBe(1);
        expect(quest.activityObjectiveIds?.length, quest.id).toBeGreaterThan(0);
      }
    }
  });
});

describe("second-semester Boss gates", () => {
  it("requires every chapter commission before the corresponding Boss becomes available", () => {
    for (const chapterId of ["ch6", "ch7", "ch8"]) {
      const quests = getCampaignQuestsForChapter(chapterId);
      const incomplete = quests.slice(0, -1).map(quest => quest.id);
      const complete = chapterId === "ch8"
        ? getAllCampaignQuests().map(quest => quest.id)
        : quests.map(quest => quest.id);
      expect(isChapterComplete({ ...initialCampaignProgress, activeChapterId: chapterId, completedQuestIds: incomplete }, chapterId)).toBe(false);
      expect(isChapterComplete({ ...initialCampaignProgress, activeChapterId: chapterId, completedQuestIds: complete }, chapterId)).toBe(false);
      expect(isChapterComplete(markCampaignBossDefeated({ ...initialCampaignProgress, activeChapterId: chapterId, completedQuestIds: complete }, chapterId), chapterId)).toBe(true);
      expect(getNextCampaignChapterId(chapterId)).toBe(chapterId === "ch6" ? "ch7" : chapterId === "ch7" ? "ch8" : undefined);
    }
  });
});
