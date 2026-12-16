import { describe, expect, it } from "vitest";
import {
  completeQuest, getCampaignQuestsForChapter, initialCampaignProgress, markCampaignBossDefeated, startQuest,
} from "../content/campaigns/runtime";
import { checkAnswer, completeChallenge, initialProgress, objectiveText, getDialog, checklist } from "./quest";

describe("bridge repair and village story rules", () => {
  it("accepts the correct bridge repair result and gives useful hints", () => {
    expect(checkAnswer("4", 0).correct).toBe(true);
    expect(checkAnswer("5", 0).message).toContain("除法");
    expect(checkAnswer("four", 0).correct).toBe(false);
  });

  it("grants the bridge repair reward exactly once", () => {
    const first = completeChallenge(initialProgress);
    const second = completeChallenge(first);
    expect(first).toMatchObject({ xp: 20, coins: 10, rewardClaimed: true });
    expect(second).toMatchObject({ xp: 20, coins: 10, rewardClaimed: true });
  });

  it("keeps the opening checklist focused on the bridge, not a lighthouse briefing", () => {
    expect(checklist(initialProgress)).toHaveLength(5);
    expect(checklist({ ...completeChallenge(initialProgress), crossedBridge: true })).toHaveLength(5);
    expect(objectiveText(initialProgress)).toContain("村长");
    expect(objectiveText({ ...completeChallenge(initialProgress), crossedBridge: true })).toContain("委托");
  });

  it("introduces the first mainline lesson directly from the carpenter on the far bank", () => {
    const dialog = getDialog("carpenter", "solved", { ...initialCampaignProgress, crossedBridge: true });
    expect(dialog.name).toBe("木匠");
    expect(dialog.lines.join(" ")).toContain("木料");
    expect(dialog.choices[0]?.action).toBe("startChapterQuest");
  });

  it("moves to the village record station after the first math lesson without a clue-board detour", () => {
    const ready = { ...initialCampaignProgress, crossedBridge: true };
    const progress = completeQuest(startQuest(ready, "ch1-math-number-tools"), "ch1-math-number-tools");
    const dialog = getDialog("scribe", "solved", progress);
    expect(dialog.name).toBe("村庄记录员");
    expect(dialog.choices[0]?.action).toBe("startChapterQuest");
    expect(dialog.lines.join(" ")).toContain("调查记录");
  });

  it("shows only one next task when the player talks to the wrong NPC", () => {
    const dialog = getDialog("keeper", "solved", { ...initialCampaignProgress, crossedBridge: true });
    expect(dialog.lines.join(" ")).toContain("修桥验收");
    expect(dialog.choices[0]?.action).toBe("close");
  });

  it("uses campaign metadata to sequence all expanded forest lessons at the correct NPC", () => {
    const forestQuests = getCampaignQuestsForChapter("ch2");
    let progress = {
      ...initialCampaignProgress,
      activeChapterId: "ch2",
      bossClearedChapterIds: ["ch1"],
      completedQuestIds: getCampaignQuestsForChapter("ch1").map((quest) => quest.id),
    };
    for (const quest of forestQuests) {
      const dialog = getDialog(quest.npcId as "forest-archivist" | "forest-naturalist" | "forest-scout", "solved", progress);
      expect(dialog.choices[0]?.action).toBe("startChapterQuest");
      progress = completeQuest(startQuest(progress, quest.id), quest.id);
    }
    expect(progress.completedQuestIds).toEqual(expect.arrayContaining(forestQuests.map((quest) => quest.id)));
  });

  it("makes the Boss the last lesson after all ten mainline courses", () => {
    let progress = { ...initialCampaignProgress, crossedBridge: true };
    for (const quest of getCampaignQuestsForChapter("ch1")) progress = completeQuest(startQuest(progress, quest.id), quest.id);
    const dialog = getDialog("chief", "solved", progress);
    expect(dialog.lines.join(" ")).toContain("基础或进阶 Boss");
    expect(dialog.choices[0]?.action).toBe("close");
    const completedDialog = getDialog("keeper", "solved", markCampaignBossDefeated(progress, "ch1"));
    expect(completedDialog.choices[0]?.action).toBe("close");
    expect(completedDialog.lines.join(" ")).toContain("异常信号");
  });
});

describe("second-semester NPC dialogue", () => {
  it("uses the campaign quest chain to direct the learner to the correct partner in Chapters 6–8", () => {
    const allPrior = ["ch1", "ch2", "ch3", "ch4", "ch5"].flatMap(id => getCampaignQuestsForChapter(id));
    for (const chapterId of ["ch6", "ch7", "ch8"]) {
      const previous = [...allPrior, ...(chapterId === "ch7" || chapterId === "ch8" ? getCampaignQuestsForChapter("ch6") : []), ...(chapterId === "ch8" ? getCampaignQuestsForChapter("ch7") : [])];
      const priorChapterIds = chapterId === "ch6" ? ["ch1", "ch2", "ch3", "ch4", "ch5"] : chapterId === "ch7" ? ["ch1", "ch2", "ch3", "ch4", "ch5", "ch6"] : ["ch1", "ch2", "ch3", "ch4", "ch5", "ch6", "ch7"];
      let progress = {
        ...initialCampaignProgress,
        activeChapterId: chapterId,
        completedQuestIds: previous.map(q => q.id),
        bossClearedChapterIds: priorChapterIds,
      };
      const quests = getCampaignQuestsForChapter(chapterId);
      for (const quest of quests) {
        const dialog = getDialog(quest.npcId!, "solved", progress);
        expect(dialog.choices[0]?.action, quest.id).toBe("startChapterQuest");
        progress = completeQuest(startQuest(progress, quest.id), quest.id);
      }
      expect(progress.completedQuestIds).toEqual(expect.arrayContaining(quests.map(q => q.id)));
    }
  });
});
