import { describe, expect, it } from "vitest";
import { initialCampaignProgress } from "../content/campaigns/runtime";
import {
  checkAnswer,
  completeChallenge,
  initialProgress,
  objectiveText,
  shouldAutoOpenLighthouseBriefing,
  getDialog,
  checklist,
} from "./quest";

describe("bridge repair quest rules", () => {
  it("accepts the correct division result", () => {
    expect(checkAnswer("4", 0).correct).toBe(true);
  });

  it("does not accept an incorrect or non-numeric answer", () => {
    expect(checkAnswer("5", 0).correct).toBe(false);
    expect(checkAnswer("four", 0).correct).toBe(false);
  });

  it("grants the reward exactly once", () => {
    const first = completeChallenge(initialProgress);
    const second = completeChallenge(first);

    expect(first.xp).toBe(20);
    expect(first.coins).toBe(10);
    expect(second.xp).toBe(20);
    expect(second.coins).toBe(10);
    expect(second.rewardClaimed).toBe(true);
  });

  it("keeps bridge checklist length stable across progression stages", () => {
    const repaired = completeChallenge(initialProgress);
    expect(checklist(initialProgress)).toHaveLength(6);
    expect(checklist({ ...repaired, crossedBridge: true })).toHaveLength(6);
    expect(checklist({ ...repaired, crossedBridge: true, lighthouseBriefed: true })).toHaveLength(6);
  });

  it("describes the initial objective", () => {
    expect(objectiveText(initialProgress)).toContain("村长");
  });

  it("introduces the lighthouse expedition and records the briefing action", () => {
    const script = getDialog("keeper", "solved");
    expect(script.name).toBe("灯塔守望者");
    expect(script.choices[0]?.action).toBe("briefed");
  });


  it("hands the first commission from the keeper to the librarian", () => {
    const progress = { ...initialCampaignProgress, crossedBridge: true, lighthouseBriefed: true };
    expect(getDialog("keeper", "solved", progress, true).lines[0]).toContain("第一步是学会观察");
    expect(getDialog("observation-board", "solved", progress, true).choices[0]?.action).toBe("recordObservation");
    expect(getDialog("librarian", "solved", progress, true).choices[0]?.action).toBe("close");
    const observed = { ...progress, collectedClueIds: ["village-observation"] };
    expect(getDialog("librarian", "solved", observed, true).choices[0]?.action).toBe("startChineseQuest");
  });

  it("requires the supply manifest before the math commission", () => {
    const progress = { ...initialCampaignProgress, crossedBridge: true, lighthouseBriefed: true, completedQuestIds: ["ch1-chinese-observation"], collectedClueIds: ["village-observation"] };
    expect(getDialog("supply-crates", "solved", progress, true).choices[0]?.action).toBe("recordSupplies");
    expect(getDialog("chief", "solved", progress, true).choices[0]?.action).toBe("close");
    const supplied = { ...progress, collectedClueIds: ["village-observation", "supply-manifest"] };
    expect(getDialog("chief", "solved", supplied, true).choices[0]?.action).toBe("startMathQuest");
  });

  it("requires the distant message before the English commission", () => {
    const progress = { ...initialCampaignProgress, crossedBridge: true, lighthouseBriefed: true, completedQuestIds: ["ch1-chinese-observation", "ch1-math-number-tools"], collectedClueIds: ["village-observation", "supply-manifest"] };
    expect(getDialog("signal-beacon", "solved", progress, true).choices[0]?.action).toBe("recordSignal");
    expect(getDialog("keeper", "solved", progress, true).choices[0]?.action).toBe("close");
    const received = { ...progress, collectedClueIds: ["village-observation", "supply-manifest", "distant-message"] };
    expect(getDialog("keeper", "solved", received, true).choices[0]?.action).toBe("startEnglishQuest");
  });
  it("hands later commissions from the librarian to the chief and then the keeper", () => {
    const chineseDone = { ...initialCampaignProgress, crossedBridge: true, lighthouseBriefed: true, completedQuestIds: ["ch1-chinese-observation"], collectedClueIds: ["village-observation", "supply-manifest"] };
    const mathDone = { ...initialCampaignProgress, crossedBridge: true, lighthouseBriefed: true, completedQuestIds: ["ch1-chinese-observation", "ch1-math-number-tools"], collectedClueIds: ["village-observation", "supply-manifest", "distant-message"] };
    expect(getDialog("chief", "solved", chineseDone, true).choices[0]?.action).toBe("startMathQuest");
    expect(getDialog("keeper", "solved", mathDone, true).choices[0]?.action).toBe("startEnglishQuest");
  });


  it("does not expose campaign handoffs before the lighthouse briefing", () => {
    const progress = { ...initialCampaignProgress };
    const script = getDialog("keeper", "solved", progress, false);
    expect(script.choices[0]?.action).toBe("briefed");
  });

  it("gives the lighthouse keeper a chapter-complete epilogue", () => {
    const script = getDialog("keeper", "solved", { ...initialCampaignProgress, crossedBridge: true, lighthouseBriefed: true, completedQuestIds: ["ch1-chinese-observation", "ch1-math-number-tools", "ch1-english-first-contact"], collectedClueIds: ["village-observation"] }, true);
    expect(script.lines[0]).toContain("三项学习委托都完成");
    expect(script.lines[2]).toContain("知识森林");
  });

  it("hands completed village progress into the forest chapter", () => {
    const villageComplete = {
      ...initialCampaignProgress,
      crossedBridge: true,
      lighthouseBriefed: true,
      completedQuestIds: ["ch1-chinese-observation", "ch1-math-number-tools", "ch1-english-first-contact"],
    };
    const keeper = getDialog("keeper", "solved", villageComplete, true);
    expect(keeper.lines[0]).toContain("晨光村的三项学习委托都完成");
    expect(keeper.choices[0]?.action).toBe("enterForest");
  });

  it("hands the forest pattern clue to the learner between the Chinese and math commissions", () => {
    const forest = {
      ...initialCampaignProgress,
      crossedBridge: true,
      lighthouseBriefed: true,
      activeChapterId: "ch2",
      completedQuestIds: ["ch1-chinese-observation", "ch1-math-number-tools", "ch1-english-first-contact", "ch2-chinese-reading"],
    };
    expect(getDialog("forest-pattern-stone", "solved", forest, true).choices[0]?.action).toBe("recordForestPattern");
    const recorded = { ...forest, collectedClueIds: ["forest-pattern-observation"] };
    expect(getDialog("forest-pattern-stone", "solved", recorded, true).choices[0]?.action).toBe("close");
  });

  it("offers forest commissions in chapter order and a completion epilogue", () => {
    const base = {
      ...initialCampaignProgress,
      crossedBridge: true,
      lighthouseBriefed: true,
      activeChapterId: "ch2",
      completedQuestIds: ["ch1-chinese-observation", "ch1-math-number-tools", "ch1-english-first-contact"],
    };
    expect(getDialog("forest-archivist", "solved", base, true).choices[0]?.action).toBe("startForestChineseQuest");
    const chineseDone = { ...base, completedQuestIds: [...base.completedQuestIds, "ch2-chinese-reading"] };
    expect(getDialog("forest-naturalist", "solved", chineseDone, true).choices[0]?.action).toBe("startForestMathQuest");
    const mathDone = { ...chineseDone, completedQuestIds: [...chineseDone.completedQuestIds, "ch2-math-patterns"] };
    expect(getDialog("forest-scout", "solved", mathDone, true).choices[0]?.action).toBe("startForestEnglishQuest");
    const allDone = { ...mathDone, completedQuestIds: [...mathDone.completedQuestIds, "ch2-english-world"] };
    expect(getDialog("forest-scout", "solved", allDone, true).lines[0]).toContain("三项委托全部完成");
  });

  it("automatically requests the lighthouse briefing only after crossing the repaired bridge", () => {
    const repaired = completeChallenge(initialProgress);
    expect(shouldAutoOpenLighthouseBriefing(repaired)).toBe(false);
    expect(shouldAutoOpenLighthouseBriefing({ ...repaired, crossedBridge: true })).toBe(true);
    expect(shouldAutoOpenLighthouseBriefing({ ...repaired, crossedBridge: true, lighthouseBriefed: true })).toBe(false);
    expect(shouldAutoOpenLighthouseBriefing({ ...repaired, stage: "clue", crossedBridge: true })).toBe(false);
  });
  it("continues the story after an existing save has crossed the bridge", () => {
    const oldSaveProgress = { ...completeChallenge(initialProgress), crossedBridge: true };
    expect(objectiveText(oldSaveProgress)).toContain("守望者");
    expect(checklist(oldSaveProgress).at(-1)).toEqual({ label: "与灯塔守望者交谈，开启远征", done: false });
    const briefed = { ...oldSaveProgress, lighthouseBriefed: true };
    expect(objectiveText(briefed)).toContain("学习手册");
    expect(checklist(briefed).at(-1)?.done).toBe(true);
  });
});
