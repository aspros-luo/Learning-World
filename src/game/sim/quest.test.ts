import { describe, expect, it } from "vitest";
import {
  completeQuest, getCampaignQuests, initialCampaignProgress, markCampaignBossDefeated, startQuest,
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
    expect(dialog.choices[0]?.action).toBe("startVillageQuest");
  });

  it("moves to the librarian after the first math lesson without a clue-board detour", () => {
    const ready = { ...initialCampaignProgress, crossedBridge: true };
    const progress = completeQuest(startQuest(ready, "ch1-math-number-tools"), "ch1-math-number-tools");
    const dialog = getDialog("librarian", "solved", progress);
    expect(dialog.name).toBe("图书管理员");
    expect(dialog.choices[0]?.action).toBe("startVillageQuest");
    expect(dialog.lines.join(" ")).toContain("观察记录");
  });

  it("shows only one next task when the player talks to the wrong NPC", () => {
    const dialog = getDialog("keeper", "solved", { ...initialCampaignProgress, crossedBridge: true });
    expect(dialog.lines.join(" ")).toContain("修桥验收");
    expect(dialog.choices[0]?.action).toBe("close");
  });

  it("makes the Boss the last lesson after all seven mainline commissions", () => {
    let progress = { ...initialCampaignProgress, crossedBridge: true };
    for (const quest of getCampaignQuests()) progress = completeQuest(startQuest(progress, quest.id), quest.id);
    const dialog = getDialog("chief", "solved", progress);
    expect(dialog.lines.join(" ")).toContain("基础或进阶 Boss");
    expect(dialog.choices[0]?.action).toBe("close");
    expect(getDialog("keeper", "solved", markCampaignBossDefeated(progress, "ch1")).choices[0]?.action).toBe("enterForest");
  });
});
